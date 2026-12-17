export function readJson(key, fallback = null) {
  if (typeof window === "undefined") return fallback;

  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJson(key, value) {
  if (typeof window === "undefined") return;
  localStorage.setItem(key, JSON.stringify(value));
}

export function readText(key) {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(key);
}

export function writeText(key, value) {
  if (typeof window === "undefined") return;
  localStorage.setItem(key, value);
}

export function removeItem(key) {
  if (typeof window === "undefined") return;
  localStorage.removeItem(key);
}

export function setCookie(name, value, maxAgeSeconds = 60 * 60 * 24 * 30) {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAgeSeconds}; SameSite=Lax`;
}

export function removeCookie(name) {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=; path=/; max-age=0; SameSite=Lax`;
}
