/**
 * The accounts side of fees, in the same look as the rest of Fee Management:
 * refunds, bank statement matching with gateway checks, year end, and online payments
 * with UPI AutoPay. Each panel is one tab of the Fee Management screen.
 */
import { useState, useEffect, useCallback, useRef } from "react";
import {
  RotateCcw, Upload, CheckCircle2, AlertTriangle, HelpCircle, Landmark, CalendarRange, Download,
  CreditCard, Repeat, ShieldCheck, PlayCircle, XCircle, FileText, Wallet,
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Badge } from "./ui/badge";
import { Card, CardContent } from "./ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Label } from "./ui/label";
import { Checkbox } from "./ui/checkbox";
import { Textarea } from "./ui/textarea";
import { toast } from "sonner@2.0.3";
import {
  refundPayment, listRefunds, matchBankStatement, clearCheque, listReconIssues, runReconcile, resolveReconIssue,
  carryForward, rteClaim, gatewayAccounts, saveGatewayAccount, listMandates, cancelMandate, runAutopay, saveCsv,
  rupees, rupeesInput, toPaise, voidInvoice, cancelReceipt, adHocInvoice, listHeads, waiveLateFee, listLateFeeWaivers,
  schoolToday, type Payment, type Refund, type StatementMatch, type ReconIssue, type CarryForward, type GatewayAccount,
  type Mandate, type AutopayRun, type Invoice, type FeeHead, type LateFeeWaiver,
} from "../lib/api/fees";
import { listStudents } from "../lib/api/people";
import { listYears, type Year } from "../lib/api/academic";
import { errorMessage } from "../lib/api/client";
import { canDo } from "../lib/api/session";
import { DataLoader } from "./LoadingScreen";

const label = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
const isoToday = schoolToday;
const shortDate = (s: string) => new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

const TONE: Record<string, string> = {
  done: "bg-emerald-50 text-emerald-700 border-emerald-200",
  matched: "bg-emerald-50 text-emerald-700 border-emerald-200",
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  recorded: "bg-emerald-50 text-emerald-700 border-emerald-200",
  cleared: "bg-emerald-50 text-emerald-700 border-emerald-200",
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  likely: "bg-blue-50 text-blue-700 border-blue-200",
  failed: "bg-red-50 text-red-700 border-red-200",
  unmatched: "bg-red-50 text-red-700 border-red-200",
  cancelled: "bg-slate-50 text-slate-700 border-slate-200",
};

