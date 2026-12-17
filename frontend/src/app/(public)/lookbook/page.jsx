                import fs from "node:fs";
import path from "node:path";
import LegacyPage from "@/components/common/LegacyPage";

export const metadata = {
  title: "Lookbook",
};

export default function LookbookPage() {
  const html = fs.readFileSync(
    path.join(process.cwd(), "content", "lookbook.html"),
    "utf8",
  );

  return <LegacyPage html={html} />;
}
