"use client";

import Link from "next/link";
import { useState } from "react";
import { apiFetch, saveSession } from "../../lib/api";
import PasswordVisibilityToggle from "../components/PasswordVisibilityToggle";

export default function LoginPage() {
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await apiFetch("/admin/login", {
        method: "POST",
        body: JSON.stringify(form),
      });
      saveSession(result);
      window.location.href = "/dashboard";
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return (
    <main className="auth-shell auth-shell-login">
      <section className="auth-panel">
        <Link href="/login" className="brand auth-brand">
          FLEX <span>ADMIN CONSOLE</span>
        </Link>
        <p className="eyebrow auth-kicker">RESTRICTED ACCESS</p>
        <h1 className="auth-login-title">Welcome back.</h1>
        <p className="muted">
          Sign in to manage the marketplace, its people, and every payment in
          motion.
        </p>
          <form className="form-stack" onSubmit={submit} suppressHydrationWarning>
            <label>
              Admin email
              <input
                type="email"
                required
                placeholder="Enter email"
                value={form.email}
                suppressHydrationWarning
                onChange={(event) =>
                  setForm({ ...form, email: event.target.value })
                }
              />
            </label>
            <label>
              Password
              <div className="auth-password-field">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  placeholder="Enter password"
                  value={form.password}
                  suppressHydrationWarning
                  onChange={(event) =>
                    setForm({ ...form, password: event.target.value })
                  }
                />
                <PasswordVisibilityToggle
                  visible={showPassword}
                  onToggle={() => setShowPassword((current) => !current)}
                  label="password"
                />
              </div>
            </label>
            {error && <p className="message error">{error}</p>}
              <button className="button primary wide" disabled={busy} suppressHydrationWarning>
                {busy ? "Signing in..." : "Sign in securely"}
              </button>
          </form>
          <p className="auth-note">
            Your Admin session ends when this tab is closed.
          </p>
      </section>
      <section className="auth-aside">
        <div className="auth-aside-top">
          <span>FLEX</span>
          <span>ADMIN OPERATIONS</span>
        </div>
        <div className="auth-aside-content">
          <p className="eyebrow">ONE CONTROL ROOM</p>
          <h2>See the whole marketplace clearly.</h2>
          <p>
            One secure workspace for customers, orders, sellers, and FLEX
            earnings.
          </p>
        </div>
      </section>
    </main>
  );
}
