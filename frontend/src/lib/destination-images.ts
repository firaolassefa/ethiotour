const NAME_IMAGE_RULES: Array<{ matches: string[]; image: string }> = [
  {
    matches: ["addis ababa", "addis"],
    image: "/images/destinations/addis-coffee.webp",
  },
  { matches: ["lalibela"], image: "/images/destinations/lalibela.jpg" },
  { matches: ["axum", "aksum"], image: "/images/destinations/axum.jpg" },
  { matches: ["simien"], image: "/images/destinations/simien.jpg" },
  { matches: ["danakil", "dallol"], image: "/images/destinations/danakil.jpg" },
  { matches: ["erta ale"], image: "/images/destinations/erta-ale.jpg" },
  {
    matches: ["omo valley", "omo river", "karo"],
    image: "/images/destinations/omo-river.webp",
  },
  { matches: ["gondar", "gonder"], image: "/images/destinations/gondar.jpg" },
  { matches: ["harar"], image: "/images/destinations/harar.jpg" },
  {
    matches: ["blue nile", "tissisat"],
    image: "/images/destinations/blue-nile-falls.jpg",
  },
];

export function getLocalDestinationImage(name: string, category = ""): string {
  const normalizedName = name.toLowerCase();
  const match = NAME_IMAGE_RULES.find(({ matches }) =>
    matches.some((part) => normalizedName.includes(part)),
  );

  if (match) return match.image;

  const normalizedCategory = category.toLowerCase();
  if (normalizedCategory.includes("tribal")) {
    return "/images/destinations/omo-river.webp";
  }
  if (
    normalizedCategory.includes("nature") ||
    normalizedCategory.includes("wildlife")
  ) {
    return "/images/destinations/simien.jpg";
  }
  if (
    normalizedCategory.includes("adventure") ||
    normalizedCategory.includes("geology")
  ) {
    return "/images/destinations/danakil.jpg";
  }
  if (
    normalizedCategory.includes("city") ||
    normalizedCategory.includes("culture")
  ) {
    return "/images/destinations/addis-coffee.webp";
  }
  return "/images/destinations/lalibela.jpg";
}

export function getDestinationImage(
  name: string,
  category = "",
  images: string[] = [],
): string {
  // Prefer a checked-in local photo for known Ethiopia places. Database URLs can
  // be stale, blocked by hotlink protection, or deleted from their host.
  const localMatch = NAME_IMAGE_RULES.find(({ matches }) =>
    matches.some((part) => name.toLowerCase().includes(part)),
  );
  if (localMatch) return localMatch.image;

  const firstImage = images.find(
    (image) =>
      typeof image === "string" &&
      (image.startsWith("/") ||
        image.startsWith("https://") ||
        image.startsWith("http://")),
  );
  return firstImage ?? getLocalDestinationImage(name, category);
}
