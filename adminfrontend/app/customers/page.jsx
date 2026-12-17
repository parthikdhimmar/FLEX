"use client";

import { useEffect, useMemo, useState } from "react";
import AdminShell from "../../components/AdminShell";
import { apiFetch } from "../../lib/api";
import { AsyncState, ConfirmDialog, ExportButton, Money, PageActions, PageHeader, SearchBox, fetchFullRecords, useAdminData, date } from "../../components/AdminUI";

export default function CustomersPage() {
  const { data, error } = useAdminData("/admin/customers");
  const [customers, setCustomers] = useState(null);
  const [search, setSearch] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  useEffect(() => { if (data) setCustomers(data); }, [data]);
  const rows = useMemo(() => (customers || data || []).filter(user => !search.trim() || [user.id, user.name, user.email, user.phone].join(" ").toLowerCase().includes(search.trim().toLowerCase())), [customers, data, search]);
  async function updateCustomer(id, action) { try { await apiFetch(`/admin/customers/${id}/${action}`, { method: "PUT" }); setCustomers(await apiFetch("/admin/customers")); } catch (err) { window.alert(err.message); } }
  async function deleteCustomer() { if (!deleteTarget) return; setDeleteBusy(true); try { await apiFetch(`/admin/customers/${deleteTarget.id}`, { method: "DELETE" }); setDeleteTarget(null); setCustomers(await apiFetch("/admin/customers")); } catch (err) { window.alert(err.message); } finally { setDeleteBusy(false); } }

  return <AdminShell active="customers">
    <PageHeader eyebrow="CUSTOMER ACCOUNTS" title="Customers" detail="See customer activity, order history signals, and lifetime spending." action={<PageActions><ExportButton filename="flex-customers" reportData={data} loadFullReport={() => fetchFullRecords("/admin/customers", data, customer => customer.id)} /></PageActions>} />
    <AsyncState data={customers || data} error={error}>{(customers || data) && <section className="content-section">
      <div className="toolbar"><div><p className="eyebrow">{rows.length} OF {(customers || data).length} CUSTOMERS</p><h2>Customer directory</h2></div><SearchBox value={search} onChange={setSearch} placeholder="Search name, email, phone" /></div>
      <div className="table-wrap"><table><thead><tr><th>Customer</th><th>Contact</th><th>Orders</th><th>Total spent</th><th>Last order</th><th>Member since</th><th>Actions</th></tr></thead><tbody>
        {rows.map(user => <tr key={user.id}><td><div className="person-cell">{user.profileImageUrl ? <img src={user.profileImageUrl} alt="" /> : <span className="person-avatar">{user.name?.[0] || "C"}</span>}<a className="table-link" href={`/customers/${user.id}`}><strong>{user.name || "Unnamed customer"}<small className="table-subtext">Customer ID {user.id}</small></strong></a></div></td><td>{user.email}<small className="table-subtext">{user.phone || "No phone"}</small></td><td>{user.orderCount}</td><td><strong><Money value={user.totalSpent} /></strong></td><td>{date(user.lastOrder)}</td><td>{date(user.createdAt)}</td><td><div className="action-list">{user.isActive === false ? <button className="table-action" type="button" onClick={() => updateCustomer(user.id, "restore")}>Restore</button> : <button className="table-action" type="button" onClick={() => updateCustomer(user.id, "suspend")}>Suspend</button>}{user.orderCount === 0 && <><button className="table-action" type="button" onClick={() => updateCustomer(user.id, "anonymize")}>Anonymize</button><button className="table-action danger-action" type="button" onClick={() => setDeleteTarget(user)}>Delete unused</button></>}</div></td></tr>)}
      </tbody></table></div>
    </section>}</AsyncState>
    <ConfirmDialog open={Boolean(deleteTarget)} eyebrow="CUSTOMER SAFETY" title="Delete unused customer?" detail={deleteTarget ? `${deleteTarget.name || "This customer"} will be permanently removed only when no order history exists. Accounts with history must be suspended or anonymized.` : ""} confirmLabel="Delete customer" danger busy={deleteBusy} onCancel={() => setDeleteTarget(null)} onConfirm={deleteCustomer} />
  </AdminShell>;
}
