// Early-access capture for free-STL models whose file isn't posted yet. Emails the
// request to hello@ (Resend) and logs it, so the STL is sent the moment it's released.
import { NextResponse } from "next/server";
import { z } from "zod";
import { guard } from "@/lib/abuse-guard";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";

const schema = z.object({
  email: z.string().email(),
  slug: z.string().min(1).max(120),
  name: z.string().min(1).max(160),
});

export async function POST(req: Request) {
  const blocked = guard(req, "spam");
  if (blocked) return blocked;
  try {
    const body = schema.parse(await req.json());
    await db.audit.log({ teamId: "public", actorId: "anon", action: "stl.request", entity: body.slug, detail: body.email });
    await sendEmail({
      to: "hello@3dbuildbot.com",
      subject: `STL early-access: ${body.name.slice(0, 80)}`,
      html: `<div style="font-family:sans-serif;max-width:560px;"><h3>STL early-access request</h3><ul><li><strong>Email:</strong> ${body.email}</li><li><strong>Model:</strong> ${body.name} (${body.slug})</li></ul><p>Send the STL file when it's published.</p></div>`,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 400 });
  }
}
