import { apiFetch } from "./api";
import { hasAuthToken } from "./auth";
import { EVENTS, STORAGE_KEYS } from "@/lib/constants";
import { readJson, removeItem, writeJson } from "@/lib/storage";

const STORAGE_KEY = STORAGE_KEYS.recentlyViewed;
const MAXIMUM_ITEMS = 10;
const UPDATED_EVENT = EVENTS.recentlyViewedUpdated;

function notifyUpdated() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(UPDATED_EVENT));
  }
}

// READ VALID GUEST RECORDS FROM LOCALSTORAGE
export function readGuestRecentlyViewed() {
  if (typeof window === "undefined") return [];

  try {
    const records = readJson(STORAGE_KEY, []);
    if (!Array.isArray(records)) return [];

    // NORMALIZE, DEDUPLICATE AND KEEP THE LATEST TEN GUEST RECORDS
    const unique = new Map();
    records
      .filter((item) => Number(item?.productId) > 0)
      .sort(
        (left, right) =>
          new Date(right.viewedDate || 0) - new Date(left.viewedDate || 0)
      )
      .forEach((item) => {
        const productId = Number(item.productId);
        if (!unique.has(productId)) unique.set(productId, { ...item, productId });
      });

    return [...unique.values()].slice(0, MAXIMUM_ITEMS);
  } catch {
    return [];
  }
}

// SAVE ONE GUEST PRODUCT AT THE FIRST POSITION
export function saveGuestRecentlyViewed(product) {
  if (typeof window === "undefined" || !product?.id) return [];

  const record = {
    productId: Number(product.id),
    productName: product.name || "FLEX product",
    productImage: product.imageUrl || "",
    viewedDate: new Date().toISOString(),
  };

  const next = [
    record,
    ...readGuestRecentlyViewed().filter(
      (item) => Number(item.productId) !== record.productId
    ),
  ].slice(0, MAXIMUM_ITEMS);

  writeJson(STORAGE_KEY, next);
  notifyUpdated();
  return next;
}

// TRACK AN OPENED PRODUCT IN API OR LOCALSTORAGE
export async function trackRecentlyViewed(product) {
  if (!product?.id) return [];

  if (!hasAuthToken()) {
    return saveGuestRecentlyViewed(product);
  }

  try {
    const items = await apiFetch("/recently-viewed", {
      method: "POST",
      body: JSON.stringify({ productId: Number(product.id) }),
    });
    notifyUpdated();
    return items;
  } catch {
    // Authenticated history belongs to the database; do not hide API failures
    // by writing the record to guest storage.
    return [];
  }
}

// LOAD THE CORRECT LIST FOR GUEST OR LOGGED-IN USER
export async function loadRecentlyViewed() {
  if (!hasAuthToken()) {
    return readGuestRecentlyViewed();
  }

  try {
    return await apiFetch("/recently-viewed");
  } catch {
    // Keep account history isolated from guest local storage.
    return [];
  }
}

// MERGE GUEST RECORDS INTO THE LOGGED-IN USER'S DATABASE LIST
export async function mergeGuestRecentlyViewed() {
  if (!hasAuthToken()) return readGuestRecentlyViewed();

  const guestItems = readGuestRecentlyViewed();
  if (guestItems.length === 0) {
    const items = await apiFetch("/recently-viewed");
    notifyUpdated();
    return items;
  }

  const items = await apiFetch("/recently-viewed/merge", {
    method: "POST",
    body: JSON.stringify({
      items: guestItems.map((item) => ({
        productId: Number(item.productId),
        viewedDate: item.viewedDate,
      })),
    }),
  });

  removeItem(STORAGE_KEY);
  notifyUpdated();
  return items;
}

export { UPDATED_EVENT };
