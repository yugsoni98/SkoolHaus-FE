import { useState, useEffect, useCallback, useMemo } from "react";
import { DataLoader } from "./LoadingScreen";
import { useSchoolBrand } from "./brand/SchoolBrand";
import { motion } from "motion/react";
import {
  Home, Wallet, Calendar, Clock, Award, Bell, AlertTriangle, Download, CreditCard, Plus, CheckCircle2, XCircle, CalendarDays, Receipt,
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { Badge } from "./ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "./ui/tabs";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { Label } from "./ui/label";
import { ProgressCard } from "./ProgressCard";
import { FamilyPrivacy } from "./FamilyPrivacy";
import { toast } from "sonner@2.0.3";
import {
  myHome, myFees, myAttendance, myTimetables, myResults, startOnlinePayment, downloadMyReceipt, downloadMyReportCard,
  askChildLeave, withdrawChildLeave, weekday, niceDate,
  type MyHome, type MyFeeChild, type MyAttendanceChild, type MyTimetables, type MyResult, type ChildLeaveKind, type OnlineOrder,
} from "../lib/api/portal";
import { rupees } from "../lib/api/fees";
import { TestCheckout, AutopayCard } from "./FamilyPayments";
import { isoDay } from "../lib/api/attendance";
import { DAY_NAMES, periodsFor } from "../lib/api/timetable";
import { errorMessage, ApiError } from "../lib/api/client";

export type FamilyTab = "overview" | "fees" | "attendance" | "timetable" | "results";

const CHILD_KEY = "skoolhaus.child";

const MARK_LABEL: Record<string, { label: string; cls: string }> = {
  P: { label: "Present", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  A: { label: "Absent", cls: "bg-red-50 text-red-700 border-red-200" },
  L: { label: "Late", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  H: { label: "Half day", cls: "bg-orange-50 text-orange-700 border-orange-200" },
  LV: { label: "On leave", cls: "bg-purple-50 text-purple-700 border-purple-200" },
  OD: { label: "On duty", cls: "bg-blue-50 text-blue-700 border-blue-200" },
};

const STATUS: Record<string, string> = {
  paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
  open: "bg-amber-50 text-amber-700 border-amber-200",
  part_paid: "bg-blue-50 text-blue-700 border-blue-200",
  cancelled: "bg-gray-100 text-gray-600 border-gray-200",
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  rejected: "bg-red-50 text-red-700 border-red-200",
  cleared: "bg-emerald-50 text-emerald-700 border-emerald-200",
  pass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  fail: "bg-red-50 text-red-700 border-red-200",
};

const pretty = (s: string) => s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
const initials = (n: string) => n.split(" ").map((x) => x[0]).join("").slice(0, 2).toUpperCase();

async function quiet<T>(p: Promise<T>, fallback: T): Promise<T> {
  try {
    return await p;
  } catch (e) {
    if (e instanceof ApiError && (e.status === 403 || e.status === 404)) return fallback;
    throw e;
  }
}

declare global {
  interface Window { Razorpay?: new (opts: Record<string, unknown>) => { open: () => void } }
}

function loadCheckout(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

/**
 * A parent's or a student's own school: their child's day, fees, attendance,
 * timetable and results. A parent with more than one child picks the child at the top.
 */
export default function FamilyPortal({ initialTab = "overview", viewer = "parent", onOpenNotices }: { initialTab?: FamilyTab; viewer?: "parent" | "student"; onOpenNotices?: () => void }) {
  const schoolBrand = useSchoolBrand();
  const [tab, setTab] = useState<FamilyTab>(initialTab);
  const [home, setHome] = useState<MyHome | null>(null);
  const [fees, setFees] = useState<MyFeeChild[]>([]);
  const [attendance, setAttendance] = useState<MyAttendanceChild[]>([]);
  const [timetables, setTimetables] = useState<MyTimetables | null>(null);
  const [results, setResults] = useState<{ student_id: string; results: MyResult[] }[]>([]);
  const [childId, setChildId] = useState<string | null>(() => sessionStorage.getItem(CHILD_KEY));
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [testOrder, setTestOrder] = useState<OnlineOrder | null>(null);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaveForm, setLeaveForm] = useState({ from: isoDay(new Date()), to: isoDay(new Date()), kind: "medical" as ChildLeaveKind, reason: "" });
  const [savingLeave, setSavingLeave] = useState(false);

  useEffect(() => setTab(initialTab), [initialTab]);

  const load = useCallback(async () => {
    try {
      const [h, f, a, t, r] = await Promise.all([
        quiet(myHome(), null),
        quiet(myFees(), [] as MyFeeChild[]),
        quiet(myAttendance(), [] as MyAttendanceChild[]),
        quiet(myTimetables(), null),
        quiet(myResults(), []),
      ]);
      setHome(h);
      setFees(f);
      setAttendance(a);
      setTimetables(t);
      setResults(r);
    } catch (e) {
      toast.error(errorMessage(e, "Failed to load your school details"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const children = useMemo(() => {
    const out = new Map<string, { id: string; name: string; cls: string | null }>();
    for (const c of home?.family?.children || []) out.set(c.student_id, { id: c.student_id, name: c.name, cls: c.class });
    for (const c of [...fees, ...attendance]) if (!out.has(c.student_id)) out.set(c.student_id, { id: c.student_id, name: c.name, cls: null });
    return [...out.values()];
  }, [home, fees, attendance]);

  const current = children.find((c) => c.id === childId) || children[0] || null;
  const pick = (id: string) => { setChildId(id); sessionStorage.setItem(CHILD_KEY, id); };

  const card = home?.family?.children.find((c) => c.student_id === current?.id);
  const fee = fees.find((c) => c.student_id === current?.id);
  const att = attendance.find((c) => c.student_id === current?.id);
  const grid = timetables?.children?.find((c) => c.student_id === current?.id);
  const res = (results.find((c) => c.student_id === current?.id)?.results || []).filter((r) => r.published);
  const unread = home?.family?.unread_notices ?? home?.unread_notices ?? 0;
  const today = home?.date || isoDay(new Date());
  const todayIdx = weekday(today);

  const stat = (title: string, value: string, Icon: typeof Home, bg: string, fg: string, note?: string, onClick?: () => void) => (
    <Card onClick={onClick} className={`border-gray-200 hover:shadow-md transition-shadow ${onClick ? "cursor-pointer" : ""}`}>
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-600">{title}</p>
            <p className="text-2xl font-semibold text-gray-900 mt-2">{value}</p>
            {note && <p className="text-xs text-gray-500 mt-1">{note}</p>}
          </div>
          <div className={`w-12 h-12 ${bg} rounded-xl flex items-center justify-center`}>
            <Icon className={`w-6 h-6 ${fg}`} />
          </div>
        </div>
      </CardContent>
    </Card>
  );

  const payOnline = async () => {
    if (!current || !fee) return;
    setPaying(true);
    try {
      const order: OnlineOrder = await startOnlinePayment(current.id);
      if (order.provider === "fake") {
        setTestOrder(order);
        return;
      }
      if (order.provider !== "razorpay" || !(await loadCheckout()) || !window.Razorpay) {
        toast.error("The payment page couldn't open. Please try again, or pay at the school office.");
        return;
      }
      new window.Razorpay({
        key: order.key_id,
        order_id: order.provider_order_id,
        amount: order.amount,
        currency: order.currency,
        name: schoolBrand.name || "School fees",
        description: `School fees for ${current.name}`,
        handler: () => {
          toast.success("Payment received. Your receipt will show here in a minute.");
          setTimeout(() => void load(), 4000);
        },
        theme: { color: "#1877F2" },
      }).open();
    } catch (e) {
      const code = e instanceof ApiError ? e.code : "";
      if (code === "fees.online_off") toast.error("Online payment isn't set up at your school yet. You can pay at the school office.");
      else if (code === "fees.nothing_due") toast.success("Nothing is due right now");
      else toast.error(errorMessage(e, "Couldn't start the payment"));
    } finally {
      setPaying(false);
    }
  };

  const receipt = async (p: { id: string; receipt_number: string }) => {
    try {
      await downloadMyReceipt(p);
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't download the receipt"));
    }
  };

  const reportCard = async (r: MyResult) => {
    try {
      await downloadMyReportCard(r.plan_id, r.student_id, current?.name || "student");
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't download the report card"));
    }
  };

  const sendLeave = async () => {
    if (!current) return;
    if (leaveForm.reason.trim().length < 3) {
      toast.error("Please write a short reason");
      return;
    }
    setSavingLeave(true);
    try {
      await askChildLeave({ student_id: current.id, from_date: leaveForm.from, to_date: leaveForm.to, kind: leaveForm.kind, reason: leaveForm.reason.trim() });
      toast.success("Leave request sent to the class teacher");
      setLeaveOpen(false);
      setLeaveForm((f) => ({ ...f, reason: "" }));
      setAttendance(await quiet(myAttendance(), attendance));
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't send the leave request"));
    } finally {
      setSavingLeave(false);
    }
  };

  const withdraw = async (id: string) => {
    try {
      await withdrawChildLeave(id);
      toast.success("Leave request withdrawn");
      setAttendance(await quiet(myAttendance(), attendance));
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  // Today's classes for the child, in period order
  const todaySlots = useMemo(() => {
    if (!grid) return [];
    return periodsFor(grid, todayIdx)
      .filter((p) => p.n !== undefined)
      .map((p) => ({ p, slot: grid.slots.find((s) => s.day === todayIdx && s.period === p.n) }))
      .filter((x) => x.slot);
  }, [grid, todayIdx]);

  const latest = res[res.length - 1];
  const firstName = current?.name.split(" ")[0] || "";
  const who = viewer === "student" ? "your" : `${firstName}'s`;

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-8">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center shadow-sm">
            <Home className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">{current ? (viewer === "student" ? "My School" : current.name) : "My School"}</h1>
            <p className="text-gray-600 mt-1">{current ? [card?.cls || current.cls, niceDate(today)].filter(Boolean).join(" · ") : loading ? "Loading..." : "No student is linked to this account yet"}</p>
          </div>
        </div>
        {children.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {children.map((c) => (
              <button key={c.id} type="button" onClick={() => pick(c.id)}
                className={`flex items-center gap-2 pl-1.5 pr-4 py-1.5 rounded-full border transition-colors ${current?.id === c.id ? "bg-primary text-white border-primary" : "bg-white text-gray-700 border-gray-200 hover:border-primary"}`}>
                <Avatar className="w-7 h-7">
                  <AvatarFallback className={`text-xs font-medium ${current?.id === c.id ? "bg-white/20 text-white" : "bg-primary/10 text-primary"}`}>{initials(c.name)}</AvatarFallback>
                </Avatar>
                <span className="text-sm font-medium">{c.name.split(" ")[0]}</span>
              </button>
            ))}
          </div>
        )}
      </motion.div>

      {loading && <DataLoader label="Loading your school" />}

      {!loading && !current && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center text-gray-600">
          Your school hasn't linked a student to this account yet. Please ask the school office.
        </div>
      )}

      {current && (
        <Tabs value={tab} onValueChange={(v) => setTab(v as FamilyTab)}>
          <TabsList className="mb-6">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="fees">Fees</TabsTrigger>
            <TabsTrigger value="attendance">Attendance</TabsTrigger>
            <TabsTrigger value="timetable">Timetable</TabsTrigger>
            <TabsTrigger value="results">Results</TabsTrigger>
          </TabsList>

          {/* Overview ---------------------------------------------------------------------- */}
          <TabsContent value="overview">
            {!!card?.fees?.overdue && viewer === "parent" && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-sm text-red-800">
                  <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0" />
                  {rupees(card.fees.overdue)} of {firstName}'s fees is overdue.
                </div>
                <Button size="sm" onClick={() => setTab("fees")} className="bg-primary hover:bg-primary/90">See fees</Button>
              </div>
            )}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              {stat("Attendance", card?.attendance ? `${Math.round(card.attendance.percent)}%` : "-", Calendar, "bg-emerald-50", "text-emerald-600",
                card?.attendance ? (card.attendance.today?.length ? `Today: ${MARK_LABEL[card.attendance.today[0]]?.label || card.attendance.today[0]}` : "Today not marked yet") : undefined, () => setTab("attendance"))}
              {viewer === "parent"
                ? stat("Fees Due", card?.fees ? rupees(card.fees.open_total) : "-", Wallet, "bg-amber-50", "text-amber-600",
                  card?.fees?.next_due ? `Next: ${rupees(card.fees.next_due.amount)} on ${niceDate(card.fees.next_due.on)}` : undefined, () => setTab("fees"))
                : stat("Today's Classes", String(todaySlots.length), Clock, "bg-amber-50", "text-amber-600", undefined, () => setTab("timetable"))}
              {stat("Latest Result", latest?.percent ? `${parseFloat(latest.percent).toFixed(1)}%` : "-", Award, "bg-purple-50", "text-purple-600", latest ? `${latest.plan}${latest.grade ? `, grade ${latest.grade}` : ""}` : "Not published yet", () => setTab("results"))}
              {stat("New Notices", String(unread), Bell, "bg-blue-50", "text-blue-600", undefined, onOpenNotices)}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="border-gray-200">
                <CardHeader className="pb-3"><CardTitle className="text-lg font-semibold text-gray-900 flex items-center gap-2"><Clock className="w-5 h-5 text-primary" />Today's Classes</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  {todaySlots.map(({ p, slot }) => (
                    <div key={p.n} className="flex items-center justify-between p-3 rounded-xl border border-gray-100 hover:bg-gray-50/80 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-sm font-semibold">{p.n}</div>
                        <span className="font-medium text-gray-900">{slot?.subject}</span>
                      </div>
                      <span className="text-sm text-gray-500">{p.start} - {p.end}</span>
                    </div>
                  ))}
                  {!todaySlots.length && <p className="text-sm text-gray-500 py-6 text-center">{grid ? "No classes today" : "The timetable isn't published yet"}</p>}
                </CardContent>
              </Card>
              <Card className="border-gray-200">
                <CardHeader className="pb-3"><CardTitle className="text-lg font-semibold text-gray-900 flex items-center gap-2"><CalendarDays className="w-5 h-5 text-primary" />Coming Up</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  {(card?.coming_up || []).map((e, i) => (
                    <div key={i} className="flex items-center justify-between p-3 rounded-xl border border-gray-100">
                      <div>
                        <p className="font-medium text-gray-900">{e.title}</p>
                        <p className="text-xs text-gray-500">{pretty(e.kind)}</p>
                      </div>
                      <span className="text-sm text-gray-500">{niceDate(e.from)}{e.to !== e.from ? ` - ${niceDate(e.to)}` : ""}</span>
                    </div>
                  ))}
                  {card?.fees?.next_due && viewer === "parent" && (
                    <div className="flex items-center justify-between p-3 rounded-xl border border-gray-100">
                      <div>
                        <p className="font-medium text-gray-900">{card.fees.next_due.label} fees</p>
                        <p className="text-xs text-gray-500">{rupees(card.fees.next_due.amount)}</p>
                      </div>
                      <span className="text-sm text-gray-500">{niceDate(card.fees.next_due.on)}</span>
                    </div>
                  )}
                  {!card?.coming_up?.length && !(card?.fees?.next_due && viewer === "parent") && <p className="text-sm text-gray-500 py-6 text-center">Nothing in the next few weeks</p>}
                </CardContent>
              </Card>
            </div>
            {current && <FamilyPrivacy key={current.id} studentId={current.id} />}
          </TabsContent>

          {/* Fees -------------------------------------------------------------------------- */}
          <TabsContent value="fees">
            {!fee ? (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center text-gray-600">
                {viewer === "student" ? "The school hasn't put up your fee details yet." : "Fees aren't shown for this student yet."}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                  {stat("Total Due", rupees(fee.balance), Wallet, "bg-amber-50", "text-amber-600")}
                  {stat("Overdue", rupees(fee.invoices.filter((i) => i.due > 0 && i.due_on < today).reduce((s, i) => s + i.due, 0)), AlertTriangle, "bg-red-50", "text-red-600")}
                  {stat("Paid", rupees(fee.payments.filter((p) => p.status === "cleared").reduce((s, p) => s + p.amount - p.refunded, 0)), CheckCircle2, "bg-emerald-50", "text-emerald-600")}
                  {stat("Next Due", (() => { const n = fee.invoices.find((i) => i.due > 0 && i.due_on >= today); return n ? rupees(n.due) : "-"; })(), CalendarDays, "bg-blue-50", "text-blue-600",
                    (() => { const n = fee.invoices.find((i) => i.due > 0 && i.due_on >= today); return n ? `${n.label}, ${niceDate(n.due_on)}` : undefined; })())}
                </div>
                {viewer === "parent" && fee.can_pay !== false && <AutopayCard key={current.id} studentId={current.id} child={current.name} balance={fee.balance} onChange={() => void load()} />}
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden mb-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 border-b border-gray-100">
                    <div>
                      <h3 className="font-semibold text-gray-900">Fee Invoices</h3>
                      <p className="text-sm text-gray-500 mt-1">{viewer === "student" ? "Every instalment this year. Your parents can pay online from their account." : `Every instalment for ${current.name} this year`}</p>
                    </div>
                    {viewer === "parent" && fee.can_pay !== false && fee.balance > 0 && (
                      <Button onClick={payOnline} disabled={paying} className="flex items-center gap-2 bg-primary hover:bg-primary/90">
                        <CreditCard className="w-4 h-4" />{paying ? "Opening..." : `Pay ${rupees(fee.balance)} Online`}
                      </Button>
                    )}
                  </div>
                  <Table>
                    <TableHeader>
                      <TableRow className="border-b border-gray-100 bg-gray-50/50">
                        <TableHead className="font-semibold text-gray-900 py-4">Instalment</TableHead>
                        <TableHead className="font-semibold text-gray-900">Due Date</TableHead>
                        <TableHead className="font-semibold text-gray-900 text-right">Amount</TableHead>
                        <TableHead className="font-semibold text-gray-900 text-right">Paid</TableHead>
                        <TableHead className="font-semibold text-gray-900 text-right">Balance</TableHead>
                        <TableHead className="font-semibold text-gray-900">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {fee.invoices.filter((i) => i.status !== "cancelled").map((i) => {
                        const late = i.due > 0 && i.due_on < today;
                        return (
                          <TableRow key={i.id} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                            <TableCell className="py-3">
                              <p className="font-medium text-gray-900">{i.label}</p>
                              <p className="text-xs text-gray-500 font-mono">{i.number}</p>
                            </TableCell>
                            <TableCell className={late ? "text-red-600 font-medium" : "text-gray-700"}>{niceDate(i.due_on)}</TableCell>
                            <TableCell className="text-right text-gray-700">{rupees(i.gross - i.concession + i.late_fee)}</TableCell>
                            <TableCell className="text-right text-gray-700">{rupees(i.paid)}</TableCell>
                            <TableCell className="text-right font-semibold text-gray-900">{rupees(i.due)}</TableCell>
                            <TableCell><Badge className={`border font-medium ${late ? STATUS.fail : STATUS[i.status] || STATUS.open}`}>{late ? "Overdue" : pretty(i.status)}</Badge></TableCell>
                          </TableRow>
                        );
                      })}
                      {!fee.invoices.length && <TableRow><TableCell colSpan={6} className="text-center text-gray-500 py-12">No invoices yet</TableCell></TableRow>}
                    </TableBody>
                  </Table>
                </div>
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                  <div className="p-6 border-b border-gray-100">
                    <h3 className="font-semibold text-gray-900">Payments and Receipts</h3>
                  </div>
                  <Table>
                    <TableHeader>
                      <TableRow className="border-b border-gray-100 bg-gray-50/50">
                        <TableHead className="font-semibold text-gray-900 py-4">Receipt</TableHead>
                        <TableHead className="font-semibold text-gray-900">Date</TableHead>
                        <TableHead className="font-semibold text-gray-900">Paid By</TableHead>
                        <TableHead className="font-semibold text-gray-900 text-right">Amount</TableHead>
                        <TableHead className="font-semibold text-gray-900">Status</TableHead>
                        <TableHead className="font-semibold text-gray-900 text-right">Receipt</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {fee.payments.map((p) => (
                        <TableRow key={p.id} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                          <TableCell className="py-3 font-mono text-gray-700">{p.receipt_number}</TableCell>
                          <TableCell className="text-gray-700">{niceDate(p.received_on)}</TableCell>
                          <TableCell className="text-gray-700">{p.method.toUpperCase()}{p.payer_name ? ` · ${p.payer_name}` : ""}</TableCell>
                          <TableCell className="text-right font-semibold text-gray-900">{rupees(p.amount)}</TableCell>
                          <TableCell><Badge className={`border font-medium ${STATUS[p.status] || STATUS.pending}`}>{p.status === "pending" ? "Cheque clearing" : pretty(p.status)}</Badge></TableCell>
                          <TableCell className="text-right">
                            <Button variant="ghost" size="sm" onClick={() => receipt(p)} className="text-primary hover:text-primary hover:bg-primary/10"><Download className="w-4 h-4 mr-1" />PDF</Button>
                          </TableCell>
                        </TableRow>
                      ))}
                      {!fee.payments.length && <TableRow><TableCell colSpan={6} className="text-center text-gray-500 py-12"><Receipt className="w-8 h-8 mx-auto mb-2 text-gray-300" />No payments yet</TableCell></TableRow>}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}
            <TestCheckout order={testOrder} child={current.name} school={schoolBrand.name || "School fees"} onClose={() => setTestOrder(null)} onPaid={() => void load()} />
          </TabsContent>

          {/* Attendance -------------------------------------------------------------------- */}
          <TabsContent value="attendance">
            {!att ? (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center text-gray-600">Attendance isn't shown for this student yet.</div>
            ) : (
              <>
                {att.summary.below_minimum && (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6 flex items-center gap-3 text-sm text-amber-800">
                    <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0" />
                    {viewer === "student" ? "Your" : `${firstName}'s`} attendance is below the school's {att.summary.minimum_percent}%. {att.summary.days_short} more {att.summary.days_short === 1 ? "day" : "days"} present would bring it back up.
                  </div>
                )}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                  {stat("Attendance", `${Math.round(att.summary.percent)}%`, Calendar, "bg-emerald-50", "text-emerald-600", `Minimum ${att.summary.minimum_percent}%`)}
                  {stat("Days Present", String(att.summary.present_days), CheckCircle2, "bg-blue-50", "text-blue-600", `of ${att.summary.teaching_days} school days`)}
                  {stat("Days Absent", String(att.summary.absent_days), XCircle, "bg-red-50", "text-red-600")}
                  {stat("On Leave", String(att.summary.leave_days), CalendarDays, "bg-purple-50", "text-purple-600", att.summary.late ? `Late ${att.summary.late} times` : undefined)}
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                  <Card className="border-gray-200">
                    <CardHeader className="pb-3"><CardTitle className="text-lg font-semibold text-gray-900">Month by Month</CardTitle></CardHeader>
                    <CardContent className="space-y-3">
                      {att.summary.months.map((m) => {
                        const pc = m.teaching_days ? Math.round((m.present_days / m.teaching_days) * 100) : 0;
                        return (
                          <div key={m.month}>
                            <div className="flex justify-between text-sm mb-1">
                              <span className="text-gray-700">{new Date(`${m.month}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</span>
                              <span className="text-gray-500">{m.present_days}/{m.teaching_days} days · {pc}%</span>
                            </div>
                            <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                              <div className={`h-full rounded-full ${pc < att.summary.minimum_percent ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${pc}%` }} />
                            </div>
                          </div>
                        );
                      })}
                      {!att.summary.months.length && <p className="text-sm text-gray-500 py-6 text-center">No school days yet</p>}
                    </CardContent>
                  </Card>
                  <Card className="border-gray-200">
                    <CardHeader className="pb-3"><CardTitle className="text-lg font-semibold text-gray-900">Last 30 Days</CardTitle></CardHeader>
                    <CardContent className="space-y-2 max-h-80 overflow-y-auto">
                      {att.recent.filter((r) => r.period === 0).map((r) => (
                        <div key={r.date} className="flex items-center justify-between p-3 rounded-xl border border-gray-100">
                          <span className="text-gray-700">{new Date(`${r.date}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}</span>
                          <Badge className={`border font-medium ${MARK_LABEL[r.mark]?.cls || ""}`}>{MARK_LABEL[r.mark]?.label || r.mark}</Badge>
                        </div>
                      ))}
                      {!att.recent.some((r) => r.period === 0) && <p className="text-sm text-gray-500 py-6 text-center">Nothing marked in the last 30 days</p>}
                    </CardContent>
                  </Card>
                </div>
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 border-b border-gray-100">
                    <div>
                      <h3 className="font-semibold text-gray-900">Leave Requests</h3>
                      <p className="text-sm text-gray-500 mt-1">The class teacher approves leave</p>
                    </div>
                    {viewer === "parent" && (
                      <Button onClick={() => setLeaveOpen(true)} className="flex items-center gap-2 bg-primary hover:bg-primary/90"><Plus className="w-4 h-4" />Ask for Leave</Button>
                    )}
                  </div>
                  <Table>
                    <TableHeader>
                      <TableRow className="border-b border-gray-100 bg-gray-50/50">
                        <TableHead className="font-semibold text-gray-900 py-4">Dates</TableHead>
                        <TableHead className="font-semibold text-gray-900">Type</TableHead>
                        <TableHead className="font-semibold text-gray-900">Reason</TableHead>
                        <TableHead className="font-semibold text-gray-900">Status</TableHead>
                        <TableHead className="text-right" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {att.leave.map((l) => (
                        <TableRow key={l.id} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                          <TableCell className="py-3 text-gray-700">{niceDate(l.from)}{l.to !== l.from ? ` - ${niceDate(l.to)}` : ""}</TableCell>
                          <TableCell className="text-gray-700">{pretty(l.kind)}</TableCell>
                          <TableCell className="text-gray-700 max-w-xs truncate" title={l.reason}>{l.reason}{l.decision_note ? <span className="block text-xs text-gray-500">{l.decision_note}</span> : null}</TableCell>
                          <TableCell><Badge className={`border font-medium ${STATUS[l.status] || STATUS.pending}`}>{pretty(l.status)}</Badge></TableCell>
                          <TableCell className="text-right">
                            {l.status === "pending" && viewer === "parent" && (
                              <Button variant="ghost" size="sm" onClick={() => withdraw(l.id)} className="text-red-600 hover:text-red-700 hover:bg-red-50">Withdraw</Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                      {!att.leave.length && <TableRow><TableCell colSpan={5} className="text-center text-gray-500 py-12">No leave requests</TableCell></TableRow>}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}
          </TabsContent>

          {/* Timetable --------------------------------------------------------------------- */}
          <TabsContent value="timetable">
            {!grid ? (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center text-gray-600">The school hasn't published the timetable yet.</div>
            ) : (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
                <div className="p-6 border-b border-gray-100">
                  <h3 className="font-semibold text-gray-900">Weekly Timetable</h3>
                  <p className="text-sm text-gray-500 mt-1">{card?.cls || current.cls || ""}</p>
                </div>
                <Table>
                  <TableHeader>
                    <TableRow className="border-b border-gray-100 bg-gray-50/50">
                      <TableHead className="font-semibold text-gray-900 py-4 w-32">Period</TableHead>
                      {grid.days.map((d) => (
                        <TableHead key={d} className={`font-semibold text-center ${d === todayIdx ? "text-primary" : "text-gray-900"}`}>{DAY_NAMES[d]}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {grid.periods.map((p, i) => p.n === undefined ? (
                      <TableRow key={`b${i}`} className="bg-gray-50/50">
                        <TableCell colSpan={grid.days.length + 1} className="text-center text-xs text-gray-500 py-2">{p.break || "Break"} · {p.start} - {p.end}</TableCell>
                      </TableRow>
                    ) : (
                      <TableRow key={p.n} className="border-b border-gray-50">
                        <TableCell className="py-3">
                          <p className="font-medium text-gray-900">Period {p.n}</p>
                          <p className="text-xs text-gray-500">{p.start} - {p.end}</p>
                        </TableCell>
                        {grid.days.map((d) => {
                          const s = grid.slots.find((x) => x.day === d && x.period === p.n);
                          return (
                            <TableCell key={d} className={`text-center ${d === todayIdx ? "bg-skoolhaus-light-blue/30" : ""}`}>
                              {s ? (
                                <div className="inline-block px-3 py-1 rounded-lg bg-primary/10 text-primary">
                                  <div className="text-sm font-medium">{s.subject_name || s.subject}</div>
                                  {(s.teacher || s.room) && <div className="text-xs opacity-80">{[s.teacher, s.room].filter(Boolean).join(" · ")}</div>}
                                </div>
                              ) : <span className="text-gray-300">-</span>}
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>

          {/* Results ----------------------------------------------------------------------- */}
          <TabsContent value="results">
            {!res.length && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center text-gray-600">No results have been published yet.</div>
            )}
            <div className="space-y-6">
              {[...res].reverse().map((r) => {
                const parts = Array.from(new Set(r.subjects.flatMap((s) => Object.keys(s.parts))));
                return (
                  <div key={r.plan_id} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-6 border-b border-gray-100">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-purple-50 rounded-xl flex items-center justify-center"><Award className="w-6 h-6 text-purple-600" /></div>
                        <div>
                          <h3 className="font-semibold text-gray-900">{r.plan}</h3>
                          <p className="text-sm text-gray-500 mt-1">
                            {r.percent ? `${parseFloat(r.percent).toFixed(1)}%` : "-"}{r.grade ? ` · Grade ${r.grade}` : ""}
                          </p>
                        </div>
                        <Badge className={`border font-medium ${STATUS[r.result] || STATUS.pending}`}>{pretty(r.result)}</Badge>
                      </div>
                      <Button variant="outline" onClick={() => reportCard(r)} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary">
                        <Download className="w-4 h-4" />Report Card
                      </Button>
                    </div>
                    <Table>
                      <TableHeader>
                        <TableRow className="border-b border-gray-100 bg-gray-50/50">
                          <TableHead className="font-semibold text-gray-900 py-4">Subject</TableHead>
                          {parts.map((k) => <TableHead key={k} className="font-semibold text-gray-900 text-center">{k}</TableHead>)}
                          <TableHead className="font-semibold text-gray-900 text-center">Percent</TableHead>
                          <TableHead className="font-semibold text-gray-900 text-center">Grade</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {r.subjects.map((s) => (
                          <TableRow key={s.subject} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                            <TableCell className="py-3 font-medium text-gray-900">{s.subject}</TableCell>
                            {parts.map((k) => <TableCell key={k} className="text-center text-gray-700">{s.parts[k] === undefined || s.parts[k] === null ? "-" : Number.isNaN(parseFloat(s.parts[k])) ? String(s.parts[k]).replace(/^./, (c) => c.toUpperCase()) : String(parseFloat(s.parts[k]))}</TableCell>)}
                            <TableCell className="text-center text-gray-700">{s.percent ? `${parseFloat(s.percent).toFixed(1)}%` : "-"}</TableCell>
                            <TableCell className="text-center">
                              <Badge className={`border font-medium ${s.passed === false ? STATUS.fail : "bg-blue-50 text-blue-700 border-blue-200"}`}>{s.exempt ? "Exempt" : s.grade || "-"}</Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    {r.remark && (
                      <div className="p-6 border-t border-gray-100 bg-gray-50/50">
                        <p className="text-sm font-medium text-gray-700">Teacher's remark</p>
                        <p className="text-sm text-gray-600 mt-1">{r.remark}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {current && <ProgressCard key={current.id} studentId={current.id} name={firstName} />}
          </TabsContent>
        </Tabs>
      )}

      <Dialog open={leaveOpen} onOpenChange={setLeaveOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center"><Calendar className="w-5 h-5 text-primary" /></div>
              Ask for Leave
            </DialogTitle>
            <DialogDescription>For {current?.name}. The class teacher sees it and approves it.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">From *</Label>
                <Input type="date" value={leaveForm.from} onChange={(e) => setLeaveForm((f) => ({ ...f, from: e.target.value, to: f.to < e.target.value ? e.target.value : f.to }))} className="h-11 border-gray-200 focus:border-primary" />
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">To *</Label>
                <Input type="date" min={leaveForm.from} value={leaveForm.to} onChange={(e) => setLeaveForm((f) => ({ ...f, to: e.target.value }))} className="h-11 border-gray-200 focus:border-primary" />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Type</Label>
              <Select value={leaveForm.kind} onValueChange={(v) => setLeaveForm((f) => ({ ...f, kind: v as ChildLeaveKind }))}>
                <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="medical">Medical</SelectItem>
                  <SelectItem value="family">Family</SelectItem>
                  <SelectItem value="bereavement">Bereavement</SelectItem>
                  <SelectItem value="sports">Sports or event</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Reason *</Label>
              <Textarea value={leaveForm.reason} maxLength={500} onChange={(e) => setLeaveForm((f) => ({ ...f, reason: e.target.value }))} placeholder="For example, fever since last night" className="border-gray-200 focus:border-primary" />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <Button variant="outline" onClick={() => setLeaveOpen(false)} className="border-gray-200">Cancel</Button>
              <Button onClick={sendLeave} disabled={savingLeave} className="bg-primary hover:bg-primary/90">{savingLeave ? "Sending..." : "Send Request"}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
