/**
 * Category-tailored SVG illustration badges for building materials and supplies.
 * Used when a listing does not provide an external photographic image,
 * ensuring every listing has a high-fidelity visual aesthetic.
 */

export function getCategoryFallbackIllustration(
  categorySlug?: string,
  brand?: string,
): string {
  const slug = (categorySlug || "").toLowerCase();

  // Pick themed color palette and SVG symbol based on category
  if (
    slug.includes("cement") ||
    slug.includes("aggregate") ||
    slug.includes("concrete") ||
    slug.includes("block")
  ) {
    return createSvgDataUri({
      bgGradient: ["#1e293b", "#0f172a"],
      accentColor: "#10b981",
      iconType: "cement",
      title: brand || "Cement & Aggregates",
      subtitle: "Factory Direct & Certified Depot",
    });
  }

  if (
    slug.includes("steel") ||
    slug.includes("iron") ||
    slug.includes("rebar") ||
    slug.includes("metal")
  ) {
    return createSvgDataUri({
      bgGradient: ["#1e1b4b", "#0f172a"],
      accentColor: "#6366f1",
      iconType: "steel",
      title: brand || "Structural Steel & Iron",
      subtitle: "High-Tensile Certified Rebar",
    });
  }

  if (
    slug.includes("paint") ||
    slug.includes("primer") ||
    slug.includes("decor") ||
    slug.includes("finish")
  ) {
    return createSvgDataUri({
      bgGradient: ["#311042", "#13091f"],
      accentColor: "#ec4899",
      iconType: "paint",
      title: brand || "Paints & Wall Finishes",
      subtitle: "Premium Emulsion, Gloss & Texcote",
    });
  }

  if (slug.includes("roof")) {
    return createSvgDataUri({
      bgGradient: ["#2d1b10", "#0f172a"],
      accentColor: "#f97316",
      iconType: "roofing",
      title: brand || "Roofing Materials",
      subtitle: "Aluminium, Stone-Coated & Trusses",
    });
  }

  if (
    slug.includes("floor") ||
    slug.includes("tile") ||
    slug.includes("marble") ||
    slug.includes("granite")
  ) {
    return createSvgDataUri({
      bgGradient: ["#132e2c", "#081c1a"],
      accentColor: "#14b8a6",
      iconType: "tiles",
      title: brand || "Tiles & Natural Stone",
      subtitle: "Vitrified, Porcelain & Ceramic",
    });
  }

  if (
    slug.includes("pop") ||
    slug.includes("ceiling") ||
    slug.includes("gypsum")
  ) {
    return createSvgDataUri({
      bgGradient: ["#262626", "#171717"],
      accentColor: "#eab308",
      iconType: "ceiling",
      title: brand || "POP & Ceiling Systems",
      subtitle: "Plaster of Paris & Suspended Grid",
    });
  }

  if (
    slug.includes("plumb") ||
    slug.includes("pipe") ||
    slug.includes("sanitary")
  ) {
    return createSvgDataUri({
      bgGradient: ["#082f49", "#031c2e"],
      accentColor: "#0284c7",
      iconType: "plumbing",
      title: brand || "Plumbing & Sanitary Ware",
      subtitle: "Pressure Pipes, Fittings & Fixtures",
    });
  }

  if (
    slug.includes("elect") ||
    slug.includes("solar") ||
    slug.includes("wire") ||
    slug.includes("cable")
  ) {
    return createSvgDataUri({
      bgGradient: ["#3f2c00", "#1c1400"],
      accentColor: "#eab308",
      iconType: "electrical",
      title: brand || "Electrical & Solar",
      subtitle: "Pure Copper Cables & Power Supplies",
    });
  }

  if (
    slug.includes("door") ||
    slug.includes("window") ||
    slug.includes("glass")
  ) {
    return createSvgDataUri({
      bgGradient: ["#1c1917", "#0c0a09"],
      accentColor: "#a855f7",
      iconType: "doors",
      title: brand || "Doors, Windows & Glass",
      subtitle: "Security Steel, Wood & Aluminium",
    });
  }

  if (
    slug.includes("tool") ||
    slug.includes("equipment") ||
    slug.includes("machin")
  ) {
    return createSvgDataUri({
      bgGradient: ["#27272a", "#18181b"],
      accentColor: "#f59e0b",
      iconType: "tools",
      title: brand || "Tools & Machinery",
      subtitle: "Heavy Construction & Power Equipment",
    });
  }

  // Generic building material fallback
  return createSvgDataUri({
    bgGradient: ["#18181b", "#09090b"],
    accentColor: "#8b5cf6",
    iconType: "building",
    title: brand || "Building Materials",
    subtitle: "Verified Supplier Stock",
  });
}

