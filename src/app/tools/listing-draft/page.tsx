import type { Metadata } from "next";
import { Container, Section } from "@/components/Card";
import { CreatorListingDraft } from "@/components/CreatorListingDraft";

export const metadata: Metadata = {
  title: "AI listing drafter — seed your store listing in seconds | 3DBuildBot",
  description:
    "Describe a 3D-printable design and get a complete, ready-to-edit store listing — tagline, who-it's-for, what's-inside, outcomes, FAQ, keywords and suggested prices — so creators can seed the marketplace fast.",
  keywords: "creator listing, 3D design store, AI product description, marketplace seeding",
};

export default function ListingDraftPage() {
  return (
    <Section>
      <Container className="max-w-5xl">
        <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400 mb-2">Creators</div>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">Draft a store listing in seconds</h1>
        <p className="mt-3 text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
          Describe your design and get a complete, honest listing — tagline, who-it's-for, what's-inside, outcomes, FAQ, keywords and suggested personal/commercial prices. Review, tweak, and publish. The fastest way to seed the marketplace.
        </p>
        <div className="mt-8">
          <CreatorListingDraft />
        </div>
      </Container>
    </Section>
  );
}
