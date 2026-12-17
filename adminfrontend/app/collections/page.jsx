"use client";

import { useEffect, useState } from "react";
import AdminShell from "../../components/AdminShell";
import { apiFetch, uploadImage } from "../../lib/api";
import { PageHeader, PageActions, ConfirmDialog, Status } from "../../components/AdminUI";

export default function CollectionsPage() {
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedCollection, setSelectedCollection] = useState(null);
  const [collectionProducts, setCollectionProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  // Manage products modal state
  const [allProducts, setAllProducts] = useState([]);
  const [manageModalOpen, setManageModalOpen] = useState(false);
  const [selectedProductIds, setSelectedProductIds] = useState(new Set());
  const [savingProducts, setSavingProducts] = useState(false);

  // Edit / Create modal state
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editForm, setEditForm] = useState({ id: 0, name: "", slug: "", description: "", imageUrl: "", badge: "", label: "", sortOrder: 0, isActive: true });
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);

  // Delete modal state
  const [deleteId, setDeleteId] = useState(null);
  const [deleteName, setDeleteName] = useState("");

  // Remove product from collection confirm state
  const [removeProductId, setRemoveProductId] = useState(null);
  const [removeProductName, setRemoveProductName] = useState("");

  // Toast state
  const [toast, setToast] = useState(null);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 3800);
  };

  const loadCollections = async () => {
    try {
      setLoading(true);
      const data = await apiFetch("/admin/collections");
      setCollections(data || []);
      setError("");
    } catch (err) {
      setError(err.message || "Failed to load collections.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCollections();
  }, []);

  const openCollectionDetails = async (col) => {
    setSelectedCollection(col);
    try {
      setLoadingProducts(true);
      const data = await apiFetch(`/admin/collections/${col.id}/products`);
      setCollectionProducts(data.products || []);
    } catch (err) {
      showToast("Failed to load collection products: " + err.message, "error");
    } finally {
      setLoadingProducts(false);
    }
  };

  const getNextSortOrder = () => {
    if (!collections.length) return 1;
    const max = Math.max(...collections.map(c => c.sortOrder || 0));
    return max + 1;
  };

  const existingCollectionWithSortOrder = collections.find(
    c => c.sortOrder === editForm.sortOrder && c.id !== editForm.id
  );

  const handleOpenEdit = (col, e) => {
    e?.stopPropagation();
    setEditForm({
      id: col.id,
      name: col.name || "",
      slug: col.slug || "",
      description: col.description || "",
      imageUrl: col.imageUrl || "",
      badge: col.badge || "",
      label: col.label || "",
      sortOrder: col.sortOrder || 0,
      isActive: col.isActive !== false
    });
    setEditModalOpen(true);
  };

  const handleOpenCreate = () => {
    const nextOrder = getNextSortOrder();
    setEditForm({
      id: 0,
      name: "",
      slug: "",
      description: "",
      imageUrl: "",
      badge: "NEW",
      label: "CURATED",
      sortOrder: nextOrder,
      isActive: true
    });
    setEditModalOpen(true);
  };

  const handleImageFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingImage(true);
      const result = await uploadImage(file);
      setEditForm(prev => ({ ...prev, imageUrl: result.url || result.imageUrl }));
      showToast("Collection cover uploaded!");
    } catch (err) {
      showToast("Failed to upload image: " + err.message, "error");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveCollection = async (e) => {
    e.preventDefault();

    // Validation
    if (!editForm.name.trim()) {
      showToast("Collection name is required.", "error");
      return;
    }
    if (!editForm.imageUrl) {
      showToast("Please upload a collection cover image.", "warning");
      return;
    }
    if (editForm.sortOrder === undefined || editForm.sortOrder === null || editForm.sortOrder === "") {
      showToast("Please set a display sort order.", "warning");
      return;
    }

    try {
      setSaving(true);
      const slug = editForm.slug?.trim() || editForm.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      const payload = { ...editForm, slug };

      if (editForm.id > 0) {
        await apiFetch(`/collections/${editForm.id}`, {
          method: "PUT",
          body: JSON.stringify(payload)
        });
        showToast("Collection updated successfully!");
      } else {
        await apiFetch("/collections", {
          method: "POST",
          body: JSON.stringify(payload)
        });
        showToast("Collection created successfully!");
      }
      setEditModalOpen(false);
      await loadCollections();
      if (selectedCollection?.id === editForm.id) {
        setSelectedCollection(prev => ({ ...prev, ...payload }));
      }
    } catch (err) {
      showToast(err.message || "Failed to save collection.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCollection = async () => {
    if (!deleteId) return;
    try {
      await apiFetch(`/collections/${deleteId}`, { method: "DELETE" });
      setDeleteId(null);
      setDeleteName("");
      if (selectedCollection?.id === deleteId) setSelectedCollection(null);
      await loadCollections();
      showToast("Collection deleted successfully.");
    } catch (err) {
      showToast(err.message || "Could not delete collection.", "error");
    }
  };

  const handleRemoveProductFromCollection = async (productId) => {
    if (!selectedCollection) return;
    try {
      const remainingIds = collectionProducts.filter(p => p.id !== productId).map(p => p.id);
      await apiFetch(`/admin/collections/${selectedCollection.id}/products`, {
        method: "PUT",
        body: JSON.stringify({ productIds: remainingIds })
      });
      setRemoveProductId(null);
      setRemoveProductName("");
      await openCollectionDetails(selectedCollection);
      await loadCollections();
      showToast(`Removed "${removeProductName || 'Product'}" from ${selectedCollection.name}.`);
    } catch (err) {
      showToast("Failed to remove product: " + err.message, "error");
    }
  };

  const openManageProducts = async () => {
    try {
      const all = await apiFetch("/products?status=Published");
      setAllProducts(all || []);
      const currentIds = new Set(collectionProducts.map(p => p.id));
      setSelectedProductIds(currentIds);
      setManageModalOpen(true);
    } catch (err) {
      showToast("Failed to load catalog products: " + err.message, "error");
    }
  };

  const toggleProductSelection = (id) => {
    setSelectedProductIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSaveAssignedProducts = async () => {
    if (!selectedCollection) return;
    try {
      setSavingProducts(true);
      await apiFetch(`/admin/collections/${selectedCollection.id}/products`, {
        method: "PUT",
        body: JSON.stringify({ productIds: Array.from(selectedProductIds) })
      });
      setManageModalOpen(false);
      await openCollectionDetails(selectedCollection);
      await loadCollections();
      showToast(`Updated products for ${selectedCollection.name}!`);
    } catch (err) {
      showToast("Failed to update collection products: " + err.message, "error");
    } finally {
      setSavingProducts(false);
    }
  };

  return (
    <AdminShell active="collections">
      <PageHeader
        eyebrow="EDITORIAL SHOWCASE"
        title="Collections Management"
        detail="Curate lookbooks, seasonal drops, and 3D deck collections featured on the storefront."
        action={
          <PageActions>
            <button className="button primary" onClick={handleOpenCreate}>
              + Add Collection
            </button>
          </PageActions>
        }
      />

      {error && <div className="admin-alert error">{error}</div>}

      <div style={{ display: "grid", gridTemplateColumns: selectedCollection ? "minmax(0,1fr) 380px" : "1fr", gap: "24px", marginTop: "24px", alignItems: "start" }}>
        {/* Collections Cards Grid */}
        <div className="content-card" style={{ padding: "20px 24px", borderRadius: "10px", boxShadow: "0 4px 18px rgba(0,0,0,0.06)" }}>
          <div className="content-card-header" style={{ paddingBottom: "16px", borderBottom: "1px solid var(--line)" }}>
            <h3 style={{ margin: 0, fontSize: "20px" }}>Featured Collections ({collections.length})</h3>
            <span className="muted" style={{ fontSize: "13px" }}>Click any collection to view or edit assigned products</span>
          </div>

          {loading ? (
            <div style={{ padding: "40px", textAlign: "center" }} className="muted">Loading collections...</div>
          ) : (
            <div className="table-wrap" style={{ marginTop: "14px" }}>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th style={{ width: "60px" }}>Order</th>
                    <th style={{ width: "90px" }}>Cover</th>
                    <th>Name</th>
                    <th>Badge</th>
                    <th>Pieces</th>
                    <th>Status</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {collections.map((col) => {
                    const isSelected = selectedCollection?.id === col.id;
                    return (
                      <tr
                        key={col.id}
                        onClick={() => openCollectionDetails(col)}
                        style={{
                          cursor: "pointer",
                          backgroundColor: isSelected ? "rgba(212, 175, 55, 0.12)" : "transparent",
                          transition: "background 0.2s ease"
                        }}
                      >
                        <td><strong>#{col.sortOrder}</strong></td>
                        <td>
                          {col.imageUrl ? (
                            <div style={{ width: "54px", height: "68px", borderRadius: "8px", overflow: "hidden", border: "1px solid rgba(0,0,0,0.08)", background: "#fafafa" }}>
                              <img
                                src={col.imageUrl}
                                alt={col.name}
                                style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center top" }}
                              />
                            </div>
                          ) : (
                            <div style={{ width: "54px", height: "68px", backgroundColor: "#e2e8f0", borderRadius: "8px", display: "grid", placeItems: "center", fontSize: "20px" }}>🖼️</div>
                          )}
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, fontSize: "15px" }}>{col.name}</div>
                          <div className="muted" style={{ fontSize: "12px" }}>/{col.slug}</div>
                        </td>
                        <td>
                          {col.badge ? (
                            <span className="badge" style={{ background: "rgba(0,0,0,0.06)", padding: "4px 8px", borderRadius: "4px", fontSize: "12px", fontWeight: "600" }}>
                              {col.badge}
                            </span>
                          ) : "—"}
                        </td>
                        <td>
                          <span className="badge" style={{ backgroundColor: "rgba(212,175,55,0.15)", color: "#b38924", padding: "5px 10px", borderRadius: "6px", fontWeight: "700" }}>
                            {col.productCount ?? 0} pieces
                          </span>
                        </td>
                        <td>
                          <Status value={col.isActive ? "Published" : "Archived"} />
                        </td>
                        <td style={{ textAlign: "right" }} onClick={(e) => e.stopPropagation()}>
                          <div style={{ display: "inline-flex", gap: "8px", alignItems: "center" }}>
                            <button className="btn-action btn-edit" onClick={(e) => handleOpenEdit(col, e)} title="Edit collection">
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                              Edit
                            </button>
                            <button className="btn-action btn-delete" onClick={(e) => { e.stopPropagation(); setDeleteId(col.id); setDeleteName(col.name); }} title="Delete collection">
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Collection Products Detail View */}
        {selectedCollection && (
          <div className="content-card" style={{ padding: "20px 24px", borderRadius: "10px", boxShadow: "0 4px 18px rgba(0,0,0,0.06)", position: "sticky", top: "24px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", paddingBottom: "14px", borderBottom: "1px solid var(--line)", marginBottom: "14px" }}>
              <div>
                <h3 style={{ margin: 0, fontSize: "18px", fontWeight: 700 }}>{selectedCollection.name}</h3>
                <span className="muted" style={{ fontSize: "12px", display: "block", marginTop: "3px" }}>
                  {collectionProducts.length} Product{collectionProducts.length !== 1 ? "s" : ""} Assigned
                </span>
              </div>
              <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                <button className="button primary small" onClick={openManageProducts} style={{ fontSize: "12px", padding: "6px 12px" }}>
                  Assign Products
                </button>
                <button
                  onClick={() => setSelectedCollection(null)}
                  style={{ display: "grid", placeItems: "center", width: "28px", height: "28px", border: "1px solid var(--line)", borderRadius: "6px", background: "transparent", cursor: "pointer", fontSize: "14px", color: "var(--muted)" }}
                >✕</button>
              </div>
            </div>

            {loadingProducts ? (
              <div style={{ padding: "30px", textAlign: "center" }} className="muted">Loading collection items...</div>
            ) : collectionProducts.length === 0 ? (
              <div style={{ padding: "30px", textAlign: "center", fontSize: "13px" }} className="muted">
                No products in this collection. Click &ldquo;Assign Products&rdquo; to link items.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px", maxHeight: "520px", overflowY: "auto", paddingRight: "2px" }}>
                <div style={{ fontSize: "10px", fontWeight: 700, letterSpacing: "0.12em", color: "#9d9586", textTransform: "uppercase", paddingBottom: "6px" }}>Product</div>
                {collectionProducts.map((p) => (
                  <div key={p.id} style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    padding: "10px 12px",
                    border: "1px solid var(--line)",
                    borderRadius: "8px",
                    background: "#fafcfb"
                  }}>
                    {/* Product image */}
                    <div style={{ width: "48px", height: "60px", borderRadius: "6px", overflow: "hidden", flexShrink: 0, border: "1px solid rgba(0,0,0,0.07)", background: "#f1f5f5" }}>
                      {p.imageUrl
                        ? <img src={p.imageUrl} alt={p.name} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center top" }} />
                        : <div style={{ width: "100%", height: "100%", background: "#e2e8f0", display: "grid", placeItems: "center", fontSize: "16px" }}>🖼️</div>
                      }
                    </div>
                    {/* Product info */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: "13px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</div>
                      <div style={{ fontSize: "11px", color: "var(--muted)", marginTop: "2px" }}>{p.categoryName || "General"}</div>
                      <div style={{ fontSize: "12px", fontWeight: 600, marginTop: "2px", color: "var(--teal)" }}>₹{p.price}</div>
                    </div>
                    {/* Stock badge */}
                    <span style={{ fontSize: "11px", color: "var(--muted)", background: "rgba(0,0,0,0.05)", padding: "3px 7px", borderRadius: "4px", flexShrink: 0 }}>
                      {p.stockQuantity ?? 0} in stock
                    </span>
                    {/* Remove button */}
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setRemoveProductId(p.id); setRemoveProductName(p.name); }}
                      title="Remove from collection"
                      style={{ display: "grid", placeItems: "center", width: "28px", height: "28px", border: "1px solid #f1c7c2", borderRadius: "6px", background: "#fff8f7", color: "#a33d34", cursor: "pointer", flexShrink: 0, transition: "all 0.18s ease" }}
                      onMouseEnter={(e) => { e.currentTarget.style.background = "#a33d34"; e.currentTarget.style.color = "#fff"; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = "#fff8f7"; e.currentTarget.style.color = "#a33d34"; }}
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Edit / Create Collection Modal */}
      {editModalOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            background: "rgba(0, 0, 0, 0.65)",
            backdropFilter: "blur(4px)",
            display: "grid",
            placeItems: "center",
            padding: "20px"
          }}
          onClick={() => setEditModalOpen(false)}
        >
          <div
            style={{
              background: "#ffffff",
              color: "#111a21",
              borderRadius: "12px",
              width: "100%",
              maxWidth: "500px",
              maxHeight: "90vh",
              overflowY: "auto",
              boxShadow: "0 10px 40px rgba(0, 0, 0, 0.25)"
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--line)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0, fontSize: "17px", fontWeight: 700 }}>{editForm.id > 0 ? "Edit Collection" : "Add New Collection"}</h3>
              <button className="button subtle small" onClick={() => setEditModalOpen(false)}>✕</button>
            </div>
            <form onSubmit={handleSaveCollection}>
              <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: "12px" }}>
                <label style={{ display: "flex", flexDirection: "column", gap: "5px", fontWeight: "600", fontSize: "13px" }}>
                  Collection Name *
                  <input
                    type="text"
                    required
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    placeholder="Enter collection name"
                    style={{ padding: "9px 12px", borderRadius: "6px", border: "1px solid var(--line)", fontSize: "14px" }}
                  />
                </label>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: "5px", fontWeight: "600", fontSize: "13px" }}>
                    Badge Tag
                    <input
                      type="text"
                      value={editForm.badge}
                      onChange={(e) => setEditForm({ ...editForm, badge: e.target.value })}
                      placeholder="e.g. NEW, HOT, 6 PIECES"
                      style={{ padding: "9px 12px", borderRadius: "6px", border: "1px solid var(--line)", fontSize: "14px" }}
                    />
                  </label>
                  <label style={{ display: "flex", flexDirection: "column", gap: "5px", fontWeight: "600", fontSize: "13px" }}>
                    Label / Kicker
                    <input
                      type="text"
                      value={editForm.label}
                      onChange={(e) => setEditForm({ ...editForm, label: e.target.value })}
                      placeholder="e.g. MEN, WOMEN, ALL"
                      style={{ padding: "9px 12px", borderRadius: "6px", border: "1px solid var(--line)", fontSize: "14px" }}
                    />
                  </label>
                </div>

                {/* Upload Image Card */}
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontWeight: "600", fontSize: "13px" }}>Card Cover Image *</label>
                  {editForm.imageUrl ? (
                    <div style={{
                      border: "1px solid var(--line)",
                      borderRadius: "8px",
                      padding: "16px",
                      background: "#f8fafc",
                      display: "flex",
                      justifyContent: "center",
                      alignItems: "center"
                    }}>
                      <div style={{
                        position: "relative",
                        width: "200px",
                        height: "240px",
                        borderRadius: "8px",
                        overflow: "hidden",
                        boxShadow: "0 2px 10px rgba(0,0,0,0.08)",
                        background: "#fff"
                      }}>
                        <img
                          src={editForm.imageUrl}
                          alt="Collection Cover Preview"
                          style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center top" }}
                        />
                        <button
                          type="button"
                          onClick={() => setEditForm({ ...editForm, imageUrl: "" })}
                          title="Remove image"
                          style={{
                            position: "absolute",
                            top: "8px",
                            right: "8px",
                            width: "26px",
                            height: "26px",
                            borderRadius: "50%",
                            background: "rgba(0, 0, 0, 0.72)",
                            color: "#fff",
                            border: "none",
                            cursor: "pointer",
                            display: "grid",
                            placeItems: "center",
                            fontSize: "12px",
                            boxShadow: "0 2px 6px rgba(0,0,0,0.25)",
                            transition: "all 0.18s ease"
                          }}
                          onMouseEnter={(e) => e.currentTarget.style.background = "#dc2626"}
                          onMouseLeave={(e) => e.currentTarget.style.background = "rgba(0, 0, 0, 0.72)"}
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label className="image-upload-dropzone" style={{ padding: "18px 14px", gap: "6px" }}>
                      <input type="file" accept="image/*" onChange={handleImageFileChange} style={{ display: "none" }} />
                      <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: "rgba(154, 106, 36, 0.12)", color: "#9a6a24", display: "grid", placeItems: "center" }}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                      </div>
                      <div style={{ fontWeight: 600, fontSize: "13px", color: "#111a21" }}>
                        {uploadingImage ? "Uploading cover..." : "Upload Card Cover Image"}
                      </div>
                      <span className="muted" style={{ fontSize: "11px" }}>PNG, JPG or WEBP (Max 5MB)</span>
                    </label>
                  )}
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px", alignItems: "center" }}>
                  <div>
                    <label style={{ display: "flex", flexDirection: "column", gap: "5px", fontWeight: "600", fontSize: "13px" }}>
                      Display Sort Order *
                      <input
                        type="number"
                        min="1"
                        required
                        value={editForm.sortOrder}
                        onChange={(e) => setEditForm({ ...editForm, sortOrder: parseInt(e.target.value) || 0 })}
                        style={{ padding: "8px 10px", borderRadius: "6px", border: "1px solid var(--line)", fontSize: "14px" }}
                      />
                    </label>
                    {existingCollectionWithSortOrder && (
                      <span style={{ fontSize: "11px", color: "#b45309", display: "block", marginTop: "2px" }}>
                        Order #{editForm.sortOrder} used by &ldquo;{existingCollectionWithSortOrder.name}&rdquo;.
                      </span>
                    )}
                  </div>
                  <label style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "18px", cursor: "pointer", fontSize: "13px", fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      checked={editForm.isActive}
                      onChange={(e) => setEditForm({ ...editForm, isActive: e.target.checked })}
                    />
                    Active in 3D Card Deck
                  </label>
                </div>
              </div>
              <div style={{ padding: "12px 20px", background: "#f9fafb", borderTop: "1px solid var(--line)", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button type="button" className="button subtle" onClick={() => setEditModalOpen(false)}>Cancel</button>
                <button type="submit" className="button primary" disabled={saving || uploadingImage}>
                  {saving ? "Saving..." : "Save Collection"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign Products Modal */}
      {manageModalOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            background: "rgba(0, 0, 0, 0.65)",
            backdropFilter: "blur(4px)",
            display: "grid",
            placeItems: "center",
            padding: "20px"
          }}
          onClick={() => setManageModalOpen(false)}
        >
          <div
            style={{
              background: "#ffffff",
              color: "#111a21",
              borderRadius: "12px",
              width: "100%",
              maxWidth: "650px",
              boxShadow: "0 10px 40px rgba(0, 0, 0, 0.25)",
              overflow: "hidden"
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ padding: "18px 24px", borderBottom: "1px solid var(--line)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0, fontSize: "18px" }}>Assign Products to &ldquo;{selectedCollection?.name}&rdquo;</h3>
              <button className="button subtle small" onClick={() => setManageModalOpen(false)}>✕</button>
            </div>
            <div style={{ padding: "20px 24px" }}>
              <p className="muted" style={{ margin: "0 0 14px 0", fontSize: "13px" }}>
                Select the products to include in this collection ({selectedProductIds.size} selected).
              </p>
              <div style={{ maxHeight: "380px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "8px" }}>
                {allProducts.map((prod) => {
                  const isChecked = selectedProductIds.has(prod.id);
                  return (
                    <label
                      key={prod.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "12px",
                        padding: "10px 14px",
                        background: isChecked ? "rgba(212,175,55,0.08)" : "#f9fafb",
                        border: isChecked ? "1px solid rgba(212,175,55,0.4)" : "1px solid #e5e7eb",
                        borderRadius: "8px",
                        cursor: "pointer"
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleProductSelection(prod.id)}
                      />
                      {prod.imageUrl ? (
                        <div style={{ width: "44px", height: "56px", borderRadius: "6px", overflow: "hidden", flexShrink: 0, border: "1px solid rgba(0,0,0,0.08)", background: "#f1f5f5" }}>
                          <img src={prod.imageUrl} alt={prod.name} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center top" }} />
                        </div>
                      ) : (
                        <div style={{ width: "44px", height: "56px", background: "#e2e8f0", borderRadius: "6px", flexShrink: 0, display: "grid", placeItems: "center", fontSize: "16px" }}>📦</div>
                      )}
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 600, fontSize: "14px" }}>{prod.name}</div>
                        <div className="muted" style={{ fontSize: "12px" }}>₹{prod.price} &middot; {prod.category?.name || "General"}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
            <div style={{ padding: "14px 24px", background: "#f9fafb", borderTop: "1px solid var(--line)", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
              <button className="button subtle" onClick={() => setManageModalOpen(false)}>Cancel</button>
              <button className="button primary" disabled={savingProducts} onClick={handleSaveAssignedProducts}>
                {savingProducts ? "Saving..." : `Save ${selectedProductIds.size} Products`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteId && (
        <ConfirmDialog
          open={true}
          eyebrow="EDITORIAL SHOWCASE"
          title="Delete Collection"
          detail={`Are you sure you want to delete the "${deleteName || 'collection'}" collection? Products inside this collection will NOT be deleted, only unlinked from this collection.`}
          confirmLabel="Delete"
          cancelLabel="Cancel"
          danger
          onConfirm={handleDeleteCollection}
          onCancel={() => { setDeleteId(null); setDeleteName(""); }}
        />
      )}

      {/* Remove Product from Collection Confirmation */}
      {removeProductId && (
        <ConfirmDialog
          open={true}
          eyebrow="COLLECTION ASSIGNMENT"
          title="Remove Product from Collection"
          detail={`Are you sure you want to remove "${removeProductName}" from "${selectedCollection?.name}"? The product will remain active in the catalog.`}
          confirmLabel="Remove"
          cancelLabel="Cancel"
          danger
          onConfirm={() => handleRemoveProductFromCollection(removeProductId)}
          onCancel={() => { setRemoveProductId(null); setRemoveProductName(""); }}
        />
      )}

      {/* Global Toast */}
      {toast && (
        <div className={`admin-toast ${toast.type}`}>
          <span>{toast.message}</span>
        </div>
      )}
    </AdminShell>
  );
}
