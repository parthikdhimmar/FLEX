"use client";

import { useEffect, useRef, useState } from "react";
import SellerShell from "./SellerShell";
import FlexSelect from "./FlexSelect";
import { apiFetch, getSession, money, uploadImage } from "../lib/api";
import { FEE_POLICY, getPayoutBreakdown } from "../lib/fees";

const categories = [[1, "T-Shirts"], [2, "Shirts"], [3, "Jackets"], [4, "Hoodies and Sweatshirts"], [5, "Tops and Tank Tops"], [6, "Pants and Joggers"], [7, "Shorts"], [8, "Leggings"], [9, "Tracksuits and Sets"], [10, "Shoes and Sneakers"], [11, "Caps and Beanies"], [12, "Sunglasses and Sports Goggles"], [13, "Bags and Backpacks"], [14, "Smartwatches and Fitness Bands"]];
const sizeOptions = ["S", "M", "L", "XL", "XXL"];
const badgeOptions = ["", "New", "Bestseller", "Limited edition", "Trending", "Sale"];
const styleOptions = ["Streetwear", "Casual", "Minimal", "Sport", "Smart casual", "Vintage", "Oversized"];
const fabricCareOptions = [["MachineWashCold", "Machine wash cold"], ["MachineWashWarm", "Machine wash warm"], ["HandWash", "Hand wash"], ["DryClean", "Dry clean"], ["DoNotWash", "Do not wash"]];
const materialOptions = ["Cotton", "Organic cotton", "Linen", "Polyester", "Nylon", "Denim", "Wool", "Fleece", "Rayon", "Viscose", "Leather", "Faux leather", "Blended fabric"];
const colorOptions = ["Black", "White", "Charcoal", "Grey", "Navy", "Blue", "Light blue", "Red", "Green", "Olive", "Yellow", "Orange", "Brown", "Beige", "Cream", "Pink", "Purple", "Maroon", "Multicolor"];
const initial = { name: "", slug: "", description: "", longDescription: "", price: "", compareAtPrice: "", categoryId: "1", subCategoryName: "", gender: "Men", color: "Black", material: "Cotton", style: "Streetwear", season: "Summer", fit: "Regular", imageUrl: "", galleryImages: "", genericName: "", manufactureDetails: "", packerDetails: "", packingQuantity: "1", weight: "", fabricCare: "MachineWashCold", keywords: "", badge: "", isNew: true, isFeatured: false, isTrending: false, isActive: true, status: "Published", sizes: ["S", "M", "L", "XL", "XXL"], quantities: { S: "", M: "", L: "", XL: "", XXL: "" } };
function discountPercent(price, compareAtPrice) { const current = Number(price || 0); const original = Number(compareAtPrice || 0); return original > current && original > 0 ? Math.round(((original - current) / original) * 100) : 0; }

function fromProduct(product) {
  const info = product?.productInformation || {};
  const sizes = product?.sizes?.length ? product.sizes : initial.sizes;
  const quantities = Object.fromEntries(sizeOptions.map(size => [size, product?.sizeQuantities?.[size] ?? ""]));
  return { ...initial, ...product, categoryId: String(product?.categoryId || 1), compareAtPrice: product?.compareAtPrice ?? "", galleryImages: (product?.galleryImages || []).join(", "), keywords: (product?.keywords || []).join(", "), genericName: info.genericName || "", manufactureDetails: info.manufactureDetails || "", packerDetails: info.packerDetails || "", packingQuantity: String(info.packingQuantity || 1), weight: info.weight || "", sizes, quantities };
}

