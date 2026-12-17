"use client";

import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import { apiFetch, date, dateTime, getSession, money, shortId } from "../lib/api";

export function PageHeader({ eyebrow, title, detail, action }) {
  return <header className="page-header"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="muted">{detail}</p></div>{action}</header>;
}

export function PageActions({ children }) {
  return <div className="page-actions">{children}</div>;
}

export function ExportButton({ filename = "flex-admin-report", reportData, loadFullReport }) {
  const [open, setOpen] = useState(false);
  const [printMode, setPrintMode] = useState(null);
  const [printReport, setPrintReport] = useState(null);
  const [busy, setBusy] = useState(false);
  const menuRef = useRef(null);
  const reportTitle = humanizeReportTitle(filename);

  useEffect(() => {
    if (!open) return undefined;
    function closeMenu(event) {
      if (event.type === "keydown" && event.key !== "Escape") return;
      if (event.type === "mousedown" && menuRef.current?.contains(event.target)) return;
      setOpen(false);
    }
    document.addEventListener("mousedown", closeMenu);
    document.addEventListener("keydown", closeMenu);
    return () => {
      document.removeEventListener("mousedown", closeMenu);
      document.removeEventListener("keydown", closeMenu);
    };
  }, [open]);

  async function generatePdf(mode) {
    setOpen(false);
    setBusy(true);
    try {
      const fullReport = mode === "full" && loadFullReport ? await loadFullReport() : reportData;
      setPrintReport(fullReport);
      setPrintMode(mode);
      const previousTitle = document.title;
      document.title = filename;
      document.body.classList.remove("pdf-full");
      if (mode === "full") document.body.classList.add("pdf-full");
      window.setTimeout(async () => {
        await waitForReportImages();
        window.print();
        window.setTimeout(() => {
          document.body.classList.remove("pdf-full");
          document.title = previousTitle;
          setPrintMode(null);
          setPrintReport(null);
        }, 300);
      }, 80);
    } catch (error) {
      window.alert(error.message || "Unable to prepare the PDF report.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div className="export-menu print-hide" ref={menuRef}>
      <button className="button secondary export-button" type="button" onClick={() => setOpen(value => !value)} aria-expanded={open} aria-haspopup="menu" title="Choose a PDF report format" disabled={busy}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 8V3h10v5M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5h-2M7 14h10v7H7zM18 12h.01" /></svg>
        Generate PDF
        <svg className="export-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5" /></svg>
      </button>
      {open && <div className="export-menu-panel" role="menu">
        <button className="export-menu-item" type="button" role="menuitem" onClick={() => generatePdf("summary")} disabled={busy}>
          <strong>Summary records</strong>
          <span>Print the current page and visible records.</span>
        </button>
        <button className="export-menu-item" type="button" role="menuitem" onClick={() => generatePdf("full")} disabled={busy}>
          <strong>{busy ? "Preparing detailed report..." : "Full detailed report"}</strong>
          <span>Include complete fields, linked records, totals, and history.</span>
        </button>
      </div>}
    </div>
    {printMode === "full" && <FullPdfReport title={reportTitle} data={printReport} />}
  </>;
}

function humanizeReportTitle(value) {
  return value.replace(/^flex-/, "").replaceAll("-", " ").replace(/\b\w/g, character => character.toUpperCase());
}

function isReportObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function reportLabel(value) {
  return value.replace(/([a-z])([A-Z])/g, "$1 $2").replaceAll("_", " ").replaceAll("-", " ").replace(/\b\w/g, character => character.toUpperCase());
}

function reportText(value) {
  if (value === null || value === undefined || value === "") return "-";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.map(item => reportText(item)).join(", ");
  if (isReportObject(value)) return Object.entries(value).map(([key, item]) => `${reportLabel(key)}: ${reportText(item)}`).join(" | ");
  return String(value);
}

const reportImageKeys = new Set(["image", "imageUrl", "storeLogoUrl", "profileImageUrl", "avatarUrl", "thumbnailUrl"]);

function isReportImageKey(key) {
  return reportImageKeys.has(key) || key.toLowerCase().includes("image");
}

function getReportImage(value) {
  if (!isReportObject(value)) return "";
  for (const key of reportImageKeys) {
    if (typeof value[key] === "string" && value[key]) return value[key];
  }
  return "";
}

function reportRecordTitle(value, index) {
  return value.name || value.product?.name || value.storeName || value.sellerName || value.orderNumber || value.requestNumber || value.ticketNumber || value.rewardTitle || value.customer?.name || value.customer || value.subject || value.id || `Record ${index + 1}`;
}

function ReportImage({ src, alt }) {
  const [failed, setFailed] = useState(false);
  return <div className="pdf-report-image-frame">{src && !failed ? <img className="pdf-report-image" src={src} alt={alt || ""} loading="eager" decoding="sync" onError={() => setFailed(true)} /> : <span className="pdf-report-image-placeholder">FLEX</span>}</div>;
}

function ReportImageGallery({ label, values }) {
  return <section className="pdf-report-section"><h2>{reportLabel(label)}</h2><div className="pdf-report-gallery">{values.map((src, index) => <ReportImage key={`${src}-${index}`} src={src} alt={`${reportLabel(label)} ${index + 1}`} />)}</div></section>;
}

function ReportRecord({ value, index, pagePerRecord = false }) {
  const image = getReportImage(value) || getReportImage(value.product) || getReportImage(value.seller) || getReportImage(value.customer);
  const title = reportRecordTitle(value, index);
  const meta = [value.id && `ID ${value.id}`, value.status, value.orderDate || value.createdAt].filter(Boolean).map(item => reportText(item)).join(" | ");
  return <article className={`pdf-report-record ${pagePerRecord ? "pdf-report-record-page" : ""}`}><header className="pdf-report-record-header">{(image || value.name || value.product || value.storeName || value.customer) && <ReportImage src={image} alt={title} />}<div><h3>{title}</h3>{meta && <p>{meta}</p>}</div></header><div className="pdf-report-fields">{Object.entries(value).map(([key, item]) => {
    if (isReportImageKey(key)) return Array.isArray(item) && item.every(image => typeof image === "string") ? <ReportImageGallery key={key} label={key} values={item} /> : null;
    if (isReportObject(item) || Array.isArray(item)) return <ReportNode key={key} label={key} value={item} />;
    return <div className="pdf-report-field" key={key}><span>{reportLabel(key)}</span><strong>{reportText(item)}</strong></div>;
  })}</div></article>;
}

function ReportNode({ label, value, root = false, pagePerRecord = false }) {
  if (Array.isArray(value)) {
    if (!value.length) return <section className="pdf-report-section"><h2>{reportLabel(label || "Records")}</h2><p className="pdf-report-empty">No records.</p></section>;
    if (value.every(item => typeof item === "string") && label && /image|photo|gallery/i.test(label)) return <ReportImageGallery label={label} values={value} />;
    if (value.every(isReportObject)) return <section className="pdf-report-section">{!pagePerRecord && <h2>{reportLabel(label || "Records")} <small className="pdf-report-count">{value.length}</small></h2>}{value.map((item, index) => <ReportRecord key={item.id || item.orderId || item.ticketNumber || index} value={item} index={index} pagePerRecord={pagePerRecord} />)}</section>;
    return <section className="pdf-report-section"><h2>{reportLabel(label || "Values")}</h2><p className="pdf-report-copy">{reportText(value)}</p></section>;
  }

  if (isReportObject(value)) {
    const image = getReportImage(value);
    return <section className="pdf-report-section">{!root && <div className="pdf-report-subheader">{image && <ReportImage src={image} alt={label} />}<h2>{reportLabel(label)}</h2></div>}<div className="pdf-report-fields">{Object.entries(value).map(([key, item]) => {
      if (isReportImageKey(key)) return Array.isArray(item) && item.every(image => typeof image === "string") ? <ReportImageGallery key={key} label={key} values={item} /> : null;
      if (isReportObject(item) || Array.isArray(item)) return <ReportNode key={key} label={key} value={item} pagePerRecord={root && key === "records"} />;
      return <div className="pdf-report-field" key={key}><span>{reportLabel(key)}</span><strong>{reportText(item)}</strong></div>;
    })}</div></section>;
  }

  return <p className="pdf-report-copy">{reportText(value)}</p>;
}

async function waitForReportImages() {
  const images = [...document.querySelectorAll(".pdf-report img")];
  if (!images.length) return;
  await Promise.race([
    Promise.all(images.map(image => image.complete ? Promise.resolve() : new Promise(resolve => {
      image.addEventListener("load", resolve, { once: true });
      image.addEventListener("error", resolve, { once: true });
    }))),
    new Promise(resolve => window.setTimeout(resolve, 2500))
  ]);
}

function FullPdfReport({ title, data }) {
  if (typeof document === "undefined") return null;
  return createPortal(<article className="pdf-report print-only"><header className="pdf-report-header"><div><p className="eyebrow">FLEX ADMIN CONSOLE</p><h1>{title}</h1><p>Full detailed administrative report</p></div><time>{new Date().toLocaleString("en-IN")}</time></header><ReportNode value={data ?? { message: "No report data available." }} root /><footer className="pdf-report-footer">Generated from FLEX Admin Console. This report contains the records available to the signed-in administrator.</footer></article>, document.body);
}

export async function fetchFullRecords(path, records, getId) {
  const rows = Array.isArray(records) ? records : [];
  const details = await Promise.all(rows.map(record => apiFetch(`${path}/${getId(record)}`)));
  return { records: details };
}

export function useAdminData(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let mounted = true;
    if (!getSession()?.token) {
      if (typeof window !== "undefined" && window.location.pathname !== "/login") window.location.replace("/login");
      return () => { mounted = false; };
    }
    apiFetch(path)
      .then(value => mounted && setData(value))
      .catch(err => {
        if (mounted && err.message !== "Please sign in again to continue.") setError(err.message);
      });
    return () => { mounted = false; };
  }, [path]);
  return { data, error };
}

export function AsyncState({ data, error, children, empty = "No records found." }) {
  if (error) return <div className="message error">{error}</div>;
  if (!data) return <div className="loading-state">Loading secure data...</div>;
  if (Array.isArray(data) && data.length === 0) return <div className="empty-state"><div className="empty-icon">OK</div><h3>{empty}</h3></div>;
  return children;
}

export function ConfirmDialog({ open, eyebrow = "CONFIRM ACTION", title, detail, message, confirmLabel = "Confirm", cancelLabel = "Cancel", danger = false, busy = false, onCancel, onConfirm }) {
  const isOpen = open !== undefined ? Boolean(open) : true;
  const description = detail || message;
  const dialogRef = useRef(null);
  const cancelRef = useRef(null);
  const previousFocusRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    previousFocusRef.current = document.activeElement;
    const focusTimer = window.setTimeout(() => cancelRef.current?.focus(), 0);

    const handleKeyDown = event => {
      if (event.key === "Escape" && !busy) {
        event.preventDefault();
        onCancel();
        return;
      }

      if (event.key !== "Tab") return;
      const focusable = dialogRef.current?.querySelectorAll("button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled])");
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", handleKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [isOpen, busy, onCancel]);

  if (!isOpen) return null;

  return <div className="dialog-backdrop" role="presentation" style={{ zIndex: 10000 }} onMouseDown={event => { if (event.target === event.currentTarget && !busy) onCancel(); }}>
    <section ref={dialogRef} className="dialog confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-dialog-title" aria-describedby="confirm-dialog-detail">
      <div className={`confirm-dialog-mark ${danger ? "danger" : ""}`} aria-hidden="true">!</div>
      <p className="eyebrow">{eyebrow}</p>
      <h2 id="confirm-dialog-title">{title}</h2>
      <p id="confirm-dialog-detail" className="muted">{description}</p>
      <div className="dialog-actions">
        <button ref={cancelRef} className="button secondary" type="button" onClick={onCancel} disabled={busy}>{cancelLabel || "Cancel"}</button>
        <button className={`button ${danger ? "danger" : "primary"}`} type="button" onClick={onConfirm} disabled={busy}>{busy ? "Working..." : confirmLabel}</button>
      </div>
    </section>
  </div>;
}

export function Status({ value }) {
  const tone = value?.toLowerCase().replaceAll(" ", "-") || "unknown";
  return <span className={`status ${tone}`}>{value || "Unknown"}</span>;
}

export function SearchBox({ value, onChange, placeholder = "Search records" }) {
  return <label className="search-box"><span aria-hidden="true">⌕</span><input value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} aria-label={placeholder} /></label>;
}

export function Money({ value, className = "" }) {
  const formatted = money(value);
  const negative = formatted.startsWith("-");
  const amount = formatted.replace(/^-?\u20B9/, "");
  return <span className={`money-value ${className}`.trim()}>{negative ? "-" : ""}<i className="money-currency-symbol">{"\u20B9"}</i>{amount}</span>;
}

export function DetailFields({ items }) {
  return <dl className="detail-list">{items.map(({ label, value, className = "" }) => <div className={className} key={label}><dt>{label}</dt><dd>{value ?? "-"}</dd></div>)}</dl>;
}

export function OrderTable({ orders, compact = false }) {
  return <div className="table-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Seller</th><th>Product</th><th>Amount</th><th>Status</th><th>Placed</th></tr></thead><tbody>{orders.map(order => {
    const productName = order.products?.[0] || "Product unavailable";
    const productImage = order.productImages?.[0] || "";
    return <tr key={order.id}><td><a className="table-link" href={`/orders/${order.id}`}><strong>{order.orderNumber}</strong></a><small className="table-subtext">{order.itemCount} item{order.itemCount === 1 ? "" : "s"}</small></td><td><strong>{order.customer}</strong><small className="table-subtext">{order.customerEmail}</small></td><td>{order.sellers?.join(", ") || "Unassigned"}</td><td><div className="order-product-cell">{productImage ? <img className="order-product-thumb" src={productImage} alt="" loading="lazy" /> : <span className="order-product-thumb order-product-thumb-placeholder" aria-hidden="true">FLEX</span>}<span className="order-product-copy"><span className="truncate" title={order.products?.join(", ")}>{productName}{order.products?.length > 1 ? ` +${order.products.length - 1}` : ""}</span><small className="table-subtext">{order.itemCount} item{order.itemCount === 1 ? "" : "s"}</small></span></div></td><td><strong><Money value={order.totalAmount} /></strong></td><td><Status value={order.status} /></td><td>{date(order.orderDate)}</td></tr>;
  })}</tbody></table></div>;
}

export { date, dateTime, money, shortId };
