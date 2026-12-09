import type { Metadata } from "next";
import { Container, Section } from "@/components/Card";
import { LegalArticle } from "@/components/LegalArticle";
import { getLegalPage } from "@/lib/legal-content";

const page = getLegalPage("acceptable-use")!;
export const metadata: Metadata = { title: page.title, description: `${page.title} for 3DBuildBot.` };

export default function AcceptableUsePage() {
  return (
    <Section>
      <Container className="max-w-3xl">
        <LegalArticle markdown={page.markdown} />
      </Container>
    </Section>
  );
}
