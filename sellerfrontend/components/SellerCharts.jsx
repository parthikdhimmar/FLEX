"use client";

import Link from "next/link";
import { money } from "../lib/api";
import { getPayoutBreakdown } from "../lib/fees";

const STATUS_COLORS = {
  processing: "#d29335",
  pending: "#d29335",
  shipped: "#4d7d9a",
  "in transit": "#4d7d9a",
  delivered: "#2f766b",
  cancelled: "#bd665c",
  canceled: "#bd665c",
  returned: "#826b91",
  default: "#769c91"
};

function safeNumber(value) {
  return Math.max(0, Number(value) || 0);
}

function statusColor(status) {
  return STATUS_COLORS[String(status || "").trim().toLowerCase()] || STATUS_COLORS.default;
}

function isCancelled(status) {
  return /cancel|refund/i.test(String(status || ""));
}

function isSameMonth(value, reference = new Date()) {
  const parsed = new Date(value);
  return !Number.isNaN(parsed.getTime())
    && parsed.getFullYear() === reference.getFullYear()
    && parsed.getMonth() === reference.getMonth();
}

function recordLink(productId, name) {
  return productId ? <Link className="record-link" href={`/products/${productId}`}>{name}</Link> : <span>{name}</span>;
}

export function SellerRevenuePayoutChart({ products = [] }) {
  const rows = products.filter(product => product && product.productName).slice(0, 6).map(product => {
    const revenue = safeNumber(product.revenue);
    const payout = getPayoutBreakdown(revenue).earnings;
    return { ...product, revenue, payout };
  });
  const maxValue = Math.max(...rows.map(row => row.revenue), 1);

  if (!rows.length) return <p className="muted">Sales data will appear after customers place orders.</p>;

  return <div className="seller-revenue-chart" role="img" aria-label="Revenue and seller payout by product">
    <div className="seller-chart-legend" aria-hidden="true">
      <span><i className="seller-chart-swatch revenue" />Revenue</span>
      <span><i className="seller-chart-swatch payout" />Seller payout</span>
    </div>
    <div className="seller-revenue-list">
      {rows.map(row => <div className="seller-revenue-row" key={`${row.productId ?? row.productName}-${row.productName}`}>
        <div className="seller-revenue-label">
          <Link className="record-link" href={`/products/${row.productId}`}>{row.productName}</Link>
          <small>{row.unitsSold || 0} {(row.unitsSold || 0) === 1 ? "unit" : "units"} sold</small>
        </div>
        <div className="seller-revenue-bars">
          <div className="seller-revenue-track"><span className="seller-revenue-fill" style={{ width: `${Math.max(3, (row.revenue / maxValue) * 100)}%` }} /></div>
          <div className="seller-revenue-track seller-payout-track"><span className="seller-payout-fill" style={{ width: `${Math.max(3, (row.payout / maxValue) * 100)}%` }} /></div>
        </div>
        <div className="seller-revenue-values"><strong>{money(row.revenue)}</strong><small>{money(row.payout)} payout</small></div>
      </div>)}
    </div>
  </div>;
}

export function SellerStatusChart({ statuses = [] }) {
  const rows = statuses.filter(item => item && item.status).map(item => ({ ...item, orders: safeNumber(item.orders) }));
  const total = rows.reduce((sum, item) => sum + item.orders, 0);
  let cursor = 0;
  const segments = rows.map(item => {
    const start = total ? (cursor / total) * 100 : 0;
    cursor += item.orders;
    const end = total ? (cursor / total) * 100 : 100;
    return `${statusColor(item.status)} ${start}% ${end}%`;
  });

  if (!rows.length || !total) return <p className="muted">No order activity yet.</p>;

  return <div className="seller-status-chart" role="img" aria-label={`Order status distribution across ${total} orders`}>
    <div className="seller-donut" style={{ background: `conic-gradient(${segments.join(", ")})` }}>
      <div className="seller-donut-center"><strong>{total}</strong><span>orders</span></div>
    </div>
    <div className="seller-status-list">
      {rows.map(item => <div className="seller-status-item" key={item.status}>
        <span className="seller-status-name"><i style={{ background: statusColor(item.status) }} />{item.status}</span>
        <strong>{item.orders}</strong>
      </div>)}
    </div>
  </div>;
}

