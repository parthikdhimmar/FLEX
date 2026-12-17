import {
  Jost,
  Sora,
  Oswald,
  Bona_Nova,
  Limelight,
  Playfair_Display,
  Roboto,
  DM_Serif_Display,
  Crimson_Text,
  IBM_Plex_Serif,
  STIX_Two_Text,
  Merriweather,
} from "next/font/google";

import "./globals.css";
import "./storefront.css";
import ScrollRestoration from "@/components/store/ScrollRestoration";
import CheckoutNavigationGuard from "@/components/store/CheckoutNavigationGuard";
import ToastHost from "@/components/store/ToastHost";

/* =========================================================
   SECTION TITLES — Space Grotesk
========================================================= */
const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-playfair",
  display: "swap",
});

const dmSerif = DM_Serif_Display({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-dm-serif",
  display: "swap",
});

const limelight = Limelight({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-limelight",
  display: "swap",
});

const roboto = Roboto({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-roboto",
  display: "swap",
});

const crimsonText = Crimson_Text({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-crimson-text",
  display: "swap",
});

const ibmPlexSerif = IBM_Plex_Serif({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-plex-serif",
  display: "swap",
});

const stixTwoText = STIX_Two_Text({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-stix-two-text",
  display: "swap",
});

const merriweather = Merriweather({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-merriweather",
  display: "swap",
});

const jost = Jost({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jost",
  display: "swap",
});

const sora = Sora({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sora",
  display: "swap",
});

/* SIGN IN / big headings — try Bungee or Black_Ops_One */
const anton = Bona_Nova({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-display",
});

/* FLEX logo — try Oswald, Matemasie, or Bona_Nova */
const logoFont = Oswald({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-logo",
});

export const metadata = {
  title: {
    default: "Flex",
    template: "%s | Flex",
  },
  description:
    "FLEX modern clothing store — products, categories, favorites, orders, tracking, returns and account management powered by ASP.NET Core Web API.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
    apple: "/favicon.svg",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f1f3f3",
};

export default function RootLayout({ children }) {
  return (
    /* =========================================================
   HTML FONT VARIABLES — body + display + logo
========================================================= */
    <html
      lang="en"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${jost.variable} ${sora.variable} ${anton.variable} ${logoFont.variable} ${dmSerif.variable} ${limelight.variable} ${roboto.variable} ${crimsonText.variable} ${ibmPlexSerif.variable} ${stixTwoText.variable} ${playfairDisplay.variable} ${merriweather.variable}`}
    >
      <head>
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function () {
                try {
                  if (location.pathname !== "/" && location.pathname !== "") return;
                  var raw = sessionStorage.getItem("flex-home-product-return");
                  if (!raw) return;
                  var saved = JSON.parse(raw);
                  if (!saved || !saved.productId || !saved.savedAt) return;
                  if (Date.now() - saved.savedAt > 600000) {
                    sessionStorage.removeItem("flex-home-product-return");
                    return;
                  }
                  document.documentElement.classList.add("flex-home-return-layout");
                  if ("scrollRestoration" in history) {
                    history.scrollRestoration = "manual";
                  }
                  document.documentElement.style.scrollBehavior = "auto";
                  var restoreY = Number(saved.restoreY);
                  if (!Number.isFinite(restoreY)) {
                    var cardTopPage = Number(saved.cardTopPage);
                    var headerOffset = Number(saved.headerOffset || 106);
                    restoreY = Number.isFinite(cardTopPage)
                      ? cardTopPage - headerOffset
                      : Number(saved.scrollY || 0);
                  }
                  scrollTo(Number(saved.scrollX || 0), Math.max(0, restoreY));
                } catch (error) {}
              })();
            `,
          }}
        />
      </head>
      <body suppressHydrationWarning className={jost.className}>
        <ScrollRestoration />
        <CheckoutNavigationGuard />
        {children}
        <ToastHost />
      </body>
    </html>
  );
}
