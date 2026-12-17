"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell from "../../../components/AdminShell";
import { AsyncState, DetailFields, ExportButton, Money, PageActions, PageHeader, Status, dateTime, useAdminData } from "../../../components/AdminUI";

export default function CustomerDetailPage() {
  const { id } = useParams();
  const { data, error } = useAdminData(id ? `/admin/customers/${id}` : "/admin/customers/0");
  const customer = data?.customer;

  return <AdminShell active="customers">
    <PageHeader eyebrow="CUSTOMER DETAIL" title={customer?.name || "Customer detail"} detail="The complete customer profile, saved addresses, orders, rewards, and account history." action={<PageActions><ExportButton filename="flex-customer-detail" reportData={data} /><Link className="button secondary" href="/customers">Back to customers</Link></PageActions>} />
    <AsyncState data={data} error={error}>
      {data && customer && <>
        <div className="detail-hero"><div className="detail-hero-main">{customer.profileImageUrl ? <img className="detail-hero-image" src={customer.profileImageUrl} alt="" /> : <span className="detail-hero-avatar">{customer.name?.[0] || "C"}</span>}<div><p className="eyebrow">CUSTOMER ID {customer.id}</p><h2>{customer.name || "Unnamed customer"}</h2><p>{customer.email}</p></div></div><div className="detail-hero-aside"><Status value={customer.isActive ? "Active" : "Suspended"} /><strong>{customer.flexPoints || 0}</strong><span className="muted">FLEX points</span></div></div>
        <div className="detail-top"><div><span className="eyebrow">ORDERS</span><strong>{data.orders?.length || 0}</strong></div><div><span className="eyebrow">TOTAL SPENT</span><strong><Money value={(data.orders || []).filter(order => !["Cancelled", "Returned"].includes(order.status)).reduce((sum, order) => sum + Number(order.totalAmount || 0), 0)} /></strong></div><div><span className="eyebrow">REWARDS</span><strong>{data.rewards?.length || 0}</strong></div><div><span className="eyebrow">MEMBER SINCE</span><strong>{dateTime(customer.createdAt)}</strong></div></div>
        <div className="detail-grid detail-grid-wide">
          <section className="content-section detail-section"><div className="section-heading"><div><p className="eyebrow">ACCOUNT PROFILE</p><h2>Customer details</h2></div></div><DetailFields items={[{ label: "Email", value: customer.email }, { label: "Phone", value: customer.phone || "-" }, { label: "Gender", value: customer.gender || "-" }, { label: "Date of birth", value: customer.dateOfBirth ? dateTime(customer.dateOfBirth) : "-" }, { label: "Member since", value: dateTime(customer.createdAt) }, { label: "Account state", value: <Status value={customer.isActive ? "Active" : "Suspended"} /> }]} /></section>
          <section className="content-section detail-section"><div className="section-heading"><div><p className="eyebrow">SAVED ADDRESSES</p><h2>Delivery addresses</h2></div></div>{data.addresses?.length ? <div className="detail-card-grid">{data.addresses.map(address => <div className="detail-card" key={address.id}><p className="eyebrow">{address.label}{address.isDefault ? " - DEFAULT" : ""}</p><strong>{address.fullName}</strong><p className="detail-copy">{[address.addressLine1, address.addressLine2, address.city, address.state, address.postalCode, address.country].filter(Boolean).join(", ")}</p><small className="table-subtext">{address.phone}</small></div>)}</div> : <p className="muted">No saved addresses.</p>}</section>
        </div>
        <section className="content-section detail-section"><div className="section-heading"><div><p className="eyebrow">ORDER HISTORY</p><h2>Customer orders</h2></div></div>{data.orders?.length ? <div className="table-wrap"><table><thead><tr><th>Order</th><th>Products</th><th>Seller</th><th>Items</th><th>Total</th><th>Status</th><th>Placed</th></tr></thead><tbody>{data.orders.map(order => <tr key={order.id}><td><Link className="table-link" href={`/orders/${order.id}`}><strong>{order.orderNumber}</strong></Link></td><td><span className="truncate" title={order.products?.join(", ")}>{order.products?.join(", ") || "-"}</span></td><td>{order.sellers?.join(", ") || "Unassigned"}</td><td>{order.itemCount}</td><td><strong><Money value={order.totalAmount} /></strong></td><td><Status value={order.status} /></td><td>{dateTime(order.orderDate)}</td></tr>)}</tbody></table></div> : <p className="muted">No orders for this customer.</p>}</section>
        <section className="content-section detail-section"><div className="section-heading"><div><p className="eyebrow">CUSTOMER ENGAGEMENT</p><h2>Rewards history</h2></div></div>{data.rewards?.length ? <div className="table-wrap"><table><thead><tr><th>Reward</th><th>Order</th><th>Status</th><th>Created</th><th>Claimed</th><th>Used</th></tr></thead><tbody>{data.rewards.map(reward => <tr key={reward.id}><td><Link className="table-link" href={`/rewards/${reward.id}`}><strong>{reward.rewardTitle}</strong></Link><small className="table-subtext">{reward.rewardDetails || reward.rewardType}</small></td><td>{reward.orderNumber}</td><td><Status value={reward.status} /></td><td>{dateTime(reward.createdAt)}</td><td>{reward.claimedAt ? dateTime(reward.claimedAt) : "-"}</td><td>{reward.redeemedAt ? dateTime(reward.redeemedAt) : "-"}</td></tr>)}</tbody></table></div> : <p className="muted">No rewards for this customer.</p>}</section>
      </>}
    </AsyncState>
  </AdminShell>;
}
