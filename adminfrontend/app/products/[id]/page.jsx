"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import AdminShell from "../../../components/AdminShell";
import { AsyncState, DetailFields, ExportButton, Money, PageActions, PageHeader, Status, dateTime, useAdminData } from "../../../components/AdminUI";

export default function ProductDetailPage() {
  const { id } = useParams();
  const [returnQuery, setReturnQuery] = useState("");
  const { data, error } = useAdminData(id ? `/admin/products/${id}` : "/admin/products/0");
  const product = data?.product;

  useEffect(() => {
    setReturnQuery(window.location.search.replace(/^\?/, ""));
  }, []);

  const productsHref = returnQuery ? `/products?${returnQuery}` : "/products";
  const editHref = returnQuery ? `/products/${id}/edit?${returnQuery}` : `/products/${id}/edit`;

  return <AdminShell active="products">
    <PageHeader eyebrow="PRODUCT DETAIL" title={product?.name || "Product detail"} detail="The complete catalog, seller, inventory, sales, and review record for this product." action={<PageActions><ExportButton filename="flex-product-detail" reportData={data} /><Link className="button primary" href={editHref}>Edit product</Link><Link className="button secondary" href={productsHref}>Back to products</Link></PageActions>} />
    <AsyncState data={data} error={error}>
      {data && product && <>
        <div className="detail-hero">
          <div className="detail-hero-main">{product.imageUrl ? <img className="detail-hero-image" src={product.imageUrl} alt="" /> : <span className="detail-hero-avatar">P</span>}<div><p className="eyebrow">PRODUCT ID {product.id} - {product.categoryName}</p><h2>{product.name}</h2><p>{product.description || "No short description provided."}</p></div></div>
          <div className="detail-hero-aside"><Status value={product.status || (product.isActive ? "Published" : "Archived")} /><strong><Money value={product.price} /></strong><span className="muted">{product.stockQuantity} units in stock</span></div>
        </div>
        <div className="detail-top"><div><span className="eyebrow">UNITS SOLD</span><strong>{data.unitsSold}</strong></div><div><span className="eyebrow">SALES VALUE</span><strong><Money value={data.revenue} /></strong></div><div><span className="eyebrow">ORDERS</span><strong>{data.orderCount}</strong></div><div><span className="eyebrow">RATING</span><strong>{product.rating || 0} / 5</strong></div></div>
        <div className="detail-grid detail-grid-wide">
          <section className="content-section detail-section"><div className="section-heading"><div><p className="eyebrow">CATALOG PROFILE</p><h2>Product information</h2></div></div><DetailFields items={[{ label: "Category", value: product.categoryName }, { label: "Subcategory", value: product.subCategoryName || "-" }, { label: "Gender", value: product.gender }, { label: "Color", value: product.color }, { label: "Material", value: product.material || "-" }, { label: "Style", value: product.style || "-" }, { label: "Fit", value: product.fit || "-" }, { label: "Season", value: product.season || "-" }, { label: "Fabric care", value: product.fabricCare || "-" }, { label: "Badge", value: product.badge || "-" }, { label: "Keywords", value: product.keywords?.join(", ") || "-" }, { label: "Slug", value: product.slug || "-" }, { label: "Sort order", value: product.sortOrder ?? 0 }, { label: "Created", value: dateTime(product.createdAt) }]} /></section>
          <section className="content-section detail-section"><div className="section-heading"><div><p className="eyebrow">SELLER</p><h2>{product.seller?.storeName || "Unassigned"}</h2></div>{product.sellerId && <Link className="table-link" href={`/sellers/${product.sellerId}`}>View seller</Link>}</div><DetailFields items={[{ label: "Seller name", value: product.seller?.sellerName || "-" }, { label: "Store location", value: [product.seller?.city, product.seller?.state].filter(Boolean).join(", ") || "-" }, { label: "Seller rating", value: product.seller ? `${product.seller.rating || 0} / 5` : "-" }, { label: "Published status", value: <Status value={product.isActive ? "Active" : "Archived"} /> }]} /></section>
        </div>
        <div className="detail-grid detail-grid-wide">
          <section className="content-section detail-section"><div className="section-heading"><div><p className="eyebrow">DESCRIPTION</p><h2>Long description</h2></div></div><p className="detail-copy">{product.longDescription || product.description || "No long description provided."}</p></section>
          <section className="content-section detail-section"><div className="section-heading"><div><p className="eyebrow">INVENTORY</p><h2>Stock position</h2></div></div><DetailFields items={[{ label: "Available stock", value: product.stockQuantity }, { label: "Size quantities", value: Object.entries(product.sizeQuantities || {}).map(([size, quantity]) => `${size}: ${quantity}`).join(" - ") || "Not split by size" }, { label: "Compare at", value: product.compareAtPrice ? <Money value={product.compareAtPrice} /> : "-" }, { label: "Product status", value: <Status value={product.status || "Published"} /> }]} /></section>
        </div>
        <section className="content-section detail-section"><div className="section-heading"><div><p className="eyebrow">COMPLIANCE & PACKAGING</p><h2>Product information</h2></div></div><DetailFields items={[{ label: "Generic name", value: product.productInformation?.genericName }, { label: "Manufactured by", value: product.productInformation?.manufactureDetails }, { label: "Packed by", value: product.productInformation?.packerDetails }, { label: "Pack of", value: product.productInformation?.packingQuantity ? `${product.productInformation.packingQuantity} item${product.productInformation.packingQuantity === 1 ? "" : "s"}` : "-" }, { label: "Item weight", value: product.productInformation?.weight }]} /></section>
        <section className="content-section detail-section"><div className="section-heading"><div><p className="eyebrow">MEDIA</p><h2>Product gallery</h2></div></div>{product.imageUrl || product.galleryImages?.length ? <div className="detail-media-grid">{[product.imageUrl, ...(product.galleryImages || [])].filter(Boolean).map((image, index) => <div className="detail-media-item" key={`${image}-${index}`}><img src={image} alt={`${product.name} image ${index + 1}`} /><span>{index === 0 ? "Primary image" : `Gallery image ${index}`}</span></div>)}</div> : <p className="muted">No product images have been uploaded.</p>}</section>
        <section className="content-section detail-section"><div className="section-heading"><div><p className="eyebrow">SALES HISTORY</p><h2>Orders containing this product</h2></div></div>{data.orders?.length ? <div className="table-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Quantity</th><th>Unit price</th><th>Total</th><th>Status</th><th>Placed</th></tr></thead><tbody>{data.orders.map(order => <tr key={`${order.orderId}-${order.quantity}-${order.orderDate}`}><td><Link className="table-link" href={`/orders/${order.orderId}`}><strong>{order.orderNumber}</strong></Link></td><td>{order.customer}<small className="table-subtext">{order.customerEmail}</small></td><td>{order.quantity}</td><td><Money value={order.unitPrice} /></td><td><strong><Money value={order.total} /></strong></td><td><Status value={order.status} /></td><td>{dateTime(order.orderDate)}</td></tr>)}</tbody></table></div> : <p className="muted">No orders have included this product yet.</p>}</section>
        <section className="content-section detail-section"><div className="section-heading"><div><p className="eyebrow">CUSTOMER FEEDBACK</p><h2>Reviews</h2></div></div>{data.reviews?.length ? <div className="table-wrap"><table><thead><tr><th>Customer</th><th>Rating</th><th>Comment</th><th>Purchase</th><th>Created</th></tr></thead><tbody>{data.reviews.map(review => <tr key={review.id}><td><strong>{review.customer}</strong><small className="table-subtext">{review.customerEmail}</small></td><td><strong>{review.rating} / 5</strong></td><td>{review.comment || "No comment"}</td><td>{review.isVerifiedPurchase ? <Status value="Verified" /> : "Unverified"}</td><td>{dateTime(review.createdAt)}</td></tr>)}</tbody></table></div> : <p className="muted">No active customer reviews for this product.</p>}</section>
      </>}
    </AsyncState>
  </AdminShell>;
}
