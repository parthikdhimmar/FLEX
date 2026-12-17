"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AccountLayout,
  ApiMessage,
  Icon,
  PageHeading,
  SignInRequired,
  formatPrice,
  getCurrentUserId,
  useApi,
} from "@/components/store/StoreUI";
import { apiUpload } from "@/services/httpClient";
import {
  createProductReview,
  deleteProductReview,
} from "@/features/reviews/api";
import { showToast } from "@/lib/toast";

const defaultForm = {
  rating: 5,
  comment: "",
  imageUrls: [],
};

const ratingLabels = {
  1: "Useless",
  2: "Poor",
  3: "Ok",
  4: "Good",
  5: "Excellent",
};

function displayDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-IN");
}

function StarRow({ value, hover = -1, onChange, onHover, size = 23 }) {
  const previewValue = hover !== -1 ? hover : value;

  return (
    <div className="review-stars-input review-stars-input--large">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          aria-label={`${star} star rating, ${ratingLabels[star]}`}
          className={star <= previewValue ? "active" : ""}
          key={star}
          onBlur={() => onHover?.(-1)}
          onClick={() => onChange?.(star)}
          onFocus={() => onHover?.(star)}
          onMouseEnter={() => onHover?.(star)}
          onMouseLeave={() => onHover?.(-1)}
          type="button"
        >
          <Icon name="star" size={size} />
        </button>
      ))}
    </div>
  );
}

function StaticStars({ value }) {
  return (
    <span className="review-static-stars">
      {[1, 2, 3, 4, 5].map((star) => (
        <Icon
          className={star <= value ? "active" : ""}
          key={star}
          name="star"
          size={14}
        />
      ))}
    </span>
  );
}

export default function Page() {
  const userId = getCurrentUserId();

  if (!userId) {
    return (
      <AccountLayout active="reviews">
        <PageHeading
          title="RATINGS & REVIEWS"
          subtitle="Review products from delivered FLEX orders."
        />
        <SignInRequired message="Sign in to review your delivered products." />
      </AccountLayout>
    );
  }

  return <RatingsReviewsContent userId={userId} />;
}

