"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { formatPrice } from "@/lib/api";
import { EVENTS } from "@/lib/constants";
import { addCartItem, getCart } from "@/features/cart/api";
import { getProducts, preloadProduct } from "@/features/products/api";
import { getCurrentUserId } from "@/lib/auth";
import { showToast } from "@/lib/toast";
import CategoryScroller from "./CategoryScroller";
import RecentlyViewedSection from "./RecentlyViewedSection";

const HOME_PRODUCTS_CACHE_KEY = "flex-home-products-cache";
const HOME_PRODUCTS_PAGE_KEY = "flex-home-products-page";
const HOME_PRODUCT_RESTORED_EVENT = "flex:home-products-restored";
const HOME_PRODUCT_RETURN_KEY = "flex-home-product-return";
const HOME_RETURN_LAYOUT_CLASS = "flex-home-return-layout";
const HOME_PRODUCTS_PAGE_SIZE = 12;
const CART_FLY_ACTIVE_CLASS = "cart-fly-active";
const CART_FLY_MEASURING_CLASS = "cart-fly-measuring";
const CART_FLY_TARGET_CLASS = "cart-fly-target";

let activeCartFlyAnimations = 0;

function readStoredHomePage() {
  if (typeof window === "undefined") return 1;

  const savedPage = Number(sessionStorage.getItem(HOME_PRODUCTS_PAGE_KEY));
  return Number.isFinite(savedPage) && savedPage > 0 ? savedPage : 1;
}

function saveStoredHomePage(page) {
  if (typeof window === "undefined") return;

  try {
    sessionStorage.setItem(HOME_PRODUCTS_PAGE_KEY, String(page));
  } catch {
    // Ignore private mode/storage limits.
  }
}

function readCachedHomeProducts() {
  if (typeof window === "undefined") return [];

  try {
    const cachedProducts = sessionStorage.getItem(HOME_PRODUCTS_CACHE_KEY);
    const parsed = cachedProducts ? JSON.parse(cachedProducts) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveHomeProductReturn(productId, page, sourceElement) {
  if (typeof window === "undefined") return;

  const sourceCard = sourceElement?.closest?.(
    '[data-scroll-anchor][data-scroll-scope="home-products"]',
  );
  const rect = sourceCard?.getBoundingClientRect?.();
  const gridRoot = document.getElementById("homeProductGridRoot");
  const gridRect = gridRoot?.getBoundingClientRect?.();
  const header =
    document.querySelector(".home-page-shell .store-header") ||
    document.querySelector(".store-header");
  const headerHeight = header?.getBoundingClientRect?.().height || 88;
  const headerOffset = headerHeight + 18;
  const cardTopPage = rect ? rect.top + window.scrollY : window.scrollY;
  const gridTopPage = gridRect ? gridRect.top + window.scrollY : 0;
  const gridOffsetTop = rect && gridRect ? cardTopPage - gridTopPage : null;
  const restoreY = Math.max(0, cardTopPage - headerOffset);
  const visibleIndex = Array.from(
    gridRoot?.querySelectorAll?.(
      '[data-scroll-anchor][data-scroll-scope="home-products"]',
    ) || [],
  ).indexOf(sourceCard);

  try {
    sessionStorage.setItem(
      HOME_PRODUCT_RETURN_KEY,
      JSON.stringify({
        productId: String(productId),
        page,
        scrollX: window.scrollX,
        scrollY: window.scrollY,
        restoreY,
        cardTopPage,
        gridOffsetTop,
        headerOffset,
        visibleIndex,
        viewportTop: rect ? rect.top : 0,
        savedAt: Date.now(),
      }),
    );
  } catch {
    // Storage blocked (private mode / quota) — restore just won't run.
  }
}

function readHomeProductReturn() {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(HOME_PRODUCT_RETURN_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw);

    // Ignore anything older than 10 minutes — stale/leftover data.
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

function clearHomeProductReturn() {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(HOME_PRODUCT_RETURN_KEY);
  document.documentElement.classList.remove(HOME_RETURN_LAYOUT_CLASS);
}

function notifyHomeProductRestoreFinished() {
  if (typeof window === "undefined") return;
  document.documentElement.classList.remove(HOME_RETURN_LAYOUT_CLASS);
  window.dispatchEvent(new Event(HOME_PRODUCT_RESTORED_EVENT));
}

function getHomeBagButton() {
  if (typeof document === "undefined") return null;
  return (
    document.querySelector(".home-page-shell .store-header .store-bag") ||
    document.querySelector(".store-header .store-bag") ||
    document.querySelector(".site-header .bag-button")
  );
}

function getCartItemCount(cart) {
  const items = Array.isArray(cart?.items) ? cart.items : [];
  return items.reduce((total, item) => {
    const quantity = Number(item?.quantity ?? 1);
    return total + (Number.isFinite(quantity) && quantity > 0 ? quantity : 1);
  }, 0);
}

function setHomeBagCount(count) {
  if (typeof document === "undefined") return;

  document.querySelectorAll("[data-cart-count]").forEach((element) => {
    element.textContent = String(count);
  });
}

function notifyCartUpdated() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(EVENTS.cartUpdated));
  }
}

