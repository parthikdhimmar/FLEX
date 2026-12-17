"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const STORAGE_PREFIX = "flex-scroll:";
const NAVIGATION_MODE_KEY = "flex-navigation-mode";
const SOURCE_RETURN_KEY = "flex-source-return";
const HOME_PRODUCT_RETURN_KEY = "flex-home-product-return";
const HOME_PRODUCT_RESTORED_EVENT = "flex:home-products-restored";
const RESTORING_CLASS = "flex-route-restoring";
const HOME_RETURN_LAYOUT_CLASS = "flex-home-return-layout";
const MAX_RESTORE_ATTEMPTS = 150;

function getScrollKey(pathname) {
  if (typeof window === "undefined") return pathname || "/";
  return `${pathname || "/"}${window.location.search || ""}`;
}

function getCurrentWindowKey() {
  if (typeof window === "undefined") return "/";
  return `${window.location.pathname || "/"}${window.location.search || ""}`;
}

function isHomeKey(key) {
  return key === "/" || key.startsWith("/?");
}

function readPendingHomeProductReturn(key) {
  if (typeof window === "undefined" || !isHomeKey(key)) return null;

  const saved = sessionStorage.getItem(HOME_PRODUCT_RETURN_KEY);
  if (!saved) return null;

  try {
    const parsed = JSON.parse(saved);
    if (!parsed?.savedAt || Date.now() - parsed.savedAt > 10 * 60 * 1000) {
      sessionStorage.removeItem(HOME_PRODUCT_RETURN_KEY);
      return null;
    }
    return parsed;
  } catch {
    sessionStorage.removeItem(HOME_PRODUCT_RETURN_KEY);
    return null;
  }
}

function hasPendingHomeProductReturn(key) {
  return Boolean(readPendingHomeProductReturn(key));
}

function getStoreHeaderOffset() {
  if (typeof document === "undefined") return 106;

  const header =
    document.querySelector(".home-page-shell .store-header") ||
    document.querySelector(".store-header");
  const headerHeight = header?.getBoundingClientRect?.().height || 88;
  return headerHeight + 18;
}

function getHomeProductRestoreY(pendingReturn) {
  const gridRoot =
    typeof document !== "undefined"
      ? document.getElementById("homeProductGridRoot")
      : null;
  const gridOffsetTop = Number(pendingReturn?.gridOffsetTop);

  if (gridRoot && Number.isFinite(gridOffsetTop)) {
    const gridTopPage = gridRoot.getBoundingClientRect().top + window.scrollY;
    return gridTopPage + gridOffsetTop - getStoreHeaderOffset();
  }

  const directRestoreY = Number(pendingReturn?.restoreY);

  if (Number.isFinite(directRestoreY)) {
    return directRestoreY;
  }

  const cardTopPage = Number(pendingReturn?.cardTopPage);

  if (Number.isFinite(cardTopPage)) {
    return cardTopPage - getStoreHeaderOffset();
  }

  return Number(pendingReturn?.scrollY || 0);
}

function restoreHomeProductSavedScroll(key) {
  const pendingReturn = readPendingHomeProductReturn(key);
  if (!pendingReturn) return false;

  const htmlEl = document.documentElement;
  const previousScrollBehavior = htmlEl.style.scrollBehavior;
  const targetY = Math.max(0, getHomeProductRestoreY(pendingReturn));
  htmlEl.classList.add(HOME_RETURN_LAYOUT_CLASS);
  htmlEl.style.scrollBehavior = "auto";

  window.scrollTo({
    left: Number(pendingReturn.scrollX || 0),
    top: targetY,
    behavior: "auto",
  });

  window.requestAnimationFrame(() => {
    htmlEl.style.scrollBehavior = previousScrollBehavior;
  });

  return true;
}

function setNavigationMode(mode) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(NAVIGATION_MODE_KEY, mode);
}

function readNavigationMode() {
  if (typeof window === "undefined") return "";
  return sessionStorage.getItem(NAVIGATION_MODE_KEY) || "";
}

function clearNavigationMode() {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(NAVIGATION_MODE_KEY);
}

function saveSourceReturn(payload) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(SOURCE_RETURN_KEY, JSON.stringify(payload));
}

function readSourceReturn() {
  if (typeof window === "undefined") return null;

  const saved = sessionStorage.getItem(SOURCE_RETURN_KEY);
  if (!saved) return null;

  try {
    return JSON.parse(saved);
  } catch {
    sessionStorage.removeItem(SOURCE_RETURN_KEY);
    return null;
  }
}

