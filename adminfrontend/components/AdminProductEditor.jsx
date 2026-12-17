"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, uploadImage } from "../lib/api";
import { ConfirmDialog } from "./AdminUI";
import FlexSelect from "./FlexSelect";

const SIZE_OPTIONS = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];
const GENDER_OPTIONS = ["Men", "Women", "Unisex"];
const FIT_OPTIONS = ["Regular", "Oversized", "Slim", "Relaxed"];
const SEASON_OPTIONS = ["Summer", "Winter", "AllSeason"];
const MATERIAL_OPTIONS = ["Cotton", "Organic Cotton", "Polyester", "Nylon", "Spandex", "Elastane", "Fleece", "French Terry", "Jersey", "Denim", "Linen", "Wool", "Leather", "Mesh", "Rayon", "Viscose", "Cotton Blend"];
const STYLE_OPTIONS = ["Streetwear", "Casual", "Athletic", "Gym", "Minimal", "Smart Casual", "Outdoor", "Lifestyle", "Running", "Training", "Travel", "Premium Basic", "Daily Wear"];
const COLOR_OPTIONS = ["Black", "White", "Grey", "Light Grey", "Charcoal", "Navy", "Beige", "Cream", "Olive", "Brown", "Red", "Blue", "Green", "Pink", "Purple", "Yellow", "Stone", "Rose Clay", "Camo", "Multi"];
const FABRIC_CARE_OPTIONS = [
  ["MachineWashCold", "Machine wash cold"],
  ["HandWashOnly", "Hand wash only"],
  ["DryCleanOnly", "Dry clean only"],
  ["DoNotBleach", "Do not bleach"],
  ["TumbleDryLow", "Tumble dry low"],
  ["LineDry", "Line dry"],
  ["IronLow", "Iron low"],
  ["GentleCycle", "Gentle cycle"],
  ["WashInsideOut", "Wash inside out"],
  ["WashWithSimilarColours", "Wash with similar colours"],
  ["DoNotIronPrint", "Do not iron print"],
  ["AirDry", "Air dry"],
  ["DoNotTumbleDry", "Do not tumble dry"],
  ["WarmIron", "Warm iron"],
  ["SpotCleanOnly", "Spot clean only"]
];
const BADGE_OPTIONS = ["", "New", "Bestseller", "Limited edition", "Trending", "Sale"];
const STATUS_OPTIONS = ["Published", "Draft", "Archived"];

const EMPTY_FORM = {
  name: "",
  slug: "",
  description: "",
  longDescription: "",
  price: "",
  compareAtPrice: "",
  currency: "INR",
  categoryId: "1",
  sellerId: "",
  subCategoryName: "",
  gender: "Unisex",
  color: "Black",
  material: "Cotton",
  style: "Streetwear",
  season: "AllSeason",
  fit: "Regular",
  fabricCare: "MachineWashCold",
  imageUrl: "",
  galleryImages: "",
  genericName: "",
  manufactureDetails: "",
  packerDetails: "",
  packingQuantity: "1",
  weight: "",
  keywords: "",
  badge: "",
  isNew: false,
  isFeatured: false,
  isTrending: false,
  trendingRank: "0",
  sortOrder: "0",
  status: "Published",
  sizes: ["S", "M", "L", "XL", "XXL"],
  quantities: { XS: "", S: "", M: "", L: "", XL: "", XXL: "", XXXL: "" }
};

