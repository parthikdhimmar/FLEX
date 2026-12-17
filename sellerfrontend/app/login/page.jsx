
"use client";

import Link from "next/link";
import { useState } from "react";
import { apiFetch, saveSession } from "../../lib/api";
import PasswordVisibilityToggle from "../../components/PasswordVisibilityToggle";

export default function SellerLoginPage() {
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function submit(event) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const seller = await apiFetch("/sellers/login", { method: "POST", body: JSON.stringify(form) });
      saveSession(seller); window.location.href = "/dashboard";
    } catch (err) { setError(err.message); setBusy(false); }
  }

  return <main className="auth-shell seller-auth-shell seller-login-page"><section className="auth-panel">
    <Link className="brand-mark auth-brand" href="/login">FLEX <span>SELLER STUDIO</span></Link>
    <div className="auth-content">
    <p className="eyebrow">SELLER ACCESS</p><h1>Sign in to your store</h1>
    <p className="muted">Sign in to manage your store and keep every order moving.</p>
    <form className="form-stack" onSubmit={submit} suppressHydrationWarning>
      <label>Email address<input type="email" required value={form.email} suppressHydrationWarning onChange={e => setForm({ ...form, email: e.target.value })} placeholder="you@store.com" /></label>
      <label>Password<div className="password-field"><input type={showPassword ? "text" : "password"} required value={form.password} suppressHydrationWarning onChange={e => setForm({ ...form, password: e.target.value })} placeholder="Enter your password" /><PasswordVisibilityToggle visible={showPassword} onToggle={() => setShowPassword(value => !value)} /></div></label>
      {error && <p className="form-error">{error}</p>}
      <button className="button primary wide" disabled={busy} suppressHydrationWarning><span>{busy ? "Signing in..." : "Sign in"}</span><span className="button-arrow" aria-hidden="true">&rarr;</span></button>
    </form>
    <p className="auth-switch">New to FLEX? <Link href="/register">Create a seller account</Link></p>
    </div>
  </section><section className="auth-aside" aria-hidden="true" /></main>;
}
