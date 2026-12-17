"use client";

import { useState } from "react";
import AdminShell from "../../components/AdminShell";
import { AsyncState, ExportButton, PageActions, PageHeader, SearchBox, Status, fetchFullRecords, useAdminData, dateTime } from "../../components/AdminUI";

export default function SupportPage() {
  const { data, error } = useAdminData("/admin/support");
  const [search, setSearch] = useState("");
  const rows = (data || []).filter(ticket => !search.trim() || [ticket.ticketNumber, ticket.fullName, ticket.email, ticket.subject, ticket.orderNumber].join(" ").toLowerCase().includes(search.trim().toLowerCase()));

  return <AdminShell active="support">
    <PageHeader eyebrow="CUSTOMER CARE" title="Support tickets" detail="Keep customer issues visible alongside the order context they reference." action={<PageActions><ExportButton filename="flex-support-tickets" reportData={data} loadFullReport={() => fetchFullRecords("/admin/support", data, ticket => ticket.id)} /></PageActions>} />
    <AsyncState data={data} error={error} empty="No support tickets yet.">{data && <section className="content-section">
      <div className="toolbar"><div><p className="eyebrow">{rows.length} TICKETS</p><h2>Inbox</h2></div><SearchBox value={search} onChange={setSearch} placeholder="Search ticket or customer" /></div>
      <div className="table-wrap"><table><thead><tr><th>Ticket</th><th>Customer</th><th>Subject</th><th>Order</th><th>Status</th><th>Received</th></tr></thead><tbody>
        {rows.map(ticket => <tr key={ticket.id}><td><a className="table-link" href={`/support/${ticket.id}`}><strong>{ticket.ticketNumber}</strong></a></td><td>{ticket.fullName}<small className="table-subtext">{ticket.email}</small></td><td>{ticket.subject}<small className="table-subtext truncate">{ticket.message}</small></td><td>{ticket.orderNumber || "-"}</td><td><Status value={ticket.status} /></td><td>{dateTime(ticket.createdAt)}</td></tr>)}
      </tbody></table></div>
    </section>}</AsyncState>
  </AdminShell>;
}
