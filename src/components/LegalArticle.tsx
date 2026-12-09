// Minimal, dependency-free Markdown renderer for the shared legal pages. Handles the subset the
// cb-core legal content uses: #/##/### headings, _italic_ effective-date lines, - bullet lists,
// **bold**, [links](url), and paragraphs. HTML is escaped before limited inline formatting.

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function inline(s: string): string {
  let t = esc(s);
  t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  t = t.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" class="text-brand-600 dark:text-brand-400 underline">$1</a>');
  t = t.replace(/_([^_]+)_/g, '<em class="text-slate-500 dark:text-slate-400">$1</em>');
  return t;
}

function toHtml(markdown: string): string {
  const lines = markdown.split("\n");
  const out: string[] = [];
  let inList = false;
  const closeList = () => { if (inList) { out.push("</ul>"); inList = false; } };

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) { closeList(); continue; }
    if (line.startsWith("### ")) { closeList(); out.push(`<h3 class="text-base font-semibold mt-6 mb-2 text-slate-900 dark:text-slate-100">${inline(line.slice(4))}</h3>`); continue; }
    if (line.startsWith("## ")) { closeList(); out.push(`<h2 class="text-lg font-semibold mt-8 mb-3 text-slate-900 dark:text-slate-100">${inline(line.slice(3))}</h2>`); continue; }
    if (line.startsWith("# ")) { closeList(); out.push(`<h1 class="text-2xl font-bold tracking-tight mb-4 text-slate-900 dark:text-slate-100">${inline(line.slice(2))}</h1>`); continue; }
    if (line.startsWith("- ")) {
      if (!inList) { out.push('<ul class="list-disc pl-6 space-y-1 my-3">'); inList = true; }
      out.push(`<li>${inline(line.slice(2))}</li>`);
      continue;
    }
    closeList();
    out.push(`<p class="my-3 leading-relaxed">${inline(line)}</p>`);
  }
  closeList();
  return out.join("\n");
}

export function LegalArticle({ markdown }: { markdown: string }) {
  return (
    <article
      className="text-sm text-slate-700 dark:text-slate-300 max-w-none"
      dangerouslySetInnerHTML={{ __html: toHtml(markdown) }}
    />
  );
}
