"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  PageFrame,
  ApiMessage,
  useApi,
  formatPrice,
  Icon,
} from "@/components/store/StoreUI";
import { addCartItem, getCart } from "@/features/cart/api";
import {
  addFavorite,
  getFavorites,
  removeFavorite,
} from "@/features/favorites/api";
import RecentlyViewedSection from "@/components/store/RecentlyViewedSection";
import { getCurrentUserId } from "@/lib/auth";
import { EVENTS } from "@/lib/constants";
import { trackRecentlyViewed } from "@/lib/recentlyViewed";
import { showToast } from "@/lib/toast";

function formatProductRating(value, fallback = "No rating") {
  const numericValue = Number(value);
  return numericValue > 0 ? String(Number(numericValue.toFixed(1))) : fallback;
}

function formatPackingQuantity(value) {
  const quantity = Number(value);
  if (!Number.isFinite(quantity) || quantity <= 0) return value;
  return `${quantity} ${quantity === 1 ? "item" : "items"}`;
}

export default function Page() {
  const { id } = useParams();
  const router = useRouter();
  const { data: product, loading, error } = useApi(`/products/${id}`, [id]);
  const { data: reviews, loading: reviewsLoading } = useApi(
    product?.id ? `/reviews/product/${product.id}` : `/reviews/product/0`,
    [product?.id],
  );
  const [size, setSize] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [buying, setBuying] = useState(false);
  const [hasCartProduct, setHasCartProduct] = useState(false);
  const [hasUserSelectedSize, setHasUserSelectedSize] = useState(false);
  const [selectedImage, setSelectedImage] = useState("");
  const [isFavorite, setIsFavorite] = useState(false);
  const [lightboxImage, setLightboxImage] = useState(null);

  useEffect(() => {
    if (!lightboxImage) return undefined;

    const closeOnEscape = (event) => {
      if (event.key === "Escape") setLightboxImage(null);
    };
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [lightboxImage]);

  useEffect(() => {
    if (product?.id) {
      trackRecentlyViewed(product);
    }
  }, [product?.id]);

  useEffect(() => {
    setSize("");
    setHasCartProduct(false);
    setHasUserSelectedSize(false);
  }, [product?.id]);

  useEffect(() => {
    let cancelled = false;

    const loadCartState = async () => {
      const userId = getCurrentUserId();
      if (!userId || !product?.id) return;

      try {
        const cart = await getCart(userId);
        if (!cancelled) {
          setHasCartProduct(
            (cart?.items || []).some(
              (item) => Number(item?.product?.id) === Number(product.id),
            ),
          );
        }
      } catch {
        // Product details remain usable if the cart endpoint is unavailable.
      }
    };

    const refreshCartState = () => loadCartState();
    loadCartState();
    window.addEventListener(EVENTS.cartUpdated, refreshCartState);

    return () => {
      cancelled = true;
      window.removeEventListener(EVENTS.cartUpdated, refreshCartState);
    };
  }, [product?.id]);

  const productImages = useMemo(
    () =>
      [product?.imageUrl, ...(product?.galleryImages || [])].filter(
        (image, index, images) => image && images.indexOf(image) === index,
      ),
    [product?.galleryImages, product?.imageUrl],
  );

  useEffect(() => {
    setSelectedImage(productImages[0] || "");
  }, [product?.id, productImages]);

  useEffect(() => {
    let cancelled = false;

    const loadFavoriteState = async () => {
      if (!product?.id) return;
      const userId = getCurrentUserId();
      if (!userId) return;

      try {
        const favorites = await getFavorites(userId);
        if (cancelled) return;

        setIsFavorite(
          (Array.isArray(favorites) ? favorites : []).some(
            (favorite) => Number(favorite?.id) === Number(product.id),
          ),
        );
      } catch {
        // Keep product detail usable if the favorites API is offline.
      }
    };

    loadFavoriteState();
    return () => {
      cancelled = true;
    };
  }, [product?.id]);

  const addToCart = async () => {
    if (!size) {
      showToast("Please select a size before adding this product.", "error");
      return;
    }

    if (!isSizeInStock(product, size)) {
      showToast("This size is out of stock. Please choose another size.", "error");
      return;
    }

    const userId = getCurrentUserId();
    if (!userId) {
      showToast("Please sign in to add items to your bag.", "error");
      return;
    }

    try {
      await addCartItem(userId, {
        productId: product.id,
        quantity,
        size,
      });
      window.dispatchEvent(new Event(EVENTS.cartUpdated));
      setHasCartProduct(true);
      showToast("Added to bag.");
    } catch (requestError) {
      showToast(requestError.message, "error");
    }
  };

  const buyNow = async () => {
    if (!size) {
      showToast("Please select a size before buying this product.", "error");
      return;
    }

    if (!isSizeInStock(product, size)) {
      showToast("This size is out of stock. Please choose another size.", "error");
      return;
    }

    const userId = getCurrentUserId();
    if (!userId) {
      showToast("Please sign in to buy this product.", "error");
      return;
    }

    setBuying(true);
    try {
      const params = new URLSearchParams({
        productId: String(product.id),
        quantity: String(quantity),
        size,
      });
      router.push(`/payment?${params.toString()}`);
    } catch (requestError) {
      showToast(requestError.message, "error");
    } finally {
      setBuying(false);
    }
  };

  const toggleFavorite = async () => {
    if (!product?.id) return;
    const userId = getCurrentUserId();
    if (!userId) {
      showToast("Please sign in to save favorites.", "error");
      return;
    }

    const nextFavorite = !isFavorite;
    setIsFavorite(nextFavorite);

    try {
      if (nextFavorite) {
        await addFavorite(userId, product.id);
        showToast("Added to favorites.");
      } else {
        await removeFavorite(userId, product.id);
        showToast("Removed from favorites.");
      }
    } catch (requestError) {
      setIsFavorite(!nextFavorite);
      showToast(requestError.message, "error");
    }
  };

  const availableSizes = product?.sizes?.length
    ? product.sizes
    : ["S", "M", "L", "XL", "XXL"];
  const sizeIsAvailable = (value) => isSizeInStock(product, value);
  const shouldGoToBag = hasCartProduct && !hasUserSelectedSize;
  const price = Number(product?.price || 0);
  const compareAtPrice = Number(product?.compareAtPrice || 0);
  const hasComparePrice = compareAtPrice > price;
  const discountPercent = hasComparePrice
    ? Math.round(((compareAtPrice - price) / compareAtPrice) * 100)
    : 0;
  const colorLabel = product?.color || "Black";
  const loadedReviews = Array.isArray(reviews) ? reviews : null;
  const reviewCount = loadedReviews
    ? loadedReviews.length
    : Number(product?.reviewCount || 0);
  const ratingValue = loadedReviews
    ? loadedReviews.length
      ? loadedReviews.reduce(
          (total, review) => total + Number(review.rating || 0),
          0,
        ) / loadedReviews.length
      : 0
    : Number(product?.rating || 0);
  const formattedRating = formatProductRating(ratingValue);
  const specs = [
    ["Fit", product?.fit],
    ["Material", product?.material],
    ["Style", product?.style],
    ["Season", product?.season],
  ].filter(([, value]) => value);
  const productInformation = product?.productInformation || {};
  const productInformationRows = [
    ["Generic name", productInformation.genericName],
    ["Manufactured by", productInformation.manufactureDetails],
    ["Packed by", productInformation.packerDetails],
    ["Pack of", formatPackingQuantity(productInformation.packingQuantity)],
    ["Item weight", productInformation.weight],
  ].filter(([, value]) => value !== undefined && value !== null && value !== "");

  return (
    <PageFrame>
      <ApiMessage loading={loading} error={error} empty={!product}>
        <>
          <div className="product-detail product-detail--refined">
            <div className="product-media">
              <div className="product-media-top">
                <div className="thumbs" aria-label="Product images">
                  {productImages.map((image, index) => (
                    <button
                      aria-label={`Show product image ${index + 1}`}
                      className={selectedImage === image ? "active" : ""}
                      key={image}
                      onClick={() => setSelectedImage(image)}
                      type="button"
                    >
                      <img src={image} alt="" />
                    </button>
                  ))}
                </div>

                <div className="detail-main-image">
                  <img
                    src={selectedImage || product?.imageUrl}
                    alt={product?.name}
                  />
                </div>
              </div>

              <div className="detail-under-image">
                <div className="detail-highlight-grid">
                  {[
                    ["Delivery", "2-4 days"],
                    ["Returns", "7 days"],
                    ["Care", "Machine wash"],
                    ["Quality", "Premium checked"],
                  ].map(([label, value]) => (
                    <p key={label}>
                      <span>{label}</span>
                      <strong>{value}</strong>
                    </p>
                  ))}
                </div>

                <div className="detail-fit-note">
                  <span>Fit note</span>
                  <p>
                    Designed for a clean everyday profile with enough room for
                    movement. Choose your regular size for the intended FLEX fit.
                  </p>
                </div>
              </div>
            </div>

            <div className="detail-info">
              <span className="product-detail-eyebrow">
                {product?.categoryName || "FLEX"} /{" "}
                {product?.badge || "Premium"}
              </span>

              <h1>{product?.name}</h1>

              <div className="detail-price" aria-label="Product price">
                <strong>{formatPrice(product?.price)}</strong>
                {hasComparePrice && (
                  <>
                    <span>{formatPrice(compareAtPrice)}</span>
                    <b>{discountPercent}% off</b>
                  </>
                )}
              </div>

              <div className="stars">
                {[1, 2, 3, 4, 5].map((item) => (
                  <Icon
                    className={item <= Math.round(ratingValue) ? "active" : ""}
                    name="star"
                    key={item}
                    size={17}
                  />
                ))}
                <span>
                  {formattedRating} ({reviewCount} reviews)
                </span>
              </div>

              <p className="detail-description">{product?.description}</p>

              <h4>
                COLOUR: <span className="muted">{colorLabel}</span>
              </h4>
              <div className="color-row">
                <span
                  aria-label={colorLabel}
                  className="color-dot active"
                  style={{ background: getColorValue(colorLabel) }}
                  title={colorLabel}
                />
              </div>

              <h4>SIZE</h4>
              <div className="size-row">
                {availableSizes.map((item) => (
                  <button
                    aria-label={`${item}${sizeIsAvailable(item) ? "" : " - Out of stock"}`}
                    className={`${size === item ? "active" : ""}${sizeIsAvailable(item) ? "" : " unavailable"}`}
                    disabled={!sizeIsAvailable(item)}
                    onClick={() => {
                      setSize(item);
                      setHasUserSelectedSize(true);
                    }}
                    key={item}
                    title={sizeIsAvailable(item) ? `Select size ${item}` : `${item} is out of stock`}
                    type="button"
                  >
                    {item}
                    {!sizeIsAvailable(item) && <small>Out of stock</small>}
                  </button>
                ))}
              </div>

              <div className="purchase-row">
                <div className="qty">
                  <button
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    type="button"
                  >
                    -
                  </button>
                  <span>{quantity}</span>
                  <button
                    onClick={() => setQuantity(quantity + 1)}
                    type="button"
                  >
                    +
                  </button>
                </div>

                <div className="purchase-actions">
                  <button
                    className="secondary-button purchase-add-button"
                    onClick={() => (shouldGoToBag ? router.push("/cart") : addToCart())}
                    type="button"
                  >
                    {shouldGoToBag ? "Go to bag" : "Add to bag"}
                  </button>
                  <button
                    className="primary-button purchase-buy-button"
                    disabled={buying}
                    onClick={buyNow}
                    type="button"
                  >
                    {buying ? "Opening checkout..." : "Buy now"}
                  </button>
                </div>
              </div>

              <button
                className={`secondary-button detail-favorite-button ${
                  isFavorite ? "active" : ""
                }`}
                onClick={toggleFavorite}
                type="button"
              >
                <Icon name="heart" />
                {isFavorite ? "Saved" : "Save to favorites"}
              </button>

              <div className="detail-assurance">
                <p>
                  <Icon name="shield" size={17} /> Premium quality
                </p>
                <p>
                  <Icon name="truck" size={17} /> Fast delivery
                </p>
                <p>
                  <Icon name="rotate" size={17} /> 30-day easy returns
                </p>
              </div>

              {specs.length > 0 && (
                <div className="detail-specs">
                  {specs.map(([label, value]) => (
                    <p key={label}>
                      <span>{label}</span>
                      <strong>{value}</strong>
                    </p>
                  ))}
                </div>
              )}

              <div className="detail-notes">
                <details open>
                  <summary>Product details</summary>
                  <p>{product?.longDescription || product?.description}</p>
                </details>
                <details>
                  <summary>Fabric & care</summary>
                  <p>{product?.fabricCare}</p>
                </details>
                {productInformationRows.length > 0 && (
                  <details>
                    <summary>Product information</summary>
                    <dl className="detail-information-list">
                      {productInformationRows.map(([label, value]) => (
                        <div key={label}>
                          <dt>{label}</dt>
                          <dd>{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                )}
              </div>
            </div>
          </div>

          <section className="product-review-section">
            <div className="product-review-head">
              <div>
                <span>Verified feedback</span>
                <h2>Customer Reviews</h2>
              </div>
              <strong>{formatProductRating(ratingValue, "0")} / 5</strong>
            </div>

            {reviewsLoading && <p className="muted">Loading reviews...</p>}

            {!reviewsLoading && !reviews?.length && (
              <div className="review-empty">
                <Icon name="star" />
                <p>No customer reviews yet.</p>
              </div>
            )}

            {!!reviews?.length && (
              <div className="product-review-list">
                {reviews.map((review) => (
                  <article className="product-review-card" key={review.id}>
                    <div className="product-review-avatar">
                      {review.userName?.charAt(0) || "F"}
                    </div>
                    <div>
                      <header>
                        <strong>{review.userName}</strong>
                        {review.isVerifiedPurchase && (
                          <span>Verified Purchase</span>
                        )}
                      </header>
                      <p className="review-star-line">
                        {[1, 2, 3, 4, 5].map((item) => (
                          <Icon
                            className={
                              item <= Number(review.rating || 0) ? "active" : ""
                            }
                            name="star"
                            key={item}
                            size={14}
                          />
                        ))}
                      </p>
                      {review.comment && <p>{review.comment}</p>}
                      {!!review.imageUrls?.length && (
                        <div className="product-review-images">
                          {review.imageUrls.slice(0, 3).map((image) => (
                            <button
                              className="product-review-image-button"
                              type="button"
                              key={image}
                              aria-label="Open customer review photo"
                              onClick={() =>
                                setLightboxImage({
                                  src: image,
                                  alt: `${review.userName || "Customer"} review photo`,
                                })
                              }
                            >
                              <img
                                src={image}
                                alt={`${review.userName || "Customer"} review photo`}
                              />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <RecentlyViewedSection />

          {lightboxImage && (
            <div
              className="review-lightbox"
              role="dialog"
              aria-modal="true"
              aria-label="Customer review photo"
            >
              <button
                className="review-lightbox__backdrop"
                type="button"
                aria-label="Close customer review photo"
                onClick={() => setLightboxImage(null)}
              />
              <div className="review-lightbox__content">
                <button
                  className="review-lightbox__close"
                  type="button"
                  aria-label="Close customer review photo"
                  onClick={() => setLightboxImage(null)}
                >
                  <Icon name="x" size={20} />
                </button>
                <img src={lightboxImage.src} alt={lightboxImage.alt} />
              </div>
            </div>
          )}
        </>
      </ApiMessage>
    </PageFrame>
  );
}

function getColorValue(colorName = "") {
  const key = String(colorName).replace(/\s+/g, "").toLowerCase();
  const colors = {
    beige: "#d9c8ad",
    black: "#080808",
    blue: "#1f5fbf",
    brown: "#76513b",
    camo: "#6d7554",
    charcoal: "#4d4d4b",
    cream: "#efe5ce",
    green: "#1f6b43",
    grey: "#8d8f8d",
    lightgrey: "#c9cbc8",
    multi:
      "linear-gradient(135deg, #111 0 25%, #f4df7a 25% 50%, #4e8cff 50% 75%, #e96f9b 75%)",
    navy: "#1b2746",
    olive: "#77745f",
    pink: "#f3a8bc",
    purple: "#7556a8",
    red: "#b73535",
    roseclay: "#b98578",
    stone: "#b7b3aa",
    white: "#f4f4ef",
    yellow: "#f6d86b",
  };

  return colors[key] || colorName || "#090909";
}

function isSizeInStock(product, size) {
  if (!product || !size) return false;

  const sizeQuantities = product.sizeQuantities;
  if (sizeQuantities && typeof sizeQuantities === "object") {
    const entries = Object.entries(sizeQuantities);
    if (entries.length > 0) {
      const match = entries.find(
        ([key]) => key.toLowerCase() === size.toLowerCase(),
      );
      return Number(match?.[1] || 0) > 0;
    }
  }

  return Number(product.stockQuantity || 0) > 0;
}
