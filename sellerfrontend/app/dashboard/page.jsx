"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import SellerShell, { getTimeGreeting, useSellerTime } from "../../components/SellerShell";
import { SellerExportButton, fetchSellerDetails } from "../../components/SellerUI";
import { SellerRevenuePayoutChart, SellerStatusChart } from "../../components/SellerCharts";
import { apiFetch, date, getSession, money } from "../../lib/api";

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const seller = getSession();
    if (!seller?.id) return;
    Promise.all([
      apiFetch(`/sellers/${seller.id}/dashboard`),
      apiFetch(`/sellers/${seller.id}/analytics`)
    ]).then(([dashboard, analytics]) => setData({ ...dashboard, analytics })).catch(err => setError(err.message));
  }, []);

  const stats = data ? [
    ["Gross revenue", money(data.grossRevenue)],
    ["Orders", data.orders],
    ["Units sold", data.unitsSold],
    ["Inventory", data.inventoryQuantity]
  ] : [];
  const featuredProduct = data?.products?.find(product => product?.imageUrl);

  return <SellerShell active="dashboard">
    <DashboardHeader data={data} />
    {error && <p className="form-error">{error}</p>}
    <div className="metric-grid">
      {stats.length ? stats.map(([label, value]) => <div className="metric" key={label}><span>{label}</span><strong>{value}</strong><small>Updated just now</small></div>) : [1, 2, 3, 4].map(i => <div className="metric skeleton" key={i} />)}
    </div>
    {data?.analytics && <div className="split-grid seller-dashboard-charts">
      <section className="content-section chart-section seller-chart-section">
        <div className="section-heading"><div><p className="eyebrow">SALES SNAPSHOT</p><h2>Revenue and payout</h2><p className="muted">See which products are driving your store today.</p></div></div>
        <SellerRevenuePayoutChart products={data.analytics.topProducts} />
      </section>
      <section className="content-section chart-section seller-chart-section">
        <div className="section-heading"><div><p className="eyebrow">ORDER MIX</p><h2>Order status</h2><p className="muted">A quick view of active order progress.</p></div></div>
        <SellerStatusChart statuses={data.analytics.orderStatuses} />
      </section>
    </div>}
    {featuredProduct && <section className="seller-store-pulse">
      <div className="seller-store-pulse-copy">
        <p className="eyebrow">STUDIO FOCUS</p>
        <h2>Keep your next drop moving.</h2>
        <p>Give your best product a quick review, then keep the rest of your store in motion.</p>
        <div className="seller-store-pulse-actions"><Link className="button primary" href={`/products/${featuredProduct.id}`}>Review featured product</Link><Link className="text-link-button" href="/inventory">Check inventory</Link></div>
      </div>
      <Link className="seller-store-pulse-media" href={`/products/${featuredProduct.id}`} aria-label={`Open ${featuredProduct.name}`}><img src={featuredProduct.imageUrl} alt="" loading="lazy" /><span>FEATURED IN YOUR CATALOG</span></Link>
    </section>}
    <section className="content-section">
      <div className="section-heading"><div><p className="eyebrow">CATALOG</p><h2>Recent products</h2></div><Link href="/products">View all products -&gt;</Link></div>
      {data?.products?.length ? <ProductTable products={data.products} /> : <EmptyState title="Your catalog is waiting" detail="Add your first product to start selling on FLEX." action="Add your first product" href="/products/new" />}
    </section>
    <section className="quick-grid"><Link href="/orders" className="quick-link"><span>Review orders</span><strong>{data?.pendingOrders || 0} pending</strong>-&gt;</Link><Link href="/products/new" className="quick-link"><span>Publish a product</span><strong>Bring a new piece to life</strong>-&gt;</Link></section>
  </SellerShell>;
}

function DashboardHeader({ data }) {
  const now = useSellerTime();
  async function fullReport() {
    const seller = getSession();
    const products = await fetchSellerDetails(`/sellers/${seller.id}/products`, data?.products, product => product.id);
    return { overview: data, records: products.records };
  }
  return <PageHeader eyebrow="STORE OVERVIEW" title={`${getTimeGreeting(now)}.`} detail="A clear view of how your store is moving today." action={<div className="seller-page-actions"><SellerExportButton filename="flex-dashboard" reportData={data} loadFullReport={fullReport} /><Link className="button primary" href="/products/new">+ Add product</Link></div>} />;
}

export function PageHeader({ eyebrow, title, detail, action }) {
  return <header className="page-header"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="muted">{detail}</p></div>{action}</header>;
}

export function ProductTable({ products, editable = false, onRestore, busyId }) {
  return <div className="table-wrap"><table><thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th>{editable || onRestore ? "Action" : ""}</th></tr></thead><tbody>{products.map(product => {
    const current = Number(product.price || 0);
    const original = Number(product.compareAtPrice || 0);
    const discount = original > current && original > 0 ? Math.round(((original - current) / original) * 100) : 0;
    return <tr key={product.id}><td><div className="table-product">{product.imageUrl ? <Link href={`/products/${product.id}`} className="record-image-link"><img src={product.imageUrl} alt="" /></Link> : <Link href={`/products/${product.id}`} className="record-image-link"><span className="image-placeholder" /></Link>}<strong><Link href={`/products/${product.id}`} className="record-link">{product.name}</Link></strong></div></td><td>{product.categoryName || "Uncategorised"}</td><td><div className="seller-price"><strong>{money(product.price, product.currency)}</strong>{discount > 0 && <><span>{money(product.compareAtPrice, product.currency)}</span><em>{discount}% OFF</em></>}</div></td><td>{product.stockQuantity}</td><td><span className={`status ${product.isActive ? "published" : "archived"}`}>{product.status}</span></td><td>{onRestore ? <button className="table-action restore-action" type="button" onClick={() => onRestore(product.id)} disabled={busyId === product.id}>{busyId === product.id ? "Restoring..." : "Restore"}</button> : editable ? <Link className="table-action" href={`/products/${product.id}/edit`}>Edit</Link> : date(product.createdAt)}</td></tr>;
  })}</tbody></table></div>;
}

export function EmptyState({ title, detail, action, href }) {
  return <div className="empty-state"><div className="empty-icon">+</div><h3>{title}</h3><p className="muted">{detail}</p><Link className="button secondary" href={href}>{action}</Link></div>;
}
