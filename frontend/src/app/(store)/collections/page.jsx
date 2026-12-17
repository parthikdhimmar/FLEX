"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ApiMessage, PageFrame, PageHeading } from "@/components/store/StoreUI";
import { collectionHref, withCollectionLayout } from "@/lib/collections";
import { getCollections } from "@/services/api/collectionApi";
import styles from "./collections.module.css";

const COLLECTION_ANIMATION_DOCUMENT_KEY =
  "flex-collections-animation-document";

export default function CollectionsPage() {
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [playAnimation, setPlayAnimation] = useState(false);

  useEffect(() => {
    const documentId = String(
      window.performance.timeOrigin ||
        window.performance.timing?.navigationStart ||
        Date.now(),
    );
    const animatedDocumentId = sessionStorage.getItem(
      COLLECTION_ANIMATION_DOCUMENT_KEY,
    );

    if (animatedDocumentId === documentId) return;

    sessionStorage.setItem(COLLECTION_ANIMATION_DOCUMENT_KEY, documentId);
    setPlayAnimation(true);
  }, []);

  useEffect(() => {
    let active = true;

    getCollections()
      .then((records) => {
        if (active) setCollections(Array.isArray(records) ? records : []);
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
  }, []);

  const collectionCards = useMemo(
    () => collections.map(withCollectionLayout),
    [collections],
  );

  return (
    <PageFrame>
      <section className={`gender-collection-page ${styles.page}`}>
        <div className={`gender-collection-heading ${styles.heading}`}>
          <PageHeading
            title="Our Collections"
            subtitle="Designed for every season. Styled for every moment."
          />
        </div>

        <div className={styles.showcase}>
          <div className={`${styles.callout} ${styles.calloutLeft}`}>
            <span>Get ready to flex</span>
          </div>
          <div className={`${styles.callout} ${styles.calloutRight}`}>
            <span>Explore more</span>
          </div>

          <div className={styles.fan} aria-label="FLEX collections">
            <ApiMessage
              loading={loading}
              error={error}
              empty={!loading && !error && !collectionCards.length}
            >
              {collectionCards.map((collection, index) => (
                <CollectionCard
                  collection={collection}
                  index={index}
                  key={collection.id || collection.slug}
                  playAnimation={playAnimation}
                />
              ))}
            </ApiMessage>
          </div>
        </div>
      </section>
    </PageFrame>
  );
}

function CollectionCard({ collection, index, playAnimation }) {
  return (
    <Link
      className={`${styles.card} ${playAnimation ? "" : styles.cardStatic}`}
      href={collectionHref(collection)}
      style={{
        "--final-x": collection.finalX,
        "--final-y": collection.finalY,
        "--final-rotate": collection.finalRotate,
        "--arc-x": collection.arcX,
        "--arc-y": collection.arcY,
        "--arc-rotate": collection.arcRotate,
        "--item-delay": `${90 + index * 65}ms`,
        zIndex: collection.z,
      }}
    >
      <Image
        alt={collection.name}
        className={styles.image}
        fill
        sizes="(max-width: 760px) 148px, (max-width: 1200px) 16vw, 240px"
        src={collection.img}
      />

      <div className={styles.topRow}>
        {collection.badge ? (
          <span className={styles.badge}>{collection.badge}</span>
        ) : (
          <span />
        )}
        <span className={styles.pill}>{collection.count} pieces</span>
      </div>

      <div className={styles.bottom}>
        <p className={styles.label}>{collection.label}</p>
        <h2 className={styles.title}>{collection.name}</h2>
        <span className={styles.explore}>Explore</span>
      </div>
    </Link>
  );
}
