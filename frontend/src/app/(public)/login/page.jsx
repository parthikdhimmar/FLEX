"use client";

import { useState } from "react";
import Link from "next/link";
import { PageFrame, Icon } from "@/components/store/StoreUI";
import { login } from "@/features/auth/api";
import { persistSession } from "@/lib/auth";
import { mergeGuestRecentlyViewed } from "@/lib/recentlyViewed";

/* =========================================================
   FLEX SIGN IN PAGE — ONE SCREEN, NO SCROLL, REFERENCE LAYOUT
========================================================= */
export default function Page() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [status, setStatus] = useState(null);

  const submit = async (event) => {
    event.preventDefault();

    try {
      const result = await login({ email, password });
      persistSession(result);

      try {
        await mergeGuestRecentlyViewed();
      } catch {
        // optional merge
      }

      setStatus({ ok: true, msg: "Signed in successfully." });
      const next = new URLSearchParams(window.location.search).get("next");
      const destination =
        next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
      window.setTimeout(() => {
        window.location.href = destination;
      }, 650);
    } catch (requestError) {
      setStatus({ ok: false, msg: requestError.message });
    }
  };

  return (
    /* =========================================================
   SIGN IN LAYOUT — SEPARATE LEFT CARD + RIGHT IMAGE
========================================================= */
    <PageFrame footer={false}>
      <div className="signin-page">
        <div className="signin-wrap">
          {/* LEFT — own 4-corner card */}
          <form
            className={`signin-form-card ${status ? "has-auth-status" : ""}`}
            onSubmit={submit}
          >
            <h1>SIGN IN</h1>
            <p className="signin-lead">
              Welcome back! Please sign in to continue.
            </p>

            <label className="signin-label">EMAIL ADDRESS</label>
            <div className="signin-input">
              <Icon name="mail" size={15} />
              <input
                required
                type="email"
                placeholder="Enter your email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <label className="signin-label">PASSWORD</label>
            <div className="signin-input">
              <Icon name="lock" size={15} />
              <input
                required
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="signin-eye"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                ) : (
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M3 3l18 18" />
                    <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                    <path d="M9.9 5.1A10.8 10.8 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-4.2 4.8" />
                    <path d="M6.1 6.1C4 7.6 2.5 9.6 2 12c0 0 3.5 7 10 7a10.8 10.8 0 0 0 4.2-.8" />
                  </svg>
                )}
              </button>
            </div>

            <div className="signin-row">
              <label className="signin-check">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                />
                Remember me
              </label>
            </div>

            {status && (
              <div className={`auth-status ${status.ok ? "ok" : "bad"}`}>
                {status.msg}
              </div>
            )}

            <button type="submit" className="signin-btn">
              SIGN IN
            </button>

            <div className="signin-or">
              <i />
              <span>OR CONTINUE WITH</span>
              <i />
            </div>

            <div className="signin-social-row">
              <button
                type="button"
                className="signin-social-icon"
                disabled
                aria-label="Continue with Google"
              >
                <img
                  className="signin-social-image"
                  src="/assets/images/google-auth.png"
                  alt=""
                />
              </button>
              <button
                type="button"
                className="signin-social-icon"
                disabled
                aria-label="Continue with Apple"
              >
                <img
                  className="signin-social-image"
                  src="/assets/images/apple-auth.png"
                  alt=""
                />
              </button>
            </div>

            <p className="signin-create">
              New to FLEX? <Link href="/create-account">Create Account</Link>
            </p>
          </form>

          {/* RIGHT — separate image panel (not inside form card) */}
          <div className="signin-photo-card">
            <img src="/assets/images/dash1.png" alt="FLEX jacket" />
          </div>
        </div>

        {/* Bottom features under both */}
        <div className="signin-strip">
          <div>
            <Icon name="star" size={16} />
            <div>
              <strong>PERFORMANCE FIRST</strong>
              <span>Engineered for movement</span>
            </div>
          </div>
          <div>
            <Icon name="shield" size={16} />
            <div>
              <strong>PREMIUM MATERIALS</strong>
              <span>Built to last, made to move</span>
            </div>
          </div>
          <div>
            <Icon name="truck" size={16} />
            <div>
              <strong>STANDARD DELIVERY</strong>
              <span>Flat delivery fee of {"\u20B9"}199</span>
            </div>
          </div>
          <div>

            <Icon name="rotate" size={16} />
            <div>
              <strong>EASY RETURNS</strong>
              <span>30-day return policy</span>
            </div>
          </div>
        </div>
      </div>
    </PageFrame>
  );
}
