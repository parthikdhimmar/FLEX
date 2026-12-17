"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SellerShell from "../../components/SellerShell";
import { SellerExportButton, fetchSellerDetails } from "../../components/SellerUI";
import { PageHeader } from "../dashboard/page";
import { apiFetch, getSession, money } from "../../lib/api";

export default function AnalyticsPage() {
  const [data, setData] = useState(null); const [error, setError] = useState("");
  useEffect(() => { const seller = getSession(); if (seller?.id) apiFetch(`/sellers/${seller.id}/analytics`).then(setData).catch(err => setError(err.message)); }, []);
  async function fullReport() {
    const seller = getSession();
    const products = await fetchSellerDetails(`/sellers/${seller.id}/products`, data?.topProducts, product => product.productId);
    return { analytics: data, records: products.records };
  }
  return <SellerShell active="analytics"><PageHeader eyebrow="DEMAND & ANALYTICS" title="Store performance" detail="Understand what is selling and where to focus your next drop." action={<div className="seller-page-actions"><SellerExportButton filename="flex-analytics" reportData={data} loadFullReport={fullReport} /></div>} />{error && <p className="form-error page-error">{error}</p>}{data ? <><div className="metric-grid"><div className="metric"><span>Gross revenue</span><strong>{money(data.grossRevenue)}</strong><small>From active orders</small></div><div className="metric"><span>Orders</span><strong>{data.orderCount}</strong><small>Completed and active</small></div><div className="metric"><span>Units sold</span><strong>{data.unitsSold}</strong><small>Across your products</small></div><div className="metric"><span>Low stock products</span><strong>{data.lowStockCount}</strong><small>Review inventory</small></div></div><div className="split-grid"><section className="content-section"><div className="section-heading"><div><p className="eyebrow">PRODUCT DEMAND</p><h2>Top products</h2></div></div>{data.topProducts?.length ? <div className="rank-list">{data.topProducts.map((product, index) => <div className="rank-row simple-rank-row" key={`${product.productId ?? "product"}-${product.productName}-${index}`}><span><Link className="record-link" href={`/products/${product.productId}`}>{product.productName}</Link><small>{product.unitsSold} units sold</small></span><b>{money(product.revenue)}</b></div>)}</div> : <p className="muted">Sales data will appear after customers place orders.</p>}</section><section className="content-section"><div className="section-heading"><div><p className="eyebrow">ORDER MIX</p><h2>Status overview</h2></div></div>{data.orderStatuses?.length ? <div className="rank-list">{data.orderStatuses.map(item => <div className="rank-row simple-rank-row" key={item.status}><span>{item.status}<small>Orders containing your products</small></span><b>{item.orders}</b></div>)}</div> : <p className="muted">No order activity yet.</p>}</section></div></> : <div className="loading-state">Loading analytics...</div>}</SellerShell>;
}
