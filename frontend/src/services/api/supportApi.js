import { apiFetch } from "@/services/httpClient";

export function createSupportTicket(payload) {
  return apiFetch("/support", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
