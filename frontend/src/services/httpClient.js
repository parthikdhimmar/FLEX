import { env } from "@/config/env";
import { STORAGE_KEYS } from "@/lib/constants";
import { clearSession, updateAccessToken } from "@/lib/auth";
import { readText } from "@/lib/storage";

export const API_BASE = env.apiBaseUrl;

const API_CACHE_TTL_MS = 3 * 60 * 1000;
const publicGetCache = new Map();
const pendingPublicGets = new Map();
let refreshRequest = null;

const isAuthPath = (path) =>
  path.startsWith("/auth/login") ||
  path.startsWith("/auth/signup") ||
  path.startsWith("/auth/refresh") ||
  path.startsWith("/auth/logout");

export function refreshAccessToken() {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (refreshRequest) return refreshRequest;

  refreshRequest = fetch(`${API_BASE}/auth/refresh`, {
    method: "POST",
    credentials: "include",
  })
    .then(async (response) => {
      if (!response.ok) return false;
      const result = await response.json();
      if (!result?.token) return false;
      updateAccessToken(result.token);
      return true;
    })
    .catch(() => false)
    .finally(() => {
      refreshRequest = null;
    });

  return refreshRequest;
}

function redirectAfterUnauthorized() {
  if (typeof window === "undefined") return;

  clearSession();

  if (window.location.pathname === "/login") return;

  const currentPath = `${window.location.pathname}${window.location.search}`;
  const loginUrl = `/login?next=${encodeURIComponent(currentPath)}`;
  window.location.replace(loginUrl);
}

function isPublicCacheableGet(path, method) {
  // Disable stale client caching so all storefront screens immediately reflect Admin edits and deletions
  return false;
}

if (typeof window !== "undefined") {
  const triggerRevalidate = () => {
    publicGetCache.clear();
    window.dispatchEvent(new Event("flex:revalidate"));
  };
  window.addEventListener("focus", triggerRevalidate);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      triggerRevalidate();
    }
  });
  // Auto-sync storefront data periodically in the background without requiring manual page refresh
  window.setInterval(() => {
    if (typeof document !== "undefined" && document.visibilityState === "visible") {
      triggerRevalidate();
    }
  }, 6000);
}

export async function apiFetch(path, options = {}) {
  const method = String(options.method || "GET").toUpperCase();
  const token = readText(STORAGE_KEYS.token);
  const { headers: optionHeaders, ...fetchOptions } = options;

  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(optionHeaders || {}),
  };

  const cacheKey = `${API_BASE}${path}`;
  const canUseCache = isPublicCacheableGet(path, method);
  const cached = canUseCache ? publicGetCache.get(cacheKey) : null;

  if (!canUseCache) {
    publicGetCache.clear();
  }

  if (cached && Date.now() - cached.savedAt < API_CACHE_TTL_MS) {
    return cached.data;
  }

  if (canUseCache && pendingPublicGets.has(cacheKey)) {
    return pendingPublicGets.get(cacheKey);
  }

  const request = (async () => {
    let response = await fetch(cacheKey, {
      ...fetchOptions,
      method,
      headers,
      credentials: "include",
      ...(canUseCache ? {} : { cache: "no-store" }),
    });

    if (response.status === 401 && !isAuthPath(path) && await refreshAccessToken()) {
      const retryHeaders = new Headers(headers);
      const refreshedToken = readText(STORAGE_KEYS.token);
      if (refreshedToken) retryHeaders.set("Authorization", `Bearer ${refreshedToken}`);
      response = await fetch(cacheKey, {
        ...fetchOptions,
        method,
        headers: retryHeaders,
        credentials: "include",
        ...(canUseCache ? {} : { cache: "no-store" }),
      });
    }

    if (response.status === 401 && !isAuthPath(path)) {
      redirectAfterUnauthorized();
    }

    if (!response.ok) {
      let message = `API request failed (${response.status})`;

      try {
        const data = await response.json();
        message = data.message || data.title || message;
      } catch { }

      throw new Error(message);
    }

    const data = response.status === 204 ? null : await response.json();

    if (canUseCache) {
      publicGetCache.set(cacheKey, {
        data,
        savedAt: Date.now(),
      });
    }

    return data;
  })();

  if (canUseCache) {
    pendingPublicGets.set(cacheKey, request);
  }

  try {
    return await request;
  } finally {
    if (canUseCache) {
      pendingPublicGets.delete(cacheKey);
    }
  }
}

export function preloadApi(path) {
  void apiFetch(path).catch(() => { });
}

export function formatPrice(value) {
  const amount = Number(value);
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat("en-IN", {
    // Customer-facing prices use whole rupees. API calculations retain their
    // exact decimal values for tax and payment reconciliation.
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.abs(safeAmount));
  return `${safeAmount < 0 ? "-" : ""}\u20B9${formatted}`;
}

export function getDiscountPercent(price, compareAtPrice) {
  const current = Number(price || 0);
  const original = Number(compareAtPrice || 0);
  if (!Number.isFinite(current) || !Number.isFinite(original) || original <= current || original <= 0) {
    return 0;
  }
  return Math.round(((original - current) / original) * 100);
}

export function getDiscountAmount(price, compareAtPrice) {
  const current = Number(price || 0);
  const original = Number(compareAtPrice || 0);
  if (!Number.isFinite(current) || !Number.isFinite(original) || original <= current || original <= 0) {
    return 0;
  }
  return original - current;
}

export async function apiUpload(file) {
  if (!file) throw new Error("Please select an image.");
  if (!/[.](jpe?g|png|webp)$/i.test(file.name)) {
    throw new Error("Only JPG, PNG and WEBP images are allowed.");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Maximum image size is 5 MB.");
  }

  const form = new FormData();
  form.append("file", file);
  const token = readText(STORAGE_KEYS.token);

  const uploadOptions = {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
    credentials: "include",
  };
  let response = await fetch(`${API_BASE}/files/upload`, uploadOptions);

  if (response.status === 401 && await refreshAccessToken()) {
    const refreshedToken = readText(STORAGE_KEYS.token);
    response = await fetch(`${API_BASE}/files/upload`, {
      ...uploadOptions,
      headers: refreshedToken ? { Authorization: `Bearer ${refreshedToken}` } : {},
    });
  }

  if (response.status === 401) {
    redirectAfterUnauthorized();
  }

  if (!response.ok) {
    let message = `Image upload failed (${response.status}).`;
    try {
      const data = await response.json();
      message = data.message || data.title || message;
    } catch { }
    throw new Error(message);
  }

  return response.json();
}
