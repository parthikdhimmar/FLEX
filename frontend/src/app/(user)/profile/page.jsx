"use client";
import { useEffect, useState } from "react";
import {
  AccountLayout, PageHeading,
  SignInRequired, apiFetch, getCurrentUserId, useApi, Icon
} from "@/components/store/StoreUI";
import { apiUpload } from "@/lib/api";
import FlexSelect from "@/components/store/FlexSelect";

export default function Page() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(true);
  }, []);

  if (!ready) {
    return (
      <AccountLayout active="profile">
        <div className="profile-heading">
          <PageHeading
            title="MY PROFILE"
            subtitle="Your personal details, preferences and FLEX account essentials."
          />
        </div>
        <div className="profile-page profile-api-shell" style={{ fontFamily: "'DM Sans', sans-serif" }}>
          <ProfileState
            title="Loading profile"
            message="Please wait while we load your account details."
            loading
          />
        </div>
      </AccountLayout>
    );
  }

  const userId = getCurrentUserId();

  if (!userId) {
    return (
      <AccountLayout active="profile">
        <div className="profile-heading">
          <PageHeading
            title="MY PROFILE"
            subtitle="Your personal details, preferences and FLEX account essentials."
          />
        </div>
        <SignInRequired message="Sign in to view and update your profile." />
      </AccountLayout>
    );
  }

  return <ProfileContent userId={userId} />;
}

