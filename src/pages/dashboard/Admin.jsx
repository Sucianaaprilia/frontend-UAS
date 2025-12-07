// frontend/src/pages/dashboard/Admin.jsx
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Activity, MonitorSmartphone, Users, CreditCard, Database, Wifi, Clock, UtensilsCrossed, IdCard } from "lucide-react";

const SESSION_STORAGE_KEY = "aradabiya_sessions";
const PAYMENT_STORAGE_KEY = "aradabiya_payments";
const MENU_STORAGE_KEY = "aradabiya_menu";
const USERS_DB_KEY = "aradabiya_accounts";

/* ========= HELPER UNTUK HITUNG DURASI & SALDO ========= */

function computeSessionBilling(session, nowMs) {
  const start = session.startedAt ? new Date(session.startedAt).getTime() : 0;
  const elapsedMs = Math.max(0, nowMs - start);
  const elapsedHours = elapsedMs / 3_600_000;
  const usedAmount = elapsedHours * (session.pricePerHour || 0);
  const remaining = (session.startingBalance || 0) - usedAmount;

  const startTime = session.startedAt
    ? new Date(session.startedAt).toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "-";

  const totalMinutes = Math.floor(elapsedMs / 60_000);
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
  const mm = String(totalMinutes % 60).padStart(2, "0");
  const durationLabel = `${hh}:${mm}`;

  return { usedAmount, remaining, startTime, durationLabel };
}

// ambil sesi dari localStorage + auto hapus yang saldonya habis
function loadSessionsWithAutoExpire() {
  let raw = [];
  try {
    raw = JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) || "[]");
  } catch {
    raw = [];
  }

  const now = Date.now();
  const active = [];
  let changed = false;

  raw.forEach((s) => {
    const { remaining } = computeSessionBilling(s, now);
    if (remaining > 0) {
      active.push(s);
    } else {
      changed = true;
    }
  });

  if (changed) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(active));
  }

  return active;
}

/* ========= KOMPONEN ========= */

