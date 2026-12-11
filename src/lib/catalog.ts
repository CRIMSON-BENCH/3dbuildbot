// Catalog products (BUILD-SPEC §3.4 ids, §3.5 gated downloads, §3.7 rich pages).
// The real 520K-item catalog lives on Vercel Blob + Supabase; this module defines the canonical
// CatalogProduct shape the §3.7 template renders and a small SAMPLE set so the page template,
// paywall, and signed-download gate are provable. The Product session wires getCatalogProduct() to
// Supabase and keeps this shape.
import { catalogId } from "@crimson-bench/core/stripe";

export type LicenseId = "personal" | "commercial";

export interface ProductLicense {
  id: LicenseId;
  name: string;
  priceUsdCents: number;
  terms: string;
}

export interface CatalogProduct {
  slug: string;
  name: string;
  family: string; // §3.4 family, e.g. "design" | "kit" | "pack"
  catalog: string; // which catalog bucket, e.g. "3db-designs"
  tagline: string;
  whoFor: string[];
  whatsInside: string[];
  outcomes: string[];
  licenses: ProductLicense[]; // first is the default
  model?: { volumeCm3: number; bboxMm: { x: number; y: number; z: number }; triangleCount?: number };
  previewShape?: "bracket" | "gear" | "torus" | "cube";
  /** Vercel Blob key/path of the downloadable asset. Served only via a signed, short-lived URL. */
  blobKey: string;
  faq: { question: string; answer: string }[];
  related: string[];
  keywords: string;
}

export const APP_ID = process.env.NEXT_PUBLIC_APP_ID ?? "3db";
export const CATALOG = "3db-designs";

/** Canonical Stripe/catalog product id: `{appId}_{family}_{slug}` (§3.4). */
export function catalogProductId(p: Pick<CatalogProduct, "family" | "slug">): string {
  return catalogId({ appId: APP_ID, family: p.family, slug: p.slug });
}

const PERSONAL = (cents: number): ProductLicense => ({
  id: "personal",
  name: "Personal license",
  priceUsdCents: cents,
  terms: "Print for personal, non-commercial use. No reselling the files or the printed parts.",
});
const COMMERCIAL = (cents: number): ProductLicense => ({
  id: "commercial",
  name: "Commercial license",
  priceUsdCents: cents,
  terms: "Print and sell finished parts commercially. Does not grant rights to resell or redistribute the source files.",
});

