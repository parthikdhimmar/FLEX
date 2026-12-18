import "./globals.css";

export const metadata = {
  title: "FLEX Seller Studio",
  description: "Manage your FLEX store, products, inventory and orders.",
};
 
export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
