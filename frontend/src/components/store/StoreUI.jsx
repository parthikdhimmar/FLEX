"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { apiFetch, formatPrice, getDiscountPercent, preloadApi } from "@/lib/api";
import { getCurrentUserId, revokeSession } from "@/lib/auth";
import { EVENTS } from "@/lib/constants";
import { showToast } from "@/lib/toast";
import { preloadProduct, searchProducts } from "@/features/products/api";
import { addCartItem, getCart } from "@/features/cart/api";
import {
  addFavorite,
  getFavorites,
  removeFavorite,
} from "@/features/favorites/api";
import { useApi } from "@/hooks/useApi";
import RecentlyViewedSection from "./RecentlyViewedSection";
import { Icon } from "./Icons";
import ConfirmDialog from "./ConfirmDialog";
import {
  ApiMessage,
  FeatureStrip,
  PageHeading,
  SignInRequired,
  StoreFooter,
} from "./StorePrimitives";

const FAST_ROUTE_PREFETCHES = [
  "/",
  "/men",
  "/women",
  "/categories",
  "/collections",
  "/new-arrivals",
  "/trending",
  "/shop",
  "/cart",
  "/login",
];

const FAST_API_PREFETCHES = [
  "/products",
  "/products?category=Men",
  "/products?category=Women",
  "/products?trending=true",
  "/products?newOnly=true",
  "/categories",
];

const HOME_SKIP_INTRO_KEY = "flex-home-skip-intro-next";

