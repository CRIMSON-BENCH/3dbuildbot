import type { Metadata } from "next";
import { Container, Section } from "@/components/Card";
import { UploadDfm } from "@/components/UploadDfm";

export const metadata: Metadata = {
  title: "Deep DFM + Auto-Repair — Upload a Part | 3DBuildBot",
  description:
    "Upload an STL or OBJ and get a real mesh DFM analysis: overhangs, holes, non-manifold geometry, thin walls, and trapped volume flagged on a 3D heatmap, with an AI verdict and a repaired STL. Runs in your browser — nothing uploads.",
  keywords: "DFM analysis, mesh repair, STL repair, overhang detection, non-manifold, thin wall check, 3D print check",
};

export default function DfmPage() {
  return (
    <Section>
      <Container className="max-w-5xl">
        <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400 mb-2">Tools</div>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">Deep DFM + auto-repair</h1>
        <p className="mt-3 text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
          Most quoting tools hash your upload into a guess. This runs the real mesh analyzer on your actual geometry — overhangs, holes, non-manifold edges, degenerate faces, thin walls, and trapped volume — paints the failing faces on the model, has Claude explain the fixes, and hands back a repaired STL. All in your browser; the file never uploads.
        </p>
        <div className="mt-8">
          <UploadDfm />
        </div>
      </Container>
    </Section>
  );
}
