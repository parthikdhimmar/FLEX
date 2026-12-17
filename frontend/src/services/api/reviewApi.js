import { apiFetch } from "@/services/httpClient";

export function getProductReviews(productId) {
  return apiFetch(`/reviews/product/${productId}`);
}

export function getEligibleReviewItems(userId) {
  return apiFetch(`/reviews/eligible/${userId}`);
}

export function getUserReviews(userId) {
  return apiFetch(`/reviews/user/${userId}`);
}

export function createProductReview(payload) {
  return apiFetch("/reviews", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateProductReview(id, payload) {
  return apiFetch(`/reviews/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function deleteProductReview(id) {
  return apiFetch(`/reviews/${id}`, {
    method: "DELETE",
  });
}
