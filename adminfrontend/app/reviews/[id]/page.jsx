"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import AdminShell from "../../../components/AdminShell";
import { apiFetch } from "../../../lib/api";
import { AsyncState, ConfirmDialog, DetailFields, ExportButton, Money, PageActions, PageHeader, Status, dateTime, useAdminData } from "../../../components/AdminUI";

function customerName(review) {
  return review.customer?.name || "Unknown customer";
}

function productName(review) {
  return review.product?.name || "Product unavailable";
}

export default function ReviewDetailPage() {
  const { id } = useParams();
  const { data, error } = useAdminData(id ? `/admin/reviews/${id}` : "/admin/reviews/0");
  const [review, setReview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [hideOpen, setHideOpen] = useState(false);

  useEffect(() => {
    if (data) setReview(data);
  }, [data]);

  async function moderate(nextStatus) {
    if (!review) return;
    setBusy(true);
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
      setReview(current => ({ ...current, ...updated }));
      setHideOpen(false);
    } catch (err) {
      window.alert(err.message);
    } finally {
      setBusy(false);
    }
  }

  return <AdminShell active="reviews">
    <PageHeader
      eyebrow="REVIEW DETAIL"
      title={review?.product ? productName(review) : "Customer review"}
      detail="Review the customer message, purchase verification, product context, and moderation history."
      action={<PageActions><ExportButton filename="flex-review-detail" reportData={review || data} /><Link className="button secondary" href="/reviews">Back to reviews</Link>{review && (review.status === "Published" && review.isActive ? <button className="button danger" type="button" onClick={() => setHideOpen(true)}>Hide review</button> : <button className="button primary" type="button" disabled={busy} onClick={() => moderate("Published")}>{busy ? "Publishing..." : "Publish review"}</button>)}</PageActions>}
    />
    <AsyncState data={data} error={error}>
      {data && review && <>
        <div className="detail-hero review-detail-hero"><div className="detail-hero-main">{review.product?.imageUrl ? <img className="detail-hero-image" src={review.product.imageUrl} alt="" /> : <span className="detail-hero-avatar">R</span>}<div><p className="eyebrow">REVIEW ID {review.id} - {review.product?.category || "CUSTOMER FEEDBACK"}</p><h2>{review.comment || "No written comment"}</h2><p>{customerName(review)} submitted feedback for this product.</p></div></div><div className="detail-hero-aside"><Status value={review.status || (review.isActive ? "Published" : "Hidden")} /><strong>{review.rating} / 5</strong><span className="muted">Customer rating</span></div></div>
        <div className="detail-top"><div><span className="eyebrow">RATING</span><strong>{review.rating} / 5</strong></div><div><span className="eyebrow">PURCHASE</span><strong>{review.isVerifiedPurchase ? "Verified" : "Unverified"}</strong></div><div><span className="eyebrow">CUSTOMER</span><strong>{customerName(review)}</strong></div><div><span className="eyebrow">SUBMITTED</span><strong>{dateTime(review.createdAt)}</strong></div></div>
        <div className="detail-grid detail-grid-wide">
          <section className="content-section detail-section"><div className="section-heading"><div><p className="eyebrow">CUSTOMER</p><h2>{customerName(review)}</h2></div>{review.customer && <Link className="table-link" href={`/customers/${review.customer.id}`}>View customer</Link>}</div><DetailFields items={[{ label: "Email", value: review.customer?.email || "-" }, { label: "Phone", value: review.customer?.phone || "-" }, { label: "Customer ID", value: review.customer?.id || "-" }, { label: "Purchase verification", value: review.isVerifiedPurchase ? <Status value="Verified" /> : "Unverified" }]} /></section>
          <section className="content-section detail-section"><div className="section-heading"><div><p className="eyebrow">PRODUCT</p><h2>{productName(review)}</h2></div>{review.product && <Link className="table-link" href={`/products/${review.product.id}`}>View product</Link>}</div><DetailFields items={[{ label: "Product ID", value: review.product?.id || review.productId }, { label: "Category", value: review.product?.category || "-" }, { label: "Gender", value: review.product?.gender || "-" }, { label: "Review status", value: <Status value={review.status || "Published"} /> }]} /></section>
        </div>
        <section className="content-section detail-section"><div className="section-heading"><div><p className="eyebrow">CUSTOMER MESSAGE</p><h2>Review content</h2></div></div><p className="detail-copy">{review.comment || "No written comment was provided with this rating."}</p>{review.imageUrls?.length ? <div className="detail-media-grid review-media-grid">{review.imageUrls.map((image, index) => <div className="detail-media-item" key={`${image}-${index}`}><img src={image} alt={`Customer review image ${index + 1}`} /><span>Review image {index + 1}</span></div>)}</div> : <p className="muted review-empty-media">No customer images attached.</p>}</section>
        {review.order && <section className="content-section detail-section"><div className="section-heading"><div><p className="eyebrow">LINKED PURCHASE</p><h2>{review.order.orderNumber}</h2></div><Link className="table-link" href={`/orders/${review.order.id}`}>View order</Link></div><DetailFields items={[{ label: "Order status", value: <Status value={review.order.status} /> }, { label: "Order date", value: dateTime(review.order.orderDate) }, { label: "Order total", value: <Money value={review.order.totalAmount} /> }, { label: "Order ID", value: review.order.id }]} /></section>}
        <section className="content-section detail-section"><div className="section-heading"><div><p className="eyebrow">MODERATION HISTORY</p><h2>Record lifecycle</h2></div></div><DetailFields items={[{ label: "Current status", value: <Status value={review.status || "Published"} /> }, { label: "Visible to customers", value: review.isActive && review.status === "Published" ? "Yes" : "No" }, { label: "Created", value: dateTime(review.createdAt) }, { label: "Last updated", value: dateTime(review.updatedAt) }]} /></section>
      </>}
    </AsyncState>
    <ConfirmDialog open={hideOpen} eyebrow="REVIEW MODERATION" title="Hide this review?" detail="The review will no longer appear on the storefront, but the administrative record and audit timestamps will remain available." confirmLabel="Hide review" danger={true} busy={busy} onCancel={() => setHideOpen(false)} onConfirm={() => moderate("Hidden")} />
  </AdminShell>;
}
