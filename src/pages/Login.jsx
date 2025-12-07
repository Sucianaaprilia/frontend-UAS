import { useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { Lock, Mail, User, LogIn } from "lucide-react";

const USER_STORAGE_KEY = "aradabiya_user";
const USERS_DB_KEY = "aradabiya_accounts";

export default function Login() {
  const navigate = useNavigate();
  const { role } = useParams(); // "admin" | "cashier" | "customer"

  const [identifier, setIdentifier] = useState(""); // email atau username
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const effectiveRole = role === "admin" || role === "cashier" || role === "customer" ? role : null;

  const roleLabel = effectiveRole === "admin" ? "Login Admin" : effectiveRole === "cashier" ? "Login Kasir" : effectiveRole === "customer" ? "Login Pelanggan" : "Login";

  const isAdmin = effectiveRole === "admin";

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (!effectiveRole) {
      setErrorMsg("Role tidak dikenali. Kembali ke beranda dulu ya.");
      return;
    }

    if (!identifier.trim() || !password.trim()) {
      setErrorMsg("Semua field wajib diisi.");
      return;
    }

    // ========= ADMIN KHUSUS =========
    if (isAdmin) {
      if (identifier !== "admin" || password !== "admin") {
        setErrorMsg("Username/password admin salah (pakai admin/admin).");
        return;
      }

      const user = {
        id: "admin",
        name: "Administrator",
        role: "admin",
        email: "admin@aradabiya.local",
        loggedInAt: new Date().toISOString(),
      };

      // SIMPAN USER SAAT INI
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));

      // OPTIONAL: simpan juga di daftar akun biar muncul di admin
      try {
        const db = JSON.parse(localStorage.getItem(USERS_DB_KEY) || "[]");
        const already = db.find((u) => u.role === "admin" && u.email === user.email);
        if (!already) {
          db.push({
            id: user.id,
            role: "admin",
            name: user.name,
            email: user.email,
            password: "admin", // demo only
            createdAt: new Date().toISOString(),
          });
          localStorage.setItem(USERS_DB_KEY, JSON.stringify(db));
        }
      } catch (err) {
        console.error("Failed to sync admin to accounts DB", err);
      }

      navigate("/admin");
      return;
    }

    // ========= LOGIN CASHIER & CUSTOMER =========
    let accounts = [];
    try {
      accounts = JSON.parse(localStorage.getItem(USERS_DB_KEY) || "[]");
    } catch {
      accounts = [];
    }

    const email = identifier.trim().toLowerCase();
    const found = accounts.find((u) => u.role === effectiveRole && u.email === email);

    if (!found) {
      setErrorMsg("Akun tidak ditemukan. Pastikan email benar atau lakukan registrasi terlebih dahulu.");
      return;
    }

    if (found.password !== password) {
      setErrorMsg("Password salah.");
      return;
    }

    const currentUser = {
      id: found.id,
      name: found.name,
      role: found.role,
      email: found.email,
      loggedInAt: new Date().toISOString(),
    };

    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(currentUser));

    if (effectiveRole === "cashier") {
      navigate("/cashier");
    } else if (effectiveRole === "customer") {
      navigate("/customer");
    } else {
      navigate("/");
    }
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
          <h1 className="mt-3 text-xl font-semibold text-slate-50">{roleLabel}</h1>
          <p className="mt-1 text-xs text-slate-400">{isAdmin ? "Gunakan username & password admin/admin." : "Masuk dengan email & password yang sudah kamu daftarkan."}</p>
        </div>

        {!effectiveRole && <div className="mb-3 rounded-lg border border-amber-500/60 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-100">Role tidak dikenali. Silakan kembali ke beranda dan pilih portal.</div>}

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {/* IDENTIFIER */}
          <div className="space-y-1">
            <label className="text-[11px] text-slate-400">{isAdmin ? "Username" : "Email"}</label>
            <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2">
              {isAdmin ? <User className="h-4 w-4 text-slate-400" /> : <Mail className="h-4 w-4 text-slate-400" />}
              <input
                type={isAdmin ? "text" : "email"}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="flex-1 bg-transparent text-xs text-slate-100 outline-none placeholder:text-slate-500"
                placeholder={isAdmin ? "admin" : "contoh: kamu@email.com"}
              />
            </div>
          </div>

          {/* PASSWORD */}
          <div className="space-y-1">
            <label className="text-[11px] text-slate-400">Password</label>
            <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2">
              <Lock className="h-4 w-4 text-slate-400" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="flex-1 bg-transparent text-xs text-slate-100 outline-none placeholder:text-slate-500"
                placeholder={isAdmin ? "admin" : "••••••••"}
              />
            </div>
          </div>

          {errorMsg && <p className="text-[11px] text-red-400">{errorMsg}</p>}

          <button
            type="submit"
            disabled={!effectiveRole}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:bg-slate-600/60"
          >
            <LogIn className="h-4 w-4" />
            <span>Masuk</span>
          </button>
        </form>

        {/* LINK REGISTER UNTUK CASHIER & CUSTOMER */}
        {!isAdmin && effectiveRole && (
          <p className="mt-3 text-center text-[11px] text-slate-400">
            Belum punya akun?{" "}
            <Link to={`/register/${effectiveRole}`} className="font-semibold text-cyan-300 hover:text-cyan-200">
              Daftar sekarang
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
