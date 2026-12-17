"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ProductGridPage } from "@/components/store/StoreUI";

function Content() {
  const sp = useSearchParams();
  const category = sp.get("category") || "";
  const query = category ? `?category=${encodeURIComponent(category)}` : "";
  const title = category ? `${category} Collection` : "Shop All Products";
  const subtitle = category
    ? `Explore FLEX ${category.toLowerCase()} built for movement, comfort and everyday style.`
    : "Discover modern clothing designed for every season and every style.";

  return (
    <ProductGridPage
      title={title}
      subtitle={subtitle}
      query={query}
      initialCategory={category}
    />
  );
}

export default function Page() {
  return (
    <Suspense>
      <Content />
    </Suspense>
  );
}
