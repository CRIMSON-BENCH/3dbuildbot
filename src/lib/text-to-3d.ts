// Text-to-3D (BUILD-SPEC §6.2 owner feature). Claude emits a SAFE parametric CSG spec — a list
// of primitive add/subtract features — which we render deterministically to a real binary STL
// using three.js + three-bvh-csg (no external vendor, plays to Claude's strengths). The paid Claude
// call is metered through the token wallet (see src/lib/ai.ts); the deterministic preview below
// spends nothing.
import { z } from "zod";

// ---- Parametric spec schema (also the contract Claude must emit) ----
const Vec3 = z.tuple([z.number(), z.number(), z.number()]);

const Feature = z.object({
  op: z.enum(["add", "subtract"]),
  shape: z.enum(["box", "cylinder", "sphere", "cone"]),
  size: z.object({
    x: z.number().positive().max(1000).optional(),
    y: z.number().positive().max(1000).optional(),
    z: z.number().positive().max(1000).optional(),
    r: z.number().positive().max(500).optional(),
    r1: z.number().positive().max(500).optional(),
    r2: z.number().nonnegative().max(500).optional(),
    h: z.number().positive().max(1000).optional(),
  }),
  position: Vec3.optional(),
  rotation: Vec3.optional(), // degrees
  // Deterministic finishing ops (Lane 8):
  fillet: z.number().min(0).max(100).optional(),    // box: rounded edges, radius mm
  chamfer: z.number().min(0).max(100).optional(),   // box: beveled edges, mm
  shell: z.number().positive().max(100).optional(), // box add-feature: hollow to this wall thickness (mm)
  thread: z.string().max(12).optional(),            // subtract cylinder: tap-drill size for this thread, e.g. "M4"
  pattern: z.object({
    type: z.enum(["linear", "circular"]),
    count: z.number().int().min(1).max(200),
    dx: z.number().optional(), dy: z.number().optional(), dz: z.number().optional(),
    radius: z.number().positive().max(1000).optional(),
    axis: z.enum(["x", "y", "z"]).optional(),
    startDeg: z.number().optional(),
  }).optional(),
});

export const ModelSpecSchema = z.object({
  name: z.string().min(1).max(120),
  notes: z.string().max(2000).optional().default(""),
  features: z.array(Feature).min(1).max(48),
});
export type ModelSpec = z.infer<typeof ModelSpecSchema>;
export type Feature = z.infer<typeof Feature>;

export interface ModelMetadata {
  bboxMm: { x: number; y: number; z: number };
  volumeCm3: number;
  triangleCount: number;
}

// ---- Claude prompting ----
export const TEXT_TO_3D_SYSTEM =
  "You are a parametric CAD engineer for 3DBuildBot. You turn a plain-English part request into a " +
  "constructive-solid-geometry spec that renders to a printable STL. You think in millimeters and in " +
  "additive/subtractive primitives (box, cylinder, sphere, cone). You design real, manufacturable parts: " +
  "sensible wall thickness (>=1.5mm), holes sized to standard fasteners, flat base for printing. You can " +
  "fillet or chamfer box edges, shell (hollow) a box body to a wall thickness, tap holes to a thread size, " +
  "and repeat features with linear or circular patterns.";

export function textTo3dPrompt(userPrompt: string): string {
  return `Design this part and return ONLY a JSON object matching this schema:
{
  "name": "short part name",
  "notes": "2-4 sentences: what you designed, key dimensions, and the recommended print orientation",
  "features": [
    {
      "op": "add" | "subtract",
      "shape": "box" | "cylinder" | "sphere" | "cone",
      "size": { "x"?, "y"?, "z"? (box), "r"?, "h"? (cylinder; axis = Y), "r"? (sphere), "r1"?, "r2"?, "h"? (cone) },
      "position": [x, y, z],    // mm, primitive center
      "rotation": [rx, ry, rz], // degrees, optional
      "fillet"?: mm, "chamfer"?: mm,  // box only — rounded or beveled edges
      "shell"?: mm,                    // box "add" only — hollow the body to this wall thickness
      "thread"?: "M4",                // subtract cylinder only — sizes the hole to the tap-drill diameter
      "pattern"?: { "type": "linear"|"circular", "count": n, "dx"?,"dy"?,"dz"? (linear mm step), "radius"? + "axis"?: "x"|"y"|"z" + "startDeg"? (circular) }
    }
  ]
}

Rules:
- All units millimeters. The FIRST feature must be "add" and is the base solid.
- "subtract" features cut material (holes, slots, pockets). Order matters: add the body, then subtract.
- Cylinders and cones run along the Y axis by default; rotate 90 on X to make a horizontal hole.
- Prefer the finishing ops where they help: fillet/chamfer to break sharp box edges, shell to hollow an enclosure, thread for tapped holes, and pattern to repeat a feature (e.g. a circular bolt pattern) instead of listing copies.
- Keep it to at most 48 features. Keep the part printable: min wall >= 1.5mm, give it a flat bottom.
- Center the part near the origin.

Request: ${userPrompt}`;
}

