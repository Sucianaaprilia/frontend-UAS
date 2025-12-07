// frontend/src/pages/dashboard/Cashier.jsx
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MonitorSmartphone, Users, CreditCard, Activity, Wifi, MousePointerClick } from "lucide-react";

const ORDER_STORAGE_KEY = "aradabiya_orders";
const PAYMENT_STORAGE_KEY = "aradabiya_payments";
const SESSION_STORAGE_KEY = "aradabiya_sessions";

const ROOM_TYPES = {
  regular: { label: "Regular Room", pricePerHour: 5000 },
  vip: { label: "VIP Room", pricePerHour: 8000 },
};

export default function CashierDashboard() {
  const navigate = useNavigate();

  const [stats, setStats] = useState(null);
  const [activeSessions, setActiveSessions] = useState([]);
  const [queue, setQueue] = useState([]);
  const [recentPayments, setRecentPayments] = useState([]);
  const [roomFilter, setRoomFilter] = useState("all"); // all | regular | vip

  // dipakai untuk trigger re-render & auto-stop tiap 1 menit
  const [tick, setTick] = useState(0);

  // ====== LOAD DATA AWAL DARI LOCALSTORAGE ======
  useEffect(() => {
    const orders = JSON.parse(localStorage.getItem(ORDER_STORAGE_KEY) || "[]");
    const pendingOrders = orders.filter((o) => o.status === "pending");
    setQueue(pendingOrders);

    const payments = JSON.parse(localStorage.getItem(PAYMENT_STORAGE_KEY) || "[]");
    setRecentPayments(payments.slice(-5).reverse());

    const sessions = JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) || "[]");
    setActiveSessions(sessions);

    const todayStr = new Date().toDateString();
    const todayRevenue = payments.filter((p) => new Date(p.createdAt).toDateString() === todayStr).reduce((sum, p) => sum + (p.total || 0), 0);

    setStats({
      activeSessions: sessions.length,
      waitingQueue: pendingOrders.length,
      todayRevenue,
    });
  }, []);

  // ====== TIMER: TIAP 1 MENIT CEK SALDO & AUTO STOP ======
  useEffect(() => {
    const id = setInterval(() => {
      setTick((t) => t + 1);
    }, 60_000); // 1 menit
    return () => clearInterval(id);
  }, []);

  useEffect(
    () => {
      if (!activeSessions.length) return;

      const now = Date.now();
      let changed = false;

      const kept = activeSessions.filter((s) => {
        const { remaining } = computeSessionBilling(s, now);
        if (remaining <= 0) {
          // auto stop session ini
          changed = true;
          return false;
        }
        return true;
      });

      if (changed) {
        setActiveSessions(kept);
        updateSessionsInStorage(kept);
        setStats((prev) => (prev ? { ...prev, activeSessions: kept.length } : prev));
      }
    },
    // hanya tergantung tick, biar gak infinite loop
    // activeSessions diambil dari closure terbaru React
    [tick]
  );

  // ====== HELPER LOCALSTORAGE ======
  const updateOrdersInStorage = (modifierFn) => {
    const current = JSON.parse(localStorage.getItem(ORDER_STORAGE_KEY) || "[]");
    const updated = modifierFn(current);
    localStorage.setItem(ORDER_STORAGE_KEY, JSON.stringify(updated));

    const pending = updated.filter((o) => o.status === "pending");
    setQueue(pending);
  };

  const updateSessionsInStorage = (sessions) => {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sessions));
  };

  // ====== TERIMA / TOLAK ORDER ======
  const handleAcceptOrder = (order) => {
    updateOrdersInStorage((orders) => orders.map((o) => (o.id === order.id ? { ...o, status: "accepted" } : o)));

    const roomInfo = order.roomType && ROOM_TYPES[order.roomType] ? ROOM_TYPES[order.roomType] : ROOM_TYPES.regular;

    const newSession = {
      id: order.id,
      computerName: order.requestedPc || "PC-BEBAS",
      customerName: order.customerName,
      startedAt: new Date().toISOString(),
      roomType: order.roomType || "regular",
      roomLabel: roomInfo.label,
      pricePerHour: roomInfo.pricePerHour,
      startingBalance: order.walletBalance ?? 0,
      requestedDuration: order.requestedDuration || null,
    };

    setActiveSessions((prev) => {
      const updated = [...prev, newSession];
      updateSessionsInStorage(updated);
      return updated;
    });

    setStats((prev) =>
      prev
        ? {
            ...prev,
            activeSessions: (prev.activeSessions || 0) + 1,
            waitingQueue: Math.max((prev.waitingQueue || 0) - 1, 0),
          }
        : prev
    );
  };

  const handleRejectOrder = (orderId) => {
    updateOrdersInStorage((orders) => orders.map((o) => (o.id === orderId ? { ...o, status: "rejected" } : o)));

    setStats((prev) =>
      prev
        ? {
            ...prev,
            waitingQueue: Math.max((prev.waitingQueue || 0) - 1, 0),
          }
        : prev
    );
  };

  // ====== GANTI TIPE RUANGAN SAAT SESI BERJALAN ======
  const handleChangeRoomType = (sessionId, newType) => {
    const roomInfo = ROOM_TYPES[newType];
    if (!roomInfo) return;

    setActiveSessions((prev) => {
      const updated = prev.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              roomType: newType,
              roomLabel: roomInfo.label,
              pricePerHour: roomInfo.pricePerHour,
            }
          : s
      );
      updateSessionsInStorage(updated);
      return updated;
    });
  };

  // ====== STOP MANUAL SESI ======
  const handleStopSession = (sessionId) => {
    setActiveSessions((prev) => {
      const updated = prev.filter((s) => s.id !== sessionId);
      updateSessionsInStorage(updated);
      setStats((p) => (p ? { ...p, activeSessions: updated.length } : p));
      return updated;
    });
  };

  const visibleSessions = activeSessions.filter((s) => (roomFilter === "all" ? true : s.roomType === roomFilter));

  const nowForRender = Date.now();

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-950 text-slate-100">
      {/* BACKGROUND CYBER */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(56,189,248,0.18),transparent_55%),radial-gradient(circle_at_bottom,_rgba(129,140,248,0.18),transparent_55%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-40 bg-[linear-gradient(rgba(148,163,184,0.12)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.12)_1px,transparent_1px)] bg-[size:80px_80px]" />

      <div className="relative z-10 px-4 py-6 md:px-8 md:py-8">
        {/* HEADER */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-cyan-300/70">Aradabiya • Cashier Station</p>
            <h1 className="mt-1 text-2xl font-semibold">Cashier Dashboard</h1>
          </div>

          <div className="flex gap-2">
            <button onClick={() => navigate("/")} className="rounded-xl border border-slate-500/40 bg-slate-500/10 px-3 py-2 text-xs font-semibold hover:bg-slate-500/20">
              ⬅ Back to Home
            </button>

            <button className="rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-xs font-semibold hover:bg-cyan-500/20">
              <span className="inline-flex items-center gap-1">
                <MousePointerClick className="h-3 w-3" /> New Session
              </span>
            </button>
          </div>
        </div>

        {/* GRID */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* KIRI: SESI AKTIF + PEMBAYARAN */}
          <div className="space-y-6">
            {/* SESI AKTIF */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold">Sesi Komputer Aktif</h2>
                  <div className="flex items-center gap-1 text-xs text-slate-400">
                    <Activity className="h-3 w-3" />
                    <span>Aktif: {stats?.activeSessions ?? activeSessions.length}</span>
                  </div>
                </div>

                {/* FILTER RUANG */}
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="text-slate-400">Filter Ruang:</span>
                  <div className="inline-flex overflow-hidden rounded-full border border-slate-700 bg-slate-900">
                    <button onClick={() => setRoomFilter("all")} className={`px-3 py-1 ${roomFilter === "all" ? "bg-slate-700 text-slate-50" : "text-slate-300"}`}>
                      All
                    </button>
                    <button onClick={() => setRoomFilter("regular")} className={`px-3 py-1 ${roomFilter === "regular" ? "bg-cyan-500/80 text-slate-950" : "text-slate-300"}`}>
                      Regular
                    </button>
                    <button onClick={() => setRoomFilter("vip")} className={`px-3 py-1 ${roomFilter === "vip" ? "bg-pink-500/80 text-slate-950" : "text-slate-300"}`}>
                      VIP
                    </button>
                  </div>
                </div>
              </div>

              {visibleSessions.length === 0 ? (
                <EmptyState icon={MonitorSmartphone} title="Belum ada sesi" description="Order yang di-accept akan muncul di sini." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="border-b border-slate-700 text-slate-400">
                      <tr>
                        <th className="py-1 text-left">PC</th>
                        <th className="py-1 text-left">Nama</th>
                        <th className="py-1 text-left">Ruang</th>
                        <th className="py-1 text-left">Mulai</th>
                        <th className="py-1 text-left">Durasi</th>
                        <th className="py-1 text-left">Saldo Sesi</th>
                        <th className="py-1 text-left">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleSessions.map((s) => {
                        const info = computeSessionBilling(s, nowForRender);
                        return (
                          <tr key={s.id} className="border-b border-slate-800">
                            <td className="py-1">{s.computerName}</td>
                            <td className="py-1">{s.customerName}</td>
                            <td className="py-1">
                              <div className="flex flex-col gap-1">
                                <span className="text-[11px] text-slate-200">{s.roomLabel}</span>
                                <div className="inline-flex overflow-hidden rounded-full border border-slate-700 bg-slate-900">
                                  <button onClick={() => handleChangeRoomType(s.id, "regular")} className={`px-2 py-0.5 text-[10px] ${s.roomType === "regular" ? "bg-cyan-500/80 text-slate-950" : "text-slate-300"}`}>
                                    Regular
                                  </button>
                                  <button onClick={() => handleChangeRoomType(s.id, "vip")} className={`px-2 py-0.5 text-[10px] ${s.roomType === "vip" ? "bg-pink-500/80 text-slate-950" : "text-slate-300"}`}>
                                    VIP
                                  </button>
                                </div>
                              </div>
                            </td>
                            <td className="py-1">{info.startTime}</td>
                            <td className="py-1">
                              <span className="font-mono">{info.durationLabel}</span>
                            </td>
                            <td className="py-1">
                              <div className="flex flex-col text-[11px]">
                                <span>
                                  Sisa: <span className={info.remaining <= s.pricePerHour * 0.2 ? "text-red-400" : "text-emerald-300"}>Rp {Math.max(0, Math.floor(info.remaining)).toLocaleString("id-ID")}</span>
                                </span>
                                <span className="text-slate-400">Terpakai: Rp {Math.floor(info.usedAmount).toLocaleString("id-ID")}</span>
                              </div>
                            </td>
                            <td className="py-1">
                              <button onClick={() => handleStopSession(s.id)} className="rounded bg-red-500/30 px-2 py-1 text-[10px] text-red-100 hover:bg-red-500/50">
                                Stop
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* PEMBAYARAN TERBARU */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold">Pembayaran Terbaru</h2>
                <CreditCard className="h-4 w-4 text-cyan-300" />
              </div>

              {recentPayments.length === 0 ? (
                <EmptyState icon={CreditCard} title="Belum ada pembayaran" description="Transaksi customer akan muncul di sini." />
              ) : (
                <div className="space-y-2 text-xs">
                  {recentPayments.map((p) => (
                    <div key={p.id} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900 px-3 py-2">
                      <div>
                        <p className="font-medium">{p.customerName || "Pelanggan"}</p>
                        <p className="text-[11px] text-slate-400">
                          {(p.method || "cash").toUpperCase()} •{" "}
                          {new Date(p.createdAt).toLocaleTimeString("id-ID", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                      <p className="text-xs text-emerald-300">Rp {p.total ? p.total.toLocaleString("id-ID") : "0"}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* KANAN: ANTRIAN CUSTOMER + INFO */}
          <div className="space-y-6">
            {/* ANTRIAN */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold">Antrian Customer</h2>
                <div className="flex items-center gap-1 text-xs text-slate-400">
                  <Users className="h-3 w-3" />
                  <span>Queue: {queue.length}</span>
                </div>
              </div>

              {queue.length === 0 ? (
                <EmptyState icon={Users} title="Tidak ada antrian" description="Order customer akan muncul di sini." />
              ) : (
                <div className="space-y-2 text-xs">
                  {queue.map((q) => {
                    const maxHours = q.pricePerHour && typeof q.walletBalance === "number" ? Math.floor(q.walletBalance / q.pricePerHour) : null;

                    return (
                      <div key={q.id} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900 px-3 py-2">
                        <div>
                          <p className="font-medium">{q.customerName}</p>
                          <p className="text-[11px] text-slate-400">
                            {q.roomLabel || "Regular Room"} • Rp {(q.pricePerHour || 0).toLocaleString("id-ID")}
                            /jam
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {q.requestedPc || "PC Bebas"} • {q.requestedDuration || "-"}
                          </p>
                          {typeof q.walletBalance === "number" && (
                            <p className="text-[11px] text-emerald-300">
                              Saldo Sesi: Rp {q.walletBalance.toLocaleString("id-ID")}
                              {maxHours !== null && ` • Max ~ ${maxHours} jam`}
                            </p>
                          )}
                          {q.note && <p className="text-[11px] text-slate-500">Catatan: {q.note}</p>}
                        </div>
                        <div className="flex flex-col gap-1">
                          <button onClick={() => handleAcceptOrder(q)} className="rounded bg-emerald-500/20 px-2 py-1 text-[11px] text-emerald-300 hover:bg-emerald-500/30">
                            Accept
                          </button>
                          <button onClick={() => handleRejectOrder(q.id)} className="rounded bg-red-500/20 px-2 py-1 text-[11px] text-red-300 hover:bg-red-500/30">
                            Reject
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* INFO */}
            <section className="rounded-2xl border border-cyan-500/40 bg-cyan-500/5 p-4 text-xs">
              <div className="mb-1 flex items-center gap-2">
                <Wifi className="h-4 w-4 text-cyan-300" />
                <p className="font-semibold text-cyan-200">Alur Billing Tanpa Backend</p>
              </div>
              <p className="text-cyan-100/80">
                • Customer mengirim order & saldo sesi → kasir <span className="font-mono">({ORDER_STORAGE_KEY})</span>
                . <br />• Saat kasir Accept → sesi aktif disimpan di <span className="font-mono">{SESSION_STORAGE_KEY}</span> dan saldo otomatis berkurang per menit. <br />• Admin membaca key yang sama untuk monitoring.
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ====== HELPER & KOMPONEN KECIL ====== */

function computeSessionBilling(session, nowMs) {
  const start = new Date(session.startedAt).getTime();
  const elapsedMs = Math.max(0, nowMs - start);
  const elapsedHours = elapsedMs / 3_600_000; // ms -> jam
  const usedAmount = elapsedHours * (session.pricePerHour || 0);
  const remaining = (session.startingBalance || 0) - usedAmount;

  const startTime = new Date(session.startedAt).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

  const totalMinutes = Math.floor(elapsedMs / 60_000);
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
  const mm = String(totalMinutes % 60).padStart(2, "0");
  const durationLabel = `${hh}:${mm}`;

  return { usedAmount, remaining, startTime, durationLabel };
}

function EmptyState({ icon: Icon, title, description }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700 bg-slate-900/40 px-3 py-6 text-center">
      <div className="rounded-full border border-slate-700 bg-slate-900 p-2">
        <Icon className="h-4 w-4 text-slate-300" />
      </div>
      <p className="text-xs font-semibold">{title}</p>
      <p className="max-w-xs text-[11px] text-slate-400">{description}</p>
    </div>
  );
}
