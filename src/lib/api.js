// frontend/src/lib/api.js
import axios from "axios";

// ========= CONFIG DASAR =========
// Biar gampang pindah-pindah server, pakai env:
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

// Instance axios utama
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Tambah token otomatis kalau ada di localStorage
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("aradabiya_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ========= HELPER: ambil error message rapi =========
function getErrorMessage(error) {
  if (error.response?.data?.message) return error.response.data.message;
  if (error.response?.data?.error) return error.response.data.error;
  return error.message || "Something went wrong";
}

// ========= AUTH =========
export async function login({ username, password }) {
  try {
    const res = await api.post("/api/login", { username, password });
    // ASUMSI RESPON: { token, user: { id, name, username, role } }
    const { token, user } = res.data;

    localStorage.setItem("aradabiya_token", token);
    localStorage.setItem("aradabiya_user", JSON.stringify(user));

    return { token, user };
  } catch (err) {
    throw new Error(getErrorMessage(err));
  }
}

export async function register(payload) {
  // payload: { name, username, ktp_number, email, password }
  try {
    const res = await api.post("/api/register", payload);
    return res.data;
  } catch (err) {
    throw new Error(getErrorMessage(err));
  }
}

export async function logout() {
  try {
    await api.post("/api/logout");
  } catch {
    // kalau error pun gapapa, token tetap kita hapus
  } finally {
    localStorage.removeItem("aradabiya_token");
    localStorage.removeItem("aradabiya_user");
  }
}

// Ambil user aktif dari localStorage
export function getCurrentUser() {
  const raw = localStorage.getItem("aradabiya_user");
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// ========= MENUS (Public + Admin) =========

// GET /api/menus  (public / list)
export async function fetchMenus() {
  try {
    const res = await api.get("/api/menus");
    return res.data; // sesuaikan dengan struktur backend
  } catch (err) {
    throw new Error(getErrorMessage(err));
  }
}

// POST /api/menus  (admin: tambah menu)
export async function createMenu(menu) {
  // menu: { name, price, category, ... } — sesuaikan dengan backend
  try {
    const res = await api.post("/api/menus", menu);
    return res.data;
  } catch (err) {
    throw new Error(getErrorMessage(err));
  }
}

// PUT /api/menus/:id (admin: update)
export async function updateMenu(id, menu) {
  try {
    const res = await api.put(`/api/menus/${id}`, menu);
    return res.data;
  } catch (err) {
    throw new Error(getErrorMessage(err));
  }
}

// DELETE /api/menus/:id (admin: hapus)
export async function deleteMenu(id) {
  try {
    const res = await api.delete(`/api/menus/${id}`);
    return res.data;
  } catch (err) {
    throw new Error(getErrorMessage(err));
  }
}

// ========= ROOMS =========

// GET /api/rooms
export async function fetchRooms() {
  try {
    const res = await api.get("/api/rooms");
    return res.data;
  } catch (err) {
    throw new Error(getErrorMessage(err));
  }
}

// GET /api/rooms/:id
export async function fetchRoomDetail(id) {
  try {
    const res = await api.get(`/api/rooms/${id}`);
    return res.data;
  } catch (err) {
    throw new Error(getErrorMessage(err));
  }
}

// PUT /api/rooms/:id  (misal update status / jenis ruangan)
export async function updateRoom(id, payload) {
  try {
    const res = await api.put(`/api/rooms/${id}`, payload);
    return res.data;
  } catch (err) {
    throw new Error(getErrorMessage(err));
  }
}

// ========= SESSION KOMPUTER =========
// dari Postman: POST {{base_url}}/api/sessions/start
// body contoh: { "customer_id": 3, "room_id": 1 }

export async function startSession(payload) {
  // payload: { customer_id, room_id }
  try {
    const res = await api.post("/api/sessions/start", payload);
    return res.data;
  } catch (err) {
    throw new Error(getErrorMessage(err));
  }
}

// POST /api/sessions/stop
export async function stopSession(payload) {
  // payload: misal { session_id } atau { customer_id, room_id } tergantung backend
  try {
    const res = await api.post("/api/sessions/stop", payload);
    return res.data;
  } catch (err) {
    throw new Error(getErrorMessage(err));
  }
}

// ========= BILLING / TOPUP =========
// POST {{base_url}}/api/billing/topup
// body di Postman: { "username": "Kinan995", "amount": 6000 }

export async function topupBilling({ username, amount }) {
  try {
    const res = await api.post("/api/billing/topup", { username, amount });
    return res.data;
  } catch (err) {
    throw new Error(getErrorMessage(err));
  }
}

// ========= ORDERS (Makanan) =========
// Ada add items, update status, update pay, dll di Postman

// POST /api/orders  → bikin order baru
export async function createOrder(payload) {
  // payload tipikal: { room_id, items: [{menu_id, qty}], note }
  try {
    const res = await api.post("/api/orders", payload);
    return res.data;
  } catch (err) {
    throw new Error(getErrorMessage(err));
  }
}

// GET /api/orders  (list semua orders, untuk kasir/admin)
export async function fetchOrders() {
  try {
    const res = await api.get("/api/orders");
    return res.data;
  } catch (err) {
    throw new Error(getErrorMessage(err));
  }
}

// PUT /api/orders/:id/status  → update status (pending -> accepted -> served, dsb)
export async function updateOrderStatus(orderId, payload) {
  // payload di Postman: { items: [...]} atau { status: "accepted" } tergantung endpoint
  try {
    const res = await api.put(`/api/orders/${orderId}/status`, payload);
    return res.data;
  } catch (err) {
    throw new Error(getErrorMessage(err));
  }
}

// PUT /api/orders/:id/pay  → konfirmasi pembayaran order
export async function updateOrderPayment(orderId, payload) {
  try {
    const res = await api.put(`/api/orders/${orderId}/pay`, payload);
    return res.data;
  } catch (err) {
    throw new Error(getErrorMessage(err));
  }
}

// ========= REPORTS (untuk admin dashboard) =========

// GET /api/reports/daily
export async function fetchDailyReport() {
  try {
    const res = await api.get("/api/reports/daily");
    return res.data;
  } catch (err) {
    throw new Error(getErrorMessage(err));
  }
}

// GET /api/reports/dashboard
export async function fetchDashboardStats() {
  try {
    const res = await api.get("/api/reports/dashboard");
    return res.data;
  } catch (err) {
    throw new Error(getErrorMessage(err));
  }
}

// ========= CUSTOMERS (opsional, kalau ada di backend) =========
// Misal: GET /api/customers, GET /api/customers/:id, dll
// Tinggal tambahin di sini kalau kamu lihat di Postman

export { api }; // kalau butuh akses mentah axios-nya
