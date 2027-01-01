/** Audit log: every change, download and sensitive read, newest first, with search and
 * filters, paging, a CSV download and a detail drawer showing what changed. Same look as
 * the other screens. */
import { useState, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import { History, Download, Search, X, ChevronLeft, ChevronRight, UserRound, EyeOff } from "lucide-react";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Input } from "./ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { toast } from "sonner@2.0.3";
import FilterDrawer, { FilterButton, type FilterOption, type FilterValues } from "./FilterDrawer";
import { DataLoader } from "./LoadingScreen";
import { errorMessage } from "../lib/api/client";
import {
  AREAS, actionLabel, auditSchools, changeRows, downloadAuditCsv, listAuditEvents, shown,
  type AuditEvent, type AuditFilters, type SchoolName,
} from "../lib/api/audit";

const PAGE = 50;
const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const short = (id: string | null) => (id && id.length > 12 ? `${id.slice(0, 8)}…` : id || "");
const TONE: Record<string, string> = {
  download: "bg-sky-50 text-sky-700 border-sky-200",
  sensitive: "bg-amber-50 text-amber-700 border-amber-200",
  auth: "bg-violet-50 text-violet-700 border-violet-200",
  api: "bg-slate-50 text-slate-600 border-slate-200",
  other: "bg-emerald-50 text-emerald-700 border-emerald-200",
};
const tone = (action: string) =>
  TONE[action.startsWith("sensitive.") ? "sensitive" : action.split(".")[0]] || TONE.other;

