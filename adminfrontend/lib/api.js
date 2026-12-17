export const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";
export const SESSION_KEY = "flex-admin";

export async function apiFetch(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (typeof window !== "undefined") {
    const session = getSession();
    if (session?.token) headers.set("Authorization", `Bearer ${session.token}`);
  }
  const response = await fetch(`${API_BASE}${path}`, { ...options, headers, cache: "no-store" });
  const text = await response.text();
  let payload = null;
  try { payload = text ? JSON.parse(text) : null; } catch { payload = text; }
  if (!response.ok) {
    if (response.status === 401 && typeof window !== "undefined" && path !== "/admin/login") {
      clearSession();
      window.location.replace("/login");
      throw new Error("Please sign in again to continue.");
    }
    throw new Error(payload?.message || payload || `Request failed (${response.status})`);
  }
  return payload;
}

export function uploadImage(file) {
  const formData = new FormData();
  formData.append("file", file);
  return apiFetch("/files/upload", { method: "POST", body: formData });
}

export function getSession() {
  if (typeof window === "undefined") return null;
  try { return JSON.parse(window.sessionStorage.getItem(SESSION_KEY) || "null"); } catch { return null; }
}

export function saveSession(session) {
  window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  window.localStorage.removeItem(SESSION_KEY);
}

export function clearSession() {
  window.sessionStorage.removeItem(SESSION_KEY);
  window.localStorage.removeItem(SESSION_KEY);
}

const INR_SYMBOL = "\u20B9";
const indianNumber = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 0
});

export function money(value) {
  const amount = Number(value);
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  return `${safeAmount < 0 ? "-" : ""}${INR_SYMBOL}${indianNumber.format(Math.abs(safeAmount))}`;
}

export function date(value) {
  const parsed = parseDate(value);
  return parsed ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(parsed) : value ? String(value) : "-";
}

export function dateTime(value) {
  const parsed = parseDate(value);
  return parsed ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(parsed) : value ? String(value) : "-";
}

function parseDate(value) {
  if (!value) return null;
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function shortId(value) {
  if (!value) return "-";
  return value.length > 16 ? `${value.slice(0, 8)}...${value.slice(-6)}` : value;
}
