"use client";

import { useMemo, useState } from "react";
import AdminShell from "../../components/AdminShell";
import { AsyncState, ExportButton, PageActions, PageHeader, SearchBox, Status, dateTime, fetchFullRecords, useAdminData } from "../../components/AdminUI";

function rewardExpiry(reward) {
  if (reward.status === "Available" || reward.rewardType === "NoWin") return "-";
  return dateTime(reward.expiresAt);
}

export default function RewardsPage() {
  const { data, error } = useAdminData("/admin/rewards");
  const [search, setSearch] = useState("");
  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (data || []).filter((reward) => !query || [
      reward.orderNumber,
      reward.customer,
      reward.customerEmail,
      reward.rewardTitle,
      reward.status,
    ].join(" ").toLowerCase().includes(query));
  }, [data, search]);

  return (
    <AdminShell active="rewards">
      <PageHeader
        eyebrow="CUSTOMER ENGAGEMENT"
        title="Rewards"
        detail="Monitor scratch-card rewards and their claim status across the marketplace."
        action={<PageActions><ExportButton filename="flex-rewards" reportData={data} loadFullReport={() => fetchFullRecords("/admin/rewards", data, reward => reward.id)} /></PageActions>}
      />
      <AsyncState data={data} error={error} empty="No rewards have been created yet.">
        {data && (
          <section className="content-section">
            <div className="toolbar">
              <div>
                <p className="eyebrow">{rows.length} OF {data.length} REWARDS</p>
                <h2>Scratch-card activity</h2>
              </div>
              <SearchBox value={search} onChange={setSearch} placeholder="Search order, customer, reward" />
            </div>
            {rows.length ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Reward</th><th>Customer</th><th>Order</th><th>Status</th><th>Created</th><th>Claimed</th><th>Used</th><th>Expires</th></tr>
                  </thead>
                  <tbody>
                    {rows.map((reward) => (
                      <tr key={reward.id}>
                        <td><a className="table-link" href={`/rewards/${reward.id}`}><strong>{reward.rewardTitle}</strong></a><small className="table-subtext">{reward.rewardDetails || "No reward details"}</small></td>
                        <td><strong>{reward.customer}</strong><small className="table-subtext">{reward.customerEmail}</small></td>
                        <td>{reward.orderNumber}</td>
                        <td><Status value={reward.status} /></td>
                        <td>{dateTime(reward.createdAt)}</td>
                        <td>{reward.claimedAt ? dateTime(reward.claimedAt) : "-"}</td>
                        <td>{reward.redeemedAt ? dateTime(reward.redeemedAt) : "-"}</td>
                        <td>{rewardExpiry(reward)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-state compact">
                <h3>No matching rewards</h3>
                <p className="muted">Try a different order, customer, or reward.</p>
              </div>
            )}
          </section>
        )}
      </AsyncState>
    </AdminShell>
  );
}
