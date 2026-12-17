"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  PageFrame,
  PageHeading,
  ApiMessage,
  useApi,
  apiFetch,
  SignInRequired,
  getCurrentUserId,
  formatPrice,
  Icon,
} from "@/components/store/StoreUI";
import { apiUpload } from "@/lib/api";
import FlexSelect from "@/components/store/FlexSelect";

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "-";

function Content() {
  const sp = useSearchParams();
  const orderIdParam = sp.get("orderId");
  const orderId = Number(orderIdParam);
  const [userId, setUserId] = useState(null);
  const [userReady, setUserReady] = useState(false);

  useEffect(() => {
    setUserId(getCurrentUserId());
    setUserReady(true);
  }, []);

  if (!userReady) {
    return (
      <PageFrame>
        <PageHeading
          title="RETURN REQUEST"
          subtitle="Tell us what went wrong and we will make your return simple."
        />
        <div className="api-message" role="status" aria-live="polite">
          <p>Preparing your return request...</p>
        </div>
      </PageFrame>
    );
  }

  if (!orderId) {
    return (
      <PageFrame>
        <PageHeading
          title="RETURN REQUEST"
          subtitle="Choose an order before starting a return."
        />
        <div className="api-message">
          <h3>No order selected</h3>
          <p>Open a delivered order from My Orders to request a return.</p>
        </div>
      </PageFrame>
    );
  }

  if (!userId) {
    return (
      <PageFrame>
        <PageHeading
          title="RETURN REQUEST"
          subtitle="Tell us what went wrong and we will make your return simple."
        />
        <SignInRequired message="Sign in to request a product return." />
      </PageFrame>
    );
  }

  return (
    <ReturnRequestForm
      orderId={orderId}
      userId={userId}
    />
  );
}