export default function ProductEditor({ productId }) {
  const editing = Boolean(productId);
  const [form, setForm] = useState(initial);
  const [loading, setLoading] = useState(editing);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [removeTarget, setRemoveTarget] = useState(null);
  const [savedSnapshot, setSavedSnapshot] = useState(JSON.stringify(initial));
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const allowNavigation = useRef(false);

  const isDirty = JSON.stringify(form) !== savedSnapshot;

  useEffect(() => {
    if (!isDirty || allowNavigation.current) return undefined;
    const editorUrl = window.location.href;

    // Restore the editor route when the browser Back button is pressed so the
    // seller can decide whether to keep or discard the unfinished changes.
    window.history.pushState({ ...(window.history.state || {}), flexEditorGuard: true }, "", editorUrl);
    function guardBrowserBack() {
      if (allowNavigation.current) return;
      window.history.pushState({ ...(window.history.state || {}), flexEditorGuard: true }, "", editorUrl);
      setDiscardDialogOpen(true);
    }
    function warnBeforeLeave(event) {
      if (allowNavigation.current) return;
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("popstate", guardBrowserBack);
    window.addEventListener("beforeunload", warnBeforeLeave);
    return () => {
      window.removeEventListener("popstate", guardBrowserBack);
      window.removeEventListener("beforeunload", warnBeforeLeave);
    };
  }, [isDirty]);

  useEffect(() => {
    if (!editing) return;
    const seller = getSession();
    if (!seller?.id) return;
    apiFetch(`/sellers/${seller.id}/products`).then(products => {
      const product = products.find(item => String(item.id) === String(productId));
      if (!product) throw new Error("Product not found in your catalog.");
      const nextForm = fromProduct(product);
      setForm(nextForm);
      setSavedSnapshot(JSON.stringify(nextForm));
    }).catch(err => setError(err.message)).finally(() => setLoading(false));
  }, [editing, productId]);

  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const toggleSize = size => set("sizes", form.sizes.includes(size) ? form.sizes.filter(item => item !== size) : [...form.sizes, size]);
  const setQuantity = (size, value) => set("quantities", { ...form.quantities, [size]: value });

  async function uploadFiles(fileList, target) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    setUploading(target);
    setError("");
    try {
      const uploaded = await Promise.all(files.map(file => uploadImage(file)));
      const urls = uploaded.map(item => item.url).filter(Boolean);
      if (target === "main") set("imageUrl", urls[0] || "");
      else set("galleryImages", [form.galleryImages, ...urls].filter(Boolean).join(", "));
    } catch (err) { setError(err.message); }
    finally { setUploading(""); }
  }

  function galleryUrls() { return form.galleryImages.split(",").map(item => item.trim()).filter(Boolean); }
  function removeImage() {
    if (!removeTarget) return;
    if (removeTarget.type === "main") set("imageUrl", "");
    else set("galleryImages", galleryUrls().filter((_, index) => index !== removeTarget.index).join(", "));
    setRemoveTarget(null);
    setPreviewUrl("");
  }

  function leaveEditor() {
    if (!isDirty) {
      allowNavigation.current = true;
      window.location.href = "/products";
      return;
    }
    setDiscardDialogOpen(true);
  }

  function discardChanges() {
    allowNavigation.current = true;
    window.location.href = "/products";
  }

  async function submit(event) {
    event.preventDefault(); setError("");
    if (!String(form.imageUrl || "").trim()) { setError("Add one primary image before saving this product."); return; }
    setBusy(true);
    const seller = getSession();
    if (!seller?.id) { setBusy(false); window.location.href = "/login"; return; }
    const payload = { ...form, categoryId: Number(form.categoryId), price: Number(form.price), compareAtPrice: form.compareAtPrice ? Number(form.compareAtPrice) : null, packingQuantity: Number(form.packingQuantity) || 1, galleryImages: form.galleryImages.split(",").map(item => item.trim()).filter(Boolean), keywords: form.keywords.split(",").map(item => item.trim()).filter(Boolean), sizeQuantities: Object.fromEntries(form.sizes.map(size => [size, Number(form.quantities[size]) || 0])) };
    delete payload.quantities;
    const saveController = new AbortController();
    const timeoutId = window.setTimeout(() => saveController.abort(), 30000);
    try {
      await apiFetch(editing ? `/sellers/${seller.id}/products/${productId}` : `/sellers/${seller.id}/products`, {
        method: editing ? "PUT" : "POST",
        body: JSON.stringify(payload),
        signal: saveController.signal
      });
      allowNavigation.current = true;
      window.location.assign("/products");
    } catch (err) {
      setError(err.name === "AbortError" ? "Saving took too long. Please check the API and try again." : err.message || "Could not save this product. Please try again.");
    } finally {
      window.clearTimeout(timeoutId);
      setBusy(false);
    }
  }

  const currentPrice = Number(form.price || 0);
  const originalPrice = Number(form.compareAtPrice || 0);
  const productDiscountPercent = discountPercent(currentPrice, originalPrice);
  const productDiscountAmount = productDiscountPercent ? originalPrice - currentPrice : 0;
  const productPayout = getPayoutBreakdown(currentPrice);

  if (loading) return <SellerShell active="products"><div className="loading-state">Loading product...</div></SellerShell>;

  return <SellerShell active="products"><header className="page-header"><div><p className="eyebrow">CATALOG / {editing ? "EDIT" : "NEW"}</p><h1>{editing ? "Edit product" : "Add a product"}</h1><p className="muted">Keep every product detail and inventory quantity accurate.</p></div><button className="button ghost" type="button" onClick={leaveEditor}>Back to products</button></header>{error && <p className="form-error page-error">{error}</p>}
    <form className="product-form" onSubmit={submit}><FormSection title="Product details" detail="The public information customers will see."><div className="form-grid"><label className="span-2">Product name<input required value={form.name} onChange={event => set("name", event.target.value)} /></label><label>Category<FlexSelect value={form.categoryId} onChange={event => set("categoryId", event.target.value)}>{categories.map(([id, name]) => <option value={id} key={id}>{name}</option>)}</FlexSelect></label><label>Sub-category<input value={form.subCategoryName} onChange={event => set("subCategoryName", event.target.value)} /></label><div className="price-fields span-2"><label>Price (INR)<input required type="number" min="1" value={form.price} onChange={event => set("price", event.target.value)} /></label><label>Compare-at price<input type="number" min="0" value={form.compareAtPrice} onChange={event => set("compareAtPrice", event.target.value)} /></label><div className={`discount-preview ${productDiscountPercent ? "has-discount" : ""}`} aria-live="polite"><span>Discount</span>{productDiscountPercent ? <><strong>{productDiscountPercent}% OFF</strong><small>Customer saves ₹{productDiscountAmount.toLocaleString("en-IN")}</small></> : <small>Set a higher compare-at price to show a discount.</small>}</div><div className="payout-preview" aria-live="polite"><div className="payout-heading"><span>Estimated seller earning</span><strong>{currentPrice ? money(productPayout.earnings) : "Enter a selling price"}</strong></div>{currentPrice ? <div className="payout-details"><span>FLEX commission ({FEE_POLICY.flexCommissionRate * 100}%) <b>-{money(productPayout.commission)}</b></span><span>Payment fee ({FEE_POLICY.paymentFeeRate * 100}%) <b>-{money(productPayout.paymentFee)}</b></span><span>Tax on fees ({FEE_POLICY.feeTaxRate * 100}%) <b>-{money(productPayout.taxOnFees)}</b></span></div> : null}<small>Estimated from the selling price. Final payout is confirmed after the order is completed.</small></div></div><label>Color<FlexSelect value={form.color} onChange={event => set("color", event.target.value)}>{form.color && !colorOptions.includes(form.color) && <option value={form.color}>{form.color}</option>}{colorOptions.map(option => <option value={option} key={option}>{option}</option>)}</FlexSelect></label><label>Badge<FlexSelect value={form.badge} onChange={event => set("badge", event.target.value)}>{form.badge && !badgeOptions.includes(form.badge) && <option value={form.badge}>{form.badge}</option>}{badgeOptions.map(option => <option value={option} key={option}>{option || "No badge"}</option>)}</FlexSelect></label><label className="span-2">Short description<textarea required rows="3" value={form.description} onChange={event => set("description", event.target.value)} /></label><label className="span-2">Long description<textarea rows="4" value={form.longDescription} onChange={event => set("longDescription", event.target.value)} /></label></div></FormSection>
      <FormSection title="Variants and inventory" detail="Stock quantity is calculated from the selected sizes."><div className="variant-grid"><div><p className="field-title">Available sizes</p><div className="size-options">{sizeOptions.map(size => <label className={`size-option ${form.sizes.includes(size) ? "selected" : ""}`} key={size}><input type="checkbox" checked={form.sizes.includes(size)} onChange={() => toggleSize(size)} />{size}</label>)}</div></div><div className="quantity-list">{form.sizes.map(size => <label key={size}>{size} quantity<input type="number" min="0" value={form.quantities[size] ?? ""} onChange={event => setQuantity(size, event.target.value)} placeholder="0" /></label>)}</div></div></FormSection>
      <FormSection title="Images and search" detail="Add one primary image. Gallery images are optional and can be uploaded from your device or camera."><div className="form-grid"><div className="upload-grid span-2"><div className="upload-box"><div><strong>Primary image</strong><span className="optional">One image is required to save the product</span></div><label className="button secondary upload-button">{uploading === "main" ? "Uploading..." : form.imageUrl ? "Replace image" : "Upload image"}<input type="file" accept="image/*" capture="environment" onChange={event => { uploadFiles(event.target.files, "main"); event.target.value = ""; }} disabled={Boolean(uploading)} /></label>{form.imageUrl ? <div className="media-item"><button className="media-preview-button" type="button" onClick={() => setPreviewUrl(form.imageUrl)} aria-label="Open primary image"><img className="upload-preview" src={form.imageUrl} alt="Primary product preview" /></button><button className="image-remove" type="button" onClick={() => setRemoveTarget({ type: "main", url: form.imageUrl })}>Remove image</button></div> : <p className="upload-empty">No primary image added yet.</p>}</div><div className="upload-box"><div><strong>Gallery images</strong><span className="optional">Optional product photos</span></div><label className="button secondary upload-button">{uploading === "gallery" ? "Uploading..." : "Upload photos"}<input type="file" accept="image/*" capture="environment" multiple onChange={event => { uploadFiles(event.target.files, "gallery"); event.target.value = ""; }} disabled={Boolean(uploading)} /></label>{galleryUrls().length ? <div className="gallery-preview">{galleryUrls().map((url, index) => <div className="media-item" key={`${url}-${index}`}><button className="media-preview-button" type="button" onClick={() => setPreviewUrl(url)} aria-label={`Open gallery image ${index + 1}`}><img className="upload-preview" src={url} alt={`Gallery preview ${index + 1}`} /></button><button className="image-remove" type="button" onClick={() => setRemoveTarget({ type: "gallery", index, url })}>Remove</button></div>)}</div> : <p className="upload-empty">No gallery images added yet.</p>}</div></div><label className="span-2">Search keywords <span className="optional">comma separated, maximum 5</span><input value={form.keywords} onChange={event => set("keywords", event.target.value)} /></label></div></FormSection>
      <FormSection title="Product information" detail="Helpful details for product pages and compliance information."><div className="form-grid"><label>Gender<FlexSelect value={form.gender} onChange={event => set("gender", event.target.value)}><option>Men</option><option>Women</option><option>Unisex</option></FlexSelect></label><label>Fit<FlexSelect value={form.fit} onChange={event => set("fit", event.target.value)}><option>Regular</option><option>Oversized</option><option>Slim</option><option>Relaxed</option></FlexSelect></label><label>Material<FlexSelect value={form.material} onChange={event => set("material", event.target.value)}>{form.material && !materialOptions.includes(form.material) && <option value={form.material}>{form.material}</option>}{materialOptions.map(option => <option value={option} key={option}>{option}</option>)}</FlexSelect></label><label>Style<FlexSelect value={form.style} onChange={event => set("style", event.target.value)}>{form.style && !styleOptions.includes(form.style) && <option value={form.style}>{form.style}</option>}{styleOptions.map(option => <option value={option} key={option}>{option}</option>)}</FlexSelect></label><label>Season<FlexSelect value={form.season} onChange={event => set("season", event.target.value)}><option>Summer</option><option>Winter</option><option>AllSeason</option></FlexSelect></label><label>Fabric care<FlexSelect value={form.fabricCare} onChange={event => set("fabricCare", event.target.value)}>{form.fabricCare && !fabricCareOptions.some(([value]) => value === form.fabricCare) && <option value={form.fabricCare}>{form.fabricCare}</option>}{fabricCareOptions.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</FlexSelect></label><label>Generic name<input value={form.genericName} onChange={event => set("genericName", event.target.value)} /></label><label>Weight<input value={form.weight} onChange={event => set("weight", event.target.value)} /></label><label className="span-2">Manufacture details<input value={form.manufactureDetails} onChange={event => set("manufactureDetails", event.target.value)} /></label><label className="span-2">Packer details<input value={form.packerDetails} onChange={event => set("packerDetails", event.target.value)} /></label></div></FormSection>
      <div className="form-actions"><div>{error && <p className="form-error">{error}</p>}</div><button className="button primary" disabled={busy || Boolean(uploading)}>{uploading ? "Uploading image..." : busy ? "Saving..." : editing ? "Save changes" : "Publish product"}</button></div>
    </form>{discardDialogOpen && <div className="dialog-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setDiscardDialogOpen(false); }}><div className="confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="discard-product-title" aria-describedby="discard-product-description"><p className="eyebrow">UNSAVED PRODUCT</p><h2 id="discard-product-title">Leave without saving?</h2><p className="muted" id="discard-product-description">Your {editing ? "product changes" : "new product"} have not been saved. Choose continue editing to keep working, or discard changes to return to your products.</p><div className="dialog-actions"><button className="button ghost" type="button" onClick={() => setDiscardDialogOpen(false)}>Continue editing</button><button className="button danger-button" type="button" onClick={discardChanges}>Discard changes</button></div></div></div>}{removeTarget && <div className="dialog-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setRemoveTarget(null); }}><div className="confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="remove-image-title"><p className="eyebrow">IMAGE MANAGEMENT</p><h2 id="remove-image-title">Remove this image?</h2><p className="muted">This image will be removed from the product when you save your changes.</p><div className="dialog-actions"><button className="button ghost" type="button" onClick={() => setRemoveTarget(null)}>Keep image</button><button className="button danger-button" type="button" onClick={removeImage}>Remove image</button></div></div></div>}{previewUrl && <div className="image-lightbox" role="dialog" aria-modal="true" aria-label="Full screen product image" onMouseDown={event => { if (event.target === event.currentTarget) setPreviewUrl(""); }}><button className="lightbox-close" type="button" onClick={() => setPreviewUrl("")} aria-label="Close image preview">x</button><img src={previewUrl} alt="Full screen product preview" /></div>}</SellerShell>;
}

function FormSection({ title, detail, children }) { return <section className="form-section product-section"><div className="section-heading"><div><h2>{title}</h2><p className="muted">{detail}</p></div></div>{children}</section>; }
