"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell from "../../../components/AdminShell";
import { AsyncState, DetailFields, ExportButton, Money, PageActions, PageHeader, Status, dateTime, useAdminData } from "../../../components/AdminUI";

export default function SupportDetailPage() {
  const { id } = useParams();
  const { data, error } = useAdminData(id ? `/admin/support/${id}` : "/admin/support/0");
  const ticket = data?.ticket;

  return <AdminShell active="support">
    <PageHeader eyebrow="SUPPORT TICKET DETAIL" title={ticket?.ticketNumber || "Support ticket"} detail="The complete customer message, ticket state, and related order context." action={<PageActions><ExportButton filename="flex-support-ticket-detail" reportData={data} /><Link className="button secondary" href="/support">Back to support</Link></PageActions>} />
    <AsyncState data={data} error={error}>
      {data && ticket && <>
        <div className="detail-hero"><div className="detail-hero-main"><span className="detail-hero-avatar">?</span><div><p className="eyebrow">TICKET ID {ticket.id}</p><h2>{ticket.subject || "Support request"}</h2><p>{ticket.fullName} - {ticket.email}</p></div></div><div className="detail-hero-aside"><Status value={ticket.status} /><strong>{dateTime(ticket.createdAt)}</strong><span className="muted">Received</span></div></div>
        <div className="detail-grid detail-grid-wide">
          <section className="content-section detail-section"><div className="section-heading"><div><p className="eyebrow">CUSTOMER</p><h2>{ticket.fullName || "Unknown customer"}</h2></div>{data.customer && <Link className="table-link" href={`/customers/${data.customer.id}`}>View customer</Link>}</div><DetailFields items={[{ label: "Email", value: ticket.email }, { label: "Phone", value: data.customer?.phone || "-" }, { label: "Customer since", value: data.customer?.createdAt ? dateTime(data.customer.createdAt) : "-" }, { label: "Ticket status", value: <Status value={ticket.status} /> }]} /></section>
          <section className="content-section detail-section"><div className="section-heading"><div><p className="eyebrow">TICKET CONTEXT</p><h2>Reference details</h2></div></div><DetailFields items={[{ label: "Ticket number", value: ticket.ticketNumber }, { label: "Subject", value: ticket.subject || "-" }, { label: "Order number", value: ticket.orderNumber || "No order linked" }, { label: "Received", value: dateTime(ticket.createdAt) }]} /></section>
        </div>
        <section className="content-section detail-section"><div className="section-heading"><div><p className="eyebrow">CUSTOMER MESSAGE</p><h2>Conversation context</h2></div></div><p className="detail-copy">{ticket.message || "No message provided."}</p></section>
        {data.order && <section className="content-section detail-section"><div className="section-heading"><div><p className="eyebrow">LINKED ORDER</p><h2>{data.order.orderNumber}</h2></div><Link className="table-link" href={`/orders/${data.order.id}`}>View order</Link></div><div className="detail-card-grid"><div className="detail-card"><p className="eyebrow">STATUS</p><strong><Status value={data.order.status} /></strong></div><div className="detail-card"><p className="eyebrow">PAYMENT</p><strong>{data.order.paymentMethod}</strong></div><div className="detail-card"><p className="eyebrow">TOTAL</p><strong><Money value={data.order.totalAmount} /></strong></div></div></section>}
      </>}
    </AsyncState>
  </AdminShell>;
}
