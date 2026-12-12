"use client";
// Advanced CAD inspector: renders STL / OBJ / STEP, with click-to-measure (distance between two
// picked points), a section (clipping) plane with an axis + position slider, and a DFM overhang
// overlay (downward faces past the 45° support angle shown in amber). Imperative three.js, React 19.
import { useEffect, useRef, useState } from "react";

type Mode = "orbit" | "measure";

export function AdvancedViewer() {
  const container = useRef<HTMLDivElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<Mode>("orbit");
  const [section, setSection] = useState(false);
  const [axis, setAxis] = useState<"x" | "y" | "z">("y");
  const [sliderPct, setSliderPct] = useState(50);
  const [overlay, setOverlay] = useState(false);
  const [measureText, setMeasureText] = useState<string | null>(null);
  const [note, setNote] = useState<string>("Upload an STL, OBJ or STEP file.");

  // Refs shared with the render loop / handlers.
  const api = useRef<{
    THREE: typeof import("three"); mesh: import("three").Mesh | null; plane: import("three").Plane | null;
    renderer: import("three").WebGLRenderer | null; camera: import("three").PerspectiveCamera | null;
    raycaster: import("three").Raycaster | null; markers: import("three").Object3D | null;
    baseColors: Float32Array | null; overlayColors: Float32Array | null; bbox: import("three").Box3 | null;
  }>({ THREE: null as never, mesh: null, plane: null, renderer: null, camera: null, raycaster: null, markers: null, baseColors: null, overlayColors: null, bbox: null });
  const modeRef = useRef<Mode>("orbit");
  const picks = useRef<import("three").Vector3[]>([]);
  modeRef.current = mode;

  useEffect(() => {
    if (!container.current) return;
    let disposed = false;
    let cleanup: (() => void) | null = null;

    (async () => {
      const THREE = await import("three");
      const { OrbitControls } = await import("three-stdlib");
      api.current.THREE = THREE;

      const el = container.current!;
      const w = el.clientWidth, h = 420;
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 10000);
      camera.position.set(80, 60, 100);
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(w, h);
      renderer.localClippingEnabled = true;
      el.appendChild(renderer.domElement);
      api.current.renderer = renderer; api.current.camera = camera;

      scene.add(new THREE.AmbientLight(0xffffff, 0.6));
      scene.add(new THREE.HemisphereLight(0xffffff, 0x334155, 0.5));
      const dl = new THREE.DirectionalLight(0xffffff, 1.1); dl.position.set(50, 80, 30); scene.add(dl);
      const grid = new THREE.GridHelper(300, 30, 0x475569, 0x1e293b); grid.position.y = -40; scene.add(grid);

      const raycaster = new THREE.Raycaster(); api.current.raycaster = raycaster;
      const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0); api.current.plane = plane;
      const markers = new THREE.Group(); scene.add(markers); api.current.markers = markers;

      let mesh: import("three").Mesh | null = null;
      try {
        const geom = file ? await loadGeometry(THREE, file) : null;
        if (geom) {
          geom.computeVertexNormals();
          geom.computeBoundingBox();
          api.current.bbox = geom.boundingBox;
          // base + overlay colors
          const posCount = (geom.attributes.position.array as ArrayLike<number>).length;
          const base = new Float32Array(posCount);
          for (let i = 0; i < posCount; i += 3) { base[i] = 0.3; base[i + 1] = 0.55; base[i + 2] = 0.95; }
          api.current.baseColors = base;
          api.current.overlayColors = overhangColors(geom, base);
          geom.setAttribute("color", new THREE.BufferAttribute(base.slice(), 3));
          const mat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.1, roughness: 0.6, side: THREE.DoubleSide });
          mesh = new THREE.Mesh(geom, mat);
          scene.add(mesh);
          api.current.mesh = mesh;
          const box = new THREE.Box3().setFromObject(mesh);
          const size = box.getSize(new THREE.Vector3()); const center = box.getCenter(new THREE.Vector3());
          const maxDim = Math.max(size.x, size.y, size.z) || 50;
          const fit = maxDim / (2 * Math.tan((camera.fov * Math.PI) / 360));
          camera.position.copy(center.clone().add(new THREE.Vector3(fit, fit * 0.7, fit)));
          camera.lookAt(center);
          grid.position.y = box.min.y - 2;
          setNote(`${file!.name} · ${size.x.toFixed(1)}×${size.y.toFixed(1)}×${size.z.toFixed(1)} mm`);
        } else if (file) {
          setNote(`Couldn't parse ${file.name}. STL, OBJ and STEP are supported.`);
        }
      } catch { setNote(`Couldn't parse ${file?.name ?? "file"}.`); }

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;

      function onClick(ev: MouseEvent) {
        if (modeRef.current !== "measure" || !api.current.mesh) return;
        const rect = renderer.domElement.getBoundingClientRect();
        const ndc = new THREE.Vector2(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1);
        raycaster.setFromCamera(ndc, camera);
        const hit = raycaster.intersectObject(api.current.mesh)[0];
        if (!hit) return;
        if (picks.current.length >= 2) { picks.current = []; markers.clear(); setMeasureText(null); }
        picks.current.push(hit.point.clone());
        const dot = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.5, ((api.current.bbox?.getSize(new THREE.Vector3()).length() ?? 100) / 120))), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
        dot.position.copy(hit.point); markers.add(dot);
        if (picks.current.length === 2) {
          const [a, b] = picks.current;
          const g = new THREE.BufferGeometry().setFromPoints([a, b]);
          markers.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xef4444 })));
          setMeasureText(`${a.distanceTo(b).toFixed(2)} mm`);
        }
      }
      renderer.domElement.addEventListener("click", onClick);

      let raf = 0;
      const loop = () => { if (disposed) return; controls.update(); renderer.render(scene, camera); raf = requestAnimationFrame(loop); };
      loop();
      const onResize = () => { camera.aspect = el.clientWidth / h; camera.updateProjectionMatrix(); renderer.setSize(el.clientWidth, h); };
      window.addEventListener("resize", onResize);

      cleanup = () => {
        cancelAnimationFrame(raf); window.removeEventListener("resize", onResize);
        renderer.domElement.removeEventListener("click", onClick);
        controls.dispose(); renderer.dispose();
        if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
      };
    })();

    return () => { disposed = true; cleanup?.(); picks.current = []; };
  }, [file]);

  // Section clipping.
  useEffect(() => {
    const { THREE, mesh, plane, bbox } = api.current;
    if (!THREE || !mesh || !plane || !bbox) return;
    const mat = mesh.material as import("three").MeshStandardMaterial;
    if (!section) { mat.clippingPlanes = []; mat.needsUpdate = true; return; }
    const n = axis === "x" ? new THREE.Vector3(-1, 0, 0) : axis === "y" ? new THREE.Vector3(0, -1, 0) : new THREE.Vector3(0, 0, -1);
    const min = axis === "x" ? bbox.min.x : axis === "y" ? bbox.min.y : bbox.min.z;
    const max = axis === "x" ? bbox.max.x : axis === "y" ? bbox.max.y : bbox.max.z;
    const at = min + ((max - min) * sliderPct) / 100;
    plane.normal.copy(n); plane.constant = at; // n·p + constant = 0, with n negative => clip above `at`
    mat.clippingPlanes = [plane]; mat.needsUpdate = true;
  }, [section, axis, sliderPct]);

  // DFM overhang overlay.
  useEffect(() => {
    const { THREE, mesh, baseColors, overlayColors } = api.current;
    if (!THREE || !mesh || !baseColors || !overlayColors) return;
    const colAttr = mesh.geometry.getAttribute("color") as import("three").BufferAttribute;
    (colAttr.array as Float32Array).set(overlay ? overlayColors : baseColors);
    colAttr.needsUpdate = true;
  }, [overlay]);

  const btn = (on: boolean) => `px-3 py-1.5 rounded-lg text-xs font-medium ${on ? "bg-brand-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"}`;

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-lg">
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <label className={btn(false) + " cursor-pointer"}>
          Upload CAD
          <input type="file" accept=".stl,.obj,.step,.stp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setFile(f); setMeasureText(null); } }} />
        </label>
        <button className={btn(mode === "measure")} onClick={() => setMode(mode === "measure" ? "orbit" : "measure")}>📏 Measure</button>
        <button className={btn(section)} onClick={() => setSection(!section)}>✂ Section</button>
        {section && (
          <>
            <select value={axis} onChange={(e) => setAxis(e.target.value as "x" | "y" | "z")} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs">
              <option value="x">X</option><option value="y">Y</option><option value="z">Z</option>
            </select>
            <input type="range" min={0} max={100} value={sliderPct} onChange={(e) => setSliderPct(Number(e.target.value))} className="w-28" />
          </>
        )}
        <button className={btn(overlay)} onClick={() => setOverlay(!overlay)}>🔥 DFM overhangs</button>
      </div>
      <div ref={container} style={{ height: 420 }} className="relative w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-900 dark:to-slate-950">
        {mode === "measure" && <div className="absolute top-2 left-2 text-[10px] font-mono bg-black/50 text-white px-2 py-1 rounded pointer-events-none">Click two points to measure</div>}
        {measureText && <div className="absolute top-2 right-2 text-xs font-mono bg-red-500 text-white px-2 py-1 rounded pointer-events-none">{measureText}</div>}
      </div>
      <div className="mt-2 text-xs text-slate-500 font-mono">{note}</div>
    </div>
  );
}

