import { useState, useEffect, useCallback } from "react";
import { motion } from "motion/react";
import { Clock, Plus, Wand2, Send, Users, BookOpen, UserX, Trash2, Lock, AlertTriangle, Bell, Printer, UserCheck } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Badge } from "./ui/badge";
import { Card, CardContent } from "./ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "./ui/tabs";
import { Label } from "./ui/label";
import { toast } from "sonner@2.0.3";
import {
  listBells, createBells, listTimetables, createTimetable, getGrid, putSlot, deleteSlot, generate, publish,
  listAssignments, assignTeacher, endAssignment, suggest, substitute, listSubstitutions, DAY_NAMES, listRooms, type Room,
  type BellSchedule, type BellPeriod, type TimetableRow, type Grid, type Slot, type Assignment, type SuggestPeriod,
  type Substitution, type SlotChange, editBells, periodsFor, cancelSubstitution, clashText, type Clash,
} from "../lib/api/timetable";
import { activeYear, listClasses, listSubjects, getPlan, putPlan, lineIn, text, type SchoolClass, type Year, type Subject, type Plan } from "../lib/api/academic";
import { listStaff, type StaffMember } from "../lib/api/people";
import { canDo } from "../lib/api/session";
import { isoDay } from "../lib/api/attendance";
import { RoomsPanel } from "./TimetableRooms";
import { printTable } from "../lib/print";
import { ApiError, errorMessage } from "../lib/api/client";

interface TimetableManagementProps {
  sub_modules?: { id: number; name: string }[];
}

const COLORS = [
  "bg-blue-50 border-blue-200 text-blue-800",
  "bg-emerald-50 border-emerald-200 text-emerald-800",
  "bg-purple-50 border-purple-200 text-purple-800",
  "bg-orange-50 border-orange-200 text-orange-800",
  "bg-pink-50 border-pink-200 text-pink-800",
  "bg-amber-50 border-amber-200 text-amber-800",
  "bg-cyan-50 border-cyan-200 text-cyan-800",
  "bg-indigo-50 border-indigo-200 text-indigo-800",
];

const DEFAULT_BELLS: BellPeriod[] = [
  { n: 1, start: "08:00", end: "08:40" },
  { n: 2, start: "08:40", end: "09:20" },
  { n: 3, start: "09:20", end: "10:00" },
  { break: "Recess", start: "10:00", end: "10:20" },
  { n: 4, start: "10:20", end: "11:00" },
  { n: 5, start: "11:00", end: "11:40" },
  { n: 6, start: "11:40", end: "12:20" },
  { break: "Lunch", start: "12:20", end: "12:50" },
  { n: 7, start: "12:50", end: "13:30" },
  { n: 8, start: "13:30", end: "14:10" },
];

