"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch, saveSession, uploadImage } from "../../lib/api";
import PasswordVisibilityToggle from "../../components/PasswordVisibilityToggle";
import FlexSelect from "../../components/FlexSelect";
import { CityAutocomplete, StateAutocomplete } from "../../components/LocationAutocomplete";

const AGREEMENTS_VERSION = "2026-09";
const REGISTRATION_DRAFT_KEY = "flex-seller-registration-draft";

const steps = [
  { number: "01", label: "Account", image: "/assets/seller-onboarding-account.png", alt: "Seller packing a garment in a calm fashion studio" },
  { number: "02", label: "Store", image: "/assets/seller-onboarding-store.png", alt: "Bright fashion storefront with a clothing rack and folded garments" },
  { number: "03", label: "Payouts", image: "/assets/seller-onboarding-payout.png", alt: "Seller payout workspace with a phone and fabric swatches" },
  { number: "04", label: "Agreement", image: "/assets/seller-onboarding-store.png", alt: "A considered fashion studio prepared for a new seller" }
];

const initial = {
  email: "",
  phone: "",
  password: "",
  confirmPassword: "",
  sellerName: "",
  storeName: "",
  storeCategory: "Fashion",
  storeAddress1: "",
  storeAddress2: "",
  storeCity: "",
  storeState: "",
  storePincode: "",
  storeLogoUrl: "",
  accountHolderName: "",
  accountNumber: "",
  ifscCode: "",
  panCardNumber: "",
  aadhaarNumber: "",
  agreementsAccepted: false,
  agreementsVersion: AGREEMENTS_VERSION
};

const passwordRules = [
  ["length", "8 or more characters", value => value.length >= 8],
  ["uppercase", "One uppercase letter", value => /[A-Z]/.test(value)],
  ["lowercase", "One lowercase letter", value => /[a-z]/.test(value)],
  ["number", "One number", value => /\d/.test(value)]
];

function ArrowIcon() {
  return <svg className="onboarding-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h15" /><path d="m13 6 6 6-6 6" /></svg>;
}

function BackIcon() {
  return <svg className="onboarding-back-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m14 5-7 7 7 7" /><path d="M7 12h13" /></svg>;
}

function CheckIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>;
}

function CameraIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8.5h3l1.4-2h3.2l1.4 2h3A2 2 0 0 1 18 10.5v7A2 2 0 0 1 16 19.5H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Z" /><circle cx="10" cy="14" r="3" /></svg>;
}

function TextField({ label, optional = false, className = "", ...props }) {
  return <label className={`onboarding-field ${className}`}>
    <span className="onboarding-field-label">{label}{optional && <small>Optional</small>}</span>
    <input {...props} />
  </label>;
}

function PasswordField({ label, value, onChange, visible, onToggle, placeholder, valid = false }) {
  return <label className="onboarding-field onboarding-field-wide onboarding-password-row">
    <span className="onboarding-field-label">{label}</span>
    <span className="onboarding-password-field">
      <input className={valid ? "has-valid-mark" : ""} type={visible ? "text" : "password"} required value={value} onChange={onChange} placeholder={placeholder} autoComplete="new-password" />
      {valid && <span className="password-valid-icon" title="Password is valid"><CheckIcon /></span>}
      <PasswordVisibilityToggle visible={visible} onToggle={onToggle} label={label.toLowerCase()} />
    </span>
  </label>;
}

function StepProgress({ activeStep }) {
  return <ol className="onboarding-progress" aria-label="Seller account setup progress">
    {steps.map((item, index) => {
      const complete = index + 1 < activeStep;
      const active = index + 1 === activeStep;
      return <li key={item.number} className={active ? "is-active" : complete ? "is-complete" : ""}>
        <span className="progress-marker">{complete ? <CheckIcon /> : item.number}</span>
        <span className="progress-label">{item.label}</span>
        {index < steps.length - 1 && <span className="progress-line" aria-hidden="true" />}
      </li>;
    })}
  </ol>;
}

