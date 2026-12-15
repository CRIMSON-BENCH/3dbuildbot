// Clerk middleware — protects gated routes and provides auth() to server code.
// When CLERK_SECRET_KEY is missing (e.g. local dev pre-setup), this is a no-op
// and the app falls back to the legacy bcrypt/JWT flow at /login and /signup.
//
// It also backstops the iOS digital-goods payment rule: under the Capacitor iOS
// WebView UA, the Stripe DIGITAL-license checkout APIs return 403 (those sales
// must use Apple IAP per Guideline 3.1.1). PHYSICAL commerce — the instant
// quote → order flow, print-on-demand — runs the normal Stripe flow on iOS and
// is never gated. Android and the normal web are never gated.
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextRequest } from "next/server";
import { isIOSCompanionUA, matchesDigitalCheckoutApi } from "@/lib/companion";

const isProtectedRoute = createRouteMatcher([
  "/dashboard(.*)",
  "/admin(.*)",
  "/partner/jobs(.*)",
  "/itar-workspace(.*)",
]);

const clerkConfigured = !!process.env.CLERK_SECRET_KEY;

// Returns a 403 when the iOS app hits a digital-goods Stripe checkout endpoint
// (must be IAP), otherwise null so the request proceeds.
function iosDigitalGate(req: NextRequest): NextResponse | null {
  if (!isIOSCompanionUA(req.headers.get("user-agent"))) return null;
  if (matchesDigitalCheckoutApi(req.nextUrl.pathname)) {
    return NextResponse.json(
      { error: "use_in_app_purchase", message: "Digital downloads are purchased in-app via the App Store." },
      { status: 403 },
    );
  }
  return null;
}

export default clerkConfigured
  ? clerkMiddleware(async (auth, req) => {
      const blocked = iosDigitalGate(req);
      if (blocked) return blocked;
      if (isProtectedRoute(req)) {
        await auth.protect();
      }
    })
  : function noopMiddleware(req: NextRequest) {
      // Clerk not configured — pass through, but the iOS digital gate still runs.
      return iosDigitalGate(req) ?? NextResponse.next();
    };

export const config = {
  matcher: [
    // Skip Next internals + static files
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
