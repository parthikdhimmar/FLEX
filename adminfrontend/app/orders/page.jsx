"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import AdminShell from "../../components/AdminShell";
import { AsyncState, ExportButton, OrderTable, PageActions, PageHeader, SearchBox, fetchFullRecords, useAdminData } from "../../components/AdminUI";
import FlexSelect from "../../components/FlexSelect";

export default function OrdersPage() {
  const { data, error } = useAdminData("/admin/orders");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All statuses");
  const rows = useMemo(() => (data || []).filter(order => {
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || [order.orderNumber, order.customer, order.customerEmail, ...(order.products || []), ...(order.sellers || [])].join(" ").toLowerCase().includes(query);
    return matchesSearch && (status === "All statuses" || order.status === status);
  }), [data, search, status]);
  const statuses = [...new Set((data || []).map(order => order.status))];

  return <AdminShell active="orders">
    <PageHeader eyebrow="ORDER OPERATIONS" title="All orders" detail="Trace every purchase from customer to seller and payout." action={<PageActions><ExportButton filename="flex-orders" reportData={data} loadFullReport={() => fetchFullRecords("/admin/orders", data, order => order.id)} /></PageActions>} />
    <AsyncState data={data} error={error}>{data && <section className="content-section">
      <div className="toolbar"><div><p className="eyebrow">{rows.length} OF {data.length} RECORDS</p><h2>Marketplace orders</h2></div><div className="toolbar-controls"><SearchBox value={search} onChange={setSearch} placeholder="Search order, customer, seller" /><FlexSelect value={status} onChange={event => setStatus(event.target.value)} aria-label="Filter by order status"><option>All statuses</option>{statuses.map(item => <option key={item}>{item}</option>)}</FlexSelect></div></div>
      {rows.length ? <OrderTable orders={rows} /> : <div className="empty-state"><div className="empty-icon">⌕</div><h3>No matching orders</h3><p className="muted">Try a different order number, customer, seller, or status.</p><Link className="table-link" href="/orders">Clear filters</Link></div>}
    </section>}</AsyncState>
  </AdminShell>;
}
