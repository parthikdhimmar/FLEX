"use client";

import { useEffect, useState } from "react";
import { TOAST_EVENT } from "@/lib/toast";
import { Icon } from "./Icons";

export default function ToastHost() {
  const [toast, setToast] = useState(null);

  useEffect(() => {
    let timer;

    const show = (event) => {
      const detail = event.detail || {};
      if (!detail.message) return;

      window.clearTimeout(timer);
      setToast({
        id: Date.now(),
        message: detail.message,
        type: detail.type || "success",
      });
      timer = window.setTimeout(() => setToast(null), 2600);
    };

    window.addEventListener(TOAST_EVENT, show);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(TOAST_EVENT, show);
    };
  }, []);

  if (!toast) return null;

  return (
    <div className={`site-toast site-toast--${toast.type}`} role="status">
      <span>
        <Icon name={toast.type === "error" ? "x" : "check"} size={15} />
      </span>
      <p>{toast.message}</p>
    </div>
  );
}
