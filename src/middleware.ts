// Clerk middleware — protects gated routes and provides auth() to server code.
// When CLERK_SECRET_KEY is missing (e.g. local dev pre-setup), this is a no-op
// and the app falls back to the legacy bcrypt/JWT flow at /login and /signup.
//
// It also enforces the iOS free-companion gate: when the request carries the
// Capacitor iOS WebView UA marker, commerce routes are blocked (pages redirect
// to /companion, APIs return 403) so no pricing / quote-pay / purchase surface
// is reachable, per App Store Review Guideline 3.1.1. Android and the normal
// web are never gated.
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextRequest } from "next/server";
import { isIOSCompanionUA, matchesCommercePage, matchesCommerceApi } from "@/lib/companion";

const isProtectedRoute = createRouteMatcher([
  "/dashboard(.*)",
  "/admin(.*)",
  "/partner/jobs(.*)",
  "/itar-workspace(.*)",
]);

const clerkConfigured = !!process.env.CLERK_SECRET_KEY;

// Returns a response when the iOS companion must be blocked from a commerce
// route, otherwise null so the request proceeds.
function iosCompanionGate(req: NextRequest): NextResponse | null {
  if (!isIOSCompanionUA(req.headers.get("user-agent"))) return null;
  const path = req.nextUrl.pathname;
  if (matchesCommerceApi(path)) {
    return NextResponse.json(
      { error: "not_available_in_app", message: "Pricing and ordering are available on 3dbuildbot.com." },
      { status: 403 },
    );
  }
  if (matchesCommercePage(path)) {
    const url = req.nextUrl.clone();
    url.pathname = "/companion";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return null;
}

export default clerkConfigured
  ? clerkMiddleware(async (auth, req) => {
      const blocked = iosCompanionGate(req);
      if (blocked) return blocked;
      if (isProtectedRoute(req)) {
        await auth.protect();
      }
    })
  : function noopMiddleware(req: NextRequest) {
      // Clerk not configured — pass through, but the companion gate still runs.
      return iosCompanionGate(req) ?? NextResponse.next();
    };

export const config = {
  matcher: [
    // Skip Next internals + static files
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