function Stat({ title, value, Icon, bg, fg }: { title: string; value: string; Icon: typeof Wallet; bg: string; fg: string }) {
  return (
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
}

function Tag({ status }: { status: string }) {
  return <Badge className={`${TONE[status] || "bg-slate-50 text-slate-700 border-slate-200"} border font-medium`}>{label(status)}</Badge>;
}

/** Student names for the ids a panel shows, loaded once. */
function useNames(): Record<string, string> {
  const [names, setNames] = useState<Record<string, string>>({});
  useEffect(() => {
    listStudents().then((rows) => setNames(Object.fromEntries(rows.map((r) => [r.id, r.name])))).catch(() => {});
  }, []);
  return names;
}

// Refund dialog, used from a student's payments ------------------------------------------------

export function RefundDialog({ payment, onClose, onDone }: { payment: Payment | null; onClose: () => void; onDone: () => void }) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [headId, setHeadId] = useState("");
  const [deposits, setDeposits] = useState<FeeHead[]>([]);
  const [saving, setSaving] = useState(false);
  const left = payment ? payment.amount - payment.refunded : 0;
  useEffect(() => { setAmount(payment ? rupeesInput(left) : ""); setReason(""); setHeadId(""); }, [payment, left]);
  useEffect(() => {
    if (!payment) return;
    listHeads().then((h) => setDeposits(h.filter((x) => x.refundable))).catch(() => setDeposits([]));
  }, [payment]);
  const paise = toPaise(amount);
  const ok = payment && paise > 0 && paise <= left && reason.trim().length >= 3;
  const submit = async () => {
    if (!payment || !ok) return;
    setSaving(true);
    try {
      const r = await refundPayment(payment.id, paise, reason.trim(), headId || null);
      toast.success(r.status === "pending" ? `Refund of ${rupees(paise)} sent to the gateway` : `Refund of ${rupees(paise)} recorded`);
      onDone();
      onClose();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to refund"));
    } finally {
      setSaving(false);
    }
  };
  const headName = (h: FeeHead) => h.name?.en || h.code;
  return (
    <Dialog open={!!payment} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold text-gray-900">Refund {payment?.receipt_number}</DialogTitle>
          <DialogDescription>
            {headId
              ? "The deposit goes back to the parent. It was owed and paid, so no other dues open again."
              : payment?.method === "online"
                ? "The money goes back through the payment gateway to the parent's account."
                : `Give the money back by ${payment ? label(payment.method).toLowerCase() : "the same way"}. The dues it paid open again.`}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="p-4 rounded-xl bg-gray-50 flex justify-between text-sm">
            <span className="text-gray-600">Can be refunded</span>
            <span className="font-semibold text-gray-900">{rupees(left)}</span>
          </div>
          {deposits.length > 0 && (
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">What is given back</Label>
              <Select value={headId || "dues"} onValueChange={(v) => setHeadId(v === "dues" ? "" : v)}>
                <SelectTrigger className="h-11 border-gray-200"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="dues">Money paid (the dues it paid open again)</SelectItem>
                  {deposits.map((h) => <SelectItem key={h.id} value={h.id}>{headName(h)} (refundable)</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-2">
            <Label className="text-sm font-medium text-gray-700">Amount (₹)</Label>
            <Input value={amount} onChange={(e) => setAmount(e.target.value)} className="h-11 border-gray-200 focus:border-primary" inputMode="decimal" />
            {paise > left && <p className="text-xs text-red-600">That's more than is left of this payment</p>}
          </div>
          <div className="space-y-2">
            <Label className="text-sm font-medium text-gray-700">Reason</Label>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example, paid twice, or left the school" className="border-gray-200 focus:border-primary" />
          </div>
          <div className="flex gap-3 pt-2">
            <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={onClose}>Cancel</Button>
            <Button className="flex-1 h-11 bg-red-600 hover:bg-red-700 text-white" disabled={!ok || saving} onClick={submit}>
              Refund {ok ? rupees(paise) : ""}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Waiving a late fee ------------------------------------------------------------------------

/** Take late fee off an invoice, with the reason. It is kept, with who did it, in the list of
 * waivers. "Stop any more" means no more late fee builds up on the invoice. */
export function WaiveLateFeeDialog({ invoice, onClose, onDone }: { invoice: Invoice | null; onClose: () => void; onDone: () => void }) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [stop, setStop] = useState(false);
  const [saving, setSaving] = useState(false);
  const charged = invoice?.late_fee || 0;
  useEffect(() => { setAmount(invoice ? rupeesInput(invoice.late_fee) : ""); setReason(""); setStop(false); }, [invoice]);
  const paise = toPaise(amount);
  const ok = !!invoice && paise >= 0 && paise <= charged && (paise > 0 || stop) && reason.trim().length >= 5;
  const submit = async () => {
    if (!invoice || !ok) return;
    setSaving(true);
    try {
      await waiveLateFee(invoice.id, { reason: reason.trim(), amount: paise, stop_further: stop });
      toast.success(paise ? `Late fee of ${rupees(paise)} waived on ${invoice.number}` : `No more late fee on ${invoice.number}`);
      onDone();
      onClose();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to waive the late fee"));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog open={!!invoice} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold text-gray-900">Waive late fee on {invoice?.number}</DialogTitle>
          <DialogDescription>The waiver is kept with your name and the reason, and shows in the list of waivers.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="p-4 rounded-xl bg-gray-50 flex justify-between text-sm">
            <span className="text-gray-600">Late fee charged</span>
            <span className="font-semibold text-gray-900">{rupees(charged)}</span>
          </div>
          <div className="space-y-2">
            <Label className="text-sm font-medium text-gray-700">Amount to waive (₹)</Label>
            <Input value={amount} onChange={(e) => setAmount(e.target.value)} className="h-11 border-gray-200 focus:border-primary" inputMode="decimal" />
            {paise > charged && <p className="text-xs text-red-600">That's more than the late fee on this invoice</p>}
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <Checkbox checked={stop} onCheckedChange={(v) => setStop(v === true)} />
            Stop any more late fee on this invoice
          </label>
          <div className="space-y-2">
            <Label className="text-sm font-medium text-gray-700">Reason</Label>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example, the bank was shut on the due date" className="border-gray-200 focus:border-primary" />
          </div>
          <div className="flex gap-3 pt-2">
            <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={onClose}>Cancel</Button>
            <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={!ok || saving} onClick={submit}>
              {paise ? `Waive ${rupees(paise)}` : "Stop late fee"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Every late fee waived by hand, newest last: which invoice, how much, why. */
export function WaiversPanel() {
  const names = useNames();
  const [rows, setRows] = useState<LateFeeWaiver[] | null>(null);
  useEffect(() => {
    listLateFeeWaivers().then(setRows).catch((e) => { setRows([]); toast.error(errorMessage(e, "Failed to load late fee waivers")); });
  }, []);
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden mt-6">
      <div className="p-6 border-b border-gray-100"><h3 className="font-semibold text-gray-900">Late Fee Waivers</h3></div>
      {rows === null ? <DataLoader /> : (
        <Table>
          <TableHeader>
            <TableRow className="border-b border-gray-100 bg-gray-50/50">
              <TableHead className="font-semibold text-gray-900 py-4">Date</TableHead>
              <TableHead className="font-semibold text-gray-900">Student</TableHead>
              <TableHead className="font-semibold text-gray-900">Invoice</TableHead>
              <TableHead className="font-semibold text-gray-900">Waived</TableHead>
              <TableHead className="font-semibold text-gray-900">Reason</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((w) => (
              <TableRow key={w.id} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                <TableCell className="py-4 text-gray-700">{shortDate(w.on)}</TableCell>
                <TableCell className="font-medium text-gray-900">{names[w.student_id] || "Student"}</TableCell>
                <TableCell className="font-mono text-xs text-gray-600">{w.invoice_number || "-"}</TableCell>
                <TableCell className="text-gray-900">{rupees(w.amount)}{w.stop_further ? " · no more late fee" : ""}</TableCell>
                <TableCell className="text-sm text-gray-600 max-w-xs">{w.reason}</TableCell>
              </TableRow>
            ))}
            {!rows.length && <TableRow><TableCell colSpan={5} className="text-center text-gray-500 py-12">No late fee waived yet</TableCell></TableRow>}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

// Voiding an invoice ------------------------------------------------------------------------

/** Void an invoice raised in error. What was paid on it must move to the pupil's credit. */
export function VoidInvoiceDialog({ invoice, onClose, onDone }: { invoice: Invoice | null; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [move, setMove] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => { setReason(""); setMove(false); }, [invoice]);
  const paid = invoice?.paid || 0;
  const ok = !!invoice && reason.trim().length >= 3 && (paid === 0 || move);
  const submit = async () => {
    if (!invoice || !ok) return;
    setSaving(true);
    try {
      await voidInvoice(invoice.id, reason.trim(), move);
      toast.success(paid ? `${invoice.number} voided; ${rupees(paid)} kept as credit for other dues` : `${invoice.number} voided`);
      onDone();
      onClose();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to void the invoice"));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog open={!!invoice} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold text-gray-900">Void {invoice?.number}</DialogTitle>
          <DialogDescription>
            The invoice stays on record marked Voided, and no longer counts in dues, defaulters or the TC check.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="p-4 rounded-xl bg-gray-50 space-y-1 text-sm">
            <div className="flex justify-between"><span className="text-gray-600">{invoice?.label}</span><span className="font-semibold text-gray-900">{rupees(invoice ? invoice.gross - invoice.concession + invoice.late_fee : 0)}</span></div>
            {paid > 0 && <div className="flex justify-between"><span className="text-gray-600">Paid on it</span><span className="font-semibold text-gray-900">{rupees(paid)}</span></div>}
          </div>
          {paid > 0 && (
            <label className="flex items-start gap-3 p-3 rounded-xl border border-amber-200 bg-amber-50 text-sm text-amber-800 cursor-pointer">
              <Checkbox className="mt-0.5" checked={move} onCheckedChange={(v) => setMove(v === true)} />
              <span>Keep the {rupees(paid)} paid on it as the pupil's credit; it pays their other dues. To give it back instead, refund the receipt first.</span>
            </label>
          )}
          <div className="space-y-2">
            <Label className="text-sm font-medium text-gray-700">Reason *</Label>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example, billed twice, or wrong class" className="border-gray-200 focus:border-primary" />
          </div>
          <div className="flex gap-3 pt-2">
            <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={onClose}>Cancel</Button>
            <Button className="flex-1 h-11 bg-red-600 hover:bg-red-700 text-white" disabled={!ok || saving} onClick={submit}>Void Invoice</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Cancelling a receipt -----------------------------------------------------------------------

/** Cancel a receipt entered by mistake. No money goes out; with two people set, this asks. */
export function CancelReceiptDialog({ payment, onClose, onDone }: { payment: Payment | null; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => { setReason(""); }, [payment]);
  const ok = !!payment && reason.trim().length >= 3;
  const submit = async () => {
    if (!payment || !ok) return;
    setSaving(true);
    try {
      const p = await cancelReceipt(payment.id, reason.trim());
      toast.success(p.status === "cancelled" ? `Receipt ${p.receipt_number} cancelled` : `Asked to cancel ${p.receipt_number}; someone else approves it`);
      onDone();
      onClose();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to cancel the receipt"));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog open={!!payment} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold text-gray-900">Cancel Receipt {payment?.receipt_number}</DialogTitle>
          <DialogDescription>
            For a receipt entered by mistake. What it paid becomes due again and no money is paid out; the receipt number stays on record as Cancelled. Where the school asks for it, a second person approves.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="p-4 rounded-xl bg-gray-50 flex justify-between text-sm">
            <span className="text-gray-600">{payment ? `${shortDate(payment.received_on)} · ${label(payment.method)}` : ""}</span>
            <span className="font-semibold text-gray-900">{rupees(payment?.amount || 0)}</span>
          </div>
          <div className="space-y-2">
            <Label className="text-sm font-medium text-gray-700">Reason *</Label>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example, entered twice, or entered for the wrong pupil" className="border-gray-200 focus:border-primary" />
          </div>
          <div className="flex gap-3 pt-2">
            <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={onClose}>Keep Receipt</Button>
            <Button className="flex-1 h-11 bg-red-600 hover:bg-red-700 text-white" disabled={!ok || saving} onClick={submit}>Cancel Receipt</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Raising an invoice by hand -----------------------------------------------------------------

/** One invoice for one pupil: a late admission fee, a lost book, a trip. */
export function AdHocInvoiceDialog({ open, studentId, studentName, yearId, heads, onClose, onDone }: {
  open: boolean; studentId: string | null; studentName: string; yearId: string | null; heads: FeeHead[]; onClose: () => void; onDone: () => void;
}) {
  const [form, setForm] = useState({ head_id: "", amount: "", due_on: isoToday(), reason: "", label: "" });
  const [saving, setSaving] = useState(false);
  const live = heads.filter((h) => h.active);
  useEffect(() => { if (open) setForm({ head_id: live[0]?.id || "", amount: "", due_on: isoToday(), reason: "", label: "" }); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const paise = toPaise(form.amount);
  const ok = !!studentId && !!yearId && !!form.head_id && paise > 0 && !!form.due_on && form.reason.trim().length >= 3;
  const submit = async () => {
    if (!ok || !studentId || !yearId) return;
    setSaving(true);
    try {
      const inv = await adHocInvoice({ student_id: studentId, year_id: yearId, head_id: form.head_id, amount: paise, due_on: form.due_on, reason: form.reason.trim(), label: form.label.trim() || null });
      toast.success(`Invoice ${inv.number} raised for ${rupees(paise)}`);
      onDone();
      onClose();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to raise the invoice"));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold text-gray-900">Raise an Invoice</DialogTitle>
          <DialogDescription>{studentName}: one invoice outside the fee structure, with the reason kept on it</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Fee Head *</Label>
              <Select value={form.head_id} onValueChange={(v) => setForm((f) => ({ ...f, head_id: v }))}>
                <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue placeholder="Select head" /></SelectTrigger>
                <SelectContent>{live.map((h) => <SelectItem key={h.id} value={h.id}>{h.name?.en || h.code}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Amount (₹) *</Label>
              <Input value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} inputMode="decimal" className="h-11 border-gray-200 focus:border-primary font-mono" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Due On *</Label>
              <Input type="date" value={form.due_on} onChange={(e) => setForm((f) => ({ ...f, due_on: e.target.value }))} className="h-11 border-gray-200 focus:border-primary" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Shown As</Label>
              <Input value={form.label} onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))} placeholder="e.g., Library book" className="h-11 border-gray-200 focus:border-primary" />
            </div>
          </div>
          <div className="space-y-2">
            <Label className="text-sm font-medium text-gray-700">Reason *</Label>
            <Textarea value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} placeholder="For example, admitted late, admission fee agreed by the principal" className="border-gray-200 focus:border-primary" />
          </div>
          <div className="flex gap-3 pt-2">
            <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={onClose}>Cancel</Button>
            <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={!ok || saving} onClick={submit}>Raise Invoice</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Refunds tab -------------------------------------------------------------------------------

export function RefundsPanel() {
  const names = useNames();
  const [rows, setRows] = useState<Refund[] | null>(null);
  useEffect(() => {
    listRefunds().then((r) => setRows(r.reverse())).catch((e) => { setRows([]); toast.error(errorMessage(e, "Failed to load refunds")); });
  }, []);
  if (!rows) return <DataLoader />;
  const total = rows.filter((r) => r.status !== "failed").reduce((a, r) => a + r.amount, 0);
  const pending = rows.filter((r) => r.status === "pending").length;
  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Stat title="Refunds" value={String(rows.length)} Icon={RotateCcw} bg="bg-blue-50" fg="text-blue-600" />
        <Stat title="Money Refunded" value={rupees(total)} Icon={Wallet} bg="bg-amber-50" fg="text-amber-600" />
        <Stat title="Waiting on Gateway" value={String(pending)} Icon={AlertTriangle} bg="bg-red-50" fg="text-red-600" />
      </div>
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="p-6 border-b border-gray-100">
          <h3 className="font-semibold text-gray-900">Refunds given</h3>
          <p className="text-sm text-gray-500 mt-1">To refund, open the student in Collect and use Refund on the payment.</p>
        </div>
        <Table>
          <TableHeader>
            <TableRow className="border-b border-gray-100 bg-gray-50/50">
              <TableHead className="font-semibold text-gray-900 py-4">Receipt</TableHead>
              <TableHead className="font-semibold text-gray-900">Student</TableHead>
              <TableHead className="font-semibold text-gray-900">Reason</TableHead>
              <TableHead className="font-semibold text-gray-900">Way</TableHead>
              <TableHead className="font-semibold text-gray-900">Amount</TableHead>
              <TableHead className="font-semibold text-gray-900">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                <TableCell className="py-4 font-mono text-sm">{r.receipt_number}</TableCell>
                <TableCell className="font-medium text-gray-900">{(r.student_id && names[r.student_id]) || "-"}</TableCell>
                <TableCell className="text-gray-700">{r.reason}</TableCell>
                <TableCell className="text-gray-700">{label(r.method)}</TableCell>
                <TableCell className="font-semibold text-gray-900">{rupees(r.amount)}</TableCell>
                <TableCell><Tag status={r.status} /></TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && <TableRow><TableCell colSpan={6} className="text-center text-gray-500 py-12">No refunds yet</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
    </>
  );
}

// Bank matching tab -------------------------------------------------------------------------

export function BankPanel() {
  const names = useNames();
  const file = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<StatementMatch | null>(null);
  const [busy, setBusy] = useState(false);
  const [cleared, setCleared] = useState<Set<string>>(new Set());
  const [issues, setIssues] = useState<ReconIssue[]>([]);
  const [day, setDay] = useState(isoToday());
  const [fixing, setFixing] = useState<ReconIssue | null>(null);
  const [note, setNote] = useState("");
  const canRefund = canDo("fees.payment.refund");
  const canClear = canDo("fees.payment.collect");

  const loadIssues = useCallback(() => {
    listReconIssues(true).then(setIssues).catch(() => setIssues([]));
  }, []);
  useEffect(loadIssues, [loadIssues]);

  const pick = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 1024 * 1024) { toast.error("The statement is over 1 MB"); return; }
    if (!/\.csv$/i.test(f.name) && f.type !== "text/csv") { toast.error("Save the statement as CSV from your bank's site, then upload it"); return; }
    setBusy(true);
    try {
      setResult(await matchBankStatement(f));
      setCleared(new Set());
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't read the statement"));
    } finally {
      setBusy(false);
      if (file.current) file.current.value = "";
    }
  };

  const clear = async (id: string) => {
    try {
      await clearCheque(id);
      setCleared((s) => new Set(s).add(id));
      toast.success("Cheque marked as cleared");
    } catch (e) {
      toast.error(errorMessage(e, "Failed to clear the cheque"));
    }
  };

  const checkGateway = async () => {
    setBusy(true);
    try {
      await runReconcile(day);
      loadIssues();
      toast.success(`Gateway payments for ${shortDate(day)} checked`);
    } catch (e) {
      toast.error(errorMessage(e, "Failed to check the gateway"));
    } finally {
      setBusy(false);
    }
  };

  const resolve = async () => {
    if (!fixing || note.trim().length < 3) return;
    try {
      await resolveReconIssue(fixing.id, note.trim());
      setFixing(null);
      setNote("");
      loadIssues();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to save"));
    }
  };

  const ICON = { matched: CheckCircle2, likely: HelpCircle, unmatched: AlertTriangle } as const;

  return (
    <>
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6 flex flex-col lg:flex-row gap-4 lg:items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center"><Landmark className="w-6 h-6 text-blue-600" /></div>
          <div>
            <h3 className="font-semibold text-gray-900">Match a bank statement</h3>
            <p className="text-sm text-gray-500 mt-1">Upload the CSV from your bank. Each deposit is paired with a receipt; nothing changes until you clear a cheque.</p>
          </div>
        </div>
        <input ref={file} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
        <Button onClick={() => file.current?.click()} disabled={busy} className="flex items-center gap-2 bg-primary hover:bg-primary/90">
          <Upload className="w-4 h-4" />
          Upload Statement
        </Button>
      </div>

      {busy && !result && <DataLoader />}
      {result && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <Stat title="Money In" value={rupees(result.money_in)} Icon={Wallet} bg="bg-blue-50" fg="text-blue-600" />
            <Stat title="Matched" value={String(result.matched)} Icon={CheckCircle2} bg="bg-emerald-50" fg="text-emerald-600" />
            <Stat title="Probably" value={String(result.likely)} Icon={HelpCircle} bg="bg-amber-50" fg="text-amber-600" />
            <Stat title="Not Found" value={String(result.unmatched)} Icon={AlertTriangle} bg="bg-red-50" fg="text-red-600" />
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden mb-6">
            <div className="p-6 border-b border-gray-100">
              <h3 className="font-semibold text-gray-900">Deposits from {shortDate(result.from)} to {shortDate(result.to)}</h3>
            </div>
            <Table>
              <TableHeader>
                <TableRow className="border-b border-gray-100 bg-gray-50/50">
                  <TableHead className="font-semibold text-gray-900 py-4">Date</TableHead>
                  <TableHead className="font-semibold text-gray-900">Bank's Description</TableHead>
                  <TableHead className="font-semibold text-gray-900">Amount</TableHead>
                  <TableHead className="font-semibold text-gray-900">Receipt</TableHead>
                  <TableHead className="font-semibold text-gray-900">Result</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.lines.map((ln) => {
                  const Icon = ICON[ln.result];
                  const p = ln.payment;
                  return (
                    <TableRow key={ln.row} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                      <TableCell className="py-4 text-gray-700">{shortDate(ln.on)}</TableCell>
                      <TableCell>
                        <div className="text-gray-900">{ln.text || "-"}</div>
                        {ln.ref && <div className="text-xs font-mono text-gray-500">{ln.ref}</div>}
                      </TableCell>
                      <TableCell className="font-semibold text-gray-900">{rupees(ln.amount)}</TableCell>
                      <TableCell>
                        {p ? (
                          <>
                            <div className="font-mono text-sm">{p.receipt_number}</div>
                            <div className="text-xs text-gray-500">{names[p.student_id] || ""} · {label(p.method)}{p.reference ? ` ${p.reference}` : ""}</div>
                          </>
                        ) : <span className="text-gray-400">-</span>}
                      </TableCell>
                      <TableCell>
                        <span className="flex items-center gap-2"><Icon className="w-4 h-4 text-gray-500" /><Tag status={ln.result} /></span>
                      </TableCell>
                      <TableCell className="text-right">
                        {ln.can_clear && p && canClear && (
                          cleared.has(p.id)
                            ? <Tag status="cleared" />
                            : <Button size="sm" variant="outline" onClick={() => clear(p.id)} className="flex items-center gap-1 border-gray-200 hover:border-emerald-500 hover:text-emerald-700"><CheckCircle2 className="w-3 h-3" />Clear Cheque</Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
                {result.lines.length === 0 && <TableRow><TableCell colSpan={6} className="text-center text-gray-500 py-12">No deposits in this statement</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
          {result.receipts_not_in_statement.length > 0 && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden mb-6">
              <div className="p-6 border-b border-gray-100">
                <h3 className="font-semibold text-gray-900">Receipts the bank doesn't show</h3>
                <p className="text-sm text-gray-500 mt-1">Cheque, UPI and card receipts in these dates that no deposit matched.</p>
              </div>
              <Table>
                <TableBody>
                  {result.receipts_not_in_statement.map((p) => p && (
                    <TableRow key={p.id} className="border-b border-gray-50">
                      <TableCell className="py-4 font-mono text-sm">{p.receipt_number}</TableCell>
                      <TableCell>{names[p.student_id] || "-"}</TableCell>
                      <TableCell className="text-gray-700">{shortDate(p.received_on)} · {label(p.method)}{p.reference ? ` ${p.reference}` : ""}</TableCell>
                      <TableCell className="font-semibold">{rupees(p.amount)}</TableCell>
                      <TableCell><Tag status={p.status} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="p-6 border-b border-gray-100 flex flex-col lg:flex-row gap-4 lg:items-center justify-between">
          <div>
            <h3 className="font-semibold text-gray-900">Online payment checks</h3>
            <p className="text-sm text-gray-500 mt-1">The gateway's payments for a day against our receipts. It runs every night; run it here for one day.</p>
          </div>
          {canRefund && (
            <div className="flex items-center gap-3">
              <Input type="date" value={day} max={isoToday()} onChange={(e) => setDay(e.target.value)} className="h-11 w-44 border-gray-200" />
              <Button variant="outline" disabled={busy} onClick={checkGateway} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary">
                <PlayCircle className="w-4 h-4" />Check Day
              </Button>
            </div>
          )}
        </div>
        <Table>
          <TableBody>
            {issues.map((i) => (
              <TableRow key={i.id} className="border-b border-gray-50">
                <TableCell className="py-4 text-gray-700">{shortDate(i.on_date)}</TableCell>
                <TableCell className="font-medium text-gray-900">{ISSUE[i.kind] || label(i.kind)}</TableCell>
                <TableCell className="text-right">
                  {canRefund && <Button size="sm" variant="outline" onClick={() => setFixing(i)} className="border-gray-200 hover:border-primary hover:text-primary">Mark Sorted</Button>}
                </TableCell>
              </TableRow>
            ))}
            {issues.length === 0 && <TableRow><TableCell colSpan={3} className="text-center text-gray-500 py-10">Nothing to look into</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>

      <Dialog open={!!fixing} onOpenChange={(o) => !o && setFixing(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold text-gray-900">{fixing ? ISSUE[fixing.kind] || label(fixing.kind) : ""}</DialogTitle>
            <DialogDescription>Write down what you found and did, for the record.</DialogDescription>
          </DialogHeader>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} className="border-gray-200 focus:border-primary" />
          <div className="flex gap-3 pt-2">
            <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setFixing(null)}>Cancel</Button>
            <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={note.trim().length < 3} onClick={resolve}>Save</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

const ISSUE: Record<string, string> = {
  unknown_order: "A gateway payment we have no order for",
  amount_mismatch: "Paid a different amount than the order",
  paid_twice: "One order paid twice",
  missed_webhook: "Receipt made late: the gateway's message was missed",
  not_at_gateway: "A receipt the gateway doesn't list",
  refund_failed: "A refund the gateway couldn't send",
  bad_payment: "A gateway payment that couldn't be read",
};

// Year end tab ------------------------------------------------------------------------------

export function YearEndPanel() {
  const [years, setYears] = useState<Year[] | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [preview, setPreview] = useState<CarryForward | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [rteYear, setRteYear] = useState("");
  const [rte, setRte] = useState<{ header: string[]; rows: string[][]; csv: string } | null>(null);
  const canCarry = canDo("fees.invoice.generate");
  const canReport = canDo("fees.report.read");

  useEffect(() => {
    listYears().then((ys) => {
      const sorted = [...ys].sort((a, b) => a.start_date.localeCompare(b.start_date));
      setYears(sorted);
      const active = sorted.findIndex((y) => y.status === "active");
      if (active >= 0) {
        setFrom(sorted[active].id);
        setRteYear(sorted[active].id);
        if (sorted[active + 1]) setTo(sorted[active + 1].id);
      }
    }).catch((e) => { setYears([]); toast.error(errorMessage(e, "Failed to load years")); });
  }, []);

  useEffect(() => { setPreview(null); }, [from, to]);

  const run = async (dry: boolean) => {
    try {
      const r = await carryForward(from, to, dry);
      setPreview(r);
      if (!dry) {
        toast.success(`${r.invoices} unpaid dues of ${r.students} students moved to the new year`);
        setConfirm(false);
      }
    } catch (e) {
      toast.error(errorMessage(e, "Failed to carry dues forward"));
    }
  };

  const loadRte = async () => {
    try {
      setRte(await rteClaim(rteYear));
    } catch (e) {
      toast.error(errorMessage(e, "Failed to make the RTE claim"));
    }
  };

  if (!years) return <DataLoader />;
  const later = years.filter((y) => from && y.start_date > (years.find((x) => x.id === from)?.start_date || ""));
  const name = (id: string) => years.find((y) => y.id === id)?.name || "";
  const waivedCol = rte ? rte.header.length - 1 : -1;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {canCarry && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-12 h-12 bg-amber-50 rounded-xl flex items-center justify-center"><CalendarRange className="w-6 h-6 text-amber-600" /></div>
            <div>
              <h3 className="font-semibold text-gray-900">Carry unpaid dues forward</h3>
              <p className="text-sm text-gray-500 mt-1">At year end, move what is still unpaid into the new year so it shows with the new fees.</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">From year</Label>
              <Select value={from} onValueChange={(v) => { setFrom(v); setTo(""); }}>
                <SelectTrigger className="h-11 border-gray-200"><SelectValue placeholder="Pick a year" /></SelectTrigger>
                <SelectContent>{years.map((y) => <SelectItem key={y.id} value={y.id}>{y.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Into year</Label>
              <Select value={to} onValueChange={setTo}>
                <SelectTrigger className="h-11 border-gray-200"><SelectValue placeholder={later.length ? "Pick a year" : "Add the next year first"} /></SelectTrigger>
                <SelectContent>{later.map((y) => <SelectItem key={y.id} value={y.id}>{y.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          {preview && (
            <div className="grid grid-cols-3 gap-3 mb-4">
              <div className="p-4 rounded-xl bg-gray-50"><div className="text-sm text-gray-600">Students</div><div className="text-xl font-semibold text-gray-900">{preview.students}</div></div>
              <div className="p-4 rounded-xl bg-gray-50"><div className="text-sm text-gray-600">Unpaid dues</div><div className="text-xl font-semibold text-gray-900">{preview.invoices}</div></div>
              <div className="p-4 rounded-xl bg-gray-50"><div className="text-sm text-gray-600">Amount</div><div className="text-xl font-semibold text-gray-900">{rupees(preview.amount)}</div></div>
              {preview.already_carried > 0 && <p className="col-span-3 text-sm text-gray-500">{preview.already_carried} dues were already moved earlier.</p>}
            </div>
          )}
          <div className="flex gap-3">
            <Button variant="outline" disabled={!from || !to} onClick={() => run(true)} className="flex-1 h-11 border-gray-200 hover:border-primary hover:text-primary">Count Dues</Button>
            <Button disabled={!preview || preview.invoices === 0} onClick={() => setConfirm(true)} className="flex-1 h-11 bg-primary hover:bg-primary/90">Carry Forward</Button>
          </div>
        </div>
      )}

      {canReport && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center"><FileText className="w-6 h-6 text-emerald-600" /></div>
            <div>
              <h3 className="font-semibold text-gray-900">RTE reimbursement claim</h3>
              <p className="text-sm text-gray-500 mt-1">Fees waived for RTE seats in a year, by student and fee head, for the state's claim form.</p>
            </div>
          </div>
          <div className="flex gap-3 mb-4">
            <Select value={rteYear} onValueChange={(v) => { setRteYear(v); setRte(null); }}>
              <SelectTrigger className="h-11 border-gray-200 flex-1"><SelectValue placeholder="Pick a year" /></SelectTrigger>
              <SelectContent>{years.map((y) => <SelectItem key={y.id} value={y.id}>{y.name}</SelectItem>)}</SelectContent>
            </Select>
            <Button variant="outline" disabled={!rteYear} onClick={loadRte} className="h-11 border-gray-200 hover:border-primary hover:text-primary">Make Claim</Button>
          </div>
          {rte && (
            <>
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="p-4 rounded-xl bg-gray-50"><div className="text-sm text-gray-600">RTE students</div><div className="text-xl font-semibold text-gray-900">{Math.max(rte.rows.length - 1, 0)}</div></div>
                <div className="p-4 rounded-xl bg-gray-50"><div className="text-sm text-gray-600">Waived</div><div className="text-xl font-semibold text-gray-900">{rupees((parseFloat(rte.rows[rte.rows.length - 1]?.[waivedCol] || "0") || 0) * 100)}</div></div>
              </div>
              <Button variant="outline" onClick={() => saveCsv(rte.csv, `rte-claim-${name(rteYear)}.csv`)} className="w-full h-11 flex items-center justify-center gap-2 border-gray-200 hover:border-primary hover:text-primary">
                <Download className="w-4 h-4" />Download CSV
              </Button>
              <p className="text-xs text-gray-500 mt-3">The school signs and sends the claim to the state itself.</p>
            </>
          )}
        </div>
      )}

      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold text-gray-900">Move {preview?.invoices} unpaid dues into {name(to)}?</DialogTitle>
            <DialogDescription>{preview ? `${rupees(preview.amount)} for ${preview.students} students moves from ${name(from)}. Payments taken later still settle them.` : ""}</DialogDescription>
          </DialogHeader>
          <div className="flex gap-3 pt-2">
            <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setConfirm(false)}>Cancel</Button>
            <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" onClick={() => run(false)}>Carry Forward</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Online payments and AutoPay tab -------------------------------------------------------------

export function OnlinePanel() {
  const names = useNames();
  const canGateway = canDo("fees.gateway.manage");
  const [accounts, setAccounts] = useState<GatewayAccount[] | null>(null);
  const [mandates, setMandates] = useState<Mandate[]>([]);
  const [setupOpen, setSetupOpen] = useState(false);
  const [keys, setKeys] = useState({ provider: "razorpay" as "razorpay" | "fake", key_id: "", key_secret: "", webhook_secret: "" });
  const [hook, setHook] = useState("");
  const [day, setDay] = useState(isoToday());
  const [run, setRun] = useState<AutopayRun | null>(null);
  const [stop, setStop] = useState<Mandate | null>(null);

  const load = useCallback(() => {
    if (canGateway) gatewayAccounts().then(setAccounts).catch(() => setAccounts([]));
    else setAccounts([]);
    listMandates().then(setMandates).catch(() => setMandates([]));
  }, [canGateway]);
  useEffect(load, [load]);

  const save = async () => {
    try {
      const r = await saveGatewayAccount(keys);
      setHook(r.webhook_path);
      setKeys({ ...keys, key_secret: "", webhook_secret: "" });
      toast.success(keys.provider === "fake" ? "Test payments are on" : "Gateway keys saved");
      load();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to save the keys"));
    }
  };

  const testKeys = () => setKeys({ provider: "fake", key_id: "test_key_school", key_secret: `test_${Math.random().toString(36).slice(2, 12)}`, webhook_secret: `test_${Math.random().toString(36).slice(2, 12)}` });

  const autopay = async (dry: boolean) => {
    try {
      const r = await runAutopay(day, dry);
      setRun(r);
      if (!dry) {
        toast.success(`${r.notices.length} parents told of tomorrow's charge, ${r.charges.filter((c) => c.result === "recorded").length} charged`);
        load();
      }
    } catch (e) {
      toast.error(errorMessage(e, "Failed to run AutoPay"));
    }
  };

  const cancel = async () => {
    if (!stop) return;
    try {
      await cancelMandate(stop.id);
      setStop(null);
      load();
      toast.success("AutoPay stopped");
    } catch (e) {
      toast.error(errorMessage(e, "Failed to stop AutoPay"));
    }
  };

  if (!accounts) return <DataLoader />;
  const live = mandates.filter((m) => m.status !== "cancelled");
  const acc = accounts.find((a) => a.active);
  const testing = acc?.provider === "fake";

  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Stat title="Online Payments" value={acc ? (testing ? "Test mode" : "On") : "Not set up"} Icon={CreditCard} bg="bg-blue-50" fg="text-blue-600" />
        <Stat title="AutoPay Parents" value={String(live.filter((m) => m.status === "active").length)} Icon={Repeat} bg="bg-emerald-50" fg="text-emerald-600" />
        <Stat title="Waiting to Approve" value={String(live.filter((m) => m.status === "pending").length)} Icon={HelpCircle} bg="bg-amber-50" fg="text-amber-600" />
      </div>

      {canGateway && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6 flex flex-col lg:flex-row gap-4 lg:items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center"><ShieldCheck className="w-6 h-6 text-blue-600" /></div>
            <div>
              <h3 className="font-semibold text-gray-900">{acc ? (testing ? "Test payments are on" : `Paid through ${label(acc.provider)}`) : "Let parents pay online"}</h3>
              <p className="text-sm text-gray-500 mt-1">
                {testing
                  ? "Parents see a test checkout and no real money moves. Put in the school's own gateway keys to take real payments."
                  : acc ? `Key ${acc.key_id}. The secret keys are stored locked and never shown again.`
                    : "Use the school's own payment gateway account, or turn on test payments to try it first."}
              </p>
            </div>
          </div>
          <Button onClick={() => setSetupOpen(true)} variant={acc ? "outline" : "default"} className={acc ? "border-gray-200 hover:border-primary hover:text-primary" : "bg-primary hover:bg-primary/90"}>
            {acc ? "Change Keys" : "Set Up"}
          </Button>
        </div>
      )}

      {canGateway && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex flex-col lg:flex-row gap-4 lg:items-center justify-between">
            <div>
              <h3 className="font-semibold text-gray-900">Daily AutoPay run</h3>
              <p className="text-sm text-gray-500 mt-1">Tells parents of tomorrow's charge, then takes today's. A charge is never more than the notice said.</p>
            </div>
            <div className="flex items-center gap-3">
              {testing && <Input type="date" value={day} onChange={(e) => { setDay(e.target.value); setRun(null); }} className="h-11 w-44 border-gray-200" />}
              <Button variant="outline" onClick={() => autopay(true)} className="h-11 border-gray-200 hover:border-primary hover:text-primary">Preview</Button>
              <Button onClick={() => autopay(false)} disabled={!run || !run.dry_run || (run.notices.length === 0 && run.charges.length === 0)} className="h-11 bg-primary hover:bg-primary/90">Run Now</Button>
            </div>
          </div>
          {run && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
              <div className="p-4 rounded-xl bg-gray-50">
                <div className="text-sm font-medium text-gray-700 mb-2">{run.dry_run ? "Would tell" : "Told"} about tomorrow ({run.notices.length})</div>
                {run.notices.map((n) => <div key={n.mandate_id} className="flex justify-between text-sm py-1"><span>{names[n.student_id] || "Student"}</span><span className="font-semibold">{rupees(n.amount)}</span></div>)}
                {!run.notices.length && <div className="text-sm text-gray-500">No one</div>}
              </div>
              <div className="p-4 rounded-xl bg-gray-50">
                <div className="text-sm font-medium text-gray-700 mb-2">{run.dry_run ? "Would charge" : "Charged"} today ({run.charges.length})</div>
                {run.charges.map((c) => <div key={c.mandate_id} className="flex justify-between items-center text-sm py-1"><span>{names[c.student_id] || "Student"}</span><span className="flex items-center gap-2 font-semibold">{rupees(c.amount)} <Tag status={c.result} /></span></div>)}
                {!run.charges.length && <div className="text-sm text-gray-500">No one</div>}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="p-6 border-b border-gray-100">
          <h3 className="font-semibold text-gray-900">Parents on AutoPay</h3>
          <p className="text-sm text-gray-500 mt-1">Parents set this up from their own app, with a monthly cap of up to ₹15,000.</p>
        </div>
        <Table>
          <TableHeader>
            <TableRow className="border-b border-gray-100 bg-gray-50/50">
              <TableHead className="font-semibold text-gray-900 py-4">Student</TableHead>
              <TableHead className="font-semibold text-gray-900">Up To</TableHead>
              <TableHead className="font-semibold text-gray-900">Charge Day</TableHead>
              <TableHead className="font-semibold text-gray-900">Last Charge</TableHead>
              <TableHead className="font-semibold text-gray-900">Status</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {live.map((m) => (
              <TableRow key={m.id} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                <TableCell className="py-4 font-medium text-gray-900">{names[m.student_id] || "-"}{m.whole_family ? " and family" : ""}</TableCell>
                <TableCell className="text-gray-900">{rupees(m.max_amount)}</TableCell>
                <TableCell className="text-gray-700">{m.charge_day} of each month</TableCell>
                <TableCell className="text-gray-700">{m.last_charged_on ? `${shortDate(m.last_charged_on)} · ${label(m.last_result || "")}` : "-"}</TableCell>
                <TableCell><Tag status={m.status} /></TableCell>
                <TableCell className="text-right">
                  {canGateway && <Button size="sm" variant="outline" onClick={() => setStop(m)} className="flex items-center gap-1 border-gray-200 hover:border-red-500 hover:text-red-600"><XCircle className="w-3 h-3" />Stop</Button>}
                </TableCell>
              </TableRow>
            ))}
            {live.length === 0 && <TableRow><TableCell colSpan={6} className="text-center text-gray-500 py-12">No parent has set up AutoPay yet</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>

      <Dialog open={setupOpen} onOpenChange={(o) => { setSetupOpen(o); if (!o) setHook(""); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold text-gray-900">Online payment keys</DialogTitle>
            <DialogDescription>From the school's own gateway dashboard. Secret keys are stored locked and never shown again.</DialogDescription>
          </DialogHeader>
          {hook ? (
            <div className="space-y-4 py-2">
              <p className="text-sm text-gray-700">Saved. In the gateway's dashboard, send payment events to this address:</p>
              <div className="p-3 rounded-xl bg-gray-50 font-mono text-xs break-all">{(import.meta.env.VITE_API_BASE_URL || "") + hook}</div>
              <Button className="w-full h-11 bg-primary hover:bg-primary/90" onClick={() => { setSetupOpen(false); setHook(""); }}>Done</Button>
            </div>
          ) : (
            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Gateway</Label>
                <Select value={keys.provider} onValueChange={(v) => v === "fake" ? testKeys() : setKeys({ provider: "razorpay", key_id: "", key_secret: "", webhook_secret: "" })}>
                  <SelectTrigger className="h-11 border-gray-200"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="razorpay">Razorpay</SelectItem>
                    <SelectItem value="fake">Test payments (no real money)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {keys.provider === "razorpay" ? (
                <>
                  <div className="space-y-2"><Label className="text-sm font-medium text-gray-700">Key ID</Label><Input value={keys.key_id} onChange={(e) => setKeys({ ...keys, key_id: e.target.value })} className="h-11 border-gray-200 font-mono" /></div>
                  <div className="space-y-2"><Label className="text-sm font-medium text-gray-700">Key secret</Label><Input type="password" autoComplete="off" value={keys.key_secret} onChange={(e) => setKeys({ ...keys, key_secret: e.target.value })} className="h-11 border-gray-200 font-mono" /></div>
                  <div className="space-y-2"><Label className="text-sm font-medium text-gray-700">Webhook secret</Label><Input type="password" autoComplete="off" value={keys.webhook_secret} onChange={(e) => setKeys({ ...keys, webhook_secret: e.target.value })} className="h-11 border-gray-200 font-mono" /></div>
                </>
              ) : (
                <p className="text-sm text-gray-600 p-4 rounded-xl bg-amber-50">Parents will see a test checkout that marks fees paid without moving money. Only for trying things out; a live system refuses it.</p>
              )}
              <div className="flex gap-3 pt-2">
                <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setSetupOpen(false)}>Cancel</Button>
                <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={!keys.key_id || keys.key_secret.length < 8 || keys.webhook_secret.length < 8} onClick={save}>Save</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!stop} onOpenChange={(o) => !o && setStop(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold text-gray-900">Stop AutoPay for {stop ? names[stop.student_id] || "this student" : ""}?</DialogTitle>
            <DialogDescription>No more charges will be taken. The parent can set it up again from their app.</DialogDescription>
          </DialogHeader>
          <div className="flex gap-3 pt-2">
            <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setStop(null)}>Keep</Button>
            <Button className="flex-1 h-11 bg-red-600 hover:bg-red-700 text-white" onClick={cancel}>Stop AutoPay</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
