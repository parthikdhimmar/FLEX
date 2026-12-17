"use client";

import { useEffect, useMemo, useState } from "react";
import AdminShell from "../../components/AdminShell";
import { apiFetch } from "../../lib/api";
import { AsyncState, ConfirmDialog, ExportButton, Money, PageActions, PageHeader, SearchBox, fetchFullRecords, useAdminData, shortId } from "../../components/AdminUI";

export default function SellersPage() {
  const { data, error } = useAdminData("/admin/sellers");
  const [sellers, setSellers] = useState(null);
  const [search, setSearch] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  useEffect(() => { if (data) setSellers(data); }, [data]);
  const rows = useMemo(() => (sellers || data || []).filter(seller => !search.trim() || [seller.id, seller.sellerName, seller.storeName, seller.email].join(" ").toLowerCase().includes(search.trim().toLowerCase())), [sellers, data, search]);
  async function updateSeller(id, action) { try { await apiFetch(`/admin/sellers/${id}/${action}`, { method: "PUT" }); setSellers(await apiFetch("/admin/sellers")); } catch (err) { window.alert(err.message); } }
  async function deleteSeller() { if (!deleteTarget) return; setDeleteBusy(true); try { await apiFetch(`/admin/sellers/${deleteTarget.id}`, { method: "DELETE" }); setDeleteTarget(null); setSellers(await apiFetch("/admin/sellers")); } catch (err) { window.alert(err.message); } finally { setDeleteBusy(false); } }

  return <AdminShell active="sellers">
    <PageHeader eyebrow="SELLER NETWORK" title="Sellers" detail="Understand who owns each product and how each store is performing." action={<PageActions><ExportButton filename="flex-sellers" reportData={data} loadFullReport={() => fetchFullRecords("/admin/sellers", data, seller => seller.id)} /></PageActions>} />
    <AsyncState data={sellers || data} error={error}>{(sellers || data) && <section className="content-section">
      <div className="toolbar"><div><p className="eyebrow">{rows.length} OF {(sellers || data).length} SELLERS</p><h2>Registered sellers</h2></div><SearchBox value={search} onChange={setSearch} placeholder="Search seller or store" /></div>
      <div className="table-wrap"><table><thead><tr><th>Seller</th><th>Seller ID</th><th>Products</th><th>Orders</th><th>Gross revenue</th><th>FLEX fees</th><th>Seller payout</th><th>Account</th><th>Actions</th></tr></thead><tbody>
        {rows.map(seller => <tr key={seller.id}><td><div className="person-cell">{seller.storeLogoUrl ? <img src={seller.storeLogoUrl} alt="" /> : <span className="person-avatar">{seller.storeName?.[0] || "S"}</span>}<div><a className="table-link" href={`/sellers/${seller.id}`}><strong>{seller.storeName}</strong></a><small className="table-subtext">{seller.sellerName} - {seller.email}</small></div></div></td><td><code title={seller.id}>{shortId(seller.id)}</code></td><td>{seller.activeProducts} active <small className="table-subtext">{seller.productCount} total</small></td><td>{seller.orderCount}</td><td><strong><Money value={seller.grossRevenue} /></strong></td><td><Money value={seller.flexFees} /></td><td><strong className="positive"><Money value={seller.sellerPayout} /></strong></td><td><span className={`verification ${seller.isActive === false ? "pending" : seller.isVerified ? "verified" : "pending"}`}>{seller.isActive === false ? "Suspended" : seller.isVerified ? "Verified" : "Pending"}</span></td><td><div className="action-list">{seller.isActive === false ? <button className="table-action" type="button" onClick={() => updateSeller(seller.id, "restore")}>Restore</button> : <button className="table-action" type="button" onClick={() => updateSeller(seller.id, "suspend")}>Suspend</button>}<button className="table-action danger-action" type="button" onClick={() => setDeleteTarget(seller)}>Delete unused</button></div></td></tr>)}
      </tbody></table></div>
    </section>}</AsyncState>
    <ConfirmDialog open={Boolean(deleteTarget)} eyebrow="SELLER SAFETY" title="Delete unused seller?" detail={deleteTarget ? `${deleteTarget.storeName} can only be permanently removed when it has no products or order history. Use Suspend to preserve marketplace history.` : ""} confirmLabel="Delete seller" danger busy={deleteBusy} onCancel={() => setDeleteTarget(null)} onConfirm={deleteSeller} />
  </AdminShell>;
}
