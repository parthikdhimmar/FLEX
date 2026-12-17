"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import SellerShell from "../../components/SellerShell";
import { SellerExportButton, fetchSellerDetails } from "../../components/SellerUI";
import { SellerIssueChart, SellerMonthlySalesChart, SellerRevenuePayoutChart, SellerStatusChart } from "../../components/SellerCharts";
import { PageHeader } from "../dashboard/page";
import { apiFetch, getSession, money } from "../../lib/api";
import { getPayoutBreakdown } from "../../lib/fees";

export default function ReportsPage() {
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const seller = getSession();
    if (!seller?.id) return;
    Promise.all([
      apiFetch(`/sellers/${seller.id}/analytics`),
      apiFetch(`/sellers/${seller.id}/inventory`),
      apiFetch(`/sellers/${seller.id}/orders`),
      apiFetch(`/sellers/${seller.id}/service-requests`)
    ]).then(([analytics, inventory, orderRecords, requestRecords]) => setReport({ ...analytics, inventory, orderRecords, requestRecords })).catch(err => setError(err.message));
  }, []);

  const maxUnits = useMemo(() => Math.max(...(report?.topProducts || []).map(item => item.unitsSold || 0), 1), [report]);
  const estimatedPayout = getPayoutBreakdown(report?.grossRevenue).earnings;

  async function fullReport() {
    const seller = getSession();
    const products = await fetchSellerDetails(`/sellers/${seller.id}/products`, report?.topProducts, product => product.productId);
    return { report, records: products.records };
  }

  return <SellerShell active="reports">
    <PageHeader eyebrow="REPORTS" title="Sales reports" detail="See your best-selling products, order mix, and inventory health at a glance." action={<div className="seller-page-actions"><SellerExportButton filename="flex-reports" reportData={report} loadFullReport={fullReport} /></div>} />
    {error && <p className="form-error page-error">{error}</p>}
    {report ? <>
      <div className="metric-grid">
        <div className="metric"><span>Revenue</span><strong>{money(report.grossRevenue)}</strong><small>From active orders</small></div>
        <div className="metric"><span>Estimated payout</span><strong>{money(estimatedPayout)}</strong><small>After FLEX fees</small></div>
        <div className="metric"><span>Orders</span><strong>{report.orderCount}</strong><small>Across your store</small></div>
        <div className="metric"><span>Units sold</span><strong>{report.unitsSold}</strong><small>Products purchased</small></div>
        <div className="metric"><span>Catalog</span><strong>{report.productCount}</strong><small>{report.inventory?.totalUnits || 0} units in stock</small></div>
      </div>
      <div className="report-grid seller-report-chart-grid">
        <section className="content-section chart-section seller-chart-section">
          <div className="section-heading"><div><p className="eyebrow">SALES BY PRODUCT</p><h2>Product performance</h2><p className="muted">Revenue and seller payout from active orders.</p></div></div>
          <SellerRevenuePayoutChart products={report.topProducts} />
        </section>
        <section className="content-section chart-section seller-chart-section">
          <div className="section-heading"><div><p className="eyebrow">ORDER MIX</p><h2>Order status</h2><p className="muted">How your current orders are progressing.</p></div></div>
          <SellerStatusChart statuses={report.orderStatuses} />
        </section>
      </div>
      <div className="split-grid seller-performance-charts seller-report-chart-grid">
        <section className="content-section chart-section seller-chart-section">
          <div className="section-heading"><div><p className="eyebrow">MONTHLY DEMAND</p><h2>This month&apos;s sales</h2><p className="muted">Units sold by product during the current month.</p></div></div>
          <SellerMonthlySalesChart orders={report.orderRecords} />
        </section>
        <section className="content-section chart-section seller-chart-section">
          <div className="section-heading"><div><p className="eyebrow">CUSTOMER CARE</p><h2>Returns &amp; cancellations</h2><p className="muted">A clear view of recorded customer requests.</p></div></div>
          <SellerIssueChart orders={report.orderRecords} requests={report.requestRecords} />
        </section>
      </div>
      <section className="content-section inventory-report">
        <div className="section-heading"><div><p className="eyebrow">INVENTORY HEALTH</p><h2>Stock overview</h2><p className="muted">Products that need attention are highlighted for action.</p></div></div>
        <div className="inventory-summary"><div><span>Healthy stock</span><strong>{Math.max(0, report.productCount - report.lowStockCount)}</strong></div><div><span>Low stock</span><strong className={report.lowStockCount ? "warning-number" : ""}>{report.lowStockCount}</strong></div><div><span>Available units</span><strong>{report.inventory?.totalUnits || 0}</strong></div></div>
        {report.topProducts?.length ? <div className="unit-chart">{report.topProducts.map((product, index) => <div className="unit-row" key={`${product.productId ?? "product"}-${product.productName}-${index}`}><span><Link className="record-link" href={`/products/${product.productId}`}>{product.productName}</Link></span><div className="unit-track"><div className="unit-fill" style={{ width: `${Math.max(4, (product.unitsSold / maxUnits) * 100)}%` }} /></div><b>{product.unitsSold}</b></div>)}</div> : null}
      </section>
    </> : <div className="loading-state">Loading reports...</div>}
  </SellerShell>;
}
