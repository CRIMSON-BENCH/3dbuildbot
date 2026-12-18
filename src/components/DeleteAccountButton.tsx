"use client";
// Account deletion UI (App Store Guideline 5.1.1(v)). Two-step confirm → POST /api/account/delete
// → Clerk sign-out → /account/deleted. No native bridge: works in the web app, Android, and the
// iOS WebView alike (same-origin fetch + Clerk sign-out).
import { useState } from "react";
import { useClerk } from "@clerk/nextjs";

export function DeleteAccountButton() {
  const { signOut } = useClerk();
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ready = typed.trim().toUpperCase() === "DELETE";

  async function remove() {
    if (!ready || busy) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "content-type": "application/json" },
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.ok) {
        throw new Error(
          d.error === "not_signed_in"
            ? "Your session has expired. Sign in again to delete your account."
            : "We couldn't delete your account. Please try again or contact support@crimsonbench.com.",
        );
      }
      // Identity + data are gone server-side; clear the local session and confirm.
      await signOut({ redirectUrl: "/account/deleted" });
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="mt-3 px-3 py-1.5 rounded-md text-xs font-medium border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/30"
      >
        Delete account
      </button>
    );
  }

  return (
    <div className="mt-3 space-y-3">
      <p className="text-xs text-red-800 dark:text-red-200">
        This permanently deletes your login and all of your parts, quotes, orders, and saved data.
        It cannot be undone. Type <span className="font-mono font-semibold">DELETE</span> to confirm.
      </p>
      <input
        type="text"
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        placeholder="DELETE"
        aria-label="Type DELETE to confirm account deletion"
        className="w-40 px-2.5 py-1.5 rounded-md border border-red-300 dark:border-red-800 bg-white dark:bg-slate-950 text-sm font-mono tracking-widest uppercase outline-none focus:ring-2 focus:ring-red-500"
      />
      {err && <p className="text-xs text-red-600 dark:text-red-400">{err}</p>}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={remove}
          disabled={!ready || busy}
          className="px-3 py-1.5 rounded-md text-xs font-semibold bg-red-600 text-white hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {busy ? "Deleting…" : "Permanently delete account"}
        </button>
        <button
          type="button"
          onClick={() => {
            setConfirming(false);
            setTyped("");
            setErr(null);
          }}
          disabled={busy}
          className="px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
