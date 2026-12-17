"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AccountLayout,
  ApiMessage,
  PageHeading,
  SignInRequired,
  formatPrice,
  getCurrentUserId,
  useApi,
} from "@/components/store/StoreUI";

const STATUS_TABS = [
  "All Orders",
  "Processing",
  "Packed",
  "Shipped",
  "In Transit",
  "Out for Delivery",
  "Delivered",
  "Cancelled",
  "Returned",
];

const statusClass = (status = "") =>
  status.toLowerCase().replaceAll(" ", "").replaceAll("/", "");

const getRequestDisplayStatus = (requestType, requestStatus) => {
  if (!requestStatus) return "";
  const status = requestStatus.toLowerCase();
  if (status === "rejected") {
    return requestType === "Cancellation" ? "Cancellation declined" : "Return declined";
  }
  if (status === "requested") {
    return requestType === "Cancellation" ? "Cancellation requested" : "Return requested";
  }
  if (status === "confirmed") return "Cancellation confirmed";
  if (status === "approved") return "Return approved";
  if (status === "pickup scheduled") return "Pickup scheduled";
  if (status === "in transit") return requestType === "Return" ? "Return in transit" : "In transit";
  if (status === "item received") return "Item received";
  if (status === "refund processing") return "Refund processing";
  if (status === "refund completed") return "Refund completed";
  return requestStatus;
};

const formatOrderDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "-" : date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export default function Page() {
  const [userId, setUserId] = useState(null);

  useEffect(() => {
    setUserId(getCurrentUserId());
  }, []);

  if (userId === null) {
    return (
      <AccountLayout active="orders">
        <div className="orders-page">
          <PageHeading
            title="MY ORDERS"
            subtitle="Track, return, cancel or buy again."
          />
          <ApiMessage loading />
        </div>
      </AccountLayout>
    );
  }

  if (!userId) {
    return (
      <AccountLayout active="orders">
        <div className="orders-page">
          <PageHeading
            title="MY ORDERS"
            subtitle="Track, return, cancel or buy again."
          />
          <SignInRequired message="Sign in to view your orders." />
        </div>
      </AccountLayout>
    );
  }

  return <OrdersContent userId={userId} />;
}

function OrdersContent({ userId }) {
  const { data, loading, error } = useApi(`/users/${userId}/orders`, [userId]);
  const [tab, setTab] = useState("All Orders");
  const orders = data || [];

  const getStatus = (order) =>
    order.currentStatus || order.status || "Processing";
  const filtered =
    tab === "All Orders"
      ? orders
      : orders.filter((order) => getStatus(order) === tab);

  const countFor = (status) =>
    status === "All Orders"
      ? orders.length
      : orders.filter((order) => getStatus(order) === status).length;

  const canCancel = (order) => {
    if (typeof order.canCancel === "boolean") return order.canCancel;
    const status = getStatus(order);
    if (["Cancelled", "Returned", "Delivered"].includes(status)) return false;
    const orderDay = new Date(order.orderDate);
    const today = new Date();
    orderDay.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);
    const calendarDays = Math.round((today.getTime() - orderDay.getTime()) / (24 * 60 * 60 * 1000));
    return calendarDays >= 0 && calendarDays <= 2;
  };

  return (
    <AccountLayout active="orders">
      <div className="orders-page">
        <PageHeading
          title="MY ORDERS"
          subtitle="Track, return, cancel or buy again."
        />

        <div className="tab-row">
          {STATUS_TABS.map((status) => (
            <button
              className={tab === status ? "active" : ""}
              key={status}
              onClick={() => setTab(status)}
              type="button"
            >
              {status} ({countFor(status)})
            </button>
          ))}
        </div>

        <ApiMessage
          loading={loading}
          error={error}
          empty={!loading && !error && !filtered.length}
        >
          <div>
            {filtered.map((order) => {
              const currentStatus = getStatus(order);
              const firstItem = order.items?.[0];
              const productId = firstItem?.productId;
              const additionalItemCount = Math.max(0, (order.items?.length || 0) - 1);
              const cancellationRequestStatus = order.cancellationRequestStatus;
              const returnRequestStatus = order.returnRequestStatus;
              const hasCancellationRequest = currentStatus === "Cancelled"
                || ["Requested", "Confirmed", "Refund Processing", "Refund Completed"].includes(cancellationRequestStatus);
              const hasReturnRequest = currentStatus === "Returned"
                || ["Requested", "Approved", "Pickup Scheduled", "In Transit", "Item Received", "Refund Processing", "Refund Completed"].includes(returnRequestStatus);
              const requestDisplayStatus = hasCancellationRequest
                ? getRequestDisplayStatus("Cancellation", cancellationRequestStatus || "Confirmed")
                : hasReturnRequest
                  ? getRequestDisplayStatus("Return", returnRequestStatus || "Requested")
                  : currentStatus;
              const isRequestStatus = hasCancellationRequest || hasReturnRequest;

              return (
                <article className="order-card" key={order.id}>
                  {productId ? (
                    <Link
                      className="order-product-link"
                      href={`/products/${productId}`}
                      aria-label={`Open ${firstItem.productName || "ordered product"}`}
                    >
                      <img
                        src={
                          firstItem?.imageUrl || "/assets/images/product-9.jpg"
                        }
                        alt={firstItem?.productName || "Ordered product"}
                      />
                    </Link>
                  ) : (
                    <img
                      src={
                        firstItem?.imageUrl || "/assets/images/product-9.jpg"
                      }
                      alt={firstItem?.productName || "Ordered product"}
                    />
                  )}
                  <div className="order-product-summary">
                    <span>Product</span>
                    <strong>{firstItem?.productName || "Product unavailable"}</strong>
                    <small>
                      {firstItem?.color || firstItem?.size
                        ? [firstItem?.color, firstItem?.size].filter(Boolean).join(" / ")
                        : "Order item"}
                    </small>
                    {additionalItemCount > 0 && (
                      <small>+{additionalItemCount} more item{additionalItemCount === 1 ? "" : "s"}</small>
                    )}
                  </div>
                  <p>
                    <strong>Order #{order.orderNumber}</strong>
                    <small>
                      {formatOrderDate(order.orderDate)}
                    </small>
                  </p>
                  <p>
                    <strong>{formatPrice(order.totalAmount)}</strong>
                    <small>{order.items?.length || 0} item(s)</small>
                  </p>
                  <p>
                    <strong>{order.paymentMethod}</strong>
                    <small>Paid</small>
                  </p>
                  <div className="order-actions">
                    <span className={`status-pill ${isRequestStatus ? "request-status-badge" : statusClass(currentStatus)}`}>
                      {requestDisplayStatus}
                    </span>
                    <Link href={`/track-order?orderId=${order.id}`}>
                      Track order
                    </Link>
                    {hasCancellationRequest ? (
                      <Link className="request-status-link cancellation-request-link" href={`/track-order?orderId=${order.id}`}>
                        Cancellation requested
                      </Link>
                    ) : canCancel(order) ? (
                      <Link className="cancel-order-link" href={`/cancel-order?orderId=${order.id}`}>
                        Cancel order
                      </Link>
                    ) : null}
                    {hasReturnRequest ? (
                      <Link className="request-status-link return-request-link" href={`/track-order?orderId=${order.id}`}>
                        Return requested
                      </Link>
                    ) : currentStatus === "Delivered" && (
                      <Link href={`/return-request?orderId=${order.id}`}>
                        Start return
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </ApiMessage>
      </div>
    </AccountLayout>
  );
}
