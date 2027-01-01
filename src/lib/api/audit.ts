/** The audit log: who did what, when and to which record, with search, paging and a CSV
 * download. People who read it for some schools only see those schools' rows. */
import { api, listAll } from "./client";
import { type Accepted, type OnProgress, downloadInBackground } from "./jobs";

export interface AuditEvent {
  id: string;
  occurred_at: string;
  seq: number;
  actor_account_id: string | null;
  actor_name: string | null;
  actor_kind: string;
  impersonated_by: string | null;
  action: string;
  target_type: string | null;
  target_id: string | null;
  school_id: string | null;
  changes: Record<string, unknown>;
  ip: string | null;
  user_agent: string | null;
  request_id: string | null;
}

export interface AuditPage {
  items: AuditEvent[];
  next_cursor: string | null;
}

export interface AuditFilters {
  q?: string;
  action_prefix?: string;
  actor_account_id?: string;
  target_type?: string;
  target_id?: string;
  school_id?: string;
  /** Dates as YYYY-MM-DD, in the school's own time (India). */
  from?: string;
  to?: string;
}

/** The filters as the API takes them: a day range becomes since and until in IST. */
export function auditQuery(f: AuditFilters): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of ["q", "action_prefix", "actor_account_id", "target_type", "target_id", "school_id"] as const) {
    const v = (f[k] || "").trim();
    if (v) out[k] = v;
  }
  if (f.from) out.since = `${f.from}T00:00:00+05:30`;
  if (f.to) {
    const next = new Date(`${f.to}T00:00:00+05:30`);
    next.setUTCDate(next.getUTCDate() + 1);
    out.until = next.toISOString();
  }
  return out;
}

export function listAuditEvents(f: AuditFilters, cursor?: string | null, limit = 50): Promise<AuditPage> {
  return api.get("/audit/events", { ...auditQuery(f), limit, ...(cursor ? { cursor } : {}) });
}

/** The rows the filters find as CSV, made in the background (up to 50,000 rows). */
export async function downloadAuditCsv(f: AuditFilters, onProgress?: OnProgress): Promise<{ rows: number; cut_at_limit: boolean }> {
  return downloadInBackground(
    () => api.get<Accepted<{ rows: number; cut_at_limit: boolean }>>("/audit/events/export", { ...auditQuery(f), format: "csv", background: true }),
    "audit-log.csv",
    onProgress,
  );
}

export interface SchoolName { id: string; name: Record<string, string>; code: string }

export function auditSchools(): Promise<SchoolName[]> {
  return listAll<SchoolName>("/platform/schools", {}, 500);
}

/** Areas of the log, by the start of their action names. */
export const AREAS: { value: string; label: string }[] = [
  { value: "people.", label: "Students, parents and staff" },
  { value: "fees.", label: "Fees" },
  { value: "exams.", label: "Exams and results" },
  { value: "attendance.", label: "Attendance" },
  { value: "timetable.", label: "Timetable" },
  { value: "comms.", label: "Messages and notices" },
  { value: "academic.", label: "Academic year and classes" },
  { value: "admissions.", label: "Admissions" },
  { value: "access.", label: "Roles and access" },
  { value: "auth.", label: "Sign-ins" },
  { value: "identity.", label: "Accounts" },
  { value: "platform.", label: "School settings and SkoolHaus team" },
  { value: "download.", label: "Downloads" },
  { value: "sensitive.read.", label: "Sensitive details viewed" },
  { value: "api.", label: "Other changes" },
  { value: "audit.", label: "Audit log use" },
];

/** A readable name for an action code, such as "Marks saved" for exams.marks.saved. */
export function actionLabel(action: string): string {
  if (action === "api.write") return "Change (no detail)";
  if (action === "api.download") return "File downloaded";
  if (action.startsWith("download.")) {
    const what = action.slice(9).split(".").slice(1).join(" ").replace(/_/g, " ");
    return `Downloaded ${what || action.slice(9)}`;
  }
  if (action.startsWith("sensitive.read.")) return `Viewed ${action.slice(15).replace(/_/g, " ")} details`;
  const parts = action.split(".");
  const words = parts.slice(1).join(" ").replace(/_/g, " ");
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : action;
}

export type ChangeRow =
  | { field: string; kind: "value"; from: unknown; to: unknown }
  | { field: string; kind: "hidden" }
  | { field: string; kind: "plain"; value: unknown };

/** A row's changes as a before/after table: {from, to} pairs, sensitive fields shown only
 * as changed, and everything else as recorded. */
export function changeRows(changes: Record<string, unknown>): ChangeRow[] {
  const out: ChangeRow[] = [];
  for (const [field, v] of Object.entries(changes || {})) {
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const o = v as Record<string, unknown>;
      if ("from" in o && "to" in o && Object.keys(o).length === 2) {
        out.push({ field, kind: "value", from: o.from, to: o.to });
        continue;
      }
      if (o.changed === true && ("to_fingerprint" in o || "from_fingerprint" in o)) {
        out.push({ field, kind: "hidden" });
        continue;
      }
    }
    if (Array.isArray(v) && v.length === 2 && field !== "ids" && (typeof v[0] !== "object" || v[0] === null)) {
      out.push({ field, kind: "value", from: v[0], to: v[1] });
      continue;
    }
    out.push({ field, kind: "plain", value: v });
  }
  return out;
}

export function shown(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return JSON.stringify(v);
}
