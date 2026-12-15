"use client";
// Headless push registration + deep-link routing (Column 3), from
// @crimson-bench/core/mobile-push (0.6.0). Registers for APNs/FCM on a native
// shell, POSTs the device token to the shared wallet, and routes notification
// taps + Universal Links into the Next.js router. Inert on web (supported:false).
//
// Clerk-dependent (getToken is the only credential shipped), so layout.tsx
// mounts this ONLY when Clerk is configured — never in the no-key build.
import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { PushRegistrar } from "@crimson-bench/core/mobile-push";

export function PushBootstrap() {
  const { getToken } = useAuth();
  const router = useRouter();
  // `deepLinks` also wires useDeepLinks(router). The default payload→route
  // convention routes order/print-status + receipts (type receipt/purchase/
  // credit/topup) → /wallet and re-engagement → /; the server sets `type`/
  // `route` in the notification data.
  return <PushRegistrar appId="3db" getToken={getToken} router={router} deepLinks />;
}
