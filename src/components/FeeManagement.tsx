import { useState, useEffect, useCallback } from "react";
import { motion } from "motion/react";
import {
  DollarSign, Search, Receipt, Download, Plus, CheckCircle2, AlertTriangle, Wallet, Settings2,
  Percent, FileText, Trash2, Phone, Clock, XCircle, RotateCcw,
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Badge } from "./ui/badge";
import { Card, CardContent } from "./ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "./ui/tabs";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { Checkbox } from "./ui/checkbox";
import { Label } from "./ui/label";
import { toast } from "sonner@2.0.3";
import {
  listHeads, createHead, listStructures, createStructure, updateStructure, approveStructure, generateInvoices,
  studentAccount, collectPayment, paymentKey, listPayments, clearCheque, bounceCheque, downloadReceipt, listConcessions,
  decideReceiptCancel, rupeesInput, schoolToday, feeRules, saveFeeRule, type FeeRules,
  createConcession, listStudentConcessions, requestConcession, decideConcession, report, saveCsv, rupees, lakhs,
  toPaise, type FeeHead, type HeadKind, type Structure, type Account, type Payment, type Concession,
  type StudentConcession, type Invoice,
} from "../lib/api/fees";
import { listStudents, type StudentRow } from "../lib/api/people";
import { activeYear, listClasses, text, type SchoolClass, type Year } from "../lib/api/academic";
import { ApiError, errorMessage } from "../lib/api/client";
import { canDo } from "../lib/api/session";
import {
  RefundDialog, RefundsPanel, BankPanel, YearEndPanel, OnlinePanel, VoidInvoiceDialog, CancelReceiptDialog,
  AdHocInvoiceDialog, WaiveLateFeeDialog, WaiversPanel,
} from "./FeeAccounts";

interface FeeManagementProps {
  sub_modules?: { id: number; name: string }[];
}

const KINDS: { value: HeadKind; label: string }[] = [
  { value: "tuition", label: "Tuition" },
  { value: "admission", label: "Admission" },
  { value: "development", label: "Development" },
  { value: "transport", label: "Transport" },
  { value: "exam", label: "Exam" },
  { value: "activity", label: "Activity" },
  { value: "hostel", label: "Hostel" },
  { value: "other", label: "Other" },
];

const METHODS = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "card", label: "Card" },
  { value: "cheque", label: "Cheque" },
];

const INVOICE_TONE: Record<string, string> = {
  open: "bg-amber-50 text-amber-700 border-amber-200",
  part_paid: "bg-blue-50 text-blue-700 border-blue-200",
  paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
  cancelled: "bg-slate-50 text-slate-700 border-slate-200",
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  rejected: "bg-red-50 text-red-700 border-red-200",
  draft: "bg-slate-50 text-slate-700 border-slate-200",
  cleared: "bg-emerald-50 text-emerald-700 border-emerald-200",
  bounced: "bg-red-50 text-red-700 border-red-200",
};

const label = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
/** An invoice's "cancelled" status reads as Voided; a receipt's stays Cancelled. */
const invoiceLabel = (s: string) => (s === "cancelled" ? "Voided" : label(s));
const isoToday = schoolToday;
const shortDate = (s: string) => new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** Instalment plans a school picks most often. Monthly goes by equal shares, since twelve
 * whole percents can't split a fee evenly. */
