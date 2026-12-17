"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ProductGridPage } from "@/components/store/StoreUI";
import { getCollection } from "@/services/api/collectionApi";
import { collectionTitleFromSlug } from "@/lib/collections";

export default function CollectionDetailPage() {
  const params = useParams();
  const slug = String(params?.slug || "");
  const [collection, setCollection] = useState(null);

  useEffect(() => {
    let active = true;

    if (!slug) return undefined;

    getCollection(slug)
      .then((record) => {
        if (active) setCollection(record);
      })
      .catch(() => {
        if (active) setCollection(null);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  return (
    <ProductGridPage
      title={collection?.name || collectionTitleFromSlug(slug) || "Collection"}
      subtitle={collection?.description || "Explore selected FLEX products."}
      collectionSlug={slug}
    />
  );
}
