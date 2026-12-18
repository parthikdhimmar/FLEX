import "./globals.css";

export const metadata = {
  title: "FLEX Admin Console",
  description: "Operations, orders, sellers, customers, and finance for FLEX.",
  icons: {
    icon: "/icon.png",
    shortcut: "/icon.png",
    apple: "/icon.png",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
