"use client";

import { useEffect, useState } from "react";
import {
  AccountLayout,
  ApiMessage,
  PageHeading,
  SignInRequired,
  getCurrentUserId,
} from "@/components/store/StoreUI";
import { apiFetch } from "@/lib/api";
import ScratchRewardCard from "@/components/store/ScratchRewardCard";

export default function Page() {
  const [userId, setUserId] = useState(null);

  useEffect(() => {
    setUserId(getCurrentUserId());
  }, []);

  if (userId === null) {
    return <AccountLayout><div className="rewards-page"><PageHeading title="MY REWARDS" subtitle="Reveal and manage the rewards saved to your account." /><ApiMessage loading /></div></AccountLayout>;
  }

  if (!userId) {
    return <AccountLayout><div className="rewards-page"><PageHeading title="MY REWARDS" subtitle="Reveal and manage the rewards saved to your account." /><SignInRequired message="Sign in to view your FLEX rewards." /></div></AccountLayout>;
  }

  return <RewardsContent />;
}

function RewardsContent() {
  const [rewards, setRewards] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch("/rewards").then(setRewards).catch((requestError) => setError(requestError.message));
  }, []);

  return (
    <AccountLayout>
      <div className="rewards-page">
        <PageHeading title="MY REWARDS" subtitle="Reveal and manage the rewards saved to your account." />
        <ApiMessage loading={!rewards && !error} error={error} empty={Boolean(rewards && !rewards.length)}>
          <div className="rewards-page__list">
            {rewards?.map((reward) => (
              <ScratchRewardCard key={reward.id} rewardId={reward.id} initialReward={reward} />
            ))}
          </div>
        </ApiMessage>
      </div>
    </AccountLayout>
  );
}
