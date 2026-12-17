"use client";

import { PageFrame } from "@/components/store/StoreUI";
import CategoryScroller from "@/components/store/CategoryScroller";

export default function Page() {
  return (
    <PageFrame>
      {/* SHOW THE COMPLETE API CATEGORY LIST IN ONE HORIZONTAL LAYOUT */}
      <CategoryScroller page />
    </PageFrame>
  );
}