function createSvgDataUri(opts: {
  bgGradient: [string, string];
  accentColor: string;
  iconType: string;
  title: string;
  subtitle: string;
}): string {
  const iconPaths: Record<string, string> = {
    cement: `<rect x="180" y="140" width="120" height="150" rx="12" fill="${opts.accentColor}" fill-opacity="0.25" stroke="${opts.accentColor}" stroke-width="6"/>
      <path d="M210 170 H270 M210 200 H270 M210 230 H250" stroke="${opts.accentColor}" stroke-width="6" stroke-linecap="round"/>
      <polygon points="240,90 280,140 200,140" fill="${opts.accentColor}" fill-opacity="0.4"/>`,
    steel: `<line x1="160" y1="280" x2="320" y2="120" stroke="${opts.accentColor}" stroke-width="12" stroke-linecap="round"/>
      <line x1="180" y1="300" x2="340" y2="140" stroke="${opts.accentColor}" stroke-width="12" stroke-linecap="round"/>
      <line x1="140" y1="260" x2="300" y2="100" stroke="${opts.accentColor}" stroke-width="12" stroke-linecap="round"/>
      <circle cx="240" cy="200" r="80" stroke="${opts.accentColor}" stroke-dasharray="10 10" stroke-width="3" fill="none"/>`,
    paint: `<path d="M190 140 H290 V250 C290 270 270 280 240 280 C210 280 190 270 190 250 Z" fill="${opts.accentColor}" fill-opacity="0.3" stroke="${opts.accentColor}" stroke-width="6"/>
      <path d="M175 140 H305" stroke="${opts.accentColor}" stroke-width="8" stroke-linecap="round"/>
      <path d="M240 100 V140" stroke="${opts.accentColor}" stroke-width="6" stroke-linecap="round"/>`,
    roofing: `<polygon points="240,110 340,210 140,210" fill="${opts.accentColor}" fill-opacity="0.3" stroke="${opts.accentColor}" stroke-width="6"/>
      <line x1="170" y1="210" x2="170" y2="280" stroke="${opts.accentColor}" stroke-width="6"/>
      <line x1="310" y1="210" x2="310" y2="280" stroke="${opts.accentColor}" stroke-width="6"/>
      <line x1="140" y1="280" x2="340" y2="280" stroke="${opts.accentColor}" stroke-width="6"/>`,
    tiles: `<rect x="160" y="130" width="70" height="70" rx="8" fill="${opts.accentColor}" fill-opacity="0.4" stroke="${opts.accentColor}" stroke-width="4"/>
      <rect x="250" y="130" width="70" height="70" rx="8" fill="${opts.accentColor}" fill-opacity="0.2" stroke="${opts.accentColor}" stroke-width="4"/>
      <rect x="160" y="220" width="70" height="70" rx="8" fill="${opts.accentColor}" fill-opacity="0.2" stroke="${opts.accentColor}" stroke-width="4"/>
      <rect x="250" y="220" width="70" height="70" rx="8" fill="${opts.accentColor}" fill-opacity="0.4" stroke="${opts.accentColor}" stroke-width="4"/>`,
    ceiling: `<rect x="150" y="130" width="180" height="130" rx="8" fill="${opts.accentColor}" fill-opacity="0.2" stroke="${opts.accentColor}" stroke-width="6"/>
      <line x1="150" y1="195" x2="330" y2="195" stroke="${opts.accentColor}" stroke-width="4" stroke-dasharray="6 6"/>
      <line x1="240" y1="130" x2="240" y2="260" stroke="${opts.accentColor}" stroke-width="4" stroke-dasharray="6 6"/>`,
    plumbing: `<path d="M160 160 H280 V220 H200 V270 H160 Z" fill="${opts.accentColor}" fill-opacity="0.3" stroke="${opts.accentColor}" stroke-width="6"/>
      <circle cx="280" cy="190" r="14" fill="${opts.accentColor}"/>`,
    electrical: `<polygon points="250,100 180,210 240,210 230,300 300,190 240,190" fill="${opts.accentColor}" stroke="${opts.accentColor}" stroke-width="4"/>`,
    doors: `<rect x="170" y="120" width="140" height="170" rx="8" fill="${opts.accentColor}" fill-opacity="0.25" stroke="${opts.accentColor}" stroke-width="6"/>
      <circle cx="280" cy="210" r="7" fill="${opts.accentColor}"/>`,
    tools: `<path d="M170 280 L250 200 M240 170 L280 130 C290 120 310 120 320 130 C330 140 330 160 320 170 L280 210 M220 220 L200 240" stroke="${opts.accentColor}" stroke-width="8" stroke-linecap="round"/>`,
    building: `<rect x="160" y="130" width="160" height="150" rx="10" fill="${opts.accentColor}" fill-opacity="0.2" stroke="${opts.accentColor}" stroke-width="6"/>
      <rect x="185" y="160" width="30" height="30" rx="4" fill="${opts.accentColor}" fill-opacity="0.4"/>
      <rect x="265" y="160" width="30" height="30" rx="4" fill="${opts.accentColor}" fill-opacity="0.4"/>
      <rect x="210" y="220" width="60" height="60" rx="4" fill="${opts.accentColor}" fill-opacity="0.5"/>`,
  };

  const selectedPath = iconPaths[opts.iconType] || iconPaths.building;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 380" width="480" height="380">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${opts.bgGradient[0]}"/>
      <stop offset="100%" stop-color="${opts.bgGradient[1]}"/>
    </linearGradient>
    <pattern id="grid" width="30" height="30" patternUnits="userSpaceOnUse">
      <path d="M 30 0 L 0 0 0 30" fill="none" stroke="rgba(255,255,255,0.04)" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="480" height="380" fill="url(#bg)"/>
  <rect width="480" height="380" fill="url(#grid)"/>
  <g opacity="0.95">${selectedPath}</g>
  <text x="240" y="325" fill="#f8fafc" font-size="18" font-family="system-ui, -apple-system, sans-serif" font-weight="700" text-anchor="middle">${escapeXml(opts.title)}</text>
  <text x="240" y="350" fill="${opts.accentColor}" font-size="12" font-family="system-ui, -apple-system, sans-serif" font-weight="600" text-anchor="middle" letter-spacing="0.5">${escapeXml(opts.subtitle)}</text>
  <rect x="20" y="20" width="90" height="24" rx="6" fill="${opts.accentColor}" fill-opacity="0.2"/>
  <text x="65" y="36" fill="${opts.accentColor}" font-size="10" font-family="system-ui, -apple-system, sans-serif" font-weight="700" text-anchor="middle">VERIFIED</text>
</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function escapeXml(unsafe: string): string {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