export default function AdminDashboard() {
  const navigate = useNavigate();

  const [stats, setStats] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [staffAccounts, setStaffAccounts] = useState([]);
  const [customerAccounts, setCustomerAccounts] = useState([]);
  const [clock, setClock] = useState(new Date()); // jam realtime

  // form menu
  const [newMenuName, setNewMenuName] = useState("");
  const [newMenuPrice, setNewMenuPrice] = useState("");
  const [newMenuCategory, setNewMenuCategory] = useState("Food");

  // ====== LOAD AWAL DARI LOCALSTORAGE ======
  useEffect(() => {
    const sessionsRaw = loadSessionsWithAutoExpire();
    setSessions(sessionsRaw);

    const payments = JSON.parse(localStorage.getItem(PAYMENT_STORAGE_KEY) || "[]");
    setRecentTransactions(payments.slice(-5).reverse());

    // menu (kalau belum ada ya kosong)
    const storedMenu = localStorage.getItem(MENU_STORAGE_KEY);
    if (storedMenu) {
      try {
        setMenuItems(JSON.parse(storedMenu));
      } catch {
        setMenuItems([]);
      }
    } else {
      setMenuItems([]);
    }

    // akun terdaftar
    let accounts = [];
    try {
      accounts = JSON.parse(localStorage.getItem(USERS_DB_KEY) || "[]");
    } catch {
      accounts = [];
    }

    const staff = accounts.filter((u) => u.role === "cashier" || u.role === "admin");
    const customers = accounts.filter((u) => u.role === "customer");

    setStaffAccounts(staff);
    setCustomerAccounts(customers);

    const todayStr = new Date().toDateString();
    const todayRevenue = payments.filter((p) => p.createdAt && new Date(p.createdAt).toDateString() === todayStr).reduce((sum, p) => sum + (p.total || 0), 0);

    const uniqueCustomers = new Set(sessionsRaw.map((s) => s.customerName)).size;

    setStats({
      totalComputers: "—",
      activeComputers: sessionsRaw.length,
      onlineCustomers: uniqueCustomers,
      todayRevenue,
      totalStaff: staff.length,
      totalRegisteredCustomers: customers.length,
    });
  }, []);

  // PER MENIT: auto expire lagi + update statistik
  useEffect(() => {
    const id = setInterval(() => {
      const sessionsRaw = loadSessionsWithAutoExpire();
      setSessions(sessionsRaw);

      const uniqueCustomers = new Set(sessionsRaw.map((s) => s.customerName)).size;

      setStats((prev) =>
        prev
          ? {
              ...prev,
              activeComputers: sessionsRaw.length,
              onlineCustomers: uniqueCustomers,
            }
          : prev
      );
    }, 60_000);

    return () => clearInterval(id);
  }, []);

  // JAM REALTIME
  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const nowMs = Date.now();

  // ====== MENU HANDLER ======
  const saveMenuToStorage = (items) => {
    localStorage.setItem(MENU_STORAGE_KEY, JSON.stringify(items));
    setMenuItems(items);
  };

  const handleAddMenuItem = () => {
    if (!newMenuName.trim() || !newMenuPrice) return;

    const price = parseInt(newMenuPrice, 10);
    if (isNaN(price) || price <= 0) return;

    const newItem = {
      id: Date.now(),
      name: newMenuName.trim(),
      price,
      category: newMenuCategory,
    };

    const updated = [...menuItems, newItem];
    saveMenuToStorage(updated);
    setNewMenuName("");
    setNewMenuPrice("");
    setNewMenuCategory("Food");
  };

  const handleDeleteMenuItem = (id) => {
    const updated = menuItems.filter((m) => m.id !== id);
    saveMenuToStorage(updated);
  };

  // ====== STOP SESSION (ADMIN BISA BERHENTIKAN PC) ======
  const handleStopSession = (sessionId) => {
    let raw = [];
    try {
      raw = JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) || "[]");
    } catch {
      raw = [];
    }

    const updated = raw.filter((s) => s.id !== sessionId);
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(updated));
    setSessions(updated);

    const uniqueCustomers = new Set(updated.map((s) => s.customerName)).size;

    setStats((prev) =>
      prev
        ? {
            ...prev,
            activeComputers: updated.length,
            onlineCustomers: uniqueCustomers,
          }
        : prev
    );
  };

  // ====== FORMAT JAM & TANGGAL ======
  const dateStr = clock.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const timeStr = clock.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  // ====== RENDER ======
  return (
    <div className="relative min-h-[calc(100vh-64px)] overflow-hidden bg-slate-950 text-slate-100">
      {/* BACKGROUND */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(56,189,248,0.18),transparent_55%),radial-gradient(circle_at_bottom,_rgba(244,63,94,0.18),transparent_55%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-40 bg-[linear-gradient(rgba(15,23,42,0.9)_1px,transparent_1px),linear-gradient(90deg,rgba(15,23,42,0.9)_1px,transparent_1px)] bg-[size:120px_120px]" />

      <div className="relative z-10 px-4 py-6 md:px-8 md:py-8">
        {/* HEADER */}
        <div className="mb-6 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-cyan-300/70">Aradabiya • Control Center</p>
            <h1 className="mt-1 text-2xl font-semibold text-slate-50">Admin Dashboard</h1>
            <p className="mt-1 text-sm text-slate-400">Pantau komputer, transaksi, menu, dan akun terdaftar dalam satu layar.</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="hidden rounded-full border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-[11px] text-slate-300 md:flex md:items-center md:gap-2">
              <Clock className="h-4 w-4 text-cyan-300" />
              <span>
                {dateStr} • <span className="font-mono">{timeStr}</span>
              </span>
            </div>

            <button onClick={() => navigate("/")} className="rounded-xl border border-slate-500/40 bg-slate-500/10 px-3 py-2 text-xs font-semibold text-slate-200 backdrop-blur hover:bg-slate-500/20">
              ⬅ Back to Home
            </button>

            <button className="rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-200 backdrop-blur hover:bg-cyan-500/20">
              <span className="inline-flex items-center gap-1">
                <Wifi className="h-3 w-3" />
                Live Monitor
              </span>
            </button>
            <button className="rounded-xl border border-pink-500/40 bg-pink-500/10 px-3 py-2 text-xs font-semibold text-pink-200 backdrop-blur hover:bg-pink-500/20">
              <span className="inline-flex items-center gap-1">
                <Database className="h-3 w-3" />
                Sync Data
              </span>
            </button>
          </div>
        </div>

        {/* GRID UTAMA */}
        <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)]">
          {/* KIRI: SUMMARY + SESI AKTIF */}
          <div className="space-y-6">
            {/* SUMMARY */}
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <SummaryCard icon={MonitorSmartphone} label="Total Komputer" value={stats?.totalComputers ?? "—"} helperText="Bisa dihubungkan ke master data PC" />
              <SummaryCard icon={Activity} label="PC Aktif" value={stats?.activeComputers ?? "—"} helperText="Sedang digunakan pelanggan" />
              <SummaryCard icon={Users} label="Pelanggan Online" value={stats?.onlineCustomers ?? "—"} helperText="Sedang ada sesi aktif" />
              <SummaryCard icon={CreditCard} label="Pendapatan Hari Ini" value={stats?.todayRevenue != null ? `Rp ${stats.todayRevenue.toLocaleString("id-ID")}` : "Rp —"} helperText="Total top up & order food" />
            </div>

            {/* TABEL SESI AKTIF */}
            <section className="rounded-2xl border border-slate-800/80 bg-gradient-to-b from-slate-900/90 to-slate-950/95 p-4 shadow-[0_0_40px_rgba(15,23,42,0.9)] backdrop-blur">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">Status Komputer / Sesi Aktif</h2>
                  <p className="text-xs text-slate-400">Data ini dibaca langsung dari sesi yang dibuat di kasir. Sesi yang saldonya habis akan otomatis berhenti.</p>
                </div>
                <div className="flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900/80 px-3 py-1 text-[11px] text-slate-300">
                  <Clock className="h-3 w-3 text-cyan-300" />
                  <span className="font-mono">{timeStr.split(":").slice(0, 2).join(":")}</span>
                </div>
              </div>

              {sessions.length === 0 ? (
                <EmptyState icon={MonitorSmartphone} title="Belum ada sesi komputer" description="Saat kasir menerima order dan memulai sesi, daftar sesi akan terlihat di sini." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-xs text-slate-200">
                    <thead className="border-b border-slate-700/80 text-[11px] uppercase tracking-wide text-slate-400">
                      <tr>
                        <th className="px-2 py-2">PC</th>
                        <th className="px-2 py-2">User</th>
                        <th className="px-2 py-2">Ruang</th>
                        <th className="px-2 py-2">Mulai</th>
                        <th className="px-2 py-2">Durasi</th>
                        <th className="px-2 py-2">Saldo Sesi</th>
                        <th className="px-2 py-2 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {sessions.map((s) => {
                        const info = computeSessionBilling(s, nowMs);
                        return (
                          <tr key={s.id} className="hover:bg-slate-900/60">
                            <td className="px-2 py-2 text-[13px] font-medium">{s.computerName}</td>
                            <td className="px-2 py-2 text-[12px]">{s.customerName || "—"}</td>
                            <td className="px-2 py-2 text-[12px]">{s.roomLabel || "—"}</td>
                            <td className="px-2 py-2 text-[12px]">{info.startTime}</td>
                            <td className="px-2 py-2 text-[12px] font-mono">{info.durationLabel}</td>
                            <td className="px-2 py-2 text-[12px]">
                              <div className="flex flex-col">
                                <span>
                                  Sisa: <span className={info.remaining <= (s.pricePerHour || 0) * 0.2 ? "text-red-400" : "text-emerald-300"}>Rp {Math.max(0, Math.floor(info.remaining)).toLocaleString("id-ID")}</span>
                                </span>
                                <span className="text-[11px] text-slate-400">Terpakai: Rp {Math.floor(info.usedAmount).toLocaleString("id-ID")}</span>
                              </div>
                            </td>
                            <td className="px-2 py-2 text-right">
                              <button onClick={() => handleStopSession(s.id)} className="rounded-lg bg-red-500/20 px-3 py-1 text-[10px] font-semibold text-red-100 hover:bg-red-500/40">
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
          </div>

          {/* KANAN: TRANSAKSI + MENU + AKUN */}
          <div className="space-y-6">
            {/* TRANSAKSI TERBARU */}
            <section className="rounded-2xl border border-slate-800/80 bg-gradient-to-b from-slate-900/90 to-slate-950/95 p-4 shadow-[0_0_40px_rgba(15,23,42,0.9)] backdrop-blur">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">Transaksi Terbaru</h2>
                  <p className="text-xs text-slate-400">Data dari portal customer (top up & order makanan).</p>
                </div>
              </div>

              {recentTransactions.length === 0 ? (
                <EmptyState icon={CreditCard} title="Belum ada transaksi" description="Saat customer melakukan pembayaran, transaksi akan muncul di sini." />
              ) : (
                <div className="space-y-2 text-xs text-slate-200">
                  {recentTransactions.map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2">
                      <div>
                        <p className="font-medium">{tx.customerName || "Pelanggan"}</p>
                        <p className="text-[11px] text-slate-400">
                          {tx.kind === "topup" ? "Top Up Saldo" : "Order Food"} • {(tx.method || "cash").toUpperCase()} •{" "}
                          {tx.createdAt
                            ? new Date(tx.createdAt).toLocaleTimeString("id-ID", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "-"}
                        </p>
                      </div>
                      <p className="text-[13px] font-semibold text-cyan-300">Rp {(tx.total || 0).toLocaleString("id-ID")}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* MANAJEMEN MENU */}
            <section className="rounded-2xl border border-slate-800/80 bg-slate-900/90 p-4 backdrop-blur">
              <div className="mb-3 flex items-center gap-2">
                <UtensilsCrossed className="h-4 w-4 text-pink-300" />
                <h2 className="text-sm font-semibold text-slate-100">Manajemen Menu Makanan & Minuman</h2>
              </div>

              {/* Form tambah menu */}
              <div className="mb-3 grid gap-2 text-xs sm:grid-cols-[1.2fr_0.8fr_0.7fr_auto]">
                <input
                  value={newMenuName}
                  onChange={(e) => setNewMenuName(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  placeholder="Nama menu"
                />
                <input
                  type="number"
                  value={newMenuPrice}
                  onChange={(e) => setNewMenuPrice(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  placeholder="Harga"
                />
                <select
                  value={newMenuCategory}
                  onChange={(e) => setNewMenuCategory(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                >
                  <option value="Food">Food</option>
                  <option value="Snack">Snack</option>
                  <option value="Drink">Drink</option>
                </select>
                <button onClick={handleAddMenuItem} className="rounded-lg bg-emerald-500 px-3 py-1 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400">
                  Tambah
                </button>
              </div>

              {/* List menu */}
              {menuItems.length === 0 ? (
                <p className="text-[11px] text-slate-400">Belum ada menu. Tambahkan menu di atas, nanti akan muncul di portal customer (bagian makanan).</p>
              ) : (
                <div className="max-h-56 space-y-1 overflow-y-auto text-xs">
                  {menuItems.map((m) => (
                    <div key={m.id} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5">
                      <div>
                        <p className="text-xs font-medium text-slate-100">{m.name}</p>
                        <p className="text-[11px] text-slate-400">
                          {m.category} • Rp {m.price.toLocaleString("id-ID")}
                        </p>
                      </div>
                      <button onClick={() => handleDeleteMenuItem(m.id)} className="rounded bg-red-500/30 px-2 py-1 text-[10px] text-red-100 hover:bg-red-500/50">
                        Hapus
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* DATA AKUN TERDAFTAR */}
            <section className="rounded-2xl border border-slate-800/80 bg-slate-900/90 p-4 backdrop-blur">
              <div className="mb-3 flex items-center gap-2">
                <IdCard className="h-4 w-4 text-cyan-300" />
                <h2 className="text-sm font-semibold text-slate-100">Akun Terdaftar (Staff & Pelanggan)</h2>
              </div>

              {stats && (
                <p className="mb-2 text-[11px] text-slate-400">
                  Staff: <span className="text-cyan-300">{stats.totalStaff ?? 0}</span> • Pelanggan terdaftar: <span className="text-emerald-300">{stats.totalRegisteredCustomers ?? 0}</span>
                </p>
              )}

              <div className="grid gap-3 text-xs md:grid-cols-2">
                {/* STAFF */}
                <div>
                  <p className="mb-1 text-[11px] font-semibold text-cyan-200">Staff (Admin & Cashier)</p>
                  {staffAccounts.length === 0 ? (
                    <p className="text-[11px] text-slate-500">Belum ada staff yang terdaftar (selain admin default). Staff cashier bisa dibuat lewat halaman register kasir.</p>
                  ) : (
                    <div className="max-h-40 space-y-1 overflow-y-auto">
                      {staffAccounts.map((s) => (
                        <div key={s.id} className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5">
                          <p className="text-xs font-medium text-slate-100">{s.name}</p>
                          <p className="text-[11px] text-slate-400">{s.email}</p>
                          <p className="text-[11px] text-slate-500">
                            Role: <span className="capitalize">{s.role}</span>
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* PELANGGAN */}
                <div>
                  <p className="mb-1 text-[11px] font-semibold text-emerald-200">Pelanggan Terdaftar</p>
                  {customerAccounts.length === 0 ? (
                    <p className="text-[11px] text-slate-500">Belum ada pelanggan yang registrasi. Customer bisa daftar lewat portal pelanggan.</p>
                  ) : (
                    <div className="max-h-40 space-y-1 overflow-y-auto">
                      {customerAccounts.map((c) => (
                        <div key={c.id} className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5">
                          <p className="text-xs font-medium text-slate-100">{c.name}</p>
                          <p className="text-[11px] text-slate-400">{c.email}</p>
                          <p className="text-[11px] text-slate-500">Role: Pelanggan</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <p className="mt-2 text-[10px] text-slate-500">Data ini diambil dari proses registrasi kasir & pelanggan (bukan dummy). Untuk produksi, sebaiknya disambungkan ke backend database.</p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ========= KOMPONEN KECIL ========= */

function SummaryCard({ icon: Icon, label, value, helperText }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/80 p-3 shadow-[0_0_25px_rgba(15,23,42,0.9)] backdrop-blur">
      <div className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-pink-500/10 blur-2xl" />
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[11px] uppercase tracking-wide text-slate-400">{label}</p>
          <p className="mt-1 text-lg font-semibold text-slate-50">{value}</p>
          <p className="mt-1 text-[11px] text-slate-400">{helperText}</p>
        </div>
        <div className="mt-1 rounded-full border border-slate-700 bg-slate-900/80 p-2">
          <Icon className="h-4 w-4 text-pink-300" />
        </div>
      </div>
    </div>
  );
}

function EmptyState({ icon: Icon, title, description }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700/80 bg-slate-900/40 px-3 py-6 text-center">
      <div className="rounded-full border border-slate-700 bg-slate-900/80 p-2">
        <Icon className="h-4 w-4 text-slate-300" />
      </div>
      <p className="text-xs font-semibold text-slate-100">{title}</p>
      <p className="max-w-xs text-[11px] text-slate-400">{description}</p>
    </div>
  );
}
