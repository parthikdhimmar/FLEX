"use client";

import { useState } from "react";
import Link from "next/link";
import { PageFrame, Icon } from "@/components/store/StoreUI";
import { signup } from "@/features/auth/api";
import { persistSession } from "@/lib/auth";
import { mergeGuestRecentlyViewed } from "@/lib/recentlyViewed";

/* =========================================================
   CREATE ACCOUNT — REFERENCE LAYOUT, NO PAGE SCROLL
========================================================= */
export default function Page() {
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [agree, setAgree] = useState(false);
  const [status, setStatus] = useState(null);

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();

    if (form.password !== form.confirmPassword) {
      setStatus({ ok: false, msg: "Passwords do not match." });
      return;
    }

    if (!agree) {
      setStatus({ ok: false, msg: "Please agree to the Terms of Use." });
      return;
    }

    try {
      const result = await signup(form);
      persistSession(result);

      try {
        await mergeGuestRecentlyViewed();
      } catch {
        // optional merge
      }

      setStatus({ ok: true, msg: "Account created successfully." });
      window.setTimeout(() => {
        window.location.href = "/";
      }, 650);
    } catch (requestError) {
      setStatus({ ok: false, msg: requestError.message });
    }
  };

  return (
    <PageFrame footer={false}>
      <div className="signup-page">
        <div className="signup-wrap">
          {/* LEFT — image + community note */}
          <div className="signup-photo">
            <img
              src="/assets/images/create_account_img5.png"
              alt="FLEX community"
            />
            <div className="signup-note">
              <Icon name="shield" size={16} />
              <div>
                <strong>JOIN THE FLEX COMMUNITY</strong>
                <span>
                  Be the first to access new drops, exclusive offers, and
                  performance insights.
                </span>
              </div>
            </div>
          </div>

          {/* RIGHT — form card */}
          <form
            className={`signup-form-card ${status ? "has-auth-status" : ""}`}
            onSubmit={submit}
          >
            <h1>CREATE ACCOUNT</h1>
            <p className="signup-lead">Join FLEX and elevate every move.</p>

            <div className="signup-row-2">
              <div>
                <label className="signup-label">FIRST NAME</label>
                <div className="signup-input">
                  <Icon name="user" size={15} />
                  <input
                    required
                    type="text"
                    placeholder="Enter your first name"
                    value={form.firstName}
                    onChange={(e) => updateField("firstName", e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label className="signup-label">LAST NAME</label>
                <div className="signup-input">
                  <Icon name="user" size={15} />
                  <input
                    required
                    type="text"
                    placeholder="Enter your last name"
                    value={form.lastName}
                    onChange={(e) => updateField("lastName", e.target.value)}
                  />
                </div>
              </div>
            </div>

            <label className="signup-label">EMAIL ADDRESS</label>
            <div className="signup-input">
              <Icon name="mail" size={15} />
              <input
                required
                type="email"
                placeholder="Enter your email address"
                value={form.email}
                onChange={(e) => updateField("email", e.target.value)}
              />
            </div>

            <label className="signup-label">PHONE NUMBER</label>
            <div className="signup-input">
              <Icon name="phone" size={15} />
              <input
                type="tel"
                placeholder="Enter your phone number"
                value={form.phone}
                onChange={(e) => updateField("phone", e.target.value)}
              />
            </div>

            <label className="signup-label">PASSWORD</label>
            <div className="signup-input">
              <Icon name="lock" size={15} />
              <input
                required
                type={showPass ? "text" : "password"}
                placeholder="Create a password"
                value={form.password}
                onChange={(e) => updateField("password", e.target.value)}
              />
              <button
                type="button"
                className="signup-eye"
                onClick={() => setShowPass((v) => !v)}
                aria-label="Toggle password"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  {showPass ? (
                    <>
                      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                      <circle cx="12" cy="12" r="3" />
                    </>
                  ) : (
                    <>
                      <path d="M3 3l18 18" />
                      <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                      <path d="M9.9 5.1A10.8 10.8 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-4.2 4.8" />
                      <path d="M6.1 6.1C4 7.6 2.5 9.6 2 12c0 0 3.5 7 10 7a10.8 10.8 0 0 0 4.2-.8" />
                    </>
                  )}
                </svg>
              </button>
            </div>

            <label className="signup-label">CONFIRM PASSWORD</label>
            <div className="signup-input">
              <Icon name="lock" size={15} />
              <input
                required
                type={showConfirm ? "text" : "password"}
                placeholder="Confirm your password"
                value={form.confirmPassword}
                onChange={(e) => updateField("confirmPassword", e.target.value)}
              />
              <button
                type="button"
                className="signup-eye"
                onClick={() => setShowConfirm((v) => !v)}
                aria-label="Toggle confirm password"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  {showConfirm ? (
                    <>
                      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                      <circle cx="12" cy="12" r="3" />
                    </>
                  ) : (
                    <>
                      <path d="M3 3l18 18" />
                      <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                      <path d="M9.9 5.1A10.8 10.8 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-4.2 4.8" />
                      <path d="M6.1 6.1C4 7.6 2.5 9.6 2 12c0 0 3.5 7 10 7a10.8 10.8 0 0 0 4.2-.8" />
                    </>
                  )}
                </svg>
              </button>
            </div>

            <label className="signup-agree">
              <input
                type="checkbox"
                checked={agree}
                onChange={(e) => setAgree(e.target.checked)}
              />
              <span>
                I agree to the <u>Terms of Use</u> and <u>Privacy Policy</u>.
              </span>
            </label>

            {status && (
              <div className={`auth-status ${status.ok ? "ok" : "bad"}`}>
                {status.msg}
              </div>
            )}

            <button type="submit" className="signup-btn">
              CREATE ACCOUNT
            </button>

            <div className="signup-or">
              <i />
              <span>OR</span>
              <i />
            </div>

            <div className="signup-social-row">
              <button
                type="button"
                className="signup-social-icon"
                disabled
                aria-label="Continue with Google"
              >
                <img
                  className="signup-social-image"
                  src="/assets/images/google-auth.png"
                  alt=""
                />
              </button>
              <button
                type="button"
                className="signup-social-icon"
                disabled
                aria-label="Continue with Apple"
              >
                <img
                  className="signup-social-image"
                  src="/assets/images/apple-auth.png"
                  alt=""
                />
              </button>
            </div>

            <p className="signup-login">
              Already have an account? <Link href="/login">Sign In</Link>
            </p>
          </form>
        </div>

        <div className="signup-strip">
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
