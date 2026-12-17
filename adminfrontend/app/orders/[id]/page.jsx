"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell from "../../../components/AdminShell";
import { AsyncState, ExportButton, Money, PageActions, PageHeader, Status, useAdminData, date, dateTime } from "../../../components/AdminUI";

export default function OrderDetailPage() {
  const { id } = useParams();
  const { data, error } = useAdminData(id ? `/admin/orders/${id}` : "/admin/orders/0");

  return (
    <AdminShell active="orders">
      <PageHeader eyebrow="ORDER DETAIL" title={data?.orderNumber || "Order detail"} detail="The complete customer, seller, product, and payout record for this order." action={<PageActions><ExportButton filename="flex-order-detail" reportData={data} /><Link className="button secondary" href="/orders">Back to orders</Link></PageActions>} />
      <AsyncState data={data} error={error}>
        {data && <>
          <div className="detail-top"><div><span className="eyebrow">ORDER STATUS</span><Status value={data.status} /></div><div><span className="eyebrow">ORDERED</span><strong>{dateTime(data.orderDate)}</strong></div><div><span className="eyebrow">PAYMENT</span><strong>{data.paymentMethod}</strong></div><div><span className="eyebrow">CUSTOMER TOTAL</span><strong><Money value={data.totalAmount} /></strong></div></div>
          <div className="detail-grid">
            <section className="content-section"><div className="section-heading"><div><p className="eyebrow">CUSTOMER</p><h2>{data.customer?.name || "Unknown customer"}</h2></div>{data.customer?.id && <Link className="table-link" href={`/customers/${data.customer.id}`}>View customer</Link>}</div><dl className="detail-list"><div><dt>Email</dt><dd>{data.customer?.email || "-"}</dd></div><div><dt>Phone</dt><dd>{data.customer?.phone || "-"}</dd></div><div><dt>Shipping address</dt><dd>{data.shippingAddress || "-"}</dd></div></dl></section>
            <section className="content-section"><div className="section-heading"><div><p className="eyebrow">FINANCIAL SUMMARY</p><h2>Money flow</h2></div></div><dl className="detail-list"><div><dt>Subtotal</dt><dd><Money value={data.subtotal} /></dd></div><div><dt>Shipping and tax</dt><dd><Money value={(data.shipping || 0) + (data.tax || 0)} /></dd></div><div><dt>FLEX fees</dt><dd className="negative"><Money value={-Math.abs(Number(data.fees) || 0)} /></dd></div><div className="total-line"><dt>Seller payout</dt><dd><Money value={data.sellerPayout} /></dd></div></dl></section>
          </div>
            <section className="content-section"><div className="section-heading"><div><p className="eyebrow">ORDER ITEMS</p><h2>Products and sellers</h2></div></div><div className="table-wrap"><table><thead><tr><th>Product</th><th>Seller</th><th>Variant</th><th>Quantity</th><th>Unit price</th><th>Total</th></tr></thead><tbody>{data.items?.map((item, index) => <tr key={`${item.productId}-${item.size}-${item.color}-${index}`}><td><Link className="table-link" href={`/products/${item.productId}`}><strong>{item.productName}</strong></Link></td><td>{item.sellerId ? <Link className="table-link" href={`/sellers/${item.sellerId}`}>{item.seller}</Link> : item.seller}</td><td>{item.size} / {item.color}</td><td>{item.quantity}</td><td><Money value={item.unitPrice} /></td><td><strong><Money value={item.lineTotal} /></strong></td></tr>)}</tbody></table></div></section>
          <div className="detail-grid">
            <section className="content-section"><div className="section-heading"><div><p className="eyebrow">DELIVERY</p><h2>Shipment details</h2></div></div><dl className="detail-list"><div><dt>Courier partner</dt><dd>{data.courierPartner || "Not assigned"}</dd></div><div><dt>Tracking ID</dt><dd>{data.trackingId || "Not assigned"}</dd></div><div><dt>Estimated delivery</dt><dd>{date(data.estimatedDelivery)}</dd></div></dl></section>
      <section className="content-section"><div className="section-heading"><div><p className="eyebrow">HISTORY</p><h2>Status timeline</h2></div></div><div className="timeline">{data.statusHistory?.map((item, index) => <div className="timeline-row" key={`${item.status}-${item.statusDate || item.estimatedDate}-${index}`}><span className="timeline-dot" /><div><strong>{item.title || item.status}</strong><small>{item.statusDate ? dateTime(item.statusDate) : "Estimated " + date(item.estimatedDate)}</small></div></div>)}</div></section>
          </div>
        </>}
      </AsyncState>
    </AdminShell>
  );
}
