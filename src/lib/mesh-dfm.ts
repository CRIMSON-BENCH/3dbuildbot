// Real client-side mesh DFM for UPLOADED CAD (runs in-browser — the file never leaves the
// client, matching the quote widget's privacy promise). Operates on a triangle-soup positions
// array (9 floats per triangle) and flags, per face:
//   • overhang      — downward faces shallower than the support angle (normal-based, exact)
//   • open edge     — an edge used by one triangle (a hole in the surface; exact edge-map)
//   • non-manifold  — an edge shared by >2 triangles (exact edge-map)
//   • degenerate    — zero-area triangle (exact)
//   • thin wall     — local thickness below the process minimum, by sampled inward raycast
//                     against a three-mesh-bvh acceleration structure (real, sampled for perf)
// Plus a mesh-level "possible trapped volume" heuristic (watertight + more than one closed shell)
// and an honest auto-repair (weld coincident vertices, drop degenerate faces, recompute normals)
// exported back to a binary STL. Repair fixes mesh integrity (manifold/degenerate/normals); it does
// NOT thicken thin walls or reorient overhangs — those need a design/orientation change, which the
// AI narration explains.

import type * as THREE from "three";

export interface MeshDfmOptions {
  /** Process/printer minimum printable wall (mm). */
  minWallMm: number;
  /** Faces angled shallower than this from horizontal, facing down, need support. Default 45°. */
  overhangLimitDeg?: number;
  /** Cap on thin-wall raycast samples (perf). Default 4000. */
  maxThinSamples?: number;
}

export type FaceFlag = "ok" | "overhang" | "edge" | "degenerate" | "thin";

export interface MeshDfmResult {
  triangleCount: number;
  overhangCount: number;
  openEdges: number;
  nonManifoldEdges: number;
  degenerateCount: number;
  thinCount: number;
  thinSampled: number;
  watertight: boolean;
  shells: number;
  possibleTrappedVolume: boolean;
  flaggedFaces: number;
  minWallMm: number;
  overhangLimitDeg: number;
  /** Per-vertex RGB (0–1), length === positions.length, for a vertex-colored heatmap. */
  colors: Float32Array;
}

const OK_COLOR: [number, number, number] = [0.28, 0.5, 0.9];
const FLAG_COLOR: Record<Exclude<FaceFlag, "ok">, [number, number, number]> = {
  edge: [0.9, 0.15, 0.2], // red — holes / non-manifold
  degenerate: [0.9, 0.15, 0.2], // red
  overhang: [0.96, 0.62, 0.1], // amber
  thin: [0.86, 0.2, 0.76], // magenta
};

function quant(n: number): number { return Math.round(n * 100); } // 10µm weld tolerance

