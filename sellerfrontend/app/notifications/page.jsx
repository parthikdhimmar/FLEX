"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SellerShell from "../../components/SellerShell";
import { SellerExportButton } from "../../components/SellerUI";
import { PageHeader } from "../dashboard/page";
import { apiFetch, date, getSession } from "../../lib/api";

export default function NotificationsPage() {
  const [items, setItems] = useState(null); const [error, setError] = useState("");
  useEffect(() => { const seller = getSession(); if (seller?.id) apiFetch(`/sellers/${seller.id}/notifications`).then(setItems).catch(err => setError(err.message)); }, []);
  function notificationHref(item) {
    const [type, id] = String(item.id || "").split("-");
    if (type === "order") return `/orders/${id}`;
    if (type === "stock") return `/products/${id}`;
    if (type === "request") return `/requests/${id}`;
    return null;
  }
  return <SellerShell active="notifications"><PageHeader eyebrow="INBOX" title="Notifications" detail="Important store activity, collected in one place." action={<div className="seller-page-actions"><SellerExportButton filename="flex-notifications" reportData={{ records: items || [] }} /></div>} />{error && <p className="form-error page-error">{error}</p>}<section className="content-section"><div className="section-heading"><div><p className="eyebrow">RECENT ACTIVITY</p><h2>{items?.length || 0} notifications</h2></div></div>{items?.length ? <div className="notice-list">{items.map(item => { const href = notificationHref(item); const content = <><strong>{item.title}</strong><p>{item.detail}</p></>; return <div className="notice-row" key={item.id}><span className="notice-dot" /><div>{href ? <Link className="record-link" href={href}>{content}</Link> : content}</div><time>{date(item.createdAt)}</time></div>; })}</div> : items ? <div className="empty-state compact"><div className="empty-icon">OK</div><h3>You are all caught up</h3><p className="muted">New orders, stock warnings and requests will appear here.</p></div> : <div className="loading-state">Loading notifications...</div>}</section></SellerShell>;
}
