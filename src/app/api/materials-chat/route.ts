import { NextResponse } from "next/server";
import { z } from "zod";
import { materialsChat } from "@/lib/product-ai";
import { getAuthedUserId, NeedTokensError, tokensUpsellResponse } from "@/lib/ai";
import { guard } from "@/lib/abuse-guard";

const schema = z.object({
  message: z.string().max(2000), // prevent giant prompts
  history: z.array(z.object({ role: z.enum(["user", "model"]), text: z.string().max(4000) })).max(20).optional(),
  preview: z.boolean().optional(),
});

export async function POST(req: Request) {
  const blocked = guard(req, "ai-cheap");
  if (blocked) return blocked;
  try {
    const body = schema.parse(await req.json());
    const userId = await getAuthedUserId();
    const res = await materialsChat(body.message, body.history, { userId, preview: body.preview });
    return NextResponse.json({ ok: true, ...res, preview: res.usingMock });
  } catch (e) {
    if (e instanceof NeedTokensError) return tokensUpsellResponse(e);
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 400 });
  }
}