function ProfileContent({ userId }) {
  const { data, loading, error, reload } = useApi(`/users/${userId}/profile`, [userId]);
  const ordersApi = useApi(`/users/${userId}/orders`, [userId]);
  const favoritesApi = useApi(`/users/${userId}/favorites`, [userId]);
  const addressesApi = useApi(`/users/${userId}/addresses`, [userId]);
  const [form, setForm] = useState({});
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  useEffect(() => {
    if (data) setForm(data);
  }, [data]);

  const save = async () => {
    setStatus("saving");
    try {
      await apiFetch(`/users/${userId}/profile`, {
        method: "PUT",
        body: JSON.stringify(form),
      });
      setStatus("ok");
      setEditing(false);
      reload();
    } catch (e) {
      setStatus("err:" + e.message);
    }
  };

  const uploadProfileImage = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploadingImage(true);
    setStatus("");
    try {
      const uploaded = await apiUpload(file);
      setForm((current) => ({ ...current, profileImageUrl: uploaded.url }));
      setEditing(true);
      setStatus("image-ready");
    } catch (e) {
      setStatus("err:" + e.message);
    } finally {
      setUploadingImage(false);
    }
  };

  const initials = (form.fullName || "")
    .split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase() || "ME";

  const accountStats = [
    {
      label: "Orders Placed",
      value: ordersApi.loading ? "..." : (Array.isArray(ordersApi.data) ? ordersApi.data.length : 0),
    },
    {
      label: "Wishlist Items",
      value: favoritesApi.loading ? "..." : (Array.isArray(favoritesApi.data) ? favoritesApi.data.length : 0),
    },
    {
      label: "Addresses",
      value: addressesApi.loading ? "..." : (Array.isArray(addressesApi.data) ? addressesApi.data.length : 0),
    },
    { label: "Account Status", value: "Active" },
  ];

  return (
    <AccountLayout active="profile">
      <div className="profile-heading">
        <PageHeading
          title="MY PROFILE"
          subtitle="Your personal details, preferences and FLEX account essentials."
        />
      </div>

      <div className="profile-page profile-api-shell" style={{ fontFamily: "'DM Sans', sans-serif" }}>
        {loading ? (
          <ProfileState
            title="Loading profile"
            message="Please wait while we load your account details."
            loading
          />
        ) : error ? (
          <ProfileState
            title="Profile unavailable"
            message={error}
          />
        ) : !data ? (
          <ProfileState
            title="No profile found"
            message="We could not find your account details."
          />
        ) : (
          <div className="profile-content">

          {/* ── PROFILE HERO CARD ── */}
          <div className="profile-hero-card" style={s.heroCard}>
            <div className="profile-hero-left" style={s.heroLeft}>
              {/* Avatar */}
              <div className="profile-avatar-wrap" style={s.avatarWrap}>
                {form.profileImageUrl
                  ? <img className="profile-avatar" src={form.profileImageUrl} alt="avatar" style={s.avatarImg} />
                  : <div className="profile-avatar profile-avatar-fallback" style={s.avatarFallback}>{initials}</div>
                }
                <div style={s.avatarBadge}>✓</div>
                {editing && (
                  <label className="profile-avatar-upload" title="Change profile image">
                    <Icon name="edit" size={14} />
                    <input
                      accept="image/jpeg,image/png,image/webp"
                      disabled={uploadingImage}
                      onChange={uploadProfileImage}
                      type="file"
                    />
                  </label>
                )}
              </div>

              <div>
                <h2 className="profile-hero-name" style={s.heroName}>{form.fullName || "Your Name"}</h2>
                <p className="profile-hero-meta" style={s.heroMeta}>{form.email}</p>
                <p className="profile-hero-meta" style={s.heroMeta2}>
                  Member since{" "}
                  <strong>{form.memberSince
                    ? new Date(form.memberSince).toLocaleDateString("en-US", { month: "long", year: "numeric" })
                    : "—"
                  }</strong>
                </p>
                <span className="profile-active-pill" style={s.activePill}>● Active Member</span>
              </div>
            </div>

            <button
              className="profile-edit-button"
              onClick={() => setEditing(!editing)}
              style={editing ? s.cancelBtn : s.editBtn}
            >
              <Icon name="edit" /> {editing ? "Cancel" : "Edit Profile"}
            </button>
          </div>

          {/* ── STATS ROW ── */}
          <div className="profile-stats-row" style={s.statsRow}>
            {accountStats.map(({ label, value }) => (
              <div className="profile-stat-box" key={label} style={s.statBox}>
                <span className="profile-stat-value" style={s.statVal}>{value}</span>
                <span className="profile-stat-label" style={s.statLabel}>{label}</span>
              </div>
            ))}
          </div>

          {/* ── PERSONAL INFORMATION ── */}
          <div className="profile-details-section" style={s.section}>
            <div style={s.sectionHead}>
              <div>
                <p className="profile-section-eyebrow" style={s.sectionEye}>Account Details</p>
                <h3 className="profile-section-title" style={s.sectionTitle}>Personal Information</h3>
              </div>
            </div>

            <div className="profile-form-grid" style={s.formGrid}>
              <Field label="Full Name">
                <input
                  style={s.input}
                  value={form.fullName || ""}
                  disabled={!editing}
                  onChange={e => setForm({ ...form, fullName: e.target.value })}
                />
              </Field>

              <Field label="Gender">
                <FlexSelect
                  style={s.input}
                  value={form.gender || ""}
                  disabled={!editing}
                  onChange={e => setForm({ ...form, gender: e.target.value })}
                >
                  <option>Male</option>
                  <option>Female</option>
                  <option>Prefer not to say</option>
                </FlexSelect>
              </Field>

              <Field label="Email Address">
                <input
                  style={s.input}
                  value={form.email || ""}
                  disabled={!editing}
                  onChange={e => setForm({ ...form, email: e.target.value })}
                />
              </Field>

              <Field label="Date of Birth">
                <input
                  style={s.input}
                  type="date"
                  value={(form.dateOfBirth || "").slice(0, 10)}
                  disabled={!editing}
                  onChange={e => setForm({ ...form, dateOfBirth: e.target.value })}
                />
              </Field>

              <Field label="Phone Number" full>
                <input
                  style={{ ...s.input, maxWidth: 380 }}
                  value={form.phone || ""}
                  disabled={!editing}
                  onChange={e => setForm({ ...form, phone: e.target.value })}
                />
              </Field>
            </div>

            {/* Status message */}
            {status === "ok" && (
              <div style={s.alertOk}>✓ Profile saved successfully.</div>
            )}
            {status === "image-ready" && (
              <div style={s.alertOk}>Profile image uploaded. Save changes to keep it.</div>
            )}
            {status.startsWith("err:") && (
              <div style={s.alertErr}>✗ {status.slice(4)}</div>
            )}

            {/* Save row */}
            {editing && (
              <div style={s.saveRow}>
                <button onClick={() => setEditing(false)} style={s.cancelBtn}>
                  Cancel
                </button>
                <button onClick={save} style={s.saveBtn}>
                  {status === "saving" ? "Saving…" : "Save Changes"}
                </button>
              </div>
            )}
          </div>

          </div>
        )}
      </div>

      <style>{`
        input:disabled, select:disabled { opacity: .65; cursor: default; background: #f8f8f8 !important; }
        input:focus, select:focus { border-color: #0a0a0a !important; outline: none; box-shadow: 0 0 0 3px rgba(10,10,10,.08); }
        button:hover { opacity: .85; }
      `}</style>
    </AccountLayout>
  );
}

function Field({ label, children, full }) {
  return (
    <div style={{ gridColumn: full ? "1 / -1" : undefined, display: "flex", flexDirection: "column", gap: 8 }}>
      <label style={s.label}>{label}</label>
      {children}
    </div>
  );
}

function ProfileState({ title, message, loading = false }) {
  return (
    <div className="profile-api-state api-message" role={loading ? "status" : "alert"}>
      {loading && <span className="spinner" aria-hidden="true" />}
      <h3>{title}</h3>
      <p>{message}</p>
    </div>
  );
}

