import { redirect } from "next/navigation";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Create your account" };

// Auth is Clerk-only. /signup is kept as a stable alias that forwards to the Clerk sign-up page.
export default function SignupPage() {
  redirect("/sign-up");
}
