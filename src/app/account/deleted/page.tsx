import Link from "next/link";
import type { Metadata } from "next";
import { Container } from "@/components/Card";

export const metadata: Metadata = {
  title: "Account deleted · 3DBuildBot",
  description: "Your 3DBuildBot account and data have been permanently deleted.",
  robots: { index: false, follow: false },
};

export default function AccountDeletedPage() {
  return (
    <Container className="py-20">
      <div className="max-w-md mx-auto text-center">
        <div className="mx-auto mb-5 inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-emerald-600 dark:text-emerald-400">
            <path d="M20 6L9 17l-5-5" />
          </svg>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">Your account has been deleted</h1>
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
          Your login and all associated data — parts, quotes, orders, and saved files — have been
          permanently removed. You have been signed out. We&rsquo;re sorry to see you go.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Link
            href="/"
            className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium"
          >
            Return home
          </Link>
          <Link
            href="/sign-up"
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Create a new account
          </Link>
        </div>
      </div>
    </Container>
  );
}
