import type { Metadata } from "next";
import { Container, Section } from "@/components/Card";
import { RemixTool } from "@/components/RemixTool";

export const metadata: Metadata = {
  title: "AI model remixing — edit a part in plain English | 3DBuildBot",
  description:
    "Generate a parametric part, then remix it with plain-English edits — “make it 15% bigger, add two M4 tabs, give it 4 mounting holes”. Each edit re-renders a real, printable STL you can download or order.",
  keywords: "AI model remix, parametric edit, resize STL, add mounting tabs, 3D model editor",
};

export default function RemixPage() {
  return (
    <Section>
      <Container className="max-w-5xl">
        <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400 mb-2">Tools</div>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">AI model remixing</h1>
        <p className="mt-3 text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
          Generate a base part, then change it the way you'd ask a CAD engineer — “make it 15% bigger, add two M4 tabs, give it four mounting holes”. Every edit re-renders a real printable STL; chain as many as you like, then download or order.
        </p>
        <div className="mt-8">
          <RemixTool />
        </div>
      </Container>
    </Section>
  );
}
