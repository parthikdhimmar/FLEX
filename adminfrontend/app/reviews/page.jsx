"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import AdminShell from "../../components/AdminShell";
import FlexSelect from "../../components/FlexSelect";
import { apiFetch } from "../../lib/api";
import { AsyncState, ConfirmDialog, ExportButton, PageActions, PageHeader, SearchBox, Status, dateTime, fetchFullRecords, useAdminData } from "../../components/AdminUI";

function customerName(review) {
  return review.customer?.name || "Unknown customer";
}

function productName(review) {
  return review.product?.name || "Product unavailable";
}

function initials(value) {
  return value?.trim()?.[0]?.toUpperCase() || "C";
}

export default function ReviewsPage() {
  const { data, error } = useAdminData("/admin/reviews");
  const [reviews, setReviews] = useState(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All statuses");
  const [rating, setRating] = useState("All ratings");
  const [verification, setVerification] = useState("All purchases");
  const [hideTarget, setHideTarget] = useState(null);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    if (data) setReviews(data);
  }, [data]);

  const records = reviews ?? data ?? [];
  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return records.filter(review => {
      const searchable = [
        review.id,
        customerName(review),
        review.customer?.email,
        productName(review),
        review.comment,
        review.status,
        review.order?.orderNumber,
      ].join(" ").toLowerCase();
      const matchesSearch = !query || searchable.includes(query);
      const matchesStatus = status === "All statuses" || review.status === status;
      const matchesRating = rating === "All ratings" || String(review.rating) === rating;
      const matchesVerification = verification === "All purchases"
        || (verification === "Verified purchases" ? review.isVerifiedPurchase : !review.isVerifiedPurchase);
      return matchesSearch && matchesStatus && matchesRating && matchesVerification;
    });
  }, [records, search, status, rating, verification]);

  const publishedCount = records.filter(review => review.status === "Published" && review.isActive).length;
  const verifiedCount = records.filter(review => review.isVerifiedPurchase).length;
  const averageRating = records.length
    ? (records.reduce((total, review) => total + Number(review.rating || 0), 0) / records.length).toFixed(1)
    : "0.0";

  async function moderateReview(review, nextStatus) {
    setBusyId(review.id);
    try {
      const updated = await apiFetch(`/admin/reviews/${review.id}`, {
        method: "PUT",
        body: JSON.stringify({
          rating: review.rating,
          comment: review.comment || "",
          isActive: nextStatus === "Published",
          status: nextStatus,
        }),
      });
      setReviews(current => (current || []).map(item => item.id === review.id ? { ...item, ...updated } : item));
      setHideTarget(null);
    } catch (err) {
      window.alert(err.message);
    } finally {
      setBusyId(null);
    }
  }

  function clearFilters() {
    setSearch("");
    setStatus("All statuses");
    setRating("All ratings");
    setVerification("All purchases");
  }

  return <AdminShell active="reviews">
    <PageHeader
      eyebrow="CUSTOMER FEEDBACK"
      title="Reviews"
      detail="Keep customer feedback trustworthy, visible, and connected to the product experience."
      action={<PageActions><ExportButton filename="flex-reviews" reportData={records} loadFullReport={() => fetchFullRecords("/admin/reviews", records, review => review.id)} /></PageActions>}
    />
    <AsyncState data={reviews ?? data} error={error} empty="No customer reviews have been submitted yet.">
      {(reviews ?? data) && <>
        <div className="review-metrics">
          <div><span>Total reviews</span><strong>{records.length}</strong><small>All submitted feedback</small></div>
          <div><span>Published</span><strong>{publishedCount}</strong><small>Visible on storefront</small></div>
          <div><span>Average rating</span><strong>{averageRating} / 5</strong><small>Across all reviews</small></div>
          <div><span>Verified purchases</span><strong>{verifiedCount}</strong><small>Confirmed order reviews</small></div>
        </div>
        <section className="content-section">
          <div className="toolbar">
            <div><p className="eyebrow">{rows.length} OF {records.length} RECORDS</p><h2>Customer feedback</h2></div>
          </div>
          <div className="review-filter-grid">
            <SearchBox value={search} onChange={setSearch} placeholder="Search product, customer, or review" />
            <FlexSelect value={status} onChange={event => setStatus(event.target.value)} aria-label="Filter by review status">
              <option>All statuses</option><option>Published</option><option>Hidden</option><option>Removed</option><option>Pending</option>
            </FlexSelect>
            <FlexSelect value={rating} onChange={event => setRating(event.target.value)} aria-label="Filter by review rating">
              <option>All ratings</option><option value="5">5 / 5</option><option value="4">4 / 5</option><option value="3">3 / 5</option><option value="2">2 / 5</option><option value="1">1 / 5</option>
            </FlexSelect>
            <FlexSelect value={verification} onChange={event => setVerification(event.target.value)} aria-label="Filter by purchase verification">
              <option>All purchases</option><option>Verified purchases</option><option>Unverified purchases</option>
            </FlexSelect>
          </div>
          {rows.length ? <div className="table-wrap review-table-wrap"><table className="review-table"><thead><tr><th>Review</th><th>Product</th><th>Customer</th><th>Rating</th><th>Purchase</th><th>Status</th><th>Submitted</th><th>Actions</th></tr></thead><tbody>
            {rows.map(review => <tr key={review.id}>
              <td><Link className="table-link review-link" href={`/reviews/${review.id}`}><strong>Review #{review.id}</strong></Link><span className="review-snippet">{review.comment || "No written comment"}</span></td>
              <td>{review.product ? <Link className="table-link" href={`/products/${review.product.id}`}><strong>{productName(review)}</strong><small className="table-subtext">Product ID {review.product.id}</small></Link> : productName(review)}</td>
              <td><div className="person-cell review-person">{review.customer?.profileImageUrl ? <img src={review.customer.profileImageUrl} alt="" /> : <span className="person-avatar">{initials(customerName(review))}</span>}<span><strong>{customerName(review)}</strong><small className="table-subtext">{review.customer?.email || "No email"}</small></span></div></td>
              <td><strong className="review-rating">{review.rating} / 5</strong></td>
              <td>{review.isVerifiedPurchase ? <Status value="Verified" /> : <span className="muted">Unverified</span>}</td>
              <td><Status value={review.status || (review.isActive ? "Published" : "Hidden")} /></td>
              <td>{dateTime(review.createdAt)}</td>
              <td><div className="action-list review-actions"><Link className="table-action" href={`/reviews/${review.id}`}>View</Link>{review.status === "Published" && review.isActive ? <button className="table-action danger-action" type="button" disabled={busyId === review.id} onClick={() => setHideTarget(review)}>Hide</button> : <button className="table-action" type="button" disabled={busyId === review.id} onClick={() => moderateReview(review, "Published")}>{busyId === review.id ? "Working..." : "Publish"}</button>}</div></td>
            </tr>)}
          </tbody></table></div> : <div className="empty-state compact"><div className="empty-icon">?</div><h3>No matching reviews</h3><p className="muted">Try a different search or reset the review filters.</p><button className="button ghost" type="button" onClick={clearFilters}>Reset filters</button></div>}
        </section>
      </>}
    </AsyncState>
    <ConfirmDialog open={Boolean(hideTarget)} eyebrow="REVIEW MODERATION" title="Hide this review?" detail={hideTarget ? `Review #${hideTarget.id} will be removed from the customer storefront while keeping its record and history in Admin.` : ""} confirmLabel="Hide review" danger busy={busyId === hideTarget?.id} onCancel={() => setHideTarget(null)} onConfirm={() => hideTarget && moderateReview(hideTarget, "Hidden")} />
  </AdminShell>;
}
