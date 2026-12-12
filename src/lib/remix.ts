// Deterministic model remix — the free-preview / fallback path for AI model remixing. Takes a
// parametric ModelSpec + a plain-English instruction and returns an edited spec: scale the whole
// part by a percentage, add mounting tabs (box + clearance hole), or add clearance holes. The
// metered Claude path does the richer edits; this guarantees a sensible result with no spend.
import type { ModelSpec, Feature } from "@/lib/text-to-3d";

type Size = Feature["size"];
const SIZE_KEYS = ["x", "y", "z", "r", "r1", "r2", "h"] as const;
const WORDS: Record<string, number> = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, eight: 8 };
const M_CLEARANCE: Record<string, number> = { m2: 2.4, m3: 3.4, m4: 4.5, m5: 5.5, m6: 6.6, m8: 9.0 };

function toNum(word: string): number {
  const w = word.toLowerCase();
  if (w in WORDS) return WORDS[w];
  const n = Number(w);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 1;
}

function scaleFeature(f: Feature, k: number): Feature {
  const sz: Size = {};
  for (const key of SIZE_KEYS) {
    const v = f.size[key];
    if (v != null) sz[key] = v * k;
  }
  const position = f.position ? (f.position.map((c) => c * k) as [number, number, number]) : undefined;
  return { ...f, size: sz, position };
}

interface Bbox { x: number; y: number; z: number; cx: number; cy: number; cz: number; minX: number }
function baseBbox(features: Feature[]): Bbox {
  const base = features.find((f) => f.op === "add") ?? features[0];
  const s = base.size;
  const x = s.x ?? (s.r ? s.r * 2 : 20);
  const y = s.y ?? s.h ?? 20;
  const z = s.z ?? (s.r ? s.r * 2 : 20);
  const p = base.position ?? [0, 0, 0];
  return { x, y, z, cx: p[0], cy: p[1], cz: p[2], minX: p[0] - x / 2 };
}

export function applyRemix(spec: ModelSpec, instruction: string): ModelSpec {
  const t = instruction.toLowerCase();
  let features: Feature[] = spec.features.map((f) => ({
    ...f,
    size: { ...f.size },
    position: f.position ? ([...f.position] as [number, number, number]) : undefined,
    rotation: f.rotation ? ([...f.rotation] as [number, number, number]) : undefined,
  }));

  // Scale by percentage, or half/double.
  const pctM = t.match(/(\d+(?:\.\d+)?)\s*%\s*(bigger|larger|smaller|up|down)?/) || t.match(/(?:scale|resize)\s*(?:by\s*)?(\d+(?:\.\d+)?)\s*%/);
  if (pctM) {
    const pct = Number(pctM[1]);
    const down = /smaller|down|shrink|reduce/.test(t);
    const k = down ? Math.max(0.1, 1 - pct / 100) : 1 + pct / 100;
    features = features.map((f) => scaleFeature(f, k));
  } else if (/\b(double|twice|2x)\b/.test(t)) {
    features = features.map((f) => scaleFeature(f, 2));
  } else if (/\bhalf\b/.test(t)) {
    features = features.map((f) => scaleFeature(f, 0.5));
  }

  // Add M-size mounting tabs.
  const tabM = t.match(/add\s+(\w+)\s+(m\d+)\s*(?:mounting\s*)?tabs?/);
  if (tabM) {
    const n = toNum(tabM[1]);
    const dia = M_CLEARANCE[tabM[2]] ?? 4.5;
    const bb = baseBbox(features);
    for (let i = 0; i < Math.min(n, 8); i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const tx = bb.cx + side * (bb.x / 2 + 7);
      features.push({ op: "add", shape: "box", size: { x: 14, y: bb.y, z: 12 }, position: [tx, bb.cy, bb.cz] });
      features.push({ op: "subtract", shape: "cylinder", size: { r: dia / 2, h: bb.y + 4 }, position: [tx, bb.cy, bb.cz] });
    }
  }

  // Add clearance holes (when not already handled as tabs).
  const holeM = t.match(/add\s+(\w+)\s+(?:(\d+(?:\.\d+)?)\s*mm\s*)?(?:clearance\s*)?holes?/);
  if (holeM && !tabM) {
    const n = Math.min(toNum(holeM[1]), 12);
    const r = holeM[2] ? Number(holeM[2]) / 2 : 2.5;
    const bb = baseBbox(features);
    for (let i = 0; i < n; i++) {
      const px = bb.minX + 8 + (i * (bb.x - 16)) / Math.max(1, n - 1);
      features.push({ op: "subtract", shape: "cylinder", size: { r, h: bb.y + 4 }, position: [px, bb.cy, bb.cz] });
    }
  }

  return { name: `${spec.name} (remixed)`.slice(0, 120), notes: `Remixed: ${instruction}`.slice(0, 2000), features: features.slice(0, 48) };
}
