import { SignUp } from "@clerk/nextjs";
import { LegalConsent } from "@crimson-bench/core/legal";
import { Container, Section } from "@/components/Card";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Create your account" };

export default function SignUpPage() {
  return (
    <Section>
      <Container className="max-w-md">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Create your account</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">Free tier. No credit card. .edu email unlocks student pricing.</p>
        </div>
        <div className="flex justify-center">
          <SignUp appearance={{ elements: { rootBox: "w-full", card: "w-full" } }} />
        </div>
        {/* Versioned legal consent (BUILD-SPEC §3.6). Shown at every signup; the acceptance is
            recorded (version + server timestamp) when the account is created. */}
        <div className="mt-6 flex justify-center">
          <LegalConsent appName="3DBuildBot" required={false} className="max-w-sm" />
        </div>
      </Container>
    </Section>
  );
}
