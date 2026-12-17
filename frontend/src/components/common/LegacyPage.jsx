"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

const HOME_SKIP_INTRO_KEY = "flex-home-skip-intro-next";

export default function LegacyPage({ html }) {
  // USE NEXT.JS NAVIGATION WITHOUT RELOADING THE WEBSITE
  const router = useRouter();

  // STORE THE LEGACY HTML ROOT ELEMENT
  const rootRef = useRef(null);

  /* =========================================================
   HOMEPAGE HERO: FULL INTRO ONCE, SLIDER-ONLY ON RETURN
========================================================= */
  useEffect(() => {
    const body = document.body;

    /*
      window.__flexHomeIntroSeen survives client-side route changes
      (leave home → come back) but is cleared on a hard browser refresh,
      so the full opening animation still plays after F5 / first load.
    */
    const skipIntroFromNavigation =
      sessionStorage.getItem(HOME_SKIP_INTRO_KEY) === "1";

    if (skipIntroFromNavigation) {
      sessionStorage.removeItem(HOME_SKIP_INTRO_KEY);
    }

    const introAlreadySeen =
      Boolean(window.__flexHomeIntroSeen) || skipIntroFromNavigation;

    // Always clear menu/cart state when entering home
    body.classList.remove("menu-open", "cart-open");
    /* =========================================================
   SET HOME-INTRO-SKIP SO HERO WORDS STAY FROZEN ON RETURN
========================================================= */
    if (introAlreadySeen) {
      // Return visit: jump straight to the finished layout.
      // home-intro-skip freezes DRESS BOLD / SEASON / MOMENT text (no motion).
      body.classList.add("home-intro-skip");
      body.classList.add(
        "is-ready",
        "intro-start",
        "phase-nav",
        "phase-settle",
        "phase-text",
        "phase-complete",
      );
      body.dataset.flexSkipIntro = "1";
    } else {
      // First visit / hard refresh: play the full opening animation
      body.classList.remove(
        "home-intro-skip",
        "is-ready",
        "intro-start",
        "phase-nav",
        "phase-settle",
        "phase-text",
        "phase-complete",
      );
      delete body.dataset.flexSkipIntro;
    }
    // REMOVE OLD SCRIPT SO IT CAN RUN AGAIN
    const existingScript = document.getElementById("flex-legacy-script");
    if (existingScript) {
      existingScript.remove();
    }

    // LOAD FRESH HOMEPAGE SCRIPT
    const script = document.createElement("script");
    script.id = "flex-legacy-script";
    script.src = `/legacy.js?v=${Date.now()}`;
    script.async = false;
    document.body.appendChild(script);

    return () => {
      /* =========================================================
   CLEAR HOME-INTRO-SKIP FLAG WHEN LEAVING HOME PAGE
========================================================= */
      body.classList.remove("menu-open", "cart-open", "home-intro-skip");
      delete body.dataset.flexSkipIntro;

      const scriptNode = document.getElementById("flex-legacy-script");
      if (scriptNode) {
        scriptNode.remove();
      }
    };
  }, []);

  /* =========================================================
   FINAL SAME HEADER SCROLL FIX
========================================================= */
  useEffect(() => {
    const header = document.getElementById("siteHeader");
    if (!header) return;

    const topLimit = 4;
    const hideDistance = 8;
    const showDistance = 6;

    let previousScrollY = Math.max(window.scrollY, 0);
    let downwardDistance = 0;
    let upwardDistance = 0;
    let animationFrameId = 0;
    let touchStartY = null;

    const showHeader = () => {
      header.classList.remove("home-header-hidden");
    };

    const hideHeader = () => {
      if (window.scrollY > header.offsetHeight) {
        header.classList.add("home-header-hidden");
      }
    };

    const updateHeader = () => {
      const currentScrollY = Math.max(window.scrollY, 0);
      const difference = currentScrollY - previousScrollY;

      header.classList.toggle(
        "home-header-scrolled",
        currentScrollY > topLimit,
      );

      if (currentScrollY <= topLimit) {
        showHeader();
        downwardDistance = 0;
        upwardDistance = 0;
        previousScrollY = currentScrollY;
        animationFrameId = 0;
        return;
      }

      if (difference > 0) {
        downwardDistance += difference;
        upwardDistance = 0;
        if (downwardDistance >= hideDistance) {
          hideHeader();
          downwardDistance = 0;
        }
      }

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

    const handleScroll = () => {
      if (animationFrameId) return;
      animationFrameId = window.requestAnimationFrame(updateHeader);
    };

    const handleWheel = (event) => {
      if (window.scrollY <= topLimit) {
        showHeader();
        return;
      }
      if (event.deltaY > 4) hideHeader();
      if (event.deltaY < -4) showHeader();
    };

    const handleTouchStart = (event) => {
      touchStartY = event.touches[0]?.clientY ?? null;
    };

    const handleTouchMove = (event) => {
      const currentTouchY = event.touches[0]?.clientY;
      if (touchStartY === null || currentTouchY === undefined) return;

      const touchDifference = touchStartY - currentTouchY;

      if (window.scrollY <= topLimit) {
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

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("wheel", handleWheel);
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchmove", handleTouchMove);
      if (animationFrameId) window.cancelAnimationFrame(animationFrameId);
      header.classList.remove("home-header-hidden", "home-header-scrolled");
    };
  }, []);

  useEffect(() => {
    const root = rootRef.current;

    if (!root) {
      return;
    }

    const resetMenuState = () => {
      document.body.classList.remove("menu-open");

      root.querySelectorAll("[data-menu-toggle]").forEach((button) => {
        button.setAttribute("aria-expanded", "false");
      });

      root.querySelector(".mobile-drawer")?.setAttribute("aria-hidden", "true");
    };

    // FIND A VALID INTERNAL WEBSITE LINK
    const getInternalUrl = (event) => {
      const target = event.target instanceof Element ? event.target : null;

      const anchor = target?.closest("a[href]");

      if (!anchor || !root.contains(anchor)) {
        return null;
      }

      // KEEP DOWNLOAD AND NEW-TAB LINKS WORKING NORMALLY
      if (anchor.target === "_blank" || anchor.hasAttribute("download")) {
        return null;
      }

      const url = new URL(anchor.href, window.location.href);

      // IGNORE EXTERNAL WEBSITE LINKS
      if (url.origin !== window.location.origin) {
        return null;
      }

      return url;
    };

    // OPEN INTERNAL PAGES WITHOUT A FULL BROWSER REFRESH
    const handleClick = (event) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const url = getInternalUrl(event);

      if (!url) {
        return;
      }

      const target = event.target instanceof Element ? event.target : null;

      const clickedDrawerLink = Boolean(
        target?.closest(".mobile-drawer a[href]"),
      );

      const currentPage = `${window.location.pathname}${window.location.search}`;

      const nextPage = `${url.pathname}${url.search}`;

      // KEEP SAME-PAGE SECTION SCROLLING WORKING
      if (currentPage === nextPage && url.hash) {
        return;
      }

      event.preventDefault();

      if (clickedDrawerLink) {
        resetMenuState();
      }

      if (url.pathname === "/" && window.location.pathname !== "/") {
        try {
          sessionStorage.setItem(HOME_SKIP_INTRO_KEY, "1");
        } catch {
          // Ignore storage limits/private mode.
        }
      }

      router.push(`${nextPage}${url.hash}`, { scroll: !url.hash });
    };

    // LOAD A PAGE EARLY WHEN THE USER MOVES OVER A LINK
    const handlePointerOver = (event) => {
      const url = getInternalUrl(event);

      if (!url) {
        return;
      }

      const currentPage = `${window.location.pathname}${window.location.search}`;

      const nextPage = `${url.pathname}${url.search}`;

      // PREFETCH ONLY A DIFFERENT PAGE
      if (currentPage !== nextPage) {
        router.prefetch(nextPage);
      }
    };

    root.addEventListener("click", handleClick);

    root.addEventListener("pointerover", handlePointerOver);

    // REMOVE EVENTS WHEN THE COMPONENT CLOSES
    return () => {
      root.removeEventListener("click", handleClick);

      root.removeEventListener("pointerover", handlePointerOver);
    };
  }, [router]);

  return (
    <div
      ref={rootRef}
      className="next-page-root"
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