export default function AuditLog() {
  const [filters, setFilters] = useState<AuditFilters>({});
  const [search, setSearch] = useState("");
  const [page, setPage] = useState<{ items: AuditEvent[]; next: string | null } | null>(null);
  // Cursors of the pages before this one, so Previous works with cursor paging
  const [trail, setTrail] = useState<(string | null)[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [schools, setSchools] = useState<SchoolName[]>([]);
  const [open, setOpen] = useState<AuditEvent | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [busy, setBusy] = useState(false);
  const [who, setWho] = useState<string | null>(null);

  useEffect(() => { auditSchools().then(setSchools).catch(() => setSchools([])); }, []);
  const schoolName = useCallback(
    (id: string | null) => {
      if (!id) return "All schools";
      const s = schools.find((x) => x.id === id);
      return s ? s.name?.en || Object.values(s.name || {})[0] || s.code : short(id);
    },
    [schools],
  );

  const load = useCallback((f: AuditFilters, c: string | null) => {
    setPage(null);
    listAuditEvents(f, c, PAGE)
      .then((r) => setPage({ items: r.items || [], next: r.next_cursor }))
      .catch((e) => { setPage({ items: [], next: null }); toast.error(errorMessage(e, "Failed to load the audit log")); });
  }, []);
  useEffect(() => { load(filters, cursor); }, [filters, cursor, load]);

  const apply = (f: AuditFilters) => { setTrail([]); setCursor(null); setFilters(f); };
  const next = () => { if (page?.next) { setTrail((t) => [...t, cursor]); setCursor(page.next); } };
  const prev = () => { setTrail((t) => { const c = t[t.length - 1] ?? null; setCursor(c); return t.slice(0, -1); }); };

  const options: FilterOption[] = useMemo(() => [
    { key: "action_prefix", label: "Area", type: "select", options: AREAS },
    ...(schools.length > 1 ? [{ key: "school_id", label: "School", type: "select" as const, options: schools.map((s) => ({ value: s.id, label: s.name?.en || s.code })) }] : []),
    { key: "dates", label: "Dates", type: "dateRange" },
    { key: "target_type", label: "Record type", type: "text", placeholder: "student, fee_head, mark_sheet..." },
    { key: "target_id", label: "Record id", type: "text", placeholder: "The id of one record" },
  ], [schools]);
  const drawerValues: FilterValues = {
    action_prefix: filters.action_prefix || "",
    school_id: filters.school_id || "",
    dates: filters.from || filters.to ? { start: filters.from || "", end: filters.to || "" } : undefined,
    target_type: filters.target_type || "",
    target_id: filters.target_id || "",
  };
  const activeCount = Object.values(drawerValues).filter((v) => v && (typeof v === "string" ? v : v.start || v.end)).length + (filters.actor_account_id ? 1 : 0);

  const onApply = (v: FilterValues) =>
    apply({
      ...filters,
      action_prefix: v.action_prefix || undefined,
      school_id: v.school_id || undefined,
      from: v.dates?.start || undefined,
      to: v.dates?.end || undefined,
      target_type: v.target_type || undefined,
      target_id: v.target_id || undefined,
    });

  const csv = async () => {
    setBusy(true);
    try {
      await downloadAuditCsv(filters);
      toast.success("Audit log downloaded");
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't download the audit log"));
    } finally {
      setBusy(false);
    }
  };

  const onlyThisPerson = (e: AuditEvent) => {
    if (!e.actor_account_id) return;
    setWho(e.actor_name || short(e.actor_account_id));
    setOpen(null);
    apply({ ...filters, actor_account_id: e.actor_account_id });
  };

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center shadow-sm"><History className="w-6 h-6 text-white" /></div>
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Audit Log</h1>
            <p className="text-gray-600 mt-1">Who changed, downloaded or viewed what, and when</p>
          </div>
        </div>
        <Button disabled={busy} onClick={csv} className="flex items-center gap-2 bg-primary hover:bg-primary/90"><Download className="w-4 h-4" />Download CSV</Button>
      </motion.div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-6 flex flex-col sm:flex-row gap-3 sm:items-center">
        <form className="relative flex-1" onSubmit={(e) => { e.preventDefault(); apply({ ...filters, q: search.trim() || undefined }); }}>
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by action or record, then press Enter" className="pl-9" aria-label="Search the audit log" />
        </form>
        <FilterButton onClick={() => setDrawer(true)} activeFilterCount={activeCount} />
      </div>

      {(filters.actor_account_id || filters.q) && (
        <div className="flex flex-wrap gap-2 mb-4">
          {filters.actor_account_id && (
            <Badge className="border bg-gray-50 text-gray-700 border-gray-200 font-medium flex items-center gap-1">
              <UserRound className="w-3 h-3" />Only {who || "one person"}
              <button aria-label="Show everyone" onClick={() => { setWho(null); apply({ ...filters, actor_account_id: undefined }); }}><X className="w-3 h-3" /></button>
            </Badge>
          )}
          {filters.q && (
            <Badge className="border bg-gray-50 text-gray-700 border-gray-200 font-medium flex items-center gap-1">
              “{filters.q}”
              <button aria-label="Clear the search" onClick={() => { setSearch(""); apply({ ...filters, q: undefined }); }}><X className="w-3 h-3" /></button>
            </Badge>
          )}
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        {!page ? <div className="p-12"><DataLoader /></div> : (
          <Table>
            <TableHeader>
              <TableRow className="border-b border-gray-100 bg-gray-50/50">
                <TableHead className="font-semibold text-gray-900 py-4">When</TableHead>
                <TableHead className="font-semibold text-gray-900">Who</TableHead>
                <TableHead className="font-semibold text-gray-900">What</TableHead>
                <TableHead className="font-semibold text-gray-900">Record</TableHead>
                <TableHead className="font-semibold text-gray-900">School</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {page.items.map((e) => (
                <TableRow key={e.id} className="border-b border-gray-50 cursor-pointer hover:bg-gray-50/80" onClick={() => setOpen(e)}>
                  <TableCell className="py-4 text-sm text-gray-700 whitespace-nowrap">{when(e.occurred_at)}</TableCell>
                  <TableCell className="text-sm">
                    <div className="font-medium text-gray-900">{e.actor_name || (e.actor_kind === "system" ? "SkoolHaus (automatic)" : e.actor_kind === "operator" ? "SkoolHaus team" : "Unknown")}</div>
                    {e.impersonated_by && <div className="text-xs text-amber-700">While SkoolHaus support was signed in</div>}
                  </TableCell>
                  <TableCell>
                    <Badge className={`border font-medium ${tone(e.action)}`}>{actionLabel(e.action)}</Badge>
                    <div className="text-xs text-gray-400 mt-1 font-mono">{e.action}</div>
                  </TableCell>
                  <TableCell className="text-sm text-gray-700">
                    {e.target_type ? <><span className="capitalize">{e.target_type.replace(/_/g, " ")}</span> <span className="text-xs text-gray-400 font-mono">{short(e.target_id)}</span></> : "—"}
                  </TableCell>
                  <TableCell className="text-sm text-gray-700">{e.school_id ? schoolName(e.school_id) : "—"}</TableCell>
                </TableRow>
              ))}
              {!page.items.length && <TableRow><TableCell colSpan={5} className="text-center text-gray-500 py-12">Nothing in the log matches</TableCell></TableRow>}
            </TableBody>
          </Table>
        )}
        <div className="flex items-center justify-between p-4 border-t border-gray-100">
          <span className="text-sm text-gray-500">{page ? `${page.items.length} shown` : ""}{trail.length ? ` · page ${trail.length + 1}` : ""}</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={!trail.length} onClick={prev} className="border-gray-200"><ChevronLeft className="w-4 h-4 mr-1" />Newer</Button>
            <Button variant="outline" size="sm" disabled={!page?.next} onClick={next} className="border-gray-200">Older<ChevronRight className="w-4 h-4 ml-1" /></Button>
          </div>
        </div>
      </div>

      <FilterDrawer
        isOpen={drawer}
        onClose={() => setDrawer(false)}
        onApply={onApply}
        onReset={() => { setSearch(""); setWho(null); apply({}); }}
        filterOptions={options}
        currentFilters={drawerValues}
        title="Filter the Audit Log"
      />

      <EventDrawer event={open} onClose={() => setOpen(null)} schoolName={schoolName} onlyThisPerson={onlyThisPerson} />
    </div>
  );
}

function EventDrawer({
  event, onClose, schoolName, onlyThisPerson,
}: {
  event: AuditEvent | null;
  onClose: () => void;
  schoolName: (id: string | null) => string;
  onlyThisPerson: (e: AuditEvent) => void;
}) {
  const rows = event ? changeRows(event.changes) : [];
  return (
    <>
      <AnimatePresence>
        {event && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40" onClick={onClose} />}
      </AnimatePresence>
      <AnimatePresence>
        {event && (
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="fixed right-0 top-0 h-full w-full max-w-xl bg-white shadow-xl z-50 overflow-y-auto"
            role="dialog"
            aria-label="Audit entry"
          >
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-2xl bg-gradient-to-br from-skoolhaus-orange to-skoolhaus-blue flex items-center justify-center"><History className="w-4 h-4 text-white" /></div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">{actionLabel(event.action)}</h2>
                  <p className="text-xs text-gray-500 font-mono">{event.action}</p>
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={onClose} className="w-8 h-8 p-0" aria-label="Close"><X className="w-4 h-4" /></Button>
            </div>
            <div className="p-6 space-y-6">
              <dl className="grid grid-cols-3 gap-x-4 gap-y-3 text-sm">
                <dt className="text-gray-500">When</dt><dd className="col-span-2 text-gray-900">{when(event.occurred_at)}</dd>
                <dt className="text-gray-500">Who</dt>
                <dd className="col-span-2 text-gray-900">
                  {event.actor_name || event.actor_kind}
                  {event.actor_account_id && <button onClick={() => onlyThisPerson(event)} className="ml-2 text-xs text-primary hover:underline">Only this person</button>}
                </dd>
                {event.impersonated_by && <><dt className="text-gray-500">Support</dt><dd className="col-span-2 text-amber-700">Done while SkoolHaus support was signed in</dd></>}
                <dt className="text-gray-500">Record</dt><dd className="col-span-2 text-gray-900 break-all">{event.target_type ? `${event.target_type.replace(/_/g, " ")} ${event.target_id || ""}` : "—"}</dd>
                <dt className="text-gray-500">School</dt><dd className="col-span-2 text-gray-900">{event.school_id ? schoolName(event.school_id) : "—"}</dd>
                <dt className="text-gray-500">From</dt><dd className="col-span-2 text-gray-900 break-all">{event.ip || "—"}</dd>
                <dt className="text-gray-500">Request</dt><dd className="col-span-2 text-gray-500 text-xs font-mono break-all">{event.request_id || "—"}</dd>
                <dt className="text-gray-500">Entry</dt><dd className="col-span-2 text-gray-500 text-xs">No. {event.seq} in your organisation's log</dd>
              </dl>
              <div>
                <h3 className="font-semibold text-gray-900 mb-3">What changed</h3>
                {!rows.length ? <p className="text-sm text-gray-500">No details were recorded.</p> : (
                  <div className="border border-gray-200 rounded-xl overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-gray-50/50">
                          <TableHead className="font-semibold text-gray-900">Field</TableHead>
                          <TableHead className="font-semibold text-gray-900">Before</TableHead>
                          <TableHead className="font-semibold text-gray-900">After</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {rows.map((r) => (
                          <TableRow key={r.field} className="align-top">
                            <TableCell className="text-sm font-medium text-gray-900 capitalize">{r.field.replace(/_/g, " ")}</TableCell>
                            {r.kind === "value" ? (
                              <>
                                <TableCell className="text-sm text-gray-600 break-all">{shown(r.from)}</TableCell>
                                <TableCell className="text-sm text-gray-900 break-all">{shown(r.to)}</TableCell>
                              </>
                            ) : r.kind === "hidden" ? (
                              <TableCell colSpan={2} className="text-sm text-amber-700"><span className="inline-flex items-center gap-1"><EyeOff className="w-3 h-3" />Changed. The values are private and not kept in the log.</span></TableCell>
                            ) : (
                              <TableCell colSpan={2} className="text-sm text-gray-700 break-all font-mono text-xs">{shown(r.value)}</TableCell>
                            )}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
