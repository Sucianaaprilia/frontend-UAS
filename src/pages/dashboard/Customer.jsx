// frontend/src/pages/dashboard/Customer.jsx
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  MonitorSmartphone,
  Wallet,
  UtensilsCrossed,
  CreditCard,
  Clock,
  MousePointerClick,
  Building2,
  Upload,
} from "lucide-react";

const WALLET_KEY = "aradabiya_wallet";
const ORDER_STORAGE_KEY = "aradabiya_orders";
const PAYMENT_STORAGE_KEY = "aradabiya_payments";
const MENU_STORAGE_KEY = "aradabiya_menu";
const SESSION_STORAGE_KEY = "aradabiya_sessions";

const ROOM_TYPES = {
  regular: { label: "Regular Room", pricePerHour: 5000 },
  vip: { label: "VIP Room", pricePerHour: 8000 },
};

// 12 REGULAR: 6 lantai 1, 6 lantai 2
const REGULAR_ROOMS = [
  { id: "REG-1-01", label: "Reg 01", floor: "lantai1" },
  { id: "REG-1-02", label: "Reg 02", floor: "lantai1" },
  { id: "REG-1-03", label: "Reg 03", floor: "lantai1" },
  { id: "REG-1-04", label: "Reg 04", floor: "lantai1" },
  { id: "REG-1-05", label: "Reg 05", floor: "lantai1" },
  { id: "REG-1-06", label: "Reg 06", floor: "lantai1" },
  { id: "REG-2-01", label: "Reg 07", floor: "lantai2" },
  { id: "REG-2-02", label: "Reg 08", floor: "lantai2" },
  { id: "REG-2-03", label: "Reg 09", floor: "lantai2" },
  { id: "REG-2-04", label: "Reg 10", floor: "lantai2" },
  { id: "REG-2-05", label: "Reg 11", floor: "lantai2" },
  { id: "REG-2-06", label: "Reg 12", floor: "lantai2" },
];

// 8 VIP: 4 lantai 1, 4 lantai 2
const VIP_ROOMS = [
  { id: "VIP-1-01", label: "VIP 01", floor: "lantai1" },
  { id: "VIP-1-02", label: "VIP 02", floor: "lantai1" },
  { id: "VIP-1-03", label: "VIP 03", floor: "lantai1" },
  { id: "VIP-1-04", label: "VIP 04", floor: "lantai1" },
  { id: "VIP-2-01", label: "VIP 05", floor: "lantai2" },
  { id: "VIP-2-02", label: "VIP 06", floor: "lantai2" },
  { id: "VIP-2-03", label: "VIP 07", floor: "lantai2" },
  { id: "VIP-2-04", label: "VIP 08", floor: "lantai2" },
];

// ---------- HELPER WAKTU & RUANGAN ----------