export function SellerMonthlySalesChart({ orders = [] }) {
  const now = new Date();
  const monthName = new Intl.DateTimeFormat("en-IN", { month: "long" }).format(now);
  const productMap = new Map();

  orders.forEach(order => {
    if (!isSameMonth(order?.orderDate, now) || isCancelled(order?.status)) return;
    const name = String(order.productName || "").trim();
    const quantity = safeNumber(order.quantity);
    if (!name || !quantity) return;
    const key = order.productId ?? name;
    const current = productMap.get(key) || { productId: order.productId, productName: name, unitsSold: 0 };
    current.unitsSold += quantity;
    productMap.set(key, current);
  });

  const rows = [...productMap.values()].sort((a, b) => b.unitsSold - a.unitsSold).slice(0, 6);
  const totalUnits = rows.reduce((sum, row) => sum + row.unitsSold, 0);
  const maxUnits = Math.max(...rows.map(row => row.unitsSold), 1);

  if (!rows.length) return <div className="seller-chart-empty"><strong>No sales recorded in {monthName} yet.</strong><span>Product demand will appear here after your next order.</span></div>;

  return <div className="seller-monthly-sales-chart" role="img" aria-label={`Product units sold during ${monthName}`}>
    <div className="seller-chart-summary"><strong>{totalUnits}</strong><span>units sold in {monthName}</span><small>{rows.length} {rows.length === 1 ? "product" : "products"} with sales</small></div>
    <div className="seller-monthly-bars">
      {rows.map((row, index) => <div className={`seller-monthly-bar-column ${index === 0 ? "is-top-demand" : ""}`} key={`${row.productId ?? row.productName}-${row.productName}`} title={`${row.productName}: ${row.unitsSold} units sold`}>
        <strong>{row.unitsSold}</strong>
        <div className="seller-monthly-bar-track"><span style={{ height: `${Math.max(8, (row.unitsSold / maxUnits) * 100)}%` }} /></div>
        <div className="seller-monthly-bar-label">{recordLink(row.productId, row.productName)}</div>
      </div>)}
    </div>
    <p className="seller-chart-note"><i /> Top demand: {recordLink(rows[0].productId, rows[0].productName)}</p>
  </div>;
}

export function SellerIssueChart({ orders = [], requests = [] }) {
  const cancelledOrderIds = new Set();
  const returnedOrderIds = new Set();

  orders.forEach(order => {
    if (isCancelled(order?.status)) cancelledOrderIds.add(order.orderId ?? order.id);
  });
  requests.forEach(request => {
    const type = String(request?.requestType || "").toLowerCase();
    if (type.includes("cancel")) cancelledOrderIds.add(request.orderId ?? request.id);
    if (type.includes("return")) returnedOrderIds.add(request.orderId ?? request.id);
  });

  const rows = [
    { label: "Cancellations", count: cancelledOrderIds.size, color: "#bd665c" },
    { label: "Returns", count: returnedOrderIds.size, color: "#826b91" }
  ];
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  const maxCount = Math.max(...rows.map(row => row.count), 1);

  return <div className="seller-issue-chart" role="img" aria-label={`Returns and cancellations: ${total} recorded customer requests`}>
    <div className="seller-chart-summary"><strong>{total}</strong><span>recorded customer requests</span><small>{total ? "Review the affected orders for next action." : "No returns or cancellations recorded."}</small></div>
    <div className="seller-issue-list">
      {rows.map(row => <div className="seller-issue-row" key={row.label}>
        <div className="seller-issue-heading"><span><i style={{ background: row.color }} />{row.label}</span><strong>{row.count}</strong></div>
        <div className="seller-issue-track"><span style={{ width: `${row.count ? Math.max(8, (row.count / maxCount) * 100) : 0}%`, background: row.color }} /></div>
      </div>)}
    </div>
  </div>;
}
