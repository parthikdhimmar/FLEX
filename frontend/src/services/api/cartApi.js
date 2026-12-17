import { apiFetch } from "@/services/httpClient";

export function getCart(userId) {
  return apiFetch(`/users/${userId}/cart`);
}

export function addCartItem(userId, payload) {
  return apiFetch(`/users/${userId}/cart`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateCartItem(userId, itemId, quantity) {
  return apiFetch(`/users/${userId}/cart/${itemId}`, {
    method: "PUT",
    body: JSON.stringify({ quantity }),
  });
}

export function removeCartItem(userId, itemId) {
  return apiFetch(`/users/${userId}/cart/${itemId}`, {
    method: "DELETE",
  });
}
