"use client";

import Link from "next/link";
import { useState } from "react";
import AdminShell, { getTimeGreeting, useAdminTime } from "../../components/AdminShell";
import { AsyncState, ExportButton, Money, OrderTable, PageActions, PageHeader, Status, useAdminData } from "../../components/AdminUI";

export default function DashboardPage() {
  const { data, error } = useAdminData("/admin/overview");
  const [activityExpanded, setActivityExpanded] = useState(false);

  return (
    <AdminShell active="dashboard">
      <DashboardHeader data={data} />
      <AsyncState data={data} error={error}>
        {data && <>
          <div className="metric-grid">
            <Metric label="Gross revenue" value={<Money value={data.grossRevenue} />} detail="From active orders" />
            <Metric label="Seller payout" value={<Money value={data.sellerPayout} />} detail="After FLEX fees" />
            <Metric label="Orders" value={data.orders} detail={`${data.openRequests} requests need review`} />
            <Metric label="FLEX fees" value={<Money value={data.flexFees} />} detail="Commission, payment, and fee tax" />
          </div>
          <div className={`dashboard-grid${activityExpanded ? " is-activity-expanded" : ""}`}>
            <section className="content-section">
              <div className="section-heading"><div><p className="eyebrow">RECENT ORDERS</p><h2>Latest marketplace activity</h2></div><div className="dashboard-section-actions"><Link className="dashboard-view-all" href="/orders">View all</Link><button className="dashboard-expand-toggle" type="button" onClick={() => setActivityExpanded(open => !open)} aria-expanded={activityExpanded} aria-label={activityExpanded ? "Collapse marketplace activity" : "Expand marketplace activity"} title={activityExpanded ? "Collapse activity" : "Expand activity"}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H3v5M3 3l7 7M16 21h5v-5M21 21l-7-7" /></svg></button></div></div>
              <OrderTable orders={data.recentOrders || []} compact />
            </section>
            <section className="content-section dashboard-status-section">
              <div className="section-heading"><div><p className="eyebrow">ORDER MIX</p><h2>Status overview</h2></div></div>
              <div className="status-list">{data.orderStatuses?.map(item => <div className="status-row" key={item.status}><div><strong>{item.status}</strong><span>{item.count} order{item.count === 1 ? "" : "s"}</span></div><Status value={item.status} /></div>)}</div>
            </section>
          </div>
          <div className="quick-grid">
            <Link className="quick-link" href="/sellers"><span>Seller network</span><strong>{data.sellers} registered sellers</strong><b>-&gt;</b></Link>
            <Link className="quick-link" href="/customers"><span>Customer base</span><strong>{data.customers} customer accounts</strong><b>-&gt;</b></Link>
            <Link className="quick-link" href="/products"><span>Catalog health</span><strong>{data.products} active &middot; {data.archivedProducts} archived</strong><b>-&gt;</b></Link>
          </div>
        </>}
      </AsyncState>
    </AdminShell>
  );
}

function DashboardHeader({ data }) {
  const now = useAdminTime();
  return <PageHeader eyebrow="MARKETPLACE OVERVIEW" title={`${getTimeGreeting(now)}, admin.`} detail="A clear view of FLEX activity, people, and money in motion." action={<PageActions><ExportButton filename="flex-overview" reportData={data} /><Link className="button primary" href="/reports">View reports</Link></PageActions>} />;
}

function Metric({ label, value, detail }) {
  return <div className="metric"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>;
}
