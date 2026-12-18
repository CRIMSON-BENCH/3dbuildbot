// Catalog products (BUILD-SPEC §3.4 ids, §3.5 gated downloads, §3.7 rich pages).
// The real 520K-item catalog lives on Vercel Blob + Supabase; this module defines the canonical
// CatalogProduct shape the §3.7 template renders and a small SAMPLE set so the page template,
// paywall, and signed-download gate are provable. The Product session wires getCatalogProduct() to
// Supabase and keeps this shape.
import { catalogId } from "@crimson-bench/core/stripe";
import { catalogPrintability } from "@/lib/printability";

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
  /** Set when this is a creator-marketplace listing — payout goes to the creator via Stripe Connect. */
  creator?: { teamId: string; handle: string };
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
  {
    slug: "articulated-desk-lamp-arm",
    name: "Articulated desk-lamp arm",
    family: "design",
    catalog: CATALOG,
    tagline: "A spring-balanced, fully-printed articulating arm — holds position anywhere, no hardware but screws.",
    whoFor: ["Makers upgrading a desk setup", "Anyone who wants a lamp/camera arm that just works", "Content creators mounting lights"],
    whatsInside: ["Print-in-place joints + a rigid STL variant", "Clamp + grommet desk-mount bases", "A build guide with spring tensioning notes"],
    outcomes: ["Holds position through its full range", "Prints without supports in PETG", "Mounts a lamp, webcam, or phone"],
    licenses: [COMMERCIAL(1400), PERSONAL(500)],
    model: { volumeCm3: 95, bboxMm: { x: 320, y: 60, z: 40 }, triangleCount: 42000 },
    previewShape: "bracket",
    blobKey: "designs/articulated-desk-lamp-arm/bundle.zip",
    faq: [
      { question: "Who made this?", answer: "A 3DBuildBot creator. Buying it (or printing it on demand) pays the creator a share via Stripe Connect." },
      { question: "Can I print it on demand?", answer: "Yes — use “Print & ship” to have 3DBuildBot make it; the creator earns a royalty on every print." },
    ],
    related: ["vesa-mount-system", "workshop-organizer-system"],
    keywords: "articulated arm desk lamp print in place creator stl",
    creator: { teamId: "sample-creator", handle: "@benchmaker" },
  },
];

// ---- Supabase catalog source (the 520K items) ----
// The seam: getCatalogProduct/listCatalogProducts read from Supabase over its PostgREST REST API
// (plain fetch — no SDK dependency) when configured, else fall back to the sample set so dev/build
// and the reference pages always work. Set these env vars to activate the live catalog:
//   NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY),
//   SUPABASE_CATALOG_TABLE (default "catalog_products").
// Expected columns (snake_case; arrays/objects as jsonb): slug, name, family, catalog, tagline,
//   who_for[], whats_inside[], outcomes[], licenses(jsonb), model(jsonb), preview_shape, blob_key,
//   faq(jsonb), related[], keywords. Column mapping lives in rowToProduct() below — adjust it to the
//   real table if names differ.
const SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SB_TABLE = process.env.SUPABASE_CATALOG_TABLE || "catalog_products";
const SB_ENABLED = !!(SB_URL && SB_KEY);

function getSampleProduct(slug: string): CatalogProduct | undefined {
  return CATALOG_PRODUCTS.find((p) => p.slug === slug);
}

type Row = Record<string, unknown>;
const asStr = (v: unknown, d = ""): string => (typeof v === "string" ? v : d);
const asArr = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : []);

function rowToProduct(row: Row): CatalogProduct {
  return {
    slug: asStr(row.slug),
    name: asStr(row.name),
    family: asStr(row.family, "design"),
    catalog: asStr(row.catalog, CATALOG),
    tagline: asStr(row.tagline),
    whoFor: asArr(row.who_for),
    whatsInside: asArr(row.whats_inside),
    outcomes: asArr(row.outcomes),
    licenses: Array.isArray(row.licenses) && row.licenses.length ? (row.licenses as ProductLicense[]) : [COMMERCIAL(2900), PERSONAL(900)],
    model: (row.model as CatalogProduct["model"]) ?? undefined,
    previewShape: (row.preview_shape as CatalogProduct["previewShape"]) ?? "bracket",
    blobKey: asStr(row.blob_key),
    faq: Array.isArray(row.faq) ? (row.faq as CatalogProduct["faq"]) : [],
    related: asArr(row.related),
    keywords: asStr(row.keywords),
    creator: (row.creator as CatalogProduct["creator"]) ?? undefined,
  };
}