function presetInstalments(kind: string, start: string): { label: string; due_on: string; percent: number }[] {
  const base = new Date(start || isoToday());
  const at = (m: number) => {
    const d = new Date(base.getFullYear(), base.getMonth() + m, 10);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-10`;
  };
  if (kind === "yearly") return [{ label: "Annual", due_on: at(0), percent: 100 }];
  if (kind === "half") return [{ label: "Term 1", due_on: at(0), percent: 50 }, { label: "Term 2", due_on: at(6), percent: 50 }];
  if (kind === "monthly") {
    const out = [];
    for (let i = 0; i < 12; i++) {
      const d = new Date(base.getFullYear(), base.getMonth() + i, 1);
      out.push({ label: d.toLocaleString("en-IN", { month: "long" }), due_on: at(i), percent: 1 });
    }
    return out;
  }
  return [0, 3, 6, 9].map((m, i) => ({ label: `Quarter ${i + 1}`, due_on: at(m), percent: 25 }));
}

/** Finds a student by name or admission number. */
function StudentPicker({ onPick, placeholder }: { onPick: (s: StudentRow) => void; placeholder?: string }) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<StudentRow[]>([]);
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setFound([]); return; }
    const t = setTimeout(() => {
      listStudents({ q: term }).then((r) => setFound(r.slice(0, 8))).catch(() => setFound([]));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div className="relative">
      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
      <Input placeholder={placeholder || "Search student by name or admission number"} value={q} onChange={(e) => setQ(e.target.value)} className="pl-10 border-gray-200 focus:border-primary focus:ring-primary/20 h-11" />
      {found.length > 0 && (
        <div className="absolute z-20 mt-2 w-full bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
          {found.map((s) => (
            <button key={s.id} type="button" onClick={() => { onPick(s); setQ(""); setFound([]); }} className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 text-left">
              <span className="font-medium text-gray-900">{s.name}</span>
              <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded-md">{s.admission_number}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function FeeManagement({ sub_modules = [] }: FeeManagementProps) {
  const canManage = sub_modules.some((s) => s.name.startsWith("Add"));
  const [tab, setTab] = useState("collect");
  const canRefund = canDo("fees.payment.refund");
  const canSeeAll = canDo("fees.invoice.read", true);
  const canYearEnd = canDo("fees.invoice.generate", true) || canDo("fees.report.read", true);
  const [refunding, setRefunding] = useState<Payment | null>(null);
  const canInvoice = canDo("fees.invoice.generate");
  const canCancel = canDo("fees.payment.cancel");
  const [voiding, setVoiding] = useState<Invoice | null>(null);
  const canWaive = canDo("fees.late_fee.waive");
  const canSetRules = canDo("platform.setting.manage");
  const [waiving, setWaiving] = useState<Invoice | null>(null);
  const [rules, setRules] = useState<FeeRules | null>(null);
  const [rteCap, setRteCap] = useState("");
  const [cancelling, setCancelling] = useState<Payment | null>(null);
  const [adHocOpen, setAdHocOpen] = useState(false);
  const [cancelAsks, setCancelAsks] = useState<Payment[]>([]);
  const [year, setYear] = useState<Year | null>(null);
  const [classes, setClasses] = useState<SchoolClass[]>([]);

  // Collect
  const [student, setStudent] = useState<StudentRow | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [today, setToday] = useState<Payment[]>([]);
  const [pendingCheques, setPendingCheques] = useState<Payment[]>([]);
  const [payOpen, setPayOpen] = useState(false);
  const [pay, setPay] = useState({ amount: "", method: "cash", reference: "", payer: "", on: isoToday(), key: paymentKey() });

  // Dues
  const [dues, setDues] = useState<{ header: string[]; rows: string[][]; csv: string } | null>(null);
  const [minDays, setMinDays] = useState("0");

  // Setup
  const [heads, setHeads] = useState<FeeHead[]>([]);
  const [structures, setStructures] = useState<Structure[]>([]);
  const [headOpen, setHeadOpen] = useState(false);
  const [head, setHead] = useState({ code: "", name: "", kind: "tuition" as HeadKind, one_time: false, refundable: false });
  const [structOpen, setStructOpen] = useState(false);
  const [editing, setEditing] = useState<Structure | null>(null);
  const [draft, setDraft] = useState<{ name: string; grades: string[]; lines: { head_id: string; amount: string }[]; instalments: { label: string; due_on: string; percent: string }[]; split: "percent" | "weight"; late: boolean; grace: string; lateKind: "flat" | "per_day"; lateAmount: string; lateCap: string }>({ name: "", grades: [], lines: [], instalments: [], split: "percent", late: false, grace: "7", lateKind: "flat", lateAmount: "100", lateCap: "500" });
  const [approveFor, setApproveFor] = useState<Structure | null>(null);
  const [approvalRef, setApprovalRef] = useState("");
  const [preview, setPreview] = useState<{ invoices: number; already_issued: number; amount: number } | null>(null);

  // Concessions
  const [concessions, setConcessions] = useState<Concession[]>([]);
  const [requests, setRequests] = useState<StudentConcession[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [concOpen, setConcOpen] = useState(false);
  const [conc, setConc] = useState({ code: "", name: "", kind: "percent" as "percent" | "amount", value: "", kinds: ["tuition"] as HeadKind[] });
  const [reqOpen, setReqOpen] = useState(false);
  const [req, setReq] = useState<{ student: StudentRow | null; concession_id: string; reason: string }>({ student: null, concession_id: "", reason: "" });

  const [saving, setSaving] = useState(false);
  const [runProgress, setRunProgress] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const y = await activeYear();
        setYear(y);
        if (y) setClasses(await listClasses(y.id));
      } catch (e) {
        toast.error(errorMessage(e, "Failed to load the academic year"));
      }
    })();
  }, []);

  const className = (g: string) => {
    const c = classes.find((x) => x.grade_level === g);
    return c ? text(c.name) || `Class ${g}` : `Class ${g}`;
  };

  const loadToday = useCallback(async () => {
    try {
      const [t, p, c] = await Promise.all([
        listPayments({ on: isoToday() }),
        listPayments({ status: "pending" }),
        canCancel ? listPayments({ cancel_pending: true }) : Promise.resolve([] as Payment[]),
      ]);
      setToday(t);
      setPendingCheques(p.filter((x) => x.method === "cheque"));
      setCancelAsks(c);
    } catch { /* the counter still works without the day's list */ }
  }, [canCancel]);

  const loadAccount = useCallback(async (s: StudentRow) => {
    try {
      setAccount(await studentAccount(s.id));
    } catch (e) {
      toast.error(errorMessage(e, "Failed to load fee account"));
    }
  }, []);

  const loadDues = useCallback(async () => {
    try {
      setDues(await report("defaulters", { min_days: parseInt(minDays, 10) || 0 }));
    } catch (e) {
      toast.error(errorMessage(e, "Failed to load dues"));
    }
  }, [minDays]);

  const loadSetup = useCallback(async () => {
    try {
      const [h, st] = await Promise.all([listHeads(), year ? listStructures(year.id) : Promise.resolve([])]);
      setHeads(h);
      setStructures(st);
    } catch (e) {
      toast.error(errorMessage(e, "Failed to load fee setup"));
    }
  }, [year?.id]);

  const loadConcessions = useCallback(async () => {
    try {
      const [c, r] = await Promise.all([listConcessions(), listStudentConcessions()]);
      setConcessions(c);
      setRequests(r);
      const missing = r.map((x) => x.student_id).filter((id) => !names[id]);
      if (missing.length) {
        const all = await listStudents();
        setNames((n) => ({ ...n, ...Object.fromEntries(all.map((s) => [s.id, `${s.name} (${s.admission_number})`])) }));
      }
    } catch (e) {
      toast.error(errorMessage(e, "Failed to load concessions"));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (tab !== "concessions" || !canSetRules) return;
    feeRules().then((r) => { setRules(r); setRteCap(r.rte_claim_cap_per_child ? rupeesInput(r.rte_claim_cap_per_child) : ""); }).catch(() => setRules(null));
  }, [tab, canSetRules]);

  const saveRules = async () => {
    if (!rules) return;
    const cap = rteCap.trim() ? toPaise(rteCap) : 0;
    if (!(cap >= 0)) return toast.error("Enter the state's amount per child in rupees, or leave it empty");
    const order = rules.concession_order.map((c) => c.trim().toUpperCase()).filter(Boolean);
    setSaving(true);
    try {
      await saveFeeRule("concession_mode", rules.concession_mode);
      await saveFeeRule("concession_order", order);
      await saveFeeRule("rte_claim_cap_per_child", cap);
      setRules({ ...rules, concession_order: order, rte_claim_cap_per_child: cap });
      toast.success("Concession rules saved; they apply to invoices issued from now on");
    } catch (e) {
      toast.error(errorMessage(e, "Failed to save the concession rules"));
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    if (tab === "collect") void loadToday();
    if (tab === "dues") void loadDues();
    if (tab === "setup") void loadSetup();
    if (tab === "concessions") void loadConcessions();
  }, [tab, loadToday, loadDues, loadSetup, loadConcessions]);

  const pick = (s: StudentRow) => {
    setStudent(s);
    setAccount(null);
    void loadAccount(s);
  };

  const openPay = () => {
    const next = account?.invoices.filter((i) => i.due > 0).sort((a, b) => a.due_on.localeCompare(b.due_on))[0];
    setPay({ amount: next ? rupeesInput(next.due) : "", method: "cash", reference: "", payer: "", on: isoToday(), key: paymentKey() });
    setPayOpen(true);
  };

  const savePayment = async () => {
    if (!student) return;
    const amount = toPaise(pay.amount);
    if (!(amount > 0)) return toast.error("Enter the amount received");
    if (pay.method !== "cash" && !pay.reference.trim()) return toast.error(pay.method === "cheque" ? "Enter the cheque number" : "Enter the transaction reference");
    setSaving(true);
    try {
      const p = await collectPayment({
        student_id: student.id,
        amount,
        method: pay.method as "cash",
        reference: pay.reference.trim() || null,
        payer_name: pay.payer.trim() || null,
        received_on: pay.on || null,
      }, pay.key);
      toast.success(p.status === "pending" ? `Cheque recorded as ${p.receipt_number}; it counts once it clears` : `${rupees(p.amount)} received, receipt ${p.receipt_number}`);
      setPayOpen(false);
      void loadAccount(student);
      void loadToday();
      if (p.status !== "pending") void downloadReceipt(p).catch(() => undefined);
    } catch (e) {
      toast.error(errorMessage(e, "Payment not saved"));
      // Refused (4xx), so nothing was saved: a corrected form is a new payment. With no answer
      // or a server error the payment may have been saved, so the key stays and Save again
      // gets that receipt back instead of making a second one.
      if (e instanceof ApiError && e.status < 500) setPay((p) => ({ ...p, key: paymentKey() }));
    } finally {
      setSaving(false);
    }
  };

  const chequeAction = async (p: Payment, ok: boolean) => {
    try {
      await (ok ? clearCheque(p.id) : bounceCheque(p.id));
      toast.success(ok ? `Cheque ${p.reference || ""} cleared` : `Cheque ${p.reference || ""} marked bounced`);
      void loadToday();
      if (student && student.id === p.student_id) void loadAccount(student);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const decideCancel = async (p: Payment, approve: boolean) => {
    try {
      await decideReceiptCancel(p.id, approve);
      toast.success(approve ? `Receipt ${p.receipt_number} cancelled` : `Receipt ${p.receipt_number} kept`);
      void loadToday();
      if (student && student.id === p.student_id) void loadAccount(student);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const openAdHoc = async () => {
    if (!heads.length) {
      try { setHeads(await listHeads()); } catch (e) { toast.error(errorMessage(e, "Failed to load fee heads")); return; }
    }
    setAdHocOpen(true);
  };

  const refreshCounter = () => {
    if (student) void loadAccount(student);
    void loadToday();
  };

  // Setup actions -----------------------------------------------------------------------

  const saveHead = async () => {
    const code = head.code.trim().toUpperCase().replace(/[^A-Z0-9_]/g, "_");
    if (code.length < 2 || !head.name.trim()) return toast.error("Enter a code and a name");
    setSaving(true);
    try {
      await createHead({ code, name: head.name.trim(), kind: head.kind, one_time: head.one_time, refundable: head.refundable });
      toast.success("Fee head added");
      setHeadOpen(false);
      void loadSetup();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const openStructure = (s: Structure | null) => {
    setEditing(s);
    setDraft(s ? {
      name: s.name,
      grades: s.grade_levels,
      lines: s.lines.map((l) => ({ head_id: l.head_id, amount: rupeesInput(l.amount) })),
      instalments: s.instalments.map((i) => ({ label: i.label, due_on: i.due_on, percent: String(s.split === "weight" ? i.weight ?? i.percent : i.percent) })),
      split: s.split === "weight" ? "weight" : "percent",
      late: !!s.late_fee,
      grace: String(s.late_fee?.grace_days ?? 7),
      lateKind: s.late_fee?.kind || "flat",
      lateAmount: rupeesInput(s.late_fee?.amount ?? 10000),
      lateCap: rupeesInput(s.late_fee?.cap ?? 50000),
    } : {
      name: year ? `Fees ${year.name}` : "",
      grades: [],
      lines: heads.filter((h) => h.active).slice(0, 1).map((h) => ({ head_id: h.id, amount: "" })),
      instalments: presetInstalments("quarterly", year?.start_date || "").map((i) => ({ ...i, percent: String(i.percent) })),
      split: "percent",
      late: false, grace: "7", lateKind: "flat", lateAmount: "100", lateCap: "500",
    });
    setStructOpen(true);
  };

  const saveStructure = async () => {
    if (!year) return;
    const lines = draft.lines.filter((l) => l.head_id).map((l) => ({ head_id: l.head_id, amount: toPaise(l.amount) }));
    const byWeight = draft.split === "weight";
    const shares = draft.instalments.map((i) => ({ label: i.label.trim(), due_on: i.due_on, share: parseInt(i.percent, 10) }));
    if (draft.name.trim().length < 3) return toast.error("Give the structure a name of 3 letters or more");
    if (!draft.grades.length) return toast.error("Choose the classes it applies to");
    if (!lines.length || lines.some((l) => !(l.amount >= 0))) return toast.error("Enter an amount for each fee head");
    if (shares.some((i) => !i.label || !i.due_on || !Number.isFinite(i.share))) return toast.error("Fill in every instalment");
    if (byWeight && shares.some((i) => i.share < 1)) return toast.error("Give every instalment a share of 1 or more");
    if (!byWeight && shares.reduce((a, i) => a + i.share, 0) !== 100) return toast.error("Instalments must add up to 100%");
    const inst = shares.map((i) => ({ label: i.label, due_on: i.due_on, ...(byWeight ? { weight: i.share } : { percent: i.share }) }));
    const body = {
      year_id: year.id,
      name: draft.name.trim(),
      grade_levels: draft.grades,
      lines,
      instalments: inst,
      late_fee: draft.late ? { grace_days: parseInt(draft.grace, 10) || 0, kind: draft.lateKind, amount: toPaise(draft.lateAmount) || 0, cap: toPaise(draft.lateCap) || 0 } : null,
    };
    setSaving(true);
    try {
      if (editing) await updateStructure(editing.id, body);
      else await createStructure(body);
      toast.success(editing ? "Fee structure updated" : "Fee structure saved as a draft");
      setStructOpen(false);
      void loadSetup();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const approve = async () => {
    if (!approveFor || approvalRef.trim().length < 3) return toast.error("Enter the approval reference, such as the fee committee resolution number");
    setSaving(true);
    try {
      await approveStructure(approveFor.id, approvalRef.trim());
      toast.success("Fee structure approved");
      setApproveFor(null);
      setApprovalRef("");
      void loadSetup();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const runGenerate = async (dryRun: boolean) => {
    if (!year) return;
    setSaving(true);
    setRunProgress(0);
    try {
      const r = await generateInvoices(year.id, dryRun, (p) => setRunProgress(p));
      if (dryRun) setPreview(r);
      else {
        setPreview(null);
        toast.success(`${r.invoices} invoices issued for ${rupees(r.amount)}`);
      }
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
      setRunProgress(null);
    }
  };

  // Concession actions ------------------------------------------------------------------

  const saveConcession = async () => {
    const code = conc.code.trim().toUpperCase().replace(/[^A-Z0-9_]/g, "_");
    const value = conc.kind === "percent" ? parseInt(conc.value, 10) : toPaise(conc.value);
    if (code.length < 2 || conc.name.trim().length < 2 || !(value > 0) || !conc.kinds.length) return toast.error("Fill in the code, name, value and fee heads");
    if (conc.kind === "percent" && value > 100) return toast.error("A percentage can be 100 at most");
    setSaving(true);
    try {
      await createConcession({ code, name: conc.name.trim(), kind: conc.kind, value, head_kinds: conc.kinds });
      toast.success("Concession added");
      setConcOpen(false);
      void loadConcessions();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const saveRequest = async () => {
    if (!year || !req.student || !req.concession_id || req.reason.trim().length < 5) return toast.error("Choose the student and concession, and give a reason");
    setSaving(true);
    try {
      await requestConcession({ student_id: req.student.id, concession_id: req.concession_id, year_id: year.id, reason: req.reason.trim() });
      setNames((n) => ({ ...n, [req.student!.id]: `${req.student!.name} (${req.student!.admission_number})` }));
      toast.success("Concession requested; another staff member approves it");
      setReqOpen(false);
      void loadConcessions();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const decide = async (r: StudentConcession, ok: boolean) => {
    try {
      await decideConcession(r.id, ok);
      toast.success(ok ? "Concession approved; open invoices are adjusted" : "Concession rejected");
      void loadConcessions();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  // Figures -----------------------------------------------------------------------------

  const todayTotal = today.filter((p) => p.status === "cleared").reduce((a, p) => a + p.amount, 0);
  const overdueCol = dues ? dues.header.findIndex((h) => h.startsWith("Overdue")) : -1;
  const duesTotal = dues && overdueCol >= 0 ? dues.rows.reduce((a, r) => a + (parseFloat(r[overdueCol]) || 0) * 100, 0) : 0;
  const pendingRequests = requests.filter((r) => r.status === "pending").length;
  const headName = (id: string) => heads.find((h) => h.id === id)?.name?.en || "";
  const concName = (id: string) => concessions.find((c) => c.id === id)?.name || "Concession";

  const stat = (title: string, value: string, Icon: typeof DollarSign, bg: string, fg: string) => (
    <Card className="border-gray-200 hover:shadow-md transition-shadow">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-600">{title}</p>
            <p className="text-2xl font-semibold text-gray-900 mt-2">{value}</p>
          </div>
          <div className={`w-12 h-12 ${bg} rounded-xl flex items-center justify-center`}>
            <Icon className={`w-6 h-6 ${fg}`} />
          </div>
        </div>
      </CardContent>
    </Card>
  );

  const invoiceRows = (list: Invoice[]) => list.map((i) => {
    const voided = i.status === "cancelled";
    const money = voided ? "line-through text-gray-400" : "";
    return (
      <TableRow key={i.id} className={`border-b border-gray-50 hover:bg-gray-50/50 transition-colors ${voided ? "bg-gray-50/60" : ""}`}>
        <TableCell className="py-4">
          <div className={`font-semibold ${voided ? "text-gray-500" : "text-gray-900"}`}>{i.label}</div>
          <div className="text-xs font-mono text-gray-500">{i.number}{i.ad_hoc ? " · raised by hand" : ""}</div>
          {i.ad_hoc && i.note && <div className="text-xs text-gray-500 mt-0.5">{i.note}</div>}
          {voided && <div className="text-xs text-red-600 mt-0.5">Voided{i.void_reason ? `: ${i.void_reason}` : ""}</div>}
        </TableCell>
        <TableCell className="text-gray-700">{shortDate(i.due_on)}</TableCell>
        <TableCell className={money || "text-gray-900"}>{rupees(i.gross)}</TableCell>
        <TableCell className={money || "text-emerald-700"}>{i.concession ? `- ${rupees(i.concession)}` : "-"}</TableCell>
        <TableCell className={money || "text-red-600"}>
          {i.late_fee ? rupees(i.late_fee) : "-"}
          {!voided && !!i.late_fee_waived && <div className="text-xs text-gray-500">{rupees(i.late_fee_waived)} waived</div>}
          {!voided && i.late_fee_stopped && <div className="text-xs text-gray-500">No more late fee</div>}
        </TableCell>
        <TableCell className={money || "font-semibold text-gray-900"}>{voided ? "-" : rupees(i.due)}</TableCell>
        <TableCell><Badge className={`${INVOICE_TONE[i.status] || ""} border font-medium`}>{invoiceLabel(i.status)}</Badge></TableCell>
        <TableCell className="text-right">
          {canWaive && !voided && i.late_fee > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setWaiving(i)} className="h-8 px-2 inline-flex items-center gap-1 text-gray-600 hover:text-primary">
              <Percent className="w-4 h-4" />Waive
            </Button>
          )}
          {canInvoice && !voided && (
            <Button variant="ghost" size="sm" onClick={() => setVoiding(i)} className="h-8 px-2 flex items-center gap-1 text-gray-600 hover:text-red-600">
              <XCircle className="w-4 h-4" />Void
            </Button>
          )}
        </TableCell>
      </TableRow>
    );
  });

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-8">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center shadow-sm">
            <DollarSign className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Fee Management</h1>
            <p className="text-gray-600 mt-1">Collect fees, follow up dues and set up fee structures{year ? ` for ${year.name}` : ""}</p>
          </div>
        </div>
      </motion.div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-6">
          <TabsTrigger value="collect">Collect</TabsTrigger>
          <TabsTrigger value="dues">Dues</TabsTrigger>
          <TabsTrigger value="concessions">Concessions</TabsTrigger>
          {canManage && <TabsTrigger value="setup">Fee Setup</TabsTrigger>}
          {canSeeAll && <TabsTrigger value="refunds">Refunds</TabsTrigger>}
          {canSeeAll && <TabsTrigger value="bank">Bank Match</TabsTrigger>}
          {canYearEnd && <TabsTrigger value="yearend">Year End</TabsTrigger>}
          {canSeeAll && <TabsTrigger value="online">Online & AutoPay</TabsTrigger>}
        </TabsList>

        {/* Collect ---------------------------------------------------------------------- */}
        <TabsContent value="collect">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {stat("Collected Today", rupees(todayTotal), Wallet, "bg-emerald-50", "text-emerald-600")}
            {stat("Receipts Today", String(today.length), Receipt, "bg-blue-50", "text-blue-600")}
            {stat("Cheques to Clear", String(pendingCheques.length), Clock, "bg-amber-50", "text-amber-600")}
            {stat("Student Balance", account ? rupees(account.balance) : "-", DollarSign, "bg-purple-50", "text-purple-600")}
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
            <StudentPicker onPick={pick} />
          </div>

          {student && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden mb-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-6 border-b border-gray-100">
                <div className="flex items-center gap-3">
                  <Avatar className="w-12 h-12 border-2 border-white shadow-sm">
                    <AvatarFallback className="bg-primary/10 text-primary font-medium">{student.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}</AvatarFallback>
                  </Avatar>
                  <div>
                    <div className="font-semibold text-gray-900 text-lg">{student.name}</div>
                    <div className="text-sm text-gray-500 font-mono">{student.admission_number}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right mr-2">
                    <div className="text-sm text-gray-500">Balance due</div>
                    <div className="text-xl font-semibold text-gray-900">{account ? rupees(account.balance) : "..."}</div>
                  </div>
                  {canInvoice && year && (
                    <Button variant="outline" onClick={openAdHoc} disabled={!account} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary">
                      <FileText className="w-4 h-4" />
                      Raise Invoice
                    </Button>
                  )}
                  <Button onClick={openPay} disabled={!account} className="flex items-center gap-2 bg-primary hover:bg-primary/90 transition-colors">
                    <Plus className="w-4 h-4" />
                    Collect Fee
                  </Button>
                </div>
              </div>
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-gray-100 bg-gray-50/50">
                    <TableHead className="font-semibold text-gray-900 py-4">Instalment</TableHead>
                    <TableHead className="font-semibold text-gray-900">Due Date</TableHead>
                    <TableHead className="font-semibold text-gray-900">Fee</TableHead>
                    <TableHead className="font-semibold text-gray-900">Concession</TableHead>
                    <TableHead className="font-semibold text-gray-900">Late Fee</TableHead>
                    <TableHead className="font-semibold text-gray-900">Due</TableHead>
                    <TableHead className="font-semibold text-gray-900">Status</TableHead>
                    <TableHead className="font-semibold text-gray-900"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {account && invoiceRows(account.invoices)}
                  {account && account.invoices.length === 0 && (
                    <TableRow><TableCell colSpan={8} className="text-center text-gray-500 py-10">No invoices for this student yet</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
              {account && account.payments.length > 0 && (
                <div className="p-6 border-t border-gray-100">
                  <h3 className="font-semibold text-gray-900 mb-3">Payments</h3>
                  <div className="space-y-2">
                    {account.payments.map((p) => (
                      <div key={p.id} className="flex items-center justify-between p-3 rounded-xl bg-gray-50">
                        <div className="flex items-center gap-3">
                          <Receipt className="w-4 h-4 text-gray-500" />
                          <span className="font-mono text-sm">{p.receipt_number}</span>
                          <span className="text-sm text-gray-600">{shortDate(p.received_on)} · {label(p.method)}</span>
                          <Badge className={`${INVOICE_TONE[p.status] || ""} border font-medium`}>{label(p.status)}</Badge>
                          {p.cancel_pending && <Badge className="bg-amber-50 text-amber-700 border-amber-200 border font-medium">Cancel asked</Badge>}
                          {p.status === "cancelled" && p.cancel_reason && <span className="text-xs text-gray-500">{p.cancel_reason}</span>}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className={`font-semibold ${p.status === "cancelled" ? "line-through text-gray-400" : "text-gray-900"}`}>{rupees(p.amount)}</span>
                          {p.refunded > 0 && <span className="text-xs text-red-600">{rupees(p.refunded)} refunded</span>}
                          {canRefund && p.status === "cleared" && p.amount > p.refunded && (
                            <Button variant="ghost" size="sm" onClick={() => setRefunding(p)} className="h-8 px-2 flex items-center gap-1 text-gray-600 hover:text-red-600">
                              <RotateCcw className="w-4 h-4" />Refund
                            </Button>
                          )}
                          {canCancel && (p.status === "cleared" || p.status === "pending") && p.method !== "online" && !p.refunded && !p.cancel_pending && (
                            <Button variant="ghost" size="sm" onClick={() => setCancelling(p)} className="h-8 px-2 flex items-center gap-1 text-gray-600 hover:text-red-600">
                              <XCircle className="w-4 h-4" />Cancel
                            </Button>
                          )}
                          {canCancel && p.cancel_pending && (
                            <>
                              <Button variant="outline" size="sm" onClick={() => decideCancel(p, true)} className="h-8 border-gray-200 hover:border-red-500 hover:text-red-600">Approve Cancel</Button>
                              <Button variant="outline" size="sm" onClick={() => decideCancel(p, false)} className="h-8 border-gray-200 hover:border-emerald-500 hover:text-emerald-700">Keep</Button>
                            </>
                          )}
                          <Button variant="ghost" size="sm" onClick={() => downloadReceipt(p).catch((e) => toast.error(errorMessage(e)))} className="h-8 px-2">
                            <Download className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {canCancel && cancelAsks.length > 0 && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden mb-6">
              <div className="p-6 border-b border-gray-100">
                <h3 className="font-semibold text-gray-900">Receipts asked to be cancelled</h3>
                <p className="text-sm text-gray-500 mt-1">Someone other than the person who asked approves or keeps each one</p>
              </div>
              <Table>
                <TableBody>
                  {cancelAsks.map((p) => (
                    <TableRow key={p.id} className="border-b border-gray-50">
                      <TableCell className="py-4 font-mono text-sm">{p.receipt_number}</TableCell>
                      <TableCell className="text-gray-700">{shortDate(p.received_on)} · {label(p.method)}</TableCell>
                      <TableCell className="text-sm text-gray-600 max-w-xs">{p.cancel_reason}</TableCell>
                      <TableCell className="font-semibold">{rupees(p.amount)}</TableCell>
                      <TableCell>
                        <div className="flex gap-2 justify-end">
                          <Button size="sm" variant="outline" onClick={() => decideCancel(p, true)} className="flex items-center gap-1 border-gray-200 hover:border-red-500 hover:text-red-600">
                            <XCircle className="w-3 h-3" />Approve Cancel
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => decideCancel(p, false)} className="flex items-center gap-1 border-gray-200 hover:border-emerald-500 hover:text-emerald-700">
                            <CheckCircle2 className="w-3 h-3" />Keep
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {pendingCheques.length > 0 && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="p-6 border-b border-gray-100">
                <h3 className="font-semibold text-gray-900">Cheques waiting to clear</h3>
              </div>
              <Table>
                <TableBody>
                  {pendingCheques.map((p) => (
                    <TableRow key={p.id} className="border-b border-gray-50">
                      <TableCell className="py-4 font-mono text-sm">{p.receipt_number}</TableCell>
                      <TableCell>{p.payer_name || "-"}</TableCell>
                      <TableCell className="font-mono text-sm">{p.reference}</TableCell>
                      <TableCell className="font-semibold">{rupees(p.amount)}</TableCell>
                      <TableCell>
                        <div className="flex gap-2 justify-end">
                          <Button size="sm" variant="outline" onClick={() => chequeAction(p, true)} className="flex items-center gap-1 border-gray-200 hover:border-emerald-500 hover:text-emerald-700">
                            <CheckCircle2 className="w-3 h-3" />Cleared
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => chequeAction(p, false)} className="flex items-center gap-1 border-gray-200 hover:border-red-500 hover:text-red-600">
                            <XCircle className="w-3 h-3" />Bounced
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        {/* Dues -------------------------------------------------------------------------- */}
        <TabsContent value="dues">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {stat("Students with Dues", String(dues?.rows.length ?? 0), AlertTriangle, "bg-red-50", "text-red-600")}
            {stat("Total Overdue", rupees(duesTotal), DollarSign, "bg-amber-50", "text-amber-600")}
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6 flex flex-col lg:flex-row gap-4 lg:items-center justify-between">
            <div className="flex items-center gap-3">
              <Label className="text-sm font-medium text-gray-700">Overdue by at least</Label>
              <Select value={minDays} onValueChange={setMinDays}>
                <SelectTrigger className="h-11 w-40 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">Any days</SelectItem>
                  <SelectItem value="15">15 days</SelectItem>
                  <SelectItem value="30">30 days</SelectItem>
                  <SelectItem value="60">60 days</SelectItem>
                  <SelectItem value="90">90 days</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button variant="outline" disabled={!dues} onClick={() => dues && saveCsv(dues.csv, `fee-dues-${isoToday()}.csv`)} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary">
              <Download className="w-4 h-4" />
              Download CSV
            </Button>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-gray-100 bg-gray-50/50">
                  <TableHead className="font-semibold text-gray-900 py-4">Student</TableHead>
                  <TableHead className="font-semibold text-gray-900">Class</TableHead>
                  <TableHead className="font-semibold text-gray-900">Parent Contact</TableHead>
                  <TableHead className="font-semibold text-gray-900">Oldest Due</TableHead>
                  <TableHead className="font-semibold text-gray-900">Days Overdue</TableHead>
                  <TableHead className="font-semibold text-gray-900">Overdue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {dues?.rows.map((r, i) => {
                  const col = (name: string) => r[dues.header.findIndex((h) => h.toLowerCase().startsWith(name))] || "";
                  const days = parseInt(col("days"), 10) || 0;
                  return (
                    <TableRow key={i} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                      <TableCell className="py-4">
                        <div className="font-semibold text-gray-900">{col("student")}</div>
                        <div className="text-xs font-mono text-gray-500">{col("admission")}</div>
                      </TableCell>
                      <TableCell><Badge variant="outline" className="bg-blue-50 border-blue-200 text-blue-700">{col("class")}</Badge></TableCell>
                      <TableCell>
                        <div className="font-medium text-gray-900">{col("primary")}</div>
                        <div className="text-sm text-gray-500 flex items-center gap-1 font-mono"><Phone className="w-3 h-3" />{col("phone")}</div>
                      </TableCell>
                      <TableCell className="text-gray-700">{col("oldest")}</TableCell>
                      <TableCell>
                        <Badge className={`border font-medium ${days > 60 ? "bg-red-50 text-red-700 border-red-200" : days > 30 ? "bg-amber-50 text-amber-700 border-amber-200" : "bg-slate-50 text-slate-700 border-slate-200"}`}>{days} days</Badge>
                      </TableCell>
                      <TableCell className="font-semibold text-gray-900">{rupees((parseFloat(col("overdue")) || 0) * 100)}</TableCell>
                    </TableRow>
                  );
                })}
                {dues && dues.rows.length === 0 && (
                  <TableRow><TableCell colSpan={6} className="text-center text-gray-500 py-12">No overdue fees</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          {canSeeAll && tab === "dues" && <WaiversPanel />}
        </TabsContent>

        {/* Concessions ------------------------------------------------------------------- */}
        <TabsContent value="concessions">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {stat("Concession Types", String(concessions.length), Percent, "bg-purple-50", "text-purple-600")}
            {stat("Waiting for Approval", String(pendingRequests), Clock, "bg-amber-50", "text-amber-600")}
          </div>
          {canSetRules && rules && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
              <h3 className="font-semibold text-gray-900">How concessions add up</h3>
              <p className="text-sm text-gray-600 mt-1">The RTE waiver always comes first, then percent concessions in the order below, then fixed amounts.</p>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-4">
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-gray-700">Two percent concessions on one fee</Label>
                  <Select value={rules.concession_mode} onValueChange={(v) => setRules({ ...rules, concession_mode: v as FeeRules["concession_mode"] })}>
                    <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="in_turn">One after another (10% then 20% of ₹1,000 = ₹280)</SelectItem>
                      <SelectItem value="on_gross">Each on the full fee (10% and 20% of ₹1,000 = ₹300)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-gray-700">Order (codes, first to last)</Label>
                  <Input value={rules.concession_order.join(", ")} onChange={(e) => setRules({ ...rules, concession_order: e.target.value.split(",").map((x) => x.trimStart()) })} placeholder={concessions.filter((c) => c.kind === "percent").map((c) => c.code).join(", ") || "e.g., SIBLING, STAFF"} className="h-11 border-gray-200 focus:border-primary font-mono" />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-gray-700">State's RTE amount per child a year (₹)</Label>
                  <Input value={rteCap} onChange={(e) => setRteCap(e.target.value)} placeholder="No limit" inputMode="decimal" className="h-11 border-gray-200 focus:border-primary" />
                </div>
              </div>
              <div className="flex justify-end mt-4">
                <Button onClick={saveRules} disabled={saving} className="bg-primary hover:bg-primary/90">Save Rules</Button>
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-3 mb-6 justify-end">
            {canManage && (
              <Button variant="outline" onClick={() => { setConc({ code: "", name: "", kind: "percent", value: "", kinds: ["tuition"] }); setConcOpen(true); }} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary">
                <Plus className="w-4 h-4" />New Concession Type
              </Button>
            )}
            <Button disabled={!concessions.length} onClick={() => { setReq({ student: null, concession_id: concessions[0]?.id || "", reason: "" }); setReqOpen(true); }} className="flex items-center gap-2 bg-primary hover:bg-primary/90">
              <Plus className="w-4 h-4" />Give a Concession
            </Button>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="p-6 border-b border-gray-100"><h3 className="font-semibold text-gray-900">Concession Types</h3></div>
              <div className="p-4 space-y-2">
                {concessions.map((c) => (
                  <div key={c.id} className="p-3 rounded-xl bg-gray-50">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-gray-900">{c.name}</span>
                      <Badge variant="outline" className="bg-purple-50 border-purple-200 text-purple-700">{c.kind === "percent" ? `${c.value}%` : rupees(c.value)}</Badge>
                    </div>
                    <div className="text-xs text-gray-500 mt-1">On {c.head_kinds.map(label).join(", ")}</div>
                  </div>
                ))}
                {!concessions.length && <p className="text-sm text-gray-500 p-2">No concession types yet</p>}
              </div>
            </div>
            <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-gray-100 bg-gray-50/50">
                    <TableHead className="font-semibold text-gray-900 py-4">Student</TableHead>
                    <TableHead className="font-semibold text-gray-900">Concession</TableHead>
                    <TableHead className="font-semibold text-gray-900">Reason</TableHead>
                    <TableHead className="font-semibold text-gray-900">Status</TableHead>
                    <TableHead className="font-semibold text-gray-900"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {requests.map((r) => (
                    <TableRow key={r.id} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                      <TableCell className="py-4 font-medium text-gray-900">{names[r.student_id] || "Student"}</TableCell>
                      <TableCell>{concName(r.concession_id)}</TableCell>
                      <TableCell className="text-sm text-gray-600 max-w-xs">{r.reason}</TableCell>
                      <TableCell><Badge className={`${INVOICE_TONE[r.status] || ""} border font-medium`}>{label(r.status)}</Badge></TableCell>
                      <TableCell>
                        {r.status === "pending" && (
                          <div className="flex gap-2 justify-end">
                            <Button size="sm" variant="outline" onClick={() => decide(r, true)} className="border-gray-200 hover:border-emerald-500 hover:text-emerald-700">Approve</Button>
                            <Button size="sm" variant="outline" onClick={() => decide(r, false)} className="border-gray-200 hover:border-red-500 hover:text-red-600">Reject</Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                  {!requests.length && (
                    <TableRow><TableCell colSpan={5} className="text-center text-gray-500 py-12">No concessions given yet</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </TabsContent>

        {/* Fee Setup ----------------------------------------------------------------------- */}
        {canManage && (
          <TabsContent value="setup">
            {!year ? (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center text-gray-600">Set up an active academic year first.</div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                  <div className="p-6 border-b border-gray-100 flex items-center justify-between">
                    <h3 className="font-semibold text-gray-900">Fee Heads</h3>
                    <Button size="sm" variant="outline" onClick={() => { setHead({ code: "", name: "", kind: "tuition", one_time: false }); setHeadOpen(true); }} className="flex items-center gap-1 border-gray-200 hover:border-primary hover:text-primary">
                      <Plus className="w-3 h-3" />Add
                    </Button>
                  </div>
                  <div className="p-4 space-y-2">
                    {heads.map((h) => (
                      <div key={h.id} className="flex items-center justify-between p-3 rounded-xl bg-gray-50">
                        <div>
                          <div className="font-medium text-gray-900">{h.name?.en || h.code}</div>
                          <div className="text-xs font-mono text-gray-500">{h.code}</div>
                        </div>
                        <div className="flex gap-1">
                          <Badge variant="outline" className="bg-blue-50 border-blue-200 text-blue-700">{label(h.kind)}</Badge>
                          {h.one_time && <Badge variant="outline" className="bg-orange-50 border-orange-200 text-orange-700">Once</Badge>}
                        </div>
                      </div>
                    ))}
                    {!heads.length && <p className="text-sm text-gray-500 p-2">Add heads such as Tuition, Admission and Transport first.</p>}
                  </div>
                </div>

                <div className="lg:col-span-2 space-y-4">
                  <div className="flex flex-wrap gap-3 justify-end">
                    <Button variant="outline" disabled={saving || !structures.some((s) => s.status === "approved")} onClick={() => runGenerate(true)} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary">
                      <FileText className="w-4 h-4" />{runProgress !== null && !preview ? `Working... ${runProgress}%` : "Issue Invoices"}
                    </Button>
                    <Button disabled={!heads.length} onClick={() => openStructure(null)} className="flex items-center gap-2 bg-primary hover:bg-primary/90">
                      <Plus className="w-4 h-4" />New Fee Structure
                    </Button>
                  </div>
                  {structures.map((s) => (
                    <Card key={s.id} className="border-gray-200 hover:shadow-md transition-shadow">
                      <CardContent className="p-6">
                        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold text-gray-900 text-lg">{s.name}</h3>
                              <Badge className={`${INVOICE_TONE[s.status] || ""} border font-medium`}>{label(s.status)}</Badge>
                            </div>
                            <div className="flex flex-wrap gap-1 mt-2">
                              {s.grade_levels.map((g) => (
                                <Badge key={g} variant="outline" className="bg-blue-50 border-blue-200 text-blue-700">{className(g)}</Badge>
                              ))}
                            </div>
                            <div className="text-sm text-gray-600 mt-3">
                              {s.lines.map((l) => `${headName(l.head_id) || l.code} ${rupees(l.amount)}`).join(" · ")}
                            </div>
                            <div className="text-sm text-gray-500 mt-1">
                              {s.instalments.length} instalment{s.instalments.length === 1 ? "" : "s"}, first due {shortDate(s.instalments[0]?.due_on)}
                              {s.late_fee ? ` · late fee ${rupees(s.late_fee.amount)}${s.late_fee.kind === "per_day" ? " a day" : ""} after ${s.late_fee.grace_days} days` : ""}
                            </div>
                            {s.approval_reference && <div className="text-xs text-gray-500 mt-1">Approved under {s.approval_reference}</div>}
                          </div>
                          <div className="flex flex-col items-end gap-2">
                            <div className="text-2xl font-semibold text-gray-900">{rupees(s.total)}</div>
                            <div className="text-xs text-gray-500">a year</div>
                            <div className="flex gap-2">
                              {s.status === "draft" && (
                                <>
                                  <Button size="sm" variant="outline" onClick={() => openStructure(s)} className="border-gray-200 hover:border-primary hover:text-primary">Edit</Button>
                                  <Button size="sm" onClick={() => { setApproveFor(s); setApprovalRef(""); }} className="bg-primary hover:bg-primary/90">Approve</Button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                  {!structures.length && (
                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center text-gray-600">No fee structure for {year.name} yet.</div>
                  )}
                </div>
              </div>
            )}
          </TabsContent>
        )}
        {canSeeAll && <TabsContent value="refunds">{tab === "refunds" && <RefundsPanel />}</TabsContent>}
        {canSeeAll && <TabsContent value="bank">{tab === "bank" && <BankPanel />}</TabsContent>}
        {canYearEnd && <TabsContent value="yearend">{tab === "yearend" && <YearEndPanel />}</TabsContent>}
        {canSeeAll && <TabsContent value="online">{tab === "online" && <OnlinePanel />}</TabsContent>}
      </Tabs>

      {/* Collect payment -------------------------------------------------------------------- */}
      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center"><Wallet className="w-5 h-5 text-primary" /></div>
              Collect Fee
            </DialogTitle>
            <DialogDescription>{student?.name}: oldest dues are paid first</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Amount (₹) *</Label>
                <Input value={pay.amount} onChange={(e) => setPay((p) => ({ ...p, amount: e.target.value }))} inputMode="decimal" className="h-11 border-gray-200 focus:border-primary font-mono" />
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Mode</Label>
                <Select value={pay.method} onValueChange={(v) => setPay((p) => ({ ...p, method: v }))}>
                  <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                  <SelectContent>{METHODS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            {pay.method !== "cash" && (
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">{pay.method === "cheque" ? "Cheque Number *" : "Transaction Reference *"}</Label>
                <Input value={pay.reference} onChange={(e) => setPay((p) => ({ ...p, reference: e.target.value }))} className="h-11 border-gray-200 focus:border-primary font-mono" />
              </div>
            )}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Paid By</Label>
                <Input value={pay.payer} onChange={(e) => setPay((p) => ({ ...p, payer: e.target.value }))} placeholder="Parent's name" className="h-11 border-gray-200 focus:border-primary" />
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Received On</Label>
                <Input type="date" max={isoToday()} value={pay.on} onChange={(e) => setPay((p) => ({ ...p, on: e.target.value }))} className="h-11 border-gray-200 focus:border-primary" />
              </div>
            </div>
            <div className="flex gap-3 pt-4">
              <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setPayOpen(false)}>Cancel</Button>
              <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={saving} onClick={savePayment}>{saving ? "Saving..." : "Save and Print Receipt"}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Fee head ----------------------------------------------------------------------------- */}
      <Dialog open={headOpen} onOpenChange={setHeadOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center"><Settings2 className="w-5 h-5 text-primary" /></div>
              Add Fee Head
            </DialogTitle>
            <DialogDescription>A kind of fee, such as tuition or transport</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Name *</Label>
                <Input value={head.name} onChange={(e) => setHead((h) => ({ ...h, name: e.target.value, code: h.code || "" }))} placeholder="e.g., Tuition Fee" className="h-11 border-gray-200 focus:border-primary" />
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Code *</Label>
                <Input value={head.code} onChange={(e) => setHead((h) => ({ ...h, code: e.target.value.toUpperCase() }))} placeholder="e.g., TUITION" className="h-11 border-gray-200 focus:border-primary font-mono" />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Kind</Label>
              <Select value={head.kind} onValueChange={(v) => setHead((h) => ({ ...h, kind: v as HeadKind }))}>
                <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                <SelectContent>{KINDS.map((k) => <SelectItem key={k.value} value={k.value}>{k.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <Checkbox checked={head.one_time} onCheckedChange={(v) => setHead((h) => ({ ...h, one_time: v === true }))} />
              Charged once, in the first instalment
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <Checkbox checked={head.refundable} onCheckedChange={(v) => setHead((h) => ({ ...h, refundable: v === true }))} />
              Refundable, like a caution deposit given back on leaving
            </label>
            <div className="flex gap-3 pt-4">
              <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setHeadOpen(false)}>Cancel</Button>
              <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={saving} onClick={saveHead}>Save</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Fee structure ------------------------------------------------------------------------ */}
      <Dialog open={structOpen} onOpenChange={setStructOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center"><Settings2 className="w-5 h-5 text-primary" /></div>
              {editing ? "Edit Fee Structure" : "New Fee Structure"}
            </DialogTitle>
            <DialogDescription>Fees for a group of classes, paid in instalments. It is saved as a draft until approved.</DialogDescription>
          </DialogHeader>
          <div className="space-y-6 mt-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Name *</Label>
              <Input value={draft.name} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} placeholder="e.g., Primary 2026-27" className="h-11 border-gray-200 focus:border-primary" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Classes *</Label>
              <div className="flex flex-wrap gap-2">
                {classes.map((c) => {
                  const on = draft.grades.includes(c.grade_level);
                  return (
                    <button key={c.id} type="button" onClick={() => setDraft((d) => ({ ...d, grades: on ? d.grades.filter((g) => g !== c.grade_level) : [...d.grades, c.grade_level] }))}
                      className={`px-3 py-1.5 rounded-lg border text-sm transition-colors ${on ? "bg-primary text-white border-primary" : "bg-white text-gray-700 border-gray-200 hover:border-primary"}`}>
                      {text(c.name) || `Class ${c.grade_level}`}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium text-gray-700">Fees for the year *</Label>
                <Button size="sm" variant="ghost" onClick={() => setDraft((d) => ({ ...d, lines: [...d.lines, { head_id: heads.find((h) => !d.lines.some((l) => l.head_id === h.id))?.id || "", amount: "" }] }))} className="h-8 text-primary"><Plus className="w-3 h-3 mr-1" />Add head</Button>
              </div>
              {draft.lines.map((l, i) => (
                <div key={i} className="flex gap-2">
                  <Select value={l.head_id} onValueChange={(v) => setDraft((d) => ({ ...d, lines: d.lines.map((x, j) => (j === i ? { ...x, head_id: v } : x)) }))}>
                    <SelectTrigger className="h-11 flex-1 border-gray-200 focus:border-primary"><SelectValue placeholder="Fee head" /></SelectTrigger>
                    <SelectContent>{heads.filter((h) => h.active).map((h) => <SelectItem key={h.id} value={h.id}>{h.name?.en || h.code}</SelectItem>)}</SelectContent>
                  </Select>
                  <Input value={l.amount} onChange={(e) => setDraft((d) => ({ ...d, lines: d.lines.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)) }))} placeholder="₹ a year" inputMode="decimal" className="h-11 w-40 border-gray-200 focus:border-primary font-mono" />
                  <Button variant="ghost" size="sm" onClick={() => setDraft((d) => ({ ...d, lines: d.lines.filter((_, j) => j !== i) }))} className="h-11 px-2 text-gray-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></Button>
                </div>
              ))}
              <div className="text-sm text-gray-600 text-right">Total {rupees(draft.lines.reduce((a, l) => a + (toPaise(l.amount) || 0), 0))} a year</div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium text-gray-700">Instalments *</Label>
                <Select value="" onValueChange={(v) => setDraft((d) => ({ ...d, split: v === "monthly" ? "weight" : "percent", instalments: presetInstalments(v, year?.start_date || "").map((x) => ({ ...x, percent: String(x.percent) })) }))}>
                  <SelectTrigger className="h-8 w-44 border-gray-200 text-sm"><SelectValue placeholder="Use a plan" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="yearly">Once a year</SelectItem>
                    <SelectItem value="half">Twice a year</SelectItem>
                    <SelectItem value="quarterly">Quarterly</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {draft.instalments.map((ins, i) => (
                <div key={i} className="flex gap-2">
                  <Input value={ins.label} onChange={(e) => setDraft((d) => ({ ...d, instalments: d.instalments.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) }))} className="h-10 flex-1 border-gray-200 focus:border-primary" />
                  <Input type="date" value={ins.due_on} onChange={(e) => setDraft((d) => ({ ...d, instalments: d.instalments.map((x, j) => (j === i ? { ...x, due_on: e.target.value } : x)) }))} className="h-10 w-44 border-gray-200 focus:border-primary" />
                  <div className="relative w-24">
                    <Input value={ins.percent} onChange={(e) => setDraft((d) => ({ ...d, instalments: d.instalments.map((x, j) => (j === i ? { ...x, percent: e.target.value } : x)) }))} inputMode="numeric" className={`h-10 ${draft.split === "weight" ? "pr-12" : "pr-7"} border-gray-200 focus:border-primary font-mono`} />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">{draft.split === "weight" ? "share" : "%"}</span>
                  </div>
                </div>
              ))}
              <div className="flex items-center justify-between gap-3">
                <Select value={draft.split} onValueChange={(v) => setDraft((d) => ({ ...d, split: v as "percent" | "weight", instalments: d.instalments.map((x) => ({ ...x, percent: v === "weight" ? "1" : String(Math.floor(100 / Math.max(d.instalments.length, 1))) })) }))}>
                  <SelectTrigger className="h-8 w-52 border-gray-200 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percent">Split by percent</SelectItem>
                    <SelectItem value="weight">Split by shares (equal = 1 each)</SelectItem>
                  </SelectContent>
                </Select>
                {draft.split === "weight" ? (
                  <div className="text-sm text-right text-gray-600">
                    {draft.instalments.length} instalments, {draft.instalments.reduce((a, x) => a + (parseInt(x.percent, 10) || 0), 0)} shares; exact to the paisa
                  </div>
                ) : (
                  <div className={`text-sm text-right ${draft.instalments.reduce((a, x) => a + (parseInt(x.percent, 10) || 0), 0) === 100 ? "text-gray-600" : "text-red-600"}`}>
                    Adds up to {draft.instalments.reduce((a, x) => a + (parseInt(x.percent, 10) || 0), 0)}%
                  </div>
                )}
              </div>
            </div>
            <div className="space-y-3">
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <Checkbox checked={draft.late} onCheckedChange={(v) => setDraft((d) => ({ ...d, late: v === true }))} />
                Charge a late fee
              </label>
              {draft.late && (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-gray-600">After (days)</Label>
                    <Input value={draft.grace} onChange={(e) => setDraft((d) => ({ ...d, grace: e.target.value }))} className="h-10 border-gray-200 font-mono" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-gray-600">Charged</Label>
                    <Select value={draft.lateKind} onValueChange={(v) => setDraft((d) => ({ ...d, lateKind: v as "flat" }))}>
                      <SelectTrigger className="h-10 border-gray-200"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="flat">Once</SelectItem>
                        <SelectItem value="per_day">Each day</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-gray-600">Amount (₹)</Label>
                    <Input value={draft.lateAmount} onChange={(e) => setDraft((d) => ({ ...d, lateAmount: e.target.value }))} className="h-10 border-gray-200 font-mono" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-gray-600">At most (₹)</Label>
                    <Input value={draft.lateCap} onChange={(e) => setDraft((d) => ({ ...d, lateCap: e.target.value }))} className="h-10 border-gray-200 font-mono" />
                  </div>
                </div>
              )}
            </div>
            <div className="flex gap-3 pt-2">
              <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setStructOpen(false)}>Cancel</Button>
              <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={saving} onClick={saveStructure}>{saving ? "Saving..." : "Save Draft"}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Approve structure --------------------------------------------------------------------- */}
      <Dialog open={approveFor !== null} onOpenChange={(o) => !o && setApproveFor(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Approve {approveFor?.name}</DialogTitle>
            <DialogDescription>Once approved the fees can't be changed, and invoices can be issued from it.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Approval Reference *</Label>
              <Input value={approvalRef} onChange={(e) => setApprovalRef(e.target.value)} placeholder="e.g., Fee committee resolution 12/2026" className="h-11 border-gray-200 focus:border-primary" />
            </div>
            <div className="flex gap-3 pt-2">
              <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setApproveFor(null)}>Cancel</Button>
              <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={saving} onClick={approve}>Approve</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Issue invoices preview ----------------------------------------------------------------- */}
      <Dialog open={preview !== null} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Issue Invoices for {year?.name}</DialogTitle>
            <DialogDescription>From every approved fee structure, for the students enrolled now.</DialogDescription>
          </DialogHeader>
          {preview && (
            <div className="space-y-4 mt-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-gray-50"><div className="text-sm text-gray-600">New invoices</div><div className="text-2xl font-semibold text-gray-900">{preview.invoices}</div></div>
                <div className="p-4 rounded-xl bg-gray-50"><div className="text-sm text-gray-600">Amount</div><div className="text-2xl font-semibold text-gray-900">{lakhs(preview.amount)}</div></div>
              </div>
              {preview.already_issued > 0 && <p className="text-sm text-gray-600">{preview.already_issued} were issued before and are left as they are.</p>}
              <div className="flex gap-3 pt-2">
                <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setPreview(null)}>Cancel</Button>
                <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={saving || preview.invoices === 0} onClick={() => runGenerate(false)}>{runProgress !== null ? `Issuing... ${runProgress}%` : `Issue ${preview.invoices} Invoices`}</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Concession type ------------------------------------------------------------------------- */}
      <Dialog open={concOpen} onOpenChange={setConcOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center"><Percent className="w-5 h-5 text-primary" /></div>
              New Concession Type
            </DialogTitle>
            <DialogDescription>Such as a sibling, staff child or merit concession</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Name *</Label>
                <Input value={conc.name} onChange={(e) => setConc((c) => ({ ...c, name: e.target.value }))} placeholder="e.g., Sibling discount" className="h-11 border-gray-200 focus:border-primary" />
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Code *</Label>
                <Input value={conc.code} onChange={(e) => setConc((c) => ({ ...c, code: e.target.value.toUpperCase() }))} placeholder="e.g., SIBLING" className="h-11 border-gray-200 focus:border-primary font-mono" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Type</Label>
                <Select value={conc.kind} onValueChange={(v) => setConc((c) => ({ ...c, kind: v as "percent" }))}>
                  <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percent">Percentage</SelectItem>
                    <SelectItem value="amount">Fixed amount</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">{conc.kind === "percent" ? "Percent *" : "Amount (₹) *"}</Label>
                <Input value={conc.value} onChange={(e) => setConc((c) => ({ ...c, value: e.target.value }))} inputMode="decimal" className="h-11 border-gray-200 focus:border-primary font-mono" />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Applies to *</Label>
              <div className="flex flex-wrap gap-2">
                {KINDS.map((k) => {
                  const on = conc.kinds.includes(k.value);
                  return (
                    <button key={k.value} type="button" onClick={() => setConc((c) => ({ ...c, kinds: on ? c.kinds.filter((x) => x !== k.value) : [...c.kinds, k.value] }))}
                      className={`px-3 py-1.5 rounded-lg border text-sm transition-colors ${on ? "bg-primary text-white border-primary" : "bg-white text-gray-700 border-gray-200 hover:border-primary"}`}>
                      {k.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex gap-3 pt-4">
              <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setConcOpen(false)}>Cancel</Button>
              <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={saving} onClick={saveConcession}>Save</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Give a concession ------------------------------------------------------------------------- */}
      <Dialog open={reqOpen} onOpenChange={setReqOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center"><Percent className="w-5 h-5 text-primary" /></div>
              Give a Concession
            </DialogTitle>
            <DialogDescription>Another staff member approves it before it applies</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            {req.student ? (
              <div className="flex items-center justify-between p-3 rounded-xl bg-gray-50">
                <span className="font-medium text-gray-900">{req.student.name}</span>
                <Button variant="ghost" size="sm" onClick={() => setReq((r) => ({ ...r, student: null }))}>Change</Button>
              </div>
            ) : (
              <StudentPicker onPick={(s) => setReq((r) => ({ ...r, student: s }))} />
            )}
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Concession *</Label>
              <Select value={req.concession_id} onValueChange={(v) => setReq((r) => ({ ...r, concession_id: v }))}>
                <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue placeholder="Select concession" /></SelectTrigger>
                <SelectContent>{concessions.map((c) => <SelectItem key={c.id} value={c.id}>{c.name} ({c.kind === "percent" ? `${c.value}%` : rupees(c.value)})</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Reason *</Label>
              <Input value={req.reason} onChange={(e) => setReq((r) => ({ ...r, reason: e.target.value }))} placeholder="e.g., Elder brother studies in Class 9" className="h-11 border-gray-200 focus:border-primary" />
            </div>
            <div className="flex gap-3 pt-4">
              <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setReqOpen(false)}>Cancel</Button>
              <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={saving} onClick={saveRequest}>Request</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <RefundDialog payment={refunding} onClose={() => setRefunding(null)} onDone={() => { if (student) loadAccount(student); loadToday(); }} />
      <VoidInvoiceDialog invoice={voiding} onClose={() => setVoiding(null)} onDone={refreshCounter} />
      <WaiveLateFeeDialog invoice={waiving} onClose={() => setWaiving(null)} onDone={refreshCounter} />
      <CancelReceiptDialog payment={cancelling} onClose={() => setCancelling(null)} onDone={refreshCounter} />
      <AdHocInvoiceDialog open={adHocOpen} studentId={student?.id || null} studentName={student?.name || ""} yearId={year?.id || null} heads={heads} onClose={() => setAdHocOpen(false)} onDone={refreshCounter} />
    </div>
  );
}
