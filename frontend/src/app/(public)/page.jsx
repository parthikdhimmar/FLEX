import fs from "node:fs";
import path from "node:path";
import LegacyPage from "@/components/common/LegacyPage";
import HomePortals from "@/components/store/HomePortals";
import { StoreHeader } from "@/components/store/StoreUI";

export const metadata = {
  title: {
    absolute: "FLEX — Official Store",
  },
};

export default function HomePage() {
  const html = fs.readFileSync(
    path.join(process.cwd(), "content", "home.html"),
    "utf8",
  );

  return (
    <div className="home-page-shell" suppressHydrationWarning>
      <StoreHeader />

      <LegacyPage html={html} />

      {/* LOAD API FEATURES INSIDE THE EXISTING HOMEPAGE HTML */}
      <HomePortals />
    </div>
  );
}
