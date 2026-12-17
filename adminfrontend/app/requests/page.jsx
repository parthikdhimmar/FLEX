"use client";

import { useEffect, useMemo, useState } from "react";
import AdminShell from "../../components/AdminShell";
import { apiFetch } from "../../lib/api";
import { AsyncState, ExportButton, Money, PageActions, PageHeader, SearchBox, Status, dateTime, fetchFullRecords, useAdminData } from "../../components/AdminUI";
import FlexSelect from "../../components/FlexSelect";

const processableStatuses = new Set(["Confirmed", "Approved", "Pickup Scheduled", "Item Received"]);

export default function RequestsPage() {
  const { data, error } = useAdminData("/admin/requests");
  const [requests, setRequests] = useState(null);
  const [search, setSearch] = useState("");
  const [type, setType] = useState("All requests");
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  useEffect(() => { if (data) setRequests(data); }, [data]);

  const rows = useMemo(() => (requests || []).filter(request => {
    const query = search.trim().toLowerCase();
    return (!query || [request.requestNumber, request.customer, request.customerEmail, request.orderNumber, request.product, request.seller].join(" ").toLowerCase().includes(query)) && (type === "All requests" || request.requestType === type);
  }), [requests, search, type]);

  async function refresh() { setRequests(await apiFetch("/admin/requests")); }
  async function processRefund(event) {
    event.preventDefault(); setActionError("");
    const form = new FormData(event.currentTarget);
    try {
      const result = await apiFetch(`/admin/requests/${selected.id}/process-refund`, { method: "PUT", body: JSON.stringify({ refundAmount: Number(form.get("refundAmount")), refundMethod: form.get("refundMethod"), refundReference: form.get("refundReference"), adminNote: form.get("adminNote") }) });
      setSelected(null); setNotice(result.message); await refresh();
    } catch (err) { setActionError(err.message); }
  }
  async function completeRefund(request) {
    setActionError("");
    try { const result = await apiFetch(`/admin/requests/${request.id}/complete-refund`, { method: "PUT", body: JSON.stringify({}) }); setNotice(result.message); await refresh(); }
    catch (err) { setActionError(err.message); }
  }

  return <AdminShell active="requests">
    <PageHeader eyebrow="SERVICE OPERATIONS" title="Returns and cancellations" detail="Seller review and refund initiation come first. Admin verifies, completes, and audits every resolution." action={<PageActions><ExportButton filename="flex-service-requests" reportData={data} loadFullReport={() => fetchFullRecords("/admin/requests", data, request => request.id)} /></PageActions>} />
    {notice && <div className="message success-message">{notice}</div>}
    {actionError && <div className="message error">{actionError}</div>}
    <AsyncState data={requests || data} error={error} empty="No returns or cancellations yet.">{(requests || data) && <section className="content-section">
      <div className="toolbar"><div><p className="eyebrow">{rows.length} OF {(requests || data).length} REQUESTS</p><h2>Service queue</h2></div><div className="toolbar-controls"><SearchBox value={search} onChange={setSearch} placeholder="Search request, order, customer" /><FlexSelect value={type} onChange={event => setType(event.target.value)} aria-label="Filter request type"><option>All requests</option><option>Return</option><option>Cancellation</option></FlexSelect></div></div>
      <div className="table-wrap"><table><thead><tr><th>Request</th><th>Customer</th><th>Order</th><th>Product</th><th>Refund</th><th>Status</th><th>Updated</th><th>Action</th></tr></thead><tbody>
        {rows.map(request => <tr key={request.id}><td><a className="table-link" href={`/requests/${request.id}`}><strong>{request.requestNumber}</strong></a><small className="table-subtext">{request.requestType} - ID {request.id}</small></td><td>{request.customer}<small className="table-subtext">{request.customerEmail}</small></td><td>{request.orderNumber}<small className="table-subtext">Order ID {request.orderId}</small></td><td>{request.product}<small className="table-subtext">{request.seller}</small></td><td><strong><Money value={request.refundAmount} /></strong><small className="table-subtext">{request.refundMethod}</small></td><td><Status value={request.status} />{request.refundReference && <small className="table-subtext">Ref: {request.refundReference}</small>}</td><td>{dateTime(request.updatedDate)}</td><td><div className="request-actions">{processableStatuses.has(request.status) && <button className="button compact-button refund-process-action" type="button" onClick={() => { setActionError(""); setSelected(request); }}>Process refund</button>}{request.status === "Refund Processing" && <button className="button secondary compact-button refund-complete-action" type="button" onClick={() => completeRefund(request)}>Mark completed</button>}{request.status === "Refund Completed" && <small className="table-subtext">Completed {dateTime(request.refundCompletedDate)}</small>}{!processableStatuses.has(request.status) && request.status !== "Refund Processing" && request.status !== "Refund Completed" && <small className="table-subtext">Waiting for seller</small>}</div></td></tr>)}
      </tbody></table></div>
    </section>}</AsyncState>
    {selected && <div className="dialog-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setSelected(null); }}><form className="dialog refund-dialog" onSubmit={processRefund}>
      <p className="eyebrow">DEMO REFUND</p><h2>Process refund</h2><p className="muted">{selected.requestNumber} - {selected.customer}</p>
      <label className="form-field">Refund amount<input name="refundAmount" type="number" min="0.01" max={selected.refundAmount} step="0.01" defaultValue={selected.refundAmount} required /></label>
      <label className="form-field">Refund method<FlexSelect name="refundMethod" defaultValue={selected.refundMethod || "Original payment method"}><option>Original payment method</option><option>UPI</option><option>Bank transfer</option><option>Store credit</option></FlexSelect></label>
      <label className="form-field">Reference number <span className="optional">(optional)</span><input name="refundReference" placeholder="e.g. DEMO-REF-0001" /></label>
      <label className="form-field">Admin note <span className="optional">(optional)</span><textarea name="adminNote" rows="3" placeholder="Add an internal processing note" /></label>
      <p className="dialog-note">This is a demo refund. No real payment will be transferred.</p>
      <div className="dialog-actions"><button className="button secondary" type="button" onClick={() => setSelected(null)}>Cancel</button><button className="button refund-process-action" type="submit">Confirm refund</button></div>
    </form></div>}
  </AdminShell>;
}
