import { apiFetch, preloadApi } from "@/services/httpClient";

export function getProducts(query = "") {
  return apiFetch(`/products${query}`);
}

export function searchProducts(query) {
  return apiFetch(`/products?search=${encodeURIComponent(query)}`);
}

export function getProduct(idOrSlug) {
  return apiFetch(`/products/${idOrSlug}`);
}

export function preloadProduct(idOrSlug) {
  preloadApi(`/products/${idOrSlug}`);
}
