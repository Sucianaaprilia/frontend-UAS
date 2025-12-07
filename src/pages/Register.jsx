import { useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { Lock, Mail, User, UserPlus } from "lucide-react";

const USER_STORAGE_KEY = "aradabiya_user";
const USERS_DB_KEY = "aradabiya_accounts";

export default function Register() {
  const navigate = useNavigate();
  const { role } = useParams(); // cashier | customer

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const effectiveRole = role === "cashier" || role === "customer" ? role : null;

  const roleLabel = effectiveRole === "cashier" ? "Kasir" : effectiveRole === "customer" ? "Pelanggan" : "";

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (!effectiveRole) {
      setErrorMsg("Role tidak valid untuk registrasi.");
      return;
    }

    if (!name.trim() || !email.trim() || !password || !confirm) {
      setErrorMsg("Semua field wajib diisi.");
      return;
    }

    const emailNorm = email.trim().toLowerCase();
    const emailPattern = /\S+@\S+\.\S+/;
    if (!emailPattern.test(emailNorm)) {
      setErrorMsg("Format email tidak valid.");
      return;
    }

    if (password.length < 6) {
      setErrorMsg("Password minimal 6 karakter.");
      return;
    }

    if (password !== confirm) {
      setErrorMsg("Konfirmasi password tidak sama.");
      return;
    }

    let accounts = [];
    try {
      accounts = JSON.parse(localStorage.getItem(USERS_DB_KEY) || "[]");
    } catch {
      accounts = [];
    }

    const already = accounts.find((u) => u.role === effectiveRole && u.email === emailNorm);
    if (already) {
      setErrorMsg("Email ini sudah terdaftar untuk role tersebut. Silakan login.");
      return;
    }

    const newUser = {
      id: Date.now().toString(),
      role: effectiveRole,
      name: name.trim(),
      email: emailNorm,
      password, // demo saja, belum di-hash
      createdAt: new Date().toISOString(),
    };

    const updated = [...accounts, newUser];
    localStorage.setItem(USERS_DB_KEY, JSON.stringify(updated));

    // auto login
    const current = {
      id: newUser.id,
      role: newUser.role,
      name: newUser.name,
      email: newUser.email,
      loggedInAt: new Date().toISOString(),
    };
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(current));

    if (effectiveRole === "cashier") navigate("/cashier");
    else if (effectiveRole === "customer") navigate("/customer");
    else navigate("/");
  };

  const handleBackHome = () => navigate("/");

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-950 text-slate-100">
      {/* BACKGROUND */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(56,189,248,0.3),transparent_55%),radial-gradient(circle_at_bottom,_rgba(236,72,153,0.3),transparent_55%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-40 bg-[linear-gradient(rgba(148,163,184,0.12)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.12)_1px,transparent_1px)] bg-[size:90px_90px]" />

      <div className="relative z-10 mx-4 w-full max-w-md rounded-3xl border border-slate-800 bg-slate-950/90 p-6 shadow-[0_0_60px_rgba(15,23,42,0.9)] backdrop-blur">
        <button onClick={handleBackHome} className="mb-4 text-[11px] text-slate-400 hover:text-slate-100">
          ⬅ Kembali ke Beranda
        </button>

        <div className="mb-4 text-center">
          <p className="text-[11px] uppercase tracking-[0.3em] text-cyan-300/80">Aradabiya System</p>
          <h1 className="mt-3 text-xl font-semibold text-slate-50">Registrasi {roleLabel}</h1>
          <p className="mt-1 text-xs text-slate-400">Buat akun baru untuk mengakses portal {roleLabel.toLowerCase()}.</p>
        </div>

        {!effectiveRole && <div className="mb-3 rounded-lg border border-amber-500/60 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-100">Role ini tidak bisa melakukan registrasi. Hanya kasir &amp; pelanggan yang dapat mendaftar.</div>}

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="space-y-1">
            <label className="text-[11px] text-slate-400">Nama</label>
            <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2">
              <User className="h-4 w-4 text-slate-400" />
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="flex-1 bg-transparent text-xs text-slate-100 outline-none placeholder:text-slate-500" placeholder="Nama lengkap / panggilan" />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] text-slate-400">Email</label>
            <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2">
              <Mail className="h-4 w-4 text-slate-400" />
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="flex-1 bg-transparent text-xs text-slate-100 outline-none placeholder:text-slate-500" placeholder="kamu@email.com" />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] text-slate-400">Password</label>
            <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2">
              <Lock className="h-4 w-4 text-slate-400" />
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="flex-1 bg-transparent text-xs text-slate-100 outline-none placeholder:text-slate-500" placeholder="Minimal 6 karakter" />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] text-slate-400">Konfirmasi Password</label>
            <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2">
              <Lock className="h-4 w-4 text-slate-400" />
              <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="flex-1 bg-transparent text-xs text-slate-100 outline-none placeholder:text-slate-500" placeholder="Ulangi password" />
            </div>
          </div>

          {errorMsg && <p className="text-[11px] text-red-400">{errorMsg}</p>}

          <button
            type="submit"
            disabled={!effectiveRole}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-600/60"
          >
            <UserPlus className="h-4 w-4" />
            <span>Daftar &amp; Masuk</span>
          </button>
        </form>

        {effectiveRole && (
          <p className="mt-3 text-center text-[11px] text-slate-400">
            Sudah punya akun?{" "}
            <Link to={`/login/${effectiveRole}`} className="font-semibold text-cyan-300 hover:text-cyan-200">
              Kembali ke login
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
