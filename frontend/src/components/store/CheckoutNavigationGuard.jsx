"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import ConfirmDialog from "./ConfirmDialog";

const useClientLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export default function CheckoutNavigationGuard() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const activeRef = useRef(false);
  const allowNavigationRef = useRef(false);
  const guardStateRef = useRef(null);
  const guardUrlRef = useRef("");
  const fallbackHrefRef = useRef("/cart");
  const pendingHrefRef = useRef(null);

  useClientLayoutEffect(() => {
    if (pathname !== "/payment") {
      activeRef.current = false;
      pendingHrefRef.current = null;
      return undefined;
    }

    const currentUrl = window.location.href;
    const params = new URLSearchParams(window.location.search);
    const productId = Number(params.get("productId"));
    const fallbackHref = Number.isInteger(productId) && productId > 0
      ? `/products/${productId}`
      : "/cart";
    const guardState = {
      ...(window.history.state || {}),
      flexPaymentGuard: true,
    };

    if (!window.history.state?.flexPaymentGuard) {
      window.history.pushState(guardState, "", currentUrl);
    }

    guardStateRef.current = guardState;
    guardUrlRef.current = currentUrl;
    fallbackHrefRef.current = fallbackHref;
    allowNavigationRef.current = false;
    activeRef.current = true;

    const handlePopState = (event) => {
      if (!activeRef.current || allowNavigationRef.current) return;

      // Keep Next.js from rendering the previous route before the user decides.
      event.stopImmediatePropagation();
      window.history.pushState(guardStateRef.current, "", guardUrlRef.current);
      pendingHrefRef.current = null;
      setOpen(true);
    };

    const handleInternalNavigation = (event) => {
      if (
        !activeRef.current ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) return;

      const anchor = event.target instanceof Element ? event.target.closest("a") : null;
      if (
        !anchor ||
        anchor.target === "_blank" ||
        anchor.dataset.navigationAction === "sign-out" ||
        !anchor.href
      ) return;

      const destination = new URL(anchor.href, window.location.href);
      if (destination.origin !== window.location.origin || destination.href === window.location.href) return;

      event.preventDefault();
      event.stopPropagation();
      pendingHrefRef.current = `${destination.pathname}${destination.search}${destination.hash}`;
      setOpen(true);
    };

    window.addEventListener("popstate", handlePopState, true);
    document.addEventListener("click", handleInternalNavigation, true);

    return () => {
      activeRef.current = false;
      window.removeEventListener("popstate", handlePopState, true);
      document.removeEventListener("click", handleInternalNavigation, true);
    };
  }, [pathname]);

  useClientLayoutEffect(() => {
    const handleCheckoutComplete = () => {
      activeRef.current = false;
      allowNavigationRef.current = true;
      pendingHrefRef.current = null;
      setOpen(false);
    };

    window.addEventListener("flexCheckoutCompleted", handleCheckoutComplete);
    return () => window.removeEventListener("flexCheckoutCompleted", handleCheckoutComplete);
  }, []);

  const cancelLeave = () => {
    pendingHrefRef.current = null;
    setOpen(false);
  };

  const confirmLeave = () => {
    const pendingHref = pendingHrefRef.current;
    pendingHrefRef.current = null;
    setOpen(false);
    allowNavigationRef.current = true;
    activeRef.current = false;

    if (pendingHref) {
      router.replace(pendingHref);
      return;
    }

    if (window.history.length > 2) {
      window.history.go(-2);
      return;
    }

    router.replace(fallbackHrefRef.current);
  };

  return (
    <ConfirmDialog
      open={open}
      eyebrow="PAYMENT IN PROGRESS"
      title="Leave checkout?"
      message="Your payment is not complete yet. If you leave now, this product will not be purchased."
      confirmLabel="Leave checkout"
      cancelLabel="Stay here"
      confirmIcon="arrow"
      icon="alert"
      variant="checkout"
      onCancel={cancelLeave}
      onConfirm={confirmLeave}
    />
  );
}
