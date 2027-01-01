/** Fees: heads, structures, invoices, payments, concessions and reports. Amounts are in paise. */
import { api, getSchoolId, listAll } from "./client";
import { type Accepted, type OnProgress, fileInBackground, runInBackground } from "./jobs";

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
  /** The instalment's share against the others' weights; equal months are 1 each. */
  weight?: number;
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
  /** "percent": shares in whole percents; "weight": shares by weight, like equal months. */
  split?: "percent" | "weight";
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
  /** Late fee taken off by hand so far, and whether any more may build up. */
  late_fee_waived?: number;
  late_fee_stopped?: boolean;
  paid: number;
  due: number;
  year_id: string;
  /** Raised by hand for one pupil, not from a fee structure. */
  ad_hoc?: boolean;
  /** Why an invoice raised by hand was raised. */
  note?: string | null;
  /** Set once the invoice is voided (status "cancelled"). */
  void_reason?: string | null;
  voided_at?: string | null;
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
  status: "cleared" | "pending" | "bounced" | "refunded" | "cancelled" | string;
  unallocated: number;
  refunded: number;
  /** A cheque taken for every child of the family. */
  whole_family?: boolean;
  cleared_on?: string | null;
  bounced_on?: string | null;
  payer_name: string | null;
  cancel_reason?: string | null;
  /** Someone asked to cancel it and a second person hasn't decided yet. */
  cancel_pending?: boolean;
  cancelled_at?: string | null;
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

/** ₹ with Indian grouping, from paise. Whole rupees show without decimals; an amount with
 * paise shows them, so a due of ₹833.33 is never shown as ₹833. */
export function rupees(paise: number, decimals?: number): string {
  const d = decimals ?? (Math.round(paise) % 100 === 0 ? 0 : 2);
  return "₹" + (paise / 100).toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d });
}

/** Paise as the rupees to type into an amount box, keeping paise: 83333 gives "833.33". */
export function rupeesInput(paise: number): string {
  return paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2);
}

/** Today's date in the school's own time (India), as YYYY-MM-DD. The device's UTC date is a
 * day behind between midnight and 05:30. */
export function schoolToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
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
  /** Either every instalment has a percent (adding up to 100) or every one a weight. */
  instalments: { label: string; due_on: string; percent?: number; weight?: number }[];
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

export interface InvoiceRun { dry_run: boolean; invoices: number; already_issued: number; amount: number }

/** Runs in the background (a large school has thousands of invoices); onProgress follows it. */
export function generateInvoices(yearId: string, dryRun: boolean, onProgress?: OnProgress): Promise<InvoiceRun> {
  return runInBackground(
    () => api.post<Accepted<InvoiceRun>>("/fees/invoices/generate", undefined, { query: { year_id: yearId, dry_run: dryRun, background: true } }),
    onProgress,
  );
}

/** Every invoice that matches, page by page, with no cap on how many. */
export function listInvoices(q: { status?: string; overdue?: boolean; student_id?: string } = {}): Promise<Invoice[]> {
  return listAll<Invoice>("/fees/invoices", { school_id: school(), ...q }, Infinity);
}

export interface StudentTotal { student_id: string; billed: number; paid: number; due: number }

/** Billed, paid and due for every student, added up by the server. */
export async function studentTotals(): Promise<StudentTotal[]> {
  return items(await api.get("/fees/student-totals", { school_id: school() }));
}

/** What was billed each month (by due date), "2026-04" style months. */
export async function dueByMonth(start: string, end: string): Promise<{ month: string; billed: number }[]> {
  return items(await api.get("/fees/due-by-month", { school_id: school(), start, end }));
}

export function studentAccount(studentId: string): Promise<Account> {
  return api.get(`/fees/students/${studentId}/account`);
}

/** A fresh key for one payment form: every Save of that form sends it, so a double press or
 * a retry after a dropped connection gets the first receipt back instead of a second one. */
