import type { Metadata } from "next";
import { Container, Section } from "@/components/Card";
import { AdvancedViewer } from "@/components/AdvancedViewer";

export const metadata: Metadata = {
  title: "3D CAD inspector — STEP render, measure, section, DFM overlay | 3DBuildBot",
  description:
    "Drop an STL, OBJ or STEP file and inspect it in the browser: render it in 3D, click two points to measure, slice it with a section plane, and flag overhangs with a DFM overlay. Nothing uploads.",
  keywords: "STEP viewer, CAD measure, section plane, overhang check, 3D inspector, STL OBJ STEP",
};

export default function ViewerPage() {
  return (
    <Section>
      <Container className="max-w-4xl">
        <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400 mb-2">Tools</div>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">3D CAD inspector</h1>
        <p className="mt-3 text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
          Drop an STL, OBJ or STEP file and inspect it right here — render in 3D, click two points to measure a distance, slice it with a section plane on any axis, and toggle a DFM overhang overlay. Everything runs in your browser; nothing uploads.
        </p>
        <div className="mt-8">
          <AdvancedViewer />
        </div>
      </Container>
    </Section>
  );
}