export default function TimetableManagement({ sub_modules = [] }: TimetableManagementProps) {
  const canManage = sub_modules.some((s) => s.name.startsWith("Add"));
  const [tab, setTab] = useState("timetable");
  const [year, setYear] = useState<Year | null>(null);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [bells, setBells] = useState<BellSchedule[]>([]);
  const [timetables, setTimetables] = useState<TimetableRow[]>([]);
  const [ttId, setTtId] = useState("");
  const [view, setView] = useState<"section" | "teacher">("section");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [grid, setGrid] = useState<Grid | null>(null);
  const [busy, setBusy] = useState(false);
  const [genProgress, setGenProgress] = useState<number | null>(null);
  const [notes, setNotes] = useState<{ section: string; subject: string; reason: string }[]>([]);

  const [cell, setCell] = useState<{ day: number; period: number; slot: Slot | null } | null>(null);
  const [cellForm, setCellForm] = useState({ subject_id: "", teacher_id: "none", room_id: "none" });
  const [rooms, setRooms] = useState<Room[]>([]);

  const [bellOpen, setBellOpen] = useState(false);
  const [bellForm, setBellForm] = useState<{ id?: string; name: string; days: number[]; periods: BellPeriod[]; half_days: number[]; half_day_periods: BellPeriod[] }>({ name: "Regular day", days: [0, 1, 2, 3, 4, 5], periods: DEFAULT_BELLS, half_days: [], half_day_periods: [] });
  const [clashes, setClashes] = useState<Clash[]>([]);
  const [newOpen, setNewOpen] = useState(false);
  const [newName, setNewName] = useState("");

  // Teaching load
  const [loadClassId, setLoadClassId] = useState("");
  const [plan, setPlan] = useState<Plan | null>(null);
  const [ppw, setPpw] = useState<Record<string, string>>({});
  const [assignments, setAssignments] = useState<Assignment[]>([]);

  // Substitutions
  const [subDay, setSubDay] = useState(isoDay(new Date()));
  const [absent, setAbsent] = useState("");
  const [gaps, setGaps] = useState<SuggestPeriod[]>([]);
  const [subs, setSubs] = useState<Substitution[]>([]);
  const [chosen, setChosen] = useState<Record<string, string>>({});

  const tt = timetables.find((t) => t.id === ttId) || null;
  const pendingDraft = tt?.status === "published" ? timetables.find((t) => t.based_on_id === tt.id && t.status === "draft") || null : null;
  const statusText = (t: TimetableRow) => (t.status === "published" ? "Published" : t.status === "archived" ? "Archived" : t.based_on_id ? "Draft changes" : "Draft");
  const className = (c: SchoolClass) => text(c.name) || `Class ${c.grade_level}`;
  const sectionsOf = (cid: string): { id: string; name: string }[] => ((classes.find((c) => c.id === cid) as any)?.sections || []).map((x: any) => ({ id: String(x.id), name: String(x.name) }));
  const allSections = classes.flatMap((c: any) => (c.sections || []).map((s: any) => ({ id: String(s.id), name: `${className(c)} ${s.name}`, classId: c.id })));
  const staffName = (accountId: string | null) => (accountId ? staff.find((s) => s.account_id === accountId)?.name || "Teacher" : "");
  const subjectName = (id: string) => text(subjects.find((s) => s.id === id)?.name) || subjects.find((s) => s.id === id)?.code || "";
  const colorOf = (subjectId: string) => COLORS[Math.max(0, subjects.findIndex((s) => s.id === subjectId)) % COLORS.length];

  const loadBase = useCallback(async () => {
    try {
      const y = await activeYear();
      setYear(y);
      if (!y) return;
      const [cl, sb, st, bl, tts] = await Promise.all([listClasses(y.id), listSubjects(), (canManage || canDo("people.staff.read") ? listStaff().catch(() => []) : Promise.resolve([])), listBells(y.id), listTimetables(y.id)]);
      setClasses(cl);
      setSubjects(sb);
      setStaff(st as StaffMember[]);
      setBells(bl);
      setTimetables(tts);
      if (canManage) listRooms().then(setRooms).catch(() => setRooms([]));
      setTtId((prev) => prev || tts.find((t) => t.status === "published")?.id || tts[0]?.id || "");
      const first: any = cl[0];
      if (first) {
        setClassId((p) => p || first.id);
        setLoadClassId((p) => p || first.id);
        if (first.sections?.[0]) setSectionId((p) => p || String(first.sections[0].id));
      }
      const t0 = (st as StaffMember[])[0];
      if (t0) setTeacherId((p) => p || t0.account_id);
    } catch (e) {
      toast.error(errorMessage(e, "Failed to load the timetable"));
    }
  }, []);

  useEffect(() => { void loadBase(); }, [loadBase]);

  const loadGrid = useCallback(async () => {
    if (!ttId) { setGrid(null); return; }
    const q = view === "section" ? (sectionId ? { section_id: sectionId } : null) : (teacherId ? { teacher_id: teacherId } : null);
    if (!q) return;
    try {
      setGrid(await getGrid(ttId, q));
    } catch (e) {
      toast.error(errorMessage(e, "Failed to load the timetable"));
    }
  }, [ttId, view, sectionId, teacherId]);

  useEffect(() => { if (tab === "timetable") void loadGrid(); }, [tab, loadGrid]);

  const loadLoad = useCallback(async () => {
    if (!year || !loadClassId) return;
    try {
      const [p, a] = await Promise.all([getPlan(loadClassId), listAssignments(year.id)]);
      setPlan(p);
      setPpw(Object.fromEntries(p.lines.map((l) => [l.subject_id, String(l.periods_per_week ?? 0)])));
      setAssignments(a);
    } catch (e) {
      toast.error(errorMessage(e, "Failed to load the teaching load"));
    }
  }, [year?.id, loadClassId]);

  useEffect(() => { if (tab === "load") void loadLoad(); }, [tab, loadLoad]);

  const loadSubs = useCallback(async () => {
    try {
      setSubs(await listSubstitutions(subDay));
      if (year && absent) {
        const r = await suggest(year.id, subDay, absent);
        setGaps(r.periods);
        setChosen(Object.fromEntries(r.periods.map((p) => [p.slot_id, p.candidates[0]?.teacher_id || ""])));
      } else setGaps([]);
    } catch (e) {
      toast.error(errorMessage(e, "Failed to load substitutions"));
    }
  }, [year?.id, subDay, absent]);

  useEffect(() => { if (tab === "subs") void loadSubs(); }, [tab, loadSubs]);

  // Actions --------------------------------------------------------------------------------

  const run = async (fn: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    try {
      await fn();
      if (done) toast.success(done);
      return true;
    } catch (e) {
      toast.error(errorMessage(e));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const saveBells = () => run(async () => {
    if (!year) return;
    const half = bellForm.half_days.length ? { half_days: bellForm.half_days, half_day_periods: bellForm.half_day_periods } : { half_days: [], half_day_periods: [] };
    if (bellForm.id) await editBells(bellForm.id, { name: bellForm.name.trim() || undefined, ...half });
    else await createBells({ year_id: year.id, name: bellForm.name.trim() || "Regular day", days: bellForm.days, periods: bellForm.periods, ...half });
    setBellOpen(false);
    await loadBase();
  }, "Bell schedule saved");

  /** A half day starts as the full day's first four periods, with their times. */
  const halfDayFrom = (periods: BellPeriod[]): BellPeriod[] => {
    const out: BellPeriod[] = [];
    let n = 0;
    for (const p of periods) {
      if (p.n) n += 1;
      if (n > 4) break;
      if (p.n || out.length) out.push({ ...p });
    }
    while (out.length && out[out.length - 1].break !== undefined) out.pop();
    return out;
  };

  const newTimetable = () => run(async () => {
    if (!year) return;
    const t = await createTimetable(year.id, newName.trim() || `Timetable ${year.name}`);
    setNewOpen(false);
    await loadBase();
    setTtId(t.id);
  }, "Timetable created as a draft");

  const runGenerate = () => run(async () => {
    if (!tt) return;
    setGenProgress(0);
    const r = await generate(tt.id, (p) => setGenProgress(p)).finally(() => setGenProgress(null));
    setNotes(r.notes || []);
    toast.success(`${r.placed} of ${r.lessons} periods placed${r.unplaced ? `, ${r.unplaced} could not fit` : ""}`);
    await loadGrid();
  });

  const runPublish = async () => {
    if (!tt) return;
    setBusy(true);
    try {
      await publish(tt.id);
      setClashes([]);
      toast.success("Timetable published; teachers, students and parents now see it");
      await loadBase();
    } catch (e) {
      if (e instanceof ApiError && e.code === "timetable.clashes") {
        setClashes((e.details.clashes as Clash[]) || []);
        toast.error(e.message);
      } else toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const openCell = (day: number, period: number, slot: Slot | null) => {
    if (!canManage || view !== "section") return;
    setCell({ day, period, slot });
    setCellForm({ subject_id: slot?.subject_id || "", teacher_id: slot?.teacher_id || "none", room_id: slot?.room_id || "none" });
  };

  const teachersFor = (subjectId: string) => {
    const assigned = assignments.length ? assignments : [];
    const ids = new Set(assigned.filter((a) => a.section_id === sectionId && a.subject_id === subjectId).map((a) => a.account_id));
    return [...staff].sort((a, b) => Number(ids.has(b.account_id)) - Number(ids.has(a.account_id)));
  };

  /** A change to the published timetable lands in its draft copy: show that draft next. */
  const landed = async (where: SlotChange) => {
    if (tt && where.timetable_id !== tt.id) {
      toast.info("The published timetable stays as it is; your change is in its draft. Publish the draft when it is ready.");
      await loadBase();
      setTtId(where.timetable_id);
    } else {
      await loadGrid();
    }
  };

  const saveCell = () => run(async () => {
    if (!tt || !cell || !cellForm.subject_id) return;
    let target = tt.id;
    if (cell.slot) target = (await deleteSlot(tt.id, { section_id: sectionId, day: cell.day, period: cell.period, subject_id: cell.slot.subject_id })).timetable_id || target;
    const where = await putSlot(target, { section_id: sectionId, day: cell.day, period: cell.period, subject_id: cellForm.subject_id, teacher_id: cellForm.teacher_id === "none" ? null : cellForm.teacher_id, room_id: cellForm.room_id === "none" ? null : cellForm.room_id });
    setCell(null);
    await landed(where);
  }, "Period saved and locked");

  const clearCell = () => run(async () => {
    if (!tt || !cell?.slot) return;
    const where = await deleteSlot(tt.id, { section_id: sectionId, day: cell.day, period: cell.period, subject_id: cell.slot.subject_id });
    setCell(null);
    await landed(where);
  }, "Period cleared");

  const saveLoad = () => run(async () => {
    if (!plan) return;
    const lines = plan.lines.map((l) => ({ ...lineIn(l), periods_per_week: Math.max(0, parseInt(ppw[l.subject_id] || "0", 10) || 0) }));
    await putPlan(loadClassId, { groups: plan.groups, lines, allow_problems: true });
    await loadLoad();
  }, "Periods a week saved");

  const setTeacher = (secId: string, subjectId: string, accountId: string) => run(async () => {
    const old = assignments.filter((a) => a.section_id === secId && a.subject_id === subjectId && a.kind === "subject_teacher");
    for (const a of old) await endAssignment(a.id, isoDay(new Date()));
    if (accountId !== "none") await assignTeacher({ section_id: secId, account_id: accountId, subject_id: subjectId, kind: "subject_teacher" });
    await loadLoad();
  }, "Teacher updated");

  const setClassTeacher = (secId: string, accountId: string) => run(async () => {
    const old = assignments.filter((a) => a.section_id === secId && a.kind === "class_teacher");
    for (const a of old) await endAssignment(a.id, isoDay(new Date()));
    if (accountId !== "none") await assignTeacher({ section_id: secId, account_id: accountId, kind: "class_teacher" });
    await loadLoad();
  }, "Class teacher updated");

  const roomCode = (id: string | null) => (id ? rooms.find((r) => r.id === id)?.code || "" : "");

  const printGrid = () => {
    if (!grid) return;
    const who = view === "section"
      ? allSections.find((x) => x.id === sectionId)?.name || "Class"
      : staffName(teacherId) || "Teacher";
    const header = ["Period", "Time", ...grid.days.map((d) => DAY_NAMES[d])];
    const rows = grid.periods.map((p) => p.break
      ? [p.break, `${p.start}–${p.end}`, ...grid.days.map(() => "")]
      : [`Period ${p.n}`, `${p.start}–${p.end}`, ...grid.days.map((d) => grid.slots.filter((x) => x.day === d && x.period === p.n).map((x) => {
          const other = view === "section" ? x.teacher || staffName(x.teacher_id) : x.section;
          const room = x.room || roomCode(x.room_id);
          return [subjectName(x.subject_id) || x.subject, other, room].filter(Boolean).join(" · ");
        }).join(" / "))]);
    printTable(`Timetable: ${who}`, `${tt?.name || ""}${year ? `, ${year.name}` : ""}`, header, rows, true, 2);
  };

  const cancelSub = (s: Substitution) => run(async () => {
    await cancelSubstitution(s.id, "Cancelled by the office");
    await loadSubs();
  }, "Substitution cancelled; the teacher is told");

  const assignSub = (p: SuggestPeriod) => run(async () => {
    const who = chosen[p.slot_id];
    if (!who) throw new Error("Choose a teacher to take this period");
    await substitute({ date: subDay, slot_id: p.slot_id, substitute_id: who, reason: `${staffName(absent)} absent` });
    await loadSubs();
  }, "Substitute assigned");

  // Render ----------------------------------------------------------------------------------

  const periodsOnly = grid?.periods.filter((p) => p.n) || [];
  const totalSlots = grid ? grid.days.length * periodsOnly.length : 0;
  const filled = grid?.slots.length || 0;

  const stat = (title: string, value: string, Icon: typeof Clock, bg: string, fg: string) => (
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

  const loadClass = classes.find((c) => c.id === loadClassId);

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-8">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center shadow-sm">
            <Clock className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Timetable</h1>
            <p className="text-gray-600 mt-1">Class and teacher timetables and substitutions{year ? ` for ${year.name}` : ""}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {timetables.length > 0 && (
            <Select value={ttId} onValueChange={setTtId}>
              <SelectTrigger className="h-10 w-60 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
              <SelectContent>{timetables.map((t) => <SelectItem key={t.id} value={t.id}>{t.name} ({statusText(t)})</SelectItem>)}</SelectContent>
            </Select>
          )}
          {canManage && bells.length > 0 && (
            <Button variant="outline" onClick={() => { setNewName(year ? `Timetable ${year.name}` : ""); setNewOpen(true); }} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary">
              <Plus className="w-4 h-4" /><span className="hidden sm:inline">New Timetable</span>
            </Button>
          )}
        </div>
      </motion.div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-6">
          <TabsTrigger value="timetable">Timetable</TabsTrigger>
          {canManage && <TabsTrigger value="load">Teaching Load</TabsTrigger>}
          <TabsTrigger value="subs">Substitutions</TabsTrigger>
          {canManage && <TabsTrigger value="bells">Bell Schedule</TabsTrigger>}
          {canManage && <TabsTrigger value="rooms">Rooms</TabsTrigger>}
        </TabsList>

        {canManage && <TabsContent value="rooms">{tab === "rooms" && <RoomsPanel onChange={() => listRooms().then(setRooms).catch(() => {})} />}</TabsContent>}

        {/* Timetable grid ---------------------------------------------------------------------- */}
        <TabsContent value="timetable">
          {!bells.length ? (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center text-gray-600">
              Set the school's periods first in Bell Schedule.
            </div>
          ) : !timetables.length ? (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center text-gray-600">
              No timetable yet. Set periods a week and teachers in Teaching Load, then create a timetable.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                {stat("Status", tt ? statusText(tt) : "Draft", Send, tt?.status === "published" ? "bg-emerald-50" : "bg-slate-50", tt?.status === "published" ? "text-emerald-600" : "text-slate-600")}
                {stat("Periods Filled", totalSlots ? `${filled} of ${totalSlots}` : "-", BookOpen, "bg-blue-50", "text-blue-600")}
                {stat("Couldn't Fit", String(grid?.unplaced.length ?? 0), AlertTriangle, "bg-amber-50", "text-amber-600")}
                {stat("Teachers", String(staff.length), Users, "bg-purple-50", "text-purple-600")}
              </div>

              {tt?.status === "published" && canManage && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl p-4 mb-6 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <span>This is the published timetable that teachers, students and parents see. Changes you make here go into a draft copy and reach them only when the draft is published.</span>
                  {pendingDraft && <Button size="sm" variant="outline" onClick={() => setTtId(pendingDraft.id)} className="border-emerald-300 hover:border-primary hover:text-primary whitespace-nowrap">Open draft changes</Button>}
                </div>
              )}
              {tt?.status === "draft" && (
                <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-4 mb-6 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <span>{tt.based_on_id ? "Draft changes to the published timetable. Teachers, students and parents still see the published one until this draft is published." : "A draft. Nobody but the office sees it until it is published."}</span>
                  {tt.based_on_id && timetables.some((t) => t.id === tt.based_on_id) && <Button size="sm" variant="outline" onClick={() => setTtId(tt.based_on_id || "")} className="border-amber-300 hover:border-primary hover:text-primary whitespace-nowrap">See published</Button>}
                </div>
              )}
              {tt?.status === "archived" && (
                <div className="bg-slate-50 border border-slate-200 text-slate-700 rounded-xl p-4 mb-6 text-sm">An earlier timetable, replaced by a newer published one. It can't change.</div>
              )}

              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6 flex flex-col lg:flex-row gap-4 justify-between">
                <div className="flex flex-col lg:flex-row gap-4">
                  <Select value={view} onValueChange={(v) => setView(v as "section")}>
                    <SelectTrigger className="h-11 lg:w-40 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="section">By class</SelectItem>
                      {staff.length > 0 && <SelectItem value="teacher">By teacher</SelectItem>}
                    </SelectContent>
                  </Select>
                  {view === "section" ? (
                    <>
                      <Select value={classId} onValueChange={(v) => { setClassId(v); setSectionId(sectionsOf(v)[0]?.id || ""); }}>
                        <SelectTrigger className="h-11 lg:w-44 border-gray-200 focus:border-primary"><SelectValue placeholder="Select class" /></SelectTrigger>
                        <SelectContent>{classes.map((c) => <SelectItem key={c.id} value={c.id}>{className(c)}</SelectItem>)}</SelectContent>
                      </Select>
                      <Select value={sectionId} onValueChange={setSectionId}>
                        <SelectTrigger className="h-11 lg:w-36 border-gray-200 focus:border-primary"><SelectValue placeholder="Section" /></SelectTrigger>
                        <SelectContent>{sectionsOf(classId).map((s) => <SelectItem key={s.id} value={s.id}>Section {s.name}</SelectItem>)}</SelectContent>
                      </Select>
                    </>
                  ) : (
                    <Select value={teacherId} onValueChange={setTeacherId}>
                      <SelectTrigger className="h-11 lg:w-60 border-gray-200 focus:border-primary"><SelectValue placeholder="Select teacher" /></SelectTrigger>
                      <SelectContent>{staff.map((s) => <SelectItem key={s.account_id} value={s.account_id}>{s.name || s.designation}</SelectItem>)}</SelectContent>
                    </Select>
                  )}
                </div>
                {tt && (
                  <div className="flex gap-2">
                    {grid && (
                      <Button variant="outline" onClick={printGrid} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary">
                        <Printer className="w-4 h-4" />Print
                      </Button>
                    )}
                    {canManage && tt.status === "draft" && (
                      <Button variant="outline" disabled={busy} onClick={runGenerate} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary">
                        <Wand2 className="w-4 h-4" />{genProgress !== null ? `Working... ${genProgress}%` : busy ? "Working..." : "Generate"}
                      </Button>
                    )}
                    {canDo("timetable.publish") && tt.status === "draft" && (
                      <Button disabled={busy} onClick={runPublish} className="flex items-center gap-2 bg-primary hover:bg-primary/90">
                        <Send className="w-4 h-4" />Publish
                      </Button>
                    )}
                  </div>
                )}
              </div>

              {(notes.length > 0 || (grid?.unplaced.length ?? 0) > 0) && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6 text-sm text-amber-800">
                  <div className="font-medium mb-1">Some periods need a teacher or more room:</div>
                  <ul className="list-disc pl-5 space-y-0.5">
                    {(notes.length ? notes : grid?.unplaced || []).slice(0, 8).map((n, i) => (
                      <li key={i}>{n.section}, {n.subject}: {n.reason}</li>
                    ))}
                  </ul>
                </div>
              )}

              {clashes.length > 0 && tt?.status === "draft" && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6 text-sm text-red-800">
                  <div className="font-medium mb-1 flex items-center gap-2"><AlertTriangle className="w-4 h-4" />Fix these clashes, then publish again:</div>
                  <ul className="list-disc pl-5 space-y-0.5">
                    {clashes.slice(0, 20).map((c, i) => <li key={i}>{clashText(c)}</li>)}
                  </ul>
                  {clashes.length > 20 && <div className="mt-1">and {clashes.length - 20} more</div>}
                </div>
              )}

              {grid && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
                  <table className="w-full border-collapse min-w-[720px]">
                    <thead>
                      <tr className="bg-gray-50/50 border-b border-gray-100">
                        <th className="p-3 text-left text-sm font-semibold text-gray-900 w-28">Period</th>
                        {grid.days.map((d) => <th key={d} className="p-3 text-left text-sm font-semibold text-gray-900">{DAY_NAMES[d]}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {grid.periods.map((p, i) => p.break ? (
                        <tr key={`b${i}`} className="border-b border-gray-50">
                          <td className="p-2 text-xs text-gray-500">{p.start}–{p.end}</td>
                          <td colSpan={grid.days.length} className="p-2 text-center text-xs font-medium text-gray-500 bg-gray-50/60 tracking-wide uppercase">{p.break}</td>
                        </tr>
                      ) : (
                        <tr key={`p${p.n}`} className="border-b border-gray-50">
                          <td className="p-3 align-top">
                            <div className="font-semibold text-gray-900 text-sm">Period {p.n}</div>
                            <div className="text-xs text-gray-500">{p.start}–{p.end}</div>
                          </td>
                          {grid.days.map((d) => {
                            const here = grid.slots.filter((s) => s.day === d && s.period === p.n);
                            const first = here[0] || null;
                            if (!here.length && !periodsFor(grid, d).some((x) => x.n === p.n)) {
                              return <td key={d} className="p-1.5 align-top"><div className="w-full min-h-16 rounded-xl bg-gray-50/60 p-2 text-xs text-gray-400">Half day</div></td>;
                            }
                            return (
                              <td key={d} className="p-1.5 align-top">
                                <button type="button" onClick={() => openCell(d, p.n!, first)} disabled={!canManage || view !== "section"}
                                  className={`w-full min-h-16 rounded-xl border p-2 text-left transition-all ${first ? colorOf(first.subject_id) : "border-dashed border-gray-200 text-gray-400 hover:border-primary"} ${canManage && view === "section" ? "hover:shadow-sm" : "cursor-default"}`}>
                                  {here.map((s) => (
                                    <div key={s.id}>
                                      <div className="text-sm font-semibold flex items-center gap-1">{subjectName(s.subject_id) || s.subject}{s.locked && <Lock className="w-3 h-3 opacity-60" />}</div>
                                      <div className="text-xs opacity-80">{view === "section" ? s.teacher || staffName(s.teacher_id) || "No teacher" : s.section}{(s.room || roomCode(s.room_id)) ? ` · ${s.room || roomCode(s.room_id)}` : ""}</div>
                                    </div>
                                  ))}
                                  {!first && <div className="text-xs">{view === "section" && canManage ? "+ Add" : "Free"}</div>}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </TabsContent>

        {/* Teaching load --------------------------------------------------------------------- */}
        {canManage && (
          <TabsContent value="load">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6 flex flex-col lg:flex-row gap-4 justify-between">
              <Select value={loadClassId} onValueChange={setLoadClassId}>
                <SelectTrigger className="h-11 lg:w-48 border-gray-200 focus:border-primary"><SelectValue placeholder="Select class" /></SelectTrigger>
                <SelectContent>{classes.map((c) => <SelectItem key={c.id} value={c.id}>{className(c)}</SelectItem>)}</SelectContent>
              </Select>
              <Button disabled={busy || !plan} onClick={saveLoad} className="bg-primary hover:bg-primary/90">Save Periods a Week</Button>
            </div>
            {plan && loadClass && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
                <h3 className="font-semibold text-gray-900 flex items-center gap-2 mb-4"><UserCheck className="w-4 h-4 text-primary" />Class teachers</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {sectionsOf(loadClassId).map((s) => {
                    const current = assignments.find((a) => a.section_id === s.id && a.kind === "class_teacher");
                    return (
                      <div key={s.id} className="space-y-2">
                        <Label className="text-sm font-medium text-gray-700">{className(loadClass)} Section {s.name}</Label>
                        <Select value={current?.account_id || "none"} onValueChange={(v) => setClassTeacher(s.id, v)}>
                          <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">No class teacher</SelectItem>
                            {staff.map((t) => <SelectItem key={t.account_id} value={t.account_id}>{t.name || t.designation}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            {plan && loadClass && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-b border-gray-100 bg-gray-50/50">
                      <TableHead className="font-semibold text-gray-900 py-4">Subject</TableHead>
                      <TableHead className="font-semibold text-gray-900 w-32">Periods a Week</TableHead>
                      {sectionsOf(loadClassId).map((s) => <TableHead key={s.id} className="font-semibold text-gray-900">Section {s.name} Teacher</TableHead>)}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {plan.lines.map((l) => (
                      <TableRow key={l.subject_id} className="border-b border-gray-50">
                        <TableCell className="py-3">
                          <div className="font-medium text-gray-900">{subjectName(l.subject_id)}</div>
                          <div className="text-xs text-gray-500">{l.requirement === "elective" ? "Elective" : "Compulsory"}</div>
                        </TableCell>
                        <TableCell>
                          <Input value={ppw[l.subject_id] ?? ""} onChange={(e) => setPpw((p) => ({ ...p, [l.subject_id]: e.target.value }))} inputMode="numeric" className="h-10 w-20 border-gray-200 focus:border-primary font-mono" />
                        </TableCell>
                        {sectionsOf(loadClassId).map((s) => {
                          const current = assignments.find((a) => a.section_id === s.id && a.subject_id === l.subject_id && a.kind === "subject_teacher");
                          return (
                            <TableCell key={s.id}>
                              <Select value={current?.account_id || "none"} onValueChange={(v) => setTeacher(s.id, l.subject_id, v)}>
                                <SelectTrigger className="h-10 w-48 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="none">No teacher</SelectItem>
                                  {staff.map((t) => <SelectItem key={t.account_id} value={t.account_id}>{t.name || t.designation}</SelectItem>)}
                                </SelectContent>
                              </Select>
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <div className="p-4 border-t border-gray-100 text-sm text-gray-600">
                  {plan.lines.reduce((a, l) => a + (parseInt(ppw[l.subject_id] || "0", 10) || 0), 0)} periods a week in total
                </div>
              </div>
            )}
          </TabsContent>
        )}

        {/* Substitutions --------------------------------------------------------------------- */}
        <TabsContent value="subs">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6 flex flex-col lg:flex-row gap-4">
            <Input type="date" value={subDay} onChange={(e) => setSubDay(e.target.value)} className="h-11 lg:w-48 border-gray-200 focus:border-primary" />
            <Select value={absent} onValueChange={setAbsent}>
              <SelectTrigger className="h-11 lg:w-64 border-gray-200 focus:border-primary"><SelectValue placeholder="Teacher who is absent" /></SelectTrigger>
              <SelectContent>{staff.map((s) => <SelectItem key={s.account_id} value={s.account_id}>{s.name || s.designation}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {absent && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden mb-6">
              <div className="p-6 border-b border-gray-100 flex items-center gap-2">
                <UserX className="w-5 h-5 text-red-500" />
                <h3 className="font-semibold text-gray-900">{staffName(absent)}'s periods on {new Date(subDay).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" })}</h3>
              </div>
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-gray-100 bg-gray-50/50">
                    <TableHead className="font-semibold text-gray-900 py-4">Period</TableHead>
                    <TableHead className="font-semibold text-gray-900">Class</TableHead>
                    <TableHead className="font-semibold text-gray-900">Subject</TableHead>
                    <TableHead className="font-semibold text-gray-900">Who Takes It</TableHead>
                    <TableHead className="font-semibold text-gray-900"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {gaps.map((p) => (
                    <TableRow key={p.slot_id} className="border-b border-gray-50">
                      <TableCell className="py-4 font-medium">Period {p.period}</TableCell>
                      <TableCell>{allSections.find((s) => s.id === p.section_id)?.name || "-"}</TableCell>
                      <TableCell>{p.subject}</TableCell>
                      <TableCell>
                        {p.covered ? (
                          <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 border font-medium">Covered</Badge>
                        ) : p.candidates.length ? (
                          <Select value={chosen[p.slot_id] || ""} onValueChange={(v) => setChosen((c) => ({ ...c, [p.slot_id]: v }))}>
                            <SelectTrigger className="h-10 w-64 border-gray-200 focus:border-primary"><SelectValue placeholder="Choose a teacher" /></SelectTrigger>
                            <SelectContent>
                              {p.candidates.map((c) => (
                                <SelectItem key={c.teacher_id} value={c.teacher_id}>
                                  {staffName(c.teacher_id)}: {c.periods_that_day} periods that day{c.teaches_subject ? ", teaches this subject" : ""}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <span className="text-sm text-gray-500">Nobody is free this period</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {!p.covered && p.candidates.length > 0 && (
                          <Button size="sm" disabled={busy} onClick={() => assignSub(p)} className="bg-primary hover:bg-primary/90">Assign</Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                  {!gaps.length && <TableRow><TableCell colSpan={5} className="text-center text-gray-500 py-10">No periods for this teacher on this day</TableCell></TableRow>}
                </TableBody>
              </Table>
            </div>
          )}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="p-6 border-b border-gray-100"><h3 className="font-semibold text-gray-900">Substitutions on this day</h3></div>
            <Table>
              <TableBody>
                {subs.map((s) => (
                  <TableRow key={s.id} className="border-b border-gray-50">
                    <TableCell className="py-4 font-medium">Period {s.period}</TableCell>
                    <TableCell>{allSections.find((x) => x.id === s.section_id)?.name || "-"}</TableCell>
                    <TableCell className="text-gray-600">{staffName(s.absent_teacher_id)} absent</TableCell>
                    <TableCell className="font-medium text-gray-900">{staffName(s.substitute_id)} takes it</TableCell>
                    <TableCell className="text-right">
                      {canDo("timetable.substitute") && subDay >= isoDay(new Date()) && (
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => cancelSub(s)} className="border-gray-200 hover:border-red-500 hover:text-red-600">Cancel</Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {!subs.length && <TableRow><TableCell className="text-center text-gray-500 py-10">No substitutions</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* Bell schedule -------------------------------------------------------------------- */}
        {canManage && (
          <TabsContent value="bells">
            <div className="flex justify-end mb-6">
              <Button onClick={() => { setBellForm({ name: bells.length ? "New schedule" : "Regular day", days: [0, 1, 2, 3, 4, 5], periods: DEFAULT_BELLS, half_days: [], half_day_periods: [] }); setBellOpen(true); }} className="flex items-center gap-2 bg-primary hover:bg-primary/90">
                <Plus className="w-4 h-4" />New Bell Schedule
              </Button>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {bells.map((b) => (
                <Card key={b.id} className="border-gray-200">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-semibold text-gray-900 flex items-center gap-2"><Bell className="w-4 h-4 text-primary" />{b.name}</h3>
                      <div className="flex items-center gap-2">
                        {b.is_default && <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 border font-medium">Default</Badge>}
                        <Button size="sm" variant="outline" onClick={() => { setBellForm({ id: b.id, name: b.name, days: b.days, periods: b.periods, half_days: b.half_days || [], half_day_periods: (b.half_day_periods || []).length ? b.half_day_periods || [] : halfDayFrom(b.periods) }); setBellOpen(true); }} className="border-gray-200 hover:border-primary hover:text-primary">Half Day</Button>
                      </div>
                    </div>
                    <div className="text-sm text-gray-600 mb-3">{b.days.map((d) => DAY_NAMES[d].slice(0, 3)).join(", ")}</div>
                    <div className="space-y-1">
                      {b.periods.map((p, i) => (
                        <div key={i} className={`flex justify-between text-sm px-3 py-1.5 rounded-lg ${p.break ? "bg-gray-50 text-gray-500" : "text-gray-800"}`}>
                          <span>{p.break || `Period ${p.n}`}</span>
                          <span className="font-mono">{p.start}–{p.end}</span>
                        </div>
                      ))}
                    </div>
                    {(b.half_days || []).length > 0 && (
                      <div className="mt-4 pt-3 border-t border-gray-100">
                        <div className="text-sm font-medium text-gray-700 mb-1">Half day: {(b.half_days || []).map((d) => DAY_NAMES[d].slice(0, 3)).join(", ")}</div>
                        <div className="space-y-1">
                          {(b.half_day_periods || []).map((p, i) => (
                            <div key={i} className={`flex justify-between text-sm px-3 py-1.5 rounded-lg ${p.break ? "bg-gray-50 text-gray-500" : "text-gray-800"}`}>
                              <span>{p.break || `Period ${p.n}`}</span>
                              <span className="font-mono">{p.start}–{p.end}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
              {!bells.length && <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center text-gray-600 lg:col-span-2">No bell schedule yet.</div>}
            </div>
          </TabsContent>
        )}
      </Tabs>

      {/* Edit one period ------------------------------------------------------------------------ */}
      <Dialog open={cell !== null} onOpenChange={(o) => !o && setCell(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{cell ? `${DAY_NAMES[cell.day]}, Period ${cell.period}` : ""}</DialogTitle>
            <DialogDescription>A period you set by hand is locked, so generating again keeps it.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Subject *</Label>
              <Select value={cellForm.subject_id} onValueChange={(v) => setCellForm((f) => ({ ...f, subject_id: v }))}>
                <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue placeholder="Select subject" /></SelectTrigger>
                <SelectContent>{subjects.filter((s) => s.status !== "retired").map((s) => <SelectItem key={s.id} value={s.id}>{text(s.name) || s.code}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Teacher</Label>
              <Select value={cellForm.teacher_id} onValueChange={(v) => setCellForm((f) => ({ ...f, teacher_id: v }))}>
                <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No teacher yet</SelectItem>
                  {teachersFor(cellForm.subject_id).map((t) => <SelectItem key={t.account_id} value={t.account_id}>{t.name || t.designation}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Room</Label>
              <Select value={cellForm.room_id} onValueChange={(v) => setCellForm((f) => ({ ...f, room_id: v }))}>
                <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Usual classroom</SelectItem>
                  {rooms.filter((r) => r.active || r.id === cellForm.room_id).map((r) => <SelectItem key={r.id} value={r.id}>{r.code} · {r.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-3 pt-4">
              {cell?.slot && (
                <Button variant="outline" disabled={busy} onClick={clearCell} className="h-11 border-gray-200 hover:border-red-500 hover:text-red-600"><Trash2 className="w-4 h-4" /></Button>
              )}
              <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setCell(null)}>Cancel</Button>
              <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={busy || !cellForm.subject_id} onClick={saveCell}>Save</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* New timetable ---------------------------------------------------------------------------- */}
      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>New Timetable</DialogTitle>
            <DialogDescription>It starts as a draft with the default bell schedule. Generate fills it from the teaching load.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <Input value={newName} onChange={(e) => setNewName(e.target.value)} className="h-11 border-gray-200 focus:border-primary" />
            <div className="flex gap-3 pt-2">
              <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setNewOpen(false)}>Cancel</Button>
              <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={busy} onClick={newTimetable}>Create</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Bell schedule editor ---------------------------------------------------------------------- */}
      <Dialog open={bellOpen} onOpenChange={setBellOpen}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center"><Bell className="w-5 h-5 text-primary" /></div>
              Bell Schedule
            </DialogTitle>
            <DialogDescription>{bellForm.id ? "The days that run on a shorter list of periods, such as a Saturday half day. The full day stays as it is." : "The school's periods and breaks, in order."}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <Input value={bellForm.name} onChange={(e) => setBellForm((f) => ({ ...f, name: e.target.value }))} className="h-11 border-gray-200 focus:border-primary" />
            {!bellForm.id && <div className="flex flex-wrap gap-2">
              {DAY_NAMES.map((d, i) => {
                const on = bellForm.days.includes(i);
                return (
                  <button key={d} type="button" onClick={() => setBellForm((f) => ({ ...f, days: on ? f.days.filter((x) => x !== i) : [...f.days, i].sort() }))}
                    className={`px-3 py-1.5 rounded-lg border text-sm transition-colors ${on ? "bg-primary text-white border-primary" : "bg-white text-gray-700 border-gray-200 hover:border-primary"}`}>
                    {d.slice(0, 3)}
                  </button>
                );
              })}
            </div>}
            {!bellForm.id && <div className="space-y-2">
              {bellForm.periods.map((p, i) => (
                <div key={i} className="flex gap-2 items-center">
                  <Input value={p.break ?? `Period ${p.n}`} disabled={!p.break} onChange={(e) => setBellForm((f) => ({ ...f, periods: f.periods.map((x, j) => (j === i ? { ...x, break: e.target.value } : x)) }))} className="h-10 flex-1 border-gray-200" />
                  <Input type="time" value={p.start} onChange={(e) => setBellForm((f) => ({ ...f, periods: f.periods.map((x, j) => (j === i ? { ...x, start: e.target.value } : x)) }))} className="h-10 w-32 border-gray-200 font-mono" />
                  <Input type="time" value={p.end} onChange={(e) => setBellForm((f) => ({ ...f, periods: f.periods.map((x, j) => (j === i ? { ...x, end: e.target.value } : x)) }))} className="h-10 w-32 border-gray-200 font-mono" />
                  <Button variant="ghost" size="sm" onClick={() => setBellForm((f) => {
                    const rest = f.periods.filter((_, j) => j !== i);
                    let n = 0;
                    return { ...f, periods: rest.map((x) => (x.break !== undefined ? x : { ...x, n: ++n })) };
                  })} className="h-10 px-2 text-gray-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></Button>
                </div>
              ))}
            </div>}
            {!bellForm.id && <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setBellForm((f) => {
                const last = f.periods[f.periods.length - 1];
                const n = f.periods.filter((x) => x.n).length + 1;
                return { ...f, periods: [...f.periods, { n, start: last?.end || "08:00", end: last?.end || "08:40" }] };
              })} className="border-gray-200"><Plus className="w-3 h-3 mr-1" />Period</Button>
              <Button size="sm" variant="outline" onClick={() => setBellForm((f) => {
                const last = f.periods[f.periods.length - 1];
                return { ...f, periods: [...f.periods, { break: "Break", start: last?.end || "10:00", end: last?.end || "10:15" }] };
              })} className="border-gray-200"><Plus className="w-3 h-3 mr-1" />Break</Button>
            </div>}
            <div className="space-y-3 pt-2 border-t border-gray-100">
              <Label className="text-sm font-medium text-gray-700">Half day</Label>
              <div className="flex flex-wrap gap-2">
                {bellForm.days.map((i) => {
                  const on = bellForm.half_days.includes(i);
                  return (
                    <button key={i} type="button" onClick={() => setBellForm((f) => ({ ...f, half_days: on ? f.half_days.filter((x) => x !== i) : [...f.half_days, i].sort(), half_day_periods: f.half_day_periods.length ? f.half_day_periods : halfDayFrom(f.periods) }))}
                      className={`px-3 py-1.5 rounded-lg border text-sm transition-colors ${on ? "bg-primary text-white border-primary" : "bg-white text-gray-700 border-gray-200 hover:border-primary"}`}>
                      {DAY_NAMES[i].slice(0, 3)}
                    </button>
                  );
                })}
              </div>
              {bellForm.half_days.length > 0 && (
                <>
                  <div className="space-y-2">
                    {bellForm.half_day_periods.map((p, i) => (
                      <div key={i} className="flex gap-2 items-center">
                        <Input value={p.break ?? `Period ${p.n}`} disabled={!p.break} onChange={(e) => setBellForm((f) => ({ ...f, half_day_periods: f.half_day_periods.map((x, j) => (j === i ? { ...x, break: e.target.value } : x)) }))} className="h-10 flex-1 border-gray-200" />
                        <Input type="time" value={p.start} onChange={(e) => setBellForm((f) => ({ ...f, half_day_periods: f.half_day_periods.map((x, j) => (j === i ? { ...x, start: e.target.value } : x)) }))} className="h-10 w-32 border-gray-200 font-mono" />
                        <Input type="time" value={p.end} onChange={(e) => setBellForm((f) => ({ ...f, half_day_periods: f.half_day_periods.map((x, j) => (j === i ? { ...x, end: e.target.value } : x)) }))} className="h-10 w-32 border-gray-200 font-mono" />
                        <Button variant="ghost" size="sm" onClick={() => setBellForm((f) => ({ ...f, half_day_periods: f.half_day_periods.filter((_, j) => j !== i) }))} className="h-10 px-2 text-gray-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></Button>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => setBellForm((f) => {
                      const used = new Set(f.half_day_periods.filter((x) => x.n).map((x) => x.n));
                      const next = f.periods.find((x) => x.n && !used.has(x.n));
                      return next ? { ...f, half_day_periods: [...f.half_day_periods, { ...next }] } : f;
                    })} className="border-gray-200"><Plus className="w-3 h-3 mr-1" />Period</Button>
                    <Button size="sm" variant="outline" onClick={() => setBellForm((f) => {
                      const last = f.half_day_periods[f.half_day_periods.length - 1];
                      return { ...f, half_day_periods: [...f.half_day_periods, { break: "Break", start: last?.end || "10:00", end: last?.end || "10:15" }] };
                    })} className="border-gray-200"><Plus className="w-3 h-3 mr-1" />Break</Button>
                  </div>
                  <p className="text-xs text-gray-500">On these days only the periods listed here run, at these times.</p>
                </>
              )}
            </div>
            <div className="flex gap-3 pt-2">
              <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setBellOpen(false)}>Cancel</Button>
              <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={busy} onClick={saveBells}>Save</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
