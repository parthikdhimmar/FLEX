"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { SellerDetailFields, SellerDetailPage, SellerImage, sellerStatusClass } from "../../../components/SellerUI";
import { apiFetch, dateTime, getSession, money } from "../../../lib/api";
import FlexSelect from "../../../components/FlexSelect";

function nextStatuses(request) {
  if (request.status === "Requested") return request.requestType === "Cancellation" ? ["Confirmed", "Rejected"] : ["Approved", "Rejected"];
  if (request.requestType === "Return" && request.status === "Approved") return ["Pickup Scheduled"];
  if (request.requestType === "Return" && request.status === "Pickup Scheduled") return ["In Transit"];
  if (request.requestType === "Return" && request.status === "In Transit") return ["Item Received"];
  return [];
}

export default function SellerRequestDetailsPage() {
  const { id } = useParams();
  const [request, setRequest] = useState(null);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);

  async function load() {
    const seller = getSession();
    if (!seller?.id || !id) return;
    try {
      setRequest(await apiFetch(`/sellers/${seller.id}/service-requests/${id}`));
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
    const interval = window.setInterval(load, 15000);
    return () => window.clearInterval(interval);
  }, [id]);

  async function updateStatus(status) {
    const seller = getSession();
    setBusy(true); setActionError("");
    try {
      await apiFetch(`/sellers/${seller.id}/service-requests/${id}/status`, { method: "PUT", body: JSON.stringify({ status }) });
      await load();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function initiateRefund(event) {
    event.preventDefault();
    const seller = getSession();
    const form = new FormData(event.currentTarget);
    setBusy(true); setActionError("");
    try {
      await apiFetch(`/sellers/${seller.id}/service-requests/${id}/refund`, { method: "PUT", body: JSON.stringify({ refundAmount: Number(form.get("refundAmount")), refundMethod: form.get("refundMethod"), refundReference: form.get("refundReference"), note: form.get("note") }) });
      setRefundOpen(false);
      await load();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (error) return <SellerDetailPage active="requests" eyebrow="SERVICE REQUEST" title="Request unavailable" detail={error} backHref="/requests" reportData={{ error }}><section className="seller-detail-card"><p className="form-error">{error}</p></section></SellerDetailPage>;
  if (!request) return <SellerDetailPage active="requests" eyebrow="SERVICE REQUEST" title="Loading request..." detail="Loading request details and status history." backHref="/requests" reportData={{}}><div className="loading-state">Loading request details...</div></SellerDetailPage>;

  const statuses = nextStatuses(request);
  const actions = <div className="seller-detail-action-row">
    {statuses.length > 0 && <FlexSelect value="" disabled={busy} onChange={event => updateStatus(event.target.value)} aria-label="Update request status"><option value="">Choose action</option>{statuses.map(status => <option key={status} value={status}>{status}</option>)}</FlexSelect>}
    {request.canInitiateRefund && <button className="button primary compact-button" type="button" disabled={busy} onClick={() => setRefundOpen(true)}>Initiate refund</button>}
  </div>;

  return <SellerDetailPage active="requests" eyebrow="SERVICE REQUEST" title={request.requestNumber} detail="Review the customer message, refund context, attached evidence, and resolution history." backHref="/requests" reportData={request} status={request.status} imageUrl={request.productImageUrl} actions={actions}>
    {actionError && <p className="form-error page-error">{actionError}</p>}
    <section className="seller-detail-card"><div className="seller-summary-grid"><div><span>Request type</span><strong>{request.requestType}</strong></div><div><span>Current status</span><strong><span className={`status ${sellerStatusClass(request.status)}`}>{request.status}</span></strong></div><div><span>Order</span><strong><Link className="record-link" href={`/orders/${request.orderId}`}>{request.orderNumber}</Link></strong></div><div><span>Refund amount</span><strong>{money(request.refundAmount)}</strong></div></div></section>
    <div className="seller-detail-two-column"><section className="seller-detail-card"><div className="section-heading"><div><p className="eyebrow">CUSTOMER REQUEST</p><h2>Request information</h2></div></div><SellerDetailFields record={{ productName: request.productName, reason: request.reason, itemCondition: request.itemCondition, message: request.message, requestDate: request.requestDate, updatedDate: request.updatedDate }} /></section><section className="seller-detail-card"><div className="section-heading"><div><p className="eyebrow">REFUND CONTEXT</p><h2>Payment resolution</h2></div></div><SellerDetailFields record={{ refundMethod: request.refundMethod, refundAmount: request.refundAmount, refundReference: request.refundReference, refundProcessedDate: request.refundProcessedDate, refundCompletedDate: request.refundCompletedDate, adminNote: request.adminNote }} /></section></div>
    {request.imageUrls?.length > 0 && <section className="seller-detail-card"><div className="section-heading"><div><p className="eyebrow">ATTACHED EVIDENCE</p><h2>{request.imageUrls.length} images</h2></div></div><div className="seller-detail-gallery">{request.imageUrls.map((src, index) => <SellerImage key={`${src}-${index}`} src={src} alt={`Request evidence ${index + 1}`} size="large" />)}</div></section>}
    <section className="seller-detail-card"><div className="section-heading"><div><p className="eyebrow">STATUS HISTORY</p><h2>Resolution timeline</h2></div></div>{request.statusTimeline?.length ? <div className="seller-timeline">{request.statusTimeline.map((event, index) => <div className="seller-timeline-item" key={`${event.status}-${event.statusDate || event.estimatedDate}-${index}`}><span className="seller-timeline-dot" /><div><strong>{event.status}</strong><time>{event.statusDate ? dateTime(event.statusDate) : "Upcoming"}</time></div></div>)}</div> : request.statusHistory?.length ? <div className="seller-timeline">{request.statusHistory.map((event, index) => <div className="seller-timeline-item" key={`${event.status}-${event.statusDate}-${index}`}><span className="seller-timeline-dot" /><div><strong>{event.status}</strong><time>{dateTime(event.statusDate)} · {event.actorRole || "System"}</time>{event.note && <p>{event.note}</p>}</div></div>)}</div> : <p className="seller-detail-empty">No status history has been recorded.</p>}</section>
    {refundOpen && <div className="dialog-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setRefundOpen(false); }}><form className="confirm-dialog" onSubmit={initiateRefund}><p className="eyebrow">SELLER REFUND</p><h2>Initiate refund</h2><p className="muted">The refund will stay in processing until payment confirmation.</p><label>Refund amount<input name="refundAmount" type="number" min="0.01" max={request.refundAmount} step="0.01" defaultValue={request.refundAmount} required /></label><label>Refund method<FlexSelect name="refundMethod" defaultValue={request.refundMethod || "Original payment method"}><option>Original payment method</option><option>UPI</option><option>Bank transfer</option><option>Store credit</option></FlexSelect></label><label>Refund reference <span className="optional">(optional)</span><input name="refundReference" /></label><label>Seller note <span className="optional">(optional)</span><textarea name="note" rows="3" /></label><div className="dialog-actions"><button className="button ghost" type="button" onClick={() => setRefundOpen(false)}>Cancel</button><button className="button primary" type="submit" disabled={busy}>Initiate refund</button></div></form></div>}
  </SellerDetailPage>;
}
