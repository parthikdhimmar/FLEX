"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  PageFrame,
  PageHeading,
  formatPrice,
  Icon,
} from "@/components/store/StoreUI";
import { getDiscountAmount } from "@/lib/api";
import { EVENTS } from "@/lib/constants";
import ScratchRewardCard from "@/components/store/ScratchRewardCard";
import {
  getCheckout,
  placeOrder as submitCheckout,
} from "@/services/api/checkoutApi";

function paymentIcon(mode) {
  const code = String(mode.code || "").toUpperCase();
  if (code === "UPI") return "/assets/images/payment-icons/upi.png";
  if (code === "COD") return "/assets/images/payment-icons/cash-on-delivery.png";
  if (code.includes("WALLET")) return "/assets/images/payment-icons/wallet.png";
  return "/assets/images/payment-icons/card.png";
}

function isNetBanking(mode) {
  const code = String(mode.code || "").replace(/[ _]/g, "").toUpperCase();
  return code === "NETBANKING" || String(mode.name || "").toLowerCase() === "net banking";
}

function Price({ value, className = "" }) {
  const formatted = formatPrice(value);
  const match = formatted.match(/^(\-?)\u20B9(.*)$/);
  const sign = match?.[1] || "";
  const amount = match?.[2] || formatted;

  return (
    <span className={`payment-price ${className}`.trim()} aria-label={formatted}>
      {sign && <span className="payment-price-sign">{sign}</span>}
      <span className="payment-currency" aria-hidden="true">{"\u20B9"}</span>
      <span className="payment-amount">{amount}</span>
    </span>
  );
}

