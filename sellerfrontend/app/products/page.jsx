"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import SellerShell from "../../components/SellerShell";
import { SellerExportButton, fetchSellerDetails } from "../../components/SellerUI";
import { EmptyState, PageHeader, ProductTable } from "../dashboard/page";
import { apiFetch, getSession } from "../../lib/api";

export default function ProductsPage() {
  const [products, setProducts] = useState(null); const [error, setError] = useState(""); const [tab, setTab] = useState("active"); const [busyId, setBusyId] = useState(null);
  async function load() { const seller = getSession(); if (seller?.id) apiFetch(`/sellers/${seller.id}/products`).then(setProducts).catch(err => setError(err.message)); }
  useEffect(() => { load(); }, []);
  async function restore(id) { const seller = getSession(); if (!seller?.id) return; setBusyId(id); setError(""); try { await apiFetch(`/sellers/${seller.id}/products/${id}/restore`, { method: "PUT" }); await load(); } catch (err) { setError(err.message); } finally { setBusyId(null); } }
  const archived = products?.filter(product => !product.isActive || product.status === "Archived") || [];
  const active = products?.filter(product => product.isActive && product.status !== "Archived") || [];
  const visibleProducts = tab === "archived" ? archived : active;
  async function fullReport() {
    const seller = getSession();
    return fetchSellerDetails(`/sellers/${seller.id}/products`, visibleProducts, product => product.id);
  }
  return <SellerShell active="products"><PageHeader eyebrow="CATALOG" title="Products" detail="Keep your storefront fresh and your inventory accurate." action={<div className="seller-page-actions"><SellerExportButton filename="flex-products" reportData={{ records: visibleProducts }} loadFullReport={fullReport} /><Link className="button primary" href="/products/new">+ Add product</Link></div>} />{error && <p className="form-error">{error}</p>}<section className="content-section"><div className="product-tabs" role="tablist" aria-label="Product catalog views"><button className={tab === "active" ? "active" : ""} type="button" role="tab" aria-selected={tab === "active"} onClick={() => setTab("active")}>Active <span>{active.length}</span></button><button className={tab === "archived" ? "active" : ""} type="button" role="tab" aria-selected={tab === "archived"} onClick={() => setTab("archived")}>Archived <span>{archived.length}</span></button></div>{products ? visibleProducts.length ? <><div className="section-heading"><div><p className="eyebrow">{visibleProducts.length} {tab === "archived" ? "ARCHIVED" : "ACTIVE"}</p><h2>{tab === "archived" ? "Archived products" : "All products"}</h2></div></div><ProductTable products={visibleProducts} editable={tab === "active"} onRestore={tab === "archived" ? restore : null} busyId={busyId} /><p className="muted product-list-note">{tab === "archived" ? "Archived products are hidden from customers. Restore one to publish it again." : "Edit product details from the action column. Manage stock and removal from Inventory."}</p></> : <EmptyState title={tab === "archived" ? "No archived products" : "No products yet"} detail={tab === "archived" ? "Removed products will appear here for recovery." : "Your first product can be published in a few minutes."} action={tab === "archived" ? "View active products" : "Add product"} href={tab === "archived" ? "/products" : "/products/new"} /> : <div className="loading-state">Loading catalog...</div>}</section></SellerShell>;
}