export default function SellerRegisterPage() {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(initial);
  const [draftReady, setDraftReady] = useState(false);
  const [logoPreview, setLogoPreview] = useState("");
  const [logoFile, setLogoFile] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  useEffect(() => {
    try {
      const savedDraft = window.sessionStorage.getItem(REGISTRATION_DRAFT_KEY);
      if (savedDraft) {
        const draft = JSON.parse(savedDraft);
        const savedStep = Number(draft.step);
        setForm(current => ({ ...current, ...draft.form, agreementsVersion: AGREEMENTS_VERSION }));
        if (savedStep >= 1 && savedStep <= steps.length) setStep(savedStep);
      }
    } catch {
      // Continue with an empty form when browser storage is unavailable or invalid.
    } finally {
      setDraftReady(true);
    }
  }, []);

  useEffect(() => {
    if (!draftReady) return;
    try {
      window.sessionStorage.setItem(REGISTRATION_DRAFT_KEY, JSON.stringify({ form, step }));
    } catch {
      // The form remains usable if storage is full or disabled.
    }
  }, [draftReady, form, step]);

  const currentStep = steps[step - 1];
  const change = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const passwordStatus = passwordRules.map(([, label, test]) => ({ label, valid: test(form.password) }));
  const passwordReady = passwordStatus.every(rule => rule.valid);

  function validateStep(stepToValidate = step) {
    if (stepToValidate === 1) {
      if (!form.sellerName.trim() || !form.email.trim() || !form.phone.trim()) return "Complete your name, email address, and phone number.";
      if (form.password.length < 8 || !passwordReady) return "Choose a password with 8 or more characters, uppercase, lowercase, and a number.";
      if (form.password !== form.confirmPassword) return "Passwords do not match. Check both password fields.";
    }
    if (stepToValidate === 2) {
      if (!form.storeName.trim() || !form.storeCategory.trim() || !form.storeAddress1.trim() || !form.storeCity.trim() || !form.storeState.trim() || !form.storePincode.trim()) return "Complete the required storefront details before continuing.";
      if (!/^\d{6}$/.test(form.storePincode.trim())) return "Enter a valid 6-digit pincode.";
    }
    if (stepToValidate === 3) {
      if (!form.accountHolderName.trim() || !/^\d{6,20}$/.test(form.accountNumber.trim())) return "Enter a valid account holder name and bank account number.";
      if (!/^[A-Za-z]{4}0[A-Za-z0-9]{6}$/.test(form.ifscCode.trim())) return "Enter a valid 11-character IFSC code, such as HDFC0001234.";
      if (!/^[A-Za-z]{5}\d{4}[A-Za-z]$/.test(form.panCardNumber.trim())) return "Enter a valid 10-character PAN number.";
      if (!/^\d{12}$/.test(form.aadhaarNumber.trim())) return "Enter a valid 12-digit Aadhaar number.";
    }
    return "";
  }

  function nextStep(event) {
    event.preventDefault();
    setError("");
    const validationError = validateStep();
    if (validationError) {
      setError(validationError);
      return;
    }
    setStep(current => Math.min(current + 1, steps.length));
  }

  function previousStep() {
    setError("");
    setStep(current => Math.max(current - 1, 1));
  }

  async function handleLogoChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPG, PNG, or WEBP logo image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Your logo must be smaller than 5 MB.");
      return;
    }
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
    change("storeLogoUrl", "");
  }

  async function acceptAgreement(event) {
    event.preventDefault();
    setError("");
    if (!form.agreementsAccepted) {
      setError("Please accept the Seller Agreement, Privacy Policy, and Terms of Service to create your account.");
      return;
    }
    const validationError = [1, 2, 3].map(validateStep).find(Boolean);
    if (validationError) {
      setError(validationError);
      return;
    }
    setBusy(true);
    try {
      const payload = { ...form, storeLogoUrl: "", agreementsAccepted: true, agreementsVersion: AGREEMENTS_VERSION };
      delete payload.confirmPassword;
      const seller = await apiFetch("/sellers/register", { method: "POST", body: JSON.stringify(payload) });
      saveSession(seller);

      if (logoFile) {
        try {
          setUploading(true);
          const uploaded = await uploadImage(logoFile);
          if (uploaded?.url) {
            const updated = await apiFetch(`/sellers/${seller.id}/profile`, {
              method: "PUT",
              body: JSON.stringify({ ...payload, storeLogoUrl: uploaded.url }),
            });
            saveSession({ ...seller, ...updated });
          }
        } catch {
          // The account is already valid; the seller can add the logo from Profile.
        }
      }
      try {
        window.sessionStorage.removeItem(REGISTRATION_DRAFT_KEY);
      } catch {
        // Ignore storage cleanup failures after the account has been created.
      }
      window.location.href = "/dashboard";
    } catch (err) {
      setError(err.message || "We could not create your seller account. Please try again.");
      setBusy(false);
    } finally {
      setUploading(false);
    }
  }

  return <main className="seller-onboarding-shell">
    <header className="onboarding-header">
      <Link href="/login" className="onboarding-brand" aria-label="FLEX Seller Studio home">FLEX <span>SELLER STUDIO</span></Link>
      <Link href="/login" className="onboarding-signin"><span>Already registered?</span><strong>Sign in</strong></Link>
    </header>
    <div className="onboarding-layout">
      <section className="onboarding-form-panel">
        <StepProgress activeStep={step} />
        <form className={`onboarding-form onboarding-form-step-${step}`} onSubmit={step === 4 ? acceptAgreement : nextStep}>
          <div className="onboarding-heading">
            <p className="onboarding-kicker">{currentStep.number} / {currentStep.label.toUpperCase()}</p>
            <h1 className={step === 1 ? "account-heading" : ""}>{step === 1 ? "Create your seller account" : step === 2 ? "Shape your storefront" : step === 3 ? "Set up seller payouts" : "Review your seller agreement"}</h1>
            <p>{step === 1 ? "Start with the details we will use to secure your studio." : step === 2 ? "Tell customers what makes your store worth discovering." : step === 3 ? "Add the account where your marketplace earnings should arrive." : "Your details are ready. Review the terms that guide every seller on FLEX."}</p>
          </div>

          {step === 1 && <div className="onboarding-screen">
            <div className="onboarding-fields onboarding-fields-two">
              <TextField label="Full name" value={form.sellerName} onChange={event => change("sellerName", event.target.value)} placeholder="Enter your full name" autoComplete="name" required />
              <TextField label="Email address" type="email" value={form.email} onChange={event => change("email", event.target.value)} placeholder="Enter your email address" autoComplete="email" required />
              <TextField className="onboarding-field-wide" label="Mobile number" type="tel" value={form.phone} onChange={event => change("phone", event.target.value)} placeholder="Enter your mobile number" autoComplete="tel" required />
              <PasswordField label="New password" value={form.password} onChange={event => change("password", event.target.value)} visible={showPassword} onToggle={() => setShowPassword(value => !value)} placeholder="Create a secure password" valid={passwordReady && Boolean(form.password)} />
              <PasswordField label="Confirm password" value={form.confirmPassword} onChange={event => change("confirmPassword", event.target.value)} visible={showConfirmPassword} onToggle={() => setShowConfirmPassword(value => !value)} placeholder="Re-enter your password" valid={passwordReady && Boolean(form.confirmPassword) && form.confirmPassword === form.password} />
            </div>
          </div>}

          {step === 2 && <div className="onboarding-screen">
            <div className="onboarding-fields onboarding-fields-two">
              <TextField label="Store name" value={form.storeName} onChange={event => change("storeName", event.target.value)} required />
              <label className="onboarding-field"><span className="onboarding-field-label">Store category</span><FlexSelect value={form.storeCategory} onChange={event => change("storeCategory", event.target.value)} required><option>Fashion</option><option>Accessories</option><option>Beauty</option><option>Home and lifestyle</option><option>Footwear</option></FlexSelect></label>
              <TextField label="Address line 1" value={form.storeAddress1} onChange={event => change("storeAddress1", event.target.value)} required />
              <TextField label="Address line 2" optional value={form.storeAddress2} onChange={event => change("storeAddress2", event.target.value)} />
              <CityAutocomplete
                label="City"
                value={form.storeCity}
                stateValue={form.storeState}
                onSelect={(city, state) => {
                  setForm(current => ({
                    ...current,
                    storeCity: city,
                    storeState: state || current.storeState
                  }));
                }}
                onChange={value => change("storeCity", value)}
                required
              />
              <StateAutocomplete
                label="State"
                value={form.storeState}
                onSelect={state => change("storeState", state)}
                onChange={value => change("storeState", value)}
                required
              />
              <TextField label="Pincode" inputMode="numeric" maxLength={6} value={form.storePincode} onChange={event => change("storePincode", event.target.value.replace(/\D/g, ""))} required />
            </div>
            <div className="logo-upload-row">
              <label className="logo-upload" htmlFor="store-logo">
                <span className="logo-upload-icon"><CameraIcon /></span>
                <span className="logo-upload-copy"><strong>{uploading ? "Uploading logo..." : form.storeLogoUrl || logoFile ? "Logo selected" : "Add store logo"}</strong><small>JPG, PNG, or WEBP up to <b className="upload-limit">5 MB</b> - optional</small></span>
                <input id="store-logo" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={handleLogoChange} disabled={uploading} />
              </label>
              {logoPreview && <div className="logo-preview"><img src={logoPreview} alt="Store logo preview" /></div>}
            </div>
          </div>}

          {step === 3 && <div className="onboarding-screen">
            <div className="secure-note"><span className="secure-note-icon"><CheckIcon /></span><span><strong>Encrypted and protected</strong><small>Your payout details are stored securely and used only for seller settlements.</small></span></div>
            <div className="onboarding-fields onboarding-fields-two">
              <TextField label="Account holder name" value={form.accountHolderName} onChange={event => change("accountHolderName", event.target.value)} required />
              <TextField label="Bank account number" inputMode="numeric" value={form.accountNumber} onChange={event => change("accountNumber", event.target.value.replace(/\D/g, ""))} required />
              <TextField label="IFSC code" value={form.ifscCode} onChange={event => change("ifscCode", event.target.value.toUpperCase())} maxLength={11} required />
              <TextField label="PAN card number" value={form.panCardNumber} onChange={event => change("panCardNumber", event.target.value.toUpperCase())} maxLength={10} required />
              <TextField label="Aadhaar number" inputMode="numeric" value={form.aadhaarNumber} onChange={event => change("aadhaarNumber", event.target.value.replace(/\D/g, ""))} maxLength={12} required />
            </div>
          </div>}

          {step === 4 && <div className="onboarding-screen agreement-step">
            <div className="agreement-welcome">
              <span className="agreement-welcome-icon"><CheckIcon /></span>
              <div>
                <strong>One final step before your studio opens</strong>
                <p>Read each document before confirming your seller account.</p>
              </div>
            </div>
            <div className="agreement-documents" aria-label="Seller legal documents">
              <Link href="/seller-agreement" className="agreement-document-link">
                <span className="agreement-document-number">01</span>
                <span><strong>Seller Agreement</strong><small>How selling on FLEX works</small></span>
                <ArrowIcon />
              </Link>
              <Link href="/privacy-policy" className="agreement-document-link">
                <span className="agreement-document-number">02</span>
                <span><strong>Privacy Policy</strong><small>How your information is handled</small></span>
                <ArrowIcon />
              </Link>
              <Link href="/terms" className="agreement-document-link">
                <span className="agreement-document-number">03</span>
                <span><strong>Terms of Service</strong><small>The standards for every seller</small></span>
                <ArrowIcon />
              </Link>
            </div>
            <label className="agreement-check agreement-check-final">
              <input type="checkbox" checked={form.agreementsAccepted} onChange={event => change("agreementsAccepted", event.target.checked)} />
              <span className="agreement-box" aria-hidden="true">{form.agreementsAccepted && <CheckIcon />}</span>
              <span className="agreement-copy">I have read and agree to the <Link href="/seller-agreement">Seller Agreement</Link>, <Link href="/privacy-policy">Privacy Policy</Link>, and <Link href="/terms">Terms of Service</Link>.</span>
            </label>
          </div>}

          {error && <p className="onboarding-error" role="alert">{error}</p>}
          <div className={`onboarding-actions ${step === 1 || step === 4 ? "is-first-step" : ""}`}>
            {step > 1 && step < 4 ? <button type="button" className="onboarding-back-button" onClick={previousStep} disabled={busy || uploading}><BackIcon /><span>Back to {step === 2 ? "account" : "storefront"}</span></button> : <span />}
            <button type="submit" className="button primary onboarding-submit" disabled={busy || uploading}>
              <span>{busy ? uploading ? "Uploading logo..." : "Creating account..." : step === 3 ? "Continue to agreement" : step === 4 ? "Agree and create account" : step === 1 ? "Continue to store" : "Continue to payouts"}</span><ArrowIcon />
            </button>
          </div>
        </form>
      </section>
      <aside className="onboarding-visual">
        <img key={currentStep.image} src={currentStep.image} alt={currentStep.alt} />
        <div className="onboarding-visual-caption"><span>FLEX Seller Studio</span><strong>{step === 1 ? "Begin with a considered foundation." : step === 2 ? "Give your craft a place to be found." : step === 3 ? "Build a business that moves with you." : "Open your studio with clarity."}</strong></div>
      </aside>
    </div>
  </main>;
}
