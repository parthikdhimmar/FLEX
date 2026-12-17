"use client";
import { Suspense, useState } from "react";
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
import FlexSelect from "@/components/store/FlexSelect";

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    })
    : "-";

const formatCancellationDeadline = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  date.setDate(date.getDate() + 2);
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const statusClass = (status = "") =>
  status.toLowerCase().replaceAll(" ", "").replaceAll("/", "");
function Content() {
  const sp = useSearchParams();
  const orderId = Number(sp.get("orderId"));
  const userId = getCurrentUserId();

  if (!orderId) {
    return (
      <PageFrame>
        <PageHeading
          title="CANCEL ORDER"
          subtitle="Choose an order before requesting cancellation."
        />
        <div className="api-message">
          <h3>No order selected</h3>
          <p>Open an order from My Orders to request cancellation.</p>
        </div>
      </PageFrame>
    );
  }

  if (!userId) {
    return (
      <PageFrame>
        <div className="cancel-page">
        <PageHeading
          title="CANCEL ORDER"
          subtitle="Review the order details and request cancellation within the allowed window."
        />
        <SignInRequired message="Sign in to request order cancellation." />
        </div>
      </PageFrame>
    );
  }

  return <CancelOrderForm orderId={orderId} userId={userId} />;
}

function CancelOrderForm({ orderId, userId }) {
  const { data, loading, error } = useApi(`/orders/${orderId}`, [orderId]);
  const [reason, setReason] = useState("Changed my mind"),
    [refundMethod, setRefundMethod] = useState("Original payment method"),
    [message, setMessage] = useState(""),
    [status, setStatus] = useState(""),
    [submitted, setSubmitted] = useState(false);
  const cancellationWindowOpen = data?.canCancel !== false;
  const canCancel = cancellationWindowOpen && !submitted;
  const currentStatus = data?.currentStatus || data?.status || "Processing";
  const cancellationDeadline = formatCancellationDeadline(data?.orderDate);

  const submit = async (e) => {
    e.preventDefault();
    if (!canCancel) return;
    setStatus("Submitting...");
    try {
      const r = await apiFetch("/order-requests/cancel", {
        method: "POST",
        body: JSON.stringify({
          userId,
          orderId,
          reason,
          message,
          refundMethod,
        }),
        });
      setSubmitted(true);
      setStatus(`Cancellation request #${r.requestNumber} submitted. The seller will review it next.`);
    } catch (err) {
      setStatus(err.message);
    }
  };
  return (
    <PageFrame>
      <div className="cancel-page">
        <PageHeading
          title="CANCEL ORDER"
          subtitle="Review the order details and request cancellation within the allowed window."
      />
      <ApiMessage loading={loading} error={error} empty={!data}>
        <div className="request-layout">
          <div>
            <div className="panel">
              <div className="panel-title">
                <h3>Order Summary</h3>
                <span className={`status-pill ${statusClass(currentStatus)}`}>
                  {currentStatus}
                </span>
              </div>
              <div className="order-summary-details">
                <p>
                  <Icon name="receipt" size={18} />
                  <span>
                    <small>Order number</small>
                    <strong>#{data?.orderNumber || "-"}</strong>
                  </span>
                </p>
                <p>
                  <Icon name="calendar" size={18} />
                  <span>
                    <small>Order date</small>
                    <strong>{formatDate(data?.orderDate)}</strong>
                  </span>
                </p>
                <p>
                  <Icon name="card" size={18} />
                  <span>
                    <small>Payment method</small>
                    <strong>{data?.paymentMethod || "-"}</strong>
                  </span>
                </p>
                <p>
                  <Icon name="cash" size={18} />
                  <span>
                    <small>Order total</small>
                    <strong className="summary-price">
                      {formatPrice(data?.totalAmount)}
                    </strong>
                  </span>
                </p>
              </div>
              {data?.items?.map((i) => (
                <div
                  className="request-product"
                  key={i.id}
                >
                  <img
                    src={i.imageUrl}
                    alt={i.productName}
                  />
                  <div>
                    <h3>{i.productName}</h3>
                    <strong className="request-product-price">
                      {formatPrice(i.unitPrice ?? i.price ?? i.product?.price)}
                    </strong>
                    <small className="request-product-total">
                      Qty {i.quantity || 0} · Item total {formatPrice((Number(i.unitPrice ?? i.price ?? i.product?.price) || 0) * (Number(i.quantity) || 0))}
                    </small>
                    <div className="request-product-meta">
                      <p>
                        <Icon name="tag" size={17} />
                        <span>
                          <small>Color</small>
                          <strong>{i.color || "-"}</strong>
                        </span>
                      </p>
                      <p>
                        <Icon name="ruler" size={17} />
                        <span>
                          <small>Size</small>
                          <strong>{i.size || "-"}</strong>
                        </span>
                      </p>
                      <p>
                        <Icon name="box" size={17} />
                        <span>
                          <small>Quantity</small>
                          <strong>{i.quantity || 0}</strong>
                        </span>
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
            <form className="panel" onSubmit={submit}>
            <h3>Cancellation details</h3>
            <div className={`cancel-eligibility-note ${submitted ? "is-submitted" : cancellationWindowOpen ? "is-open" : "is-closed"}`} role="status">
              <Icon name={submitted || cancellationWindowOpen ? "check" : "alert"} size={18} />
              <div>
                <strong>
                  {submitted
                    ? "Cancellation request submitted"
                    : cancellationWindowOpen
                      ? "Cancellation is still available"
                      : "Cancellation is no longer available"}
                </strong>
                <p>
                  {submitted
                    ? "Your request is now awaiting seller review. You do not need to submit it again."
                    : cancellationWindowOpen
                    ? `This order is currently ${currentStatus}. You can submit one cancellation request until ${cancellationDeadline}. The seller must review it before cancellation and refund are confirmed.`
                    : `The cancellation window ended on ${cancellationDeadline}. This order cannot be cancelled from this page.`}
                </p>
              </div>
            </div>
            <div className="field">
              <label>Why are you cancelling?</label>
              <FlexSelect
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              >
                <option>Changed my mind</option>
                <option>Ordered by mistake</option>
                <option>Found a better option</option>
                <option>Delivery is too late</option>
                <option>Other</option>
              </FlexSelect>
            </div>
            <div className="field" style={{ marginTop: 18 }}>
              <label>Refund method</label>
              <FlexSelect
                value={refundMethod}
                onChange={(e) => setRefundMethod(e.target.value)}
              >
                <option>Original payment method</option>
                <option>FLEX wallet</option>
              </FlexSelect>
            </div>
            <div className="field" style={{ marginTop: 18 }}>
              <label>Additional message (optional)</label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </div>
            {status && (
              <p className={`demo-note${status.endsWith("...") ? " is-pending" : ""}`}>
                {status}
              </p>
            )}
            <button className="primary-button" style={{ width: "100%" }} disabled={!canCancel}>
              <Icon name="x" />
              {submitted ? "Cancellation request submitted" : canCancel ? "Submit cancellation request" : "Cancellation unavailable"}
            </button>
          </form>
        </div>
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
