"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import {
  AccountLayout,
  PageHeading,
  ApiMessage,
  useApi,
  Icon,
  formatPrice,
} from "@/components/store/StoreUI";
import { showToast } from "@/lib/toast";
const steps = [
  ["Order Confirmed", "check"],
  ["Packed", "box"],
  ["Shipped", "shipping"],
  ["In Transit", "truck"],
  ["Out for Delivery", "pin"],
  ["Delivered", "box"],
];

function BillingPrice({ value }) {
  const [sign, amount] = formatPrice(value).split("\u20B9");
  return <>{sign}<i className="tracking-currency-symbol">{"\u20B9"}</i>{amount}</>;
}

const getRequestIcon = (status, requestType) => {
  if (status.includes("Refund")) return "wallet";
  if (status.includes("Pickup")) return "truck";
  if (status.includes("Received") || status.includes("Delivered")) return "box";
  if (requestType === "Return") return "rotate";
  return "check";
};

const statusClass = (status = "") =>
  status.toLowerCase().replaceAll(" ", "").replaceAll("/", "");

const getDeliveryProgressIndex = (timeline, status) => {
  const statusIndex = {
    processing: 0,
    orderconfirmed: 0,
    packed: 1,
    shipped: 2,
    intransit: 3,
    outfordelivery: 4,
    delivered: 5,
  }[statusClass(status)];
  if (typeof statusIndex === "number") return statusIndex;
  const currentEventIndex = timeline.findIndex((event) => event?.isCurrent);
  return currentEventIndex >= 0 ? currentEventIndex : 0;
};

const formatDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatTimelineDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const dateText = date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  if (date.getHours() === 0 && date.getMinutes() === 0) return dateText;
  return `${dateText} - ${date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
};

const getTimelineDateLabel = (event) => {
  if (event?.statusDate) return formatTimelineDate(event.statusDate);
  if (event?.isCompleted && event?.estimatedDate) return formatDate(event.estimatedDate);
  return "Upcoming";
};

const getFallbackRequestTimeline = (requestType, status, startDate) => {
  const statuses = requestType === "Return"
    ? ["Requested", "Approved", "Pickup Scheduled", "In Transit", "Item Received", "Refund Processing", "Refund Completed"]
    : ["Requested", "Confirmed", "Refund Processing", "Refund Completed"];
  if (status === "Rejected") statuses.push("Rejected");
  const currentIndex = Math.max(
    statuses.findIndex((value) => value.toLowerCase() === status.toLowerCase()),
    0
  );
  const start = new Date(startDate || Date.now());

  return statuses.map((value, index) => {
    const estimatedDate = new Date(start);
    estimatedDate.setDate(estimatedDate.getDate() + index);
    return {
      status: value,
      statusDate: index <= currentIndex ? start.toISOString() : null,
      estimatedDate: estimatedDate.toISOString(),
      isCompleted: index <= currentIndex,
      isCurrent: index === currentIndex,
    };
  });
};

function getStatusMeta(status, request) {
  if (request?.status === "Refund Processing") {
    return {
      title: "Refund processing",
      subtitle: "Your refund has been approved for processing.",
      message: "Your refund is being processed to the original payment method. Please allow 5–7 business days once completed.",
      icon: "wallet",
      tone: "returned",
      requestLabel: request.requestType === "Return" ? "Return reference" : "Cancellation reference",
      requestStatus: request.status,
    };
  }
  if (request?.status === "Refund Completed") {
    return {
      title: "Refund completed",
      subtitle: "Your refund has been completed.",
      message: "Please allow 5–7 business days for the amount to appear in your original payment method.",
      icon: "wallet",
      tone: "returned",
      requestLabel: request.requestType === "Return" ? "Return reference" : "Cancellation reference",
      requestStatus: request.status,
    };
  }
  if (request?.status === "Rejected") {
    return {
      title: "Request declined",
      subtitle: "Your service request was declined after review.",
      message: "Please contact FLEX support if you need help with this decision.",
      icon: "x",
      tone: "cancelled",
      requestLabel: request.requestType === "Return" ? "Return reference" : "Cancellation reference",
      requestStatus: request.status,
    };
  }
  if (request && status !== "Cancelled" && status !== "Returned") {
    const isReturn = request.requestType === "Return";
    const requestStatus = request.status || "Requested";
    return {
      title: isReturn ? "Return request received" : "Cancellation request received",
      subtitle: isReturn ? "Your return request is being reviewed." : "Your cancellation request is being reviewed.",
      message: requestStatus === "Refund Processing"
        ? "Your refund is being processed to the original payment method."
        : "We will update you when the seller reviews your request.",
      icon: isReturn ? "rotate" : "check",
      tone: isReturn ? "returned" : "requested",
      requestLabel: isReturn ? "Return reference" : "Cancellation reference",
      requestStatus,
    };
  }
  if (status === "Cancelled") {
    return {
      title: "Order cancelled",
      subtitle: "Your cancellation has been confirmed.",
      message: "This order will not be shipped or delivered.",
      icon: "x",
      tone: "cancelled",
      requestLabel: "Cancellation reference",
      requestStatus: request?.status || "Confirmed",
    };
  }

  if (status === "Returned") {
    return {
      title: "Return request received",
      subtitle: "Your return request is now being reviewed.",
      message: "We will update you when pickup or refund processing begins.",
      icon: "rotate",
      tone: "returned",
      requestLabel: "Return reference",
      requestStatus: request?.status || "Requested",
    };
  }

  return {
    subtitle: "Here's the latest update on your order.",
    message: "Your order is moving through the FLEX delivery network.",
    icon: "truck",
    tone: statusClass(status || "Processing"),
    requestLabel: "",
    requestStatus: "",
  };
}
function Content() {
  const sp = useSearchParams();
  const id = sp.get("orderId");

  if (!id) {
    return (
      <AccountLayout active="orders">
        <div className="tracking-page">
          <PageHeading
            title="TRACK ORDER"
            subtitle="Choose an order before opening tracking."
          />
          <div className="api-message">
            <h3>No order selected</h3>
            <p>Open an order from My Orders to view tracking details.</p>
          </div>
        </div>
      </AccountLayout>
    );
  }

  return <TrackingDetails id={id} />;
}

function TrackingDetails({ id }) {
  const { data, loading, error } = useApi(`/orders/${id}/tracking`, [id]);
  const currentStatus = data?.currentStatus || "Processing";
  const isTerminal = currentStatus === "Cancelled" || currentStatus === "Returned";
  const isRequestFlow = isTerminal || Boolean(data?.serviceRequest);
  const statusMeta = getStatusMeta(currentStatus, data?.serviceRequest);
  const requestType = data?.serviceRequest?.requestType ||
    (currentStatus === "Returned" ? "Return" : currentStatus === "Cancelled" ? "Cancellation" : "");
  const requestStatus = data?.serviceRequest?.status || statusMeta.requestStatus;
  const requestTimeline = data?.serviceRequest?.statusTimeline?.length
    ? data.serviceRequest.statusTimeline
    : requestType
      ? getFallbackRequestTimeline(
          requestType,
          requestStatus,
          data?.serviceRequest?.requestDate || data?.orderDate
        )
      : [];
  const deliveryTimeline = data?.deliveryTimeline || data?.timeline || [];
  const deliveryProgressIndex = getDeliveryProgressIndex(
    deliveryTimeline,
    currentStatus,
  );
  const deliveryProgress = 10 + (deliveryProgressIndex / (steps.length - 1)) * 80;
  const getOrderSummaryText = () => {
    const items = (data?.items || [])
      .map((item) => {
        const unitPrice = Number(item.unitPrice) || 0;
        const quantity = Number(item.quantity) || 0;
        const lineTotal = Number(item.lineTotal) || unitPrice * quantity;
        return `${item.productName || "Ordered product"} x${quantity} - ${formatPrice(lineTotal)}`;
      })
      .join("\n");

    return [
      "FLEX ORDER SUMMARY",
      `Order: #${data?.orderNumber || id}`,
      `Date: ${formatTimelineDate(data?.orderDate) || "-"}`,
      "",
      items,
      "",
      `Subtotal: ${formatPrice(data?.subtotal)}`,
      `Shipping: ${formatPrice(data?.shipping)}`,
      `Tax: ${formatPrice(data?.tax)}`,
      `Total paid: ${formatPrice(data?.totalAmount)}`,
      `Payment method: ${data?.paymentMethod || "UPI"}`,
    ].join("\n");
  };
  const downloadOrderSummary = async () => {
    const billingContent = document.querySelector(".tracking-billing-content");
    if (!billingContent) {
      showToast("Order summary is not ready to download.", "error");
      return;
    }

    const exportRoot = document.createElement("div");
    exportRoot.className = "tracking-page tracking-pdf-export";
    exportRoot.style.position = "fixed";
    exportRoot.style.left = "-100000px";
    exportRoot.style.top = "0";
    exportRoot.style.width = "1000px";
    exportRoot.style.padding = "42px";
    exportRoot.style.background = "#eef2f0";
    exportRoot.style.boxSizing = "border-box";
    exportRoot.style.zIndex = "-1";

    const brand = document.createElement("div");
    brand.className = "tracking-pdf-export-brand";
    brand.textContent = "FLEX";
    const exportTitle = document.createElement("h1");
    exportTitle.textContent = "Order receipt";
    const exportMeta = document.createElement("p");
    exportMeta.textContent = `Order #${data?.orderNumber || id}  |  ${formatTimelineDate(data?.orderDate) || "-"}`;
    const exportAddress = document.createElement("p");
    exportAddress.textContent = data?.shippingAddress || "Shipping address unavailable";
    const exportHeader = document.createElement("div");
    exportHeader.className = "tracking-pdf-export-header";
    exportHeader.append(brand, exportTitle, exportMeta, exportAddress);

    const billingClone = billingContent.cloneNode(true);
    billingClone.querySelectorAll("button").forEach((button) => button.remove());
    billingClone.querySelectorAll("img").forEach((image) => {
      const imageSource = image.getAttribute("src");
      if (imageSource && !imageSource.startsWith("/api/image-proxy")) {
        image.setAttribute(
          "src",
          `/api/image-proxy?url=${encodeURIComponent(imageSource)}`
        );
      }
    });
    exportRoot.append(exportHeader, billingClone);
    document.body.appendChild(exportRoot);

    showToast("Preparing your order PDF...");

    try {
      const images = [...exportRoot.querySelectorAll("img")];
      await Promise.all(
        images.map(
          (image) =>
            new Promise((resolve) => {
              if (image.complete) {
                resolve();
                return;
              }
              image.addEventListener("load", resolve, { once: true });
              image.addEventListener("error", resolve, { once: true });
            })
        )
      );

      const canvas = await html2canvas(exportRoot, {
        backgroundColor: "#eef2f0",
        scale: 2,
        useCORS: true,
        logging: false,
        imageTimeout: 15000,
      });
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const margin = 12;
      const pageWidth = 210;
      const pageHeight = 297;
      const contentWidth = pageWidth - margin * 2;
      const sourcePageHeight = Math.floor(
        ((pageHeight - margin * 2) * canvas.width) / contentWidth
      );
      let sourceTop = 0;
      let pageIndex = 0;

      pdf.setProperties({
        title: `FLEX order ${data?.orderNumber || id}`,
        subject: "FLEX order receipt",
        author: "FLEX",
      });

      while (sourceTop < canvas.height) {
        const sliceHeight = Math.min(sourcePageHeight, canvas.height - sourceTop);
        const slice = document.createElement("canvas");
        slice.width = canvas.width;
        slice.height = sliceHeight;
        slice.getContext("2d").drawImage(
          canvas,
          0,
          sourceTop,
          canvas.width,
          sliceHeight,
          0,
          0,
          canvas.width,
          sliceHeight
        );

        if (pageIndex > 0) pdf.addPage();
        const imageHeight = (slice.height * contentWidth) / slice.width;
        pdf.addImage(slice.toDataURL("image/png"), "PNG", margin, margin, contentWidth, imageHeight);
        sourceTop += sliceHeight;
        pageIndex += 1;
      }

      pdf.save(`flex-order-${data?.orderNumber || id}.pdf`);
      showToast("Order PDF downloaded.");
    } catch (downloadError) {
      console.error("Unable to create order PDF", downloadError);
      showToast("Unable to create the order PDF right now.", "error");
    } finally {
      exportRoot.remove();
    }
  };
  const shareOrder = async () => {
    const shareText = getOrderSummaryText();
    try {
      if (navigator.share) {
        await navigator.share({
          title: `FLEX order ${data?.orderNumber || id}`,
          text: shareText,
          url: window.location.href,
        });
        return;
      }

      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(window.location.href);
        showToast("Order tracking link copied.");
        return;
      }

      showToast("Copy the order link from your browser to share.", "error");
    } catch (shareError) {
      if (shareError?.name !== "AbortError") {
        showToast("Unable to share this order right now.", "error");
      }
    }
  };

  return (
    <AccountLayout active="orders">
      <div className="tracking-page">
      <PageHeading
        title="TRACK ORDER"
        subtitle={statusMeta.subtitle}
      />
      <ApiMessage loading={loading} error={error} empty={!data}>
        <>
          <div className="panel tracking-card">
            <div className="tracking-summary">
              <div>
                <small>ORDER NUMBER</small>
                <h3>#{data?.orderNumber}</h3>
              </div>
              <div>
                <small>ORDER DATE</small>
                <p>
                  {formatTimelineDate(data?.orderDate)}
                </p>
              </div>
              <div>
                <small>SHIPPING ADDRESS</small>
                <p>{data?.shippingAddress}</p>
              </div>
              <div>
                <small>ITEMS</small>
                <div className="tracking-products">
                  {data?.items?.map((i, x) => (
                    <Link
                      className="tracking-product"
                      href={`/products/${i.productId}`}
                      key={`${i.productId || "item"}-${x}`}
                    >
                      <img src={i.imageUrl} alt={i.productName || "Ordered product"} />
                      <span>
                        <strong>{i.productName || "Ordered product"}</strong>
                        <b className="tracking-product-price">
                          {formatPrice(i.unitPrice ?? i.price ?? i.product?.price)}
                        </b>
                        <small>Qty {i.quantity || 0}</small>
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
              <div>
                <small>{isRequestFlow ? "REQUEST STATUS" : "ESTIMATED DELIVERY"}</small>
                {isRequestFlow ? (
                  <div className={`tracking-summary-status ${statusMeta.tone}`}>
                    <Icon name={statusMeta.icon} size={18} />
                    <strong>{requestStatus}</strong>
                  </div>
                ) : (
                  <>
                    <h3>{formatDate(data?.estimatedDelivery)}</h3>
                    <span className={`status-pill ${statusClass(currentStatus)}`}>
                      {currentStatus}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
          {isRequestFlow && (
            <section className={`tracking-status-card ${statusMeta.tone}`}>
              <div className="tracking-status-icon">
                <Icon name={statusMeta.icon} size={24} />
              </div>
              <div className="tracking-status-copy">
                <span>ORDER UPDATE</span>
                <h2>{statusMeta.title}</h2>
                <p>{statusMeta.message}</p>
                {data?.serviceRequest?.requestNumber && (
                  <div className="tracking-request-meta">
                    <span>
                      {statusMeta.requestLabel}: {data.serviceRequest.requestNumber}
                    </span>
                    <span>Status: {statusMeta.requestStatus}</span>
                  </div>
                )}
              </div>
            </section>
          )}
          {!isRequestFlow && (
            <section className="panel tracking-progress tracking-delivery-history">
              <div className="tracking-section-heading">
                <small>DELIVERY HISTORY</small>
                <h3>Order delivery</h3>
              </div>
              <div className="timeline">
                <div
                  className="tracking-truck-route"
                  style={{ "--delivery-progress": `${deliveryProgress}%` }}
                  aria-hidden="true"
                >
                  <img src="/assets/images/truck-gif.gif" alt="" />
                </div>
                {steps.map(([name, icon], index) => {
                  const event = deliveryTimeline[index];
                  return (
                    <div
                      className={`timeline-step ${event?.isCompleted ? "done" : ""} ${event?.isCurrent ? "current" : ""}`}
                      key={name}
                    >
                      <div className="timeline-icon">
                        <Icon name={icon} />
                      </div>
                      <strong>{name}</strong>
                      <p className={`muted ${event?.statusDate || event?.isCompleted ? "" : "timeline-upcoming"}`}>
                        {getTimelineDateLabel(event)}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
          {isRequestFlow && requestTimeline.length > 0 && (
            <section className="panel tracking-progress tracking-request-progress">
              <div className="tracking-section-heading">
                <small>
                  {requestType === "Return"
                    ? "RETURN TRACKING"
                    : "CANCELLATION TRACKING"}
                </small>
                <h3>
                  {requestType === "Return"
                    ? "Return progress"
                    : "Cancellation progress"}
              </h3>
              </div>
              <div className="request-timeline">
                {requestTimeline.map((event) => (
                  <div
                    className={`request-timeline-step ${event.isCompleted ? "done" : ""} ${event.isCurrent ? "current" : ""}`}
                    key={event.status}
                  >
                    <div className="request-timeline-icon">
                      <Icon
                        name={getRequestIcon(
                          event.status,
                          requestType
                        )}
                      />
                    </div>
                    <div>
                      <strong>{event.status}</strong>
                      <p className={event.statusDate || event.isCompleted ? "" : "timeline-upcoming"}>
                        {getTimelineDateLabel(event)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
          <div className="panel tracking-shipment-panel">
            <div className="shipment-details-header">
              <div>
                <small>{isRequestFlow ? "REQUEST DETAILS" : "DELIVERY DETAILS"}</small>
                <h3>{isRequestFlow ? "Order service request" : "Shipment Details"}</h3>
              </div>
              <span className="shipment-secure">
                {isRequestFlow ? statusMeta.title : "FLEX DELIVERY"}
              </span>
            </div>
            <div className="shipment-details-grid">
              {isRequestFlow ? (
                <>
                  <p>
                    <small>REQUEST TYPE</small>
                    <strong>
                      {data?.serviceRequest?.requestType || statusMeta.title}
                    </strong>
                  </p>
                  <p>
                    <small>REQUEST STATUS</small>
                    <strong>{statusMeta.requestStatus}</strong>
                  </p>
                </>
              ) : (
                <>
                  <p>
                    <small>COURIER PARTNER</small>
                    <strong>{data?.courierPartner || "Assigned shortly"}</strong>
                  </p>
                  <p>
                    <small>TRACKING ID</small>
                    <strong>
                      {data?.trackingId || "Not assigned yet"}
                    </strong>
                  </p>
                </>
              )}
            </div>
            {isRequestFlow && data?.serviceRequest && (
              <div className="refund-details">
                <small>REFUND DETAILS</small>
                <div className="refund-details-grid">
                  <p>
                    <span>Refund amount</span>
                    <strong className="refund-amount">
                      {formatPrice(data.serviceRequest.refundAmount)}
                    </strong>
                  </p>
                  <p>
                    <span>Refund method</span>
                    <strong>{data.serviceRequest.refundMethod}</strong>
                  </p>
                  <p>
                    <span>Refund status</span>
                    <strong>
                      {data.serviceRequest.status.includes("Refund")
                        ? data.serviceRequest.status
                        : "Pending"}
                    </strong>
                  </p>
                  <p>
                    <span>Expected by</span>
                    <strong>
                      {formatDate(
                        data.serviceRequest.statusTimeline?.find(
                          (event) => event.status === "Refund Completed"
                        )?.estimatedDate
                      ) || "To be confirmed"}
                    </strong>
                  </p>
                </div>
              </div>
            )}
          </div>
          <section className="panel tracking-billing-panel">
            <div className="tracking-billing-content">
              <div className="tracking-billing-list">
                <div className="tracking-billing-list-header">
                  <small>ORDER BILLING</small>
                  <div className="tracking-billing-list-title">
                    <h3>Order summary</h3>
                    <span>{data?.items?.length || 0} items</span>
                  </div>
                </div>
                <div className="tracking-billing-row tracking-billing-heading">
                  <span>Product</span>
                  <span>Unit price</span>
                  <span>Qty</span>
                  <span>Total</span>
                </div>
                {data?.items?.map((item, index) => {
                  const unitPrice = Number(item.unitPrice) || 0;
                  const quantity = Number(item.quantity) || 0;
                  const lineTotal = Number(item.lineTotal) || unitPrice * quantity;
                  return (
                    <div className="tracking-billing-row" key={`${item.productId || "item"}-${index}`}>
                      <div className="tracking-billing-product">
                        {item.imageUrl ? <img src={item.imageUrl} alt="" /> : <span className="tracking-billing-image-placeholder" />}
                        <div>
                          <strong>{item.productName || "Ordered product"}</strong>
                          <small>{item.color || ""}{item.color && item.size ? " / " : ""}{item.size || ""}</small>
                        </div>
                      </div>
                      <div><span>Unit price</span><b><BillingPrice value={unitPrice} /></b></div>
                      <div><span>Qty</span><b>{quantity}</b></div>
                      <div><span>Total</span><strong><BillingPrice value={lineTotal} /></strong></div>
                    </div>
                  );
                })}
              </div>
              <div className="tracking-billing-summary">
                <div className="tracking-billing-summary-header">
                  <div>
                    <small>PAYMENT</small>
                    <strong>Payment summary</strong>
                  </div>
                  <div className="tracking-billing-summary-actions">
                    <button
                      type="button"
                      className="tracking-billing-icon-button"
                      onClick={downloadOrderSummary}
                      title="Download order summary"
                      aria-label="Download order summary"
                    >
                      <Icon name="download" size={14} />
                    </button>
                    <button
                      type="button"
                      className="tracking-billing-icon-button"
                      onClick={shareOrder}
                      title="Share order"
                      aria-label="Share order"
                    >
                      <Icon name="share" size={14} />
                    </button>
                    <span className="tracking-payment-method">
                      <Icon name="wallet" size={13} />
                      {data?.paymentMethod || "UPI"}
                    </span>
                  </div>
                </div>
                <div><span>Subtotal</span><strong><BillingPrice value={data?.subtotal} /></strong></div>
                <div><span>Shipping</span><strong><BillingPrice value={data?.shipping} /></strong></div>
                <div><span>Tax (12%)</span><strong><BillingPrice value={data?.tax} /></strong></div>
                <div className="tracking-billing-grand-total"><span>Total paid</span><strong><BillingPrice value={data?.totalAmount} /></strong></div>
                <div className="tracking-billing-payment-note">
                  <span>Payment method</span>
                  <strong>{data?.paymentMethod || "UPI"}</strong>
                </div>
              </div>
            </div>
          </section>
        </>
      </ApiMessage>
      </div>
    </AccountLayout>
  );
}
export default function Page() {
  return (
    <Suspense>
      <Content />
    </Suspense>
  );
}
