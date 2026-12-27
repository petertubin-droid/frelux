/**
 * Generates tailored 1200x630 Open Graph / Twitter social preview cards for
 * FRELUX's highest-traffic hub pages into public/og/*.png using sharp.
 *
 * Usage: node scripts/generate-hub-og-cards.mjs
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const OUT_DIR = join(process.cwd(), "public", "og");
mkdirSync(OUT_DIR, { recursive: true });

const CARDS = [
  {
    file: "plan-studio.png",
    eyebrow: "FREE 2D & 3D EDITOR",
    title: "Plan Studio",
    subtitle: "Draw floor plans with angled rooms, curved walls, 14 window styles and realistic 3D & 2D elevations.",
    chips: ["Angled Rooms", "Curved Walls", "PDF & PNG Export", "Live Costing"],
    accentA: "#7C3AED",
    accentB: "#F97316",
    motif: `<g stroke="#A78BFA" stroke-opacity="0.32" stroke-width="2" fill="none">
      <rect x="815" y="130" width="290" height="220" rx="4"/>
      <line x1="815" y1="245" x2="1005" y2="245"/>
      <line x1="955" y1="130" x2="955" y2="350"/>
      <path d="M1005 245 Q1060 195 1105 245" stroke="#FB923C" stroke-opacity="0.55" stroke-width="3"/>
      <polygon points="845,420 960,375 1085,435 970,480" stroke="#38BDF8" stroke-opacity="0.38"/>
      <polygon points="845,420 960,375 960,400 845,445" fill="#7C3AED" fill-opacity="0.18"/>
      <polygon points="960,375 1085,435 1085,460 960,400" fill="#F97316" fill-opacity="0.18"/>
    </g>`,
  },
  {
    file: "floor-plan-ocr.png",
    eyebrow: "PRIVATE IN-BROWSER OCR",
    title: "Floor Plan OCR",
    subtitle: "Turn a photo or scan of any floor plan into an editable drawing in seconds. No server upload.",
    chips: ["11 Languages", "Metric & Imperial", "Opens in Plan Studio", "Free"],
    accentA: "#0EA5E9",
    accentB: "#7C3AED",
    motif: `<g fill="none">
      <rect x="830" y="145" width="250" height="330" rx="14" stroke="#38BDF8" stroke-opacity="0.38" stroke-width="2.5"/>
      <rect x="860" y="185" width="190" height="120" rx="4" stroke="#E2E8F0" stroke-opacity="0.3" stroke-width="2"/>
      <rect x="860" y="325" width="90" height="110" rx="4" stroke="#E2E8F0" stroke-opacity="0.3" stroke-width="2"/>
      <rect x="965" y="325" width="85" height="110" rx="4" stroke="#E2E8F0" stroke-opacity="0.3" stroke-width="2"/>
      <line x1="810" y1="295" x2="1100" y2="295" stroke="#38BDF8" stroke-width="3" stroke-opacity="0.8"/>
      <rect x="810" y="295" width="290" height="45" fill="#0EA5E9" fill-opacity="0.12"/>
    </g>`,
  },
  {
    file: "boq-generator.png",
    eyebrow: "MEASURED BILL OF QUANTITIES",
    title: "BOQ Generator",
    subtitle: "Structured bills of quantities priced in your local currency with unit breakdowns and PDF export.",
    chips: ["BESMM4 Ready", "30+ Countries", "PDF Export", "QR Verified"],
    accentA: "#7C3AED",
    accentB: "#10B981",
    motif: `<g fill="none">
      <rect x="820" y="135" width="285" height="360" rx="12" stroke="#A78BFA" stroke-opacity="0.38" stroke-width="2"/>
      <rect x="850" y="175" width="145" height="14" rx="7" fill="#E2E8F0" fill-opacity="0.32"/>
      <rect x="850" y="220" width="225" height="10" rx="5" fill="#10B981" fill-opacity="0.45"/>
      <rect x="850" y="258" width="205" height="10" rx="5" fill="#A78BFA" fill-opacity="0.38"/>
      <rect x="850" y="296" width="220" height="10" rx="5" fill="#E2E8F0" fill-opacity="0.22"/>
      <rect x="850" y="334" width="180" height="10" rx="5" fill="#E2E8F0" fill-opacity="0.22"/>
      <line x1="850" y1="382" x2="1075" y2="382" stroke="#10B981" stroke-opacity="0.55" stroke-width="2"/>
      <rect x="975" y="408" width="100" height="22" rx="6" fill="#10B981" fill-opacity="0.28"/>
    </g>`,
  },
  {
    file: "build-to-roof-estimator.png",
    eyebrow: "FULL BUILDING TAKEOFF",
    title: "Build-to-Roof",
    subtitle: "Foundation to roof quantities and cost for concrete, blocks, rebar, roofing and finishes in one pass.",
    chips: ["Substructure", "Blockwork", "Roofing", "Finishes"],
    accentA: "#F97316",
    accentB: "#7C3AED",
    motif: `<g fill="none">
      <polygon points="825,290 965,165 1105,290" stroke="#FB923C" stroke-opacity="0.65" stroke-width="3" fill="#F97316" fill-opacity="0.1"/>
      <rect x="855" y="290" width="220" height="175" stroke="#A78BFA" stroke-opacity="0.48" stroke-width="2.5"/>
      <line x1="855" y1="348" x2="1075" y2="348" stroke="#A78BFA" stroke-opacity="0.3" stroke-width="2"/>
      <line x1="855" y1="406" x2="1075" y2="406" stroke="#A78BFA" stroke-opacity="0.3" stroke-width="2"/>
      <rect x="835" y="465" width="260" height="22" rx="4" fill="#7C3AED" fill-opacity="0.28" stroke="#A78BFA" stroke-opacity="0.45"/>
    </g>`,
  },
  {
    file: "material-price-index.png",
    eyebrow: "MARKET PRICE BENCHMARKS",
    title: "Material Prices",
    subtitle: "Verified construction material prices with medians, units, source counts and last observed dates.",
    chips: ["Cement", "Steel & Rebar", "Tiles & Paint", "Updated Data"],
    accentA: "#10B981",
    accentB: "#0EA5E9",
    motif: `<g fill="none">
      <rect x="820" y="150" width="285" height="330" rx="12" stroke="#10B981" stroke-opacity="0.36" stroke-width="2"/>
      <polyline points="850,415 900,375 945,392 995,310 1040,285 1080,225" stroke="#34D399" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="995" cy="310" r="7" fill="#34D399"/>
      <circle cx="1080" cy="225" r="7" fill="#38BDF8"/>
      <line x1="850" y1="440" x2="1080" y2="440" stroke="#E2E8F0" stroke-opacity="0.2" stroke-width="2"/>
    </g>`,
  },
  {
    file: "colors.png",
    eyebrow: "INTERIOR & EXTERIOR PALETTES",
    title: "Paint Color Library",
    subtitle: "Browse building paint shades, compare finishes side by side and calculate exact room paint quantities.",
    chips: ["Compare Shades", "Coverage Guide", "Room Calculator", "Free"],
    accentA: "#EC4899",
    accentB: "#7C3AED",
    motif: `<g>
      <rect x="835" y="150" width="90" height="295" rx="14" fill="#F97316" fill-opacity="0.82"/>
      <rect x="938" y="185" width="90" height="260" rx="14" fill="#A78BFA" fill-opacity="0.82"/>
      <rect x="1041" y="220" width="68" height="225" rx="14" fill="#38BDF8" fill-opacity="0.82"/>
    </g>`,
  },
];

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function wrapLines(text, maxChars = 40) {
  const words = text.split(/\s+/);
  const lines = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > maxChars) {
      if (cur) lines.push(cur);
      cur = w;
    } else {
      cur = (cur + " " + w).trim();
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 3);
}

function buildSvg(card) {
  const subLines = wrapLines(card.subtitle, 42);
  let chipX = 76;
  const chipSvg = card.chips
    .map((label) => {
      const w = Math.max(108, label.length * 10.5 + 34);
      const out = `<g>
        <rect x="${chipX}" y="476" width="${w}" height="40" rx="20" fill="#FFFFFF" fill-opacity="0.08" stroke="#FFFFFF" stroke-opacity="0.18"/>
        <text x="${chipX + w / 2}" y="502" text-anchor="middle" fill="#F8FAFC" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="16" font-weight="600">${esc(label)}</text>
      </g>`;
      chipX += w + 14;
      return out;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#09091B"/>
        <stop offset="55%" stop-color="#141133"/>
        <stop offset="100%" stop-color="#0B1228"/>
      </linearGradient>
      <radialGradient id="g1" cx="0.18" cy="0.18" r="0.6">
        <stop offset="0%" stop-color="${card.accentA}" stop-opacity="0.42"/>
        <stop offset="100%" stop-color="${card.accentA}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="g2" cx="0.88" cy="0.8" r="0.55">
        <stop offset="0%" stop-color="${card.accentB}" stop-opacity="0.32"/>
        <stop offset="100%" stop-color="${card.accentB}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="1200" height="630" fill="url(#bg)"/>
    <rect width="1200" height="630" fill="url(#g1)"/>
    <rect width="1200" height="630" fill="url(#g2)"/>
    ${card.motif}
    <text x="76" y="106" fill="#E2E8F0" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="22" font-weight="800" letter-spacing="3">FRELUX</text>
    <rect x="76" y="168" width="265" height="32" rx="16" fill="${card.accentA}" fill-opacity="0.24" stroke="${card.accentA}" stroke-opacity="0.65"/>
    <text x="208" y="190" text-anchor="middle" fill="#F1F5F9" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="13" font-weight="700" letter-spacing="1.6">${esc(card.eyebrow)}</text>
    <text x="76" y="294" fill="#FFFFFF" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="68" font-weight="800" letter-spacing="-1.5">${esc(card.title)}</text>
    ${subLines
      .map(
        (line, i) =>
          `<text x="76" y="${358 + i * 38}" fill="#CBD5E1" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="26" font-weight="400">${esc(line)}</text>`,
      )
      .join("")}
    ${chipSvg}
    <text x="76" y="576" fill="#94A3B8" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="18" font-weight="500">freluxtools.com</text>
  </svg>`;
}

for (const card of CARDS) {
  const out = join(OUT_DIR, card.file);
  await sharp(Buffer.from(buildSvg(card)))
    .png({ compressionLevel: 9, palette: true })
    .toFile(out);
  console.log(`Generated public/og/${card.file}`);
}
