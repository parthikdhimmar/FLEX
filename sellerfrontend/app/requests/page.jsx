"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import SellerShell from "../../components/SellerShell";
import { SellerExportButton, fetchSellerDetails } from "../../components/SellerUI";
import { PageHeader } from "../dashboard/page";
import { apiFetch, date, getSession, money } from "../../lib/api";
import FlexSelect from "../../components/FlexSelect";

function nextStatuses(request) {
  if (request.status === "Requested") {
    return request.requestType === "Cancellation" ? ["Confirmed", "Rejected"] : ["Approved", "Rejected"];
  }
  if (request.requestType === "Return" && request.status === "Approved") return ["Pickup Scheduled"];
  if (request.requestType === "Return" && request.status === "Pickup Scheduled") return ["In Transit"];
  if (request.requestType === "Return" && request.status === "In Transit") return ["Item Received"];
  return [];
}

export default function RequestsPage() {
  const [requests, setRequests] = useState(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [refundTarget, setRefundTarget] = useState(null);

  async function load() {
    const seller = getSession();
    if (!seller?.id) return;
    try {
      setRequests(await apiFetch(`/sellers/${seller.id}/service-requests`));
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
    const interval = window.setInterval(load, 15000);
    return () => window.clearInterval(interval);
  }, []);

  async function updateStatus(id, status) {
    const seller = getSession();
    setBusyId(id);
    setError("");
    try {
      await apiFetch(`/sellers/${seller.id}/service-requests/${id}/status`, {
        method: "PUT",
        body: JSON.stringify({ status }),
      });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function initiateRefund(event) {
    event.preventDefault();
    const seller = getSession();
    const form = new FormData(event.currentTarget);
    setBusyId(refundTarget.id);
    setError("");
    try {
      await apiFetch(`/sellers/${seller.id}/service-requests/${refundTarget.id}/refund`, {
        method: "PUT",
        body: JSON.stringify({
          refundAmount: Number(form.get("refundAmount")),
          refundMethod: form.get("refundMethod"),
          refundReference: form.get("refundReference"),
          note: form.get("note"),
        }),
      });
      setRefundTarget(null);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  const openRequests = useMemo(
    () => (requests || []).filter(request => !["Rejected", "Refund Completed"].includes(request.status)).length,
    [requests],
  );

  return (
    <SellerShell active="requests">
      <PageHeader
        eyebrow="CUSTOMER CARE"
        title="Returns & cancellations"
        detail="Review requests, update the physical return journey, and initiate approved refunds."
        action={<div className="seller-page-actions"><SellerExportButton filename="flex-requests" reportData={{ records: requests || [] }} loadFullReport={async () => { const seller = getSession(); return fetchSellerDetails(`/sellers/${seller.id}/service-requests`, requests, request => request.id); }} /></div>}
      />
      {error && <p className="form-error page-error">{error}</p>}
      <section className="content-section">
        <div className="section-heading">
          <div><p className="eyebrow">SERVICE REQUESTS</p><h2>{requests?.length || 0} requests</h2><p className="muted">{openRequests} still need attention</p></div>
        </div>
        {requests?.length ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Request</th><th>Type</th><th>Order</th><th>Product</th><th>Amount</th><th>Received</th><th>Status & next action</th></tr></thead>
              <tbody>
                {requests.map(request => {
                  const options = nextStatuses(request);
                  return (
                    <tr key={request.id}>
                      <td><Link className="record-link" href={`/requests/${request.id}`}><strong>{request.requestNumber}</strong></Link><small className="table-subtext">{request.reason || "No reason provided"}</small></td>
                      <td>{request.requestType}</td>
                      <td>{request.orderNumber}</td>
                      <td>{request.productName}</td>
                      <td>{money(request.refundAmount)}</td>
                      <td>{date(request.requestDate)}</td>
                      <td>
                        <div className="request-action-stack">
                          {options.length > 0 ? (
                            <FlexSelect className="table-select" value="" disabled={busyId === request.id} onChange={event => updateStatus(request.id, event.target.value)} aria-label={`Update ${request.requestNumber}`}>
                              <option value="">Choose action</option>
                              {options.map(status => <option key={status} value={status}>{status}</option>)}
                            </FlexSelect>
                          ) : <span className="status">{request.status}</span>}
                          {request.canInitiateRefund && <button className="button secondary compact-button" type="button" disabled={busyId === request.id} onClick={() => setRefundTarget(request)}>Initiate refund</button>}
                          {request.status === "Refund Processing" && <small className="table-subtext">Refund sent for payment confirmation</small>}
                          {request.status === "Refund Completed" && <small className="table-subtext">Refund completed</small>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : requests ? (
          <div className="empty-state compact"><div className="empty-icon">OK</div><h3>No requests to review</h3><p className="muted">Returns and cancellations from your customers will appear here.</p></div>
        ) : <div className="loading-state">Loading requests...</div>}
      </section>

      {refundTarget && <div className="dialog-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setRefundTarget(null); }}>
        <form className="confirm-dialog" onSubmit={initiateRefund}>
          <p className="eyebrow">SELLER REFUND</p>
          <h2>Initiate refund</h2>
          <p className="muted">{refundTarget.requestNumber} · {refundTarget.requestType}. The refund will remain in processing until payment confirmation.</p>
          <label>Refund amount<input name="refundAmount" type="number" min="0.01" max={refundTarget.refundAmount} step="0.01" defaultValue={refundTarget.refundAmount} required /></label>
          <label>Refund method<FlexSelect name="refundMethod" defaultValue={refundTarget.refundMethod || "Original payment method"}><option>Original payment method</option><option>UPI</option><option>Bank transfer</option><option>Store credit</option></FlexSelect></label>
          <label>Refund reference <span className="optional">(optional)</span><input name="refundReference" placeholder="Payment reference" /></label>
          <label>Seller note <span className="optional">(optional)</span><textarea name="note" rows="3" placeholder="Add a resolution note" /></label>
          <div className="dialog-actions"><button className="button ghost" type="button" onClick={() => setRefundTarget(null)}>Cancel</button><button className="button primary" type="submit" disabled={busyId === refundTarget.id}>Initiate refund</button></div>
        </form>
      </div>}
    </SellerShell>
  );
}
