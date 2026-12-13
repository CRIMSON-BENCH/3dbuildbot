// Print-Guaranteed — the warranty as a product. A part that passes the DFM gate and ships with a
// high print-success score is covered: it prints to the quoted spec or we reprint it free. This
// module is the single source of truth for the eligibility threshold and the operative terms.

/** A quote at or above this Print-Success score is Print-Guaranteed. */
export const GUARANTEE_MIN_SCORE = 85;

export function isGuaranteed(successScore: number | null | undefined): boolean {
  return typeof successScore === "number" && successScore >= GUARANTEE_MIN_SCORE;
}

export const GUARANTEE_HEADLINE = "It prints to spec, or we reprint it free.";

/** Operative, customer-facing guarantee terms (product policy, not a hedge). */
export const GUARANTEE_TERMS: { heading: string; body: string }[] = [
  {
    heading: "What's covered",
    body: "Any order placed at a Print-Success score of 85% or higher is Print-Guaranteed. If the delivered part does not match the quoted geometry, material, and tolerance, we reprint it free or refund the print — your choice.",
  },
  {
    heading: "Why we can promise it",
    body: "Every upload runs through the real mesh DFM analyzer — thin walls, overhangs, non-manifold geometry, trapped volume — and we auto-repair what's repairable before the part is made. The Print-Success score you see at checkout is computed from those findings and the part's geometry against your chosen process and material. We only guarantee parts the analysis says will print.",
  },
  {
    heading: "What's not covered",
    body: "Design intent we can't see from the geometry (fit against a mating part we don't have, cosmetic preference, a dimension you under-specified), orders below the 85% score, and changes you approve after the DFM warning. Those still ship — the guarantee just doesn't apply.",
  },
  {
    heading: "How to claim",
    body: "Reply to your order confirmation within 30 days of delivery with a photo of the issue. Approved reprints go to the front of the queue at no charge.",
  },
];
