"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import AdminShell from "../../components/AdminShell";
import { apiFetch } from "../../lib/api";
import { AsyncState, ConfirmDialog, ExportButton, Money, PageActions, PageHeader, SearchBox, Status, fetchFullRecords, useAdminData } from "../../components/AdminUI";
import FlexSelect from "../../components/FlexSelect";

const DEFAULT_FILTERS = {
  status: "all",
  gender: "all",
  category: "all",
  seller: "all",
  stock: "all",
  sort: "newest",
  minPrice: "",
  maxPrice: ""
};

const PRODUCT_FILTER_STORAGE_KEY = "flex-admin-product-view";

function copyDefaultFilters() {
  return { ...DEFAULT_FILTERS };
}

function readProductViewParams(params) {
  const filters = copyDefaultFilters();
  for (const field of Object.keys(filters)) {
    const value = params.get(field);
    if (value !== null) filters[field] = value;
  }
  return {
    search: params.get("q") || "",
    filters,
    filtersOpen: params.get("panel") === "1"
  };
}

function hasProductViewParams(params) {
  return ["q", "panel", ...Object.keys(DEFAULT_FILTERS)].some(key => params.has(key));
}

function readSavedProductView() {
  if (typeof window === "undefined") return null;
  const queryParams = new URLSearchParams(window.location.search);
  if (hasProductViewParams(queryParams)) return readProductViewParams(queryParams);
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(PRODUCT_FILTER_STORAGE_KEY) || "null");
    if (!saved || typeof saved !== "object") return null;
    return {
      search: typeof saved.search === "string" ? saved.search : "",
      filters: { ...copyDefaultFilters(), ...(saved.filters || {}) },
      filtersOpen: saved.filtersOpen === true
    };
  } catch {
    return null;
  }
}

function serializeProductView(search, filters, filtersOpen) {
  const params = new URLSearchParams();
  if (search.trim()) params.set("q", search.trim());
  Object.entries(filters).forEach(([field, value]) => {
    if (value !== DEFAULT_FILTERS[field] && value !== "") params.set(field, value);
  });
  if (filtersOpen) params.set("panel", "1");
  return params;
}

function FilterIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4" /></svg>;
}

function productGender(product) {
  return String(product.gender ?? product.Gender ?? "Unisex").trim() || "Unisex";
}

