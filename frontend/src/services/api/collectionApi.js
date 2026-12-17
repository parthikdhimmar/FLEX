import { apiFetch } from "@/services/httpClient";

export function getCollections() {
  return apiFetch("/collections");
}

export function getCollection(slug) {
  return apiFetch(`/collections/${slug}`);
}
