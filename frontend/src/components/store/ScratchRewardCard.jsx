"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";
import { Icon } from "./Icons";

const CANVAS_WIDTH = 640;
const CANVAS_HEIGHT = 360;
const REVEAL_THRESHOLD = 0.45;
const SCRATCH_BRUSH_RADIUS = 22;

function formatDate(value) {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "-"
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function hasCustomerExpiry(reward) {
  return reward.status !== "Available" && reward.rewardType !== "NoWin" && Boolean(reward.expiresAt);
}

function rewardIcon(type) {
  if (type === "FlexPoints") return "star";
  if (type === "GiftPackaging") return "gift";
  if (type === "EarlyAccess") return "star";
  if (type === "NoWin") return "shield";
  return "tag";
}

function drawScratchLine(context, from, to) {
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const steps = Math.max(1, Math.ceil(distance / (SCRATCH_BRUSH_RADIUS * 0.45)));

  context.globalCompositeOperation = "destination-out";
  context.fillStyle = "rgba(0, 0, 0, 1)";
  for (let step = 0; step <= steps; step += 1) {
    const progress = step / steps;
    const x = from.x + (to.x - from.x) * progress;
    const y = from.y + (to.y - from.y) * progress;
    context.beginPath();
    context.arc(x, y, SCRATCH_BRUSH_RADIUS, 0, Math.PI * 2);
    context.fill();
  }
}

export default function ScratchRewardCard({ rewardId, initialReward = null }) {
  const [reward, setReward] = useState(initialReward);
  const [loading, setLoading] = useState(!initialReward);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [revealStarted, setRevealStarted] = useState(false);
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef(null);
  const revealedRef = useRef(false);

  useEffect(() => {
    let active = true;
    apiFetch(`/rewards/${rewardId}`)
      .then((data) => {
        if (active) setReward(data);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [rewardId]);

  useEffect(() => {
    if (!reward || reward.status !== "Available" || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return;

    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = CANVAS_WIDTH * pixelRatio;
    canvas.height = CANVAS_HEIGHT * pixelRatio;
    context.scale(pixelRatio, pixelRatio);
    context.globalCompositeOperation = "source-over";

    const cover = context.createLinearGradient(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    cover.addColorStop(0, "#171e1d");
    cover.addColorStop(0.5, "#53625f");
    cover.addColorStop(1, "#101414");
    context.fillStyle = cover;
    context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    context.strokeStyle = "rgba(232, 239, 235, 0.13)";
    context.lineWidth = 1;
    for (let x = -CANVAS_HEIGHT; x < CANVAS_WIDTH; x += 34) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x + CANVAS_HEIGHT, CANVAS_HEIGHT);
      context.stroke();
    }

    context.fillStyle = "#f4f5ef";
    context.textAlign = "center";
    context.font = "700 34px Georgia, serif";
    context.fillText("FLEX", CANVAS_WIDTH / 2, 150);
    context.font = "600 18px Arial, sans-serif";
    context.letterSpacing = "4px";
    context.fillText("SCRATCH TO REVEAL", CANVAS_WIDTH / 2, 200);
    context.font = "400 14px Arial, sans-serif";
    context.letterSpacing = "0px";
    context.fillStyle = "rgba(244, 245, 239, 0.72)";
    context.fillText("A reward is waiting for you", CANVAS_WIDTH / 2, 242);
  }, [reward]);

  const reveal = async () => {
    if (revealedRef.current || busy) return;
    revealedRef.current = true;
    setBusy(true);
    setError("");
    setRevealStarted(true);

    try {
      const data = await apiFetch(`/rewards/${rewardId}/reveal`, { method: "POST" });
      setReward(data);
    } catch (requestError) {
      revealedRef.current = false;
      setRevealStarted(false);
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const checkRevealProgress = () => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d", { willReadFrequently: true });
    if (!canvas || !context || revealedRef.current) return;

    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let transparentPixels = 0;
    for (let index = 3; index < pixels.length; index += 4) {
      if (pixels[index] < 50) transparentPixels += 1;
    }

    if (transparentPixels / (canvas.width * canvas.height) >= REVEAL_THRESHOLD) {
      void reveal();
    }
  };

  const scratch = (event) => {
    if (!drawingRef.current || revealedRef.current) return;
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const bounds = canvas.getBoundingClientRect();
    const point = {
      x: ((event.clientX - bounds.left) / bounds.width) * CANVAS_WIDTH,
      y: ((event.clientY - bounds.top) / bounds.height) * CANVAS_HEIGHT,
    };
    const previousPoint = lastPointRef.current || point;
    drawScratchLine(context, previousPoint, point);
    lastPointRef.current = point;
  };

  const claim = async () => {
    setBusy(true);
    setError("");

    try {
      const data = await apiFetch(`/rewards/${rewardId}/claim`, { method: "POST" });
      setReward(data);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const copyCode = async () => {
    if (!reward?.couponCode) return;
    try {
      await navigator.clipboard.writeText(reward.couponCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Copy failed. Please select the code manually.");
    }
  };

  if (loading) {
    return (
      <section className="scratch-reward-card scratch-reward-card--loading" aria-busy="true">
        <span className="spinner" />
        <p>Preparing your FLEX reward</p>
      </section>
    );
  }

  if (!reward) {
    return (
      <section className="scratch-reward-card scratch-reward-card--error">
        <Icon name="alert" size={22} />
        <p>{error || "Reward unavailable."}</p>
      </section>
    );
  }

  const revealed = reward.status === "Revealed" || reward.status === "Claimed" || reward.status === "Redeemed";
  const expired = reward.status === "Expired";

  return (
    <section className={`scratch-reward-card ${revealed ? "is-revealed" : ""} ${expired ? "is-expired" : ""}`}>
      <div className="scratch-reward-card__header">
        <div>
          <p className="eyebrow">FLEX REWARD</p>
          <h2>{revealed ? reward.title : "A little something from FLEX"}</h2>
        </div>
        <span className="scratch-reward-card__mark"><Icon name="gift" size={22} /></span>
      </div>

      <div className={`scratch-reward-card__stage ${reward.status === "Available" ? "is-scratchable" : ""} ${revealStarted ? "is-clearing" : ""}`}>
        <div className="scratch-reward-card__result">
          <span className="scratch-reward-card__result-icon">
            <Icon name={rewardIcon(reward.rewardType)} size={28} />
          </span>
          <p className="eyebrow">{revealed ? "FLEX REWARD" : reward.rewardType === "NoWin" ? "REWARD" : "YOU WON"}</p>
          <h3>{revealed ? reward.title : "Your reward is ready"}</h3>
          <p>{revealed ? reward.rewardType === "NoWin" ? "No reward this time. Come back for the next FLEX surprise." : reward.message : revealStarted ? "Revealing your reward..." : "Scratch the card to reveal your reward."}</p>
          {revealed && <small>{reward.details}</small>}
          {reward.couponCode && (reward.status === "Claimed" || reward.status === "Redeemed") && (
            <div className="scratch-reward-card__code">
              <span>Coupon code</span>
              <strong>{reward.couponCode}</strong>
              <button type="button" onClick={copyCode} aria-label="Copy coupon code">
                <Icon name="copy" size={16} /> {copied ? "Copied" : "Copy"}
              </button>
            </div>
          )}
          {reward.status === "Claimed" && (
            <Link className="scratch-reward-card__use" href="/shop">
              Use this reward on your next order
            </Link>
          )}
          {reward.canClaim && (
            <button className="primary-button" type="button" onClick={claim} disabled={busy}>
              {busy ? "Claiming..." : "Claim reward"}
            </button>
          )}
          {reward.status === "Claimed" && <span className="scratch-reward-card__claimed"><Icon name="checkCircle" size={16} /> Reward claimed</span>}
          {reward.status === "Redeemed" && <span className="scratch-reward-card__claimed is-redeemed"><Icon name="checkCircle" size={16} /> Reward used</span>}
        </div>

        {reward.status === "Available" && (
          <canvas
            aria-label="Scratch this card to reveal your FLEX reward"
            className={`scratch-reward-card__canvas ${revealStarted ? "is-clearing" : ""}`}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              drawingRef.current = true;
              lastPointRef.current = null;
              scratch(event);
            }}
            onPointerMove={scratch}
            onPointerUp={(event) => {
              drawingRef.current = false;
              lastPointRef.current = null;
              event.currentTarget.releasePointerCapture?.(event.pointerId);
              checkRevealProgress();
            }}
            onPointerCancel={() => {
              drawingRef.current = false;
              lastPointRef.current = null;
            }}
            ref={canvasRef}
          />
        )}
      </div>

      <div className="scratch-reward-card__footer">
        <span>Order #{reward.orderNumber}</span>
        {hasCustomerExpiry(reward) && <span>{expired ? "Reward expired" : `Valid until ${formatDate(reward.expiresAt)}`}</span>}
      </div>
      {error && <p className="scratch-reward-card__error" role="alert">{error}</p>}
    </section>
  );
}
