import { apiFetch } from "@/services/httpClient";

export function getCheckout({ cartItemId, productId, quantity, size, couponCode } = {}) {
  const params = new URLSearchParams();
  if (cartItemId) params.set("cartItemId", cartItemId);
  if (productId) params.set("productId", productId);
  if (quantity) params.set("quantity", quantity);
  if (size) params.set("size", size);
  if (couponCode) params.set("couponCode", couponCode);
  const query = params.toString() ? `?${params.toString()}` : "";
  return apiFetch(`/payment-modes/checkout${query}`);
}

export function placeOrder(payload) {
  return apiFetch("/payment-modes/checkout", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
