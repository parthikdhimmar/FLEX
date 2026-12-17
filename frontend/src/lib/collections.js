const COLLECTION_LAYOUT = {
  "everyday-style": {
    finalX: "clamp(-470px, -36vw, -350px)",
    finalY: "12px",
    finalRotate: "-5deg",
    arcX: "clamp(-355px, -28vw, -265px)",
    arcY: "54px",
    arcRotate: "-14deg",
    z: 1,
  },
  "seasonal-layers": {
    finalX: "clamp(-282px, -22vw, -210px)",
    finalY: "-14px",
    finalRotate: "3deg",
    arcX: "clamp(-220px, -17vw, -165px)",
    arcY: "10px",
    arcRotate: "8deg",
    z: 3,
  },
  "women-essentials": {
    finalX: "clamp(-95px, -7.4vw, -70px)",
    finalY: "-24px",
    finalRotate: "-2deg",
    arcX: "clamp(-76px, -5.8vw, -56px)",
    arcY: "-18px",
    arcRotate: "-4deg",
    z: 5,
  },
  streetwear: {
    finalX: "clamp(74px, 7.4vw, 95px)",
    finalY: "-20px",
    finalRotate: "2deg",
    arcX: "clamp(60px, 5.4vw, 76px)",
    arcY: "-16px",
    arcRotate: "4deg",
    z: 6,
  },
  "weekend-comfort": {
    finalX: "clamp(210px, 22vw, 282px)",
    finalY: "-12px",
    finalRotate: "-3deg",
    arcX: "clamp(165px, 17vw, 220px)",
    arcY: "10px",
    arcRotate: "-9deg",
    z: 4,
  },
  accessories: {
    finalX: "clamp(350px, 36vw, 470px)",
    finalY: "8px",
    finalRotate: "5deg",
    arcX: "clamp(265px, 28vw, 355px)",
    arcY: "52px",
    arcRotate: "14deg",
    z: 2,
  },
};

const FALLBACK_LAYOUT = [
  COLLECTION_LAYOUT["everyday-style"],
  COLLECTION_LAYOUT["seasonal-layers"],
  COLLECTION_LAYOUT["women-essentials"],
  COLLECTION_LAYOUT.streetwear,
  COLLECTION_LAYOUT["weekend-comfort"],
  COLLECTION_LAYOUT.accessories,
];

export function collectionHref(collection) {
  return `/collections/${collection.slug}`;
}

export function withCollectionLayout(collection, index = 0) {
  return {
    ...collection,
    count: String(collection.productCount ?? collection.count ?? 0),
    desc: collection.description || collection.desc || "",
    img: collection.imageUrl || collection.img || "",
    label: collection.label || "",
    ...(COLLECTION_LAYOUT[collection.slug] || FALLBACK_LAYOUT[index] || {}),
  };
}

export function collectionTitleFromSlug(slug) {
  return String(slug || "")
    .split("-")
    .filter(Boolean)
    .map((word) => word[0]?.toUpperCase() + word.slice(1))
    .join(" ");
}
