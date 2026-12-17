"use client";

import AdminShell from "../../components/AdminShell";
import { AsyncState, ExportButton, Money, PageActions, PageHeader, useAdminData } from "../../components/AdminUI";

export default function ReportsPage() {
  const { data: finance, error: financeError } = useAdminData("/admin/finance");
  const { data: overview, error: overviewError } = useAdminData("/admin/overview");
  const max = Math.max(...(finance?.daily || []).map(item => item.revenue), 1);
  const error = financeError || overviewError;

  return (
    <AdminShell active="reports">
      <PageHeader eyebrow="REPORTING" title="Reports" detail="A focused view of sales performance and marketplace health." action={<PageActions><ExportButton filename="flex-reports" reportData={finance && overview ? { finance, overview } : null} /></PageActions>} />
      <AsyncState data={finance && overview ? { finance, overview } : null} error={error}>
        {finance && overview && <>
          <div className="report-summary">
            <div><span>Revenue</span><strong><Money value={finance.grossRevenue} /></strong></div>
            <div className="report-summary-count"><span>Orders</span><strong>{overview.orders}</strong></div>
            <div className="report-summary-count"><span>Customers</span><strong>{overview.customers}</strong></div>
            <div><span>FLEX fees</span><strong><Money value={finance.totalFees} /></strong></div>
          </div>
          <section className="content-section report-chart">
            <div className="section-heading"><div><p className="eyebrow">LAST 14 ACTIVE DAYS</p><h2>Revenue performance</h2></div></div>
            {finance.daily?.length ? <div className="large-bars">{finance.daily.map(item => <div className="large-bar" key={item.date}><div className="large-bar-column"><span className="bar-tooltip"><Money value={item.revenue} /></span><div style={{ height: `${Math.max(8, item.revenue / max * 100)}%` }} /></div><small>{item.date.slice(5)}</small></div>)}</div> : <div className="empty-state compact"><h3>No revenue data yet</h3><p className="muted">Reports will fill in as customers place orders.</p></div>}
          </section>
          <div className="report-grid">
            <section className="content-section">
              <div className="section-heading"><div><p className="eyebrow">ORDER STATUS</p><h2>Marketplace mix</h2></div></div>
              <div className="status-list">{overview.orderStatuses?.map(item => <div className="status-row" key={item.status}><div><strong>{item.status}</strong><span>{item.count} order{item.count === 1 ? "" : "s"}</span></div><b>{Math.round(item.count / Math.max(overview.orders, 1) * 100)}%</b></div>)}</div>
            </section>
            <section className="content-section">
              <div className="section-heading"><div><p className="eyebrow">PAYOUT HEALTH</p><h2>Where money goes</h2></div></div>
              <div className="report-callouts"><div><span>To sellers</span><strong><Money value={finance.sellerPayout} /></strong></div><div><span>To FLEX</span><strong><Money value={finance.totalFees} /></strong></div><div><span>Fee rate</span><strong>{finance.productRevenue ? `${(finance.totalFees / finance.productRevenue * 100).toFixed(2)}%` : "0%"}</strong></div></div>
            </section>
          </div>
        </>}
      </AsyncState>
    </AdminShell>
  );
}
