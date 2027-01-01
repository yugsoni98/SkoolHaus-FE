import { useState, useEffect, useCallback } from "react";
import { motion } from "motion/react";
import { Calendar, CheckCircle2, XCircle, Clock, Users, Download, AlertTriangle, Plus, UserCheck, Save } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Badge } from "./ui/badge";
import { Card, CardContent } from "./ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "./ui/tabs";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { Label } from "./ui/label";
import { toast } from "sonner@2.0.3";
import {
  getSheet, saveSheet, voidSheet, listLeave, requestLeave, decideLeave, shortage, markStaffDay, listStaffLeave,
  decideStaffLeave, isoDay, attendanceSetup, queueSheet, isOffline, type Sheet, type Mark, type Leave, type StaffDay,
  staffDayFull, saveAttendanceSetting, type StaffDayRules,
  type AttendanceSetup,
} from "../lib/api/attendance";
import { DevicesPanel, UdiseCard, OfflineBanner, RegisterButtons } from "./AttendanceExtras";
import { activeYear, listClasses, text, type SchoolClass, type Year } from "../lib/api/academic";
import { listStudents, listStaff } from "../lib/api/people";
import { parseCsv, saveCsv } from "../lib/api/fees";
import { errorMessage, ApiError } from "../lib/api/client";
import { canDo } from "../lib/api/session";

interface AttendanceManagementProps {
  sub_modules?: { id: number; name: string }[];
}

const MARKS: { value: Mark; short: string; label: string; on: string }[] = [
  { value: "P", short: "P", label: "Present", on: "bg-emerald-500 text-white border-emerald-500" },
  { value: "A", short: "A", label: "Absent", on: "bg-red-500 text-white border-red-500" },
  { value: "L", short: "L", label: "Late", on: "bg-amber-500 text-white border-amber-500" },
  { value: "H", short: "½", label: "Half day", on: "bg-orange-500 text-white border-orange-500" },
  { value: "LV", short: "LV", label: "On leave", on: "bg-purple-500 text-white border-purple-500" },
  { value: "OD", short: "OD", label: "On duty", on: "bg-blue-500 text-white border-blue-500" },
];

const STAFF_STATUS = [
  { value: "present", label: "Present" },
  { value: "absent", label: "Absent" },
  { value: "half_day", label: "Half day" },
  { value: "leave", label: "On leave" },
  { value: "on_duty", label: "On duty" },
];

const TONE: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  rejected: "bg-red-50 text-red-700 border-red-200",
};

const label = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
const shortDate = (s: string) => new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

