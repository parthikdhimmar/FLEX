"use client";

import Link from "next/link";
import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import SellerShell from "./SellerShell";
import { apiFetch, dateTime, getSession, money } from "../lib/api";

export function SellerExportButton({ filename = "flex-seller-report", reportData, loadFullReport }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState(null);
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState(false);
  const menuRef = useRef(null);
  const title = humanize(filename);

  useEffect(() => {
    if (!open) return undefined;
    function close(event) {
      if (event.type === "keydown" && event.key !== "Escape") return;
      if (event.type === "mousedown" && menuRef.current?.contains(event.target)) return;
      setOpen(false);
    }
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  async function print(modeName) {
    setOpen(false);
    setBusy(true);
    try {
      const data = modeName === "full" && loadFullReport ? await loadFullReport() : reportData;
      setReport(data);
      setMode(modeName);
      const previousTitle = document.title;
      document.title = filename;
      document.body.classList.toggle("seller-pdf-full", modeName === "full");
      window.setTimeout(async () => {
        await waitForSellerImages();
        window.print();
        window.setTimeout(() => {
          document.body.classList.remove("seller-pdf-full");
          document.title = previousTitle;
          setMode(null);
          setReport(null);
        }, 300);
      }, 80);
    } catch (error) {
      window.alert(error.message || "Unable to prepare the seller PDF report.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div className="seller-export-menu print-hide" ref={menuRef}>
      <button className="button secondary seller-export-button" type="button" onClick={() => setOpen(value => !value)} disabled={busy} aria-expanded={open} aria-haspopup="menu" title="Choose a seller report format">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 8V3h10v5M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5h-2M7 14h10v7H7zM18 12h.01" /></svg>
        Generate PDF
        <svg className="seller-export-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5" /></svg>
      </button>
      {open && <div className="seller-export-panel" role="menu">
        <button className="seller-export-item" type="button" role="menuitem" onClick={() => print("summary")} disabled={busy}>
          <strong>Summary records</strong>
          <span>Print this seller page and its visible records.</span>
        </button>
        <button className="seller-export-item" type="button" role="menuitem" onClick={() => print("full")} disabled={busy}>
          <strong>{busy ? "Preparing detailed report..." : "Full detailed report"}</strong>
          <span>Include seller-owned fields, history, totals, and images.</span>
        </button>
      </div>}
    </div>
    {mode && <SellerPdfReport title={title} data={report} />}
  </>;
}

export function SellerDetailPage({ active, eyebrow, title, detail, backHref, reportData, imageUrl, status, children, actions, titleClassName = "" }) {
  return <SellerShell active={active}>
    <header className="seller-detail-heading">
      <div>
        <Link className="seller-back-link print-hide" href={backHref}>Back to {humanize(active)}</Link>
        <p className="eyebrow">{eyebrow}</p>
        <h1 className={titleClassName}>{title}</h1>
        <p className="muted">{detail}</p>
      </div>
      <div className="seller-detail-actions print-hide">
        {actions}
        <SellerExportButton filename={`flex-${active}-detail`} reportData={reportData} />
      </div>
    </header>
    <section className="seller-detail-hero">
      <div className="seller-detail-identity">
        <SellerImage src={imageUrl} alt={title} size="large" />
        <div>
          <p className="eyebrow">SELLER STUDIO RECORD</p>
          <h2 className={titleClassName}>{title}</h2>
          {status && <span className={`status ${statusClass(status)}`}>{status}</span>}
        </div>
      </div>
      <p className="seller-detail-note">This record is limited to your store and can be shared as a formatted PDF report.</p>
    </section>
    {children}
  </SellerShell>;
}

export function SellerImage({ src, alt = "", size = "small" }) {
  const [failed, setFailed] = useState(false);
  return <div className={`seller-record-image seller-record-image-${size}`}>
    {src && !failed ? <img src={src} alt={alt} onError={() => setFailed(true)} /> : <span>FLEX</span>}
  </div>;
}

export function SellerDetailFields({ record, omit = [] }) {
  if (!record || typeof record !== "object") return null;
  return <div className="seller-detail-fields">{Object.entries(record).filter(([key]) => !omit.includes(key) && !isImageKey(key)).map(([key, value]) => {
    if (Array.isArray(value) || isObject(value)) return <section className="seller-detail-group" key={key}><div className="seller-detail-group-heading"><p className="eyebrow">{label(key)}</p><h3>{label(key)}</h3></div><SellerDetailValue value={value} /></section>;
    return <div className="seller-detail-field" key={key}><span>{label(key)}</span><strong>{display(value, key)}</strong></div>;
  })}</div>;
}

function SellerDetailValue({ value }) {
  if (Array.isArray(value)) {
    if (!value.length) return <p className="seller-detail-empty">No records.</p>;
    return <div className="seller-detail-list">{value.map((item, index) => isObject(item) ? <article className="seller-detail-list-item" key={item.id || item.orderId || item.productId || index}><SellerDetailFields record={item} /></article> : <p key={`${item}-${index}`} className="seller-detail-copy">{display(item)}</p>)}</div>;
  }
  return <SellerDetailFields record={value} />;
}

export function sellerStatusClass(value) {
  return statusClass(value);
}

export async function fetchSellerDetails(path, records, getId) {
  const rows = Array.isArray(records) ? records : [];
  const details = await Promise.all(rows.map(record => apiFetch(`${path}/${getId(record)}`)));
  return { records: details };
}

export async function fetchSellerSession() {
  const seller = getSession();
  if (!seller?.id) throw new Error("Seller session is not available.");
  return seller;
}

function SellerPdfReport({ title, data }) {
  if (typeof document === "undefined") return null;
  return createPortal(<article className="seller-pdf-report print-only">
    <header className="seller-pdf-header">
      <div><p className="eyebrow">FLEX SELLER STUDIO</p><h1>{title}</h1><p>Seller-owned operational report</p></div>
      <time>{new Date().toLocaleString("en-IN")}</time>
    </header>
    <SellerReportNode value={data ?? { message: "No report data available." }} root />
    <footer className="seller-pdf-footer">Generated from FLEX Seller Studio. This report contains only records available to the signed-in seller.</footer>
  </article>, document.body);
}

function SellerReportNode({ label: nodeLabel, value, root = false, pagePerRecord = false }) {
  if (Array.isArray(value)) {
    if (!value.length) return <section className="seller-pdf-section"><h2>{label(nodeLabel || "Records")}</h2><p className="seller-pdf-empty">No records.</p></section>;
    if (value.every(item => typeof item === "string") && /image|photo|gallery/i.test(nodeLabel || "")) return <SellerImageGallery label={nodeLabel} values={value} />;
    if (value.every(isObject)) return <section className="seller-pdf-section">{!pagePerRecord && <h2>{label(nodeLabel || "Records")} <small>{value.length}</small></h2>}{value.map((item, index) => <SellerReportRecord key={item.id || item.orderId || item.productId || index} value={item} index={index} pagePerRecord={pagePerRecord} />)}</section>;
    return <section className="seller-pdf-section"><h2>{label(nodeLabel || "Values")}</h2><p className="seller-pdf-copy">{display(value, nodeLabel)}</p></section>;
  }
  if (isObject(value)) return <section className="seller-pdf-section">{!root && <h2>{label(nodeLabel || "Details")}</h2>}<div className="seller-pdf-fields">{Object.entries(value).map(([key, item]) => isImageKey(key) ? <SellerReportImages key={key} name={key} value={item} /> : isObject(item) || Array.isArray(item) ? <SellerReportNode key={key} label={key} value={item} pagePerRecord={root && key === "records"} /> : <div className="seller-pdf-field" key={key}><span>{label(key)}</span><strong>{display(item, key)}</strong></div>)}</div></section>;
  return <p className="seller-pdf-copy">{display(value, nodeLabel)}</p>;
}

function SellerReportRecord({ value, index, pagePerRecord }) {
  const image = getImage(value) || getImage(value.product) || getImage(value.customer);
  const title = recordTitle(value, index);
  return <article className={`seller-pdf-record ${pagePerRecord ? "seller-pdf-record-page" : ""}`}>
    <header className="seller-pdf-record-heading"><SellerReportImage src={image} alt={title} /><div><h3>{title}</h3><p>{value.status || value.id || "Seller record"}</p></div></header>
    <div className="seller-pdf-fields">{Object.entries(value).map(([key, item]) => isImageKey(key) ? <SellerReportImages key={key} name={key} value={item} /> : isObject(item) || Array.isArray(item) ? <SellerReportNode key={key} label={key} value={item} /> : <div className="seller-pdf-field" key={key}><span>{label(key)}</span><strong>{display(item, key)}</strong></div>)}</div>
  </article>;
}

function SellerReportImages({ name, value }) {
  const values = Array.isArray(value) ? value : [value];
  const images = values.filter(item => typeof item === "string" && item);
  return images.length ? <SellerImageGallery label={name} values={images} /> : null;
}

function SellerImageGallery({ label: galleryLabel, values }) {
  return <section className="seller-pdf-section"><h2>{label(galleryLabel || "Images")}</h2><div className="seller-pdf-gallery">{values.map((src, index) => <SellerReportImage key={`${src}-${index}`} src={src} alt={`${label(galleryLabel || "Image")} ${index + 1}`} />)}</div></section>;
}

function SellerReportImage({ src, alt }) {
  const [failed, setFailed] = useState(false);
  return <div className="seller-pdf-image-frame">{src && !failed ? <img src={src} alt={alt || ""} loading="eager" decoding="sync" onError={() => setFailed(true)} /> : <span>FLEX</span>}</div>;
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isImageKey(key) {
  return /image|photo|gallery|logo|avatar/i.test(key || "");
}

function getImage(value) {
  if (!isObject(value)) return "";
  const image = Object.entries(value).find(([key, item]) => isImageKey(key) && typeof item === "string" && item);
  return image?.[1] || "";
}

function recordTitle(value, index) {
  return value.name || value.productName || value.orderNumber || value.requestNumber || value.rewardTitle || value.title || value.subject || value.id || `Record ${index + 1}`;
}

function label(value) {
  return String(value || "").replace(/([a-z])([A-Z])/g, "$1 $2").replaceAll("_", " ").replaceAll("-", " ").replace(/\b\w/g, character => character.toUpperCase());
}

function display(value, key = "") {
  if (value === null || value === undefined || value === "") return "-";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.map(item => display(item, key)).join(", ");
  if (isObject(value)) return Object.entries(value).map(([nestedKey, item]) => `${label(nestedKey)}: ${display(item, nestedKey)}`).join(" | ");
  if (isDateKey(key) && isValidDate(value)) return dateTime(value);
  return String(value);
}

function isDateKey(key) {
  return /date|time|at$/i.test(String(key || ""));
}

function isValidDate(value) {
  if (typeof value !== "string" && typeof value !== "number" && !(value instanceof Date)) return false;
  const parsed = value instanceof Date ? value : new Date(value);
  return !Number.isNaN(parsed.getTime());
}

function statusClass(value) {
  return String(value || "").toLowerCase().replaceAll(" ", "-").replaceAll("_", "-") || "published";
}

function humanize(value) {
  return String(value).replace(/^flex-/, "").replaceAll("-", " ").replace(/\b\w/g, character => character.toUpperCase());
}

async function waitForSellerImages() {
  const images = [...document.querySelectorAll(".seller-pdf-report img")];
  if (!images.length) return;
  await Promise.race([
    Promise.all(images.map(image => image.complete ? Promise.resolve() : new Promise(resolve => {
      image.addEventListener("load", resolve, { once: true });
      image.addEventListener("error", resolve, { once: true });
    }))),
    new Promise(resolve => window.setTimeout(resolve, 2500))
  ]);
}

export { money };
