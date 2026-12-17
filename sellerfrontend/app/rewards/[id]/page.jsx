"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { SellerDetailFields, SellerDetailPage, sellerStatusClass } from "../../../components/SellerUI";
import { apiFetch, dateTime, getSession, money } from "../../../lib/api";

export default function SellerRewardDetailsPage() {
  const { id } = useParams();
  const [reward, setReward] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const seller = getSession();
    if (!seller?.id || !id) return;
    apiFetch(`/sellers/${seller.id}/rewards/${id}`).then(setReward).catch(err => setError(err.message));
  }, [id]);

  if (error) return <SellerDetailPage active="rewards" eyebrow="REWARD RECORD" title="Reward unavailable" detail={error} backHref="/rewards" reportData={{ error }}><section className="seller-detail-card"><p className="form-error">{error}</p></section></SellerDetailPage>;
  if (!reward) return <SellerDetailPage active="rewards" eyebrow="REWARD RECORD" title="Loading reward..." detail="Loading reward status and linked seller products." backHref="/rewards" reportData={{}}><div className="loading-state">Loading reward details...</div></SellerDetailPage>;

  return <SellerDetailPage active="rewards" eyebrow="REWARD RECORD" title={reward.rewardTitle || "FLEX reward"} detail="Review the reward lifecycle and the products connected to the customer order." backHref="/rewards" reportData={reward} status={reward.status}>
    <section className="seller-detail-card"><div className="seller-summary-grid"><div><span>Status</span><strong><span className={`status ${sellerStatusClass(reward.status)}`}>{reward.status}</span></strong></div><div><span>Order</span><strong><Link className="record-link" href={`/orders/${reward.orderId}`}>{reward.orderNumber}</Link></strong></div><div><span>Created</span><strong>{dateTime(reward.createdAt)}</strong></div><div><span>Reward code</span><strong>{reward.couponCode || "-"}</strong></div></div></section>
    <div className="seller-detail-two-column"><section className="seller-detail-card"><div className="section-heading"><div><p className="eyebrow">REWARD CONTENT</p><h2>Customer-facing details</h2></div></div><SellerDetailFields record={{ rewardType: reward.rewardType, rewardMessage: reward.rewardMessage, rewardDetails: reward.rewardDetails, couponCode: reward.couponCode, expiresAt: reward.expiresAt }} /></section><section className="seller-detail-card"><div className="section-heading"><div><p className="eyebrow">REWARD LIFECYCLE</p><h2>Activity dates</h2></div></div><SellerDetailFields record={{ createdAt: reward.createdAt, revealedAt: reward.revealedAt, claimedAt: reward.claimedAt, redeemedAt: reward.redeemedAt, expiresAt: reward.expiresAt }} /></section></div>
    <section className="seller-detail-card"><div className="section-heading"><div><p className="eyebrow">LINKED PRODUCTS</p><h2>{reward.products?.length || 0} seller items</h2></div></div>{reward.products?.length ? <div className="table-wrap"><table><thead><tr><th>Product</th><th>Quantity</th><th>Unit price</th><th>Line total</th></tr></thead><tbody>{reward.products.map(item => <tr key={item.productId}><td><div className="table-product">{item.imageUrl ? <img src={item.imageUrl} alt="" /> : <span className="image-placeholder" />}<strong><Link className="record-link" href={`/products/${item.productId}`}>{item.productName}</Link></strong></div></td><td>{item.quantity}</td><td>{money(item.unitPrice)}</td><td>{money(item.lineTotal)}</td></tr>)}</tbody></table></div> : <p className="seller-detail-empty">No seller products are linked to this reward.</p>}</section>
  </SellerDetailPage>;
}