export default function AttendanceManagement({ sub_modules = [] }: AttendanceManagementProps) {
  const canManage = sub_modules.some((s) => s.name.startsWith("Add"));
  const [tab, setTab] = useState("register");
  const [year, setYear] = useState<Year | null>(null);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [day, setDay] = useState(isoDay(new Date()));
  const [setup, setSetup] = useState<AttendanceSetup | null>(null);
  const [period, setPeriod] = useState(1);
  const [queuedTick, setQueuedTick] = useState(0);

  // Register
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [marks, setMarks] = useState<Record<string, Mark>>({});
  const [saving, setSaving] = useState(false);

  // Leave
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [leaveFilter, setLeaveFilter] = useState("pending");
  const [names, setNames] = useState<Record<string, string>>({});
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaveForm, setLeaveForm] = useState({ student_id: "", from: isoDay(new Date()), to: isoDay(new Date()), kind: "medical", reason: "" });

  // Shortage
  const [short, setShort] = useState<{ header: string[]; rows: string[][]; csv: string } | null>(null);

  // Staff
  const [staff, setStaff] = useState<StaffDay[]>([]);
  const [staffLeaves, setStaffLeaves] = useState<Leave[]>([]);
  const [staffNames, setStaffNames] = useState<Record<string, string>>({});
  const [rules, setRules] = useState<StaffDayRules | null>(null);
  const [rulesForm, setRulesForm] = useState({ day_starts: "09:00", late_grace_minutes: "10", double_tap_minutes: "2", future_minutes: "30" });
  const canSetRules = canDo("platform.setting.manage", true);

  useEffect(() => {
    (async () => {
      try {
        const y = await activeYear();
        setYear(y);
        attendanceSetup().then(setSetup).catch(() => setSetup({ mode: "daily", periods_per_day: 8, minimum_percent: 75, edit_window_hours: 48 }));
        const list = y ? await listClasses(y.id) : [];
        setClasses(list);
        const first: any = list[0];
        if (first?.sections?.[0]) {
          setClassId(first.id);
          setSectionId(String(first.sections[0].id));
        }
      } catch (e) {
        toast.error(errorMessage(e, "Failed to load classes"));
      }
    })();
  }, []);

  const sections: { id: string; name: string }[] = ((classes.find((c) => c.id === classId) as any)?.sections || []).map((x: any) => ({ id: String(x.id), name: String(x.name) }));
  const className = (c: SchoolClass) => text(c.name) || `Class ${c.grade_level}`;

  const periodNow = setup?.mode === "period" ? period : 0;

  const [voidOpen, setVoidOpen] = useState(false);
  const [voidWhy, setVoidWhy] = useState("");
  const canVoid = canDo("attendance.edit_late");

  const voidRegister = async () => {
    if (!sheet || voidWhy.trim().length < 3) { toast.error("Give a reason to void the register"); return; }
    try {
      await voidSheet(sheet.section_id, { date: sheet.date, period: sheet.period as number, reason: voidWhy.trim() });
      toast.success("Register voided; it no longer counts in attendance figures");
      setVoidOpen(false);
      setVoidWhy("");
      await loadSheet();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to void the register"));
    }
  };

  const loadSheet = useCallback(async () => {
    if (!sectionId || !setup) return;
    try {
      const s = await getSheet(sectionId, day, periodNow);
      setSheet(s);
      setMarks(Object.fromEntries(s.students.map((x) => [x.student_id, (x.mark || (x.on_leave ? "LV" : "P")) as Mark])));
      setNames((n) => ({ ...n, ...Object.fromEntries(s.students.map((x) => [x.student_id, x.name])) }));
    } catch (e) {
      setSheet(null);
      toast.error(errorMessage(e, "Failed to load the register"));
    }
  }, [sectionId, day, setup, periodNow]);

  const loadLeaves = useCallback(async () => {
    try {
      const list = await listLeave({ ...(sectionId ? { section_id: sectionId } : {}), status: leaveFilter === "all" ? "" : leaveFilter });
      setLeaves(list);
      const missing = list.some((l) => l.student_id && !names[l.student_id]);
      if (missing && sectionId) {
        const kids = await listStudents({ section_id: sectionId });
        setNames((n) => ({ ...n, ...Object.fromEntries(kids.map((k) => [k.id, k.name])) }));
      }
    } catch (e) {
      toast.error(errorMessage(e, "Failed to load leave requests"));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectionId, leaveFilter]);

  const loadShort = useCallback(async () => {
    if (!year) return;
    try {
      const csv = await shortage(year.id, day);
      const [header = [], ...rows] = parseCsv(csv);
      setShort({ header, rows, csv });
    } catch (e) {
      toast.error(errorMessage(e, "Failed to load the shortage list"));
    }
  }, [year?.id, day]);

  const loadStaff = useCallback(async () => {
    try {
      const [full, l] = await Promise.all([staffDayFull(day), canManage ? listStaffLeave("pending").catch(() => []) : Promise.resolve([])]);
      const d = full.items;
      setStaff(d);
      setRules(full.rules);
      if (full.rules) setRulesForm({ day_starts: full.rules.day_starts, late_grace_minutes: String(full.rules.late_grace_minutes), double_tap_minutes: String(full.rules.double_tap_minutes), future_minutes: String(full.rules.future_minutes) });
      setStaffLeaves(l);
      if (l.length) {
        const all = await listStaff().catch(() => []);
        setStaffNames(Object.fromEntries(all.map((s: any) => [s.id, s.name || ""])));
      }
    } catch (e) {
      toast.error(errorMessage(e, "Failed to load staff attendance"));
    }
  }, [day, canManage]);

  useEffect(() => {
    if (tab === "register") void loadSheet();
    if (tab === "leave") void loadLeaves();
    if (tab === "shortage") void loadShort();
    if (tab === "staff") void loadStaff();
  }, [tab, loadSheet, loadLeaves, loadShort, loadStaff]);

  const setAll = (m: Mark) => {
    if (!sheet) return;
    setMarks(Object.fromEntries(sheet.students.map((x) => [x.student_id, x.on_leave ? "LV" : m])));
  };

  const save = async () => {
    if (!sheet) return;
    setSaving(true);
    try {
      const body = {
        date: sheet.date,
        version: sheet.version,
        period: periodNow,
        marks: sheet.students.map((x) => ({ student_id: x.student_id, mark: marks[x.student_id] || "P" })),
      };
      try {
        const r = await saveSheet(sheet.section_id, body);
        toast.success(`Attendance saved: ${r.counts.P + r.counts.L} present, ${r.counts.A} absent`);
        void loadSheet();
      } catch (e) {
        if (!isOffline(e)) throw e;
        const sec = sections.find((x) => x.id === sheet.section_id);
        const cls = classes.find((c) => c.id === classId);
        queueSheet({ ...body, section_id: sheet.section_id, section_name: `${cls ? className(cls) : ""} ${sec?.name || ""}`.trim() });
        setQueuedTick((n) => n + 1);
        toast.success("No internet. The register is saved on this device and goes when you're back online.");
      }
    } catch (e) {
      if (e instanceof ApiError && e.code === "attendance.stale") {
        toast.error("Someone else changed this register. It has been reloaded; check it and save again.");
        void loadSheet();
      } else toast.error(errorMessage(e, "Attendance not saved"));
    } finally {
      setSaving(false);
    }
  };

  const saveLeave = async () => {
    if (!leaveForm.student_id || !leaveForm.reason.trim() || leaveForm.to < leaveForm.from) return toast.error("Choose the student, the dates and a reason");
    setSaving(true);
    try {
      await requestLeave({ student_id: leaveForm.student_id, from_date: leaveForm.from, to_date: leaveForm.to, kind: leaveForm.kind as "medical", reason: leaveForm.reason.trim() });
      toast.success("Leave request added; another staff member approves it");
      setLeaveOpen(false);
      void loadLeaves();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const decide = async (l: Leave, ok: boolean, isStaff = false) => {
    try {
      if (isStaff && ok) {
        const r = await decideStaffLeave(l.id, ok);
        const off = r.days_off?.length ? `; ${r.days_off.length} weekly off or holiday ${r.days_off.length === 1 ? "day" : "days"} left as ${r.days_off.length === 1 ? "it was" : "they were"}` : "";
        toast.success(`Leave approved for ${r.days_marked ?? 0} school ${r.days_marked === 1 ? "day" : "days"}${off}`);
        if (r.clashes?.length) toast.warning(`Present on ${r.clashes.map(shortDate).join(", ")}: kept as present. Check ${r.clashes.length === 1 ? "that day" : "those days"}.`);
      } else {
        await (isStaff ? decideStaffLeave(l.id, ok) : decideLeave(l.id, ok));
        toast.success(ok ? "Leave approved" : "Leave rejected");
      }
      void (isStaff ? loadStaff() : loadLeaves());
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const saveRules = async () => {
    const num = (v: string, lo: number, hi: number) => Math.min(hi, Math.max(lo, parseInt(v, 10) || 0));
    if (!/^\d{2}:\d{2}$/.test(rulesForm.day_starts)) return toast.error("Give the start time like 09:00");
    setSaving(true);
    try {
      await saveAttendanceSetting("staff_day_starts", rulesForm.day_starts);
      await saveAttendanceSetting("staff_late_grace_minutes", num(rulesForm.late_grace_minutes, 0, 240));
      await saveAttendanceSetting("punch_double_tap_minutes", num(rulesForm.double_tap_minutes, 0, 30));
      await saveAttendanceSetting("punch_future_minutes", num(rulesForm.future_minutes, 1, 1440));
      toast.success("Punch rules saved");
      void loadStaff();
    } catch (e) {
      toast.error(errorMessage(e, "Punch rules not saved"));
    } finally {
      setSaving(false);
    }
  };

  const flagBadges = (s: StaffDay) => (s.flags || []).map((f) => {
    const text = f === "missing_out" ? "Missing out" : f === "late" ? `Late${s.late_minutes ? ` ${s.late_minutes} min` : ""}` : f === "leave_clash" ? (s.status === "leave" ? "Punched in on leave" : "On leave, but present") : f === "clock" ? `${s.ignored_punches} ${s.ignored_punches === 1 ? "punch" : "punches"} not counted (machine clock)` : f;
    const tone = f === "leave_clash" ? "bg-red-50 text-red-700 border-red-200" : f === "clock" ? "bg-slate-50 text-slate-700 border-slate-200" : "bg-amber-50 text-amber-700 border-amber-200";
    return <Badge key={f} className={`border font-medium ${tone}`}>{text}</Badge>;
  });

  const staffMark = async (s: StaffDay, status: string) => {
    try {
      await markStaffDay({ staff_id: s.staff_id, date: day, status: status as "present" });
      setStaff((list) => list.map((x) => (x.staff_id === s.staff_id ? { ...x, status, source: "manual" } : x)));
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const counts = sheet ? sheet.students.reduce((a, x) => { const m = marks[x.student_id]; a[m] = (a[m] || 0) + 1; return a; }, {} as Record<string, number>) : {};
  const present = (counts.P || 0) + (counts.L || 0) + (counts.OD || 0) + (counts.H || 0) / 2;
  const rate = sheet && sheet.students.length ? Math.round((present * 1000) / sheet.students.length) / 10 : 0;
  const pctCol = short ? short.header.findIndex((h) => h.toLowerCase() === "percent") : -1;

  const stat = (title: string, value: string, Icon: typeof Users, bg: string, fg: string) => (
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

  const pickers = (withSection = true) => (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6 flex flex-col lg:flex-row gap-4">
      {withSection && (
        <>
          <Select value={classId} onValueChange={(v) => { setClassId(v); const c: any = classes.find((x) => x.id === v); setSectionId(c?.sections?.[0] ? String(c.sections[0].id) : ""); }}>
            <SelectTrigger className="h-11 lg:w-48 border-gray-200 focus:border-primary"><SelectValue placeholder="Select class" /></SelectTrigger>
            <SelectContent>{classes.map((c) => <SelectItem key={c.id} value={c.id}>{className(c)}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={sectionId} onValueChange={setSectionId}>
            <SelectTrigger className="h-11 lg:w-40 border-gray-200 focus:border-primary"><SelectValue placeholder="Select section" /></SelectTrigger>
            <SelectContent>{sections.map((s) => <SelectItem key={s.id} value={s.id}>Section {s.name}</SelectItem>)}</SelectContent>
          </Select>
        </>
      )}
      <Input type="date" value={day} max={isoDay(new Date())} onChange={(e) => setDay(e.target.value)} className="h-11 lg:w-48 border-gray-200 focus:border-primary" />
      {withSection && setup?.mode === "period" && (
        <Select value={String(period)} onValueChange={(v) => setPeriod(Number(v))}>
          <SelectTrigger className="h-11 lg:w-36 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
          <SelectContent>{Array.from({ length: setup.periods_per_day }, (_, i) => i + 1).map((n) => <SelectItem key={n} value={String(n)}>Period {n}</SelectItem>)}</SelectContent>
        </Select>
      )}
    </div>
  );

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-8">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center shadow-sm">
            <Calendar className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Attendance</h1>
            <p className="text-gray-600 mt-1">Daily register, leave and the below-75% list{year ? ` for ${year.name}` : ""}</p>
          </div>
        </div>
      </motion.div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-6">
          <TabsTrigger value="register">Register</TabsTrigger>
          <TabsTrigger value="leave">Leave Requests</TabsTrigger>
          <TabsTrigger value="shortage">Below 75%</TabsTrigger>
          {canDo("attendance.staff.read") && <TabsTrigger value="staff">Staff</TabsTrigger>}
          {canDo("attendance.device.manage", true) && <TabsTrigger value="devices">Punch Machines</TabsTrigger>}
        </TabsList>

        {canDo("attendance.device.manage", true) && <TabsContent value="devices">{tab === "devices" && <DevicesPanel />}</TabsContent>}

        {/* Register ----------------------------------------------------------------------- */}
        <TabsContent value="register">
          <OfflineBanner tick={queuedTick} onSent={() => void loadSheet()} />
          {pickers()}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {stat("Students", String(sheet?.students.length ?? 0), Users, "bg-blue-50", "text-blue-600")}
            {stat("Present", String((counts.P || 0) + (counts.L || 0) + (counts.OD || 0)), CheckCircle2, "bg-emerald-50", "text-emerald-600")}
            {stat("Absent", String(counts.A || 0), XCircle, "bg-red-50", "text-red-600")}
            {stat("Attendance", `${rate}%`, Clock, "bg-amber-50", "text-amber-600")}
          </div>
          {sheet && !sheet.working_day && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6 text-sm text-amber-800">This day is a holiday or weekly off in the school calendar.{sheet.taken ? " A register taken on this day no longer counts in attendance figures." : ""}</div>
          )}
          {sheet && sheet.working_day && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-6 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  {sheet.voided ? (
                    <Badge className="bg-slate-50 text-slate-700 border-slate-200 border font-medium" title={sheet.void_reason || undefined}>Voided</Badge>
                  ) : sheet.taken ? (
                    <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 border font-medium">Taken</Badge>
                  ) : (
                    <Badge className="bg-amber-50 text-amber-700 border-amber-200 border font-medium">Not taken yet</Badge>
                  )}
                  {sheet.voided ? <span className="text-sm text-gray-500">Voided{sheet.void_reason ? `: ${sheet.void_reason}` : ""}. It counts nowhere.</span> : !sheet.editable && <span className="text-sm text-gray-500">This register is locked for editing</span>}
                  {canVoid && sheet.taken && !sheet.voided && (
                    <Button variant="outline" size="sm" onClick={() => setVoidOpen(true)} className="border-gray-200 hover:border-red-500 hover:text-red-600">Void Register</Button>
                  )}
                </div>
                <RegisterButtons sectionId={sheet.section_id} sectionName={`${(() => { const c = classes.find((x) => x.id === classId); return c ? className(c) : ""; })()} ${sections.find((x) => x.id === sheet.section_id)?.name || ""}`.trim()} month={sheet.date.slice(0, 7)} />
                {sheet.editable && (
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => setAll("P")} className="border-gray-200 hover:border-emerald-500 hover:text-emerald-700">All present</Button>
                    <Button variant="outline" size="sm" onClick={() => setAll("A")} className="border-gray-200 hover:border-red-500 hover:text-red-600">All absent</Button>
                    <Button size="sm" disabled={saving || !sheet.students.length} onClick={save} className="flex items-center gap-2 bg-primary hover:bg-primary/90">
                      <Save className="w-4 h-4" />{saving ? "Saving..." : "Save Attendance"}
                    </Button>
                  </div>
                )}
              </div>
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-gray-100 bg-gray-50/50">
                    <TableHead className="font-semibold text-gray-900 py-4 w-20">Roll No</TableHead>
                    <TableHead className="font-semibold text-gray-900">Student</TableHead>
                    <TableHead className="font-semibold text-gray-900">Mark</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sheet.students.map((x) => (
                    <TableRow key={x.student_id} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                      <TableCell className="py-3 font-mono text-gray-600">{x.roll_number ?? "-"}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="w-9 h-9 border-2 border-white shadow-sm">
                            <AvatarFallback className="bg-primary/10 text-primary font-medium text-sm">{x.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}</AvatarFallback>
                          </Avatar>
                          <div>
                            <div className="font-medium text-gray-900">{x.name}</div>
                            {x.on_leave && <div className="text-xs text-purple-600">On approved leave</div>}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1.5">
                          {MARKS.map((m) => {
                            const on = marks[x.student_id] === m.value;
                            return (
                              <button key={m.value} type="button" title={m.label} disabled={!sheet.editable}
                                onClick={() => setMarks((all) => ({ ...all, [x.student_id]: m.value }))}
                                className={`min-w-9 h-9 px-2 rounded-lg border text-sm font-semibold transition-colors ${on ? m.on : "bg-white text-gray-500 border-gray-200 hover:border-primary"} disabled:opacity-60`}>
                                {m.short}
                              </button>
                            );
                          })}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {!sheet.students.length && (
                    <TableRow><TableCell colSpan={3} className="text-center text-gray-500 py-12">No students in this section</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        {/* Leave ---------------------------------------------------------------------------- */}
        <TabsContent value="leave">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6 flex flex-col lg:flex-row gap-4 justify-between">
            <div className="flex flex-col lg:flex-row gap-4">
              <Select value={classId} onValueChange={(v) => { setClassId(v); const c: any = classes.find((x) => x.id === v); setSectionId(c?.sections?.[0] ? String(c.sections[0].id) : ""); }}>
                <SelectTrigger className="h-11 lg:w-48 border-gray-200 focus:border-primary"><SelectValue placeholder="Select class" /></SelectTrigger>
                <SelectContent>{classes.map((c) => <SelectItem key={c.id} value={c.id}>{className(c)}</SelectItem>)}</SelectContent>
              </Select>
              <Select value={sectionId} onValueChange={setSectionId}>
                <SelectTrigger className="h-11 lg:w-40 border-gray-200 focus:border-primary"><SelectValue placeholder="Select section" /></SelectTrigger>
                <SelectContent>{sections.map((s) => <SelectItem key={s.id} value={s.id}>Section {s.name}</SelectItem>)}</SelectContent>
              </Select>
              <Select value={leaveFilter} onValueChange={setLeaveFilter}>
                <SelectTrigger className="h-11 lg:w-40 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Waiting</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                  <SelectItem value="all">All</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button disabled={!sectionId} onClick={async () => {
              const kids = await listStudents({ section_id: sectionId }).catch(() => []);
              setNames((n) => ({ ...n, ...Object.fromEntries(kids.map((k) => [k.id, k.name])) }));
              setLeaveForm({ student_id: kids[0]?.id || "", from: isoDay(new Date()), to: isoDay(new Date()), kind: "medical", reason: "" });
              setLeaveOpen(true);
            }} className="flex items-center gap-2 bg-primary hover:bg-primary/90">
              <Plus className="w-4 h-4" />Add Leave
            </Button>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-gray-100 bg-gray-50/50">
                  <TableHead className="font-semibold text-gray-900 py-4">Student</TableHead>
                  <TableHead className="font-semibold text-gray-900">Dates</TableHead>
                  <TableHead className="font-semibold text-gray-900">Type</TableHead>
                  <TableHead className="font-semibold text-gray-900">Reason</TableHead>
                  <TableHead className="font-semibold text-gray-900">Status</TableHead>
                  <TableHead className="font-semibold text-gray-900"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leaves.map((l) => (
                  <TableRow key={l.id} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                    <TableCell className="py-4 font-medium text-gray-900">{(l.student_id && names[l.student_id]) || "Student"}</TableCell>
                    <TableCell className="text-gray-700">{l.from === l.to ? shortDate(l.from) : `${shortDate(l.from)} to ${shortDate(l.to)}`}</TableCell>
                    <TableCell><Badge variant="outline" className="bg-purple-50 border-purple-200 text-purple-700">{label(l.kind)}</Badge></TableCell>
                    <TableCell className="text-sm text-gray-600 max-w-xs">{l.reason}</TableCell>
                    <TableCell><Badge className={`${TONE[l.status] || ""} border font-medium`}>{label(l.status === "pending" ? "waiting" : l.status)}</Badge></TableCell>
                    <TableCell>
                      {l.status === "pending" && (
                        <div className="flex gap-2 justify-end">
                          <Button size="sm" variant="outline" onClick={() => decide(l, true)} className="border-gray-200 hover:border-emerald-500 hover:text-emerald-700">Approve</Button>
                          <Button size="sm" variant="outline" onClick={() => decide(l, false)} className="border-gray-200 hover:border-red-500 hover:text-red-600">Reject</Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {!leaves.length && <TableRow><TableCell colSpan={6} className="text-center text-gray-500 py-12">No leave requests</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* Below 75% --------------------------------------------------------------------------- */}
        <TabsContent value="shortage">
          {year && canDo("attendance.report.read", true) && <UdiseCard yearId={year.id} />}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6 flex flex-col lg:flex-row gap-4 lg:items-end justify-between">
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Counted up to</Label>
              <Input type="date" value={day} max={isoDay(new Date())} onChange={(e) => setDay(e.target.value)} className="h-11 w-48 border-gray-200 focus:border-primary" />
            </div>
            <Button variant="outline" disabled={!short} onClick={() => short && saveCsv(short.csv, `attendance-below-minimum-${day}.csv`)} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary">
              <Download className="w-4 h-4" />Download CSV
            </Button>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {stat("Below the Minimum", String(short?.rows.length ?? 0), AlertTriangle, "bg-red-50", "text-red-600")}
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-gray-100 bg-gray-50/50">
                  {(short?.header || []).map((h) => <TableHead key={h} className="font-semibold text-gray-900 py-4 whitespace-nowrap">{h}</TableHead>)}
                </TableRow>
              </TableHeader>
              <TableBody>
                {short?.rows.map((r, i) => (
                  <TableRow key={i} className="border-b border-gray-50 hover:bg-gray-50/50">
                    {r.map((c, j) => (
                      <TableCell key={j} className="whitespace-nowrap">
                        {j === pctCol ? <Badge className={`border font-medium ${parseFloat(c) < 60 ? "bg-red-50 text-red-700 border-red-200" : "bg-amber-50 text-amber-700 border-amber-200"}`}>{c}%</Badge> : c}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
                {short && !short.rows.length && <TableRow><TableCell colSpan={Math.max(1, short.header.length)} className="text-center text-gray-500 py-12">Every student is above the minimum</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* Staff --------------------------------------------------------------------------------- */}
        <TabsContent value="staff">
          {pickers(false)}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {stat("Staff", String(staff.length), Users, "bg-blue-50", "text-blue-600")}
            {stat("Present", String(staff.filter((s) => ["present", "on_duty", "half_day"].includes(s.status)).length), UserCheck, "bg-emerald-50", "text-emerald-600")}
            {stat("Absent or on Leave", String(staff.filter((s) => ["absent", "leave"].includes(s.status)).length), XCircle, "bg-red-50", "text-red-600")}
            {stat("Not Marked", String(staff.filter((s) => s.status === "unmarked").length), Clock, "bg-amber-50", "text-amber-600")}
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden mb-6">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-gray-100 bg-gray-50/50">
                  <TableHead className="font-semibold text-gray-900 py-4">Staff Member</TableHead>
                  <TableHead className="font-semibold text-gray-900">In / Out</TableHead>
                  <TableHead className="font-semibold text-gray-900">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staff.map((s) => (
                  <TableRow key={s.staff_id} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                    <TableCell className="py-4">
                      <div className="font-medium text-gray-900">{s.name}</div>
                      {s.employee_code && <div className="text-xs font-mono text-gray-500">{s.employee_code}</div>}
                    </TableCell>
                    <TableCell className="text-sm text-gray-600 font-mono">
                      {s.first_in ? new Date(s.first_in).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "-"}
                      {" / "}
                      {s.last_out ? new Date(s.last_out).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "-"}
                      {(s.flags || []).length > 0 && <div className="flex flex-wrap gap-1 mt-1 font-sans">{flagBadges(s)}</div>}
                    </TableCell>
                    <TableCell>
                      {canManage && s.source !== "device" ? (
                        <Select value={s.status === "unmarked" ? "" : s.status} onValueChange={(v) => staffMark(s, v)}>
                          <SelectTrigger className="h-9 w-40 border-gray-200 focus:border-primary"><SelectValue placeholder="Not marked" /></SelectTrigger>
                          <SelectContent>{STAFF_STATUS.map((x) => <SelectItem key={x.value} value={x.value}>{x.label}</SelectItem>)}</SelectContent>
                        </Select>
                      ) : (
                        <Badge variant="outline">{label(s.status)}</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {!staff.length && <TableRow><TableCell colSpan={3} className="text-center text-gray-500 py-12">No staff yet</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
          {canSetRules && rules && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
              <h3 className="font-semibold text-gray-900 mb-1">Punch rules</h3>
              <p className="text-sm text-gray-600 mb-4">How the punch machines' records become staff days.</p>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-gray-700">Day starts at</Label>
                  <Input type="time" value={rulesForm.day_starts} onChange={(e) => setRulesForm((f) => ({ ...f, day_starts: e.target.value }))} className="h-11 border-gray-200 focus:border-primary font-mono" />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-gray-700">Late after (minutes' grace)</Label>
                  <Input inputMode="numeric" value={rulesForm.late_grace_minutes} onChange={(e) => setRulesForm((f) => ({ ...f, late_grace_minutes: e.target.value }))} className="h-11 border-gray-200 focus:border-primary font-mono" />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-gray-700">Taps within (minutes) are one</Label>
                  <Input inputMode="numeric" value={rulesForm.double_tap_minutes} onChange={(e) => setRulesForm((f) => ({ ...f, double_tap_minutes: e.target.value }))} className="h-11 border-gray-200 focus:border-primary font-mono" />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-gray-700">Ignore punches ahead by (minutes)</Label>
                  <Input inputMode="numeric" value={rulesForm.future_minutes} onChange={(e) => setRulesForm((f) => ({ ...f, future_minutes: e.target.value }))} className="h-11 border-gray-200 focus:border-primary font-mono" />
                </div>
              </div>
              <div className="flex justify-end mt-4">
                <Button disabled={saving} onClick={saveRules} className="bg-primary hover:bg-primary/90">Save Rules</Button>
              </div>
            </div>
          )}
          {staffLeaves.length > 0 && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="p-6 border-b border-gray-100"><h3 className="font-semibold text-gray-900">Staff leave waiting for approval</h3></div>
              <Table>
                <TableBody>
                  {staffLeaves.map((l) => (
                    <TableRow key={l.id} className="border-b border-gray-50">
                      <TableCell className="py-4 font-medium">{(l.staff_id && staffNames[l.staff_id]) || "Staff member"}</TableCell>
                      <TableCell>{l.from === l.to ? shortDate(l.from) : `${shortDate(l.from)} to ${shortDate(l.to)}`}</TableCell>
                      <TableCell><Badge variant="outline">{label(l.kind)}</Badge></TableCell>
                      <TableCell className="text-sm text-gray-600">{l.reason}</TableCell>
                      <TableCell>
                        <div className="flex gap-2 justify-end">
                          <Button size="sm" variant="outline" onClick={() => decide(l, true, true)} className="border-gray-200 hover:border-emerald-500 hover:text-emerald-700">Approve</Button>
                          <Button size="sm" variant="outline" onClick={() => decide(l, false, true)} className="border-gray-200 hover:border-red-500 hover:text-red-600">Reject</Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={voidOpen} onOpenChange={setVoidOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Void Register</DialogTitle>
            <DialogDescription>For a register taken by mistake. It stays on record but leaves every attendance figure, and absence messages it sent are withdrawn. The reason is kept in the audit log.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <Input value={voidWhy} onChange={(e) => setVoidWhy(e.target.value)} placeholder="e.g., Taken for the wrong section" className="h-11 border-gray-200 focus:border-primary" />
            <div className="flex gap-3 pt-2">
              <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setVoidOpen(false)}>Cancel</Button>
              <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={voidWhy.trim().length < 3} onClick={voidRegister}>Void</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={leaveOpen} onOpenChange={setLeaveOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center"><Calendar className="w-5 h-5 text-primary" /></div>
              Add Leave
            </DialogTitle>
            <DialogDescription>For a student of this section. Another staff member approves it.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Student *</Label>
              <Select value={leaveForm.student_id} onValueChange={(v) => setLeaveForm((f) => ({ ...f, student_id: v }))}>
                <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue placeholder="Select student" /></SelectTrigger>
                <SelectContent>{Object.entries(names).map(([id, n]) => <SelectItem key={id} value={id}>{n}</SelectItem>)}</SelectContent>
              </Select>
            </div>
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
              <Select value={leaveForm.kind} onValueChange={(v) => setLeaveForm((f) => ({ ...f, kind: v }))}>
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
              <Input value={leaveForm.reason} onChange={(e) => setLeaveForm((f) => ({ ...f, reason: e.target.value }))} placeholder="e.g., Fever, doctor advised rest" className="h-11 border-gray-200 focus:border-primary" />
            </div>
            <div className="flex gap-3 pt-4">
              <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setLeaveOpen(false)}>Cancel</Button>
              <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={saving} onClick={saveLeave}>Save</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