function clearSourceReturn() {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(SOURCE_RETURN_KEY);
}

function getSourceAnchor(sourceElement) {
  return sourceElement instanceof Element
    ? sourceElement.closest("[data-scroll-anchor]")
    : null;
}

function getAnchorViewportTop(sourceAnchor) {
  return sourceAnchor.getBoundingClientRect().top;
}

function getAnchorMemory(sourceAnchor) {
  if (!sourceAnchor) return null;

  const root = sourceAnchor.closest(
    "[data-scroll-memory][id], section[id], main[id], [data-scroll-section][id]",
  );

  return {
    scope: sourceAnchor.dataset.scrollScope || "",
    recordId: sourceAnchor.dataset.scrollRecordId || "",
    cardIndex: sourceAnchor.dataset.scrollCardIndex || "",
    viewportTop: getAnchorViewportTop(sourceAnchor),
    rootId: root?.id || "",
  };
}

function isHomeProductAnchor(sourceAnchor) {
  return sourceAnchor?.dataset?.scrollScope === "home-products";
}

function getRouteSection(sourceElement) {
  if (sourceElement instanceof Element) {
    const sourceSection = sourceElement.closest(
      "section[id], main[id], [data-scroll-section][id]",
    );
    if (sourceSection) return sourceSection;
  }

  const viewportAnchor =
    window.scrollY + Math.min(window.innerHeight * 0.35, 260);
  let bestSection = null;
  let bestTop = -Infinity;

  document
    .querySelectorAll("section[id], main[id], [data-scroll-section][id]")
    .forEach((section) => {
      const top = section.getBoundingClientRect().top + window.scrollY;

      if (top <= viewportAnchor && top > bestTop) {
        bestTop = top;
        bestSection = section;
      }
    });

  return bestSection;
}

function getHorizontalPositions() {
  const positions = {};

  document
    .querySelectorAll(
      "[data-scroll-memory][id], .api-category-track[id], .recently-viewed-track[id]",
    )
    .forEach((element) => {
      positions[element.id] = element.scrollLeft;
    });

  return positions;
}

function saveScrollPosition(key, sourceElement = null, options = {}) {
  if (typeof window === "undefined" || !key) return;

  const section = getRouteSection(sourceElement);
  const sourceAnchor = options.ignoreAnchor
    ? null
    : getSourceAnchor(sourceElement);
  const sectionTop = section
    ? section.getBoundingClientRect().top + window.scrollY
    : 0;

  sessionStorage.setItem(
    `${STORAGE_PREFIX}${key}`,
    JSON.stringify({
      scrollX: window.scrollX,
      scrollY: window.scrollY,
      sectionId: section?.id || "",
      sectionOffset: section ? window.scrollY - sectionTop : 0,
      sourceAnchor: getAnchorMemory(sourceAnchor),
      horizontalPositions: getHorizontalPositions(),
    }),
  );
}

function readScrollPosition(key) {
  if (typeof window === "undefined" || !key) return;

  const saved = sessionStorage.getItem(`${STORAGE_PREFIX}${key}`);
  if (!saved) return null;

  try {
    return JSON.parse(saved);
  } catch {
    sessionStorage.removeItem(`${STORAGE_PREFIX}${key}`);
    return null;
  }
}

function restoreHorizontalPositions(position) {
  Object.entries(position.horizontalPositions || {}).forEach(
    ([elementId, scrollLeft]) => {
      const element = document.getElementById(elementId);
      if (element) element.scrollLeft = Number(scrollLeft || 0);
    },
  );
}

function escapeAttributeValue(value) {
  return String(value || "")
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"');
}

function findScrollAnchor(anchor) {
  if (!anchor?.scope) return null;

  const scope = escapeAttributeValue(anchor.scope);
  const recordId = escapeAttributeValue(anchor.recordId);
  const cardIndex = escapeAttributeValue(anchor.cardIndex);
  const root = anchor.rootId ? document.getElementById(anchor.rootId) : null;
  const searchRoot = root || document;
  const selectors = [];

  if (recordId) {
    selectors.push(
      `[data-scroll-anchor][data-scroll-scope="${scope}"][data-scroll-record-id="${recordId}"]`,
    );
  }

  if (cardIndex) {
    selectors.push(
      `[data-scroll-anchor][data-scroll-scope="${scope}"][data-scroll-card-index="${cardIndex}"]`,
    );
  }

  selectors.push(`[data-scroll-anchor][data-scroll-scope="${scope}"]`);

  for (const selector of selectors) {
    const match = searchRoot.querySelector(selector);
    if (match) return match;
  }

  return null;
}

