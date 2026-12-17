"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useLayoutEffect, useState } from "react";
import { clearSession, getSession } from "../lib/api";

const AdminTimeContext = createContext(null);

export function useAdminTime() {
  return useContext(AdminTimeContext);
}

export function getTimeGreeting(now) {
  const hour = now?.getHours();
  if (hour === undefined) return "Good morning";
  if (hour >= 4 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  if (hour >= 17 && hour < 20) return "Good evening";
  return "Good night";
}

const SIDEBAR_STORAGE_KEY = "flex-admin-sidebar-collapsed";
const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

const nav = [
  { key: "dashboard", label: "Overview", href: "/dashboard", icon: "dashboard" },
  { key: "products", label: "Products", href: "/products", icon: "products" },
  { key: "categories", label: "Categories", href: "/categories", icon: "categories" },
  { key: "collections", label: "Collections", href: "/collections", icon: "collections" },
  { key: "trending", label: "Trending", href: "/trending", icon: "trending" },
  { key: "orders", label: "Orders", href: "/orders", icon: "orders" },
  { key: "sellers", label: "Sellers", href: "/sellers", icon: "sellers" },
  { key: "customers", label: "Customers", href: "/customers", icon: "customers" },
  { key: "rewards", label: "Rewards", href: "/rewards", icon: "rewards" },
  { key: "reviews", label: "Reviews", href: "/reviews", icon: "reviews" },
  { key: "finance", label: "Finance", href: "/finance", icon: "finance" },
  { key: "reports", label: "Reports", href: "/reports", icon: "reports" },
  { key: "requests", label: "Requests", href: "/requests", icon: "requests" },
  { key: "support", label: "Support", href: "/support", icon: "support" }
];

function NavIcon({ name }) {
  const paths = {
    dashboard: <><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><rect x="14" y="14" width="6" height="6" rx="1" /></>,
    categories: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /></>,
    collections: <><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M9 21V9" /></>,
    trending: <><polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" /></>,
    rewards: <><path d="M12 7v13" /><path d="M5 9h14v11H5z" /><path d="M5 9h14" /><path d="M12 7H9.5a2.5 2.5 0 1 1 2.5-2.5V7Z" /><path d="M12 7h2.5A2.5 2.5 0 1 0 12 4.5V7Z" /></>,
    orders: <><path d="M6 3h12v18H6z" /><path d="M9 3.5h6" /><path d="m9 11 1.5 1.5L14 9" /><path d="M9 16h6" /></>,
    products: <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="m4.5 7.5 7.5 4 7.5-4M12 12v9" /></>,
    sellers: <><path d="M4 10h16v10H4z" /><path d="M3 10 5 4h14l2 6" /><path d="M8 14h3v6H8zM15 13h2" /><path d="M3 10h18" /></>,
    customers: <><circle cx="9" cy="8" r="3" /><path d="M3.5 20a5.5 5.5 0 0 1 11 0" /><path d="M16 5.5a3 3 0 0 1 0 5.8M17 14a5.5 5.5 0 0 1 3.5 5" /></>,
    reviews: <><path d="M5 5h14v10H9l-4 4z" /><path d="m9 9 .8 1.7 1.9.3-1.4 1.3.3 1.9L9 14.3l-1.7.9.3-1.9-1.4-1.3 1.9-.3L9 9Z" /></>,
    finance: <><circle cx="12" cy="12" r="8.5" /><path d="M8.5 8.5h7M8.5 11.5h7M10.5 8.5c3 0 3 5 0 6l4.5 2.5" /></>,
    reports: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /><path d="m4 8 6-4 6 5 6-6" /></>,
    requests: <><path d="M20 11a8 8 0 1 1-2.3-5.7" /><path d="M20 4v6h-6" /></>,
    support: <><circle cx="12" cy="12" r="8.5" /><path d="M8 15h8M9 9h.01M15 9h.01M8.5 12a5 5 0 0 0 7 0" /></>
  };

  return <svg className="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function ChevronIcon({ collapsed }) {
  return <svg className="toggle-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={collapsed ? "m9 18 6-6-6-6" : "m15 18-6-6 6-6"} /></svg>;
}

function SignOutIcon() {
  return <svg className="signout-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 5H5v14h5" /><path d="M13 8l4 4-4 4M8 12h9" /></svg>;
}

export default function AdminShell({ children, active }) {
  const [session, setSession] = useState(null);
  const [now, setNow] = useState(null);
  const [collapsed, setCollapsed] = useState(false);
  const [sidebarReady, setSidebarReady] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  useEffect(() => {
    const current = getSession();
    if (!current?.token) {
      clearSession();
      window.location.replace("/login");
      return;
    }
    setSession(current);
    setAuthChecked(true);
  }, []);

  useIsomorphicLayoutEffect(() => {
    setCollapsed(window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true");
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setSidebarReady(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  function toggleSidebar() {
    setCollapsed(current => {
      const next = !current;
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      return next;
    });
  }

  function signOut() {
    clearSession();
    window.location.href = "/login";
  }

  if (!authChecked || !session?.token) return null;

  return (
    <div className={`admin-shell ${collapsed ? "is-collapsed" : ""} ${sidebarReady ? "" : "is-restoring"}`}>
      <aside className="sidebar">
        <div className="sidebar-head">
          <Link href="/dashboard" className="brand" aria-label="FLEX Admin Console">FLEX <span>ADMIN CONSOLE</span></Link>
          <button className="sidebar-toggle" type="button" onClick={toggleSidebar} aria-label={collapsed ? "Expand navigation" : "Collapse navigation"} aria-expanded={!collapsed} title={collapsed ? "Expand navigation" : "Collapse navigation"}>
            <ChevronIcon collapsed={collapsed} />
          </button>
        </div>
        <p className="nav-label">OPERATIONS</p>
        <nav aria-label="Admin navigation" className="sidebar-nav-scroll">
          {nav.map(item => (
            <Link className={active === item.key ? "active" : ""} href={item.href} key={item.key} title={item.label} aria-label={item.label} aria-current={active === item.key ? "page" : undefined}>
              <span className="nav-icon"><NavIcon name={item.icon} /></span>
              <span className="nav-text">{item.label}</span>
            </Link>
          ))}
        </nav>
        <div className="side-footer">
          <div className="admin-chip">
            <span className="admin-avatar" style={{ flexShrink: 0 }}>A</span>
            <div style={{ minWidth: 0 }}>
              <strong style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>FLEX Administrator</strong>
              <small style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginTop: "2px", color: "#b0a793" }}>{session?.admin?.email || "Secure session"}</small>
              <small className="session-label" style={{ display: "block", marginTop: "2px" }}>Session protected</small>
            </div>
          </div>
          <button className="text-button" type="button" onClick={() => setConfirmSignOut(true)} title="Sign out">
            <SignOutIcon /><span className="nav-text">Sign out</span>
          </button>
        </div>
      </aside>
      <AdminTimeContext.Provider value={now}>
        <main className="workspace">
          <div className="workspace-bar">
            <div><span className="workspace-kicker">FLEX ADMIN CONSOLE</span><strong>Marketplace operations</strong></div>
            <div className="workspace-meta"><span>{now ? now.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : ""}</span><span className="workspace-time">{now ? now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : ""}</span><span className="secure-label">Admin access</span><span className="top-avatar">A</span></div>
          </div>
          {children}
        </main>
      </AdminTimeContext.Provider>
      {confirmSignOut && <div className="dialog-backdrop" role="presentation" onMouseDown={() => setConfirmSignOut(false)}><div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="signout-title" onMouseDown={event => event.stopPropagation()}><p className="eyebrow">SECURE SESSION</p><h2 id="signout-title">Sign out of Admin Console?</h2><p className="muted">Your admin session will end and the next visit will require the admin password again.</p><div className="dialog-actions"><button className="button ghost" type="button" onClick={() => setConfirmSignOut(false)}>Stay signed in</button><button className="button danger" type="button" onClick={signOut}>Sign out</button></div></div></div>}
    </div>
  );
}
