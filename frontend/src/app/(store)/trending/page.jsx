"use client";

import { ProductGridPage } from "@/components/store/StoreUI";

export default function Page() {
  return (
    <ProductGridPage
      title="Trending Now"
      subtitle="The pieces moving fastest through the FLEX community."
      query="?trending=true"
      trending
    />
  );
}