export default function ProductsPage() {
  const { data, error } = useAdminData("/admin/products");
  const [products, setProducts] = useState(null);
  const [search, setSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [viewHydrated, setViewHydrated] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  useEffect(() => { if (data) setProducts(data); }, [data]);

  useEffect(() => {
    const savedView = readSavedProductView();
    if (savedView) {
      setSearch(savedView.search);
      setFilters(savedView.filters);
      setFiltersOpen(savedView.filtersOpen);
    }
    setViewHydrated(true);
  }, []);

  useEffect(() => {
    if (!viewHydrated || typeof window === "undefined") return;
    const params = serializeProductView(search, filters, filtersOpen);
    const query = params.toString();
    const nextUrl = `${window.location.pathname}${query ? `?${query}` : ""}`;
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      window.history.replaceState(window.history.state, "", nextUrl);
    }

    const hasSavedState = search.trim() || Object.entries(filters).some(([field, value]) => value !== DEFAULT_FILTERS[field]);
    if (hasSavedState) {
      window.sessionStorage.setItem(PRODUCT_FILTER_STORAGE_KEY, JSON.stringify({ search, filters, filtersOpen }));
    } else {
      window.sessionStorage.removeItem(PRODUCT_FILTER_STORAGE_KEY);
    }
  }, [filters, filtersOpen, search, viewHydrated]);

  const sourceRows = products || data || [];
  const categoryOptions = useMemo(() => [...new Set(sourceRows.map(product => product.category || "Uncategorised"))].sort((a, b) => a.localeCompare(b)), [sourceRows]);
  const sellerOptions = useMemo(() => {
    const sellers = new Map();
    sourceRows.forEach(product => sellers.set(product.sellerId || "unassigned", product.seller || "Unassigned"));
    return [...sellers.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [sourceRows]);

  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    const minPrice = filters.minPrice === "" ? null : Number(filters.minPrice);
    const maxPrice = filters.maxPrice === "" ? null : Number(filters.maxPrice);
    const filtered = sourceRows.filter(product => {
      const searchable = [product.name, product.seller, product.category, productGender(product)].join(" ").toLowerCase();
      const price = Number(product.price) || 0;
      const stock = Number(product.stockQuantity) || 0;
      const matchesStatus = filters.status === "all" || (filters.status === "active" ? product.isActive : !product.isActive);
      const matchesGender = filters.gender === "all" || productGender(product).toLowerCase() === filters.gender.toLowerCase();
      const matchesCategory = filters.category === "all" || (product.category || "Uncategorised") === filters.category;
      const matchesSeller = filters.seller === "all" || (product.sellerId || "unassigned") === filters.seller;
      const matchesStock = filters.stock === "all" || (filters.stock === "in-stock" ? stock > 5 : filters.stock === "low-stock" ? stock > 0 && stock <= 5 : stock === 0);
      const matchesPrice = (minPrice === null || (!Number.isNaN(minPrice) && price >= minPrice)) && (maxPrice === null || (!Number.isNaN(maxPrice) && price <= maxPrice));
      return (!query || searchable.includes(query)) && matchesStatus && matchesGender && matchesCategory && matchesSeller && matchesStock && matchesPrice;
    });

    return filtered.sort((left, right) => {
      if (filters.sort === "id-asc") return left.id - right.id;
      if (filters.sort === "id-desc") return right.id - left.id;
      if (filters.sort === "price-asc") return (Number(left.price) || 0) - (Number(right.price) || 0);
      if (filters.sort === "price-desc") return (Number(right.price) || 0) - (Number(left.price) || 0);
      if (filters.sort === "stock-asc") return (Number(left.stockQuantity) || 0) - (Number(right.stockQuantity) || 0);
      if (filters.sort === "sold-desc") return (Number(right.unitsSold) || 0) - (Number(left.unitsSold) || 0);
      if (filters.sort === "oldest") return new Date(left.createdAt || 0).getTime() - new Date(right.createdAt || 0).getTime();
      return new Date(right.createdAt || 0).getTime() - new Date(left.createdAt || 0).getTime();
    });
  }, [filters, search, sourceRows]);

  const activeFilterCount = [filters.status !== "all", filters.gender !== "all", filters.category !== "all", filters.seller !== "all", filters.stock !== "all", filters.sort !== "newest", filters.minPrice !== "", filters.maxPrice !== ""].filter(Boolean).length;

  function setFilter(field, value) {
    setFilters(current => ({ ...current, [field]: value }));
  }

  function resetFilters() {
    setFilters(copyDefaultFilters());
  }

  function productHref(id, edit = false) {
    const query = serializeProductView(search, filters, filtersOpen).toString();
    const path = edit ? `/products/${id}/edit` : `/products/${id}`;
    return query ? `${path}?${query}` : path;
  }

  async function updateProduct(id, action) {
    try {
      await apiFetch(`/admin/products/${id}/${action}`, { method: "PUT" });
      setProducts(await apiFetch("/admin/products"));
    } catch (err) {
      window.alert(err.message);
    }
  }

  async function deleteProduct() {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    try {
      await apiFetch(`/admin/products/${deleteTarget.id}`, { method: "DELETE" });
      setDeleteTarget(null);
      setProducts(await apiFetch("/admin/products"));
    } catch (err) {
      window.alert(err.message);
    } finally {
      setDeleteBusy(false);
    }
  }

  return <AdminShell active="products">
    <PageHeader eyebrow="CATALOG CONTROL" title="Products" detail="See every product, its owner, stock position, and sales history." action={<PageActions><ExportButton filename="flex-products" reportData={products || data} loadFullReport={() => fetchFullRecords("/admin/products", products || data, product => product.id)} /></PageActions>} />
    <AsyncState data={products || data} error={error}>
      {(products || data) && <section className="content-section">
        <div className="toolbar">
          <div><p className="eyebrow">{rows.length} OF {sourceRows.length} RECORDS</p><h2>Product catalog</h2></div>
          <div className="toolbar-controls"><SearchBox value={search} onChange={setSearch} placeholder="Search product or seller" /><button className={`button secondary filter-button ${filtersOpen ? "is-open" : ""}`} type="button" onClick={() => setFiltersOpen(open => !open)} aria-expanded={filtersOpen} aria-controls="product-filters"><FilterIcon />Filter{activeFilterCount ? <span className="filter-count">{activeFilterCount}</span> : null}</button></div>
        </div>
        {filtersOpen && <div className="product-filter-panel" id="product-filters">
          <div className="product-filter-header"><div><p className="eyebrow">CATALOG FILTERS</p><strong>Refine product records</strong><span>Choose one or more filters to update the table instantly.</span></div><button className="filter-reset" type="button" onClick={resetFilters} disabled={!activeFilterCount}>Reset filters</button></div>
          <div className="product-filter-grid">
            <label className="form-field"><span>Sort records</span><FlexSelect value={filters.sort} onChange={event => setFilter("sort", event.target.value)} aria-label="Sort product records"><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="id-asc">Product ID: 1 to 10</option><option value="id-desc">Product ID: 10 to 1</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option><option value="stock-asc">Stock: low to high</option><option value="sold-desc">Units sold: high to low</option></FlexSelect></label>
            <label className="form-field"><span>Status</span><FlexSelect value={filters.status} onChange={event => setFilter("status", event.target.value)} aria-label="Filter product status"><option value="all">All products</option><option value="active">Active only</option><option value="archived">Archived only</option></FlexSelect></label>
            <label className="form-field"><span>Gender</span><FlexSelect value={filters.gender} onChange={event => setFilter("gender", event.target.value)} aria-label="Filter product gender"><option value="all">All genders</option><option value="Men">Men</option><option value="Women">Women</option><option value="Unisex">Unisex</option></FlexSelect></label>
            <label className="form-field"><span>Stock level</span><FlexSelect value={filters.stock} onChange={event => setFilter("stock", event.target.value)} aria-label="Filter product stock"><option value="all">Any stock level</option><option value="in-stock">Healthy stock</option><option value="low-stock">Low stock: 1 to 5</option><option value="out-of-stock">Out of stock</option></FlexSelect></label>
            <label className="form-field"><span>Category</span><FlexSelect value={filters.category} onChange={event => setFilter("category", event.target.value)} aria-label="Filter product category"><option value="all">All categories</option>{categoryOptions.map(category => <option key={category} value={category}>{category}</option>)}</FlexSelect></label>
            <label className="form-field"><span>Seller</span><FlexSelect value={filters.seller} onChange={event => setFilter("seller", event.target.value)} aria-label="Filter product seller"><option value="all">All sellers</option>{sellerOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</FlexSelect></label>
            <div className="form-field"><span>Price range</span><div className="filter-range"><input type="number" min="0" step="1" value={filters.minPrice} onChange={event => setFilter("minPrice", event.target.value)} placeholder="Min price" aria-label="Minimum product price" /><input type="number" min="0" step="1" value={filters.maxPrice} onChange={event => setFilter("maxPrice", event.target.value)} placeholder="Max price" aria-label="Maximum product price" /></div></div>
          </div>
        </div>}
        <div className="table-wrap"><table><thead><tr><th>Product</th><th>Seller</th><th>Category</th><th>Gender</th><th>Price</th><th>Stock</th><th>Units sold</th><th>Status</th><th>Actions</th></tr></thead><tbody>{rows.map(product => <tr key={product.id}><td><div className="table-product">{product.imageUrl ? <img src={product.imageUrl} alt="" /> : <span className="image-placeholder" />}<Link className="table-link" href={productHref(product.id)}><strong>{product.name}<small className="table-subtext">Product ID {product.id}</small></strong></Link></div></td><td>{product.seller}</td><td>{product.category || "Uncategorised"}</td><td>{productGender(product)}</td><td><strong><Money value={product.price} /></strong></td><td className={product.stockQuantity <= 5 ? "warning" : ""}>{product.stockQuantity}</td><td>{product.unitsSold}</td><td><Status value={product.status || (product.isActive ? "Published" : "Archived")} /></td><td><div className="action-list"><Link className="table-action edit-action" href={productHref(product.id, true)}>Edit</Link>{product.isActive ? <button className="table-action archive-action" type="button" onClick={() => updateProduct(product.id, "archive")}>Archive</button> : <button className="table-action restore-action" type="button" onClick={() => updateProduct(product.id, "restore")}>Restore</button>}<button className="table-action danger-action" type="button" onClick={() => setDeleteTarget(product)}>Delete unused</button></div></td></tr>)}</tbody></table></div>
        {rows.length === 0 && <p className="filter-empty-state">No products match the selected filters. Reset the filters to view the full catalog.</p>}
      </section>}
    </AsyncState>
    <ConfirmDialog open={Boolean(deleteTarget)} eyebrow="CATALOG SAFETY" title="Delete unused product?" detail={deleteTarget ? `${deleteTarget.name} will be permanently removed only if it has no order history. Archived products with sales history must be kept.` : ""} confirmLabel="Delete product" danger busy={deleteBusy} onCancel={() => setDeleteTarget(null)} onConfirm={deleteProduct} />
  </AdminShell>;
}