function startRestoring() {
  document.documentElement.classList.add(RESTORING_CLASS);
  document.documentElement.style.scrollBehavior = "auto";
}

function finishRestoring() {
  document.documentElement.style.scrollBehavior = "";
  document.documentElement.classList.remove(RESTORING_CLASS);
}

export default function ScrollRestoration() {
  const pathname = usePathname();
  const keyRef = useRef("");
  const frameRef = useRef(null);
  const restoreTimerRef = useRef(null);
  const browserHistoryMoveRef = useRef(false);
  const normalNavigationPendingRef = useRef(false);

  useEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }

    const saveBeforeNavigation = (event) => {
      const link = event.target?.closest?.("a[href]");
      if (!link) return;

      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return;

      const currentKey = keyRef.current || getCurrentWindowKey();
      const sourceAnchor = getSourceAnchor(link);
      const isShopProductSource = isHomeProductAnchor(sourceAnchor);

      saveScrollPosition(currentKey, link, {
        ignoreAnchor: isShopProductSource,
      });
      setNavigationMode("normal");
      normalNavigationPendingRef.current = true;

      if (sourceAnchor && !isShopProductSource) {
        saveSourceReturn({
          sourceKey: currentKey,
          targetKey: `${url.pathname || "/"}${url.search || ""}`,
          sourceAnchor: getAnchorMemory(sourceAnchor),
        });
      } else {
        clearSourceReturn();
      }
    };

    const markBrowserHistoryMove = () => {
      const currentKey = getCurrentWindowKey();
      const hasHomeProductReturn = hasPendingHomeProductReturn(currentKey);

      if (normalNavigationPendingRef.current && !hasHomeProductReturn) return;

      setNavigationMode("history");
      browserHistoryMoveRef.current = true;
      normalNavigationPendingRef.current = false;

      if (restoreHomeProductSavedScroll(currentKey)) {
        finishRestoring();
      } else {
        startRestoring();
      }
    };

    window.addEventListener("pointerdown", saveBeforeNavigation, true);
    window.addEventListener("click", saveBeforeNavigation, true);
    window.addEventListener("popstate", markBrowserHistoryMove);

    return () => {
      window.removeEventListener("pointerdown", saveBeforeNavigation, true);
      window.removeEventListener("click", saveBeforeNavigation, true);
      window.removeEventListener("popstate", markBrowserHistoryMove);
    };
  }, [pathname]);

  useLayoutEffect(() => {
    const nextKey = getScrollKey(pathname);
    const previousKey = keyRef.current;
    const navigationMode = readNavigationMode();
    const sourceReturn = readSourceReturn();
    const shouldRestoreFromSource =
      navigationMode !== "normal" &&
      sourceReturn?.sourceKey === nextKey &&
      Boolean(readScrollPosition(nextKey));
    const shouldRestoreHomeProduct = hasPendingHomeProductReturn(nextKey);

    keyRef.current = nextKey;

    if (restoreTimerRef.current) {
      window.clearTimeout(restoreTimerRef.current);
      restoreTimerRef.current = null;
    }
    let homeProductRestoreHandler = null;

    const waitForHomeProductRestore = () => {
      let finished = false;

      homeProductRestoreHandler = () => {
        if (finished) return;

        finished = true;
        window.removeEventListener(
          HOME_PRODUCT_RESTORED_EVENT,
          homeProductRestoreHandler,
        );

        if (restoreTimerRef.current) {
          window.clearTimeout(restoreTimerRef.current);
          restoreTimerRef.current = null;
        }

        finishRestoring();
        clearSourceReturn();
      };

      window.addEventListener(
        HOME_PRODUCT_RESTORED_EVENT,
        homeProductRestoreHandler,
        { once: true },
      );

      restoreTimerRef.current = window.setTimeout(
        homeProductRestoreHandler,
        5000,
      );
    };

    const restoreRouteMemory = () => {
      const position = readScrollPosition(nextKey);
      let anchorObserver = null;

      if (!position) {
        window.scrollTo({ top: 0, left: 0, behavior: "auto" });
        finishRestoring();
        return;
      }

      let attempts = 0;

      const restore = () => {
        anchorObserver?.disconnect();
        anchorObserver = null;

        let targetY = Number(position.scrollY || position.y || 0);
        let anchorIsReady = true;
        const sourceAnchor =
          position.sourceAnchor || sourceReturn?.sourceAnchor || null;

        if (sourceAnchor?.scope) {
          const sourceElement = findScrollAnchor(sourceAnchor);

          anchorIsReady = Boolean(sourceElement);

          if (sourceElement) {
            targetY =
              sourceElement.getBoundingClientRect().top +
              window.scrollY -
              Number(sourceAnchor.viewportTop || 0);
          }
        } else if (position.sectionId) {
          const section = document.getElementById(position.sectionId);

          if (section) {
            const sectionTop =
              section.getBoundingClientRect().top + window.scrollY;
            targetY = sectionTop + Number(position.sectionOffset || 0);
          }
        }

        const maxScroll = Math.max(
          0,
          document.documentElement.scrollHeight - window.innerHeight,
        );
        const pageIsReady = maxScroll >= targetY - 15;

        if (
          (!anchorIsReady || !pageIsReady) &&
          attempts < MAX_RESTORE_ATTEMPTS
        ) {
          attempts += 1;

          if (
            !anchorIsReady &&
            sourceAnchor?.scope &&
            "MutationObserver" in window
          ) {
            const observerRoot =
              (sourceAnchor.rootId &&
                document.getElementById(sourceAnchor.rootId)) ||
              document.body;

            if (observerRoot) {
              anchorObserver = new MutationObserver(() => {
                if (findScrollAnchor(sourceAnchor)) {
                  window.clearTimeout(restoreTimerRef.current);
                  restoreTimerRef.current = null;
                  restore();
                }
              });
              anchorObserver.observe(observerRoot, {
                childList: true,
                subtree: true,
              });
            }
          }

          restoreTimerRef.current = window.setTimeout(restore, 30);
          return;
        }

        window.scrollTo({
          left: Number(position.scrollX || position.x || 0),
          top: Math.min(Math.max(0, targetY), maxScroll),
          behavior: "auto",
        });
        restoreHorizontalPositions(position);

        window.requestAnimationFrame(() => {
          anchorObserver?.disconnect();
          finishRestoring();
          restoreTimerRef.current = null;
          clearSourceReturn();
        });
      };

      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          restore();
        });
      });
    };

    if (shouldRestoreHomeProduct) {
      normalNavigationPendingRef.current = false;
      browserHistoryMoveRef.current = false;
      clearNavigationMode();
      finishRestoring();
      restoreHomeProductSavedScroll(nextKey);
      waitForHomeProductRestore();
    } else if (
      normalNavigationPendingRef.current ||
      navigationMode === "normal"
    ) {
      normalNavigationPendingRef.current = false;
      browserHistoryMoveRef.current = false;
      finishRestoring();
      clearNavigationMode();

      if (sourceReturn?.targetKey !== nextKey) {
        clearSourceReturn();
      }

      window.requestAnimationFrame(() => {
        window.scrollTo({ left: 0, top: 0, behavior: "auto" });
      });
    } else if (browserHistoryMoveRef.current || shouldRestoreFromSource) {
      browserHistoryMoveRef.current = false;
      clearNavigationMode();

      startRestoring();
      restoreRouteMemory();
    } else if (previousKey && previousKey !== nextKey) {
      finishRestoring();
      clearNavigationMode();

      window.requestAnimationFrame(() => {
        window.scrollTo({ left: 0, top: 0, behavior: "auto" });
      });
    }

    const handleScroll = () => {
      if (document.documentElement.classList.contains(RESTORING_CLASS)) {
        return;
      }

      if (frameRef.current) return;

      frameRef.current = window.requestAnimationFrame(() => {
        saveScrollPosition(nextKey);
        frameRef.current = null;
      });
    };
    const handleBeforeUnload = () => saveScrollPosition(nextKey);

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      if (frameRef.current) {
        window.cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }

      if (restoreTimerRef.current) {
        window.clearTimeout(restoreTimerRef.current);
        restoreTimerRef.current = null;
      }

      if (homeProductRestoreHandler) {
        window.removeEventListener(
          HOME_PRODUCT_RESTORED_EVENT,
          homeProductRestoreHandler,
        );
      }

      if (
        !document.documentElement.classList.contains(RESTORING_CLASS) &&
        getCurrentWindowKey() === nextKey
      ) {
        saveScrollPosition(nextKey);
      }

      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [pathname]);

  return null;
}