// ---- Deterministic FREE preview (no AI, no spend) ----
export function previewSpec(userPrompt: string): ModelSpec {
  const seed = hashStr(userPrompt || "part");
  const w = 40 + (seed % 40);
  const d = 25 + ((seed >> 3) % 30);
  const t = 4 + ((seed >> 6) % 4);
  const holeR = 2 + ((seed >> 9) % 2);
  const nHoles = 2 + ((seed >> 11) % 3);
  const features: Feature[] = [
    { op: "add", shape: "box", size: { x: w, y: t, z: d }, position: [0, 0, 0] },
  ];
  for (let i = 0; i < nHoles; i++) {
    const px = -w / 2 + 8 + (i * (w - 16)) / Math.max(1, nHoles - 1);
    features.push({ op: "subtract", shape: "cylinder", size: { r: holeR, h: t + 4 }, position: [px, 0, d / 2 - 8] });
  }
  return {
    name: "Mounting plate (free preview)",
    notes: `Free preview — a ${w}×${d}×${t}mm mounting plate with ${nHoles} clearance holes, derived from your prompt without AI. Sign in and add tokens to generate the real Claude-designed part. Print flat on the large face.`,
    features,
  };
}

// ---- Server-side render: spec -> binary STL + metadata ----
const MAX_FEATURES = 48;
// Metric tap-drill diameters (mm) — a "thread" on a subtract cylinder sizes the hole for tapping.
const TAP_DRILL_MM: Record<string, number> = { M2: 1.6, "M2.5": 2.05, M3: 2.5, M4: 3.3, M5: 4.2, M6: 5.0, M8: 6.8, M10: 8.5 };