const s = {
  /* Hero */
  heroCard: {
    display: "flex", alignItems: "center", gap: 28,
    background: "#fff",
    border: "1px solid #ebebeb",
    borderRadius: 24,
    padding: "28px 32px",
    marginBottom: 4,
    position: "relative",
    overflow: "hidden",
  },
  heroLeft: { display: "flex", alignItems: "center", gap: 24, flex: 1 },
  avatarWrap: { position: "relative", flexShrink: 0 },
  avatarImg: {
    width: 88, height: 88, borderRadius: "50%",
    objectFit: "cover", border: "3px solid #fff",
    boxShadow: "0 4px 20px rgba(0,0,0,.12)",
  },
  avatarFallback: {
    width: 88, height: 88, borderRadius: "50%",
    background: "linear-gradient(135deg,#0a0a0a,#444)",
    color: "#fff", display: "grid", placeItems: "center",
    fontSize: 28, fontWeight: 500, fontFamily: "'Cormorant Garamond', serif",
    fontStyle: "italic",
    boxShadow: "0 4px 20px rgba(0,0,0,.15)",
  },
  avatarBadge: {
    position: "absolute", bottom: 2, right: 2,
    width: 22, height: 22, borderRadius: "50%",
    background: "#22c55e", color: "#fff",
    fontSize: 11, display: "grid", placeItems: "center",
    border: "2px solid #fff",
  },
  heroName: {
    margin: "0 0 4px", fontSize: "clamp(20px,2vw,26px)",
    fontWeight: 500, letterSpacing: "-0.02em",
  },
  heroMeta: { margin: "0 0 2px", fontSize: 13, color: "#888" },
  heroMeta2: { margin: "0 0 12px", fontSize: 13, color: "#888" },
  activePill: {
    display: "inline-block",
    fontSize: 11, padding: "5px 12px",
    borderRadius: 999, background: "#e8fdf0",
    color: "#1a7a3c", letterSpacing: "0.03em",
  },
  editBtn: {
    display: "flex", alignItems: "center", gap: 8,
    marginLeft: "auto", padding: "12px 22px",
    border: "1px solid #111", borderRadius: 10,
    background: "#111", color: "#fff", cursor: "pointer",
    fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase",
    fontFamily: "inherit",
  },
  cancelBtn: {
    display: "flex", alignItems: "center", gap: 8,
    padding: "12px 22px", border: "1px solid #ddd",
    borderRadius: 12, background: "#fff", cursor: "pointer",
    fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase",
    fontFamily: "inherit", color: "#666",
  },

  /* Stats */
  statsRow: {
    display: "grid", gridTemplateColumns: "repeat(4,1fr)",
    gap: 4, marginBottom: 4,
  },
  statBox: {
    background: "#fff", border: "1px solid #ebebeb",
    borderRadius: 20, padding: "22px 24px",
    display: "flex", flexDirection: "column", gap: 6,
  },
  statVal: {
    fontSize: "clamp(22px,2.5vw,32px)", fontWeight: 300,
    fontFamily: "'Cormorant Garamond', serif", letterSpacing: "-0.02em",
  },
  statLabel: { fontSize: 11, color: "#999", textTransform: "uppercase", letterSpacing: "0.08em" },

  /* Section */
  section: {
    background: "#fff", border: "1px solid #ebebeb",
    borderRadius: 24, padding: "28px 32px", marginBottom: 4,
  },
  sectionHead: {
    display: "flex", justifyContent: "space-between",
    alignItems: "flex-start", marginBottom: 28,
    paddingBottom: 20, borderBottom: "1px solid #f0f0f0",
  },
  sectionEye: {
    margin: "0 0 4px", fontSize: 10,
    letterSpacing: "0.15em", textTransform: "uppercase", color: "#aaa",
  },
  sectionTitle: {
    margin: 0, fontSize: 17, fontWeight: 500,
    letterSpacing: "-0.02em",
  },
  formGrid: {
    display: "grid", gridTemplateColumns: "1fr 1fr", gap: "18px 28px",
  },
  label: {
    fontSize: 10, letterSpacing: "0.12em",
    textTransform: "uppercase", color: "#888", fontWeight: 500,
  },
  input: {
    width: "100%", border: "1px solid #e8e8e8",
    borderRadius: 12, padding: "13px 16px",
    fontSize: 14, background: "#fff",
    fontFamily: "inherit", color: "#0a0a0a",
    transition: "border-color .2s, box-shadow .2s",
    boxSizing: "border-box",
  },

  /* Alerts */
  alertOk: {
    marginTop: 18, padding: "12px 16px",
    background: "#e8fdf0", color: "#1a7a3c",
    borderRadius: 12, fontSize: 13,
  },
  alertErr: {
    marginTop: 18, padding: "12px 16px",
    background: "#fff0f0", color: "#b91c1c",
    borderRadius: 12, fontSize: 13,
  },
  saveRow: {
    display: "flex", gap: 12,
    justifyContent: "flex-end", marginTop: 28,
    paddingTop: 20, borderTop: "1px solid #f0f0f0",
  },
  saveBtn: {
    padding: "13px 32px", border: 0,
    borderRadius: 12, background: "#0a0a0a",
    color: "#fff", cursor: "pointer",
    fontSize: 12, letterSpacing: "0.1em",
    textTransform: "uppercase", fontFamily: "inherit",
  },

};
