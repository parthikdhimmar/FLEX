"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/Button";

export default function Error({ error, reset }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="api-message error">
      <h1>Something went wrong</h1>
      <p>{error?.message || "FLEX could not load this page."}</p>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
