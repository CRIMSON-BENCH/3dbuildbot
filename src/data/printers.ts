// Printer profiles for the "Will it print on MY printer?" checker (Print-Guaranteed feature).
// Values are real published/practical specs for each machine — build volume, a safe minimum wall
// thickness, the smallest reliably-printable feature, dimensional tolerance, and a recommended
// clearance for holes/fits. These are the unique data points that make each /print-ready/[printer]
// page a real answer (SEO playbook §5), and they drive the deterministic validator.

export interface PrinterProfile {
  slug: string;
  name: string;
  brand: string;
  tech: "fdm" | "sla" | "sls";
  buildVolumeMm: { x: number; y: number; z: number };
  /** Safe minimum wall thickness (mm). */
  minWallMm: number;
  /** Smallest reliably-printable feature / detail (mm). */
  minFeatureMm: number;
  /** Typical dimensional tolerance, ± mm. */
  toleranceMm: number;
  /** Recommended clearance for mating parts / holes (mm). */
  clearanceMm: number;
  materials: string[];
  blurb: string;
}

export const PRINTERS: PrinterProfile[] = [
  {
    slug: "prusa-mk4",
    name: "Prusa MK4 / MK4S",
    brand: "Prusa Research",
    tech: "fdm",
    buildVolumeMm: { x: 250, y: 210, z: 220 },
    minWallMm: 0.86, // ~2 perimeters at a 0.4mm nozzle
    minFeatureMm: 0.4,
    toleranceMm: 0.2,
    clearanceMm: 0.2,
    materials: ["PLA", "PETG", "ASA", "PC-Blend", "Nylon"],
    blurb: "A 0.4mm-nozzle bedslinger with a 250×210×220mm bed. Excellent dimensional accuracy; hold walls to ~0.86mm (2 perimeters) and 0.2mm clearances for press/slip fits.",
  },
  {
    slug: "bambu-lab-x1-carbon",
    name: "Bambu Lab X1 Carbon",
    brand: "Bambu Lab",
    tech: "fdm",
    buildVolumeMm: { x: 256, y: 256, z: 256 },
    minWallMm: 0.8,
    minFeatureMm: 0.4,
    toleranceMm: 0.2,
    clearanceMm: 0.2,
    materials: ["PLA", "PETG", "ABS", "ASA", "PA-CF", "PC"],
    blurb: "A fast CoreXY with a 256mm cube and hardened nozzle for abrasives (PA-CF). Keep walls ≥0.8mm and allow 0.2mm clearance; high speed likes chamfers over overhangs.",
  },
  {
    slug: "creality-ender-3",
    name: "Creality Ender 3 (V2/V3)",
    brand: "Creality",
    tech: "fdm",
    buildVolumeMm: { x: 220, y: 220, z: 250 },
    minWallMm: 0.9,
    minFeatureMm: 0.5,
    toleranceMm: 0.3,
    clearanceMm: 0.3,
    materials: ["PLA", "PETG", "TPU"],
    blurb: "The classic budget bedslinger, 220×220×250mm. A little looser on tolerance (±0.3mm) — give walls ≥0.9mm and 0.3mm clearances so fits aren't fused.",
  },
  {
    slug: "prusa-xl",
    name: "Prusa XL",
    brand: "Prusa Research",
    tech: "fdm",
    buildVolumeMm: { x: 360, y: 360, z: 360 },
    minWallMm: 0.86,
    minFeatureMm: 0.4,
    toleranceMm: 0.2,
    clearanceMm: 0.2,
    materials: ["PLA", "PETG", "ASA", "PC-Blend", "Nylon"],
    blurb: "A large-format CoreXY, 360mm cube — for parts that won't fit a desktop bed. Same accuracy as the MK4: ~0.86mm walls, 0.2mm clearances.",
  },
  {
    slug: "formlabs-form-4",
    name: "Formlabs Form 4",
    brand: "Formlabs",
    tech: "sla",
    buildVolumeMm: { x: 200, y: 200, z: 210 },
    minWallMm: 0.4,
    minFeatureMm: 0.1,
    toleranceMm: 0.1,
    clearanceMm: 0.15,
    materials: ["Standard Resin", "Tough 2000", "Clear", "Rigid 10K", "High Temp"],
    blurb: "A resin (LFS) printer, 200×200×210mm, for fine detail — 0.1mm features, ±0.1mm. Walls can go to 0.4mm; design drainage holes for hollow parts.",
  },
  {
    slug: "generic-fdm",
    name: "Generic FDM printer",
    brand: "Any",
    tech: "fdm",
    buildVolumeMm: { x: 200, y: 200, z: 200 },
    minWallMm: 1.0,
    minFeatureMm: 0.5,
    toleranceMm: 0.3,
    clearanceMm: 0.3,
    materials: ["PLA", "PETG", "ABS"],
    blurb: "Conservative defaults for any 0.4mm-nozzle FDM printer: ≥1.0mm walls, 0.3mm clearances, a 200mm cube. Safe if you're not sure which machine you'll use.",
  },
];

export function getPrinter(slug: string): PrinterProfile | undefined {
  return PRINTERS.find((p) => p.slug === slug);
}
