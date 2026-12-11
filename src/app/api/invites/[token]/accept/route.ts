import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

// Clerk-only: the invitee must be signed in (Clerk) with the invited email, then we add
// them to the team. There is no password branch — accounts are created via Clerk sign-up.
export async function POST(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params;
    const inv = await db.invites.findByToken(token);
    if (!inv || inv.acceptedAt || inv.expiresAt < Date.now()) {
      return NextResponse.json({ ok: false, error: "invalid_or_expired" }, { status: 400 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "sign_in_required", signInUrl: `/sign-in?redirect_url=${encodeURIComponent(`/invite/${token}`)}` },
        { status: 401 },
      );
    }
    if (user.email.toLowerCase() !== inv.email.toLowerCase()) {
      return NextResponse.json({ ok: false, error: "email_mismatch" }, { status: 400 });
    }

    // Move user to the invited team + set role.
    await db.users.update(user.id, { teamId: inv.teamId, role: inv.role });
    const team = await db.teams.findById(inv.teamId);
    if (team && !team.memberIds.includes(user.id)) {
      await db.teams.update(team.id, { memberIds: [...team.memberIds, user.id] });
    }
    await db.invites.accept(token);
    await db.audit.log({ teamId: inv.teamId, actorId: user.id, action: "invite.accept", entity: "invite", entityId: inv.id });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 400 });
  }
}
