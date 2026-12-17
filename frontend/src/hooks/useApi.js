"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

export function useApi(path) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    setError("");

    try {
      setData(await apiFetch(path));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      if (!isSilent) setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    load();

    const handleRevalidate = () => load(true);
    window.addEventListener("focus", handleRevalidate);
    window.addEventListener("flex:revalidate", handleRevalidate);

    return () => {
      window.removeEventListener("focus", handleRevalidate);
      window.removeEventListener("flex:revalidate", handleRevalidate);
    };
  }, [load]);

  return { data, loading, error, reload: load, setData };
}