/** Analyze a triangle-soup positions array. Pure geometry; no network, no spend. */
export async function analyzeUploadedMesh(positions: Float32Array, opts: MeshDfmOptions): Promise<MeshDfmResult> {
  const overhangLimitDeg = opts.overhangLimitDeg ?? 45;
  const triCount = Math.floor(positions.length / 9);
  const colors = new Float32Array(positions.length);
  const faceFlag: FaceFlag[] = new Array(triCount).fill("ok");

  // --- edge map (open / non-manifold) + degenerate + union-find shells ---
  const edgeCount = new Map<string, number>();
  const edgeTris = new Map<string, number[]>();
  const vkey = (x: number, y: number, z: number) => `${quant(x)},${quant(y)},${quant(z)}`;
  const parent = new Map<string, string>();
  const find = (k: string): string => { let r = k; while (parent.get(r) && parent.get(r) !== r) r = parent.get(r)!; parent.set(k, r); return r; };
  const union = (a: string, b: string) => { parent.set(a, parent.get(a) ?? a); parent.set(b, parent.get(b) ?? b); const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };

  const normals = new Float32Array(triCount * 3);
  let degenerateCount = 0;

  for (let t = 0; t < triCount; t++) {
    const i = t * 9;
    const ax = positions[i], ay = positions[i + 1], az = positions[i + 2];
    const bx = positions[i + 3], by = positions[i + 4], bz = positions[i + 5];
    const cx = positions[i + 6], cy = positions[i + 7], cz = positions[i + 8];
    // normal
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    const area = 0.5 * len;
    if (area < 1e-9) { faceFlag[t] = "degenerate"; degenerateCount++; }
    if (len > 0) { nx /= len; ny /= len; nz /= len; }
    normals[t * 3] = nx; normals[t * 3 + 1] = ny; normals[t * 3 + 2] = nz;

    const ka = vkey(ax, ay, az), kb = vkey(bx, by, bz), kc = vkey(cx, cy, cz);
    union(ka, kb); union(kb, kc);
    for (const [p, q] of [[ka, kb], [kb, kc], [kc, ka]] as const) {
      const ek = p < q ? `${p}|${q}` : `${q}|${p}`;
      edgeCount.set(ek, (edgeCount.get(ek) ?? 0) + 1);
      const arr = edgeTris.get(ek); if (arr) arr.push(t); else edgeTris.set(ek, [t]);
    }

    // overhang: downward face (nz < 0) shallower than the limit from horizontal
    if (faceFlag[t] === "ok" && nz < 0) {
      const angleFromHorizontal = Math.acos(Math.min(1, Math.abs(nz))) * 180 / Math.PI;
      if (angleFromHorizontal < overhangLimitDeg) faceFlag[t] = "overhang";
    }
  }

  let openEdges = 0, nonManifoldEdges = 0;
  for (const [ek, c] of edgeCount) {
    if (c === 1 || c > 2) {
      if (c === 1) openEdges++; else nonManifoldEdges++;
      for (const t of edgeTris.get(ek) ?? []) if (faceFlag[t] === "ok" || faceFlag[t] === "overhang") faceFlag[t] = "edge";
    }
  }

  // shells = connected components over welded vertices
  const roots = new Set<string>();
  for (const k of parent.keys()) roots.add(find(k));
  const shells = roots.size || 1;

  // --- thin-wall via sampled inward raycast against a BVH (best-effort) ---
  let thinCount = 0, thinSampled = 0;
  try {
    const THREEmod = (await import("three")) as typeof THREE;
    const bvh = await import("three-mesh-bvh");
    const geom = new THREEmod.BufferGeometry();
    geom.setAttribute("position", new THREEmod.BufferAttribute(positions.slice(), 3));
    geom.computeBoundsTree = bvh.computeBoundsTree;
    geom.computeBoundsTree();
    const mesh = new THREEmod.Mesh(geom);
    const ray = new THREEmod.Raycaster();
    ray.firstHitOnly = true;
    mesh.raycast = bvh.acceleratedRaycast;
    const step = Math.max(1, Math.ceil(triCount / (opts.maxThinSamples ?? 4000)));
    const origin = new THREEmod.Vector3();
    const dir = new THREEmod.Vector3();
    for (let t = 0; t < triCount; t += step) {
      if (faceFlag[t] === "degenerate") continue;
      const i = t * 9;
      const cx = (positions[i] + positions[i + 3] + positions[i + 6]) / 3;
      const cy = (positions[i + 1] + positions[i + 4] + positions[i + 7]) / 3;
      const cz = (positions[i + 2] + positions[i + 5] + positions[i + 8]) / 3;
      const nx = normals[t * 3], ny = normals[t * 3 + 1], nz = normals[t * 3 + 2];
      dir.set(-nx, -ny, -nz);
      origin.set(cx - nx * 1e-3, cy - ny * 1e-3, cz - nz * 1e-3); // start just inside, aim inward
      ray.set(origin, dir);
      thinSampled++;
      const hits = ray.intersectObject(mesh);
      if (hits.length) {
        const thickness = hits[0].distance + 1e-3;
        if (thickness > 1e-3 && thickness < opts.minWallMm) {
          thinCount++;
          if (faceFlag[t] === "ok" || faceFlag[t] === "overhang") faceFlag[t] = "thin";
        }
      }
    }
    if (geom.disposeBoundsTree) geom.disposeBoundsTree();
    geom.dispose();
  } catch {
    thinSampled = 0; thinCount = 0; // BVH unavailable — thin-wall skipped this run
  }

  // --- paint colors ---
  let flaggedFaces = 0, overhangCount = 0;
  for (let t = 0; t < triCount; t++) {
    const f = faceFlag[t];
    if (f === "overhang") overhangCount++;
    const col = f === "ok" ? OK_COLOR : FLAG_COLOR[f];
    if (f !== "ok") flaggedFaces++;
    const i = t * 9;
    for (let v = 0; v < 3; v++) { colors[i + v * 3] = col[0]; colors[i + v * 3 + 1] = col[1]; colors[i + v * 3 + 2] = col[2]; }
  }

  return {
    triangleCount: triCount,
    overhangCount,
    openEdges,
    nonManifoldEdges,
    degenerateCount,
    thinCount,
    thinSampled,
    watertight: openEdges === 0,
    shells,
    possibleTrappedVolume: openEdges === 0 && shells > 1,
    flaggedFaces,
    minWallMm: opts.minWallMm,
    overhangLimitDeg,
    colors,
  };
}

export interface RepairResult {
  stl: Uint8Array;
  removedDegenerate: number;
  trianglesBefore: number;
  trianglesAfter: number;
}

/** Weld coincident vertices, drop degenerate faces, recompute normals, export binary STL. */
export async function repairMeshToStl(positions: Float32Array): Promise<RepairResult> {
  const THREEmod = (await import("three")) as typeof THREE;
  const { mergeVertices, STLExporter } = await import("three-stdlib");

  // drop degenerate triangles first
  const kept: number[] = [];
  let removedDegenerate = 0;
  const triCount = Math.floor(positions.length / 9);
  for (let t = 0; t < triCount; t++) {
    const i = t * 9;
    const ux = positions[i + 3] - positions[i], uy = positions[i + 4] - positions[i + 1], uz = positions[i + 5] - positions[i + 2];
    const vx = positions[i + 6] - positions[i], vy = positions[i + 7] - positions[i + 1], vz = positions[i + 8] - positions[i + 2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (0.5 * Math.hypot(cx, cy, cz) < 1e-9) { removedDegenerate++; continue; }
    for (let k = 0; k < 9; k++) kept.push(positions[i + k]);
  }

  const geom = new THREEmod.BufferGeometry();
  geom.setAttribute("position", new THREEmod.BufferAttribute(new Float32Array(kept), 3));
  const welded = mergeVertices(geom); // index + dedupe coincident verts
  welded.computeVertexNormals();
  const mesh = new THREEmod.Mesh(welded, new THREEmod.MeshStandardMaterial());
  const out = new STLExporter().parse(mesh, { binary: true }) as unknown as DataView;
  const bytes = new Uint8Array(out.buffer, out.byteOffset, out.byteLength).slice();

  return { stl: bytes, removedDegenerate, trianglesBefore: triCount, trianglesAfter: kept.length / 9 };
}
