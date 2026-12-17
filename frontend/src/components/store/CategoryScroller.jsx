"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { getCategories } from "@/services/api/categoryApi";
import { Icon } from "./Icons";

export default function CategoryScroller({ page = false }) {
  const [categories, setCategories] = useState([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [error, setError] = useState("");
  const trackRef = useRef(null);
  const slideRefs = useRef([]);
  const cardsPerPage = 5;
  const pageCount = Math.max(1, Math.ceil(categories.length / cardsPerPage));

  // Category records are displayed exactly from the API/database.
  useEffect(() => {
    let active = true;

    function fetchCategories() {
      getCategories()
        .then((records) => {
          if (!active) return;
          setCategories(records);
        })
        .catch((requestError) => {
          if (active) setError(requestError.message);
        });
    }

    fetchCategories();

    const handleRevalidate = () => fetchCategories();
    window.addEventListener("focus", handleRevalidate);
    window.addEventListener("flex:revalidate", handleRevalidate);

    return () => {
      active = false;
      window.removeEventListener("focus", handleRevalidate);
      window.removeEventListener("flex:revalidate", handleRevalidate);
    };
  }, []);

  useEffect(() => {
    if (!categories.length) return;
    trackRef.current?.scrollTo({ left: 0, behavior: "auto" });
    setCurrentPage(0);
  }, [categories.length]);

  const scrollToPage = (pageIndex) => {
    const nextPage = Math.max(0, Math.min(pageIndex, pageCount - 1));
    const firstIndex = nextPage * cardsPerPage;
    const target = slideRefs.current[firstIndex];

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
      className={`api-category-section ${page ? "api-category-section--page" : ""}`}
      id={page ? undefined : "collections"}
      aria-labelledby={page ? "categoryPageTitle" : "homeCategoryTitle"}
    >
      <header className="api-category-head">
        <div>
          <span className="section-kicker">Explore categories</span>
          <h2 id={page ? "categoryPageTitle" : "homeCategoryTitle"}>
            SHOP BY CATEGORY
          </h2>
          <p>
            {page
              ? "Browse every FLEX category loaded directly from the API."
              : "Swipe through every FLEX category loaded directly from the API."}
          </p>
        </div>

        {!page && (
          <div
            className="horizontal-scroll-actions"
            aria-label="Scroll categories"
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
        )}
      </header>

      {error && <p className="api-inline-error">{error}</p>}

      <div
        id={page ? "categoryPageTrack" : "homeCategoryTrack"}
        data-scroll-memory
        className={`api-category-track ${page ? "api-category-track--grid" : ""}`}
        ref={trackRef}
        onScroll={page ? undefined : syncPageFromScroll}
      >
        {categories.map((category, index) => {
          return (
            <Link
              href={`/shop?category=${encodeURIComponent(category.name)}`}
              className="api-category-slide"
              data-scroll-anchor
              data-scroll-scope={page ? "category-page" : "home-categories"}
              data-scroll-record-id={category.id}
              data-scroll-card-index={index}
              key={category.id}
              ref={(node) => {
                slideRefs.current[index] = node;
              }}
              style={{ animationDelay: `${index * 45}ms` }}
            >
              <img src={category.imageUrl} alt={category.name} />
              <span>{String(index + 1).padStart(2, "0")}</span>
              <div>
                <h3>{category.name}</h3>
                <p>{category.description}</p>
                <b>Shop now →</b>
              </div>
            </Link>
          );
        })}
      </div>

      {!page && pageCount > 1 && (
        <div className="api-category-dots" aria-label="Category pages">
          {Array.from({ length: pageCount }).map((_, index) => (
            <button
              key={index}
              type="button"
              className={index === currentPage ? "is-active" : ""}
              onClick={() => scrollToPage(index)}
              aria-label={`Show category page ${index + 1}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
