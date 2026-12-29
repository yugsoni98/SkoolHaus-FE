/** Fees: heads, structures, invoices, payments, concessions and reports. Amounts are in paise. */
import { api, getSchoolId } from "./client";

export type HeadKind = "tuition" | "admission" | "development" | "transport" | "exam" | "activity" | "hostel" | "other";

export interface FeeHead {
  id: string;
  code: string;
  name: Record<string, string>;
  kind: HeadKind;
  refundable: boolean;
  one_time: boolean;
  taxable: boolean;
  active: boolean;
}

export interface Instalment {
  id?: string;
  position?: number;
  label: string;
  due_on: string;
  percent: number;
}

export interface LateRule {
  grace_days: number;
  kind: "flat" | "per_day";
  amount: number;
  cap: number;
}

export interface Structure {
  id: string;
  year_id: string;
  name: string;
  grade_levels: string[];
  status: "draft" | "approved" | string;
  approval_reference: string | null;
  approved_on: string | null;
  lines: { head_id: string; code: string; kind: string; one_time: boolean; amount: number }[];
  total: number;
  instalments: Instalment[];
  late_fee: LateRule | null;
}

export interface Invoice {
  id: string;
  number: string;
  label: string;
  student_id: string;
  issued_on: string;
  due_on: string;
  status: "open" | "part_paid" | "paid" | "cancelled" | string;
  gross: number;
  concession: number;
  late_fee: number;
  paid: number;
  due: number;
  year_id: string;
  lines?: { head: string; gross: number; concession: number; concessions: string[] }[];
}

export interface Payment {
  id: string;
  receipt_number: string;
  student_id: string;
  method: "cash" | "cheque" | "upi" | "card" | "online" | string;
  amount: number;
  received_on: string;
  reference: string | null;
  status: "cleared" | "pending" | "bounced" | string;
  unallocated: number;
  refunded: number;
  payer_name: string | null;
}

export interface Account {
  student_id: string;
  balance: number;
  invoices: Invoice[];
  payments: Payment[];
}

export interface Concession {
  id: string;
  code: string;
  name: string;
  kind: "percent" | "amount";
  value: number;
  head_kinds: HeadKind[];
  needs_approval: boolean;
}

export interface StudentConcession {
  id: string;
  student_id: string;
  concession_id: string;
  year_id: string;
  status: "pending" | "approved" | "rejected" | string;
  reason: string;
  decision_note: string | null;
}

function school(): string {
  const s = getSchoolId();
  if (!s) throw new Error("Choose a school first");
  return s;
}

function items<T>(r: { items: T[] } | T[]): T[] {
  return Array.isArray(r) ? r : r.items || [];
}

