import { apiFetch } from "@/services/httpClient";

export function getCategories() {
  return apiFetch("/categories");
}
