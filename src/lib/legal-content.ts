// Shared legal pages for 3DBuildBot, from @crimson-bench/core/legal (BUILD-SPEC §3.6) with the
// app's §6.2 rider (model IP + print liability + weapons policy). The six base pages
// (/terms /privacy /cookies /acceptable-use /refunds /dmca) are generated here; /terms and
// /privacy also exist as their own hand-authored routes, so these back the other four.
//
// This is the product's own operative legal text — final, binding copy, not drafting notes.
import { getLegalPages, type LegalPage } from "@crimson-bench/core/legal";

const RIDER_BODY = `3DBuildBot manufactures physical parts from designs and files you provide. These terms apply to every order and model.

**Your design, your responsibility.** You represent that you own or are licensed to use every design, CAD file, model, and asset you upload, and that manufacturing it does not infringe any third party's intellectual property or other rights. You retain ownership of your designs; you grant us a limited license to process, store, and manufacture them solely to fulfill your order and operate the Service. We do not claim ownership of your parts.

**Fitness and liability.** Parts are manufactured to the geometry and specifications you submit. We are a manufacturer, not a design or engineering consultancy, and we do not certify a part's fitness for any particular purpose, safety-critical use, regulatory compliance, or load rating unless expressly agreed in writing for that order. You are responsible for validating that a part is suitable and safe for its intended use before relying on it. To the maximum extent permitted by law, our liability for any part is limited to its purchase price.

**Weapons and prohibited items policy.** You may not use the Service to design, order, or manufacture firearms or firearm components (including frames, receivers, magazines, suppressors, and conversion devices), other weapons or weapon components, or any item whose manufacture or possession is unlawful in the jurisdiction of manufacture or delivery. We may refuse, cancel, or report any order that violates this policy, and we cooperate with lawful requests from authorities.

**Export control.** Some materials, processes, and technical data are subject to US export controls (ITAR/EAR). You are responsible for the accuracy of export-control representations you make, and you may not submit controlled technical data except through the designated ITAR-aware workflow.`;

export const LEGAL_PAGES: LegalPage[] = getLegalPages({
  appName: "3DBuildBot",
  // Pull in the canonical shared 3db rider (Delaware master Terms framework + per-app rider),
  // then append the app's detailed §6.2 operative rider below.
  appId: "3db",
  // company defaults to the master entity (Crimson Bench LLC) in @crimson-bench/core/legal —
  // left unset so 3DBuildBot's legal entity stays consistent with the rest of the suite.
  domain: "3dbuildbot.com",
  contactEmail: "hello@3dbuildbot.com",
  riders: [{ heading: "Model IP, print liability & weapons policy", body: RIDER_BODY }],
});

export function getLegalPage(slug: string): LegalPage | undefined {
  return LEGAL_PAGES.find((p) => p.slug === slug);
}
