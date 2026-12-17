"use client";

import { useEffect, useState } from "react";
import AdminShell from "../../components/AdminShell";
import { apiFetch, uploadImage } from "../../lib/api";
import { PageHeader, PageActions, ConfirmDialog, Status } from "../../components/AdminUI";

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [categoryProducts, setCategoryProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  // Edit / Create modal state
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editForm, setEditForm] = useState({ id: 0, name: "", description: "", imageUrl: "", sortOrder: 0, isActive: true });
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);

  // Add Product to Category modal state
  const [addProductModalOpen, setAddProductModalOpen] = useState(false);
  const [availableProducts, setAvailableProducts] = useState([]);
  const [searchProductQuery, setSearchProductQuery] = useState("");
  const [addingProductId, setAddingProductId] = useState(null);

  // Delete modal state
  const [deleteId, setDeleteId] = useState(null);
  const [deleteName, setDeleteName] = useState("");
  const [deleteError, setDeleteError] = useState("");

  // Remove product from category confirm state
  const [removeProductId, setRemoveProductId] = useState(null);
  const [removeProductName, setRemoveProductName] = useState("");

  // Toast state
  const [toast, setToast] = useState(null);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 3800);
  };

  const loadCategories = async () => {
    try {
      setLoading(true);
      const data = await apiFetch("/admin/categories");
      setCategories(data || []);
      setError("");
    } catch (err) {
      setError(err.message || "Failed to load categories.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const openCategoryDetails = async (category) => {
    setSelectedCategory(category);
    try {
      setLoadingProducts(true);
      const data = await apiFetch(`/admin/categories/${category.id}/products`);
      setCategoryProducts(data.products || []);
    } catch (err) {
      showToast("Failed to load category products: " + err.message, "error");
    } finally {
      setLoadingProducts(false);
    }
  };

  // Helper to suggest next sort order
  const getNextSortOrder = () => {
    if (!categories.length) return 1;
    const max = Math.max(...categories.map(c => c.sortOrder || 0));
    return max + 1;
  };

  // Check if sort order already exists
  const existingCategoryWithSortOrder = categories.find(
    c => c.sortOrder === editForm.sortOrder && c.id !== editForm.id
  );

  const handleOpenCreate = () => {
    const nextOrder = getNextSortOrder();
    setEditForm({ id: 0, name: "", description: "", imageUrl: "", sortOrder: nextOrder, isActive: true });
    setEditModalOpen(true);
  };

  const handleOpenEdit = (cat, e) => {
    e?.stopPropagation();
    setEditForm({
      id: cat.id,
      name: cat.name || "",
      description: cat.description || "",
      imageUrl: cat.imageUrl || "",
      sortOrder: cat.sortOrder || 0,
      isActive: cat.isActive !== false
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
      showToast("Image uploaded successfully!");
    } catch (err) {
      showToast("Failed to upload image: " + err.message, "error");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();

    // Strict validation
    if (!editForm.name.trim()) {
      showToast("Category name is required.", "error");
      return;
    }
    if (!editForm.imageUrl) {
      showToast("Please upload a category image.", "warning");
      return;
    }
    if (editForm.sortOrder === undefined || editForm.sortOrder === null || editForm.sortOrder === "") {
      showToast("Please specify a display sort order.", "warning");
      return;
    }

    try {
      setSaving(true);
      if (editForm.id > 0) {
        await apiFetch(`/admin/categories/${editForm.id}`, {
          method: "PUT",
          body: JSON.stringify(editForm)
        });
        showToast("Category updated successfully!");
      } else {
        await apiFetch("/admin/categories", {
          method: "POST",
          body: JSON.stringify(editForm)
        });
        showToast("New category created successfully!");
      }
      setEditModalOpen(false);
      await loadCategories();
      if (selectedCategory?.id === editForm.id) {
        setSelectedCategory(prev => ({ ...prev, ...editForm }));
      }
    } catch (err) {
      showToast(err.message || "Failed to save category.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCategory = async () => {
    if (!deleteId) return;
    try {
      setDeleteError("");
      await apiFetch(`/admin/categories/${deleteId}`, { method: "DELETE" });
      setDeleteId(null);
      setDeleteName("");
      if (selectedCategory?.id === deleteId) setSelectedCategory(null);
      await loadCategories();
      showToast("Category deleted successfully.");
    } catch (err) {
      setDeleteError(err.message || "Could not delete category.");
      showToast(err.message || "Could not delete category.", "error");
    }
  };

  const openAddProductModal = async () => {
    try {
      const all = await apiFetch("/products?status=Published");
      const currentIds = new Set(categoryProducts.map(p => p.id));
      setAvailableProducts((all || []).filter(p => !currentIds.has(p.id)));
      setSearchProductQuery("");
      setAddProductModalOpen(true);
    } catch (err) {
      showToast("Failed to load catalog products: " + err.message, "error");
    }
  };

  const handleAddProduct = async (product) => {
    if (!selectedCategory) return;
    try {
      setAddingProductId(product.id);
      await apiFetch(`/admin/categories/${selectedCategory.id}/products/${product.id}`, {
        method: "POST"
      });
      setAddProductModalOpen(false);
      await openCategoryDetails(selectedCategory);
      await loadCategories();
      showToast(`Added "${product.name}" to ${selectedCategory.name}!`);
    } catch (err) {
      showToast("Failed to assign product: " + err.message, "error");
    } finally {
      setAddingProductId(null);
    }
  };

  const handleRemoveProduct = async (productId) => {
    if (!selectedCategory) return;
    try {
      await apiFetch(`/admin/categories/${selectedCategory.id}/products/${productId}`, {
        method: "DELETE"
      });
      setRemoveProductId(null);
      setRemoveProductName("");
      await openCategoryDetails(selectedCategory);
      await loadCategories();
      showToast(`Removed "${removeProductName || 'Product'}" from ${selectedCategory.name}.`);
    } catch (err) {
      showToast("Failed to remove product: " + err.message, "error");
    }
  };

  const filteredAvailableProducts = availableProducts.filter(p =>
    p.name?.toLowerCase().includes(searchProductQuery.toLowerCase()) ||
    p.category?.name?.toLowerCase().includes(searchProductQuery.toLowerCase())
  );

  return (
    <AdminShell active="categories">
      <PageHeader
        eyebrow="PRODUCT TAXONOMY"
        title="Categories Management"
        detail="Organize, inspect, edit, and assign products across all marketplace categories."
        action={
          <PageActions>
            <button className="button primary" onClick={handleOpenCreate}>
              + Add Category
            </button>
          </PageActions>
        }
      />

      {error && <div className="admin-alert error">{error}</div>}

      <div style={{ display: "grid", gridTemplateColumns: selectedCategory ? "minmax(0,1fr) 380px" : "1fr", gap: "24px", marginTop: "24px", alignItems: "start" }}>
        {/* Categories List */}
        <div className="content-card" style={{ padding: "20px 24px", borderRadius: "10px", boxShadow: "0 4px 18px rgba(0,0,0,0.06)" }}>
          <div className="content-card-header" style={{ paddingBottom: "16px", borderBottom: "1px solid var(--line)" }}>
            <h3 style={{ margin: 0, fontSize: "20px" }}>All Categories ({categories.length})</h3>
            <span className="muted" style={{ fontSize: "13px" }}>Click any category to inspect and manage products</span>
          </div>

          {loading ? (
            <div style={{ padding: "40px", textAlign: "center" }} className="muted">Loading categories...</div>
          ) : (
            <div className="table-wrap" style={{ marginTop: "14px" }}>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th style={{ width: "60px" }}>Order</th>
                    <th style={{ width: "90px" }}>Image</th>
                    <th>Name</th>
                    <th>Products</th>
                    <th>Status</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((cat) => {
                    const isSelected = selectedCategory?.id === cat.id;
                    return (
                      <tr
                        key={cat.id}
                        onClick={() => openCategoryDetails(cat)}
                        style={{
                          cursor: "pointer",
                          backgroundColor: isSelected ? "rgba(212, 175, 55, 0.12)" : "transparent",
                          transition: "background 0.2s ease"
                        }}
                      >
                        <td><strong>#{cat.sortOrder}</strong></td>
                        <td>
                          {cat.imageUrl ? (
                            <div style={{ width: "54px", height: "68px", borderRadius: "8px", overflow: "hidden", border: "1px solid rgba(0,0,0,0.08)", background: "#fafafa" }}>
                              <img src={cat.imageUrl} alt={cat.name} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center top" }} />
                            </div>
                          ) : (
                            <div style={{ width: "54px", height: "68px", backgroundColor: "#e2e8f0", borderRadius: "8px", display: "grid", placeItems: "center", fontSize: "20px" }}>📦</div>
                          )}
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, fontSize: "15px" }}>{cat.name}</div>
                          <div className="muted" style={{ fontSize: "12px", maxWidth: "180px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {cat.description || "No description"}
                          </div>
                        </td>
                        <td>
                          <span className="badge" style={{ backgroundColor: "rgba(0,0,0,0.06)", padding: "5px 10px", borderRadius: "6px", fontWeight: "600" }}>
                            {cat.productCount ?? 0} items
                          </span>
                        </td>
                        <td>
                          <Status value={cat.isActive ? "Published" : "Archived"} />
                        </td>
                        <td style={{ textAlign: "right" }} onClick={(e) => e.stopPropagation()}>
                          <div style={{ display: "inline-flex", gap: "8px", alignItems: "center" }}>
                            <button className="btn-action btn-edit" onClick={(e) => handleOpenEdit(cat, e)} title="Edit category">
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                              Edit
                            </button>
                            <button className="btn-action btn-delete" onClick={(e) => { e.stopPropagation(); setDeleteError(""); setDeleteId(cat.id); setDeleteName(cat.name); }} title="Delete category">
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

        {/* Category Details View */}
        {selectedCategory && (() => {
          // Filter out archived (inactive) products from the right panel
          const activeProducts = categoryProducts.filter(p => p.isActive !== false && p.status !== "Archived" && p.status !== "archived");
          return (
            <div className="content-card" style={{ padding: "20px 24px", borderRadius: "10px", boxShadow: "0 4px 18px rgba(0,0,0,0.06)", position: "sticky", top: "24px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", paddingBottom: "14px", borderBottom: "1px solid var(--line)", marginBottom: "14px" }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: "18px", fontWeight: 700 }}>{selectedCategory.name}</h3>
                  <span className="muted" style={{ fontSize: "12px", display: "block", marginTop: "3px" }}>
                    {activeProducts.length} Product{activeProducts.length !== 1 ? "s" : ""} Assigned
                  </span>
                </div>
                <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                  <button className="button primary small" onClick={openAddProductModal} style={{ fontSize: "12px", padding: "6px 12px" }}>
                    + Add
                  </button>
                  <button
                    onClick={() => setSelectedCategory(null)}
                    style={{ display: "grid", placeItems: "center", width: "28px", height: "28px", border: "1px solid var(--line)", borderRadius: "6px", background: "transparent", cursor: "pointer", fontSize: "14px", color: "var(--muted)" }}
                  >✕</button>
                </div>
              </div>

              {loadingProducts ? (
                <div style={{ padding: "30px", textAlign: "center" }} className="muted">Loading...</div>
              ) : activeProducts.length === 0 ? (
                <div className="muted" style={{ padding: "30px", textAlign: "center", fontSize: "13px" }}>
                  No active products assigned. Click "+ Add" to assign items.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "10px", maxHeight: "520px", overflowY: "auto", paddingRight: "2px" }}>
                  <div style={{ fontSize: "10px", fontWeight: 700, letterSpacing: "0.12em", color: "#9d9586", textTransform: "uppercase", paddingBottom: "6px" }}>Product</div>
                  {activeProducts.map((p) => (
                    <div key={p.id} style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      padding: "10px 12px",
                      border: "1px solid var(--line)",
                      borderRadius: "8px",
                      background: "#fafcfb",
                      transition: "border-color 0.18s ease"
                    }}>
                      {/* Product image */}
                      <div style={{ width: "46px", height: "58px", borderRadius: "6px", overflow: "hidden", flexShrink: 0, border: "1px solid rgba(0,0,0,0.07)", background: "#f1f5f5" }}>
                        {p.imageUrl
                          ? <img src={p.imageUrl} alt={p.name} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center top" }} />
                          : <div style={{ width: "100%", height: "100%", background: "#e2e8f0", display: "grid", placeItems: "center", fontSize: "16px" }}>📦</div>
                        }
                      </div>
                      {/* Product info */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: "13px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</div>
                        <div style={{ fontSize: "11px", color: "var(--muted)", marginTop: "2px" }}>ID: {p.id}</div>
                        <div style={{ fontSize: "12px", fontWeight: 600, marginTop: "2px", color: "var(--teal)" }}>₹{p.price}</div>
                      </div>
                      {/* Remove button */}
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setRemoveProductId(p.id); setRemoveProductName(p.name); }}
                        title="Remove from category"
                        style={{ display: "grid", placeItems: "center", width: "28px", height: "28px", border: "1px solid #f1c7c2", borderRadius: "6px", background: "#fff8f7", color: "#a33d34", cursor: "pointer", flexShrink: 0, transition: "all 0.18s ease" }}
                        onMouseEnter={(e) => { e.currentTarget.style.background = "#a33d34"; e.currentTarget.style.color = "#fff"; }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = "#fff8f7"; e.currentTarget.style.color = "#a33d34"; }}
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })()}
      </div>

      {/* Edit / Create Category Modal */}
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
              <h3 style={{ margin: 0, fontSize: "17px", fontWeight: 700 }}>{editForm.id > 0 ? "Edit Category" : "Add New Category"}</h3>
              <button className="button subtle small" onClick={() => setEditModalOpen(false)}>✕</button>
            </div>
            <form onSubmit={handleSaveCategory}>
              <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: "12px" }}>
                <label style={{ display: "flex", flexDirection: "column", gap: "5px", fontWeight: "600", fontSize: "13px" }}>
                  Category Name *
                  <input
                    type="text"
                    required
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    placeholder="Enter category name"
                    style={{ padding: "9px 12px", borderRadius: "6px", border: "1px solid var(--line)", fontSize: "14px" }}
                  />
                </label>

                <label style={{ display: "flex", flexDirection: "column", gap: "5px", fontWeight: "600", fontSize: "13px" }}>
                  Description
                  <textarea
                    rows={2}
                    value={editForm.description}
                    onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                    placeholder="Brief description of products in this category"
                    style={{ padding: "9px 12px", borderRadius: "6px", border: "1px solid var(--line)", fontSize: "14px", resize: "none" }}
                  />
                </label>

                {/* Upload Image Card */}
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontWeight: "600", fontSize: "13px" }}>Category Image *</label>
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
                          alt="Category Preview"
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
                        {uploadingImage ? "Uploading image..." : "Upload Category Image"}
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
                    {existingCategoryWithSortOrder && (
                      <span style={{ fontSize: "11px", color: "#b45309", display: "block", marginTop: "2px" }}>
                        Order #{editForm.sortOrder} used by &ldquo;{existingCategoryWithSortOrder.name}&rdquo;.
                      </span>
                    )}
                  </div>
                  <label style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "18px", cursor: "pointer", fontSize: "13px", fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      checked={editForm.isActive}
                      onChange={(e) => setEditForm({ ...editForm, isActive: e.target.checked })}
                    />
                    Active on Storefront
                  </label>
                </div>
              </div>
              <div style={{ padding: "12px 20px", background: "#f9fafb", borderTop: "1px solid var(--line)", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button type="button" className="button subtle" onClick={() => setEditModalOpen(false)}>Cancel</button>
                <button type="submit" className="button primary" disabled={saving || uploadingImage}>
                  {saving ? "Saving..." : "Save Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Product Modal */}
      {addProductModalOpen && (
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
          onClick={() => setAddProductModalOpen(false)}
        >
          <div
            style={{
              background: "#ffffff",
              color: "#111a21",
              borderRadius: "12px",
              width: "100%",
              maxWidth: "600px",
              boxShadow: "0 10px 40px rgba(0, 0, 0, 0.25)",
              overflow: "hidden"
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ padding: "18px 24px", borderBottom: "1px solid var(--line)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0, fontSize: "18px" }}>Add Product to {selectedCategory?.name}</h3>
              <button className="button subtle small" onClick={() => setAddProductModalOpen(false)}>✕</button>
            </div>
            <div style={{ padding: "20px 24px" }}>
              <input
                type="text"
                placeholder="Search products by title or category..."
                value={searchProductQuery}
                onChange={(e) => setSearchProductQuery(e.target.value)}
                style={{ width: "100%", padding: "10px 14px", borderRadius: "6px", border: "1px solid var(--line)", marginBottom: "16px" }}
                autoFocus
              />
              <div style={{ maxHeight: "380px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "10px" }}>
                {filteredAvailableProducts.length === 0 ? (
                  <div style={{ padding: "30px", textAlign: "center" }} className="muted">
                    No matching products available to assign.
                  </div>
                ) : (
                  filteredAvailableProducts.map(prod => (
                    <div
                      key={prod.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "10px 14px",
                        background: "#f9fafb",
                        border: "1px solid #e5e7eb",
                        borderRadius: "8px"
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                        {prod.imageUrl ? (
                          <div style={{ width: "46px", height: "58px", borderRadius: "6px", overflow: "hidden", flexShrink: 0, border: "1px solid rgba(0,0,0,0.08)", background: "#f1f5f5" }}>
                            <img src={prod.imageUrl} alt={prod.name} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center top" }} />
                          </div>
                        ) : (
                          <div style={{ width: "46px", height: "58px", background: "#e2e8f0", borderRadius: "6px", flexShrink: 0, display: "grid", placeItems: "center", fontSize: "16px" }}>📦</div>
                        )}
                        <div>
                          <div style={{ fontWeight: 600, fontSize: "14px" }}>{prod.name}</div>
                          <div className="muted" style={{ fontSize: "12px" }}>₹{prod.price} &middot; Current Category: {prod.category?.name || "General"}</div>
                        </div>
                      </div>
                      <button
                        className="button primary small"
                        disabled={addingProductId === prod.id}
                        onClick={() => handleAddProduct(prod)}
                      >
                        {addingProductId === prod.id ? "Adding..." : "+ Add"}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteId && (
        <ConfirmDialog
          open={true}
          eyebrow="PRODUCT TAXONOMY"
          title="Delete Category"
          detail={deleteError || `Are you sure you want to delete "${deleteName || 'this category'}"? If products belong to this category, deletion will be safely rejected.`}
          confirmLabel={deleteError ? "Close" : "Delete"}
          cancelLabel="Cancel"
          danger={!deleteError}
          onConfirm={deleteError ? () => { setDeleteId(null); setDeleteName(""); setDeleteError(""); } : handleDeleteCategory}
          onCancel={() => { setDeleteId(null); setDeleteName(""); setDeleteError(""); }}
        />
      )}

      {/* Remove Product from Category Confirmation Modal */}
      {removeProductId && (
        <ConfirmDialog
          open={true}
          eyebrow="CATEGORY ASSIGNMENT"
          title="Remove Product from Category"
          detail={`Are you sure you want to remove "${removeProductName}" from "${selectedCategory?.name}"? The product will remain active in the store catalog.`}
          confirmLabel="Remove"
          cancelLabel="Cancel"
          danger
          onConfirm={() => handleRemoveProduct(removeProductId)}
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
