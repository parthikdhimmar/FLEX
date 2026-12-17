import { apiFetch } from "@/services/httpClient";

export function getFavorites(userId) {
  return apiFetch(`/users/${userId}/favorites`);
}

export function addFavorite(userId, productId) {
  return apiFetch(`/users/${userId}/favorites`, {
    method: "POST",
    body: JSON.stringify({ productId }),
  });
}

export function removeFavorite(userId, productId) {
  return apiFetch(`/users/${userId}/favorites/${productId}`, {
    method: "DELETE",
  });
}