export function paymentKey(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === "function") return `pay-${c.randomUUID()}`;
  return `pay-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function collectPayment(body: { student_id: string; amount: number; method: "cash" | "cheque" | "upi" | "card"; reference?: string | null; payer_name?: string | null; received_on?: string | null; whole_family?: boolean }, key?: string): Promise<Payment> {
  return api.post("/fees/payments", body, key ? { headers: { "Idempotency-Key": key } } : {});
}

export function listPayments(q: { on?: string; status?: string; start?: string; end?: string; method?: string; cancel_pending?: boolean } = {}): Promise<Payment[]> {
  return listAll<Payment>("/fees/payments", { school_id: school(), ...q }, Infinity);
}

export function clearCheque(id: string): Promise<Payment> {
  return api.post(`/fees/payments/${id}/clear`, { whole_family: false });
}

export function bounceCheque(id: string): Promise<Payment> {
  return api.post(`/fees/payments/${id}/bounce`);
}

/** Cancel a receipt entered by mistake. Where the school asks for two people this only
 * asks, and the receipt comes back with cancel_pending set. */
export function cancelReceipt(id: string, reason: string): Promise<Payment> {
  return api.post(`/fees/payments/${id}/cancel`, { reason });
}

/** A second person approves or turns down cancelling a receipt. */
export function decideReceiptCancel(id: string, approve: boolean, note?: string | null): Promise<Payment> {
  return api.post(`/fees/payments/${id}/cancel/decide`, { approve, note: note || null });
}

/** Void an invoice. With movePayments, what was paid on it becomes the pupil's credit. */
export function voidInvoice(id: string, reason: string, movePayments = false): Promise<Invoice> {
  return api.post(`/fees/invoices/${id}/void`, { reason, move_payments: movePayments });
}

/** One invoice for one pupil, raised by hand. */
export function adHocInvoice(body: { student_id: string; year_id: string; head_id: string; amount: number; due_on: string; reason: string; label?: string | null }): Promise<Invoice> {
  return api.post("/fees/invoices/ad-hoc", { ...body, label: body.label || null });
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

/** A report's CSV, made in the background for a large school. */
async function reportText(kind: ReportKind | "rte-claim", q: Record<string, string | number | undefined>): Promise<string> {
  const { blob } = await fileInBackground(
    () => api.get<Accepted<{ summary: Record<string, unknown>; file_name?: string }>>(`/fees/reports/${kind}`, { ...(kind === "rte-claim" ? {} : { school_id: school() }), ...q, background: true }),
  );
  return (await blob.text()).replace(/^\ufeff/, "");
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
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const [col, billed] = await Promise.all([
    report("collection", { start: iso(first), end: iso(now) }),
    dueByMonth(iso(first), iso(last)).catch(() => [] as { month: string; billed: number }[]),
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
  for (const b of billed) {
    const [y, m] = b.month.split("-").map(Number);
    due.set(`${y}-${m - 1}`, b.billed);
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


// Refunds -----------------------------------------------------------------------------------

export interface Refund {
  id: string;
  payment_id: string;
  amount: number;
  reason: string;
  method: string;
  status: "pending" | "done" | "failed" | string;
  head_id?: string | null;
  receipt_number: string | null;
  student_id: string | null;
}

/** With headId, a refundable head like a caution deposit is given back and no dues reopen. */
export function refundPayment(paymentId: string, amount: number, reason: string, headId?: string | null): Promise<Refund> {
  return api.post(`/fees/payments/${paymentId}/refund`, { amount, reason, ...(headId ? { head_id: headId } : {}) });
}

export function listRefunds(): Promise<Refund[]> {
  return listAll<Refund>("/fees/refunds", { school_id: school() }, Infinity);
}

// Bank statement matching ---------------------------------------------------------------------

export interface StatementLine {
  row: number;
  on: string;
  text: string;
  ref: string;
  amount: number;
  result: "matched" | "likely" | "unmatched";
  payment: Pick<Payment, "id" | "receipt_number" | "student_id" | "method" | "amount" | "received_on" | "reference" | "status"> | null;
  can_clear: boolean;
}

export interface StatementMatch {
  from: string;
  to: string;
  credits: number;
  money_in: number;
  debits: number;
  matched: number;
  likely: number;
  unmatched: number;
  lines: StatementLine[];
  receipts_not_in_statement: StatementLine["payment"][];
}

/** Sends the bank's CSV statement; the server pairs its lines with receipts and changes nothing. */
export function matchBankStatement(file: Blob): Promise<StatementMatch> {
  return api.post("/fees/bank-statement/match", file, { query: { school_id: school() }, headers: { "Content-Type": "text/csv" } });
}

// Gateway reconciliation ----------------------------------------------------------------------

export interface ReconIssue {
  id: string;
  kind: string;
  on_date: string;
  payment_id: string | null;
  gateway_order_id: string | null;
  detail: Record<string, unknown>;
  resolved: boolean;
  resolution: string | null;
}

export function runReconcile(on: string): Promise<Record<string, unknown>> {
  return api.post("/fees/reconcile", undefined, { query: { school_id: school(), on } });
}

export function listReconIssues(openOnly = true): Promise<ReconIssue[]> {
  return listAll<ReconIssue>("/fees/recon-issues", { school_id: school(), open_only: openOnly }, Infinity);
}

export function resolveReconIssue(id: string, resolution: string): Promise<ReconIssue> {
  return api.post(`/fees/recon-issues/${id}/resolve`, { resolution });
}

// Year end ------------------------------------------------------------------------------------

export interface CarryForward { dry_run: boolean; invoices: number; students: number; amount: number; already_carried: number }

export function carryForward(fromYearId: string, toYearId: string, dryRun: boolean): Promise<CarryForward> {
  return api.post(`/fees/years/${fromYearId}/carry-forward`, undefined, { query: { to_year_id: toYearId, dry_run: dryRun } });
}

export async function rteClaim(yearId: string): Promise<{ header: string[]; rows: string[][]; csv: string }> {
  const csv = await reportText("rte-claim", { year_id: yearId });
  const [header = [], ...rows] = parseCsv(csv);
  return { header, rows, csv };
}

// Online payments and AutoPay -------------------------------------------------------------------

export interface GatewayAccount { id: string; provider: string; key_id: string; active: boolean; [k: string]: unknown }

export async function gatewayAccounts(): Promise<GatewayAccount[]> {
  return items(await api.get("/fees/gateway-account", { school_id: school() }));
}

export function saveGatewayAccount(body: { provider: "fake" | "razorpay"; key_id: string; key_secret: string; webhook_secret: string }): Promise<GatewayAccount & { webhook_path: string }> {
  return api.put("/fees/gateway-account", { school_id: school(), ...body });
}

export interface Mandate {
  id: string;
  student_id: string;
  provider: string;
  max_amount: number;
  charge_day: number;
  whole_family: boolean;
  status: "pending" | "active" | "cancelled" | string;
  test_mode: boolean;
  next_notice: { on: string; amount: number } | null;
  last_charged_on: string | null;
  last_result: string | null;
}

export function listMandates(): Promise<Mandate[]> {
  return listAll<Mandate>("/fees/mandates", { school_id: school() }, Infinity);
}

export function cancelMandate(id: string): Promise<Mandate> {
  return api.post(`/fees/mandates/${id}/cancel`);
}

export interface AutopayRun {
  on: string;
  dry_run: boolean;
  notices: { mandate_id: string; student_id: string; amount: number; on: string }[];
  charges: { mandate_id: string; student_id: string; amount: number; result: string }[];
}

export function runAutopay(on: string, dryRun: boolean): Promise<AutopayRun> {
  return api.post("/fees/autopay/run", undefined, { query: { school_id: school(), on, dry_run: dryRun } });
}

// Late fee waivers ----------------------------------------------------------------------------

export interface LateFeeWaiver {
  id: string;
  invoice_id: string;
  invoice_number: string | null;
  student_id: string;
  amount: number;
  stop_further: boolean;
  reason: string;
  by: string | null;
  on: string;
}

/** Take late fee off an invoice: all of it charged so far unless an amount is given. */
export function waiveLateFee(invoiceId: string, body: { reason: string; amount?: number | null; stop_further?: boolean }): Promise<Invoice> {
  return api.post(`/fees/invoices/${invoiceId}/late-fee/waive`, {
    reason: body.reason,
    stop_further: !!body.stop_further,
    ...(body.amount != null ? { amount: body.amount } : {}),
  });
}

export function listLateFeeWaivers(studentId?: string): Promise<LateFeeWaiver[]> {
  return listAll<LateFeeWaiver>("/fees/late-fee-waivers", { school_id: school(), ...(studentId ? { student_id: studentId } : {}) }, Infinity);
}

// The school's fee settings -------------------------------------------------------------------

export interface FeeRules {
  concession_mode: "in_turn" | "on_gross";
  concession_order: string[];
  rte_claim_cap_per_child: number;
}

/** The school's concession and RTE settings, as the fee screens change them. */
export async function feeRules(): Promise<FeeRules> {
  const r = await api.get<{ modules: Record<string, Record<string, { value: unknown }>> }>("/platform/settings", { school_id: school() });
  const f = r.modules?.fees || {};
  return {
    concession_mode: (f.concession_mode?.value as FeeRules["concession_mode"]) || "in_turn",
    concession_order: (f.concession_order?.value as string[]) || [],
    rte_claim_cap_per_child: Number(f.rte_claim_cap_per_child?.value || 0),
  };
}

export function saveFeeRule<K extends keyof FeeRules>(key: K, value: FeeRules[K]): Promise<unknown> {
  return api.put("/platform/settings", { module: "fees", key, value, school_id: school() });
}
