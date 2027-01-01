import { useState, useEffect, useCallback } from "react";
import { DataLoader } from "./LoadingScreen";
import { motion } from "motion/react";
import { Sun, Clock, ClipboardCheck, CalendarDays, Bell, Users, Plus, ArrowRight, GraduationCap } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { Badge } from "./ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Label } from "./ui/label";
import { toast } from "sonner@2.0.3";
import { myHome, myTimetables, askStaffLeave, myStaffLeave, niceDate, weekday, type TeacherDay as Day, type StaffLeaveKind, type MyTimetables } from "../lib/api/portal";
import type { Leave } from "../lib/api/attendance";
import { isoDay } from "../lib/api/attendance";
import { periodsFor } from "../lib/api/timetable";
import { errorMessage, ApiError } from "../lib/api/client";

const ROLE: Record<string, string> = { class_teacher: "Class teacher", subject_teacher: "Subject teacher", co_teacher: "Co-teacher" };
const STATUS: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  rejected: "bg-red-50 text-red-700 border-red-200",
};
const pretty = (s: string) => s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

/**
 * A teacher's own day: today's periods (with any they're covering or that someone covers
 * for them), their classes and registers still to take, leave waiting, and their own leave.
 */
export default function TeacherDay({ onNavigate, canTakeRegister, canEnterMarks }: { onNavigate?: (module: string) => void; canTakeRegister?: boolean; canEnterMarks?: boolean }) {
  const [day, setDay] = useState<Day | null>(null);
  const [tt, setTt] = useState<MyTimetables | null>(null);
  const [leave, setLeave] = useState<Leave[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ from: isoDay(new Date()), to: isoDay(new Date()), kind: "casual" as StaffLeaveKind, reason: "" });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [h, t, l] = await Promise.all([
        myHome(),
        myTimetables().catch(() => null),
        myStaffLeave().catch(() => [] as Leave[]),
      ]);
      setDay(h.teaching || null);
      setTt(t);
      setLeave(l);
    } catch (e) {
      toast.error(errorMessage(e, "Failed to load your day"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const send = async () => {
    if (form.reason.trim().length < 3) {
      toast.error("Please write a short reason");
      return;
    }
    setSaving(true);
    try {
      await askStaffLeave({ from_date: form.from, to_date: form.to, kind: form.kind, reason: form.reason.trim() });
      toast.success("Leave request sent to HR");
      setOpen(false);
      setForm((f) => ({ ...f, reason: "" }));
      setLeave(await myStaffLeave().catch(() => leave));
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) toast.error("Staff attendance isn't switched on at your school");
      else toast.error(errorMessage(e, "Couldn't send the leave request"));
    } finally {
      setSaving(false);
    }
  };

  const stat = (title: string, value: string, Icon: typeof Sun, bg: string, fg: string, note?: string) => (
    <Card className="border-gray-200 hover:shadow-md transition-shadow">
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

  const date = day?.date || isoDay(new Date());
  const grid = tt?.teaching;
  const todayIdx = weekday(date);
  const timeOf = (n: number) => (grid ? periodsFor(grid, todayIdx) : []).find((p) => p.n === n);
  const weekPeriods = grid ? grid.slots.length : 0;
  const periods = [...(day?.periods_today || [])].sort((a, b) => a.period - b.period);
  const teaching = periods.filter((p) => !p.covered_by_someone_else).length;

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-8">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center shadow-sm">
            <Sun className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">My Day</h1>
            <p className="text-gray-600 mt-1">{niceDate(date)}{grid ? ` · ${weekPeriods} periods a week` : ""}</p>
          </div>
        </div>
        <Button onClick={() => setOpen(true)} className="flex items-center gap-2 bg-primary hover:bg-primary/90"><Plus className="w-4 h-4" />Ask for Leave</Button>
      </motion.div>

      {loading && <DataLoader label="Loading your day" />}

      {!loading && !day && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center text-gray-600 mb-6">
          You aren't assigned to a class or subject this year. The school office sets this up in Timetable, Teaching Load.
        </div>
      )}

      {day && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {stat("Periods Today", String(teaching), Clock, "bg-blue-50", "text-blue-600", periods.length > teaching ? `${periods.length - teaching} covered by someone else` : undefined)}
            {stat("Registers to Take", String(day.registers_to_take), ClipboardCheck, "bg-amber-50", "text-amber-600")}
            {stat("Leave Waiting", String(day.leave_waiting), CalendarDays, "bg-purple-50", "text-purple-600", "Students' leave to approve")}
            {stat("New Notices", String(day.unread_notices ?? 0), Bell, "bg-emerald-50", "text-emerald-600")}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <Card className="border-gray-200">
              <CardHeader className="pb-3"><CardTitle className="text-lg font-semibold text-gray-900 flex items-center gap-2"><Clock className="w-5 h-5 text-primary" />Today's Periods</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {periods.map((p) => {
                  const t = timeOf(p.period);
                  return (
                    <div key={`${p.period}-${p.section}`} className={`flex items-center justify-between p-3 rounded-xl border border-gray-100 ${p.covered_by_someone_else ? "opacity-60" : "hover:bg-gray-50/80"} transition-colors`}>
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-sm font-semibold">{p.period}</div>
                        <div>
                          <p className="font-medium text-gray-900">{[p.subject || (p.substitution ? "Substitution" : ""), p.section].filter(Boolean).join(" · ")}</p>
                          {p.covered_by_someone_else && <p className="text-xs text-gray-500">Another teacher is covering this</p>}
                          {p.substitution && <p className="text-xs text-amber-700">You're covering this period</p>}
                        </div>
                      </div>
                      {t && <span className="text-sm text-gray-500">{t.start} - {t.end}</span>}
                    </div>
                  );
                })}
                {!periods.length && <p className="text-sm text-gray-500 py-6 text-center">{todayIdx > 5 ? "No school today" : "No periods today"}</p>}
              </CardContent>
            </Card>

            <Card className="border-gray-200">
              <CardHeader className="pb-3"><CardTitle className="text-lg font-semibold text-gray-900 flex items-center gap-2"><CalendarDays className="w-5 h-5 text-primary" />Today at School</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {day.today.map((e, i) => (
                  <div key={i} className="flex items-center justify-between p-3 rounded-xl border border-gray-100">
                    <div>
                      <p className="font-medium text-gray-900">{e.title}</p>
                      <p className="text-xs text-gray-500">{pretty(e.kind)}</p>
                    </div>
                    <span className="text-sm text-gray-500">{e.to !== e.from ? `until ${niceDate(e.to)}` : "Today"}</span>
                  </div>
                ))}
                {!day.today.length && <p className="text-sm text-gray-500 py-6 text-center">Nothing special on the school calendar today</p>}
                <div className="flex flex-wrap gap-2 pt-2">
                  {canTakeRegister && onNavigate && (
                    <Button variant="outline" size="sm" onClick={() => onNavigate("attendance")} className="border-gray-200 hover:border-primary hover:text-primary flex items-center gap-1">Take Register<ArrowRight className="w-4 h-4" /></Button>
                  )}
                  {canEnterMarks && onNavigate && (
                    <Button variant="outline" size="sm" onClick={() => onNavigate("exams")} className="border-gray-200 hover:border-primary hover:text-primary flex items-center gap-1">Enter Marks<ArrowRight className="w-4 h-4" /></Button>
                  )}
                  {onNavigate && (
                    <Button variant="outline" size="sm" onClick={() => onNavigate("inbox")} className="border-gray-200 hover:border-primary hover:text-primary flex items-center gap-1">Notices<ArrowRight className="w-4 h-4" /></Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden mb-6">
            <div className="p-6 border-b border-gray-100">
              <h3 className="font-semibold text-gray-900 flex items-center gap-2"><Users className="w-5 h-5 text-primary" />My Classes</h3>
            </div>
            <Table>
              <TableHeader>
                <TableRow className="border-b border-gray-100 bg-gray-50/50">
                  <TableHead className="font-semibold text-gray-900 py-4">Section</TableHead>
                  <TableHead className="font-semibold text-gray-900">Subject</TableHead>
                  <TableHead className="font-semibold text-gray-900">Role</TableHead>
                  <TableHead className="font-semibold text-gray-900">Today's Register</TableHead>
                  <TableHead className="font-semibold text-gray-900 text-right">Leave to Approve</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {day.classes.map((c) => (
                  <TableRow key={`${c.section_id}-${c.subject}-${c.role}`} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                    <TableCell className="py-3 font-medium text-gray-900">{c.section}</TableCell>
                    <TableCell className="text-gray-700">{c.subject || "-"}</TableCell>
                    <TableCell><Badge className="bg-blue-50 text-blue-700 border-blue-200 border font-medium">{ROLE[c.role] || pretty(c.role)}</Badge></TableCell>
                    <TableCell>
                      {c.register_taken_today === undefined ? <span className="text-gray-400">-</span>
                        : c.register_taken_today ? <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 border font-medium">Taken</Badge>
                        : <Badge className="bg-amber-50 text-amber-700 border-amber-200 border font-medium">Not taken yet</Badge>}
                    </TableCell>
                    <TableCell className="text-right text-gray-700">{c.leave_waiting ?? "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="p-6 border-b border-gray-100">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2"><GraduationCap className="w-5 h-5 text-primary" />My Leave</h3>
          <p className="text-sm text-gray-500 mt-1">HR approves staff leave</p>
        </div>
        <Table>
          <TableHeader>
            <TableRow className="border-b border-gray-100 bg-gray-50/50">
              <TableHead className="font-semibold text-gray-900 py-4">Dates</TableHead>
              <TableHead className="font-semibold text-gray-900">Type</TableHead>
              <TableHead className="font-semibold text-gray-900">Reason</TableHead>
              <TableHead className="font-semibold text-gray-900">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {leave.map((l) => (
              <TableRow key={l.id} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                <TableCell className="py-3 text-gray-700">{niceDate(l.from)}{l.to !== l.from ? ` - ${niceDate(l.to)}` : ""}</TableCell>
                <TableCell className="text-gray-700">{pretty(l.kind)}</TableCell>
                <TableCell className="text-gray-700 max-w-xs truncate" title={l.reason}>{l.reason}{l.decision_note ? <span className="block text-xs text-gray-500">{l.decision_note}</span> : null}</TableCell>
                <TableCell><Badge className={`border font-medium ${STATUS[l.status] || STATUS.pending}`}>{pretty(l.status)}</Badge></TableCell>
              </TableRow>
            ))}
            {!leave.length && <TableRow><TableCell colSpan={4} className="text-center text-gray-500 py-12">No leave requests</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center"><CalendarDays className="w-5 h-5 text-primary" /></div>
              Ask for Leave
            </DialogTitle>
            <DialogDescription>HR sees your request and decides.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">From *</Label>
                <Input type="date" value={form.from} onChange={(e) => setForm((f) => ({ ...f, from: e.target.value, to: f.to < e.target.value ? e.target.value : f.to }))} className="h-11 border-gray-200 focus:border-primary" />
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">To *</Label>
                <Input type="date" min={form.from} value={form.to} onChange={(e) => setForm((f) => ({ ...f, to: e.target.value }))} className="h-11 border-gray-200 focus:border-primary" />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Type</Label>
              <Select value={form.kind} onValueChange={(v) => setForm((f) => ({ ...f, kind: v as StaffLeaveKind }))}>
                <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="casual">Casual</SelectItem>
                  <SelectItem value="sick">Sick</SelectItem>
                  <SelectItem value="earned">Earned</SelectItem>
                  <SelectItem value="maternity">Maternity</SelectItem>
                  <SelectItem value="duty">On duty</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Reason *</Label>
              <Textarea value={form.reason} maxLength={500} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} placeholder="For example, a family function in Ajmer" className="border-gray-200 focus:border-primary" />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <Button variant="outline" onClick={() => setOpen(false)} className="border-gray-200">Cancel</Button>
              <Button onClick={send} disabled={saving} className="bg-primary hover:bg-primary/90">{saving ? "Sending..." : "Send Request"}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
