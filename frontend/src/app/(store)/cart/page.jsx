"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  PageFrame,
  PageHeading,
  ApiMessage,
  SignInRequired,
  useApi,
  formatPrice,
  Icon,
} from "@/components/store/StoreUI";
import { getDiscountAmount, getDiscountPercent } from "@/lib/api";
import { getCurrentUserId } from "@/lib/auth";
import { EVENTS } from "@/lib/constants";
import { removeCartItem, updateCartItem } from "@/features/cart/api";

function Price({ value }) {
  const formatted = formatPrice(value);
  const match = formatted.match(/^(\-?)\u20B9(.*)$/);
  const sign = match?.[1] || "";
  const amount = match?.[2] || formatted;

  return (
    <span className="cart-price" aria-label={formatted}>
      {sign && <span className="cart-price-sign">{sign}</span>}
      <span className="cart-currency" aria-hidden="true">{"\u20B9"}</span>
      <span className="cart-amount">{amount}</span>
    </span>
  );
}

export default function Page() {
  // Resolve browser storage after hydration so the server and first client render match.
  const [userId, setUserId] = useState();

  useEffect(() => {
    setUserId(getCurrentUserId());
  }, []);

  if (userId === undefined) {
    return (
      <PageFrame>
        <section className="cart-page">
          <PageHeading
            title="YOUR CART"
            subtitle="Review your items and proceed to checkout."
          />
          <ApiMessage loading error="" empty={false} />
        </section>
      </PageFrame>
    );
  }

  if (!userId) {
    return (
      <PageFrame>
        <section className="cart-page">
          <PageHeading
            title="YOUR CART"
            subtitle="Review your items and proceed to checkout."
          />
          <SignInRequired message="Sign in to view and manage your cart." />
        </section>
      </PageFrame>
    );
  }

  return <CartContent userId={userId} />;
}

function CartContent({ userId }) {
  const { data, loading, error, reload } = useApi(`/users/${userId}/cart`, [
    userId,
  ]);
  // Keep the newest cart record at the top even when an older API/cache
  // response arrives in a different order.
  const items = [...(data?.items || [])].sort(
    (first, second) => Number(second.id) - Number(first.id),
  );
  const availableItems = items.filter((item) => item.isAvailable !== false);
  const unavailableItems = items.filter((item) => item.isAvailable === false);
  const discountTotal = items.reduce(
    (total, item) =>
      total + getDiscountAmount(item.product?.price, item.product?.compareAtPrice) * Number(item.quantity || 0),
    0,
  );

  const notifyCartUpdated = () => {
    window.dispatchEvent(new Event(EVENTS.cartUpdated));
  };

  const update = async (item, quantity) => {
    if (quantity < 1) return;

    try {
      await updateCartItem(userId, item.id, quantity);
    } catch {
      // If the API changes the cart but returns an error, keep the UI alive.
    } finally {
      notifyCartUpdated();
      reload();
    }
  };

  const remove = async (id) => {
    try {
      await removeCartItem(userId, id);
    } catch {
      // Removing the final item can leave stale server state; reload safely.
    } finally {
      notifyCartUpdated();
      reload();
    }
  };

  return (
    <PageFrame>
      <section className="cart-page">
        <PageHeading
          title="YOUR CART"
          subtitle="Review your items and proceed to checkout."
        />

        <ApiMessage loading={loading} error={error} empty={false}>
          {!items.length ? (
            <div className="empty-cart-state">
              <div className="empty-cart-icon" aria-hidden="true">
                <Icon name="bag" size={28} />
              </div>
              <span className="empty-cart-eyebrow">YOUR EDIT</span>
              <h2>Your cart is empty</h2>
              <p>Start with something made for your everyday movement.</p>
              <Link className="empty-cart-cta" href="/shop">
                Continue shopping
                <Icon name="arrow" size={16} />
              </Link>
            </div>
          ) : (
            <div className="cart-layout">
              <div className="panel">
                {items.map((item) => (
                  <div
                    className={`cart-item ${item.isAvailable === false ? "cart-item--unavailable" : ""}`.trim()}
                    key={item.id}
                  >
                    <Link
                      className="cart-item-image-link"
                      href={`/products/${item.product.id}`}
                      aria-label={`View ${item.product.name}`}
                    >
                      <img src={item.product.imageUrl} alt={item.product.name} />
                    </Link>
                      <div className="cart-item-details">
                      <Link
                        className="cart-item-name-link"
                        href={`/products/${item.product.id}`}
                      >
                        <strong>{item.product.name}</strong>
                      </Link>
                        <p className="muted">
                          {item.product.color} / {item.size}
                        </p>
                        {item.isAvailable === false && (
                          <p className="cart-item-unavailable-message" role="alert">
                            {item.availabilityMessage || "This size is currently out of stock."}
                          </p>
                        )}
                      </div>
                    <div className="cart-item-price">
                      <strong><Price value={item.product.price} /></strong>
                      {getDiscountPercent(item.product.price, item.product.compareAtPrice) > 0 && (
                        <span><Price value={item.product.compareAtPrice} /></span>
                      )}
                    </div>
                    <div className="qty">
                      <button
                        disabled={item.isAvailable === false}
                        onClick={() => update(item, item.quantity - 1)}
                        type="button"
                      >
                        −
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        disabled={item.isAvailable === false}
                        onClick={() => update(item, item.quantity + 1)}
                        type="button"
                      >
                        +
                      </button>
                    </div>

                    <button
                      className="icon-button"
                      onClick={() => remove(item.id)}
                      type="button"
                    >
                      <Icon name="x" />
                    </button>
                  </div>
                ))}
              </div>

              <aside className="panel">
                <h3>Order Summary</h3>

                <p className="cart-summary-note">
                  Secure checkout with fast delivery and easy returns.
                </p>

                <div className="summary-row">
                  <span>Subtotal</span>
                  <strong><Price value={data?.subtotal} /></strong>
                </div>
                {discountTotal > 0 && <div className="summary-row summary-savings"><span>You save</span><strong><Price value={-discountTotal} /></strong></div>}
                <div className="summary-row">
                  <span>Shipping</span>
                  <strong>
                    <Price value={data?.shipping} />
                  </strong>
                </div>
                <div className="summary-row">
                  <span>Tax</span>
                  <strong><Price value={data?.tax} /></strong>
                </div>
                <div className="summary-row total">
                  <span>Total</span>
                  <strong><Price value={data?.total} /></strong>
                </div>

                {/* OPEN THE NEW API-POWERED PAYMENT MODE PAGE */}
                {availableItems.length > 0 ? (
                  <Link
                    className="primary-button checkout-link-button"
                    href="/payment"
                  >
                    Proceed to checkout
                  </Link>
                ) : (
                  <p className="checkout-unavailable-message">
                    Remove out-of-stock items to continue to checkout.
                  </p>
                )}

                {unavailableItems.length > 0 && availableItems.length > 0 && (
                  <p className="checkout-items-note">
                    Out-of-stock items are excluded from your order total.
                  </p>
                )}

                <div style={{ marginTop: 25 }}>
                  <p>
                    <Icon name="truck" size={18} /> Standard delivery - {"\u20B9"}199
                  </p>
                  <p>
                    <Icon name="rotate" size={18} /> 30-day easy returns
                  </p>
                  <p>
                    <Icon name="shield" size={18} /> Secure payment
                  </p>
                </div>
              </aside>
            </div>
          )}
        </ApiMessage>
      </section>
    </PageFrame>
  );
}