export const CATALOG_PRODUCTS: CatalogProduct[] = [
  {
    slug: "parametric-enclosure-kit",
    name: "Parametric electronics enclosure kit",
    family: "pack",
    catalog: CATALOG,
    tagline: "A watertight, vented enclosure that resizes to your board — snap-fit lid, screw bosses, cable gland cutouts.",
    whoFor: ["Hardware startups building a first production run", "Makers housing a Raspberry Pi / microcontroller", "Robotics teams that need a rugged, repeatable box"],
    whatsInside: ["STL + STEP for 6 common board sizes", "Parametric source (edit wall thickness, standoffs, vents)", "Snap-fit lid + M3 screw-boss variants", "A printable test coupon for tolerance calibration"],
    outcomes: ["IP54-style splash resistance with the gasket channel", "Prints flat, no supports, on any FDM printer", "Fits Pi 4/5, Arduino, ESP32, and custom 1.6mm PCBs"],
    licenses: [COMMERCIAL(2900), PERSONAL(900)],
    model: { volumeCm3: 48, bboxMm: { x: 110, y: 70, z: 35 }, triangleCount: 24000 },
    previewShape: "cube",
    blobKey: "designs/parametric-enclosure-kit/bundle.zip",
    faq: [
      { question: "Can I resell parts I print from this?", answer: "Yes with the commercial license — you may sell finished printed parts. Reselling or redistributing the source files is never permitted." },
      { question: "What printer settings?", answer: "0.2mm layers, 3 walls, 20% infill in PLA or PETG. The gasket channel is tuned for a 2mm O-ring cord." },
      { question: "Is a STEP file included?", answer: "Yes — editable STEP plus STL for all six board sizes, so you can tweak in any CAD." },
    ],
    related: ["cable-management-pro-pack", "vesa-mount-system"],
    keywords: "parametric enclosure electronics raspberry pi box stl step commercial",
  },
  {
    slug: "cable-management-pro-pack",
    name: "Cable-management Pro pack (42 parts)",
    family: "pack",
    catalog: CATALOG,
    tagline: "Forty-two snap-fit clips, routers, and raceways that actually hold — tuned for real cable diameters.",
    whoFor: ["IT teams wiring racks and desks", "Workshops cleaning up benches", "Anyone who hates zip-tie spaghetti"],
    whatsInside: ["42 STL parts across 9 clip families", "Adhesive and screw-mount variants", "A sizing guide mapping clips to AWG / cable OD", "Print-plate layouts for batch printing"],
    outcomes: ["Clips grip 3–12mm cables without slipping", "Batch a full desk's worth in one 6-hour print", "No adhesive failures — screw variants for permanence"],
    licenses: [COMMERCIAL(1900), PERSONAL(700)],
    model: { volumeCm3: 6, bboxMm: { x: 45, y: 22, z: 16 }, triangleCount: 4200 },
    previewShape: "bracket",
    blobKey: "designs/cable-management-pro-pack/bundle.zip",
    faq: [
      { question: "Which materials?", answer: "PETG is ideal for grip + durability; PLA works for light-duty indoor clips." },
      { question: "Do the adhesive mounts hold?", answer: "On clean surfaces yes, with 3M VHB. For permanence use the included screw-mount variants." },
    ],
    related: ["parametric-enclosure-kit", "workshop-organizer-system"],
    keywords: "cable management clips raceway desk rack stl pack",
  },
  {
    slug: "vesa-mount-system",
    name: "Universal VESA mount system",
    family: "design",
    catalog: CATALOG,
    tagline: "Mount anything to a 75/100mm VESA pattern — brackets, arms, and adapters rated to real loads.",
    whoFor: ["Home-office builders", "Digital-signage installers", "Mini-PC and SBC mounters"],
    whatsInside: ["VESA 75 + 100 base plates", "Mini-PC, SBC, and power-brick cradles", "A tilt bracket and a slim spacer set", "Load-rating notes per part"],
    outcomes: ["Holds up to 4kg on the reinforced plate", "Hides a mini-PC behind any monitor", "Standard M4 VESA hardware, no proprietary parts"],
    licenses: [COMMERCIAL(2400), PERSONAL(800)],
    model: { volumeCm3: 34, bboxMm: { x: 120, y: 120, z: 12 }, triangleCount: 9000 },
    previewShape: "bracket",
    blobKey: "designs/vesa-mount-system/bundle.zip",
    faq: [
      { question: "What load can it hold?", answer: "The reinforced base plate is validated to 4kg in PETG with 4 walls and 40% infill." },
      { question: "Does it fit my monitor?", answer: "Any monitor with a standard 75mm or 100mm VESA pattern." },
    ],
    related: ["parametric-enclosure-kit", "cable-management-pro-pack"],
    keywords: "vesa mount monitor mini pc bracket adapter stl",
  },
  {
    slug: "workshop-organizer-system",
    name: "Modular workshop organizer system",
    family: "kit",
    catalog: CATALOG,
    tagline: "A gridfinity-compatible bin, tool, and label system that grows with your bench.",
    whoFor: ["Makers and machinists", "Electronics benches", "Garage and hobby workshops"],
    whatsInside: ["Baseplates + 14 bin sizes", "Tool holders for drivers, pliers, calipers", "Label clips and a magnet-insert variant", "A parametric bin generator source file"],
    outcomes: ["Everything snaps to one grid — infinitely expandable", "Magnet inserts keep bins put on steel benches", "Print only what you need, when you need it"],
    licenses: [COMMERCIAL(2200), PERSONAL(0)],
    model: { volumeCm3: 80, bboxMm: { x: 168, y: 168, z: 50 }, triangleCount: 15000 },
    previewShape: "cube",
    blobKey: "designs/workshop-organizer-system/bundle.zip",
    faq: [
      { question: "Is this gridfinity-compatible?", answer: "Yes — baseplates and bins follow the 42mm grid, so they interoperate with the wider ecosystem." },
      { question: "The personal license is free?", answer: "Yes — personal use is free; add the commercial license to sell finished parts." },
    ],
    related: ["cable-management-pro-pack", "vesa-mount-system"],
    keywords: "gridfinity workshop organizer bins tool holder stl kit",
  },
];

export function getCatalogProduct(slug: string): CatalogProduct | undefined {
  return CATALOG_PRODUCTS.find((p) => p.slug === slug);
}

export function defaultLicense(p: CatalogProduct): ProductLicense {
  return p.licenses[0];
}

export function licenseById(p: CatalogProduct, id: string): ProductLicense | undefined {
  return p.licenses.find((l) => l.id === id);
}