function RatingsReviewsContent({ userId }) {
  const eligible = useApi(`/reviews/eligible/${userId}`, [userId]);
  const reviews = useApi(`/reviews/user/${userId}`, [userId]);
  const [activeTab, setActiveTab] = useState("ready");
  const [selectedId, setSelectedId] = useState(null);
  const [forms, setForms] = useState({});
  const [ratingHover, setRatingHover] = useState(-1);

  const readyItems = eligible.data || [];
  const submittedReviews = reviews.data || [];

  useEffect(() => {
    if (!selectedId && readyItems.length) {
      setSelectedId(readyItems[0].orderItemId);
    }
  }, [readyItems, selectedId]);

  const selectedItem = useMemo(
    () =>
      readyItems.find((item) => item.orderItemId === selectedId) ||
      readyItems[0],
    [readyItems, selectedId],
  );

  const selectedForm = selectedItem
    ? forms[selectedItem.orderItemId] || defaultForm
    : defaultForm;
  const activeRatingLabel =
    ratingLabels[ratingHover !== -1 ? ratingHover : selectedForm.rating] || "";

  const updateForm = (itemId, patch) => {
    setForms((current) => ({
      ...current,
      [itemId]: {
        ...defaultForm,
        ...(current[itemId] || {}),
        ...patch,
      },
    }));
  };

  const submitReview = async (item) => {
    const form = forms[item.orderItemId] || defaultForm;

    showToast("Saving review...");

    try {
      await createProductReview({
        userId,
        productId: item.productId,
        orderId: item.orderId,
        orderItemId: item.orderItemId,
        rating: form.rating,
        comment: form.comment,
        imageUrls: form.imageUrls,
      });

      setForms((current) => {
        const next = { ...current };
        delete next[item.orderItemId];
        return next;
      });
      showToast("Review submitted successfully.");
      eligible.reload();
      reviews.reload();
    } catch (error) {
      showToast(error.message, "error");
    }
  };

  const uploadImage = async (itemId, index, file) => {
    if (!file) return;

    try {
      showToast("Uploading image...");
      const uploaded = await apiUpload(file);
      const current = forms[itemId]?.imageUrls || [];
      const next = [...current];
      next[index] = uploaded.url;
      updateForm(itemId, { imageUrls: next.filter(Boolean).slice(0, 3) });
      showToast("Image uploaded.");
    } catch (error) {
      showToast(error.message, "error");
    }
  };

  const removeReview = async (review) => {
    try {
      await deleteProductReview(review.id);
      showToast("Review removed from product.");
      reviews.reload();
    } catch (error) {
      showToast(error.message, "error");
    }
  };

  return (
    <AccountLayout active="reviews">
      <div className="reviews-page">
        <PageHeading
          title="RATINGS & REVIEWS"
          subtitle="Review products from delivered FLEX orders."
        />

        <section className="reviews-stats" aria-label="Review summary">
          <button
            className={activeTab === "ready" ? "active" : ""}
            onClick={() => setActiveTab("ready")}
            type="button"
          >
            <strong>{readyItems.length}</strong>
            <span>
              <b>Ready to review</b>
              <small>Delivered orders only</small>
            </span>
          </button>
          <button
            className={activeTab === "submitted" ? "active" : ""}
            onClick={() => setActiveTab("submitted")}
            type="button"
          >
            <strong>{submittedReviews.length}</strong>
            <span>
              <b>Submitted</b>
              <small>Published and saved</small>
            </span>
          </button>
          <button
            className={activeTab === "pending" ? "active" : ""}
            onClick={() => setActiveTab("pending")}
            type="button"
          >
            <strong>0</strong>
            <span>
              <b>Pending</b>
              <small>Waiting for approval</small>
            </span>
          </button>
        </section>

        {activeTab === "ready" && (
          <>
            <ApiMessage
              loading={eligible.loading}
              error={eligible.error}
              empty={!eligible.loading && !eligible.error && !readyItems.length}
            >
              {selectedItem && (
                <section
                  className="review-focus-card"
                  key={selectedItem.orderItemId}
                >
                  <div className="review-focus-media">
                    <img
                      src={selectedItem.imageUrl}
                      alt={selectedItem.productName}
                    />
                  </div>

                  <div className="review-focus-form">
                    <h2>{selectedItem.productName}</h2>
                    <p>
                      {selectedItem.color} <span>/</span> {selectedItem.size}{" "}
                      <span>/</span> {formatPrice(selectedItem.unitPrice)}
                    </p>
                    <small className="review-order-meta">
                      Order #{selectedItem.orderNumber} <span>/</span> Delivered{" "}
                      {displayDate(selectedItem.deliveredDate)}
                    </small>

                    <label>Write your review</label>
                    <div className="review-rating-picker">
                      <StarRow
                        hover={ratingHover}
                        onChange={(rating) =>
                          updateForm(selectedItem.orderItemId, { rating })
                        }
                        onHover={setRatingHover}
                        value={selectedForm.rating}
                      />
                      <span className="review-rating-label">
                        {activeRatingLabel}
                      </span>
                    </div>

                    <textarea
                      maxLength={1000}
                      placeholder="Share your thoughts on fit, quality, comfort and style..."
                      value={selectedForm.comment}
                      onChange={(event) =>
                        updateForm(selectedItem.orderItemId, {
                          comment: event.target.value,
                        })
                      }
                    />
                    <span className="review-count">
                      {selectedForm.comment.length}/1000
                    </span>

                    <div className="review-focus-actions">
                      <div>
                        <strong>Upload photos</strong>
                        <small>Optional, up to 3 photos</small>
                        <div className="review-upload-row">
                          {[0, 1, 2].map((index) => (
                            <label key={index}>
                              {selectedForm.imageUrls?.[index] ? (
                                <img
                                  src={selectedForm.imageUrls[index]}
                                  alt=""
                                />
                              ) : (
                                <Icon name="plus" />
                              )}
                              <input
                                accept="image/png,image/jpeg,image/webp"
                                hidden
                                onChange={(event) =>
                                  uploadImage(
                                    selectedItem.orderItemId,
                                    index,
                                    event.target.files?.[0],
                                  )
                                }
                                type="file"
                              />
                            </label>
                          ))}
                        </div>
                      </div>

                      <button
                        className="primary-button"
                        onClick={() => submitReview(selectedItem)}
                        type="button"
                      >
                        Submit Review
                      </button>
                    </div>
                  </div>
                </section>
              )}
            </ApiMessage>

            {!!readyItems.length && (
              <section className="review-orders-panel">
                <h2>Your Delivered Orders</h2>

                {readyItems.map((item) => {
                  const active = item.orderItemId === selectedItem?.orderItemId;

                  return (
                    <article
                      className={`review-order-row ${active ? "active" : ""}`}
                      key={item.orderItemId}
                    >
                      <img src={item.imageUrl} alt={item.productName} />
                      <div>
                        <h3>{item.productName}</h3>
                        <p>
                          {item.color} <span>/</span> {item.size} <span>/</span>{" "}
                          {formatPrice(item.unitPrice)}
                        </p>
                        <small className="review-order-meta">
                          Order #{item.orderNumber} <span>/</span> Delivered{" "}
                          {displayDate(item.deliveredDate)}
                        </small>
                      </div>
                      <span className="review-ready-pill">
                        {active ? "Open now" : "Ready to review"}
                        <small>
                          {active ? "Showing above" : "Delivered orders only"}
                        </small>
                      </span>
                      <button
                        className={active ? "active" : ""}
                        onClick={() => setSelectedId(item.orderItemId)}
                        type="button"
                      >
                        {active ? "Selected" : "Write your review"}
                      </button>
                    </article>
                  );
                })}
              </section>
            )}
          </>
        )}

        {activeTab === "submitted" && (
          <section className="review-orders-panel review-submitted-panel">
            <h2>Your Submitted Reviews</h2>

            {!submittedReviews.length && (
              <p className="muted">No reviews submitted yet.</p>
            )}

            {submittedReviews.map((review) => (
              <article
                className="review-order-row review-order-row--submitted"
                key={review.id}
              >
                <img src={review.imageUrl} alt={review.productName} />
                <div>
                  <h3>{review.productName}</h3>
                  <p className="review-star-line">
                    <StaticStars value={review.rating} />
                  </p>
                  {review.comment && <small>{review.comment}</small>}
                </div>
                <span
                  className={
                    review.isActive
                      ? "review-verified-pill"
                      : "review-removed-pill"
                  }
                >
                  <Icon name={review.isActive ? "check" : "x"} size={14} />
                  {review.isActive
                    ? "Verified Purchase"
                    : "Removed from product"}
                </span>
                <small>{review.isActive ? "Published" : "Not visible"}</small>
                <button
                  disabled={!review.isActive}
                  type="button"
                  onClick={() => review.isActive && removeReview(review)}
                >
                  {review.isActive ? "Remove" : "Unavailable"}
                </button>
              </article>
            ))}
          </section>
        )}

        {activeTab === "pending" && (
          <section className="review-orders-panel review-pending-panel">
            <div>
              <Icon name="star" size={24} />
              <h2>No pending reviews</h2>
              <p className="muted">
                Reviews waiting for approval will appear here.
              </p>
            </div>
          </section>
        )}
      </div>
    </AccountLayout>
  );
}