export function StoreHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const [signOutDialogOpen, setSignOutDialogOpen] = useState(false);

  /* =========================================================
     FINAL ACTIVE TOPBAR LINK BY PAGE
  ========================================================= */
  const router = useRouter();
  const pathname = usePathname() || "/";

  const isActive = (href) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  // Sign Out is an action, not a destination. It must never receive the
  // selected navigation style, especially when the current route is /login.
  const isDrawerItemActive = (label, href) => label !== "Sign Out" && isActive(href);

  const closePanels = () => {
    setMenuOpen(false);
    setSearchOpen(false);
  };

  const signOut = (event) => {
    event.preventDefault();
    setSignOutDialogOpen(true);
  };

  const confirmSignOut = async () => {
    setSignOutDialogOpen(false);
    await revokeSession();
    closePanels();
    router.push("/login");
  };

  const markHomeNavigation = () => {
    try {
      sessionStorage.setItem(HOME_SKIP_INTRO_KEY, "1");
    } catch {
      // Ignore storage limits/private mode.
    }
  };

  const refreshCartCount = async () => {
    const userId = getCurrentUserId();
    if (!userId) {
      setCartCount(0);
      return;
    }

    try {
      const cart = await getCart(userId);
      const items = Array.isArray(cart?.items) ? cart.items : [];
      const nextCount = items.reduce((total, item) => {
        const quantity = Number(item?.quantity ?? 1);
        return (
          total + (Number.isFinite(quantity) && quantity > 0 ? quantity : 1)
        );
      }, 0);

      setCartCount(nextCount);
    } catch {
      setCartCount(0);
    }
  };

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("search") === "1"
    ) {
      setSearchOpen(true);
    }
  }, []);

  useEffect(() => {
    refreshCartCount();

    window.addEventListener(EVENTS.cartUpdated, refreshCartCount);
    window.addEventListener("storage", refreshCartCount);

    return () => {
      window.removeEventListener(EVENTS.cartUpdated, refreshCartCount);
      window.removeEventListener("storage", refreshCartCount);
    };
  }, [pathname]);

  useEffect(() => {
    const warmFastPages = () => {
      FAST_ROUTE_PREFETCHES.forEach((route) => router.prefetch(route));
      FAST_API_PREFETCHES.forEach((path) => preloadApi(path));
    };

    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(warmFastPages, { timeout: 1800 });
      return () => window.cancelIdleCallback(id);
    }

    const timer = window.setTimeout(warmFastPages, 800);
    return () => window.clearTimeout(timer);
  }, [router]);

  useEffect(() => {
    if (!searchOpen || query.trim().length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }

    const timer = window.setTimeout(async () => {
      setLoading(true);

      try {
        setResults(await searchProducts(query));
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => window.clearTimeout(timer);
  }, [query, searchOpen]);

  /* Lock page scrolling while the drawer/search is open. */
  useEffect(() => {
    document.body.classList.toggle("store-panel-open", menuOpen || searchOpen);

    return () => {
      document.body.classList.remove("store-panel-open");
    };
  }, [menuOpen, searchOpen]);

  /* Close drawer/search using the Escape key. */
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        closePanels();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  /*
    SMART INNER-PAGE HEADER
    SCROLL DOWN = HIDE
    SCROLL UP = SHOW
  */
  useEffect(() => {
    const header = document.getElementById("storeHeader");

    if (!header) {
      return;
    }

    const topLimit = 4;
    const hideDistance = 8;
    const showDistance = 6;

    let previousScrollY = Math.max(window.scrollY, 0);

    let downwardDistance = 0;
    let upwardDistance = 0;
    let animationFrameId = 0;
    let touchStartY = null;

    // SHOW THE COMPLETE INNER-PAGE HEADER
    const showHeader = () => {
      header.classList.remove("store-header-hidden");
    };

    // HIDE THE COMPLETE INNER-PAGE HEADER
    const hideHeader = () => {
      if (window.scrollY > header.offsetHeight && !menuOpen && !searchOpen) {
        header.classList.add("store-header-hidden");
      }
    };

    // UPDATE THE HEADER USING SCROLL DIRECTION
    const updateHeader = () => {
      const currentScrollY = Math.max(window.scrollY, 0);

      const difference = currentScrollY - previousScrollY;

      header.classList.toggle(
        "store-header-scrolled",
        currentScrollY > topLimit,
      );

      // ALWAYS SHOW HEADER AT PAGE TOP OR WITH OPEN PANEL
      if (currentScrollY <= topLimit || menuOpen || searchOpen) {
        showHeader();

        downwardDistance = 0;
        upwardDistance = 0;
        previousScrollY = currentScrollY;
        animationFrameId = 0;

        return;
      }

      // HIDE HEADER WHEN SCROLLING DOWN
      if (difference > 0) {
        downwardDistance += difference;
        upwardDistance = 0;

        if (downwardDistance >= hideDistance) {
          hideHeader();
          downwardDistance = 0;
        }
      }

      // SHOW HEADER WHEN SCROLLING UP
      if (difference < 0) {
        upwardDistance += Math.abs(difference);

        downwardDistance = 0;

        if (upwardDistance >= showDistance) {
          showHeader();
          upwardDistance = 0;
        }
      }

      previousScrollY = currentScrollY;
      animationFrameId = 0;
    };

    // USE ONE ANIMATION FRAME FOR SMOOTH SCROLLING
    const handleScroll = () => {
      if (animationFrameId) {
        return;
      }

      animationFrameId = window.requestAnimationFrame(updateHeader);
    };

    // FIX THE HEADER AT THE BOTTOM OF A PAGE
    const handleWheel = (event) => {
      if (window.scrollY <= topLimit || menuOpen || searchOpen) {
        showHeader();
        return;
      }

      if (event.deltaY > 4) {
        hideHeader();
      }

      if (event.deltaY < -4) {
        showHeader();
      }
    };

    // STORE MOBILE TOUCH START POSITION
    const handleTouchStart = (event) => {
      touchStartY = event.touches[0]?.clientY ?? null;
    };

    // CONTROL HEADER USING MOBILE TOUCH DIRECTION
    const handleTouchMove = (event) => {
      const currentTouchY = event.touches[0]?.clientY;

      if (touchStartY === null || currentTouchY === undefined) {
        return;
      }

      const touchDifference = touchStartY - currentTouchY;

      if (window.scrollY <= topLimit || menuOpen || searchOpen) {
        showHeader();
      } else if (touchDifference > 6) {
        hideHeader();
      } else if (touchDifference < -6) {
        showHeader();
      }

      touchStartY = currentTouchY;
    };

    updateHeader();

    window.addEventListener("scroll", handleScroll, { passive: true });

    window.addEventListener("wheel", handleWheel, { passive: true });

    window.addEventListener("touchstart", handleTouchStart, { passive: true });

    window.addEventListener("touchmove", handleTouchMove, { passive: true });

    // REMOVE ALL HEADER EVENTS
    return () => {
      window.removeEventListener("scroll", handleScroll);

      window.removeEventListener("wheel", handleWheel);

      window.removeEventListener("touchstart", handleTouchStart);

      window.removeEventListener("touchmove", handleTouchMove);

      if (animationFrameId) {
        window.cancelAnimationFrame(animationFrameId);
      }

      header.classList.remove("store-header-hidden");
    };
  }, [menuOpen, searchOpen]);

  const drawerItems = [
    {
      title: "Explore",
      links: [
        ["New Arrivals", "/new-arrivals", "plus"],
        ["Shop All", "/shop", "bag"],
      ],
    },
    {
      title: "My Account",
      links: [
        ["My Profile", "/profile", "user"],
        ["My Orders", "/orders", "box"],
        ["My Rewards", "/rewards", "gift"],
        ["Ratings & Reviews", "/ratings-reviews", "star"],
        ["Favorites", "/favorites", "heart"],
        ["Saved Addresses", "/saved-addresses", "pin"],
        ["Settings", "/settings", "settings"],
        ["Sign Out", "/login", "logout"],
      ],
    },
    {
      title: "Help",
      links: [
        ["Contact Support", "/contact-support", "headset"],
        ["About FLEX", "/about", "shield"],
      ],
    },
  ];

  return (
    <>
      <header className="store-header" id="storeHeader" suppressHydrationWarning>
        <nav className="store-nav store-nav-left" suppressHydrationWarning>
          <button
            className="store-menu-button"
            type="button"
            aria-label="Open side navigation"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
            suppressHydrationWarning
          >
            <span />
            <span />
            <span />
          </button>

          <Link
            href="/"
            className={isActive("/") ? "is-active" : ""}
            onClick={markHomeNavigation}
          >
            Home
          </Link>
          <Link href="/men" className={isActive("/men") ? "is-active" : ""}>
            Men
          </Link>
          <Link href="/women" className={isActive("/women") ? "is-active" : ""}>
            Women
          </Link>
          <Link
            href="/categories"
            className={isActive("/categories") ? "is-active" : ""}
          >
            Categories
          </Link>
        </nav>

        <Link
          className="store-brand"
          href="/"
          aria-label="FLEX home"
          onClick={markHomeNavigation}
        >
          <img
            className="brand-logo-image"
            src="/assets/images/flex-logo.png"
            alt="FLEX"
          />
        </Link>

        <nav className="store-nav store-nav-right" suppressHydrationWarning>
          <button
            className="store-search-button"
            type="button"
            aria-label="Search products"
            onClick={() => setSearchOpen(true)}
            suppressHydrationWarning
          >
            <Icon name="search" size={19} />
            <span>Search</span>
          </button>
          <Link
            href="/trending"
            className={isActive("/trending") ? "is-active" : ""}
          >
            Trending
          </Link>
          <Link
            href="/collections"
            className={isActive("/collections") ? "is-active" : ""}
          >
            Collections
          </Link>
          <Link href="/login" className={isActive("/login") ? "is-active" : ""}>
            Sign in
          </Link>

          <Link className="store-bag" href="/cart">
            <span>Bag</span>
            <b data-cart-count>{cartCount}</b>
          </Link>
        </nav>
      </header>

      <div
        className={`store-drawer-overlay ${menuOpen ? "open" : ""}`}
        aria-hidden={!menuOpen}
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) {
            setMenuOpen(false);
          }
        }}
      >
        <aside
          className={`store-drawer ${menuOpen ? "open" : ""}`}
          aria-hidden={!menuOpen}
        >
          <div className="store-drawer-brand">
            <span className="store-drawer-logo">F</span>
            <div>
              <strong>FLEX</strong>
              <small>Modern clothing</small>
            </div>
            <button
              type="button"
              aria-label="Close side navigation"
              onClick={() => setMenuOpen(false)}
            >
              <Icon name="x" size={18} />
            </button>
          </div>

          <div className="store-drawer-content">
            {drawerItems.map((section) => (
              <section className="store-drawer-section" key={section.title}>
                <p>{section.title}</p>

                <nav>
                  {section.links.map(([label, href, icon]) => (
                    <Link
                      className={isDrawerItemActive(label, href) ? "is-active" : ""}
                      data-navigation-action={label === "Sign Out" ? "sign-out" : undefined}
                      key={label}
                      href={href}
                      onClick={label === "Sign Out" ? signOut : closePanels}
                    >
                      <span className="store-drawer-link-icon">
                        <Icon name={icon} size={18} />
                      </span>
                      <span>{label}</span>
                    </Link>
                  ))}
                </nav>
              </section>
            ))}
          </div>
        </aside>
      </div>

      {searchOpen && (
        <div
          className="search-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSearchOpen(false);
            }
          }}
        >
          <div className="search-panel">
            <div className="search-box">
              <span className="search-box-icon">
                <Icon name="search" />
              </span>

              <input
                autoFocus
                placeholder="Search Products"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />

              <button
                type="button"
                aria-label="Close search"
                onClick={() => setSearchOpen(false)}
              >
                <Icon name="x" />
              </button>
            </div>

            <div className="search-results">
              <div className="search-results-head">
                <p>
                  <span>Search results</span>
                  <strong>
                    {query.trim().length < 2
                      ? "Type at least 2 characters"
                      : loading
                        ? "Looking through FLEX"
                        : `${results.length} match${results.length === 1 ? "" : "es"}`}
                  </strong>
                </p>
              </div>

              {query.trim().length < 2 && (
                <div className="search-empty-state">
                  <Icon name="search" size={22} />
                  <strong>Search FLEX products</strong>
                </div>
              )}

              {loading && (
                <div className="search-skeleton-list" aria-hidden="true">
                  {[0, 1, 2].map((item) => (
                    <div className="search-skeleton-item" key={item}>
                      <i />
                      <span>
                        <b />
                        <small />
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {!loading && query.trim().length >= 2 && results.length === 0 && (
                <div className="search-empty-state">
                  <Icon name="search" size={22} />
                  <strong>No products found.</strong>
                  <span>Check spelling or search another category.</span>
                </div>
              )}

              {!loading &&
                results.slice(0, 8).map((product, index) => (
                  <Link
                    key={product.id}
                    href={`/products/${product.id}`}
                    onClick={closePanels}
                    style={{ "--search-index": index }}
                  >
                    <span className="search-result-image">
                      <img src={product.imageUrl} alt="" />
                    </span>
                    <span className="search-result-copy">
                      <strong>{product.name}</strong>
                      <small>
                        {[product.color, product.categoryName]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    </span>
                    <b>{formatPrice(product.price)}</b>
                    <span className="search-result-arrow">
                      <Icon name="arrow" />
                    </span>
                  </Link>
                ))}
            </div>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={signOutDialogOpen}
        eyebrow="SIGN OUT"
        title="Leave your FLEX account?"
        message="You will need to sign in again to view your account and orders."
        confirmLabel="Sign out"
        icon="logout"
        onCancel={() => setSignOutDialogOpen(false)}
        onConfirm={confirmSignOut}
      />
    </>
  );
}
export function PageFrame({ children, footer = true }) {
  return (
    <div className="store-page">
      <StoreHeader />
      <main className="store-main">{children}</main>
      {footer && (
        <>
          <FeatureStrip />
          <StoreFooter />
        </>
      )}
    </div>
  );
}

export function ProductCard({
  product,
  onFavorite,
  onAddToCart,
  favorite = false,
  index = 0,
  scrollScope = "product-grid",
  showRating = false,
}) {
  const badge =
    scrollScope === "new-arrivals-grid"
      ? "NEW"
      : product.badge || (scrollScope === "trending-grid" ? "TRENDING" : "");
  const discountPercent = getDiscountPercent(product.price, product.compareAtPrice);

  return (
    <article
      className="api-product-card"
      data-scroll-anchor
      data-scroll-scope={scrollScope}
      data-scroll-record-id={product.id}
      data-scroll-card-index={index}
      onPointerEnter={() => preloadProduct(product.id)}
    >
      {/* OPEN THE EXISTING PRODUCT DETAILS PAGE */}
      <Link href={`/products/${product.id}`} className="product-image">
        <img
          src={product.imageUrl}
          alt={product.name}
          loading="lazy"
          decoding="async"
        />

        {badge && <span className="badge">{badge}</span>}
      </Link>

      <button
        className={`favorite-button ${favorite ? "active" : ""}`}
        onClick={() => onFavorite?.(product)}
        aria-label="Favorite"
        type="button"
      >
        <Icon name="heart" size={19} />
      </button>

      {onAddToCart && (
        <button
          className="product-card-cart-button"
          onClick={() => onAddToCart(product)}
          aria-label={`Add ${product.name} to cart`}
          type="button"
        >
          <Icon name="plus" size={20} />
        </button>
      )}

      <Link href={`/products/${product.id}`} className="product-info">
        <strong>{product.name}</strong>

        <small>
          {product.color} · {product.categoryName}
        </small>

        <div className="product-card-price">
          <b>{formatPrice(product.price)}</b>
          {discountPercent > 0 && <><span>{formatPrice(product.compareAtPrice)}</span><em>{discountPercent}% OFF</em></>}
        </div>
        {showRating && Number(product.rating) > 0 && Number(product.reviewCount) > 0 && (
          <span className="trending-product-rating" aria-label={`${product.rating} out of 5 stars`}>
            {Number(product.rating).toFixed(1)} <span aria-hidden="true">★</span>
          </span>
        )}
      </Link>
    </article>
  );
}

/*
  Shared products page used by:
  - Men's Collection
  - Women's Collection
  - New Arrivals
  - Shop pages

  Breadcrumb was removed to create a cleaner page header
  and reduce the large empty space below the top navigation.
*/
export function ProductGridPage({
  title,
  subtitle,
  query = "",
  gender = "",
  initialCategory = "",
  collectionSlug = "",
  trending = false,
  newArrivals = false,
}) {
  const allCategoryLabel = "All Categories";
  const allColorLabel = "All Colors";
  const allPriceLabel = "All Prices";

  const [categoryFilter, setCategoryFilter] = useState(allCategoryLabel);
  const [colorFilter, setColorFilter] = useState(allColorLabel);
  const [priceFilter, setPriceFilter] = useState(allPriceLabel);
  const [sortFilter, setSortFilter] = useState(trending ? "Trending" : "Newest");
  const [openFilter, setOpenFilter] = useState("");
  const [favoriteIds, setFavoriteIds] = useState(() => new Set());
  const [trendingIndex, setTrendingIndex] = useState(0);
  const [trendingPaused, setTrendingPaused] = useState(false);
  const toolbarRef = useRef(null);
  const productPath = collectionSlug
    ? `/collections/${collectionSlug}/products`
    : `/products${query}`;
  const { data, loading, error } = useApi(productPath, [productPath]);

  const scopedProducts = useMemo(() => {
    const records = Array.isArray(data) ? data : [];
    const requestedGender = String(gender || "").trim().toLowerCase();
    const productsByGender = requestedGender
      ? records.filter((product) => {
          const productGender = String(product.gender || "").trim().toLowerCase();
          const isRequestedGender = productGender === requestedGender;
          const isUnisexForGenderCollection =
            (requestedGender === "men" || requestedGender === "women") &&
            productGender === "unisex";

          return isRequestedGender || isUnisexForGenderCollection;
        })
      : records;

    return productsByGender;
  }, [data, gender]);

  const categories = useMemo(
    () => [
      ...new Set(
        scopedProducts.map((product) => product.categoryName).filter(Boolean),
      ),
    ],
    [scopedProducts],
  );
  const colors = useMemo(
    () => [
      ...new Set(
        scopedProducts.map((product) => product.color).filter(Boolean),
      ),
    ],
    [scopedProducts],
  );

  useEffect(() => {
    setCategoryFilter(initialCategory || allCategoryLabel);
  }, [allCategoryLabel, initialCategory]);

  useEffect(() => {
    let cancelled = false;

    const loadFavorites = async () => {
      const userId = getCurrentUserId();
      if (!userId) {
        setFavoriteIds(new Set());
        return;
      }

      try {
        const favorites = await getFavorites(userId);
        if (cancelled) return;

        const nextIds = new Set(
          (Array.isArray(favorites) ? favorites : [])
            .map((product) => Number(product?.id))
            .filter(Boolean),
        );
        setFavoriteIds(nextIds);
      } catch {
        // Keep product listing usable if favorites API is offline.
      }
    };

    loadFavorites();
    return () => {
      cancelled = true;
    };
  }, []);

  const priceRanges = useMemo(() => {
    const prices = scopedProducts
      .map((product) => Number(product.price || 0))
      .filter((price) => Number.isFinite(price) && price > 0);

    const ranges = [
      { label: allPriceLabel, min: 0, max: Infinity },
      { label: "Under ₹1,000", min: 0, max: 999 },
      { label: "₹1,000 - ₹1,999", min: 1000, max: 1999 },
      { label: "₹2,000 - ₹2,999", min: 2000, max: 2999 },
      { label: "₹3,000 - ₹3,999", min: 3000, max: 3999 },
      { label: "₹4,000 - ₹4,999", min: 4000, max: 4999 },
      { label: "₹5,000+", min: 5000, max: Infinity },
    ];

    if (!prices.length) {
      return [ranges[0]];
    }

    return ranges.filter(
      (range) =>
        range.label === allPriceLabel ||
        prices.some((price) => price >= range.min && price <= range.max),
    );
  }, [allPriceLabel, scopedProducts]);

  useEffect(() => {
    if (!priceRanges.some((range) => range.label === priceFilter)) {
      setPriceFilter(allPriceLabel);
    }
  }, [allPriceLabel, priceFilter, priceRanges]);

  useEffect(() => {
    const closeFilterMenu = (event) => {
      if (!toolbarRef.current?.contains(event.target)) {
        setOpenFilter("");
      }
    };

    window.addEventListener("pointerdown", closeFilterMenu);
    return () => window.removeEventListener("pointerdown", closeFilterMenu);
  }, []);

  const products = useMemo(() => {
    const filteredProducts = scopedProducts.filter((product) => {
      const price = Number(product.price || 0);
      const activePriceRange = priceRanges.find(
        (range) => range.label === priceFilter,
      );
      const categoryMatches =
        categoryFilter === allCategoryLabel ||
        product.categoryName === categoryFilter;
      const colorMatches =
        colorFilter === allColorLabel || product.color === colorFilter;
      const priceMatches =
        !activePriceRange ||
        activePriceRange.label === allPriceLabel ||
        (price >= activePriceRange.min && price <= activePriceRange.max);

      return categoryMatches && colorMatches && priceMatches;
    });

    return [...filteredProducts].sort((first, second) => {
      if (sortFilter === "Trending") {
        return 0;
      }

      if (sortFilter === "Price: Low") {
        return Number(first.price || 0) - Number(second.price || 0);
      }

      if (sortFilter === "Price: High") {
        return Number(second.price || 0) - Number(first.price || 0);
      }

      if (sortFilter === "Name A-Z") {
        return String(first.name || "").localeCompare(
          String(second.name || ""),
        );
      }

      return Number(first.sortOrder || 0) - Number(second.sortOrder || 0);
    });
  }, [
    allCategoryLabel,
    allColorLabel,
    allPriceLabel,
    categoryFilter,
    colorFilter,
    priceFilter,
    priceRanges,
    scopedProducts,
    sortFilter,
  ]);
  const filterOptions = {
    categories: [allCategoryLabel, ...categories],
    colors: [allColorLabel, ...colors],
    sort: ["Newest", ...(trending ? ["Trending"] : []), "Price: Low", "Price: High", "Name A-Z"],
    prices: priceRanges.map((range) => range.label),
  };

  const handleAddToCart = async (product) => {
    const userId = getCurrentUserId();
    if (!userId) {
      showToast("Please sign in to add items to your bag.", "error");
      return;
    }

    try {
      await addCartItem(userId, {
        productId: product.id,
        quantity: 1,
        size: "M",
      });

      window.dispatchEvent(new Event(EVENTS.cartUpdated));
      showToast("Added to bag.");
    } catch {
      showToast("Could not add to bag.", "error");
    }
  };

  const handleFavorite = async (product) => {
    const userId = getCurrentUserId();
    if (!userId) {
      showToast("Please sign in to save favorites.", "error");
      return;
    }

    const productId = Number(product?.id);
    if (!productId) return;

    const wasFavorite = favoriteIds.has(productId);
    setFavoriteIds((current) => {
      const next = new Set(current);
      if (wasFavorite) {
        next.delete(productId);
      } else {
        next.add(productId);
      }
      return next;
    });

    try {
      if (wasFavorite) {
        await removeFavorite(userId, productId);
        showToast("Removed from favorites.");
      } else {
        await addFavorite(userId, productId);
        showToast("Added to favorites.");
      }
    } catch {
      setFavoriteIds((current) => {
        const next = new Set(current);
        if (wasFavorite) {
          next.add(productId);
        } else {
          next.delete(productId);
        }
        return next;
      });
      showToast("Could not update favorites.", "error");
    }
  };

  const clearFilters = () => {
    setCategoryFilter(allCategoryLabel);
    setColorFilter(allColorLabel);
    setPriceFilter(allPriceLabel);
    setSortFilter("Newest");
  };
  const activeFilters =
    categoryFilter !== allCategoryLabel ||
    colorFilter !== allColorLabel ||
    priceFilter !== allPriceLabel ||
    sortFilter !== "Newest";

  useEffect(() => {
    setTrendingIndex((current) =>
      products.length ? Math.min(current, products.length - 1) : 0,
    );
  }, [products.length]);

  useEffect(() => {
    if (!trending || trendingPaused || products.length < 2) return undefined;

    const timer = window.setInterval(() => {
      setTrendingIndex((current) => (current + 1) % products.length);
    }, 4000);

    return () => window.clearInterval(timer);
  }, [products.length, trending, trendingPaused]);

  const moveTrending = (direction) => {
    if (!products.length) return;
    setTrendingIndex(
      (current) => (current + direction + products.length) % products.length,
    );
  };

  const activeTrendingProduct = trending ? products[trendingIndex] : null;

  const FilterSelect = ({ label, value, onChange, options }) => {
    const isOpen = openFilter === label;

    return (
      <div className={`collection-filter-pill ${isOpen ? "is-open" : ""}`}>
        <button
          className="collection-filter__trigger"
          type="button"
          onClick={() => setOpenFilter(isOpen ? "" : label)}
        >
          {label === "Category" && <Icon name="settings" size={17} />}
          <strong>{value}</strong>
          <Icon name="arrow" size={15} />
        </button>

        {isOpen && (
          <div className="collection-filter__menu">
            {options.map((option) => (
              <button
                className={option === value ? "is-selected" : ""}
                key={option}
                type="button"
                onClick={() => {
                  onChange(option);
                  setOpenFilter("");
                }}
              >
                {option}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <PageFrame>
      <section className={`gender-collection-page${newArrivals ? " new-arrivals-page" : ""}`}>
        <div className="gender-collection-heading">
          <PageHeading title={title} subtitle={subtitle} />
        </div>

        {!trending && !newArrivals && (
          <div className="collection-toolbar" ref={toolbarRef}>
            <div className="collection-toolbar__chips">
              <FilterSelect
                label="Category"
                value={categoryFilter}
                onChange={setCategoryFilter}
                options={filterOptions.categories}
              />
              <FilterSelect
                label="Color"
                value={colorFilter}
                onChange={setColorFilter}
                options={filterOptions.colors}
              />
              <FilterSelect
                label="Price"
                value={priceFilter}
                onChange={setPriceFilter}
                options={filterOptions.prices}
              />
              <FilterSelect
                label="Sort"
                value={sortFilter}
                onChange={setSortFilter}
                options={filterOptions.sort}
              />
              {activeFilters && (
                <button type="button" onClick={clearFilters}>
                  Clear
                </button>
              )}
            </div>
          </div>
        )}

        <ApiMessage
          loading={loading}
          error={error}
          empty={!loading && !error && !products.length}
        >
          {trending ? (
            <div className="trending-carousel" aria-label="Trending products carousel">
              <div
                className="trending-carousel__stage"
                onMouseEnter={() => setTrendingPaused(true)}
                onMouseLeave={() => setTrendingPaused(false)}
              >
                {products.map((product, index) => {
                  const rawOffset = (index - trendingIndex + products.length) % products.length;
                  const offset = rawOffset > products.length / 2 ? rawOffset - products.length : rawOffset;
                  if (Math.abs(offset) > 2) return null;
                  const position = Math.max(-2, Math.min(2, offset));
                  const cardClass = position === 0 ? "is-center" : Math.abs(position) === 1 ? "is-near" : "is-far";

                  return (
                    <div
                      className={`trending-carousel__card ${cardClass}`}
                      key={product.id}
                      style={{ "--carousel-position": position }}
                    >
                      <span className="trending-card-rank" aria-hidden="true">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <ProductCard
                        product={product}
                        index={index}
                        onAddToCart={handleAddToCart}
                        onFavorite={handleFavorite}
                        favorite={favoriteIds.has(Number(product.id))}
                        scrollScope="trending-grid"
                        showRating
                      />
                    </div>
                  );
                })}
              </div>
              {activeTrendingProduct && (
                <div className="trending-carousel__active-product">
                  <span>{activeTrendingProduct.categoryName || "FLEX ESSENTIAL"}</span>
                  <strong>{activeTrendingProduct.name}</strong>
                  <b>{formatPrice(activeTrendingProduct.price)}</b>
                  {Number(activeTrendingProduct.rating) > 0 && Number(activeTrendingProduct.reviewCount) > 0 && (
                    <em>{Number(activeTrendingProduct.rating).toFixed(1)} <span aria-hidden="true">★</span></em>
                  )}
                </div>
              )}
              <div className="trending-carousel__controls">
                <button type="button" onClick={() => moveTrending(-1)} aria-label="Previous trending product">
                  <Icon name="arrow" size={18} />
                </button>
                <span>{String(trendingIndex + 1).padStart(2, "0")} / {String(products.length).padStart(2, "0")}</span>
                <button type="button" onClick={() => moveTrending(1)} aria-label="Next trending product">
                  <Icon name="arrow" size={18} />
                </button>
              </div>
              <div className="trending-carousel__progress" aria-label="Trending product progress">
                {products.map((product, index) => (
                  <button
                    key={product.id}
                    className={index === trendingIndex ? "is-active" : ""}
                    type="button"
                    onClick={() => setTrendingIndex(index)}
                    aria-label={`Show trending product ${index + 1}`}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="api-product-grid api-product-grid--collection">
              {products.map((product, index) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  index={index}
                  onAddToCart={handleAddToCart}
                  onFavorite={handleFavorite}
                  favorite={favoriteIds.has(Number(product.id))}
                  scrollScope={newArrivals ? "new-arrivals-grid" : "product-grid"}
                />
              ))}
            </div>
          )}
        </ApiMessage>
      </section>
      {trending && <RecentlyViewedSection compact />}
    </PageFrame>
  );
}

export function AccountLayout({ children }) {
  return (
    <PageFrame>
      <section className="account-content account-content--full">
        {children}
      </section>
    </PageFrame>
  );
}

export {
  ApiMessage,
  apiFetch,
  formatPrice,
  getCurrentUserId,
  Icon,
  PageHeading,
  SignInRequired,
  useApi,
};
