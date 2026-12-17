"use client";

import { useEffect, useState } from "react";
import AdminShell from "../../components/AdminShell";
import { apiFetch } from "../../lib/api";
import { PageHeader, PageActions, ConfirmDialog } from "../../components/AdminUI";

export default function TrendingPage() {
  const [trendingProducts, setTrendingProducts] = useState([]);
  const [allProducts, setAllProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  
  // Add modal state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [savingReorder, setSavingReorder] = useState(false);
  const [removingId, setRemovingId] = useState(null);
  const [removingName, setRemovingName] = useState("");

  // Toast state
  const [toast, setToast] = useState(null);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 3800);
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const [trending, products] = await Promise.all([
        apiFetch("/admin/trending"),
        apiFetch("/products?status=Published")
      ]);
      setTrendingProducts(trending || []);
      setAllProducts(products || []);
      setError("");
    } catch (err) {
      setError(err.message || "Failed to load trending products.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const movePosition = async (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= trendingProducts.length) return;

    const updated = [...trendingProducts];
    const [moved] = updated.splice(index, 1);
    updated.splice(targetIndex, 0, moved);

    // Re-assign ranks 1..N
    const reordered = updated.map((item, i) => ({
      ...item,
      trendingRank: i + 1
    }));
    setTrendingProducts(reordered);

    try {
      setSavingReorder(true);
      const payload = reordered.map(item => ({ productId: item.id, rank: item.trendingRank }));
      await apiFetch("/admin/trending/reorder", {
        method: "PUT",
        body: JSON.stringify(payload)
      });
      showToast(`Position shifted to #${targetIndex + 1}!`);
    } catch (err) {
      showToast("Failed to save reordered rank: " + err.message, "error");
      await loadData();
    } finally {
      setSavingReorder(false);
    }
  };

  const handleAssignToTrending = async (product) => {
    try {
      const nextRank = trendingProducts.length + 1;
      await apiFetch("/admin/trending/assign", {
        method: "POST",
        body: JSON.stringify({ productId: product.id, rank: nextRank })
      });
      setAddModalOpen(false);
      await loadData();
      showToast(`Added "${product.name}" to Trending carousel at position #${nextRank}!`);
    } catch (err) {
      showToast("Failed to add to trending: " + err.message, "error");
    }
  };

  const handleRemoveFromTrending = async () => {
    if (!removingId) return;
    try {
      await apiFetch(`/admin/trending/${removingId}`, { method: "DELETE" });
      const name = removingName;
      setRemovingId(null);
      setRemovingName("");
      await loadData();
      showToast(`Removed "${name || 'product'}" from Trending showcase.`);
    } catch (err) {
      showToast("Failed to remove: " + err.message, "error");
    }
  };

  const availableProducts = allProducts.filter(
    p => !trendingProducts.some(t => t.id === p.id) &&
         (p.name?.toLowerCase().includes(searchQuery.toLowerCase()) || 
          p.category?.name?.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <AdminShell active="trending">
      <PageHeader
        eyebrow="STOREFRONT SPOTLIGHT"
        title="Trending Products"
        detail="Control the exact carousel sequence (01 to 07) displayed on the customer Trending page."
        action={
          <PageActions>
            <button className="button primary" onClick={() => { setSearchQuery(""); setAddModalOpen(true); }}>
              + Add Product to Trending
            </button>
          </PageActions>
        }
      />

      {error && <div className="admin-alert error">{error}</div>}

      <div className="content-card" style={{ marginTop: "24px", padding: "20px 24px", borderRadius: "10px", boxShadow: "0 4px 18px rgba(0,0,0,0.06)" }}>
        <div className="content-card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: "16px", borderBottom: "1px solid var(--line)" }}>
          <div>
            <h3 style={{ margin: 0, fontSize: "20px" }}>Active Trending Showcase ({trendingProducts.length} items)</h3>
            <span className="muted" style={{ fontSize: "13px" }}>Use Up / Down arrows to adjust carousel display sequence in real-time.</span>
          </div>
          {savingReorder && <span style={{ color: "#d4af37", fontSize: "13px", fontWeight: "600" }}>Updating sequence...</span>}
        </div>

        {loading ? (
          <div style={{ padding: "40px", textAlign: "center" }} className="muted">Loading trending showcase...</div>
        ) : trendingProducts.length === 0 ? (
          <div style={{ padding: "60px", textAlign: "center" }} className="muted">
            No products are currently pinned to Trending. Click "+ Add Product to Trending" to start curating.
          </div>
        ) : (
          <div className="table-wrap" style={{ marginTop: "14px" }}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th style={{ width: "90px" }}>Position</th>
                  <th style={{ width: "90px" }}>Preview</th>
                  <th>Product Title</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Seller</th>
                  <th style={{ width: "170px" }}>Reorder Sequence</th>
                  <th style={{ textAlign: "right" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {trendingProducts.map((p, index) => (
                  <tr key={p.id}>
                    <td>
                      <span className="badge" style={{ fontSize: "14px", fontWeight: "800", color: "#b38924", background: "rgba(212,175,55,0.15)", padding: "5px 12px", borderRadius: "6px" }}>
                        {String(index + 1).padStart(2, "0")}
                      </span>
                    </td>
                    <td>
                      {p.imageUrl ? (
                        <div style={{ width: "54px", height: "68px", borderRadius: "8px", overflow: "hidden", border: "1px solid rgba(0,0,0,0.08)", background: "#fafafa" }}>
                          <img src={p.imageUrl} alt={p.name} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center top" }} />
                        </div>
                      ) : (
                        <div style={{ width: "54px", height: "68px", backgroundColor: "#e2e8f0", borderRadius: "8px" }} />
                      )}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: "15px" }}>{p.name}</div>
                      <div className="muted" style={{ fontSize: "12px" }}>Product ID: {p.id}</div>
                    </td>
                    <td>
                      <span className="badge" style={{ background: "rgba(0,0,0,0.05)", padding: "4px 8px", borderRadius: "4px", fontSize: "12px" }}>
                        {p.categoryName || "Uncategorized"}
                      </span>
                    </td>
                    <td><strong>₹{p.price}</strong></td>
                    <td>
                      <span style={{ fontSize: "12px", color: "var(--muted)", background: "rgba(0,0,0,0.04)", padding: "3px 8px", borderRadius: "4px" }}>
                        {p.sellerName || "FLEX"}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: "6px" }}>
                        <button
                          type="button"
                          className="button subtle small reorder-btn"
                          disabled={index === 0 || savingReorder}
                          onClick={() => movePosition(index, -1)}
                          style={{
                            padding: "6px 12px",
                            fontWeight: "600",
                            transition: "all 0.2s ease"
                          }}
                          onMouseEnter={(e) => {
                            if (index !== 0) {
                              e.currentTarget.style.background = "#d4af37";
                              e.currentTarget.style.color = "#000";
                            }
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = "";
                            e.currentTarget.style.color = "";
                          }}
                        >
                          ▲ Up
                        </button>
                        <button
                          type="button"
                          className="button subtle small reorder-btn"
                          disabled={index === trendingProducts.length - 1 || savingReorder}
                          onClick={() => movePosition(index, 1)}
                          style={{
                            padding: "6px 12px",
                            fontWeight: "600",
                            transition: "all 0.2s ease"
                          }}
                          onMouseEnter={(e) => {
                            if (index !== trendingProducts.length - 1) {
                              e.currentTarget.style.background = "#d4af37";
                              e.currentTarget.style.color = "#000";
                            }
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = "";
                            e.currentTarget.style.color = "";
                          }}
                        >
                          ▼ Down
                        </button>
                      </div>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <button
                        className="btn-action btn-delete"
                        onClick={(e) => { e.stopPropagation(); setRemovingId(p.id); setRemovingName(p.name); }}
                        title="Remove from Trending"
                        style={{ padding: "6px 12px", fontSize: "12px" }}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Product Modal */}
      {addModalOpen && (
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
          onClick={() => setAddModalOpen(false)}
        >
          <div
            style={{
              background: "#ffffff",
              color: "#111a21",
              borderRadius: "12px",
              width: "100%",
              maxWidth: "540px",
              maxHeight: "85vh",
              overflowY: "auto",
              boxShadow: "0 10px 40px rgba(0, 0, 0, 0.25)"
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ padding: "18px 24px", borderBottom: "1px solid var(--line)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0, fontSize: "18px" }}>Feature Product in Trending</h3>
              <button className="button subtle small" onClick={() => setAddModalOpen(false)}>✕</button>
            </div>
            <div style={{ padding: "20px 24px" }}>
              <input
                type="text"
                placeholder="Search catalog by title or category..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ width: "100%", padding: "10px 14px", borderRadius: "6px", border: "1px solid var(--line)", marginBottom: "16px" }}
                autoFocus
              />

              <div style={{ maxHeight: "380px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "10px" }}>
                {availableProducts.length === 0 ? (
                  <div style={{ padding: "30px", textAlign: "center" }} className="muted">
                    No matching products available to add.
                  </div>
                ) : (
                  availableProducts.map((prod) => (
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
                          <div className="muted" style={{ fontSize: "12px" }}>₹{prod.price} &middot; {prod.category?.name || "General"}</div>
                        </div>
                      </div>
                      <button className="button primary small" onClick={() => handleAssignToTrending(prod)}>
                        + Feature
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Remove Confirmation */}
      {removingId && (
        <ConfirmDialog
          open={true}
          eyebrow="STOREFRONT SPOTLIGHT"
          title="Remove from Trending"
          detail={`Are you sure you want to remove "${removingName || 'this product'}" from the storefront Trending carousel? The product remains active in the store catalog.`}
          confirmLabel="Remove"
          cancelLabel="Cancel"
          danger
          onConfirm={handleRemoveFromTrending}
          onCancel={() => { setRemovingId(null); setRemovingName(""); }}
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
