import { getCurrentUser } from "@/lib/auth";
import { DeleteAccountButton } from "@/components/DeleteAccountButton";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const u = (await getCurrentUser())!;
  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="text-2xl font-semibold tracking-tight">Account &amp; settings</h1>
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <Row k="Name" v={u.name} />
        <Row k="Email" v={u.email} />
        <Row k="Team ID" v={u.teamId} mono />
        <Row k="Plan" v={u.plan} />
        <Row k="Role" v={u.role} />
        <Row k="Member since" v={new Date(u.createdAt).toLocaleDateString()} />
      </div>
      <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50/60 dark:bg-red-950/20 p-5">
        <h2 className="text-sm font-semibold text-red-900 dark:text-red-200">Delete account</h2>
        <p className="text-xs text-red-700 dark:text-red-300 mt-1">Permanently deletes your login and all associated data — vault parts, quotes, orders, and saved files. This cannot be undone. A GDPR data export is available on request before you delete.</p>
        <DeleteAccountButton />
      </div>
    </div>
  );
}

function Row({ k, v, mono = false }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="flex items-baseline justify-between border-b border-slate-100 dark:border-slate-800 pb-2 last:border-0">
      <span className="text-xs uppercase tracking-wider font-mono text-slate-500">{k}</span>
      <span className={`text-sm ${mono ? "font-mono" : ""}`}>{v}</span>
    </div>
  );
}