export default function Page() {
  const searchParams = useSearchParams();
  const parsedCartItemId = Number(searchParams.get("cartItemId"));
  const checkoutCartItemId = Number.isInteger(parsedCartItemId) && parsedCartItemId > 0
    ? parsedCartItemId
    : undefined;
  const parsedProductId = Number(searchParams.get("productId"));
  const checkoutProductId = Number.isInteger(parsedProductId) && parsedProductId > 0
    ? parsedProductId
    : undefined;
  const parsedQuantity = Number(searchParams.get("quantity"));
  const checkoutQuantity = Number.isInteger(parsedQuantity) && parsedQuantity > 0
    ? parsedQuantity
    : 1;
  const checkoutSize = searchParams.get("size") || undefined;
  const [checkout, setCheckout] = useState(null);
  const [selectedMode, setSelectedMode] = useState(0);
  const [selectedAddress, setSelectedAddress] = useState(0);
  const [loading, setLoading] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponError, setCouponError] = useState("");
  const [result, setResult] = useState(null);

  const checkoutParams = {
    cartItemId: checkoutCartItemId,
    productId: checkoutProductId,
    quantity: checkoutQuantity,
    size: checkoutSize,
  };

  // LOAD CART, ADDRESSES AND PAYMENT MODES USING THE JWT USER
  useEffect(() => {
    let active = true;

      getCheckout({
      ...checkoutParams,
    })
      .then((data) => {
        if (!active) return;

        setCheckout(data);
        const availableModes = (data.paymentModes || []).filter(
          (mode) => !isNetBanking(mode),
        );
        setSelectedMode(Number(availableModes[0]?.id || 0));
        setSelectedAddress(
          Number(
            data.addresses?.find((item) => item.isDefault)?.id ||
              data.addresses?.[0]?.id ||
              0,
          ),
        );
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [checkoutCartItemId, checkoutProductId, checkoutQuantity, checkoutSize]);

  const refreshCheckout = async (couponCode) => {
    const data = await getCheckout({
      ...checkoutParams,
      ...(couponCode ? { couponCode } : {}),
    });
    setCheckout(data);
    return data;
  };

  const applyCoupon = async (event) => {
    event.preventDefault();
    const code = couponInput.trim();
    if (!code) {
      setCouponError("Enter the coupon code from My Rewards.");
      return;
    }
    setCouponBusy(true);
    setCouponError("");
    try {
      const data = await refreshCheckout(code);
      setCouponInput(data.couponCode || code.toUpperCase());
    } catch (requestError) {
      setCouponError(requestError.message);
    } finally {
      setCouponBusy(false);
    }
  };

  const removeCoupon = async () => {
    setCouponBusy(true);
    setCouponError("");
    try {
      await refreshCheckout();
      setCouponInput("");
    } catch (requestError) {
      setCouponError(requestError.message);
    } finally {
      setCouponBusy(false);
    }
  };

  const placeOrder = async () => {
    if (!selectedMode || !selectedAddress) {
      setError("Please select a delivery address and payment mode.");
      return;
    }

    setPlacing(true);
    setError("");

    try {
      const response = await submitCheckout({
        paymentModeId: selectedMode,
        addressId: selectedAddress,
        ...(checkoutCartItemId ? { cartItemId: checkoutCartItemId } : {}),
        ...(checkoutProductId
          ? {
              productId: checkoutProductId,
              quantity: checkoutQuantity,
              ...(checkoutSize ? { size: checkoutSize } : {}),
            }
          : {}),
        ...(checkout?.couponCode ? { couponCode: checkout.couponCode } : {}),
      });
      window.dispatchEvent(new Event(EVENTS.cartUpdated));
      window.dispatchEvent(new Event("flexCheckoutCompleted"));
      setResult(response);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setPlacing(false);
    }
  };

  const discountTotal = (checkout?.items || []).reduce(
    (total, item) =>
      total + getDiscountAmount(item.product?.price, item.product?.compareAtPrice) * Number(item.quantity || 0),
    0,
  );

  if (result) {
    return (
      <PageFrame>
        <div className="payment-success panel">
          <span className="payment-success-icon">
            <Icon name="check" size={34} />
          </span>
          <p className="eyebrow">ORDER CONFIRMED</p>
          <h1>Thank you for your order.</h1>
          <p>
            Order <strong>#{result.orderNumber}</strong> was placed using{" "}
            <strong>{result.paymentMethod}</strong>.
          </p>
          <h2><Price value={result.totalAmount} /></h2>
          {result.rewardId && <ScratchRewardCard rewardId={result.rewardId} />}
          <div className="button-row payment-success-actions">
            <Link className="primary-button" href="/orders">
              View my orders
            </Link>
            <Link className="secondary-button" href="/shop">
              Continue shopping
            </Link>
          </div>
        </div>
      </PageFrame>
    );
  }

  return (
    <PageFrame>
      <div className="payment-page">
        <Link className="payment-back-link" href={checkoutProductId ? `/products/${checkoutProductId}` : "/cart"}>
          <Icon name="arrow" size={16} />
          <span>{checkoutProductId ? "Back to product" : "Back to cart"}</span>
        </Link>
        <PageHeading
          title="PAYMENT MODE"
          subtitle="Choose your delivery address and secure payment option."
        />

        {loading && (
        <div className="api-message api-message--loading">
          <span className="spinner" />
          <h3>Preparing secure checkout</h3>
          <p>Please wait while we load your order details.</p>
        </div>
      )}

        {!loading && error && !checkout && (
        <div className="api-message error">
          <h3>Please sign in to continue</h3>
          <p>{error}</p>
          <Link className="primary-button" href="/login">
            Sign in
          </Link>
        </div>
      )}

        {!loading && checkout && (
        <div className="payment-layout">
          <div className="payment-main">
            <section className="panel payment-section">
              <div className="panel-title">
                <div>
                  <p className="eyebrow">STEP 1</p>
                  <h3>Delivery Address</h3>
                </div>
                <Link className="payment-address-manage" href="/saved-addresses">
                  <Icon name="edit" size={16} strokeWidth={1.9} />
                  <span>Manage addresses</span>
                </Link>
              </div>

              {checkout.addresses?.length ? (
                <div className="payment-address-grid">
                  {checkout.addresses.map((address) => (
                    <label
                      className={`payment-address-card ${
                        selectedAddress === address.id ? "active" : ""
                      }`}
                      key={address.id}
                    >
                      <input
                        checked={selectedAddress === address.id}
                        name="deliveryAddress"
                        onChange={() => setSelectedAddress(address.id)}
                        type="radio"
                      />
                      <span className="payment-radio" />
                      <div>
                        <strong>
                          {address.label} {address.isDefault && "· Default"}
                        </strong>
                        <p>{address.fullName}</p>
                        <small>
                          {address.addressLine1}
                          {address.addressLine2 &&
                            `, ${address.addressLine2}`}, {address.city},{" "}
                          {address.state} {address.postalCode}
                        </small>
                      </div>
                    </label>
                  ))}
                </div>
              ) : (
                <div className="payment-empty-address">
                  <p>Add a delivery address before placing the order.</p>
                  <Link className="secondary-button" href="/saved-addresses">
                    Add address
                  </Link>
                </div>
              )}
            </section>

            <section className="panel payment-section">
              <div className="panel-title">
                <div>
                  <p className="eyebrow">STEP 2</p>
                  <h3>Select Payment Mode</h3>
                </div>
                <span className="secure-payment-label">
                  <Icon name="lock" size={17} /> Secure
                </span>
              </div>

              <div className="payment-mode-grid">
                {(checkout.paymentModes || []).filter((mode) => !isNetBanking(mode)).map((mode) => (
                  <label
                    className={`payment-mode-card ${
                      selectedMode === mode.id ? "active" : ""
                    }`}
                    key={mode.id}
                  >
                    <input
                      checked={selectedMode === mode.id}
                      name="paymentMode"
                      onChange={() => setSelectedMode(mode.id)}
                      type="radio"
                    />
                    <span className="payment-mode-icon" aria-hidden="true">
                      <img
                        className="payment-mode-image"
                        src={paymentIcon(mode)}
                        alt=""
                      />
                    </span>
                    <div>
                      <strong>{mode.name}</strong>
                      <p>{mode.description}</p>
                    </div>
                    <span className="payment-radio" />
                  </label>
                ))}
              </div>
            </section>
          </div>

          <aside className="panel payment-summary">
            <h3>Order Summary</h3>

            <div className="payment-summary-items">
              {checkout.items?.map((item) => (
                <div className="payment-summary-item" key={item.id}>
                  <img src={item.product.imageUrl} alt={item.product.name} />
                  <div>
                    <strong>{item.product.name}</strong>
                    <small>
                      {item.size} · Qty {item.quantity}
                    </small>
                  </div>
                </div>
              ))}
            </div>

            <div className="payment-coupon">
              <div className="payment-coupon__heading">
                <div>
                  <p className="eyebrow">FLEX REWARD</p>
                  <h4>Have a reward coupon?</h4>
                </div>
                <Link href="/rewards">View rewards</Link>
              </div>
              <p className="payment-coupon__hint">
                Claim a reward in My Rewards, then enter its code here.
              </p>
              <form className="payment-coupon__form" onSubmit={applyCoupon}>
                <input
                  aria-label="Reward coupon code"
                  disabled={couponBusy || Boolean(checkout.couponCode)}
                  onChange={(event) => setCouponInput(event.target.value.toUpperCase())}
                  placeholder="Enter coupon code"
                  spellCheck="false"
                  value={couponInput}
                />
                <button
                  className="secondary-button"
                  disabled={couponBusy || Boolean(checkout.couponCode)}
                  type="submit"
                >
                  {couponBusy ? "Checking..." : "Apply"}
                </button>
              </form>
              {checkout.couponCode && (
                <div className="payment-coupon__applied">
                  <span><Icon name="checkCircle" size={16} /> {checkout.couponCode} applied</span>
                  <button disabled={couponBusy} onClick={removeCoupon} type="button">
                    Remove
                  </button>
                </div>
              )}
              {couponError && <p className="payment-coupon__error" role="alert">{couponError}</p>}
            </div>

            <div className="summary-row">
              <span>Subtotal</span>
              <strong><Price value={checkout.subtotal} /></strong>
            </div>
            {discountTotal > 0 && <div className="summary-row summary-savings"><span>You save</span><strong><Price value={-discountTotal} /></strong></div>}
            {Number(checkout.discount || 0) > 0 && (
              <div className="summary-row summary-savings summary-reward">
                <span>Reward discount</span>
                <strong><Price value={-checkout.discount} /></strong>
              </div>
            )}
            <div className="summary-row">
              <span>Shipping</span>
              <strong>
                <Price value={checkout.shipping} />
              </strong>
            </div>
            <div className="summary-row">
              <span>Tax</span>
              <strong><Price value={checkout.tax} /></strong>
            </div>
            <div className="summary-row total">
              <span>Total</span>
              <strong><Price value={checkout.total} /></strong>
            </div>

            {error && <p className="auth-status bad">{error}</p>}

            {/* PLACE THE ORDER THROUGH THE JWT-PROTECTED API */}
            <button
              className="primary-button payment-submit"
              disabled={placing || !checkout.items?.length}
              onClick={placeOrder}
              type="button"
            >
              {placing ? "Placing order..." : "Place order securely"}
            </button>

            <p className="payment-security-note">
              <Icon name="shield" size={17} /> Your payment selection is sent
              securely to the FLEX API.
            </p>
          </aside>
        </div>
        )}
      </div>
    </PageFrame>
  );
}
