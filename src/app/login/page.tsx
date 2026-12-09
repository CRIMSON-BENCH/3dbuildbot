import { redirect } from "next/navigation";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Sign in" };

// Auth is Clerk-only. /login is kept as a stable alias that forwards to the Clerk sign-in page.
export default function LoginPage() {
  redirect("/sign-in");
}
