"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell from "../../../components/AdminShell";
import { AsyncState, DetailFields, ExportButton, Money, PageActions, PageHeader, Status, dateTime, useAdminData } from "../../../components/AdminUI";

function LinkedOrder({ order }) {
  if (!order) return <p className="muted">No linked order.</p>;
  return <div className="detail-card"><p className="eyebrow">ORDER</p><Link className="record-link" href={`/orders/${order.id}`}>{order.orderNumber}</Link><small className="table-subtext">{dateTime(order.orderDate)} - {order.status}</small><strong><Money value={order.totalAmount} /></strong></div>;
}

export default function RewardDetailPage() {
  const { id } = useParams();
  const { data, error } = useAdminData(id ? `/admin/rewards/${id}` : "/admin/rewards/0");
  const reward = data?.reward;

  return <AdminShell active="rewards">
    <PageHeader eyebrow="REWARD DETAIL" title={reward?.rewardTitle || "Reward detail"} detail="The complete reward lifecycle, customer, coupon, and linked order record." action={<PageActions><ExportButton filename="flex-reward-detail" reportData={data} /><Link className="button secondary" href="/rewards">Back to rewards</Link></PageActions>} />
    <AsyncState data={data} error={error}>
      {data && reward && <>
        <div className="detail-hero"><div className="detail-hero-main"><span className="detail-hero-avatar">R</span><div><p className="eyebrow">REWARD ID {reward.id} - {reward.rewardType}</p><h2>{reward.rewardTitle}</h2><p>{reward.rewardMessage || reward.rewardDetails || "No reward message provided."}</p></div></div><div className="detail-hero-aside"><Status value={reward.status} /><strong>{reward.discountPercent ? `${reward.discountPercent}% off` : reward.discountAmount ? <Money value={reward.discountAmount} /> : reward.rewardType}</strong><span className="muted">Reward value</span></div></div>
        <div className="detail-top"><div><span className="eyebrow">STATUS</span><Status value={reward.status} /></div><div><span className="eyebrow">CREATED</span><strong>{dateTime(reward.createdAt)}</strong></div><div><span className="eyebrow">CLAIMED</span><strong>{reward.claimedAt ? dateTime(reward.claimedAt) : "Not claimed"}</strong></div><div><span className="eyebrow">EXPIRES</span><strong>{reward.expiresAt ? dateTime(reward.expiresAt) : "No expiry"}</strong></div></div>
        <div className="detail-grid detail-grid-wide">
          <section className="content-section detail-section"><div className="section-heading"><div><p className="eyebrow">CUSTOMER</p><h2>{data.customer?.name || "Unknown customer"}</h2></div>{data.customer && <Link className="table-link" href={`/customers/${data.customer.id}`}>View customer</Link>}</div><DetailFields items={[{ label: "Email", value: data.customer?.email || "-" }, { label: "Phone", value: data.customer?.phone || "-" }, { label: "Customer ID", value: data.customer?.id || "-" }, { label: "Source order", value: reward.orderId ? <Link className="record-link" href={`/orders/${reward.orderId}`}>{data.sourceOrder?.orderNumber || `Order ${reward.orderId}`}</Link> : "-" }]} /></section>
          <section className="content-section detail-section"><div className="section-heading"><div><p className="eyebrow">REWARD CONFIGURATION</p><h2>Value and rules</h2></div></div><DetailFields items={[{ label: "Reward type", value: reward.rewardType }, { label: "Details", value: reward.rewardDetails || "-" }, { label: "Minimum order", value: reward.minimumOrderAmount ? <Money value={reward.minimumOrderAmount} /> : "-" }, { label: "Maximum discount", value: reward.maximumDiscountAmount ? <Money value={reward.maximumDiscountAmount} /> : "-" }, { label: "Points", value: reward.points ?? "-" }, { label: "Coupon code", value: reward.couponCode ? <code>{reward.couponCode}</code> : "No coupon" }]} /></section>
        </div>
        <section className="content-section detail-section"><div className="section-heading"><div><p className="eyebrow">LINKED ORDERS</p><h2>Reward order trail</h2></div></div><div className="detail-card-grid"><LinkedOrder order={data.sourceOrder} /><LinkedOrder order={data.redeemedOrder} /></div></section>
        <section className="content-section detail-section"><div className="section-heading"><div><p className="eyebrow">LIFECYCLE</p><h2>Reward timestamps</h2></div></div><DetailFields items={[{ label: "Created", value: dateTime(reward.createdAt) }, { label: "Revealed", value: reward.revealedAt ? dateTime(reward.revealedAt) : "Not revealed" }, { label: "Claimed", value: reward.claimedAt ? dateTime(reward.claimedAt) : "Not claimed" }, { label: "Redeemed", value: reward.redeemedAt ? dateTime(reward.redeemedAt) : "Not redeemed" }, { label: "Redeemed order ID", value: reward.redeemedOrderId || "-" }]} /></section>
      </>}
    </AsyncState>
  </AdminShell>;
}
