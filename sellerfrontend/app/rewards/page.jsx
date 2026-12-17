"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import SellerShell from "../../components/SellerShell";
import { SellerExportButton, fetchSellerDetails } from "../../components/SellerUI";
import { PageHeader } from "../dashboard/page";
import { apiFetch, dateTime, getSession } from "../../lib/api";

export default function RewardsPage() {
  const [rewards, setRewards] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const seller = getSession();
    if (!seller?.id) return;
    apiFetch("/sellers/" + seller.id + "/rewards")
      .then(setRewards)
      .catch((requestError) => setError(requestError.message));
  }, []);

  const counts = useMemo(() => ({
    total: rewards?.length || 0,
    claimed: rewards?.filter((item) => item.status === "Claimed" || item.status === "Redeemed").length || 0,
    waiting: rewards?.filter((item) => item.status === "Available").length || 0,
  }), [rewards]);

  return (
    <SellerShell active="rewards">
      <PageHeader
        eyebrow="CUSTOMER ENGAGEMENT"
        title="Rewards"
        detail="See reward activity connected to orders containing your products."
        action={<div className="seller-page-actions"><SellerExportButton filename="flex-rewards" reportData={{ records: rewards || [] }} loadFullReport={async () => { const seller = getSession(); return fetchSellerDetails(`/sellers/${seller.id}/rewards`, rewards, reward => reward.id); }} /></div>}
      />
      {error && <p className="form-error page-error">{error}</p>}
      <div className="metric-grid">
        <div className="metric">
          <span>Total rewards</span>
          <strong>{counts.total}</strong>
          <small>Orders containing your products</small>
        </div>
        <div className="metric">
          <span>Awaiting reveal</span>
          <strong>{counts.waiting}</strong>
          <small>Customers have not scratched yet</small>
        </div>
        <div className="metric">
          <span>Claimed or used</span>
          <strong>{counts.claimed}</strong>
          <small>Customers claimed a reward</small>
        </div>
      </div>
      <section className="content-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">REWARD ACTIVITY</p>
            <h2>Scratch-card status</h2>
          </div>
        </div>
        {rewards?.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Order</th><th>Reward</th><th>Status</th><th>Created</th><th>Revealed</th><th>Claimed</th><th>Used</th></tr>
              </thead>
              <tbody>
                {rewards.map((reward) => (
                  <tr key={reward.id}>
                    <td><Link className="record-link" href={`/rewards/${reward.id}`}><strong>{reward.orderNumber}</strong></Link></td>
                    <td>{reward.rewardTitle}</td>
                    <td><span className={"status " + reward.status.toLowerCase()}>{reward.status}</span></td>
                    <td>{dateTime(reward.createdAt)}</td>
                    <td>{reward.revealedAt ? dateTime(reward.revealedAt) : "-"}</td>
                    <td>{reward.claimedAt ? dateTime(reward.claimedAt) : "-"}</td>
                    <td>{reward.redeemedAt ? dateTime(reward.redeemedAt) : "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : rewards ? (
          <div className="empty-state compact">
            <h3>No rewards yet</h3>
            <p className="muted">Reward activity will appear when customers order your products.</p>
          </div>
        ) : (
          <div className="loading-state">Loading rewards...</div>
        )}
      </section>
    </SellerShell>
  );
}