function displayLabel(value) {
  return String(value || "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replaceAll("_", " ")
    .replace(/\b\w/g, character => character.toUpperCase());
}

function listValue(value) {
  return Array.isArray(value) ? value : String(value || "").split(",");
}

function galleryValue(value) {
  return listValue(value).map(item => String(item).trim()).filter(Boolean);
}

function optionValues(values, current) {
  const result = values.filter(Boolean);
  if (current && !result.some(value => value.toLowerCase() === String(current).toLowerCase())) return [current, ...result];
  return result;
}

function formFromProduct(product) {
  const sizes = listValue(product.sizes).map(size => String(size).trim().toUpperCase()).filter(size => SIZE_OPTIONS.includes(size));
  const selectedSizes = sizes.length ? [...new Set(sizes)] : [...EMPTY_FORM.sizes];
  return {
    ...EMPTY_FORM,
    name: product.name || "",
    slug: product.slug || "",
    description: product.description || "",
    longDescription: product.longDescription || "",
    price: product.price ?? "",
    compareAtPrice: product.compareAtPrice ?? "",
    currency: product.currency || "INR",
    categoryId: String(product.categoryId || 1),
    sellerId: product.sellerId || "",
    subCategoryName: product.subCategoryName || "",
    gender: product.gender || "Unisex",
    color: product.color || "Black",
    material: product.material || "Cotton",
    style: product.style || "Streetwear",
    season: product.season || "AllSeason",
    fit: product.fit || "Regular",
    fabricCare: product.fabricCare || "MachineWashCold",
    imageUrl: product.imageUrl || "",
    galleryImages: galleryValue(product.galleryImages).join(", "),
    genericName: product.productInformation?.genericName || "",
    manufactureDetails: product.productInformation?.manufactureDetails || "",
    packerDetails: product.productInformation?.packerDetails || "",
    packingQuantity: String(product.productInformation?.packingQuantity || 1),
    weight: product.productInformation?.weight || "",
    keywords: listValue(product.keywords).map(value => String(value).trim()).filter(Boolean).join(", "),
    badge: product.badge || "",
    isNew: Boolean(product.isNew),
    isFeatured: Boolean(product.isFeatured),
    isTrending: Boolean(product.isTrending),
    trendingRank: String(product.trendingRank || 0),
    sortOrder: String(product.sortOrder || 0),
    status: product.status || (product.isActive ? "Published" : "Archived"),
    sizes: selectedSizes,
    quantities: Object.fromEntries(SIZE_OPTIONS.map(size => [size, product.sizeQuantities?.[size] ?? ""]))
  };
}

function Field({ label, optional = false, className = "", children }) {
  return <label className={`admin-field ${className}`.trim()}><span>{label}{optional && <small className="optional">Optional</small>}</span>{children}</label>;
}

function SelectField({ label, value, onChange, options, ariaLabel, optional = false, className = "" }) {
  return <Field label={label} optional={optional} className={className}><FlexSelect value={value} onChange={onChange} aria-label={ariaLabel || label}>{options.map(option => {
    const [optionValue, optionLabel] = Array.isArray(option) ? option : [option, displayLabel(option)];
    return <option key={optionValue} value={optionValue}>{optionLabel || "No badge"}</option>;
  })}</FlexSelect></Field>;
}

export default function AdminProductEditor({ productId }) {
  const router = useRouter();
  const [form, setForm] = useState(EMPTY_FORM);
  const [categories, setCategories] = useState([]);
  const [sellers, setSellers] = useState([]);
  const [savedSnapshot, setSavedSnapshot] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState("");
  const [error, setError] = useState("");
  const [discardOpen, setDiscardOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    if (!productId) return undefined;
    Promise.all([apiFetch(`/admin/products/${productId}`), apiFetch("/categories"), apiFetch("/admin/sellers")])
      .then(([detail, categoryRows, sellerRows]) => {
        if (!mounted) return;
        const nextForm = formFromProduct(detail.product);
        setForm(nextForm);
        setSavedSnapshot(JSON.stringify(nextForm));
        setCategories(Array.isArray(categoryRows) ? categoryRows : []);
        setSellers(Array.isArray(sellerRows) ? sellerRows : []);
      })
      .catch(err => mounted && setError(err.message || "Unable to load this product."))
      .finally(() => mounted && setLoading(false));
    return () => { mounted = false; };
  }, [productId]);

  const isDirty = savedSnapshot !== "" && JSON.stringify(form) !== savedSnapshot;
  const galleryImages = useMemo(() => galleryValue(form.galleryImages), [form.galleryImages]);
  const categoryOptions = useMemo(() => {
    const values = categories.map(category => [String(category.id), category.name]);
    if (form.categoryId && !values.some(([id]) => id === String(form.categoryId))) values.unshift([String(form.categoryId), "Current category"]);
    return values;
  }, [categories, form.categoryId]);
  const sellerOptions = useMemo(() => {
    const values = sellers.map(seller => [seller.id, `${seller.storeName || "Unnamed store"} - ${seller.sellerName || seller.email || "Seller"}`]);
    if (form.sellerId && !values.some(([id]) => id === form.sellerId)) values.unshift([form.sellerId, "Current seller"]);
    return [["", "Unassigned"], ...values];
  }, [sellers, form.sellerId]);

  useEffect(() => {
    if (!isDirty) return undefined;
    const preventLoss = event => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", preventLoss);
    return () => window.removeEventListener("beforeunload", preventLoss);
  }, [isDirty]);

  function setField(field, value) {
    setForm(current => ({ ...current, [field]: value }));
  }

  function toggleSize(size) {
    setForm(current => ({
      ...current,
      sizes: current.sizes.includes(size) ? current.sizes.filter(item => item !== size) : [...current.sizes, size]
    }));
  }

  function removeGalleryImage(image) {
    setForm(current => ({ ...current, galleryImages: galleryValue(current.galleryImages).filter(item => item !== image).join(", ") }));
  }

  async function handleUpload(event, target) {
    const files = [...event.target.files];
    event.target.value = "";
    if (!files.length) return;
    const oversized = files.find(file => file.size > 5 * 1024 * 1024);
    if (oversized) {
      setError("Each image must be 5 MB or smaller.");
      return;
    }
    setError("");
    setUploading(target);
    try {
      const uploads = await Promise.all(files.map(file => uploadImage(file)));
      const urls = uploads.map(upload => upload.url).filter(Boolean);
      setForm(current => target === "primary"
        ? { ...current, imageUrl: urls[0] || current.imageUrl, galleryImages: [...galleryValue(current.galleryImages), ...urls.slice(1)].join(", ") }
        : { ...current, galleryImages: [...galleryValue(current.galleryImages), ...urls].join(", ") });
    } catch (err) {
      setError(err.message || "Unable to upload the selected image.");
    } finally {
      setUploading("");
    }
  }

  function leaveEditor() {
    const returnQuery = typeof window === "undefined" ? "" : window.location.search;
    if (isDirty) {
      setDiscardOpen(true);
      return;
    }
    router.replace(`/products/${productId}${returnQuery}`);
  }

  function discardChanges() {
    const returnQuery = typeof window === "undefined" ? "" : window.location.search;
    setDiscardOpen(false);
    router.replace(`/products/${productId}${returnQuery}`);
  }

  async function saveProduct(event) {
    event.preventDefault();
    setError("");
    if (!form.name.trim()) return setError("Add a product name before saving.");
    if (!Number.isFinite(Number(form.price)) || Number(form.price) <= 0) return setError("Enter a selling price greater than zero.");
    if (form.compareAtPrice !== "" && Number(form.compareAtPrice) < Number(form.price)) return setError("Compare-at price must be higher than the selling price.");
    if (!form.imageUrl.trim()) return setError("Add a primary product image before saving.");
    if (!form.sizes.length) return setError("Select at least one available size.");
    const keywords = form.keywords.split(",").map(value => value.trim()).filter(Boolean);
    if (keywords.length > 5) return setError("Use a maximum of 5 keywords.");

    const payload = {
      name: form.name.trim(),
      slug: form.slug.trim(),
      description: form.description.trim(),
      longDescription: form.longDescription.trim(),
      price: Number(form.price),
      compareAtPrice: form.compareAtPrice === "" ? null : Number(form.compareAtPrice),
      currency: form.currency.trim().toUpperCase() || "INR",
      categoryId: Number(form.categoryId),
      sellerId: form.sellerId || null,
      subCategoryName: form.subCategoryName.trim(),
      gender: form.gender,
      color: form.color,
      material: form.material,
      style: form.style,
      season: form.season,
      fit: form.fit,
      fabricCare: form.fabricCare,
      sizes: form.sizes,
      sizeQuantities: Object.fromEntries(form.sizes.map(size => [size, Math.max(0, Number(form.quantities[size]) || 0)])),
      imageUrl: form.imageUrl.trim(),
      galleryImages,
      genericName: form.genericName.trim(),
      manufactureDetails: form.manufactureDetails.trim(),
      packerDetails: form.packerDetails.trim(),
      packingQuantity: Math.max(1, Number(form.packingQuantity) || 1),
      weight: form.weight.trim(),
      keywords,
      badge: form.badge,
      isNew: form.isNew,
      isFeatured: form.isFeatured,
      isTrending: form.isTrending,
      trendingRank: Math.max(0, Number(form.trendingRank) || 0),
      isActive: form.status !== "Archived",
      sortOrder: Number(form.sortOrder) || 0,
      status: form.status
    };

    setBusy(true);
    try {
      await apiFetch(`/admin/products/${productId}`, { method: "PUT", body: JSON.stringify(payload) });
      const returnQuery = typeof window === "undefined" ? "" : window.location.search;
      router.replace(`/products/${productId}${returnQuery}`);
    } catch (err) {
      setError(err.message || "Unable to save product changes.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className="loading-state">Loading product editor...</div>;
  if (error && !form.name) return <div className="message error">{error}</div>;

  return <>
    <header className="page-header">
      <div><p className="eyebrow">CATALOG CONTROL / EDIT</p><h1>Edit product</h1><p className="muted">Update every customer-facing, seller, inventory, media, and publishing detail in one place.</p></div>
      <div className="page-actions"><button className="button secondary" type="button" onClick={leaveEditor}>Cancel</button></div>
    </header>
    {error && <p className="message error admin-editor-error">{error}</p>}
    <form className="admin-product-editor" onSubmit={saveProduct}>
      <section className="content-section admin-product-section">
        <div className="section-heading"><div><p className="eyebrow">PUBLIC CATALOG</p><h2>Product details</h2><p className="muted">Control the name, ownership, placement, and customer-facing story.</p></div></div>
        <div className="admin-form-grid">
          <Field label="Product name" className="span-2"><input value={form.name} onChange={event => setField("name", event.target.value)} aria-label="Product name" maxLength={180} required /></Field>
          <Field label="URL slug" optional><input value={form.slug} onChange={event => setField("slug", event.target.value)} aria-label="URL slug" /></Field>
          <SelectField label="Status" value={form.status} onChange={event => setForm(current => ({ ...current, status: event.target.value }))} options={STATUS_OPTIONS} ariaLabel="Product status" />
          <SelectField label="Seller" value={form.sellerId} onChange={event => setField("sellerId", event.target.value)} options={sellerOptions} ariaLabel="Product seller" />
          <SelectField label="Category" value={form.categoryId} onChange={event => setField("categoryId", event.target.value)} options={categoryOptions} ariaLabel="Product category" />
          <Field label="Subcategory" optional><input value={form.subCategoryName} onChange={event => setField("subCategoryName", event.target.value)} aria-label="Subcategory" /></Field>
          <SelectField label="Gender" value={form.gender} onChange={event => setField("gender", event.target.value)} options={GENDER_OPTIONS} ariaLabel="Product gender" />
          <Field label="Short description" className="span-2"><textarea value={form.description} onChange={event => setField("description", event.target.value)} aria-label="Short description" rows="3" /></Field>
          <Field label="Long description" className="span-2"><textarea value={form.longDescription} onChange={event => setField("longDescription", event.target.value)} aria-label="Long description" rows="5" /></Field>
        </div>
      </section>

      <section className="content-section admin-product-section">
        <div className="section-heading"><div><p className="eyebrow">PRICING & INVENTORY</p><h2>Price and stock</h2><p className="muted">Selling price, comparison price, and size-level stock stay together for reliable checkout totals.</p></div></div>
        <div className="admin-form-grid">
          <div className="admin-price-grid">
            <Field label="Selling price"><input type="number" min="0.01" step="0.01" value={form.price} onChange={event => setField("price", event.target.value)} aria-label="Selling price" required /></Field>
            <Field label="Compare-at price" optional><input type="number" min="0" step="0.01" value={form.compareAtPrice} onChange={event => setField("compareAtPrice", event.target.value)} aria-label="Compare-at price" /></Field>
            <Field label="Currency"><input value={form.currency} onChange={event => setField("currency", event.target.value)} aria-label="Currency" maxLength={3} /></Field>
          </div>
          <div className="admin-editor-callout span-2"><strong>Available sizes and stock</strong><span>Select the sizes customers can buy, then set inventory for each selected size.</span></div>
          <div className="admin-size-options span-2">{SIZE_OPTIONS.map(size => <label className={`admin-size-option ${form.sizes.includes(size) ? "is-selected" : ""}`} key={size}><input type="checkbox" checked={form.sizes.includes(size)} onChange={() => toggleSize(size)} /><span>{size}</span></label>)}</div>
          <div className="admin-quantity-grid span-2">{SIZE_OPTIONS.filter(size => form.sizes.includes(size)).map(size => <Field label={`${size} stock`} key={size}><input type="number" min="0" step="1" value={form.quantities[size]} onChange={event => setForm(current => ({ ...current, quantities: { ...current.quantities, [size]: event.target.value } }))} aria-label={`${size} stock`} /></Field>)}</div>
        </div>
      </section>

      <section className="content-section admin-product-section">
        <div className="section-heading"><div><p className="eyebrow">MERCHANDISING</p><h2>Product attributes</h2><p className="muted">Keep filters, product cards, and care information aligned with the actual item.</p></div></div>
        <div className="admin-form-grid">
          <SelectField label="Color" value={form.color} onChange={event => setField("color", event.target.value)} options={optionValues(COLOR_OPTIONS, form.color)} ariaLabel="Product color" />
          <SelectField label="Material" value={form.material} onChange={event => setField("material", event.target.value)} options={optionValues(MATERIAL_OPTIONS, form.material)} ariaLabel="Product material" />
          <SelectField label="Style" value={form.style} onChange={event => setField("style", event.target.value)} options={optionValues(STYLE_OPTIONS, form.style)} ariaLabel="Product style" />
          <SelectField label="Fit" value={form.fit} onChange={event => setField("fit", event.target.value)} options={FIT_OPTIONS} ariaLabel="Product fit" />
          <SelectField label="Season" value={form.season} onChange={event => setField("season", event.target.value)} options={SEASON_OPTIONS} ariaLabel="Product season" />
          <SelectField label="Fabric care" value={form.fabricCare} onChange={event => setField("fabricCare", event.target.value)} options={FABRIC_CARE_OPTIONS} ariaLabel="Fabric care" />
          <Field label="Search keywords" optional className="span-2"><input value={form.keywords} onChange={event => setField("keywords", event.target.value)} aria-label="Search keywords" placeholder="streetwear, cotton, everyday" /></Field>
          <SelectField label="Product badge" value={form.badge} onChange={event => setField("badge", event.target.value)} options={BADGE_OPTIONS} ariaLabel="Product badge" />
          <Field label="Sort order" optional><input type="number" min="0" step="1" value={form.sortOrder} onChange={event => setField("sortOrder", event.target.value)} aria-label="Sort order" /></Field>
          <div className="admin-toggle-grid span-2">
            <label className="admin-toggle"><input type="checkbox" checked={form.isNew} onChange={event => setField("isNew", event.target.checked)} />New arrival</label>
            <label className="admin-toggle"><input type="checkbox" checked={form.isFeatured} onChange={event => setField("isFeatured", event.target.checked)} />Featured product</label>
            <label className="admin-toggle"><input type="checkbox" checked={form.isTrending} onChange={event => setField("isTrending", event.target.checked)} />Trending product</label>
          </div>
          {form.isTrending && <Field label="Trending rank" optional><input type="number" min="0" step="1" value={form.trendingRank} onChange={event => setField("trendingRank", event.target.value)} aria-label="Trending rank" /></Field>}
        </div>
      </section>

      <section className="content-section admin-product-section">
        <div className="section-heading"><div><p className="eyebrow">MEDIA LIBRARY</p><h2>Product images</h2><p className="muted">Use JPG, PNG, or WEBP files up to 5 MB. The primary image appears first on the customer catalog.</p></div></div>
        <div className="admin-media-layout">
          <div className="admin-upload-panel"><div className="admin-upload-actions"><div><strong>Primary image</strong><p className="muted">Used on product cards and the main detail view.</p></div><label className="button secondary admin-upload-button">{uploading === "primary" ? "Uploading..." : "Upload image"}<input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={event => handleUpload(event, "primary")} disabled={Boolean(uploading)} /></label></div>{form.imageUrl ? <img className="admin-primary-preview" src={form.imageUrl} alt="Primary product preview" /> : <div className="admin-empty-media">No primary image selected</div>}</div>
          <div className="admin-upload-panel"><div className="admin-upload-actions"><div><strong>Gallery images</strong><p className="muted">Add extra angles and product details.</p></div><label className="button secondary admin-upload-button">{uploading === "gallery" ? "Uploading..." : "Add images"}<input type="file" multiple accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={event => handleUpload(event, "gallery")} disabled={Boolean(uploading)} /></label></div>{galleryImages.length ? <div className="admin-media-preview">{galleryImages.map(image => <div className="admin-media-item" key={image}><button className="admin-media-preview-button" type="button" title="Preview gallery image"><img src={image} alt="Gallery preview" /></button><button className="admin-image-remove" type="button" onClick={() => removeGalleryImage(image)}>Remove</button></div>)}</div> : <div className="admin-empty-media">No gallery images selected</div>}</div>
        </div>
      </section>

      <section className="content-section admin-product-section">
        <div className="section-heading"><div><p className="eyebrow">COMPLIANCE & PACKAGING</p><h2>Product information</h2><p className="muted">Keep the information required for a clear customer listing and compliant product record.</p></div></div>
        <div className="admin-form-grid">
          <Field label="Generic name"><input value={form.genericName} onChange={event => setField("genericName", event.target.value)} aria-label="Generic name" /></Field>
          <Field label="Item weight"><input value={form.weight} onChange={event => setField("weight", event.target.value)} aria-label="Item weight" placeholder="e.g. 450 g" /></Field>
          <Field label="Manufactured by" className="span-2"><input value={form.manufactureDetails} onChange={event => setField("manufactureDetails", event.target.value)} aria-label="Manufactured by" /></Field>
          <Field label="Packed by" className="span-2"><input value={form.packerDetails} onChange={event => setField("packerDetails", event.target.value)} aria-label="Packed by" /></Field>
          <Field label="Pack quantity"><input type="number" min="1" step="1" value={form.packingQuantity} onChange={event => setField("packingQuantity", event.target.value)} aria-label="Pack quantity" /></Field>
        </div>
      </section>

      <div className="admin-form-actions"><button className="button secondary" type="button" onClick={leaveEditor}>Cancel</button><button className="button primary" type="submit" disabled={busy || Boolean(uploading)}>{busy ? "Saving changes..." : "Save product changes"}</button></div>
    </form>
    <ConfirmDialog open={discardOpen} eyebrow="UNSAVED PRODUCT CHANGES" title="Leave without saving?" detail="You have unsaved changes. If you leave this editor, your updates will be discarded and cannot be recovered." confirmLabel="Discard and go back" danger onCancel={() => setDiscardOpen(false)} onConfirm={discardChanges} />
  </>;
}
