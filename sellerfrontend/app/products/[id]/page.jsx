"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { SellerDetailFields, SellerDetailPage, SellerImage, sellerStatusClass } from "../../../components/SellerUI";
import { apiFetch, dateTime, getSession, money } from "../../../lib/api";

export default function SellerProductDetailsPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const seller = getSession();
    if (!seller?.id || !id) return;
    apiFetch(`/sellers/${seller.id}/products/${id}`).then(setData).catch(err => setError(err.message));
  }, [id]);

  if (error) return <SellerDetailPage active="products" eyebrow="CATALOG RECORD" title="Product unavailable" detail={error} backHref="/products" reportData={{ error }}><section className="seller-detail-card"><p className="form-error">{error}</p></section></SellerDetailPage>;
  if (!data) return <SellerDetailPage active="products" eyebrow="CATALOG RECORD" title="Loading product..." detail="Loading your product record and sales history." backHref="/products" reportData={{}}><div className="loading-state">Loading product details...</div></SellerDetailPage>;

  const product = data.product;
  const gallery = [product.imageUrl, ...(product.galleryImages || [])].filter(Boolean);
  return <SellerDetailPage active="products" eyebrow="CATALOG RECORD" title={product.name} detail="Review the complete product record, sales performance, and customer feedback." backHref="/products" reportData={data} imageUrl={product.imageUrl} status={product.status} actions={<Link className="button primary" href={`/products/${product.id}/edit`}>Edit product</Link>}>
    <section className="seller-detail-card seller-product-overview">
      <div className="seller-summary-grid">
        <div><span>Price</span><strong>{money(product.price, product.currency)}</strong></div>
        <div><span>Available stock</span><strong>{product.stockQuantity}</strong></div>
        <div><span>Units sold</span><strong>{data.summary.unitsSold}</strong></div>
        <div><span>Revenue</span><strong>{money(data.summary.revenue, product.currency)}</strong></div>
      </div>
    </section>
    <section className="seller-detail-card">
      <div className="section-heading"><div><p className="eyebrow">PRODUCT PROFILE</p><h2>Complete product information</h2></div></div>
      {gallery.length > 0 && <div className="seller-detail-gallery">{gallery.map((src, index) => <SellerImage key={`${src}-${index}`} src={src} alt={`${product.name} ${index + 1}`} size="large" />)}</div>}
      <SellerDetailFields record={product} omit={["imageUrl", "galleryImages", "seller"]} />
    </section>
    <section className="seller-detail-card">
      <div className="section-heading"><div><p className="eyebrow">SALES HISTORY</p><h2>{data.orders?.length || 0} product orders</h2></div></div>
      {data.orders?.length ? <div className="table-wrap"><table><thead><tr><th>Order</th><th>Placed</th><th>Status</th><th>Quantity</th><th>Value</th></tr></thead><tbody>{data.orders.map(order => <tr key={`${order.orderId}-${order.orderDate}`}><td><Link className="record-link" href={`/orders/${order.orderId}`}>{order.orderNumber}</Link></td><td>{dateTime(order.orderDate)}</td><td><span className={`status ${sellerStatusClass(order.status)}`}>{order.status}</span></td><td>{order.quantity}</td><td>{money(order.lineTotal, product.currency)}</td></tr>)}</tbody></table></div> : <p className="seller-detail-empty">No sales history for this product yet.</p>}
    </section>
    <section className="seller-detail-card">
      <div className="section-heading"><div><p className="eyebrow">CUSTOMER FEEDBACK</p><h2>{data.reviews?.length || 0} reviews</h2></div></div>
      {data.reviews?.length ? <div className="seller-review-list">{data.reviews.map(review => <article className="seller-review" key={review.id}><div><strong>{"★".repeat(Math.max(0, Math.min(5, review.rating)))}</strong><span>{review.isVerifiedPurchase ? "Verified purchase" : "Customer review"}</span></div><p>{review.comment || "No written comment."}</p><time>{dateTime(review.createdAt)}</time></article>)}</div> : <p className="seller-detail-empty">No customer reviews yet.</p>}
    </section>
  </SellerDetailPage>;
}
