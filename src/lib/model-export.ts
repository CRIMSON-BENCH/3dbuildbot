// Client-side model export for AR + interchange (BUILD-SPEC §6.2 "viewer/AR polished").
// Turns an STL/OBJ File into GLB (glTF binary — Android Scene Viewer, Blender, most viewers) and
// USDZ (Apple AR Quick Look). No external vendor: three-stdlib ships the exporters.

async function fileToObject(file: File): Promise<import("three").Object3D> {
  const THREE = await import("three");
  const { STLLoader, OBJLoader } = await import("three-stdlib");
  const ext = file.name.split(".").pop()?.toLowerCase();
  const material = new THREE.MeshStandardMaterial({ color: 0x3b82f6, metalness: 0.2, roughness: 0.5 });
  if (ext === "obj") {
    const grp = new OBJLoader().parse(await file.text());
    grp.traverse((n) => { const m = n as import("three").Mesh; if (m.isMesh) m.material = material; });
    return grp;
  }
  const geom = new STLLoader().parse(await file.arrayBuffer());
  geom.computeVertexNormals();
  return new THREE.Mesh(geom, material);
}

/** GLB (glTF binary) — for Android Scene Viewer and general-purpose 3D viewers. */
export async function exportGlb(file: File): Promise<Blob> {
  const obj = await fileToObject(file);
  const { GLTFExporter } = await import("three-stdlib");
  const out = (await new GLTFExporter().parseAsync(obj, { binary: true })) as ArrayBuffer;
  return new Blob([out], { type: "model/gltf-binary" });
}

/** USDZ — for Apple AR Quick Look (iOS/iPadOS Safari). */
export async function exportUsdz(file: File): Promise<Blob> {
  const obj = await fileToObject(file);
  const { USDZExporter } = await import("three-stdlib");
  const out = (await new USDZExporter().parse(obj)) as Uint8Array;
  return new Blob([out as BlobPart], { type: "model/vnd.usdz+zip" });
}

/** True on iOS/iPadOS, where AR Quick Look (rel="ar" + .usdz) is supported in Safari. */
export function supportsQuickLook(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const iOS = /iPad|iPhone|iPod/.test(ua) || (ua.includes("Macintosh") && "ontouchend" in document);
  const a = document.createElement("a");
  return iOS && a.relList && a.relList.supports && a.relList.supports("ar");
}