async function sbFetch(query: string): Promise<Row[] | null> {
  if (!SB_ENABLED) return null;
  try {
    const res = await fetch(`${SB_URL!.replace(/\/$/, "")}/rest/v1/${SB_TABLE}?${query}`, {
      headers: { apikey: SB_KEY!, authorization: `Bearer ${SB_KEY!}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as Row[];
    return Array.isArray(rows) ? rows : null;
  } catch {
    return null;
  }
}

/** One product by slug — from Supabase when configured, else the sample set. */
export async function getCatalogProduct(slug: string): Promise<CatalogProduct | undefined> {
  const rows = await sbFetch(`slug=eq.${encodeURIComponent(slug)}&select=*&limit=1`);
  if (rows && rows.length) return rowToProduct(rows[0]);
  return getSampleProduct(slug);
}

/** A page of products for the store index — from Supabase when configured, else the sample set. */
export async function listCatalogProducts(opts: { limit?: number; offset?: number } = {}): Promise<CatalogProduct[]> {
  const limit = opts.limit ?? 48;
  const offset = opts.offset ?? 0;
  const rows = await sbFetch(`select=*&order=name.asc&limit=${limit}&offset=${offset}`);
  if (rows && rows.length) return rows.map(rowToProduct);
  return CATALOG_PRODUCTS.slice(offset, offset + limit);
}

// ---- faceted + text search (marketplace browse) ----
// Pushes family + free-text to Supabase PostgREST when configured (so it scales to the 520K),
// then applies price / license / creator facets + sort in-app. Against the sample set it all runs
// in-memory. The exact PostgREST facet SQL is tunable to the real table (see rowToProduct mapping).
export interface CatalogFacets {
  q?: string;
  family?: string;
  license?: LicenseId;
  maxPriceCents?: number;
  freeOnly?: boolean;
  creatorOnly?: boolean;
  /** Only designs that ship Print-Guaranteed (print-success ≥ 85%). */
  guaranteedOnly?: boolean;
  sort?: "relevance" | "name" | "price-asc" | "price-desc" | "printability";
  limit?: number;
  offset?: number;
}

export function minPriceCents(p: CatalogProduct): number {
  return Math.min(...p.licenses.map((l) => l.priceUsdCents));
}

export function catalogFamilies(): string[] {
  return Array.from(new Set(CATALOG_PRODUCTS.map((p) => p.family)));
}

function matchesFacets(p: CatalogProduct, f: CatalogFacets): boolean {
  if (f.family && p.family !== f.family) return false;
  if (f.license && !p.licenses.some((l) => l.id === f.license)) return false;
  if (f.creatorOnly && !p.creator) return false;
  if (f.guaranteedOnly && !catalogPrintability(p.model)?.guaranteed) return false;
  if (f.freeOnly && !p.licenses.some((l) => l.priceUsdCents === 0)) return false;
  if (f.maxPriceCents != null && minPriceCents(p) > f.maxPriceCents) return false;
  if (f.q && f.q.trim()) {
    const hay = `${p.name} ${p.tagline} ${p.keywords} ${p.whoFor.join(" ")} ${p.whatsInside.join(" ")}`.toLowerCase();
    const terms = f.q.toLowerCase().split(/\s+/).filter((t) => t.length > 1);
    if (!terms.every((t) => hay.includes(t))) return false;
  }
  return true;
}

function sortProducts(list: CatalogProduct[], sort: CatalogFacets["sort"]): CatalogProduct[] {
  const s = [...list];
  if (sort === "name") s.sort((a, b) => a.name.localeCompare(b.name));
  else if (sort === "price-asc") s.sort((a, b) => minPriceCents(a) - minPriceCents(b));
  else if (sort === "price-desc") s.sort((a, b) => minPriceCents(b) - minPriceCents(a));
  else if (sort === "printability") s.sort((a, b) => (catalogPrintability(b.model)?.score ?? -1) - (catalogPrintability(a.model)?.score ?? -1));
  return s;
}

/** Faceted + text search over the catalog. Supabase when configured, else the sample set. */
export async function searchCatalogProducts(f: CatalogFacets): Promise<{ products: CatalogProduct[]; total: number }> {
  const limit = Math.min(f.limit ?? 48, 96);
  const offset = f.offset ?? 0;

  let pool: CatalogProduct[] | null = null;
  if (SB_ENABLED) {
    const parts: string[] = ["select=*"];
    if (f.family) parts.push(`family=eq.${encodeURIComponent(f.family)}`);
    if (f.creatorOnly) parts.push(`creator=not.is.null`);
    if (f.q && f.q.trim()) {
      const like = `*${f.q.trim().replace(/[*,()]/g, "")}*`;
      parts.push(`or=(name.ilike.${encodeURIComponent(like)},keywords.ilike.${encodeURIComponent(like)},tagline.ilike.${encodeURIComponent(like)})`);
    }
    parts.push(`limit=512`); // fetch a generous page, then facet/sort/paginate in-app
    const rows = await sbFetch(parts.join("&"));
    if (rows) pool = rows.map(rowToProduct);
  }
  if (!pool) pool = CATALOG_PRODUCTS;

  const filtered = pool.filter((p) => matchesFacets(p, f));
  const sorted = sortProducts(filtered, f.sort ?? "relevance");
  return { products: sorted.slice(offset, offset + limit), total: sorted.length };
}

export function defaultLicense(p: CatalogProduct): ProductLicense {
  return p.licenses[0];
}

export function licenseById(p: CatalogProduct, id: string): ProductLicense | undefined {
  return p.licenses.find((l) => l.id === id);
}