// ---- geometry loading ----
async function loadGeometry(THREE: typeof import("three"), file: File): Promise<import("three").BufferGeometry | null> {
  const ext = file.name.split(".").pop()?.toLowerCase();
  const buf = await file.arrayBuffer();
  if (ext === "stl") {
    const { STLLoader } = await import("three-stdlib");
    return new STLLoader().parse(buf);
  }
  if (ext === "obj") {
    const { OBJLoader } = await import("three-stdlib");
    const grp = new OBJLoader().parse(await file.text());
    let geom: import("three").BufferGeometry | null = null;
    grp.traverse((n) => { const m = n as import("three").Mesh; if (!geom && m.isMesh && m.geometry) geom = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry; });
    return geom;
  }
  if (ext === "step" || ext === "stp") {
    try {
      const mod = await import("occt-import-js");
      const init = mod.default as (opts?: unknown) => Promise<{ ReadStepFile: (d: Uint8Array, o?: unknown) => { success: boolean; meshes: { attributes: { position: { array: number[] } }; index?: { array: number[] } }[] } }>;
      const occt = await init();
      const res = occt.ReadStepFile(new Uint8Array(buf), null);
      if (!res?.success || !res.meshes.length) return null;
      const positions: number[] = [];
      for (const m of res.meshes) {
        const pos = m.attributes.position.array; const idx = m.index?.array;
        if (idx) for (const i of idx) { positions.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); }
        else for (let i = 0; i < pos.length; i++) positions.push(pos[i]);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      return g;
    } catch { return null; }
  }
  return null;
}

// Amber on downward faces past the 45° support angle; base blue elsewhere. Non-indexed-safe.
function overhangColors(geom: import("three").BufferGeometry, base: Float32Array): Float32Array {
  const g = geom.index ? geom.toNonIndexed() : geom;
  const pos = g.attributes.position.array as ArrayLike<number>;
  const out = base.slice();
  // Map back only works cleanly for non-indexed; if indexed, approximate on the non-indexed copy length.
  const n = Math.min(out.length, pos.length);
  for (let i = 0; i < n; i += 9) {
    const ux = pos[i + 3] - pos[i], uy = pos[i + 4] - pos[i + 1], uz = pos[i + 5] - pos[i + 2];
    const vx = pos[i + 6] - pos[i], vy = pos[i + 7] - pos[i + 1], vz = pos[i + 8] - pos[i + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1; nx /= len; ny /= len; nz /= len;
    if (nz < -0.707) { // downward, shallower than 45° from horizontal
      for (let v = 0; v < 3; v++) { out[i + v * 3] = 0.96; out[i + v * 3 + 1] = 0.62; out[i + v * 3 + 2] = 0.1; }
    }
  }
  return out;
}