function ReturnRequestForm({ orderId, userId }) {
  const response = useApi(`/orders/${orderId}`, [orderId]);
  const data = response.data;
  const loading = response.loading;
  const error = response.error;
  const [form, setForm] = useState({
      reason: "Size does not fit",
      itemCondition: "Unused with original tags",
      refundMethod: "Original payment method",
      message: "",
    }),
    [status, setStatus] = useState(""),
    [images, setImages] = useState([]);
  const submit = async (e) => {
    e.preventDefault();
    setStatus("Submitting...");
    try {
      const r = await apiFetch("/order-requests/return", {
        method: "POST",
        body: JSON.stringify({
          userId,
          orderId,
          productId: data.items[0].productId,
          ...form,
          imageUrls: images,
        }),
      });
      setStatus(`Return request #${r.requestNumber} submitted.`);
    } catch (err) {
      setStatus(err.message);
    }
  };
  const item = data?.items?.[0];
  return (
    <PageFrame>
      <div className="return-page">
      <PageHeading
        title="RETURN REQUEST"
        subtitle="Tell us what went wrong and we will make your return simple."
      />
      <ApiMessage loading={loading} error={error} empty={!data}>
        <>
          <div className="request-layout">
            <div>
              <div className="panel">
                <div className="panel-title">
                  <h3>Order details</h3>
                  <span className="status-pill delivered">Delivered</span>
                </div>
                {item && (
                  <div className="request-product">
                    <img src={item.imageUrl} alt={item.productName} />
                    <div>
                      <h2>{item.productName}</h2>
                      <strong className="request-product-price">
                        {formatPrice(item.unitPrice ?? item.price ?? item.product?.price)}
                      </strong>
                      <small className="request-product-total">
                        Qty {item.quantity || 0} · Item total {formatPrice((Number(item.unitPrice ?? item.price ?? item.product?.price) || 0) * (Number(item.quantity) || 0))}
                      </small>
                      <div className="request-product-meta">
                        <p>
                          <Icon name="receipt" size={17} />
                          <span>
                            <small>Order number</small>
                            <strong>#{data.orderNumber}</strong>
                          </span>
                        </p>
                        <p>
                          <Icon name="calendar" size={17} />
                          <span>
                            <small>Delivered on</small>
                            <strong>
                              {formatDate(
                                data.estimatedDeliveryDate || data.estimatedDelivery,
                              )}
                            </strong>
                          </span>
                        </p>
                        <p>
                          <Icon name="ruler" size={17} />
                          <span>
                            <small>Size</small>
                            <strong>{item.size || "-"}</strong>
                          </span>
                        </p>
                        <p>
                          <Icon name="tag" size={17} />
                          <span>
                            <small>Color</small>
                            <strong>{item.color || "-"}</strong>
                          </span>
                        </p>
                        <p>
                          <Icon name="box" size={17} />
                          <span>
                            <small>Quantity</small>
                            <strong>{item.quantity || 0}</strong>
                          </span>
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              <div className="panel">
                <h3>Return Policy</h3>
                <p>
                  <Icon name="check" /> Eligible within 30 days of delivery
                </p>
                <p>
                  <Icon name="check" /> Item must be unused and in original
                  condition
                </p>
                <p>
                  <Icon name="check" /> Tags and packaging should be intact
                </p>
              </div>
            </div>
            <form className="panel" onSubmit={submit}>
              <h3>Return details</h3>
              <div className="field">
                <label>Why are you returning this item?</label>
                <FlexSelect
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                >
                  <option>Size does not fit</option>
                  <option>Product is damaged</option>
                  <option>Wrong product received</option>
                  <option>Quality issue</option>
                  <option>Changed my mind</option>
                </FlexSelect>
              </div>
              <div className="field" style={{ marginTop: 16 }}>
                <label>Item condition</label>
                <FlexSelect
                  value={form.itemCondition}
                  onChange={(e) =>
                    setForm({ ...form, itemCondition: e.target.value })
                  }
                >
                  <option>Unused with original tags</option>
                  <option>Opened but unused</option>
                  <option>Damaged on arrival</option>
                </FlexSelect>
              </div>
              <div className="field" style={{ marginTop: 16 }}>
                <label>Preferred refund method</label>
                <FlexSelect
                  value={form.refundMethod}
                  onChange={(e) =>
                    setForm({ ...form, refundMethod: e.target.value })
                  }
                >
                  <option>Original payment method</option>
                  <option>FLEX wallet</option>
                </FlexSelect>
              </div>
              <div className="field" style={{ marginTop: 16 }}>
                <label>Add photos (optional)</label>
                <p className="field-help">Up to 3 photos can help us review your request.</p>
                <div className="upload-grid">
                  {[0, 1, 2].map((index) => (
                    <label className="upload-box" key={index}>
                      {images[index] ? (
                        <img
                          className="upload-preview"
                          src={images[index]}
                          alt={`Uploaded return item image ${index + 1}`}
                        />
                      ) : (
                        <Icon name="upload" />
                      )}
                      <small className="upload-label">
                        {images[index] ? "Image uploaded" : "Upload image"}
                      </small>
                      <small className="upload-hint">
                        {images[index] ? "Ready to submit" : "JPG, PNG up to 5MB"}
                      </small>
                      <input
                        hidden
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          try {
                            setStatus("Uploading image...");
                            const uploaded = await apiUpload(file);
                            setImages((current) => {
                              const next = [...current];
                              next[index] = uploaded.url;
                              return next;
                            });
                            setStatus("Image uploaded successfully.");
                          } catch (err) {
                            setStatus(err.message);
                          }
                        }}
                      />
                    </label>
                  ))}
                </div>
              </div>
              <div className="field" style={{ marginTop: 16 }}>
                <label>Additional message (optional)</label>
                <textarea
                  value={form.message}
                  onChange={(e) =>
                    setForm({ ...form, message: e.target.value })
                  }
                />
              </div>
              {status && <p className="demo-note">{status}</p>}
              <button className="primary-button" style={{ width: "100%" }}>
                Submit return request
              </button>
            </form>
          </div>
          <div className="panel process-strip">
            <div className="process-step">
              <span>
                <Icon name="edit" />
              </span>
              <h4>Request Submitted</h4>
              <p>We receive your request.</p>
            </div>
            <div className="process-step">
              <span>
                <Icon name="truck" />
              </span>
              <h4>Pickup Scheduled</h4>
              <p>Pickup from your address.</p>
            </div>
            <div className="process-step">
              <span>
                <Icon name="box" />
              </span>
              <h4>Item Received</h4>
              <p>Our team checks the item.</p>
            </div>
            <div className="process-step">
              <span>
                <Icon name="bag" />
              </span>
              <h4>Refund Processed</h4>
              <p>Refund to your selected method.</p>
            </div>
          </div>
        </>
      </ApiMessage>
      </div>
    </PageFrame>
  );
}
export default function Page() {
  return (
    <Suspense>
      <Content />
    </Suspense>
  );
}
