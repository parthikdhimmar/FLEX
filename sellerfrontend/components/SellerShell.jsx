"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useState } from "react";
import { apiFetch, getSession } from "../lib/api";

const SellerTimeContext = createContext(null);

export function useSellerTime() {
  return useContext(SellerTimeContext);
}

export function getTimeGreeting(now) {
  const hour = now?.getHours();
  if (hour === undefined) return "Good morning";
  if (hour >= 4 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  if (hour >= 17 && hour < 20) return "Good evening";
  return "Good night";
}

function SidebarIcon({ name }) {
  const common = { width: 19, height: 19, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" };
  const icons = {
    dashboard: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    products: <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="m4.5 7.5 7.5 4 7.5-4M12 11.5V21" /></>,
    inventory: <><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 4v5M16 4v5M7 13h3M14 13h3M7 17h3M14 17h3" /></>,
    orders: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 3.5h6M9 9h6M9 13h6M9 17h3" /></>,
    rewards: <><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z" /></>,
    requests: <><path d="M20 11a8 8 0 0 0-14.8-4L3 10" /><path d="M3 5v5h5M4 13a8 8 0 0 0 14.8 4L21 14" /><path d="M21 19v-5h-5" /></>,
    analytics: <><path d="M4 19V5M4 19h16" /><path d="m7 15 3-3 3 2 5-6" /><path d="M18 8h2v2" /></>,
    reports: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
    notifications: <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
    profile: <><circle cx="12" cy="8" r="3" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" /></>
  };
  return <svg {...common}>{icons[name] || icons.dashboard}</svg>;
}

function SignOutIcon() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /></svg>;
}

export default function SellerShell({ children, active }) {
  const [seller, setSeller] = useState(null);
  const [now, setNow] = useState(null);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  useEffect(() => {
    function syncSeller() {
      const current = getSession();
      if (!current) window.location.href = "/login";
      else setSeller(current);
    }
    syncSeller();
    window.addEventListener("flex-seller-updated", syncSeller);
    return () => window.removeEventListener("flex-seller-updated", syncSeller);
  }, []);
  useEffect(() => { setNow(new Date()); const timer = window.setInterval(() => setNow(new Date()), 30000); return () => window.clearInterval(timer); }, []);
  async function signOut() {
    try { await apiFetch("/sellers/logout", { method: "POST" }); } catch { }
    window.localStorage.removeItem("flex-seller");
    window.location.href = "/login";
  }
  const nav = [
    ["dashboard", "Overview", "/dashboard", "dashboard"],
    ["products", "Products", "/products", "products"],
    ["inventory", "Inventory", "/inventory", "inventory"],
    ["orders", "Orders", "/orders", "orders"],
    ["rewards", "Rewards", "/rewards", "rewards"],
    ["requests", "Returns & cancellations", "/requests", "requests"],
    ["analytics", "Demand & analytics", "/analytics", "analytics"],
    ["reports", "Reports", "/reports", "reports"],
    ["notifications", "Notifications", "/notifications", "notifications"],
    ["profile", "Store profile", "/profile", "profile"]
  ];
  const visibleNav = nav;

  return (
    <div className={`app-shell seller-top-shell seller-page-${active || "workspace"}`}>
      <SellerTimeContext.Provider value={now}>
        <main className="workspace">
          <header className="workspace-bar seller-topbar">
            <div className="seller-topbar-brand">
              <Link href="/dashboard" className="side-brand">FLEX <span>SELLER STUDIO</span></Link>
              <Link href="/profile" className="seller-store-selector" title="Open store profile">
                <span className="top-avatar">{seller?.storeLogoUrl ? <img src={seller.storeLogoUrl} alt="" /> : (seller?.sellerName?.[0] || "S")}</span>
                <strong>{seller?.storeName || "Store workspace"}</strong>
              </Link>
            </div>
            <div className="workspace-meta seller-topbar-meta">
              <span>{now ? now.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : ""}</span>
              <span className="workspace-time">{now ? now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : ""}</span>
              <Link href="/notifications" title="Open notifications">Inbox</Link>
              <button className="text-button signout-button seller-top-signout" type="button" onClick={() => setConfirmSignOut(true)} title="Sign out">
                <SignOutIcon /><span>Sign out</span>
              </button>
            </div>
          </header>

          <nav className="seller-workspace-nav" aria-label="Seller workspace">
            <span className="seller-nav-label">WORKSPACE</span>
            <div className="seller-nav-links">
              {visibleNav.map(([key, label, href, icon]) => (
                <Link className={`seller-nav-link ${active === key ? "active" : ""}`} href={href} key={key} title={label}>
                  <span className="nav-icon"><SidebarIcon name={icon} /></span>
                  <span className="nav-text">{key === "profile" ? "Profile" : label === "Returns & cancellations" ? "Returns" : label === "Demand & analytics" ? "Analytics" : label}</span>
                </Link>
              ))}
            </div>
          </nav>

          {children}
        </main>
      </SellerTimeContext.Provider>
      {confirmSignOut && <div className="dialog-backdrop" role="presentation" onMouseDown={() => setConfirmSignOut(false)}><div className="confirm-dialog signout-dialog" role="alertdialog" aria-modal="true" aria-labelledby="signout-title" aria-describedby="signout-description" onMouseDown={event => event.stopPropagation()}><p className="eyebrow">STORE WORKSPACE</p><h2 id="signout-title">Sign out of Seller Studio?</h2><p className="muted" id="signout-description">Your products, orders, and inventory will stay saved. You can sign back in whenever you are ready.</p><div className="dialog-actions"><button className="button ghost" type="button" onClick={() => setConfirmSignOut(false)}>Stay signed in</button><button className="button danger-button" type="button" onClick={signOut}>Sign out</button></div></div></div>}
    </div>
  );
}
