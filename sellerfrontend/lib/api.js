export const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";
export const SESSION_KEY = "flex-seller";
let refreshRequest = null;

const isAuthPath = (path) =>
  path === "/sellers/login" ||
  path === "/sellers/register" ||
  path === "/sellers/refresh" ||
  path === "/sellers/logout";

async function sendRequest(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (typeof window !== "undefined") {
    const session = getSession();
    if (session?.token) headers.set("Authorization", `Bearer ${session.token}`);
  }
  return fetch(`${API_BASE}${path}`, { ...options, headers, credentials: "include", cache: "no-store" });
}

export function refreshSellerSession() {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (refreshRequest) return refreshRequest;

  refreshRequest = fetch(`${API_BASE}/sellers/refresh`, {
    method: "POST",
    credentials: "include",
  })
    .then(async (response) => {
      if (!response.ok) return false;
      const payload = await response.json();
      if (!payload?.token) return false;
      const current = getSession();
      if (current) saveSession({ ...current, token: payload.token });
      return true;
    })
    .catch(() => false)
    .finally(() => {
      refreshRequest = null;
    });

  return refreshRequest;
}

export async function apiFetch(path, options = {}) {
  let response = await sendRequest(path, options);
  if (response.status === 401 && !isAuthPath(path) && await refreshSellerSession()) {
    response = await sendRequest(path, options);
  }

  const text = await response.text();
  let payload = null;
  try { payload = text ? JSON.parse(text) : null; } catch { payload = text; }
  if (!response.ok) {
    if (response.status === 401 && typeof window !== "undefined" && !isAuthPath(path)) {
      window.localStorage.removeItem(SESSION_KEY);
      window.location.replace("/login");
      throw new Error("Your seller session has expired. Please sign in again.");
    }
    throw new Error(payload?.message || payload || `Request failed (${response.status})`);
  }
  return payload;
}

export async function uploadImage(file) {
  const formData = new FormData();
  formData.append("file", file);
  return apiFetch("/files/upload", { method: "POST", body: formData });
}

export function getSession() {
  if (typeof window === "undefined") return null;
  try { return JSON.parse(window.localStorage.getItem(SESSION_KEY) || "null"); } catch { return null; }
}

export function saveSession(seller) {
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(seller));
  window.dispatchEvent(new Event("flex-seller-updated"));
}

export function money(value, currency = "INR") {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(value || 0);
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
