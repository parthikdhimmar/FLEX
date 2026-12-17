import { STORAGE_KEYS } from "@/lib/constants";
import { env } from "@/config/env";
import { readJson, readText, removeCookie, removeItem, setCookie, writeJson, writeText } from "@/lib/storage";

export function getStoredUser() {
  return readJson(STORAGE_KEYS.user, null);
}

export function getCurrentUserId() {
  // A cached user object must never be treated as an active session by itself.
  // The API client authenticates with flex_token, so both values must exist.
  if (!hasAuthToken()) return 0;
  return Number(getStoredUser()?.id || 0);
}

export function hasAuthToken() {
  return Boolean(readText(STORAGE_KEYS.token));
}

export function persistSession(result) {
  updateAccessToken(result.token);
  writeJson(STORAGE_KEYS.user, result.user);
}

export function updateAccessToken(token) {
  if (!token) return;
  writeText(STORAGE_KEYS.token, token);
  // The cookie only protects client-side route entry. The HttpOnly refresh
  // cookie is managed by the API and remains valid for the session lifetime.
  setCookie(STORAGE_KEYS.token, token, 60 * 60);
}

export function clearSession() {
  removeItem(STORAGE_KEYS.token);
  removeItem(STORAGE_KEYS.user);
  removeCookie(STORAGE_KEYS.token);
}

export async function revokeSession() {
  try {
    await fetch(`${env.apiBaseUrl}/auth/logout`, {
      method: "POST",
      credentials: "include",
    });
  } catch {
    // The local session is still cleared if the API is unavailable.
  } finally {
    clearSession();
  }
}