export async function renderSpecToStl(spec: ModelSpec): Promise<{ stl: Uint8Array; metadata: ModelMetadata }> {
  const THREE = await import("three");
  const { Evaluator, Brush, ADDITION, SUBTRACTION } = await import("three-bvh-csg");
  const { STLExporter, RoundedBoxGeometry } = await import("three-stdlib");

  const deg = (d: number) => (d * Math.PI) / 180;

  // A tapped-hole "thread" sizes a subtract cylinder to the tap-drill diameter (we model the
  // correctly-sized hole + record the callout, not an FDM-unfriendly modeled helix).
  function effRadius(f: Feature): number {
    if (f.op === "subtract" && f.shape === "cylinder" && f.thread) {
      const d = TAP_DRILL_MM[f.thread.toUpperCase()];
      if (d) return d / 2;
    }
    return f.size.r ?? 5;
  }

  function primitive(f: Feature): import("three").BufferGeometry {
    const s = f.size;
    switch (f.shape) {
      case "box": {
        const x = s.x ?? 10, y = s.y ?? 10, z = s.z ?? 10;
        const maxR = Math.max(0.1, Math.min(x, y, z) / 2 - 0.01);
        if (f.fillet && f.fillet > 0) return new RoundedBoxGeometry(x, y, z, 6, Math.min(f.fillet, maxR));
        if (f.chamfer && f.chamfer > 0) return new RoundedBoxGeometry(x, y, z, 1, Math.min(f.chamfer, maxR)); // 1 segment ≈ a bevel
        return new THREE.BoxGeometry(x, y, z);
      }
      case "cylinder":
        return new THREE.CylinderGeometry(effRadius(f), effRadius(f), s.h ?? 10, 48);
      case "sphere":
        return new THREE.SphereGeometry(s.r ?? 5, 48, 32);
      case "cone":
        return new THREE.CylinderGeometry(s.r2 ?? 0, s.r1 ?? 5, s.h ?? 10, 48);
    }
  }

  type Placement = { pos: [number, number, number]; rot: [number, number, number] };
  function placements(f: Feature): Placement[] {
    const bp = f.position ?? [0, 0, 0];
    const br = f.rotation ?? [0, 0, 0];
    const pat = f.pattern;
    const base: Placement = { pos: [bp[0], bp[1], bp[2]], rot: [br[0], br[1], br[2]] };
    if (!pat || pat.count <= 1) return [base];
    const out: Placement[] = [];
    if (pat.type === "linear") {
      const dx = pat.dx ?? 0, dy = pat.dy ?? 0, dz = pat.dz ?? 0;
      for (let i = 0; i < pat.count; i++) out.push({ pos: [bp[0] + dx * i, bp[1] + dy * i, bp[2] + dz * i], rot: [br[0], br[1], br[2]] });
    } else {
      const radius = pat.radius ?? 0;
      const axis = pat.axis ?? "z";
      const start = ((pat.startDeg ?? 0) * Math.PI) / 180;
      for (let i = 0; i < pat.count; i++) {
        const a = start + (2 * Math.PI * i) / pat.count;
        const c = radius * Math.cos(a), sMath = radius * Math.sin(a);
        const pos: [number, number, number] = axis === "z" ? [bp[0] + c, bp[1] + sMath, bp[2]] : axis === "y" ? [bp[0] + c, bp[1], bp[2] + sMath] : [bp[0], bp[1] + c, bp[2] + sMath];
        out.push({ pos, rot: [br[0], br[1], br[2]] });
      }
    }
    return out;
  }

  const ev = new Evaluator();
  ev.useGroups = false;
  let acc: InstanceType<typeof Brush> | null = null;

  const place = (geom: import("three").BufferGeometry, p: Placement) => {
    const brush = new Brush(geom);
    brush.position.set(p.pos[0], p.pos[1], p.pos[2]);
    brush.rotation.set(deg(p.rot[0]), deg(p.rot[1]), deg(p.rot[2]));
    brush.updateMatrixWorld();
    return brush;
  };

  for (const f of spec.features.slice(0, MAX_FEATURES)) {
    for (const p of placements(f)) {
      const brush = place(primitive(f), p);
      if (!acc) acc = brush; // first placed feature = base solid
      else acc = ev.evaluate(acc, brush, f.op === "subtract" ? SUBTRACTION : ADDITION);
      // Shell: hollow an add box to a wall thickness by subtracting an inner box.
      if (acc && f.op === "add" && f.shape === "box" && f.shell && f.shell > 0) {
        const ix = (f.size.x ?? 10) - 2 * f.shell, iy = (f.size.y ?? 10) - 2 * f.shell, iz = (f.size.z ?? 10) - 2 * f.shell;
        if (ix > 0 && iy > 0 && iz > 0) acc = ev.evaluate(acc, place(new THREE.BoxGeometry(ix, iy, iz), p), SUBTRACTION);
      }
    }
  }

  const geom = acc ? acc.geometry : new THREE.BoxGeometry(10, 10, 10);
  geom.computeVertexNormals();

  const metadata = geometryMetadata(THREE, geom);
  const mesh = new THREE.Mesh(geom);
  const dv = new STLExporter().parse(mesh, { binary: true }) as unknown as DataView;
  const stl = new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength);
  return { stl, metadata };
}

function geometryMetadata(THREE: typeof import("three"), geom: import("three").BufferGeometry): ModelMetadata {
  geom.computeBoundingBox();
  const bb = geom.boundingBox ?? new THREE.Box3();
  const pos = geom.attributes.position.array as ArrayLike<number>;
  const idx = geom.index?.array as ArrayLike<number> | undefined;
  let vol = 0;
  let tri = 0;
  const tet = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number) =>
    (ax * (by * cz - bz * cy) + bx * (cy * az - cz * ay) + cx * (ay * bz - az * by)) / 6;
  if (idx) {
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
      vol += tet(pos[a], pos[a + 1], pos[a + 2], pos[b], pos[b + 1], pos[b + 2], pos[c], pos[c + 1], pos[c + 2]);
      tri++;
    }
  } else {
    for (let i = 0; i < pos.length; i += 9) {
      vol += tet(pos[i], pos[i + 1], pos[i + 2], pos[i + 3], pos[i + 4], pos[i + 5], pos[i + 6], pos[i + 7], pos[i + 8]);
      tri++;
    }
  }
  const r = (n: number) => Math.round(n * 100) / 100;
  return {
    bboxMm: { x: r(bb.max.x - bb.min.x), y: r(bb.max.y - bb.min.y), z: r(bb.max.z - bb.min.z) },
    volumeCm3: r(Math.abs(vol) / 1000),
    triangleCount: tri,
  };
}

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}
