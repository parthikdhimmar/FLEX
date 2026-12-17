"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SellerShell from "../../components/SellerShell";
import { SellerExportButton, fetchSellerDetails } from "../../components/SellerUI";
import { PageHeader } from "../dashboard/page";
import { apiFetch, date, dateTime, getSession, money } from "../../lib/api";
import { getPayoutBreakdown } from "../../lib/fees";

function PromotionCell({ order }) {
  if (!order.appliedReward && !order.appliedCouponCode) {
    return <span className="muted order-promotion-empty">None</span>;
  }

  return (
    <div className="order-promotion">
      <span className="promotion-label">FLEX reward</span>
      <strong>{order.appliedReward?.title || "Coupon applied"}</strong>
      <small>{order.appliedReward?.couponCode || order.appliedCouponCode}</small>
    </div>
  );
}

export default function OrdersPage() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState("");

  async function load() {
    const seller = getSession();
    if (!seller?.id) return;
    try {
      const rows = await apiFetch(`/sellers/${seller.id}/orders`);
      setOrders(rows);
    }
    catch (err) { setError(err.message); }
  }

  useEffect(() => {
    load();
    const interval = window.setInterval(load, 10000);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <SellerShell active="orders">
      <PageHeader eyebrow="FULFILMENT" title="Orders" detail="Follow every seller order from purchase to delivery." action={<div className="seller-page-actions"><SellerExportButton filename="flex-orders" reportData={{ records: orders || [] }} loadFullReport={async () => { const seller = getSession(); return fetchSellerDetails(`/sellers/${seller.id}/orders`, orders, order => order.orderId); }} /></div>} />
      {error && <p className="form-error">{error}</p>}
      <section className="content-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">ORDER QUEUE</p>
            <h2>{orders?.length || 0} product orders</h2>
          </div>
        </div>
        {orders?.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Order</th><th>Product</th><th>Placed</th><th>Quantity</th><th>Value</th><th>Promotion</th><th>Seller payout</th><th>Status</th></tr>
              </thead>
              <tbody>
                {orders.map(order => {
                  const payout = getPayoutBreakdown(order.customerTotal);
                  const totalFees = payout.commission + payout.paymentFee + payout.taxOnFees;
                  return (
                    <tr key={`${order.orderId}-${order.productId}`}>
                      <td><Link className="record-link" href={`/orders/${order.orderId}`}><strong>{order.orderNumber}</strong></Link><small className="table-subtext">{dateTime(order.orderDate)}</small></td>
                      <td>{order.productName}<small className="table-subtext">{order.size} / {order.color}</small></td>
                      <td>{date(order.orderDate)}</td>
                      <td>{order.quantity}</td>
                      <td>{money(order.customerTotal)}</td>
                      <td><PromotionCell order={order} /></td>
                      <td><strong className="payout-amount">{money(payout.earnings)}</strong><small className="table-subtext">FLEX fees {money(totalFees)}</small></td>
                      <td><span className="status published">{order.status}</span><small className="table-subtext">Updated {dateTime(order.statusUpdatedAt)}</small></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : orders ? (
          <div className="empty-state compact"><div className="empty-icon">OK</div><h3>No seller orders yet</h3><p className="muted">Orders containing your products will appear here.</p></div>
        ) : (
          <div className="loading-state">Loading orders...</div>
        )}
      </section>
    </SellerShell>
  );
}
