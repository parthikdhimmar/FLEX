"use client";

import Link from "next/link";
import AdminShell from "../../components/AdminShell";
import { AsyncState, ExportButton, Money, PageActions, PageHeader, useAdminData, money } from "../../components/AdminUI";

export default function FinancePage() {
  const { data, error } = useAdminData("/admin/finance");
  const maxRevenue = Math.max(...(data?.daily || []).map(item => item.revenue), 1);

  return (
    <AdminShell active="finance">
      <PageHeader eyebrow="FINANCE CONTROL" title="Money flow" detail="A transparent view of marketplace revenue, FLEX fees, and seller payouts." action={<PageActions><ExportButton filename="flex-finance" reportData={data} /><Link className="button secondary" href="/reports">Open reports</Link></PageActions>} />
      <AsyncState data={data} error={error}>
        {data && <>
          <div className="metric-grid">
            <Metric label="Gross revenue" value={<Money value={data.grossRevenue} />} detail="Customer order totals" />
            <Metric label="Product revenue" value={<Money value={data.productRevenue} />} detail="Before platform fees" />
            <Metric label="FLEX fees" value={<Money value={data.totalFees} />} detail="All platform deductions" />
            <Metric label="Seller payout" value={<Money value={data.sellerPayout} />} detail="Estimated seller earnings" />
            <Metric label="Refunds issued" value={<Money value={data.refundsIssued} />} detail="Recorded demo refunds" />
            <Metric label="Net FLEX earnings" value={<Money value={data.flexNetEarnings} />} detail="Fees less recorded refunds" />
          </div>
          <div className="finance-grid">
            <section className="content-section">
              <div className="section-heading"><div><p className="eyebrow">FEE BREAKDOWN</p><h2>Platform earnings</h2></div></div>
              <div className="fee-list">
                <Fee label="FLEX commission" value={data.commission} />
                <Fee label="Payment processing" value={data.paymentFees} />
                <Fee label="Tax on platform fees" value={data.taxOnFees} />
                <Fee label="Refunds issued" value={data.refundsIssued} />
                <div className="fee-total"><span>Total FLEX fees</span><strong><Money value={data.totalFees} /></strong></div>
              </div>
            </section>
            <section className="content-section">
              <div className="section-heading"><div><p className="eyebrow">REVENUE TREND</p><h2>Recent order value</h2></div></div>
              {data.daily?.length ? <div className="mini-bars">{data.daily.map(item => <div className="mini-bar" key={item.date}><div className="mini-bar-fill" style={{ height: `${Math.max(5, item.revenue / maxRevenue * 100)}%` }} title={`${item.date}: ${money(item.revenue)}`} /><small>{item.date.slice(5)}</small></div>)}</div> : <p className="muted">Revenue trend will appear after orders are placed.</p>}
            </section>
          </div>
          <section className="content-section"><div className="section-heading"><div><p className="eyebrow">PROFIT CLARITY</p><h2>Estimated profit/loss</h2></div></div><p className="muted">Operating cost data has not been entered yet, so this figure is intentionally shown as pending rather than being called company profit.</p><div className="fee-total"><span>Net FLEX earnings</span><strong><Money value={data.flexNetEarnings} /></strong></div></section>
        </>}
      </AsyncState>
    </AdminShell>
  );
}

function Metric({ label, value, detail }) {
  return <div className="metric"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>;
}

function Fee({ label, value }) {
  return <div className="fee-row"><span>{label}</span><strong><Money value={value} /></strong></div>;
}
