"use client";
import { ProductGridPage } from "@/components/store/StoreUI";
export default function Page() {
  return (
    <ProductGridPage
      title="New Arrivals"
      subtitle="Fresh styles, new colours and the latest FLEX essentials."
      query="?newOnly=true"
      newArrivals
    />
  );
}