/** ₹ with Indian grouping, from paise. */
export function rupees(paise: number, decimals = 0): string {
  return "₹" + (paise / 100).toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/** ₹12.4L style, from paise. */
export function lakhs(paise: number): string {
  const r = paise / 100;
  if (r >= 1_00_00_000) return `₹${(r / 1_00_00_000).toFixed(1)}Cr`;
  if (r >= 1_00_000) return `₹${(r / 1_00_000).toFixed(1)}L`;
  if (r >= 1000) return `₹${(r / 1000).toFixed(1)}K`;
  return `₹${Math.round(r)}`;
}

/** Rupees typed by a person ("48,000" or "48000.50") to paise. */
export function toPaise(text: string): number {
  const n = parseFloat(String(text).replace(/[,₹\s]/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
}

export async function listHeads(): Promise<FeeHead[]> {
  return items(await api.get("/fees/heads", { school_id: school() }));
}

export function createHead(body: { code: string; name: string; kind: HeadKind; one_time?: boolean; refundable?: boolean }): Promise<FeeHead> {
  return api.post("/fees/heads", { school_id: school(), code: body.code, name: { en: body.name }, kind: body.kind, one_time: !!body.one_time, refundable: !!body.refundable });
}

export function updateHead(id: string, body: { name?: string; active?: boolean }): Promise<FeeHead> {
  return api.patch(`/fees/heads/${id}`, { ...(body.name ? { name: { en: body.name } } : {}), ...(body.active !== undefined ? { active: body.active } : {}) });
}

export async function listStructures(yearId: string): Promise<Structure[]> {
  return items(await api.get("/fees/structures", { year_id: yearId }));
}

export interface StructureBody {
  year_id: string;
  name: string;
  grade_levels: string[];
  lines: { head_id: string; amount: number }[];
  instalments: { label: string; due_on: string; percent: number }[];
  late_fee?: LateRule | null;
}

export function createStructure(body: StructureBody): Promise<Structure> {
  return api.post("/fees/structures", body);
}

export function updateStructure(id: string, body: StructureBody): Promise<Structure> {
  return api.put(`/fees/structures/${id}`, body);
}

export function approveStructure(id: string, reference: string): Promise<Structure> {
  return api.post(`/fees/structures/${id}/approve`, { approval_reference: reference });
}

export function generateInvoices(yearId: string, dryRun: boolean): Promise<{ dry_run: boolean; invoices: number; already_issued: number; amount: number }> {
  return api.post("/fees/invoices/generate", undefined, { query: { year_id: yearId, dry_run: dryRun } });
}

export async function listInvoices(q: { status?: string; overdue?: boolean } = {}): Promise<Invoice[]> {
  return items(await api.get("/fees/invoices", { school_id: school(), ...q }));
}

export function studentAccount(studentId: string): Promise<Account> {
  return api.get(`/fees/students/${studentId}/account`);
}

export function collectPayment(body: { student_id: string; amount: number; method: "cash" | "cheque" | "upi" | "card"; reference?: string | null; payer_name?: string | null; received_on?: string | null; whole_family?: boolean }): Promise<Payment> {
  return api.post("/fees/payments", body);
}

export async function listPayments(q: { on?: string; status?: string } = {}): Promise<Payment[]> {
  return items(await api.get("/fees/payments", { school_id: school(), ...q }));
}

export function clearCheque(id: string): Promise<Payment> {
  return api.post(`/fees/payments/${id}/clear`, { whole_family: false });
}

export function bounceCheque(id: string): Promise<Payment> {
  return api.post(`/fees/payments/${id}/bounce`);
}

/** Opens or saves the receipt PDF. */
export async function downloadReceipt(p: { id: string; receipt_number: string }): Promise<void> {
  const res = await api.get<Response>(`/fees/payments/${p.id}/receipt.pdf`, undefined, { raw: true });
  saveBlob(await res.blob(), `${p.receipt_number.replace(/\//g, "-")}.pdf`);
}

export async function listConcessions(): Promise<Concession[]> {
  return items(await api.get("/fees/concessions", { school_id: school() }));
}

export function createConcession(body: { code: string; name: string; kind: "percent" | "amount"; value: number; head_kinds: HeadKind[]; needs_approval?: boolean }): Promise<Concession> {
  return api.post("/fees/concessions", { school_id: school(), needs_approval: true, ...body });
}

export async function listStudentConcessions(status?: string): Promise<StudentConcession[]> {
  return items(await api.get("/fees/student-concessions", { school_id: school(), ...(status ? { status } : {}) }));
}

export function requestConcession(body: { student_id: string; concession_id: string; year_id: string; reason: string }): Promise<StudentConcession> {
  return api.post("/fees/student-concessions", body);
}

export function decideConcession(id: string, approve: boolean, note?: string | null): Promise<StudentConcession> {
  return api.post(`/fees/student-concessions/${id}/decide`, { approve, note: note || null });
}

// Reports come as CSV files ----------------------------------------------------------------

export type ReportKind = "day-book" | "collection" | "defaulters";

async function reportText(kind: ReportKind, q: Record<string, string | number | undefined>): Promise<string> {
  const res = await api.get<Response>(`/fees/reports/${kind}`, { school_id: school(), ...q }, { raw: true });
  return (await res.text()).replace(/^\ufeff/, "");
}

/** Rows of a CSV, quoted fields allowed. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim() !== ""));
}

export async function report(kind: ReportKind, q: Record<string, string | number | undefined> = {}): Promise<{ header: string[]; rows: string[][]; csv: string }> {
  const csv = await reportText(kind, q);
  const [header = [], ...rows] = parseCsv(csv);
  return { header, rows, csv };
}

export function saveCsv(csv: string, name: string): void {
  saveBlob(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }), name);
}

function saveBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** "29/12/2026" to a Date. */
export function fromIndianDate(s: string): Date | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s.trim());
  return m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])) : null;
}

/** Collected and due money for the last few months, for the dashboard chart. */
export async function monthlyTrend(months = 6): Promise<{ month: string; collection: number; target: number }[]> {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth() - (months - 1), 1);
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const [col, invoices] = await Promise.all([
    report("collection", { start: iso(first), end: iso(now) }),
    listInvoices().catch(() => [] as Invoice[]),
  ]);
  const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}`;
  const got = new Map<string, number>();
  const net = col.header.findIndex((h) => h.toLowerCase() === "net");
  for (const r of col.rows) {
    const d = fromIndianDate(r[0]);
    if (!d || net < 0) continue;
    got.set(key(d), (got.get(key(d)) || 0) + parseFloat(r[net] || "0") * 100);
  }
  const due = new Map<string, number>();
  for (const inv of invoices) {
    if (inv.status === "cancelled") continue;
    const d = new Date(inv.due_on);
    due.set(key(d), (due.get(key(d)) || 0) + inv.gross - inv.concession);
  }
  const out = [];
  for (let i = 0; i < months; i++) {
    const d = new Date(first.getFullYear(), first.getMonth() + i, 1);
    out.push({
      month: d.toLocaleString("en-IN", { month: "short" }),
      collection: Math.round((got.get(key(d)) || 0) / 100 / 1000) / 100,
      target: Math.round((due.get(key(d)) || 0) / 100 / 1000) / 100,
    });
  }
  return out;
}

