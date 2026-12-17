"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { SellerDetailFields, SellerDetailPage } from "../../../components/SellerUI";
import { apiFetch, dateTime, getSession, money } from "../../../lib/api";

export default function SellerOrderDetailsPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const seller = getSession();
    if (!seller?.id || !id) return;
    const load = () => apiFetch(`/sellers/${seller.id}/orders/${id}`).then(setOrder).catch(err => setError(err.message));
    load();
    const interval = window.setInterval(load, 10000);
    return () => window.clearInterval(interval);
  }, [id]);

  if (error) return <SellerDetailPage active="orders" eyebrow="ORDER RECORD" title="Order unavailable" detail={error} backHref="/orders" reportData={{ error }}><section className="seller-detail-card"><p className="form-error">{error}</p></section></SellerDetailPage>;
  if (!order) return <SellerDetailPage active="orders" eyebrow="ORDER RECORD" title="Loading order..." detail="Loading order totals, fulfilment history, and seller items." backHref="/orders" reportData={{}}><div className="loading-state">Loading order details...</div></SellerDetailPage>;

  return <SellerDetailPage active="orders" eyebrow="ORDER RECORD" title={order.orderNumber} titleClassName="seller-order-number" detail="Review the customer order, seller payout context, and fulfilment timeline." backHref="/orders" reportData={order} status={order.status}>
    <section className="seller-detail-card">
      <div className="seller-summary-grid">
        <div><span>Order total</span><strong>{money(order.totalAmount)}</strong></div>
        <div><span>Seller items</span><strong>{order.items?.length || 0}</strong></div>
        <div><span>Placed</span><strong>{dateTime(order.orderDate)}</strong></div>
        <div><span>Payment</span><strong>{order.paymentMethod || "-"}</strong></div>
      </div>
    </section>
    <div className="seller-detail-two-column">
      <section className="seller-detail-card"><div className="section-heading"><div><p className="eyebrow">CUSTOMER</p><h2>Contact and delivery</h2></div></div><SellerDetailFields record={{ customer: order.customer, shippingAddress: order.shippingAddress, estimatedDelivery: order.estimatedDelivery }} /></section>
      <section className="seller-detail-card"><div className="section-heading"><div><p className="eyebrow">FINANCIALS</p><h2>Order summary</h2></div></div><SellerDetailFields record={{ subtotal: money(order.subtotal), discount: money(order.discountAmount), shipping: money(order.shipping), tax: money(order.tax), total: money(order.totalAmount), appliedCoupon: order.appliedCouponCode }} /></section>
    </div>
    <section className="seller-detail-card"><div className="section-heading"><div><p className="eyebrow">SELLER ITEMS</p><h2>{order.items?.length || 0} items in this order</h2></div></div>{order.items?.length ? <div className="table-wrap"><table><thead><tr><th>Product</th><th>Variant</th><th>Quantity</th><th>Unit price</th><th>Line total</th></tr></thead><tbody>{order.items.map(item => <tr key={item.id || item.productId}><td><div className="table-product">{item.imageUrl ? <img src={item.imageUrl} alt="" /> : <span className="image-placeholder" />}<strong><Link className="record-link" href={`/products/${item.productId}`}>{item.productName}</Link></strong></div></td><td>{item.size || "-"} / {item.color || "-"}</td><td>{item.quantity}</td><td>{money(item.unitPrice)}</td><td>{money(item.lineTotal)}</td></tr>)}</tbody></table></div> : <p className="seller-detail-empty">No seller items found.</p>}</section>
    <section className="seller-detail-card"><div className="section-heading"><div><p className="eyebrow">FULFILMENT HISTORY</p><h2>Order timeline</h2></div></div>{order.statusHistory?.length ? <div className="seller-timeline">{order.statusHistory.map((event, index) => <div className="seller-timeline-item" key={`${event.status}-${event.statusDate || event.estimatedDate}-${index}`}><span className="seller-timeline-dot" /><div><strong>{event.title || event.status}</strong><time>{event.statusDate ? dateTime(event.statusDate) : `Estimated ${dateTime(event.estimatedDate)}`}</time></div></div>)}</div> : <p className="seller-detail-empty">No status history has been recorded.</p>}</section>
    {order.reward && <section className="seller-detail-card"><div className="section-heading"><div><p className="eyebrow">FLEX REWARD</p><h2>Applied reward</h2></div></div><SellerDetailFields record={order.reward} /></section>}
  </SellerDetailPage>;
}
