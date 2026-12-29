/** A print-ready page with one table, opened in a new window with the print dialog. */
import { toast } from "sonner@2.0.3";

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

export function printTable(title: string, subtitle: string, header: string[], rows: (string | number | null)[][], landscape = true, leftCols = 3): void {
  const w = window.open("", "_blank");
  if (!w) { toast.error("Allow pop-ups for this site to print"); return; }
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>
@page { size: A4 ${landscape ? "landscape" : "portrait"}; margin: 12mm; }
body { font-family: system-ui, -apple-system, "Segoe UI", sans-serif; color: #111827; }
h1 { font-size: 18px; margin: 0 0 2px; } p { margin: 0 0 12px; color: #4b5563; font-size: 12px; }
table { border-collapse: collapse; width: 100%; font-size: 11px; }
th, td { border: 1px solid #d1d5db; padding: 4px 6px; text-align: center; }
th { background: #f3f4f6; } td.l, th.l { text-align: left; }
footer { margin-top: 10px; font-size: 10px; color: #6b7280; }
</style></head><body><h1>${esc(title)}</h1><p>${esc(subtitle)}</p>
<table><thead><tr>${header.map((h, i) => `<th class="${i < leftCols ? "l" : ""}">${esc(h)}</th>`).join("")}</tr></thead>
<tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td class="${i < leftCols ? "l" : ""}">${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>
<footer>Powered by SkoolHaus</footer></body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 300);
}