function formatHHMM(date) {
  return date.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function computeEndTime(startIso, durationHours, saldo, pricePerHour) {
  const start = new Date(startIso);
  if (Number.isFinite(durationHours) && durationHours > 0) {
    return new Date(start.getTime() + durationHours * 3_600_000);
  }
  if (pricePerHour > 0 && saldo > 0) {
    const hoursFromSaldo = saldo / pricePerHour;
    return new Date(start.getTime() + hoursFromSaldo * 3_600_000);
  }
  return null;
}

// gabung sesi aktif dari kasir + booking pending yang belum di-accept
function buildRoomsInUse(sessionsRaw, ordersRaw) {
  const now = new Date();
  const result = [];

  const activeSessions = Array.isArray(sessionsRaw) ? sessionsRaw : [];
  const activeOrders = Array.isArray(ordersRaw) ? ordersRaw : [];

  // Map session by computerName buat cek cepat
  const sessionByPc = new Map();

  for (const s of activeSessions) {
    if (!s.computerName) continue;
    const start = new Date(s.startedAt || s.createdAt || Date.now());
    const end = computeEndTime(
      s.startedAt || s.createdAt,
      s.requestedHours,
      s.startingBalance || s.walletBalance || 0,
      s.pricePerHour || 0
    );

    if (end && end <= now) {
      // sudah lewat, anggap selesai
      continue;
    }

    sessionByPc.set(s.computerName, true);

    const floorLabel =
      s.roomFloor === "lantai2"
        ? "Lantai 2"
        : s.roomFloor === "lantai1"
        ? "Lantai 1"
        : s.roomFloor || "-";

    result.push({
      key: `session-${s.id}`,
      roomLabel: s.roomLabel || s.computerName,
      customerName: s.customerName || "Pelanggan",
      floorLabel,
      timeLabel: end
        ? `${formatHHMM(start)} – ${formatHHMM(end)}`
        : `${formatHHMM(start)} – …`,
      statusLabel: "sedang dipakai",
      isPending: false,
      roomType: s.roomType || "regular",
    });
  }

  // Booking pending yang belum punya sesi PC aktif
  for (const o of activeOrders) {
    if (!o.computerName) continue;

    // Hanya status pending
    if (o.status && o.status !== "pending") continue;

    // Kalau sudah ada session dengan PC yang sama → berarti sudah di-accept
    if (sessionByPc.has(o.computerName)) continue;

    const created = new Date(o.createdAt || Date.now());
    const durationText = o.requestedDuration || "";
    let hours = NaN;
    if (durationText.includes("jam")) {
      const numPart = durationText.split("jam")[0].trim().replace(",", ".");
      hours = parseFloat(numPart);
    }
    const end = computeEndTime(
      o.createdAt,
      hours,
      o.walletBalance || 0,
      o.pricePerHour || 0
    );

    // kalau bisa hitung end dan sudah lewat → jangan ditampilkan lagi
    if (end && end <= now) continue;

    const floorLabel =
      o.roomFloor === "lantai2"
        ? "Lantai 2"
        : o.roomFloor === "lantai1"
        ? "Lantai 1"
        : o.roomFloor || "-";

    result.push({
      key: `order-${o.id}`,
      roomLabel: `${o.roomLabel || o.roomType || "Room"} (${o.computerName})`,
      customerName: o.customerName || "Pelanggan",
      floorLabel,
      timeLabel: end
        ? `${formatHHMM(created)} – ${formatHHMM(end)}`
        : `${formatHHMM(created)} – …`,
      statusLabel: "menunggu kasir",
      isPending: true,
      roomType: o.roomType || "regular",
    });
  }

  // Urutkan biar rapi
  return result.sort((a, b) => a.roomLabel.localeCompare(b.roomLabel));
}

// ---------- KOMPONEN FAKE QR ----------

function FakeQR() {
  return (
    <div className="mt-2 flex justify-center">
      <div className="relative h-28 w-28 rounded-lg bg-slate-950 border border-slate-600 overflow-hidden flex items-center justify-center">
        <div className="absolute inset-2 grid grid-cols-4 grid-rows-4 gap-0.5">
          {Array.from({ length: 16 }).map((_, i) => (
            <div
              // pattern kotak-kotak random
              key={i}
              className={
                i % 3 === 0
                  ? "bg-slate-200"
                  : i % 4 === 0
                  ? "bg-slate-500"
                  : "bg-slate-900"
              }
            />
          ))}
        </div>
        <span className="relative z-10 text-[9px] font-semibold text-slate-900 bg-slate-100/80 px-1 rounded">
          QRIS
        </span>
      </div>
    </div>
  );
}

export default function CustomerDashboard() {
  const navigate = useNavigate();

  // WALLET
  const [walletBalance, setWalletBalance] = useState(0);
  const [topupAmount, setTopupAmount] = useState("");
  const [topupInvoice, setTopupInvoice] = useState(null);
  const [topupProofName, setTopupProofName] = useState("");

  // MENU
  const [menuItems, setMenuItems] = useState([]);

  // CART MAKANAN
  const [cart, setCart] = useState([]);
  const [foodInvoice, setFoodInvoice] = useState(null);
  const [foodProofName, setFoodProofName] = useState("");

  // SESI KOMPUTER
  const [customerName, setCustomerName] = useState("");
  const [roomType, setRoomType] = useState("regular");
  const [selectedFloor, setSelectedFloor] = useState("lantai1");
  const [selectedRoomId, setSelectedRoomId] = useState("");
  const [sessionNote, setSessionNote] = useState("");
  const [requestedDuration, setRequestedDuration] = useState("");
  const [sessionMessage, setSessionMessage] = useState("");

  // DATA UNTUK LIST RUANGAN YANG DIPAKAI
  const [sessionsRaw, setSessionsRaw] = useState([]);
  const [ordersRaw, setOrdersRaw] = useState([]);

  // ---------- LOAD AWAL ----------
  useEffect(() => {
    const storedWallet = localStorage.getItem(WALLET_KEY);
    if (storedWallet != null) {
      const n = parseInt(storedWallet, 10);
      setWalletBalance(Number.isNaN(n) ? 0 : n);
    }

    const storedMenu = localStorage.getItem(MENU_STORAGE_KEY);
    if (storedMenu) {
      try {
        const parsed = JSON.parse(storedMenu);
        setMenuItems(Array.isArray(parsed) ? parsed : []);
      } catch {
        setMenuItems([]);
      }
    }

    const loadSessionsAndOrders = () => {
      try {
        const s = JSON.parse(
          localStorage.getItem(SESSION_STORAGE_KEY) || "[]"
        );
        const o = JSON.parse(localStorage.getItem(ORDER_STORAGE_KEY) || "[]");
        setSessionsRaw(Array.isArray(s) ? s : []);
        setOrdersRaw(Array.isArray(o) ? o : []);
      } catch {
        setSessionsRaw([]);
        setOrdersRaw([]);
      }
    };

    loadSessionsAndOrders();
    const id = setInterval(loadSessionsAndOrders, 30_000); // refresh tiap 30 detik
    return () => clearInterval(id);
  }, []);

  const cartTotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.qty, 0),
    [cart]
  );

  const selectedRoomInfo = ROOM_TYPES[roomType];

  const visibleRooms = useMemo(() => {
    const base = roomType === "vip" ? VIP_ROOMS : REGULAR_ROOMS;
    return base.filter((r) => r.floor === selectedFloor);
  }, [roomType, selectedFloor]);

  const currentRoomDisplay = useMemo(() => {
    if (!selectedRoomId) return "Belum dipilih";
    const list = roomType === "vip" ? VIP_ROOMS : REGULAR_ROOMS;
    const room = list.find((r) => r.id === selectedRoomId);
    if (!room) return selectedRoomId;
    const floorLabel = room.floor === "lantai1" ? "Lantai 1" : "Lantai 2";
    return `${room.label} • ${floorLabel}`;
  }, [selectedRoomId, roomType]);

  const roomsInUse = useMemo(
    () => buildRoomsInUse(sessionsRaw, ordersRaw),
    [sessionsRaw, ordersRaw]
  );

  // ---------- TOP UP (QRIS ONLY) ----------

  const handleTopup = () => {
    const amount = parseInt(topupAmount, 10);
    if (Number.isNaN(amount) || amount <= 0) return;

    const invoice = {
      id: Date.now(),
      kind: "topup",
      total: amount,
      method: "qris",
      status: "pending",
      createdAt: new Date().toISOString(),
      customerName: customerName || "Guest",
    };
    setTopupInvoice(invoice);
    setTopupProofName("");
  };

  const confirmTopupPayment = () => {
    if (!topupInvoice) return;

    const newBalance = walletBalance + topupInvoice.total;
    setWalletBalance(newBalance);
    localStorage.setItem(WALLET_KEY, String(newBalance));

    const payments = JSON.parse(
      localStorage.getItem(PAYMENT_STORAGE_KEY) || "[]"
    );
    payments.push({
      ...topupInvoice,
      status: "paid",
      proofName: topupProofName || null,
    });
    localStorage.setItem(PAYMENT_STORAGE_KEY, JSON.stringify(payments));

    setTopupInvoice(null);
    setTopupAmount("");
    setTopupProofName("");
  };

  // ---------- CART MAKANAN (QRIS ONLY) ----------

  const handleAddToCart = (item) => {
    setCart((prev) => {
      const existing = prev.find((p) => p.id === item.id);
      if (existing) {
        return prev.map((p) =>
          p.id === item.id ? { ...p, qty: p.qty + 1 } : p
        );
      }
      return [...prev, { ...item, qty: 1 }];
    });
  };

  const handleChangeQty = (id, delta) => {
    setCart((prev) =>
      prev
        .map((p) =>
          p.id === id ? { ...p, qty: Math.max(0, p.qty + delta) } : p
        )
        .filter((p) => p.qty > 0)
    );
  };

  const handleClearCart = () => setCart([]);

  const handleFoodCheckout = () => {
    if (cart.length === 0) return;

    const invoice = {
      id: Date.now(),
      kind: "food",
      items: cart,
      total: cartTotal,
      method: "qris",
      status: "pending",
      createdAt: new Date().toISOString(),
      customerName: customerName || "Guest",
      roomInfo: {
        roomId: selectedRoomId || null,
        roomType,
        floor: selectedFloor,
      },
    };
    setFoodInvoice(invoice);
    setFoodProofName("");
  };

  const confirmFoodPayment = () => {
    if (!foodInvoice) return;

    const payments = JSON.parse(
      localStorage.getItem(PAYMENT_STORAGE_KEY) || "[]"
    );
    payments.push({
      ...foodInvoice,
      status: "paid",
      proofName: foodProofName || null,
    });
    localStorage.setItem(PAYMENT_STORAGE_KEY, JSON.stringify(payments));

    setFoodInvoice(null);
    setCart([]);
    setFoodProofName("");
  };

  // ---------- BOOKING SESI KOMPUTER ----------

  const handleRequestSession = () => {
    setSessionMessage("");

    if (!customerName.trim()) {
      setSessionMessage("Isi nama dulu ya.");
      return;
    }

    if (!selectedRoomId) {
      setSessionMessage("Pilih ruangan dulu (Regular/VIP & lantai).");
      return;
    }

    const room = ROOM_TYPES[roomType] || ROOM_TYPES.regular;

    const raw = requestedDuration.trim();
    const hours = raw ? parseFloat(raw.replace(",", ".")) : NaN;

    let startingBalanceForSession = 0;
    let newWallet = walletBalance;

    if (Number.isFinite(hours) && hours > 0) {
      const cost = hours * room.pricePerHour;
      if (walletBalance < cost) {
        setSessionMessage(
          `Saldo tidak cukup untuk ${hours} jam di ${room.label}.`
        );
        return;
      }
      startingBalanceForSession = cost;
      newWallet = walletBalance - cost;
    } else {
      if (walletBalance <= 0) {
        setSessionMessage("Saldo kamu 0. Top up dulu sebelum booking ruangan.");
        return;
      }
      startingBalanceForSession = walletBalance;
      newWallet = 0;
    }

    setWalletBalance(newWallet);
    localStorage.setItem(WALLET_KEY, String(newWallet));

    const newOrder = {
      id: Date.now(),
      customerName: customerName.trim(),
      roomType,
      roomLabel: room.label,
      pricePerHour: room.pricePerHour,
      roomFloor: selectedFloor,
      computerName: selectedRoomId,
      requestedDuration:
        Number.isFinite(hours) && hours > 0 ? `${hours} jam` : "Saldo penuh",
      note: sessionNote || "",
      createdAt: new Date().toISOString(),
      walletBalance: startingBalanceForSession,
      status: "pending",
    };

    const orders = JSON.parse(
      localStorage.getItem(ORDER_STORAGE_KEY) || "[]"
    );
    orders.push(newOrder);
    localStorage.setItem(ORDER_STORAGE_KEY, JSON.stringify(orders));

    setSessionMessage(
      "Booking ruangan terkirim ke kasir. Saldo sesi sudah dipotong. Kalau durasi/saldo habis, sesi akan otomatis berakhir."
    );
    setSessionNote("");
    setRequestedDuration("");

    // langsung refresh list ruangan dipakai
    setOrdersRaw(orders);
  };

  // ---------- RENDER ----------

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-950 text-slate-100">
      {/* BACKGROUND */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(56,189,248,0.2),transparent_55%),radial-gradient(circle_at_bottom,_rgba(129,140,248,0.18),transparent_55%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-40 bg-[linear-gradient(rgba(148,163,184,0.12)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.12)_1px,transparent_1px)] bg-[size:80px_80px]" />

      <div className="relative z-10 px-4 py-6 md:px-8 md:py-8">
        {/* HEADER */}
        <div className="mb-6 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-cyan-300/70">
              Aradabiya • Customer Portal
            </p>
            <h1 className="mt-1 text-2xl font-semibold text-slate-50">
              Ruang Customer
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Booking ruangan, kelola saldo, dan pesan makanan dengan mudah.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => navigate("/")}
              className="rounded-xl border border-slate-500/40 bg-slate-500/10 px-3 py-2 text-xs font-semibold text-slate-200 backdrop-blur hover:bg-slate-500/20"
            >
              ⬅ Back to Home
            </button>
          </div>
        </div>

        {/* GRID BESAR */}
        <div className="grid gap-6 xl:grid-cols-[1.2fr_1.4fr_1.1fr]">
          {/* KOLOM 1: IDENTITAS + WALLET + SESI */}
          <div className="space-y-4">
            {/* IDENTITAS & WALLET */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-lg backdrop-blur">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">
                    Data Kamu & Saldo
                  </h2>
                  <p className="text-xs text-slate-400">
                    Isi nama dan kelola saldo untuk main di warnet.
                  </p>
                </div>
                <Wallet className="h-5 w-5 text-emerald-300" />
              </div>

              <div className="space-y-3 text-xs">
                <div className="space-y-1">
                  <label className="text-[11px] text-slate-400">
                    Nama Customer
                  </label>
                  <input
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-2 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    placeholder="Nama panggilan / nama lengkap"
                  />
                </div>

                <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2">
                  <div>
                    <p className="text-[11px] text-slate-400">Saldo Kamu</p>
                    <p className="text-lg font-semibold text-emerald-300">
                      Rp {walletBalance.toLocaleString("id-ID")}
                    </p>
                  </div>
                  <MonitorSmartphone className="h-6 w-6 text-cyan-300" />
                </div>

                {/* TOPUP QRIS */}
                <div className="mt-2 space-y-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                  <p className="text-[11px] font-semibold text-slate-200">
                    Top Up Saldo (QRIS)
                  </p>
                  <div className="grid grid-cols-[1.2fr] gap-2">
                    <input
                      type="number"
                      value={topupAmount}
                      onChange={(e) => setTopupAmount(e.target.value)}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                      placeholder="Nominal (Rp)"
                    />
                  </div>
                  <button
                    onClick={handleTopup}
                    className="mt-1 w-full rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400"
                  >
                    Buat Tagihan Top Up (QRIS)
                  </button>

                  {topupInvoice && (
                    <div className="mt-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-2 text-[11px] text-emerald-100">
                      <p className="font-semibold">Tagihan Top Up</p>
                      <p>Metode: QRIS</p>
                      <p>
                        Total: Rp{" "}
                        {topupInvoice.total.toLocaleString("id-ID")}
                      </p>
                      <FakeQR />
                      <div className="mt-2 space-y-1">
                        <label className="flex items-center gap-1 text-[10px] text-emerald-100/80">
                          <Upload className="h-3 w-3" />
                          Upload bukti pembayaran (simulasi)
                        </label>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) =>
                            setTopupProofName(
                              e.target.files?.[0]?.name || ""
                            )
                          }
                          className="w-full rounded border border-emerald-500/40 bg-slate-950/80 px-2 py-1 text-[10px] text-emerald-100 file:mr-2 file:rounded file:border-none file:bg-emerald-500 file:px-2 file:py-1 file:text-[10px] file:font-semibold file:text-slate-950"
                        />
                        {topupProofName && (
                          <p className="text-[10px] text-emerald-100/80">
                            File: {topupProofName}
                          </p>
                        )}
                      </div>
                      <button
                        onClick={confirmTopupPayment}
                        className="mt-2 w-full rounded bg-emerald-500 px-3 py-1 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400"
                      >
                        Konfirmasi Sudah Bayar
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* BOOKING RUANGAN */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-lg backdrop-blur">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">
                    Booking Ruangan Komputer
                  </h2>
                  <p className="text-xs text-slate-400">
                    Pilih tipe ruangan, lantai, dan nomor ruang. Saldo dipotong
                    di awal sesuai durasi.
                  </p>
                </div>
                <MonitorSmartphone className="h-5 w-5 text-cyan-300" />
              </div>

              <div className="space-y-3 text-xs">
                {/* TIPE RUANGAN */}
                <div className="space-y-1">
                  <p className="text-[11px] text-slate-400">Tipe Ruangan</p>
                  <div className="grid grid-cols-2 gap-2">
                    {Object.entries(ROOM_TYPES).map(([key, room]) => (
                      <button
                        key={key}
                        onClick={() => {
                          setRoomType(key);
                          setSelectedRoomId("");
                        }}
                        className={`rounded-xl border px-3 py-2 text-left text-[11px] transition ${
                          roomType === key
                            ? "border-cyan-500 bg-cyan-500/20 text-cyan-100"
                            : "border-slate-700 bg-slate-900/60 text-slate-300 hover:border-slate-500"
                        }`}
                      >
                        <p className="text-xs font-semibold">{room.label}</p>
                        <p className="text-[11px]">
                          Rp {room.pricePerHour.toLocaleString("id-ID")}/jam
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* LANTAI */}
                <div className="space-y-1">
                  <p className="text-[11px] text-slate-400">Lantai</p>
                  <div className="inline-flex overflow-hidden rounded-full border border-slate-700 bg-slate-900">
                    <button
                      onClick={() => {
                        setSelectedFloor("lantai1");
                        setSelectedRoomId("");
                      }}
                      className={`flex items-center gap-1 px-3 py-1.5 text-[11px] ${
                        selectedFloor === "lantai1"
                          ? "bg-cyan-500/80 text-slate-950"
                          : "text-slate-300"
                      }`}
                    >
                      <Building2 className="h-3 w-3" /> Lantai 1
                    </button>
                    <button
                      onClick={() => {
                        setSelectedFloor("lantai2");
                        setSelectedRoomId("");
                      }}
                      className={`flex items-center gap-1 px-3 py-1.5 text-[11px] ${
                        selectedFloor === "lantai2"
                          ? "bg-pink-500/80 text-slate-950"
                          : "text-slate-300"
                      }`}
                    >
                      <Building2 className="h-3 w-3" /> Lantai 2
                    </button>
                  </div>
                </div>

                {/* DAFTAR RUANGAN */}
                <div className="space-y-1">
                  <p className="text-[11px] text-slate-400">
                    Pilih Ruangan ({roomType === "vip" ? "VIP" : "Regular"} •{" "}
                    {selectedFloor === "lantai1" ? "Lantai 1" : "Lantai 2"})
                  </p>
                  <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
                    {visibleRooms.map((room) => (
                      <button
                        key={room.id}
                        onClick={() =>
                          setSelectedRoomId(
                            selectedRoomId === room.id ? "" : room.id
                          )
                        }
                        className={`rounded-xl border px-3 py-2 text-center text-[11px] transition ${
                          selectedRoomId === room.id
                            ? "border-emerald-500 bg-emerald-500/20 text-emerald-100"
                            : "border-slate-700 bg-slate-950/70 text-slate-300 hover:border-slate-500"
                        }`}
                      >
                        <p className="text-xs font-semibold">{room.label}</p>
                        <p className="text-[10px] text-slate-400">
                          {roomType === "vip" ? "VIP Zone" : "Regular"}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* RUANGAN SEDANG DIPAKAI */}
                <div className="space-y-1">
                  <p className="text-[11px] font-semibold text-slate-200">
                    Ruangan yang Sedang Dipakai
                  </p>
                  {roomsInUse.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-700 bg-slate-950/60 px-3 py-2 text-[11px] text-slate-400">
                      Belum ada ruangan aktif atau booking pending.
                    </p>
                  ) : (
                    <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-[11px] text-slate-200">
                      <ul className="list-disc space-y-1 pl-4">
                        {roomsInUse.map((r) => (
                          <li key={r.key}>
                            {r.roomLabel} oleh{" "}
                            <span className="font-semibold">
                              {r.customerName}
                            </span>{" "}
                            • {r.timeLabel}{" "}
                            {r.isPending ? "• menunggu kasir" : ""}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* DURASI & INFO */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400">
                      Durasi (jam)
                    </label>
                    <input
                      value={requestedDuration}
                      onChange={(e) => setRequestedDuration(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-2 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                      placeholder="Contoh: 2"
                    />
                    <p className="text-[10px] text-slate-500">
                      Jika kosong → semua saldo dipakai sebagai saldo sesi.
                    </p>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400">
                      Info Ruang
                    </label>
                    <div className="h-full rounded-lg border border-slate-800 bg-slate-950/80 px-2 py-1.5 text-[11px] text-slate-300">
                      <p>
                        Tipe:{" "}
                        <span className="font-semibold">
                          {selectedRoomInfo.label}
                        </span>
                      </p>
                      <p>
                        Tarif: Rp{" "}
                        {selectedRoomInfo.pricePerHour.toLocaleString("id-ID")}
                        /jam
                      </p>
                      <p>
                        Saldo:{" "}
                        <span
                          className={
                            walletBalance <= selectedRoomInfo.pricePerHour
                              ? "text-red-300"
                              : "text-emerald-300"
                          }
                        >
                          Rp {walletBalance.toLocaleString("id-ID")}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-slate-400">
                    Catatan untuk Kasir (opsional)
                  </label>
                  <textarea
                    value={sessionNote}
                    onChange={(e) => setSessionNote(e.target.value)}
                    className="min-h-[60px] w-full rounded-lg border border-slate-700 bg-slate-950/80 px-2 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    placeholder="Contoh: minta dekat AC, minta headset, dsb."
                  />
                </div>

                <button
                  onClick={handleRequestSession}
                  className="mt-1 flex w-full items-center justify-center gap-1 rounded-lg bg-cyan-500 px-3 py-1.5 text-[11px] font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  <MousePointerClick className="h-3 w-3" />
                  Booking Ruangan & Kirim ke Kasir
                </button>

                {sessionMessage && (
                  <p className="text-[11px] text-cyan-200">{sessionMessage}</p>
                )}
              </div>
            </section>
          </div>

          {/* KOLOM 2: MENU */}
          <div className="space-y-4">
            <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-lg backdrop-blur">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">
                    Menu Makanan & Minuman
                  </h2>
                  <p className="text-xs text-slate-400">
                    Data menu diatur dari Admin. Klik untuk masuk keranjang.
                  </p>
                </div>
                <UtensilsCrossed className="h-5 w-5 text-pink-300" />
              </div>

              <div className="mb-3 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-[11px] text-slate-300">
                <p>
                  Atas nama:{" "}
                  <span className="font-semibold">
                    {customerName || "Guest"}
                  </span>
                </p>
                <p>
                  Ruangan:{" "}
                  <span className="font-mono">{currentRoomDisplay}</span>
                </p>
                <p className="text-[10px] text-slate-500">
                  Makanan ini akan dikirim ke ruangan yang kamu pilih saat
                  booking.
                </p>
              </div>

              {menuItems.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/50 px-3 py-6 text-center text-[11px] text-slate-400">
                  Menu belum diatur oleh Admin. Silakan hubungi petugas.
                </div>
              ) : (
                <div className="grid gap-2 md:grid-cols-2">
                  {menuItems.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => handleAddToCart(item)}
                      className="flex flex-col items-start rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-left text-xs hover:border-pink-500/60 hover:bg-slate-900"
                    >
                      <p className="text-sm font-semibold text-slate-100">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {item.category}
                      </p>
                      <p className="mt-1 text-[11px] text-pink-300">
                        Rp {item.price.toLocaleString("id-ID")}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* KOLOM 3: CART & PAYMENT */}
          <div className="space-y-4">
            <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-lg backdrop-blur">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">
                    Keranjang Makanan
                  </h2>
                  <p className="text-xs text-slate-400">
                    Konfirmasi pesanan dan bayar dengan QRIS.
                  </p>
                </div>
                <CreditCard className="h-5 w-5 text-cyan-300" />
              </div>

              <div className="mb-3 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-[11px] text-slate-300">
                <p>
                  Atas nama:{" "}
                  <span className="font-semibold">
                    {customerName || "Guest"}
                  </span>
                </p>
                <p>
                  Ruangan:{" "}
                  <span className="font-mono">{currentRoomDisplay}</span>
                </p>
              </div>

              {cart.length === 0 ? (
                <p className="text-[11px] text-slate-400">
                  Keranjang kosong. Pilih menu di tengah dulu.
                </p>
              ) : (
                <div className="space-y-2 text-xs">
                  {cart.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2"
                    >
                      <div>
                        <p className="text-xs font-semibold text-slate-100">
                          {item.name}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Rp {item.price.toLocaleString("id-ID")} x {item.qty}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <p className="text-[11px] text-pink-300">
                          Rp{" "}
                          {(item.price * item.qty).toLocaleString("id-ID")}
                        </p>
                        <div className="inline-flex overflow-hidden rounded-full border border-slate-700 bg-slate-900">
                          <button
                            onClick={() => handleChangeQty(item.id, -1)}
                            className="px-2 text-[11px]"
                          >
                            -
                          </button>
                          <button className="px-2 text-[11px] text-slate-300">
                            {item.qty}
                          </button>
                          <button
                            onClick={() => handleChangeQty(item.id, +1)}
                            className="px-2 text-[11px]"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}

                  <div className="mt-2 flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs">
                    <p className="text-slate-300">Total</p>
                    <p className="text-sm font-semibold text-emerald-300">
                      Rp {cartTotal.toLocaleString("id-ID")}
                    </p>
                  </div>

                  <p className="mt-1 text-[11px] text-slate-400">
                    Metode pembayaran: <span className="font-semibold">QRIS</span>
                  </p>

                  <div className="mt-2 flex gap-2">
                    <button
                      onClick={handleFoodCheckout}
                      className="flex-1 rounded-lg bg-cyan-500 px-3 py-1.5 text-[11px] font-semibold text-slate-950 hover:bg-cyan-400"
                    >
                      Buat Tagihan Makanan (QRIS)
                    </button>
                    <button
                      onClick={handleClearCart}
                      className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-[11px] text-slate-300 hover:border-slate-500"
                    >
                      Bersihkan
                    </button>
                  </div>

                  {foodInvoice && (
                    <div className="mt-3 rounded-lg border border-cyan-500/40 bg-cyan-500/10 p-2 text-[11px] text-cyan-100">
                      <p className="font-semibold">Tagihan Makanan</p>
                      <p>Metode: QRIS</p>
                      <p>
                        Total: Rp{" "}
                        {foodInvoice.total.toLocaleString("id-ID")}
                      </p>
                      <FakeQR />
                      <div className="mt-2 space-y-1">
                        <label className="flex items-center gap-1 text-[10px] text-cyan-100/80">
                          <Upload className="h-3 w-3" />
                          Upload bukti pembayaran (simulasi)
                        </label>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) =>
                            setFoodProofName(
                              e.target.files?.[0]?.name || ""
                            )
                          }
                          className="w-full rounded border border-cyan-500/40 bg-slate-950/80 px-2 py-1 text-[10px] text-cyan-100 file:mr-2 file:rounded file:border-none file:bg-cyan-500 file:px-2 file:py-1 file:text-[10px] file:font-semibold file:text-slate-950"
                        />
                        {foodProofName && (
                          <p className="text-[10px] text-cyan-100/80">
                            File: {foodProofName}
                          </p>
                        )}
                      </div>
                      <button
                        onClick={confirmFoodPayment}
                        className="mt-2 w-full rounded bg-cyan-500 px-3 py-1 text-[11px] font-semibold text-slate-950 hover:bg-cyan-400"
                      >
                        Konfirmasi Sudah Bayar
                      </button>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* INFO SISTEM */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3 text-[11px] text-slate-300 backdrop-blur">
              <div className="mb-1 flex items-center gap-2">
                <Clock className="h-3 w-3 text-cyan-300" />
                <p className="font-semibold text-slate-100">
                  Catatan Sistem
                </p>
              </div>
              <p>
                • Booking ruangan memotong saldo di awal, sesuai durasi yang kamu
                isi. Kalau durasi/saldo habis → sesi berakhir.
              </p>
              <p>• Semua pembayaran di portal ini memakai QRIS.</p>
              <p>
                • Menu, transaksi, dan sesi tersinkron dengan Admin dan Cashier
                lewat <span className="font-mono">localStorage</span>.
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
