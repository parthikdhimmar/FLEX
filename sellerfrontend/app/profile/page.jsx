"use client";

import { useEffect, useState } from "react";
import SellerShell from "../../components/SellerShell";
import { SellerExportButton } from "../../components/SellerUI";
import { PageHeader } from "../dashboard/page";
import { apiFetch, getSession, saveSession, uploadImage } from "../../lib/api";

const fields = [
  ["sellerName", "Seller name"],
  ["storeName", "Store name"],
  ["storeCategory", "Store category"],
  ["phone", "Phone number"],
  ["storeAddress1", "Address line 1"],
  ["storeAddress2", "Address line 2"],
  ["storeCity", "City"],
  ["storeState", "State"],
  ["storePincode", "Pincode"],
];

export default function ProfilePage() {
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [removeLogoOpen, setRemoveLogoOpen] = useState(false);

  useEffect(() => {
    const seller = getSession();
    if (seller?.id) {
      apiFetch(`/sellers/${seller.id}/profile`)
        .then(setForm)
        .catch((err) => setError(err.message));
    }
  }, []);

  function set(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
    setSaved(false);
  }

  async function uploadLogo(file) {
    if (!file) return;
    setUploading(true);
    setError("");
    setSaved(false);
    try {
      const uploaded = await uploadImage(file);
      if (!uploaded?.url) throw new Error("The image upload did not return a usable image URL.");
      set("storeLogoUrl", uploaded.url);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  function removeLogo() {
    set("storeLogoUrl", "");
    setRemoveLogoOpen(false);
  }

  async function submit(event) {
    event.preventDefault();
    const seller = getSession();
    setBusy(true);
    setError("");
    try {
      const updated = await apiFetch(`/sellers/${seller.id}/profile`, {
        method: "PUT",
        body: JSON.stringify(form),
      });
      saveSession({ ...seller, ...updated });
      setForm((current) => ({ ...current, ...updated }));
      setSaved(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SellerShell active="profile">
      <PageHeader
        eyebrow="STORE SETTINGS"
        title="Store profile"
        detail="Keep the information customers and your account team rely on up to date."
        action={<div className="seller-page-actions"><SellerExportButton filename="flex-store-profile" reportData={form} /></div>}
      />
      {error && <p className="form-error page-error">{error}</p>}
      {form ? (
        <form className="profile-form" onSubmit={submit}>
          <section className="form-section">
            <div className="section-heading">
              <div>
                <p className="eyebrow">PUBLIC STORE</p>
                <h2>Store identity</h2>
                <p className="muted">These details can be shown beside your products.</p>
              </div>
            </div>
            <div className="form-grid">
              <div className="profile-image-field span-2">
                <div>
                  <strong>Store profile image</strong>
                  <span className="optional">Shown in the sidebar and workspace header</span>
                </div>
                <div className="profile-image-controls">
                  <div className="profile-image-preview">
                    {form.storeLogoUrl ? (
                      <img src={form.storeLogoUrl} alt="Store profile preview" />
                    ) : (
                      <span>{form.sellerName?.[0] || "S"}</span>
                    )}
                  </div>
                  <div className="profile-image-actions">
                    <label className="button secondary upload-button">
                      {uploading ? "Uploading..." : form.storeLogoUrl ? "Replace image" : "Upload image"}
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={(event) => {
                          uploadLogo(event.target.files?.[0]);
                          event.target.value = "";
                        }}
                        disabled={uploading || busy}
                      />
                    </label>
                    {form.storeLogoUrl && (
                      <button className="image-remove" type="button" onClick={() => setRemoveLogoOpen(true)}>
                        Remove image
                      </button>
                    )}
                    <span className="optional">JPG, PNG or WEBP up to 5 MB</span>
                  </div>
                </div>
              </div>
              {fields.map(([key, label]) => (
                <label
                  key={key}
                  className={key === "storeAddress1" || key === "storeAddress2" ? "span-2" : ""}
                >
                  {label}
                  <input value={form[key] || ""} onChange={(event) => set(key, event.target.value)} />
                </label>
              ))}
            </div>
          </section>

          <section className="form-section">
            <div className="section-heading">
              <div>
                <p className="eyebrow">ACCOUNT</p>
                <h2>Seller account</h2>
                <p className="muted">Your login email, seller ID, and verification status.</p>
              </div>
            </div>
            <div className="profile-summary">
              <span>
                Seller ID
                <strong className="profile-id" title={form.id}>
                  {form.id || "Not available"}
                </strong>
              </span>
              <span>
                Email address
                <strong>{form.email}</strong>
              </span>
              <span>
                Verification
                <strong>{form.isVerified ? "Verified seller" : "Verification pending"}</strong>
              </span>
              <span>
                Store rating
                <strong>{form.rating || 0} / 5</strong>
              </span>
            </div>
          </section>

          <div className="form-actions">
            <div>{saved && <p className="success-message">Profile saved successfully.</p>}</div>
            <button className="button primary" disabled={busy || uploading}>
              {busy ? "Saving..." : "Save profile"}
            </button>
          </div>
        </form>
      ) : (
        <div className="loading-state">Loading store profile...</div>
      )}

      {removeLogoOpen && (
        <div
          className="dialog-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setRemoveLogoOpen(false);
          }}
        >
          <div
            className="confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="remove-logo-title"
          >
            <p className="eyebrow">STORE PROFILE</p>
            <h2 id="remove-logo-title">Remove store image?</h2>
            <p className="muted">The image will be removed from your seller profile when you save the profile.</p>
            <div className="dialog-actions">
              <button className="button ghost" type="button" onClick={() => setRemoveLogoOpen(false)}>
                Keep image
              </button>
              <button className="button danger-button" type="button" onClick={removeLogo}>
                Remove image
              </button>
            </div>
          </div>
        </div>
      )}
    </SellerShell>
  );
}