function incrementHomeBagCount() {
  if (typeof document === "undefined") return;

  document.querySelectorAll("[data-cart-count]").forEach((element) => {
    const currentCount = Number(element.textContent || 0);
    element.textContent = String(
      (Number.isFinite(currentCount) ? currentCount : 0) + 1,
    );
  });
}

async function syncHomeBagCount(userId = getCurrentUserId()) {
  if (!userId) {
    setHomeBagCount(0);
    return false;
  }

  try {
    const cart = await getCart(userId);
    setHomeBagCount(getCartItemCount(cart));
    return true;
  } catch {
    return false;
  }
}

function lockHeaderForCartFly() {
  if (typeof document === "undefined") return;

  activeCartFlyAnimations += 1;
  document.body.classList.add(CART_FLY_ACTIVE_CLASS);
}

function unlockHeaderForCartFly() {
  if (typeof document === "undefined") return;

  activeCartFlyAnimations = Math.max(0, activeCartFlyAnimations - 1);

  if (activeCartFlyAnimations === 0) {
    document.body.classList.remove(
      CART_FLY_ACTIVE_CLASS,
      CART_FLY_MEASURING_CLASS,
    );
  }
}

function startCartFlyAnimation(sourceElement) {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return Promise.resolve();
  }

  const sourceImage =
    sourceElement
      ?.closest?.(".drop-card")
      ?.querySelector?.(".drop-card__pop") || null;
  const bagButton = getHomeBagButton();

  if (!sourceImage || !bagButton) {
    return Promise.resolve();
  }

  lockHeaderForCartFly();
  sourceImage.classList.add("is-adding-to-cart");

  return new Promise((resolve) => {
    document.body.classList.add(CART_FLY_MEASURING_CLASS);
    (
      document.querySelector(".home-page-shell .store-header") ||
      document.querySelector(".store-header") ||
      document.querySelector(".site-header")
    )?.offsetHeight;

    window.setTimeout(() => {
      document.body.classList.remove(CART_FLY_MEASURING_CLASS);

      window.requestAnimationFrame(() => {
        const startRect = sourceImage.getBoundingClientRect();
        const bagCount =
          bagButton.querySelector("[data-cart-count]") || bagButton;
        const targetRect = bagCount.getBoundingClientRect();

        if (!startRect.width || !startRect.height || !targetRect.width) {
          sourceImage.classList.remove("is-adding-to-cart");
          unlockHeaderForCartFly();
          resolve();
          return;
        }

        const clone = document.createElement("img");
        clone.alt = "";
        clone.setAttribute("aria-hidden", "true");
        clone.className = "cart-fly-clone";
        clone.src = sourceImage.currentSrc || sourceImage.src;
        clone.style.left = `${startRect.left}px`;
        clone.style.top = `${startRect.top}px`;
        clone.style.width = `${startRect.width}px`;
        clone.style.height = `${startRect.height}px`;
        clone.style.zIndex = "2147483647";

        document.body.appendChild(clone);
        bagButton.classList.add(CART_FLY_TARGET_CLASS);

        const targetX =
          targetRect.left +
          targetRect.width / 2 -
          startRect.left -
          startRect.width / 2;
        const targetY =
          targetRect.top +
          targetRect.height / 2 -
          startRect.top -
          startRect.height / 2;
        const midY = targetY * 0.5 - 36;
        const nearTargetY = targetY * 0.86 - 10;

        let finished = false;
        const finish = () => {
          if (finished) return;
          finished = true;

          clone.remove();
          window.setTimeout(() => {
            bagButton.classList.remove(CART_FLY_TARGET_CLASS);
            sourceImage.classList.remove("is-adding-to-cart");
            unlockHeaderForCartFly();
            resolve();
          }, 180);
        };

        if (clone.animate) {
          const animation = clone.animate(
            [
              {
                opacity: 1,
                transform: "translate3d(0, 0, 0) scale(1)",
              },
              {
                opacity: 1,
                transform: `translate3d(${targetX * 0.46}px, ${midY}px, 0) scale(0.68)`,
                offset: 0.46,
              },
              {
                opacity: 0.96,
                transform: `translate3d(${targetX * 0.86}px, ${nearTargetY}px, 0) scale(0.3)`,
                offset: 0.84,
              },
              {
                opacity: 0.34,
                transform: `translate3d(${targetX}px, ${targetY}px, 0) scale(0.14)`,
              },
            ],
            {
              duration: 1600,
              easing: "cubic-bezier(.2, .8, .2, 1)",
              fill: "forwards",
            },
          );

          animation.addEventListener("finish", finish, { once: true });
          animation.addEventListener("cancel", finish, { once: true });
          return;
        }

        clone.style.transition =
          "transform 1300ms cubic-bezier(.2, .8, .2, 1), opacity 1300ms ease";
        window.requestAnimationFrame(() => {
          clone.style.opacity = "0.34";
          clone.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) scale(0.14)`;
        });
        window.setTimeout(finish, 1320);
      });
    }, 120);
  });
}

async function addHomeProduct(product, sourceElement) {
  const userId = getCurrentUserId();
  if (!userId) {
    showToast("Please sign in to add items to your bag.", "error");
    return;
  }

  const flyAnimation = startCartFlyAnimation(sourceElement);

  try {
    await addCartItem(userId, {
      productId: product.id,
      quantity: 1,
      size: "M",
    });

    const synced = await syncHomeBagCount(userId);
    if (!synced) incrementHomeBagCount();
    notifyCartUpdated();
  } catch {
    // Keep the homepage available if the API is offline.
  } finally {
    await flyAnimation;
  }
}
function HomeProductGrid() {
  const [products, setProducts] = useState(readCachedHomeProducts);
  const [error, setError] = useState("");
  const [productsLoaded, setProductsLoaded] = useState(false);
  const [page, setPage] = useState(readStoredHomePage);
  const totalPages = Math.max(
    1,
    Math.ceil(products.length / HOME_PRODUCTS_PAGE_SIZE),
  );
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * HOME_PRODUCTS_PAGE_SIZE;
  const visibleProducts = products.slice(
    pageStart,
    pageStart + HOME_PRODUCTS_PAGE_SIZE,
  );

  /* =========================================================
     FINAL VISIBLE FLEX CENTRE SHAPE
     SHOP THE DROP - REFS SO RESTORE ALWAYS SEES FRESH DATA
     These mirror the state above. A popstate listener attached
     once on mount can't see new state through normal closures,
     but it CAN always read these refs, since refs update every
     render without needing the listener to be re-attached.
  ========================================================= */
  const productsRef = useRef(products);
  const safePageRef = useRef(safePage);
  const productsLoadedRef = useRef(productsLoaded);
  const restoreBusyRef = useRef(false);

  useEffect(() => {
    productsRef.current = products;
  }, [products]);

  useEffect(() => {
    safePageRef.current = safePage;
  }, [safePage]);

  useEffect(() => {
    productsLoadedRef.current = productsLoaded;
  }, [productsLoaded]);

  useEffect(() => {
    syncHomeBagCount();
  }, []);

  function goToPage(nextPage) {
    const boundedPage = Math.min(Math.max(1, nextPage), totalPages);
    setPage(boundedPage);
    saveStoredHomePage(boundedPage);
  }

  // LOAD HOMEPAGE PRODUCT RECORDS ONLY FROM THE ASP.NET CORE API
  useEffect(() => {
    let cancelled = false;

    function fetchHomeProducts() {
      getProducts()
        .then((records) => {
          if (cancelled) return;

          setProducts(records);
          try {
            sessionStorage.setItem(
              HOME_PRODUCTS_CACHE_KEY,
              JSON.stringify(records),
            );
          } catch {
            // Ignore storage limits/private mode.
          }
        })
        .catch((requestError) => {
          if (!cancelled) setError(requestError.message);
        })
        .finally(() => {
          if (!cancelled) setProductsLoaded(true);
        });
    }

    fetchHomeProducts();

    const handleRevalidate = () => fetchHomeProducts();
    window.addEventListener("focus", handleRevalidate);
    window.addEventListener("flex:revalidate", handleRevalidate);

    return () => {
      cancelled = true;
      window.removeEventListener("focus", handleRevalidate);
      window.removeEventListener("flex:revalidate", handleRevalidate);
    };
  }, []);

  useEffect(() => {
    if (productsLoaded && page > totalPages) {
      goToPage(totalPages);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, totalPages, productsLoaded]);

  /* =========================================================
     FINAL VISIBLE FLEX CENTRE SHAPE
     SHOP THE DROP - RESTORE ENGINE
     Same logic as before, just pulled into its own function so
     it can be called from TWO places: the normal React effect
     below, AND a direct popstate listener (further down) that
     fires even when React skips re-running the effect because
     Next.js reused this page from its router cache.
  ========================================================= */
  function attemptHomeProductRestore() {
    if (typeof window === "undefined" || restoreBusyRef.current) return;

    const pendingReturn = readHomeProductReturn();
    if (!pendingReturn?.productId) return;

    const currentProducts = productsRef.current;

    if (!currentProducts.length) {
      if (productsLoadedRef.current) {
        clearHomeProductReturn();
        notifyHomeProductRestoreFinished();
      }
      return;
    }

    const productIndex = currentProducts.findIndex(
      (product) => String(product.id) === String(pendingReturn.productId),
    );

    if (productIndex < 0) {
      if (productsLoadedRef.current) {
        clearHomeProductReturn();
        notifyHomeProductRestoreFinished();
      }
      return;
    }

    const targetPage = Math.floor(productIndex / HOME_PRODUCTS_PAGE_SIZE) + 1;

    if (targetPage !== safePageRef.current) {
      setPage(targetPage);
      saveStoredHomePage(targetPage);
      return;
    }

    restoreBusyRef.current = true;

    let attempts = 0;
    const maxAttempts = 120;

    const getTargetCard = () =>
      document.querySelector(
        `#homeProductGridRoot [data-scroll-anchor][data-scroll-scope="home-products"][data-scroll-record-id="${pendingReturn.productId}"]`,
      );

    const getTargetScrollY = (targetCard) => {
      if (!targetCard) return null;

      const header =
        document.querySelector(".home-page-shell .store-header") ||
        document.querySelector(".store-header");
      const headerHeight = header?.getBoundingClientRect?.().height || 88;
      const desiredTop = headerHeight + 18;
      const gridRoot = document.getElementById("homeProductGridRoot");
      const gridRect = gridRoot?.getBoundingClientRect?.();
      const currentHeight = document.documentElement.scrollHeight;
      const cardTargetY =
        targetCard.getBoundingClientRect().top + window.scrollY - desiredTop;
      const gridTargetY =
        gridRect && Number.isFinite(Number(pendingReturn.gridOffsetTop))
          ? gridRect.top +
            window.scrollY +
            Number(pendingReturn.gridOffsetTop) -
            desiredTop
          : cardTargetY;
      const targetY =
        Math.abs(gridTargetY - cardTargetY) <= 24 ? gridTargetY : cardTargetY;
      const maxScroll = Math.max(0, currentHeight - window.innerHeight);
      return Math.min(Math.max(0, targetY), maxScroll);
    };

    const applyScroll = (targetCard) => {
      const finalY = getTargetScrollY(targetCard);
      if (finalY === null) return;

      if (Math.abs(window.scrollY - finalY) <= 2) return;

      const htmlEl = document.documentElement;
      const previousScrollBehavior = htmlEl.style.scrollBehavior;
      htmlEl.style.scrollBehavior = "auto";

      window.scrollTo({
        left: Number(pendingReturn.scrollX || 0),
        top: finalY,
        behavior: "auto",
      });

      window.requestAnimationFrame(() => {
        htmlEl.style.scrollBehavior = previousScrollBehavior;
      });
    };

    const poll = () => {
      const targetCard = getTargetCard();

      if (!targetCard && attempts < maxAttempts) {
        attempts += 1;
        window.setTimeout(poll, 25);
        return;
      }

      if (!targetCard) {
        restoreBusyRef.current = false;
        clearHomeProductReturn();
        notifyHomeProductRestoreFinished();
        return;
      }

      window.requestAnimationFrame(() => {
        applyScroll(targetCard);
        restoreBusyRef.current = false;
        clearHomeProductReturn();
        notifyHomeProductRestoreFinished();
      });
    };

    poll();
  }

  // Normal path — runs on real mount / real state changes.
  useLayoutEffect(() => {
    attemptHomeProductRestore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, safePage, productsLoaded]);

  /* =========================================================
     FINAL VISIBLE FLEX CENTRE SHAPE
     SHOP THE DROP - POPSTATE SAFETY NET
     Attached once, stays alive for the life of this component —
     including when Next.js reuses it from cache after Back,
     which is exactly when the effect above gets skipped.
  ========================================================= */
  useEffect(() => {
    window.addEventListener("popstate", attemptHomeProductRestore);
    return () => {
      window.removeEventListener("popstate", attemptHomeProductRestore);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      {error && <p className="api-inline-error">{error}</p>}

      <div className="drop-grid">
        {/* =========================================================
   HOME CARDS — POP-OUT FROM API imageUrl ONLY
   No hardcoded dash1 / isApex
========================================================= */}
        {visibleProducts.map((product, index) => (
          <article
            className="drop-card product-card reveal-card in-view"
            data-category={String(product.categoryName || "").toLowerCase()}
            data-price={formatPrice(product.price)}
            data-product={product.name}
            data-scroll-anchor
            data-scroll-scope="home-products"
            data-scroll-record-id={product.id}
            data-scroll-card-index={pageStart + index}
            key={product.id}
            onPointerEnter={() => preloadProduct(product.id)}
            style={{ transitionDelay: `${(index % 4) * 70}ms` }}
          >
            <div className="drop-card__media product-card__image">
              {/* Soft base (no animation) */}
              <div className="drop-card__base" />

              {/* Pop image = API imageUrl only */}
              <Link
                href={`/products/${product.id}`}
                className="drop-card__pop-link"
                aria-label={`Open ${product.name}`}
                onClick={(event) =>
                  saveHomeProductReturn(
                    product.id,
                    safePage,
                    event.currentTarget,
                  )
                }
                onPointerDown={(event) =>
                  saveHomeProductReturn(
                    product.id,
                    safePage,
                    event.currentTarget,
                  )
                }
              >
                <img
                  className="drop-card__pop"
                  alt={product.name}
                  loading="lazy"
                  src={product.imageUrl}
                />
              </Link>

              {product.badge && (
                <span className="drop-card__badge">{product.badge}</span>
              )}

              <button
                aria-label={`Add ${product.name} to bag`}
                onClick={(event) =>
                  addHomeProduct(product, event.currentTarget)
                }
                type="button"
              >
                +
              </button>
            </div>

            <Link
              href={`/products/${product.id}`}
              className="drop-card__info product-card__info"
              onClick={(event) =>
                saveHomeProductReturn(product.id, safePage, event.currentTarget)
              }
              onPointerDown={(event) =>
                saveHomeProductReturn(product.id, safePage, event.currentTarget)
              }
            >
              <div>
                <h3>{product.name}</h3>
                <small>
                  {product.color} · {product.categoryName}
                </small>
              </div>
              <p>{formatPrice(product.price)}</p>
            </Link>
          </article>
        ))}
      </div>

      {totalPages > 1 && (
        <nav className="drop-pagination" aria-label="Shop the Drop pages">
          <button
            aria-label="Previous products"
            disabled={safePage === 1}
            onClick={() => goToPage(safePage - 1)}
            type="button"
          >
            ←
          </button>

          {Array.from({ length: totalPages }, (_, index) => index + 1).map(
            (pageNumber) => (
              <button
                aria-label={`Open product page ${pageNumber}`}
                aria-current={pageNumber === safePage ? "page" : undefined}
                className={pageNumber === safePage ? "is-active" : ""}
                key={pageNumber}
                onClick={() => goToPage(pageNumber)}
                type="button"
              >
                {pageNumber}
              </button>
            ),
          )}

          <button
            aria-label="Next products"
            disabled={safePage === totalPages}
            onClick={() => goToPage(safePage + 1)}
            type="button"
          >
            →
          </button>
        </nav>
      )}
    </>
  );
}
export default function HomePortals() {
  const [targets, setTargets] = useState(null);

  // CONNECT REACT FEATURES TO THE EXISTING HOMEPAGE HTML PLACEHOLDERS
  useLayoutEffect(() => {
    setTargets({
      products: document.getElementById("homeProductGridRoot"),
      sections: document.getElementById("homeDynamicSectionsRoot"),
    });
  }, []);

  if (!targets?.products || !targets?.sections) return null;

  return (
    <>
      {createPortal(<HomeProductGrid />, targets.products)}
      {createPortal(
        <>
          {/* SHOW RECENT PRODUCTS AND CATEGORIES BEFORE SHOP THE DROP */}
          <RecentlyViewedSection home />
          <CategoryScroller />
        </>,
        targets.sections,
      )}
    </>
  );
}
