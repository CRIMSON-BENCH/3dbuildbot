// Creator listing intake. An authed creator submits a design to list; we review it,
// publish it to the store, and route payouts to their connected Stripe account.
import { NextResponse } from "next/server";
import { z } from "zod";
import { guard } from "@/lib/abuse-guard";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { getAuthedUserId } from "@/lib/ai";

const schema = z.object({
  title: z.string().min(2).max(120),
  priceUsd: z.number().min(0).max(100000),
  license: z.enum(["personal", "commercial", "editorial"]),
  fileUrl: z.string().url().max(500).optional(),
  notes: z.string().max(1000).optional(),
});

export async function POST(req: Request) {
  const blocked = guard(req, "spam");
  if (blocked) return blocked;

  const userId = await getAuthedUserId();
  if (!userId) return NextResponse.json({ ok: false, error: "sign_in_required" }, { status: 401 });

  try {
    const b = schema.parse(await req.json());
    await db.audit.log({ teamId: "public", actorId: userId, action: "creator.listing.submit", entity: b.title, detail: `$${b.priceUsd} ${b.license}` });
    await sendEmail({
      to: "hello@3dbuildbot.com",
      subject: `New design listing: ${b.title.slice(0, 80)}`,
      html: `<div style="font-family:sans-serif;max-width:560px;"><h3>Creator listing submission</h3><ul><li><strong>Creator:</strong> ${userId}</li><li><strong>Title:</strong> ${b.title}</li><li><strong>Price:</strong> $${b.priceUsd}</li><li><strong>License:</strong> ${b.license}</li>${b.fileUrl ? `<li><strong>File:</strong> ${b.fileUrl}</li>` : ""}</ul>${b.notes ? `<p><strong>Notes:</strong> ${b.notes}</p>` : ""}</div>`,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 400 });
  }
}
