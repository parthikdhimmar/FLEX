"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { loadRecentlyViewed, UPDATED_EVENT } from "@/lib/recentlyViewed";
import { Icon } from "./Icons";

export default function RecentlyViewedSection({
  excludeProductId = null,
  home = false,
  compact = false,
}) {
  const [items, setItems] = useState([]);
  const [currentPage, setCurrentPage] = useState(0);
  const trackRef = useRef(null);
  const cardRefs = useRef([]);
  const cardsPerPage = 7;
  const pageCount = Math.max(1, Math.ceil(items.length / cardsPerPage));

  // LOAD THE CORRECT GUEST OR LOGGED-IN LIST
  const refresh = useCallback(async () => {
    const records = await loadRecentlyViewed();
    setItems(
        records
        .filter((item) => Number(item.productId) !== Number(excludeProductId))
        .slice(0, 10),
    );
  }, [compact, excludeProductId]);

  useEffect(() => {
    refresh();

    window.addEventListener(UPDATED_EVENT, refresh);
    window.addEventListener("storage", refresh);

    return () => {
      window.removeEventListener(UPDATED_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [refresh]);

  useEffect(() => {
    setCurrentPage(0);
    trackRef.current?.scrollTo({ left: 0, behavior: "auto" });
  }, [items.length]);

  // HIDE THE COMPLETE SECTION WHEN THERE ARE NO RECORDS
  if (items.length === 0) return null;

  const scrollToPage = (pageIndex) => {
    const nextPage = Math.max(0, Math.min(pageIndex, pageCount - 1));
    const firstIndex = nextPage * cardsPerPage;
    const target = cardRefs.current[firstIndex];

    setCurrentPage(nextPage);

    if (target) {
      target.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "start",
      });
      return;
    }

    const track = trackRef.current;
    track?.scrollTo({
      left: track.clientWidth * nextPage,
      behavior: "smooth",
    });
  };

  const scroll = (direction) => {
    scrollToPage(currentPage + direction);
  };

  const syncPageFromScroll = () => {
    const track = trackRef.current;
    if (!track || pageCount <= 1) return;

    const maxScroll = Math.max(1, track.scrollWidth - track.clientWidth);
    const nextPage = Math.round(
      (track.scrollLeft / maxScroll) * (pageCount - 1),
    );
    setCurrentPage(Math.max(0, Math.min(nextPage, pageCount - 1)));
  };

  return (
    <section
      id={home ? "home-recently-viewed" : "product-recently-viewed"}
      className={`recently-viewed-section ${home ? "recently-viewed-section--home" : ""} ${compact ? "recently-viewed-section--compact" : ""}`}
      aria-labelledby="recentlyViewedTitle"
    >
      <header className="recently-viewed-head">
        <div>
          <span className="section-kicker">Your history</span>
          <h2 id="recentlyViewedTitle">RECENTLY VIEWED</h2>
          <p>Your latest opened products, ready to view again.</p>
        </div>

        <div
          className="horizontal-scroll-actions"
          aria-label="Scroll recently viewed products"
        >
          <button
            type="button"
            onClick={() => scroll(-1)}
            aria-label="Scroll left"
          >
            <Icon name="arrow" size={18} className="arrow-left" />
          </button>
          <button
            type="button"
            onClick={() => scroll(1)}
            aria-label="Scroll right"
          >
            <Icon name="arrow" size={18} />
          </button>
        </div>
      </header>

      <div
        id={home ? "homeRecentlyViewedTrack" : "productRecentlyViewedTrack"}
        data-scroll-memory
        className="recently-viewed-track"
        ref={trackRef}
        onScroll={syncPageFromScroll}
      >
        {items.map((item, index) => (
          <Link
            href={`/products/${item.productId}`}
            className="recently-viewed-card"
            data-scroll-anchor
            data-scroll-scope={
              home ? "home-recently-viewed" : "product-recently-viewed"
            }
            data-scroll-record-id={item.productId}
            data-scroll-card-index={index}
            key={item.productId}
            ref={(node) => {
              cardRefs.current[index] = node;
            }}
            style={{ animationDelay: `${index * 55}ms` }}
          >
            <img src={item.productImage} alt={item.productName} />
            <strong>{item.productName}</strong>
          </Link>
        ))}

      </div>

      {pageCount > 1 && (
        <div
          className="recently-viewed-dots"
          aria-label="Recently viewed pages"
        >
          {Array.from({ length: pageCount }).map((_, index) => (
            <button
              key={index}
              
              type="button"
              className={index === currentPage ? "is-active" : ""}
              onClick={() => scrollToPage(index)}
              aria-label={`Show recently viewed page ${index + 1}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
