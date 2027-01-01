import { useState, useEffect, useCallback } from "react";
import { motion } from "motion/react";
import { GraduationCap, Plus, Save, Send, CheckCircle2, RotateCcw, Download, Calculator, FileText, Trash2, Award, ClipboardList, Users, Upload } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Badge } from "./ui/badge";
import { Card, CardContent } from "./ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "./ui/tabs";
import { Checkbox } from "./ui/checkbox";
import { Label } from "./ui/label";
import { toast } from "sonner@2.0.3";
import {
  listPlans, getExamPlan, createExamPlan, planSheets, openSheet, saveMarks, submitSheet, approveSheet, reopenSheet,
  compute, results, setRemark, publishResults, unpublishResults, downloadReportCard, downloadBoardExport, downloadSectionReportCards, studentHpc, saveHpc,
  downloadSheet, uploadSheet, listScales, setPlanEnd, readiness, type Scale, type BestOf, type SectionReadiness,
  type ExamPlan, type Component, type Sheet, type SheetRow, type StudentResult, type HpcEntry, type HpcGoal, type HpcLevel,
} from "../lib/api/exams";
import { activeYear, listClasses, listSubjects, getPlan, text, type SchoolClass, type Year, type Subject } from "../lib/api/academic";
import { listStudents, type StudentRow } from "../lib/api/people";
import { errorMessage, ApiError } from "../lib/api/client";
import { canDo } from "../lib/api/session";
import { SupplementaryPanel, ScalesPanel, ExamRulesPanel } from "./ExamExtras";

interface ExamManagementProps {
  sub_modules?: { id: number; name: string }[];
}

const PRESETS: Record<string, { label: string; components: Omit<Component, "id">[] }> = {
  cbse_middle: {
    label: "CBSE classes 6 to 8: two terms",
    components: [
      { code: "PT1", name: "Periodic Test 1", kind: "theory", max_marks: 20, weight: 10 },
      { code: "HY", name: "Half Yearly", kind: "theory", max_marks: 80, weight: 40 },
      { code: "IA", name: "Internal Assessment", kind: "internal", max_marks: 20, weight: 10 },
      { code: "AN", name: "Annual Exam", kind: "theory", max_marks: 80, weight: 40 },
    ],
  },
  cbse_board: {
    label: "CBSE classes 9 and 10: board pattern",
    components: [
      { code: "PT", name: "Periodic Tests", kind: "internal", max_marks: 10, weight: 10 },
      { code: "NB", name: "Notebook", kind: "internal", max_marks: 5, weight: 5 },
      { code: "SE", name: "Subject Enrichment", kind: "internal", max_marks: 5, weight: 5 },
      { code: "BE", name: "Board Exam", kind: "theory", max_marks: 80, weight: 80 },
    ],
  },
  state_simple: {
    label: "Three exams: quarterly, half yearly, annual",
    components: [
      { code: "QE", name: "Quarterly Exam", kind: "theory", max_marks: 100, weight: 25 },
      { code: "HY", name: "Half Yearly", kind: "theory", max_marks: 100, weight: 25 },
      { code: "AN", name: "Annual Exam", kind: "theory", max_marks: 100, weight: 50 },
    ],
  },
};

const GOALS: { value: HpcGoal; label: string }[] = [
  { value: "health_wellbeing", label: "Health and wellbeing" },
  { value: "effective_communicator", label: "Effective communicator" },
  { value: "involved_learner", label: "Involved learner" },
];

const LEVELS: { value: HpcLevel; label: string }[] = [
  { value: "beginning", label: "Beginning" },
  { value: "progressing", label: "Progressing" },
  { value: "proficient", label: "Proficient" },
  { value: "advanced", label: "Advanced" },
];

const TONE: Record<string, string> = {
  open: "bg-slate-50 text-slate-700 border-slate-200",
  submitted: "bg-amber-50 text-amber-700 border-amber-200",
  approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  pass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  fail: "bg-red-50 text-red-700 border-red-200",
  supplementary: "bg-orange-50 text-orange-700 border-orange-200",
  supp_passed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  incomplete: "bg-slate-50 text-slate-700 border-slate-200",
};

const label = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

export default function ExamManagement({ sub_modules = [] }: ExamManagementProps) {
  const canManage = sub_modules.some((s) => s.name.startsWith("Add"));
  const [tab, setTab] = useState("marks");
  const [year, setYear] = useState<Year | null>(null);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [plans, setPlans] = useState<ExamPlan[]>([]);
  const [planId, setPlanId] = useState("");
  const [plan, setPlan] = useState<ExamPlan | null>(null);
  const [classSubjects, setClassSubjects] = useState<string[]>([]);
  const [sectionId, setSectionId] = useState("");
  const [busy, setBusy] = useState(false);
  const [computeProgress, setComputeProgress] = useState<number | null>(null);
  const [jobProgress, setJobProgress] = useState<{ what: "cards" | "publish"; pct: number } | null>(null);

  // Marks entry
  const [componentId, setComponentId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [entries, setEntries] = useState<Record<string, { marks: string; absent: boolean; exempt: boolean }>>({});
  const [sheets, setSheets] = useState<SheetRow[]>([]);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [unpublishOpen, setUnpublishOpen] = useState(false);
  const [unpublishWhy, setUnpublishWhy] = useState("");
  const canPublish = canDo("exams.results.publish");

  // Results
  const [rows, setRows] = useState<StudentResult[]>([]);
  const [names, setNames] = useState<Record<string, StudentRow>>({});
  const [remarkFor, setRemarkFor] = useState<StudentResult | null>(null);
  const [remark, setRemarkText] = useState("");

  // New plan
  const [planOpen, setPlanOpen] = useState(false);
  const [draft, setDraft] = useState<{ class_id: string; name: string; pass: string; each: boolean; scale_id?: string; supp?: string; ends_on?: string; best?: { of: string[]; count: string; weight: string }[]; components: Omit<Component, "id">[] }>({ class_id: "", name: "", pass: "33", each: false, components: PRESETS.cbse_middle.components });
  // each section's readiness to publish, and the plan's last day
  const [ready, setReady] = useState<SectionReadiness[]>([]);
  const [endsOn, setEndsOn] = useState("");
  const [scales, setScales] = useState<Scale[]>([]);
  const [upload, setUpload] = useState<{ file: File; rows: number; errors: { row: number; problem: string }[] } | null>(null);
  const canEnterSupp = canDo("exams.marks.approve");
  const loadScales = useCallback(() => { listScales().then(setScales).catch(() => setScales([])); }, []);
  useEffect(() => { if (planOpen) loadScales(); }, [planOpen, loadScales]);

  // Progress card
  const [hpcStudent, setHpcStudent] = useState("");
  const [term, setTerm] = useState("1");
  const [hpc, setHpc] = useState<HpcEntry[]>([]);
  const [hpcDraft, setHpcDraft] = useState<Record<string, { level: HpcLevel | ""; note: string }>>({});

  const className = (c: SchoolClass) => text(c.name) || `Class ${c.grade_level}`;
  const planClass = classes.find((c) => c.id === plan?.class_id) || null;
  const sections: { id: string; name: string }[] = ((planClass as any)?.sections || []).map((x: any) => ({ id: String(x.id), name: String(x.name) }));
  const subjectName = (id: string) => text(subjects.find((s) => s.id === id)?.name) || subjects.find((s) => s.id === id)?.code || "";
  const componentName = (code: string) => plan?.components.find((c) => c.code === code)?.name || code;

  useEffect(() => {
    (async () => {
      try {
        const y = await activeYear();
        setYear(y);
        if (!y) return;
        const [cl, sb, pl] = await Promise.all([listClasses(y.id), listSubjects(), listPlans(y.id)]);
        setClasses(cl);
        setSubjects(sb);
        setPlans(pl);
        setPlanId(pl[0]?.id || "");
      } catch (e) {
        toast.error(errorMessage(e, "Failed to load exams"));
      }
    })();
  }, []);

  // A plan's class, its subjects and its sections
  useEffect(() => {
    if (!planId) { setPlan(null); return; }
    (async () => {
      try {
        const p = await getExamPlan(planId);
        setPlan(p);
        setEndsOn(p.ends_on || "");
        setComponentId((c) => (p.components.some((x) => x.id === c) ? c : p.components[0]?.id || ""));
        const cp = await getPlan(p.class_id);
        const subs = cp.lines.map((l) => l.subject_id);
        setClassSubjects(subs);
        setSubjectId((s) => (subs.includes(s) ? s : subs[0] || ""));
        const cls: any = classes.find((c) => c.id === p.class_id);
        setSectionId((s) => (cls?.sections?.some((x: any) => String(x.id) === s) ? s : cls?.sections?.[0] ? String(cls.sections[0].id) : ""));
      } catch (e) {
        toast.error(errorMessage(e, "Failed to load the exam plan"));
      }
    })();
  }, [planId, classes]);

  const loadSheet = useCallback(async () => {
    if (!componentId || !sectionId || !subjectId) return;
    try {
      const s = await openSheet(componentId, sectionId, subjectId);
      setSheet(s);
      setEntries(Object.fromEntries(s.students.map((x) => [x.student_id, { marks: x.marks === null || x.marks === undefined ? "" : String(Number(x.marks)), absent: x.absent, exempt: x.exempt }])));
    } catch (e) {
      setSheet(null);
      toast.error(errorMessage(e, "Failed to open the marks sheet"));
    }
  }, [componentId, sectionId, subjectId]);

  const loadSheets = useCallback(async () => {
    if (!planId) return;
    setSheets(await planSheets(planId).catch(() => []));
  }, [planId]);

  useEffect(() => { if (tab === "marks") { void loadSheet(); void loadSheets(); } }, [tab, loadSheet, loadSheets]);

  const loadResults = useCallback(async () => {
    if (!planId) return;
    try {
      const [r, kids] = await Promise.all([results(planId, sectionId || undefined), sectionId ? listStudents({ section_id: sectionId }) : Promise.resolve([])]);
      setRows(r);
      setNames((n) => ({ ...n, ...Object.fromEntries(kids.map((k) => [k.id, k])) }));
      const rd = await readiness(planId).catch(() => null);
      setReady(rd ? rd.sections : []);
    } catch (e) {
      toast.error(errorMessage(e, "Failed to load results"));
    }
  }, [planId, sectionId]);

  useEffect(() => { if (tab === "results") void loadResults(); }, [tab, loadResults]);

  const loadHpc = useCallback(async () => {
    if (!sectionId) return;
    const kids = await listStudents({ section_id: sectionId }).catch(() => []);
    setNames((n) => ({ ...n, ...Object.fromEntries(kids.map((k) => [k.id, k])) }));
    const pick = hpcStudent && kids.some((k) => k.id === hpcStudent) ? hpcStudent : kids[0]?.id || "";
    setHpcStudent(pick);
    if (pick && year) {
      const list = await studentHpc(pick, year.id).catch(() => []);
      setHpc(list);
      const t = parseInt(term, 10);
      setHpcDraft(Object.fromEntries(GOALS.map((g) => {
        const e = list.find((x) => x.term === t && x.goal === g.value && x.source === "teacher");
        return [g.value, { level: (e?.level || "") as HpcLevel | "", note: e?.note || "" }];
      })));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectionId, hpcStudent, term, year?.id]);

  useEffect(() => { if (tab === "hpc") void loadHpc(); }, [tab, loadHpc]);

  const run = async (fn: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    try {
      await fn();
      if (done) toast.success(done);
    } catch (e) {
      if (e instanceof ApiError && e.code === "exams.self_approve") toast.error("Someone who didn't enter or submit these marks approves them, such as the class teacher or principal.");
      else if (e instanceof ApiError && e.code === "exams.published") toast.error("These results are published. Unpublish them first (Results tab), then change marks or work the results out again.");
      else toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const max = sheet ? Number(sheet.max_marks) : 0;

  const save = (andSubmit = false) => run(async () => {
    if (!sheet) return;
    const marks = sheet.students.map((x) => {
      const e = entries[x.student_id] || { marks: "", absent: false, exempt: false };
      const n = e.marks.trim() === "" ? null : Number(e.marks);
      if (n !== null && (!Number.isFinite(n) || n < 0 || n > max)) throw new Error(`${x.name}: marks run from 0 to ${max}`);
      return { student_id: x.student_id, marks: e.absent || e.exempt ? null : n, absent: e.absent, exempt: e.exempt };
    });
    if (!marks.length) throw new Error("No students in this section take this subject");
    await saveMarks(sheet.id, marks);
    if (andSubmit) {
      const blank = marks.filter((m) => m.marks === null && !m.absent && !m.exempt).length;
      if (blank) throw new Error(`Marks saved. ${blank} student${blank === 1 ? " has" : "s have"} no marks yet, so the sheet wasn't submitted.`);
      await submitSheet(sheet.id);
    }
    await loadSheet();
    await loadSheets();
  }, andSubmit ? "Marks submitted for approval" : "Marks saved");

  const checkUpload = (file: File) => run(async () => {
    if (!sheet) return;
    if (!/\.(xlsx|csv)$/i.test(file.name)) throw new Error("Upload the sheet as Excel (.xlsx) or CSV");
    const r = await uploadSheet(sheet.id, file, true);
    setUpload({ file, rows: r.rows, errors: r.errors });
  });

  const saveUpload = () => run(async () => {
    if (!sheet || !upload) return;
    const r = await uploadSheet(sheet.id, upload.file, false);
    setUpload(null);
    await loadSheet();
    await loadSheets();
    toast.success(`${r.saved} students' marks saved from the file`);
  });

  const approve = () => run(async () => {
    if (!sheet) return;
    await approveSheet(sheet.id);
    await loadSheet();
    await loadSheets();
  }, "Marks approved");

  const reopen = () => run(async () => {
    if (!sheet || reason.trim().length < 3) throw new Error("Give a reason to reopen the sheet");
    await reopenSheet(sheet.id, reason.trim());
    setReopenOpen(false);
    setReason("");
    await loadSheet();
    await loadSheets();
  }, "Sheet reopened for changes");

  const runCompute = () => run(async () => {
    if (!planId) return;
    setComputeProgress(0);
    const r = await compute(planId, sectionId || undefined, (p) => setComputeProgress(p)).finally(() => setComputeProgress(null));
    toast.success(`Results worked out: ${Object.entries(r.counts).map(([k, v]) => `${v} ${label(k).toLowerCase()}`).join(", ")}`);
    await loadResults();
  });

  const runPublish = (only?: string) => run(async () => {
    if (!planId) return;
    try {
      setJobProgress({ what: "publish", pct: 0 });
      const r = await publishResults(planId, only ? [only] : undefined, (p) => setJobProgress({ what: "publish", pct: p }));
      toast.success(`${r.published} results published; families can now see the report cards`);
    } catch (e) {
      // publishing every section is all or nothing: say which sections aren't ready
      const short = e instanceof ApiError ? (e.details.sections as SectionReadiness[] | undefined) : undefined;
      if (!short?.length) throw e;
      const what = short.map((x) => `${planClass ? className(planClass) : ""} ${x.name}: ${[x.not_worked_out ? `${x.not_worked_out} not worked out` : "", x.incomplete ? `${x.incomplete} incomplete` : ""].filter(Boolean).join(", ")}`.trim());
      throw new Error(`Nothing was published. Not ready yet: ${what.join("; ")}. Finish those, or publish one section at a time.`, { cause: e });
    } finally {
      setJobProgress(null);
      setPlan(await getExamPlan(planId));
      await loadResults();
    }
  });

  const saveEnd = () => run(async () => {
    if (!planId) return;
    setPlan(await setPlanEnd(planId, endsOn || null));
  }, "Last day of the exams saved; results follow the pupils in each section that day");

  const runUnpublish = () => run(async () => {
    if (!planId || unpublishWhy.trim().length < 3) throw new Error("Give a reason to unpublish the results");
    const r = await unpublishResults(planId, unpublishWhy.trim());
    toast.success(`${r.unpublished} results taken back; families won't see them until you publish again`);
    setUnpublishOpen(false);
    setUnpublishWhy("");
    setPlan(await getExamPlan(planId));
    await loadResults();
  });

  const saveRemark = () => run(async () => {
    if (!remarkFor || !planId) return;
    await setRemark(planId, remarkFor.student_id, remark.trim() || null);
    setRemarkFor(null);
  }, "Remark saved; it prints on the report card");

  const savePlan = () => run(async () => {
    if (!year || !draft.class_id || !draft.name.trim()) throw new Error("Choose the class and name the plan");
    const grouped = new Set((draft.best || []).flatMap((g) => g.of));
    const total = draft.components.filter((c) => !grouped.has(c.code.trim().toUpperCase())).reduce((a, c) => a + Number(c.weight || 0), 0)
      + (draft.best || []).filter((g) => g.of.length).reduce((a, g) => a + Number(g.weight || 0), 0);
    if (Math.round(total) !== 100) throw new Error(`Weights add up to ${total}%, they should add up to 100%`);
    if (draft.components.some((c) => !c.code.trim() || !c.name.trim() || !(Number(c.max_marks) > 0))) throw new Error("Fill in every exam's code, name and maximum marks");
    const best: BestOf[] = (draft.best || []).filter((g) => g.of.length).map((g) => ({ of: g.of, count: Number(g.count) || 1, weight: Number(g.weight) || 0 }));
    if (best.some((g) => g.of.length < 2 || g.count >= g.of.length + 1 || !(g.weight > 0))) throw new Error("A best-of group needs two or more exams, how many count, and a weight");
    const p = await createExamPlan({
      year_id: year.id,
      class_id: draft.class_id,
      name: draft.name.trim(),
      pass_percent: Number(draft.pass) || 33,
      pass_each_kind: draft.each,
      scale_id: draft.scale_id || null,
      supplementary_max: Math.min(Math.max(parseInt(draft.supp || "1", 10) || 0, 0), 5),
      best_of: best,
      ends_on: draft.ends_on || null,
      components: draft.components.map((c) => ({ ...c, code: c.code.trim().toUpperCase(), max_marks: Number(c.max_marks), weight: Number(c.weight) })),
    });
    setPlans(await listPlans(year.id));
    setPlanId(p.id);
    setPlanOpen(false);
  }, "Exam plan created");

  const saveHpcTerm = () => run(async () => {
    if (!year || !hpcStudent) return;
    for (const g of GOALS) {
      const d = hpcDraft[g.value];
      if (!d?.level) continue;
      await saveHpc({ student_id: hpcStudent, year_id: year.id, term: parseInt(term, 10), goal: g.value, level: d.level, note: d.note.trim() || null });
    }
    setHpc(await studentHpc(hpcStudent, year.id));
  }, "Progress card saved");

  // Render ------------------------------------------------------------------------------------

  const sheetStats = {
    approved: sheets.filter((s) => s.status === "approved").length,
    submitted: sheets.filter((s) => s.status === "submitted").length,
    open: sheets.filter((s) => s.status === "open").length,
  };
  const editable = sheet?.status === "open";
  const filledCount = sheet ? sheet.students.filter((x) => { const e = entries[x.student_id]; return e && (e.absent || e.exempt || e.marks.trim() !== ""); }).length : 0;

  const stat = (title: string, value: string, Icon: typeof GraduationCap, bg: string, fg: string) => (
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

  const passCount = rows.filter((r) => r.result === "pass").length;
  const shown = new Set(plan?.published_sections || []);
  const sectionShown = !!plan?.published && (sectionId ? shown.has(sectionId) : !!plan?.published);
  const sectionReady = !!ready.find((x) => x.section_id === sectionId)?.ready;
  const allShown = !!plan?.published && (ready.length ? ready.every((x) => x.published) : true);
  const shownNames = sections.filter((x) => shown.has(x.id)).map((x) => `${planClass ? className(planClass) : ""} ${x.name}`.trim()).join(", ");
  const studentName = (id: string) => names[id]?.name || "Student";

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-8">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center shadow-sm">
            <GraduationCap className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Exams & Results</h1>
            <p className="text-gray-600 mt-1">Marks entry, results and report cards{year ? ` for ${year.name}` : ""}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {plans.length > 0 && (
            <Select value={planId} onValueChange={setPlanId}>
              <SelectTrigger className="h-10 w-64 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
              <SelectContent>{plans.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
            </Select>
          )}
          {canManage && (
            <Button onClick={() => { setDraft({ class_id: classes[0]?.id || "", name: classes[0] ? `${className(classes[0])} ${year?.name || ""}`.trim() : "", pass: "33", each: false, components: PRESETS.cbse_middle.components }); setPlanOpen(true); }} className="flex items-center gap-2 bg-primary hover:bg-primary/90">
              <Plus className="w-4 h-4" /><span className="hidden sm:inline">New Exam Plan</span>
            </Button>
          )}
        </div>
      </motion.div>

      {!plans.length ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center text-gray-600">
          No exam plan yet. An exam plan sets a class's exams, their maximum marks and how much each counts.
        </div>
      ) : (
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="mb-6">
            <TabsTrigger value="marks">Marks Entry</TabsTrigger>
            <TabsTrigger value="results">Results</TabsTrigger>
            <TabsTrigger value="hpc">Progress Card</TabsTrigger>
            <TabsTrigger value="supplementary">Supplementary</TabsTrigger>
            <TabsTrigger value="plan">Exam Plan</TabsTrigger>
            {canManage && <TabsTrigger value="scales">Grade Scales</TabsTrigger>}
          </TabsList>

          <TabsContent value="supplementary">
            {tab === "supplementary" && planId && <SupplementaryPanel planId={planId} canEnter={canEnterSupp} nameOf={(id) => names[id]?.name || "Student"} paperOutOf={Number(plan?.components.find((c) => c.kind === "theory")?.max_marks) || 100} />}
          </TabsContent>
          {canManage && <TabsContent value="scales">{tab === "scales" && <ScalesPanel onChanged={loadScales} />}</TabsContent>}

          {/* Marks entry -------------------------------------------------------------------- */}
          <TabsContent value="marks">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              {stat("Sheets Approved", String(sheetStats.approved), CheckCircle2, "bg-emerald-50", "text-emerald-600")}
              {stat("Waiting for Approval", String(sheetStats.submitted), Send, "bg-amber-50", "text-amber-600")}
              {stat("Still Open", String(sheetStats.open), ClipboardList, "bg-slate-50", "text-slate-600")}
              {stat("Marks Entered", sheet ? `${filledCount} of ${sheet.students.length}` : "-", Users, "bg-blue-50", "text-blue-600")}
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6 flex flex-col lg:flex-row gap-4">
              <Select value={componentId} onValueChange={setComponentId}>
                <SelectTrigger className="h-11 lg:w-56 border-gray-200 focus:border-primary"><SelectValue placeholder="Exam" /></SelectTrigger>
                <SelectContent>{plan?.components.map((c) => <SelectItem key={c.id} value={c.id!}>{c.name} (out of {Number(c.max_marks)})</SelectItem>)}</SelectContent>
              </Select>
              <Select value={sectionId} onValueChange={setSectionId}>
                <SelectTrigger className="h-11 lg:w-44 border-gray-200 focus:border-primary"><SelectValue placeholder="Section" /></SelectTrigger>
                <SelectContent>{sections.map((s) => <SelectItem key={s.id} value={s.id}>{planClass ? className(planClass) : ""} {s.name}</SelectItem>)}</SelectContent>
              </Select>
              <Select value={subjectId} onValueChange={setSubjectId}>
                <SelectTrigger className="h-11 lg:w-56 border-gray-200 focus:border-primary"><SelectValue placeholder="Subject" /></SelectTrigger>
                <SelectContent>{classSubjects.map((id) => <SelectItem key={id} value={id}>{subjectName(id)}</SelectItem>)}</SelectContent>
              </Select>
            </div>

            {sheet && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-6 border-b border-gray-100">
                  <div className="flex items-center gap-3">
                    <h3 className="font-semibold text-gray-900">{componentName(sheet.component)}, {subjectName(sheet.subject_id)}</h3>
                    <Badge className={`${TONE[sheet.status] || ""} border font-medium`}>{sheet.status === "submitted" ? "Waiting for approval" : label(sheet.status)}</Badge>
                    <span className="text-sm text-gray-500">Out of {max}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" disabled={busy} title="Download this sheet to fill in Excel" onClick={() => run(() => downloadSheet(sheet.id, "xlsx", `marks-${sheet.component}-${subjectName(sheet.subject_id)}`))} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary"><Download className="w-4 h-4" />Excel</Button>
                    <Button variant="outline" size="sm" disabled={busy} onClick={() => run(() => downloadSheet(sheet.id, "csv", `marks-${sheet.component}-${subjectName(sheet.subject_id)}`))} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary"><Download className="w-4 h-4" />CSV</Button>
                    {editable && (
                      <label className={`inline-flex items-center gap-2 h-8 px-3 rounded-md border border-gray-200 text-sm font-medium cursor-pointer hover:border-primary hover:text-primary ${busy ? "opacity-50 pointer-events-none" : ""}`}>
                        <Upload className="w-4 h-4" />Upload
                        <input type="file" accept=".xlsx,.csv" className="hidden" onChange={(ev) => { const f = ev.target.files?.[0]; ev.target.value = ""; if (f) void checkUpload(f); }} />
                      </label>
                    )}
                    {editable && (
                      <>
                        <Button variant="outline" size="sm" disabled={busy} onClick={() => save(false)} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary"><Save className="w-4 h-4" />Save</Button>
                        <Button size="sm" disabled={busy} onClick={() => save(true)} className="flex items-center gap-2 bg-primary hover:bg-primary/90"><Send className="w-4 h-4" />Submit for Approval</Button>
                      </>
                    )}
                    {sheet.status === "submitted" && (
                      <Button size="sm" disabled={busy} onClick={approve} className="flex items-center gap-2 bg-primary hover:bg-primary/90"><CheckCircle2 className="w-4 h-4" />Approve</Button>
                    )}
                    {sheet.status !== "open" && (
                      <Button variant="outline" size="sm" disabled={busy} onClick={() => setReopenOpen(true)} className="flex items-center gap-2 border-gray-200 hover:border-amber-500 hover:text-amber-700"><RotateCcw className="w-4 h-4" />Reopen</Button>
                    )}
                  </div>
                </div>
                <Table>
                  <TableHeader>
                    <TableRow className="border-b border-gray-100 bg-gray-50/50">
                      <TableHead className="font-semibold text-gray-900 py-4 w-20">Roll No</TableHead>
                      <TableHead className="font-semibold text-gray-900">Student</TableHead>
                      <TableHead className="font-semibold text-gray-900 w-40">Marks</TableHead>
                      <TableHead className="font-semibold text-gray-900 w-28">Absent</TableHead>
                      <TableHead className="font-semibold text-gray-900 w-28">Exempt</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sheet.students.map((x) => {
                      const e = entries[x.student_id] || { marks: "", absent: false, exempt: false };
                      const n = Number(e.marks);
                      const bad = e.marks.trim() !== "" && (!Number.isFinite(n) || n < 0 || n > max);
                      const set = (patch: Partial<typeof e>) => setEntries((all) => ({ ...all, [x.student_id]: { ...e, ...patch } }));
                      return (
                        <TableRow key={x.student_id} className="border-b border-gray-50 hover:bg-gray-50/50">
                          <TableCell className="py-3 font-mono text-gray-600">{x.roll_number ?? "-"}</TableCell>
                          <TableCell className="font-medium text-gray-900">{x.name}</TableCell>
                          <TableCell>
                            <Input value={e.absent ? "AB" : e.exempt ? "EX" : e.marks} disabled={!editable || e.absent || e.exempt} inputMode="decimal"
                              onChange={(ev) => set({ marks: ev.target.value })}
                              className={`h-10 w-28 font-mono ${bad ? "border-red-500 focus:border-red-500" : "border-gray-200 focus:border-primary"}`} />
                          </TableCell>
                          <TableCell><Checkbox disabled={!editable} checked={e.absent} onCheckedChange={(v) => set({ absent: v === true, exempt: false })} /></TableCell>
                          <TableCell><Checkbox disabled={!editable} checked={e.exempt} onCheckedChange={(v) => set({ exempt: v === true, absent: false })} /></TableCell>
                        </TableRow>
                      );
                    })}
                    {!sheet.students.length && (
                      <TableRow><TableCell colSpan={5} className="text-center text-gray-500 py-12">No students in this section take this subject</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>

          {/* Results --------------------------------------------------------------------------- */}
          <TabsContent value="results">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              {stat("Students", String(rows.length), Users, "bg-blue-50", "text-blue-600")}
              {stat("Passed", String(passCount), Award, "bg-emerald-50", "text-emerald-600")}
              {stat("Not Complete", String(rows.filter((r) => r.result === "incomplete").length), ClipboardList, "bg-slate-50", "text-slate-600")}
              {stat("Published", rows.length && rows.every((r) => r.published) ? "Yes" : "No", Send, "bg-purple-50", "text-purple-600")}
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6 flex flex-col lg:flex-row gap-4 justify-between">
              <Select value={sectionId} onValueChange={setSectionId}>
                <SelectTrigger className="h-11 lg:w-44 border-gray-200 focus:border-primary"><SelectValue placeholder="Section" /></SelectTrigger>
                <SelectContent>{sections.map((s) => <SelectItem key={s.id} value={s.id}>{planClass ? className(planClass) : ""} {s.name}</SelectItem>)}</SelectContent>
              </Select>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" disabled={busy || sectionShown} onClick={runCompute} title={sectionShown ? "Unpublish the results first to work them out again" : undefined} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary"><Calculator className="w-4 h-4" />{computeProgress !== null ? `Working... ${computeProgress}%` : "Work Out Results"}</Button>
                <Button variant="outline" disabled={busy || !planId} onClick={() => run(() => downloadBoardExport(planId, "cbse"))} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary"><Download className="w-4 h-4" />Board CSV</Button>
                <Button variant="outline" disabled={busy || !planId} onClick={() => run(() => downloadBoardExport(planId, "cbse", "xlsx"))} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary"><Download className="w-4 h-4" />Board Excel</Button>
                <Button variant="outline" disabled={busy || !planId || !sectionId || !rows.length} onClick={() => run(async () => {
                  setJobProgress({ what: "cards", pct: 0 });
                  const r = await downloadSectionReportCards(planId, sectionId, (p) => setJobProgress({ what: "cards", pct: p })).finally(() => setJobProgress(null));
                  toast.success(`${r.cards} report cards downloaded as one zip`);
                })} title="Every report card of this section, a PDF per student, in one zip" className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary"><FileText className="w-4 h-4" />{jobProgress?.what === "cards" ? `Working... ${jobProgress.pct}%` : "All Report Cards"}</Button>
                {canManage && sectionId && !sectionShown && ready.length > 1 && (
                  <Button variant="outline" disabled={busy || !sectionReady} onClick={() => runPublish(sectionId)} title={sectionReady ? "Publish this section now, the others later" : "This section's results aren't all worked out and complete"} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary"><Send className="w-4 h-4" />Publish This Section</Button>
                )}
                {canManage && !allShown && (
                  <Button disabled={busy || !rows.length} onClick={() => runPublish()} className="flex items-center gap-2 bg-primary hover:bg-primary/90"><Send className="w-4 h-4" />{jobProgress?.what === "publish" ? `Publishing... ${jobProgress.pct}%` : plan?.published ? "Publish the Rest" : "Publish Results"}</Button>
                )}
                {canPublish && plan?.published && (
                  <Button variant="outline" disabled={busy} onClick={() => setUnpublishOpen(true)} className="flex items-center gap-2 border-gray-200 hover:border-amber-500 hover:text-amber-700"><RotateCcw className="w-4 h-4" />Unpublish</Button>
                )}
              </div>
            </div>
            {plan?.published && (
              <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-4 mb-6 text-sm">
                {allShown ? "These results are published and families can see them." : `Published for ${shownNames || "some sections"}; the other sections can still be worked out and published.`} To correct published marks or work them out again, unpublish them first; families stop seeing them until you publish again.
              </div>
            )}
            {!allShown && ready.some((x) => !x.published && !x.ready && x.pupils) && (
              <div className="bg-slate-50 border border-slate-200 text-slate-700 rounded-xl p-4 mb-6 text-sm">
                Publishing every section waits until each is ready: {ready.filter((x) => !x.published && !x.ready && x.pupils).map((x) => `${planClass ? className(planClass) : ""} ${x.name} (${[x.not_worked_out ? `${x.not_worked_out} not worked out` : "", x.incomplete ? `${x.incomplete} incomplete` : ""].filter(Boolean).join(", ")})`.trim()).join("; ")}.
              </div>
            )}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-gray-100 bg-gray-50/50">
                    <TableHead className="font-semibold text-gray-900 py-4">Student</TableHead>
                    {(rows[0]?.subjects || []).map((s) => <TableHead key={s.subject} className="font-semibold text-gray-900 whitespace-nowrap">{s.subject}</TableHead>)}
                    <TableHead className="font-semibold text-gray-900">Overall</TableHead>
                    <TableHead className="font-semibold text-gray-900">Result</TableHead>
                    <TableHead className="font-semibold text-gray-900"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.student_id} className="border-b border-gray-50 hover:bg-gray-50/50">
                      <TableCell className="py-4">
                        <div className="font-medium text-gray-900">{studentName(r.student_id)}</div>
                        {names[r.student_id] && <div className="text-xs font-mono text-gray-500">{names[r.student_id].admission_number}</div>}
                      </TableCell>
                      {r.subjects.map((s) => (
                        <TableCell key={s.subject} className="whitespace-nowrap">
                          {s.exempt ? <span className="text-xs font-medium text-gray-500">Exempt</span> : s.percent !== null ? (
                            <div className={s.left_out ? "opacity-50" : ""} title={s.left_out ? "Not counted: outside the best five" : s.grace ? `Passed with ${s.grace} grace marks` : undefined}>
                              <span className={`font-semibold ${s.passed === false && !s.left_out ? "text-red-600" : "text-gray-900"}`}>{s.grade}</span>
                              <span className="text-xs text-gray-500 ml-1">{Number(s.percent).toFixed(0)}%</span>
                              {!!s.grace && <span className="text-xs text-emerald-700 ml-1">+{s.grace} grace</span>}
                              {s.left_out && <span className="text-xs text-gray-500 ml-1">not counted</span>}
                            </div>
                          ) : <span className="text-xs text-gray-400">Missing</span>}
                        </TableCell>
                      ))}
                      <TableCell className="whitespace-nowrap">
                        {r.percent !== null ? <span className="font-semibold text-gray-900">{Number(r.percent).toFixed(1)}% <span className="text-primary">{r.grade}</span></span> : "-"}
                      </TableCell>
                      <TableCell><Badge className={`${TONE[r.result] || ""} border font-medium`}>{label(r.result)}</Badge></TableCell>
                      <TableCell>
                        <div className="flex gap-1 justify-end">
                          <Button variant="ghost" size="sm" onClick={() => { setRemarkFor(r); setRemarkText(""); }} className="h-8 px-2" title="Teacher's remark"><FileText className="w-4 h-4" /></Button>
                          <Button variant="ghost" size="sm" disabled={r.result === "incomplete"} onClick={() => run(() => downloadReportCard(planId, r.student_id, studentName(r.student_id)))} className="h-8 px-2" title="Report card"><Download className="w-4 h-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {!rows.length && <TableRow><TableCell colSpan={4} className="text-center text-gray-500 py-12">Work out results once the marks are approved</TableCell></TableRow>}
                </TableBody>
              </Table>
            </div>
          </TabsContent>

          {/* Progress card ----------------------------------------------------------------------- */}
          <TabsContent value="hpc">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6 flex flex-col lg:flex-row gap-4">
              <Select value={sectionId} onValueChange={setSectionId}>
                <SelectTrigger className="h-11 lg:w-44 border-gray-200 focus:border-primary"><SelectValue placeholder="Section" /></SelectTrigger>
                <SelectContent>{sections.map((s) => <SelectItem key={s.id} value={s.id}>{planClass ? className(planClass) : ""} {s.name}</SelectItem>)}</SelectContent>
              </Select>
              <Select value={hpcStudent} onValueChange={setHpcStudent}>
                <SelectTrigger className="h-11 lg:w-64 border-gray-200 focus:border-primary"><SelectValue placeholder="Student" /></SelectTrigger>
                <SelectContent>{Object.values(names).filter((k) => k.section_id === sectionId).map((k) => <SelectItem key={k.id} value={k.id}>{k.name}</SelectItem>)}</SelectContent>
              </Select>
              <Select value={term} onValueChange={setTerm}>
                <SelectTrigger className="h-11 lg:w-36 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                <SelectContent>{[1, 2].map((t) => <SelectItem key={t} value={String(t)}>Term {t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
              {GOALS.map((g) => {
                const d = hpcDraft[g.value] || { level: "", note: "" };
                return (
                  <Card key={g.value} className="border-gray-200">
                    <CardContent className="p-6 space-y-3">
                      <h3 className="font-semibold text-gray-900">{g.label}</h3>
                      <div className="flex flex-wrap gap-2">
                        {LEVELS.map((l) => (
                          <button key={l.value} type="button" onClick={() => setHpcDraft((all) => ({ ...all, [g.value]: { ...d, level: l.value } }))}
                            className={`px-3 py-1.5 rounded-lg border text-sm transition-colors ${d.level === l.value ? "bg-primary text-white border-primary" : "bg-white text-gray-700 border-gray-200 hover:border-primary"}`}>
                            {l.label}
                          </button>
                        ))}
                      </div>
                      <Input value={d.note} onChange={(e) => setHpcDraft((all) => ({ ...all, [g.value]: { ...d, note: e.target.value } }))} placeholder="What you noticed" className="h-10 border-gray-200 focus:border-primary" />
                    </CardContent>
                  </Card>
                );
              })}
            </div>
            <div className="flex justify-end mb-6">
              <Button disabled={busy || !hpcStudent} onClick={saveHpcTerm} className="flex items-center gap-2 bg-primary hover:bg-primary/90"><Save className="w-4 h-4" />Save Progress Card</Button>
            </div>
            {hpc.length > 0 && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="border-b border-gray-100 bg-gray-50/50">
                      <TableHead className="font-semibold text-gray-900 py-4">Term</TableHead>
                      <TableHead className="font-semibold text-gray-900">Goal</TableHead>
                      <TableHead className="font-semibold text-gray-900">Level</TableHead>
                      <TableHead className="font-semibold text-gray-900">Note</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {hpc.map((e, i) => (
                      <TableRow key={i} className="border-b border-gray-50">
                        <TableCell className="py-3">Term {e.term}</TableCell>
                        <TableCell>{GOALS.find((g) => g.value === e.goal)?.label}</TableCell>
                        <TableCell><Badge variant="outline" className="bg-purple-50 border-purple-200 text-purple-700">{label(e.level)}</Badge></TableCell>
                        <TableCell className="text-sm text-gray-600">{e.note}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>

          {/* Exam plan --------------------------------------------------------------------------- */}
          <TabsContent value="plan">
            {plan && (
              <Card className="border-gray-200">
                <CardContent className="p-6">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-4">
                    <div>
                      <h3 className="font-semibold text-gray-900 text-lg">{plan.name}</h3>
                      <p className="text-sm text-gray-600 mt-1">{planClass ? className(planClass) : ""} · pass at {Number(plan.pass_percent)}%{plan.pass_each_kind ? " in theory and internal each" : ""}</p>
                    </div>
                    <Badge className={`border font-medium ${plan.published ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-50 text-slate-700 border-slate-200"}`}>{plan.published ? "Results published" : "Not published"}</Badge>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-end gap-3 mb-4">
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-gray-700">Exams End On</Label>
                      <Input type="date" value={endsOn} disabled={!canManage || !!plan.published} min={year?.start_date} max={year?.end_date} onChange={(e) => setEndsOn(e.target.value)} className="h-11 sm:w-48 border-gray-200 focus:border-primary" />
                    </div>
                    {canManage && !plan.published && (endsOn || "") !== (plan.ends_on || "") && (
                      <Button variant="outline" disabled={busy} onClick={saveEnd} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary"><Save className="w-4 h-4" />Save</Button>
                    )}
                    <p className="text-xs text-gray-500 sm:pb-3">Pupils in each section on this day get results, and report-card attendance counts to it. Left empty, the last term's end.</p>
                  </div>
                  <Table>
                    <TableHeader>
                      <TableRow className="border-b border-gray-100 bg-gray-50/50">
                        <TableHead className="font-semibold text-gray-900 py-3">Exam</TableHead>
                        <TableHead className="font-semibold text-gray-900">Type</TableHead>
                        <TableHead className="font-semibold text-gray-900">Out of</TableHead>
                        <TableHead className="font-semibold text-gray-900">Counts for</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {plan.components.map((c) => (
                        <TableRow key={c.id} className="border-b border-gray-50">
                          <TableCell className="py-3"><span className="font-medium text-gray-900">{c.name}</span> <span className="text-xs font-mono text-gray-500">{c.code}</span></TableCell>
                          <TableCell><Badge variant="outline">{label(c.kind)}</Badge></TableCell>
                          <TableCell className="font-mono">{Number(c.max_marks)}</TableCell>
                          <TableCell className="font-mono">{Number(c.weight)}%</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}
            <ExamRulesPanel canChange={canDo("exams.plan.manage")} />
          </TabsContent>
        </Tabs>
      )}

      {/* New exam plan --------------------------------------------------------------------------- */}
      <Dialog open={planOpen} onOpenChange={setPlanOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center"><GraduationCap className="w-5 h-5 text-primary" /></div>
              New Exam Plan
            </DialogTitle>
            <DialogDescription>A class's exams for the year. The weights decide how much each exam counts towards the result.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Class *</Label>
                <Select value={draft.class_id} onValueChange={(v) => { const c = classes.find((x) => x.id === v); setDraft((d) => ({ ...d, class_id: v, name: c ? `${className(c)} ${year?.name || ""}`.trim() : d.name })); }}>
                  <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue placeholder="Select class" /></SelectTrigger>
                  <SelectContent>{classes.map((c) => <SelectItem key={c.id} value={c.id}>{className(c)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Name *</Label>
                <Input value={draft.name} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} className="h-11 border-gray-200 focus:border-primary" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Pass Percentage</Label>
                <Input value={draft.pass} onChange={(e) => setDraft((d) => ({ ...d, pass: e.target.value }))} inputMode="numeric" className="h-11 border-gray-200 focus:border-primary font-mono" />
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Start From</Label>
                <Select value="" onValueChange={(v) => setDraft((d) => ({ ...d, components: PRESETS[v].components }))}>
                  <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue placeholder="A common pattern" /></SelectTrigger>
                  <SelectContent>{Object.entries(PRESETS).map(([k, p]) => <SelectItem key={k} value={k}>{p.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Grade Scale</Label>
                <Select value={draft.scale_id || ""} onValueChange={(v) => setDraft((d) => ({ ...d, scale_id: v }))}>
                  <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue placeholder="CBSE 8-point (default)" /></SelectTrigger>
                  <SelectContent>{scales.map((sc) => <SelectItem key={sc.id} value={sc.id}>{sc.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Supplementary allowed in up to</Label>
                <Select value={draft.supp || "1"} onValueChange={(v) => setDraft((d) => ({ ...d, supp: v }))}>
                  <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                  <SelectContent>{["0", "1", "2", "3", "4", "5"].map((n) => <SelectItem key={n} value={n}>{n === "0" ? "No supplementary" : `${n} subject${n === "1" ? "" : "s"}`}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Exams End On</Label>
              <Input type="date" value={draft.ends_on || ""} min={year?.start_date} max={year?.end_date} onChange={(e) => setDraft((d) => ({ ...d, ends_on: e.target.value }))} className="h-11 border-gray-200 focus:border-primary" />
              <p className="text-xs text-gray-500">Optional. Pupils who leave after this day still get their results.</p>
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <Checkbox checked={draft.each} onCheckedChange={(v) => setDraft((d) => ({ ...d, each: v === true }))} />
              Students must pass theory, practical and internal assessment separately
            </label>
            <div className="space-y-2">
              <div className="grid grid-cols-12 gap-2 text-xs font-medium text-gray-500 px-1">
                <span className="col-span-2">Code</span><span className="col-span-4">Exam</span><span className="col-span-2">Type</span><span className="col-span-2">Out of</span><span className="col-span-1">Weight</span>
              </div>
              {draft.components.map((c, i) => {
                const set = (patch: Partial<typeof c>) => setDraft((d) => ({ ...d, components: d.components.map((x, j) => (j === i ? { ...x, ...patch } : x)) }));
                return (
                  <div key={i} className="grid grid-cols-12 gap-2">
                    <Input value={c.code} onChange={(e) => set({ code: e.target.value.toUpperCase() })} className="col-span-2 h-10 border-gray-200 font-mono" />
                    <Input value={c.name} onChange={(e) => set({ name: e.target.value })} className="col-span-4 h-10 border-gray-200" />
                    <Select value={c.kind} onValueChange={(v) => set({ kind: v as Component["kind"] })}>
                      <SelectTrigger className="col-span-2 h-10 border-gray-200"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="theory">Theory</SelectItem>
                        <SelectItem value="practical">Practical</SelectItem>
                        <SelectItem value="internal">Internal</SelectItem>
                      </SelectContent>
                    </Select>
                    <Input value={String(c.max_marks)} onChange={(e) => set({ max_marks: e.target.value })} inputMode="numeric" className="col-span-2 h-10 border-gray-200 font-mono" />
                    <Input value={String(c.weight)} onChange={(e) => set({ weight: e.target.value })} inputMode="numeric" className="col-span-1 h-10 border-gray-200 font-mono px-2" />
                    <Button variant="ghost" size="sm" onClick={() => setDraft((d) => ({ ...d, components: d.components.filter((_, j) => j !== i) }))} className="col-span-1 h-10 px-2 text-gray-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></Button>
                  </div>
                );
              })}
              <div className="flex items-center justify-between">
                <Button size="sm" variant="ghost" onClick={() => setDraft((d) => ({ ...d, components: [...d.components, { code: "", name: "", kind: "theory", max_marks: 100, weight: 0 }] }))} className="text-primary"><Plus className="w-3 h-3 mr-1" />Add exam</Button>
                {(() => {
                  const grouped = new Set((draft.best || []).flatMap((g) => g.of));
                  const t = draft.components.filter((c) => !grouped.has(c.code.trim().toUpperCase())).reduce((a, c) => a + Number(c.weight || 0), 0)
                    + (draft.best || []).filter((g) => g.of.length).reduce((a, g) => a + Number(g.weight || 0), 0);
                  return <span className={`text-sm ${Math.round(t) === 100 ? "text-gray-600" : "text-red-600"}`}>Weights add up to {t}%</span>;
                })()}
              </div>
            </div>
            <div className="space-y-2 p-4 rounded-xl bg-gray-50">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium text-gray-700">Best of</div>
                  <div className="text-xs text-gray-500">For example, the best 2 of 3 periodic tests count for 10%. Grouped exams' own weights are not used.</div>
                </div>
                <Button size="sm" variant="ghost" className="text-primary" onClick={() => setDraft((d) => ({ ...d, best: [...(d.best || []), { of: [], count: "2", weight: "10" }] }))}><Plus className="w-3 h-3 mr-1" />Add group</Button>
              </div>
              {(draft.best || []).map((g, gi) => {
                const setG = (patch: Partial<typeof g>) => setDraft((d) => ({ ...d, best: (d.best || []).map((x, j) => (j === gi ? { ...x, ...patch } : x)) }));
                const codes = draft.components.map((c) => c.code.trim().toUpperCase()).filter(Boolean);
                return (
                  <div key={gi} className="flex flex-wrap items-center gap-3 pt-2">
                    <span className="text-sm text-gray-700">Best</span>
                    <Input value={g.count} onChange={(e) => setG({ count: e.target.value })} inputMode="numeric" className="h-9 w-14 border-gray-200 font-mono" />
                    <span className="text-sm text-gray-700">of</span>
                    {codes.map((code) => (
                      <label key={code} className="flex items-center gap-1 text-sm font-mono">
                        <Checkbox checked={g.of.includes(code)} onCheckedChange={(v) => setG({ of: v === true ? [...g.of, code] : g.of.filter((x) => x !== code) })} />{code}
                      </label>
                    ))}
                    <span className="text-sm text-gray-700">counts</span>
                    <Input value={g.weight} onChange={(e) => setG({ weight: e.target.value })} inputMode="numeric" className="h-9 w-16 border-gray-200 font-mono" />
                    <span className="text-sm text-gray-700">%</span>
                    <Button variant="ghost" size="sm" onClick={() => setDraft((d) => ({ ...d, best: (d.best || []).filter((_, j) => j !== gi) }))} className="h-9 px-2 text-gray-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></Button>
                  </div>
                );
              })}
            </div>
            <div className="flex gap-3 pt-2">
              <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setPlanOpen(false)}>Cancel</Button>
              <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={busy} onClick={savePlan}>Create Plan</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Marks from a file ------------------------------------------------------------------------- */}
      <Dialog open={upload !== null} onOpenChange={(o) => !o && setUpload(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Marks from {upload?.file.name}</DialogTitle>
            <DialogDescription>{upload && upload.errors.length ? "Fix these rows in the file and upload it again. Nothing was saved." : "Every row checks out. Blank marks leave a student as they are."}</DialogDescription>
          </DialogHeader>
          {upload && (
            <div className="space-y-4 mt-2">
              {upload.errors.length > 0 ? (
                <div className="space-y-1 max-h-60 overflow-y-auto">
                  {upload.errors.map((e, i) => <div key={i} className="text-sm text-red-600">Row {e.row}: {e.problem}</div>)}
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-gray-50 text-sm text-gray-700">{upload.rows} students' marks ready to save.</div>
              )}
              <div className="flex gap-3 pt-2">
                <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setUpload(null)}>Cancel</Button>
                <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={busy || upload.errors.length > 0 || upload.rows === 0} onClick={saveUpload}>Save Marks</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Reopen a sheet ----------------------------------------------------------------------------- */}
      <Dialog open={reopenOpen} onOpenChange={setReopenOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reopen Marks Sheet</DialogTitle>
            <DialogDescription>The reason is kept with the sheet's history.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g., Re-checked answer sheet of roll 12" className="h-11 border-gray-200 focus:border-primary" />
            <div className="flex gap-3 pt-2">
              <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setReopenOpen(false)}>Cancel</Button>
              <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={busy} onClick={reopen}>Reopen</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Unpublish results ------------------------------------------------------------------------- */}
      <Dialog open={unpublishOpen} onOpenChange={setUnpublishOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Unpublish Results</DialogTitle>
            <DialogDescription>Families stop seeing these results and report cards until you publish them again. The reason is kept in the audit log.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <Input value={unpublishWhy} onChange={(e) => setUnpublishWhy(e.target.value)} placeholder="e.g., Science marks of 6 A re-checked" className="h-11 border-gray-200 focus:border-primary" />
            <div className="flex gap-3 pt-2">
              <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setUnpublishOpen(false)}>Cancel</Button>
              <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={busy || unpublishWhy.trim().length < 3} onClick={runUnpublish}>Unpublish</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Teacher's remark --------------------------------------------------------------------------- */}
      <Dialog open={remarkFor !== null} onOpenChange={(o) => !o && setRemarkFor(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Remark for {remarkFor ? studentName(remarkFor.student_id) : ""}</DialogTitle>
            <DialogDescription>It prints on the report card.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <Input value={remark} onChange={(e) => setRemarkText(e.target.value)} placeholder="e.g., Steady progress; reads more at home." className="h-11 border-gray-200 focus:border-primary" />
            <div className="flex gap-3 pt-2">
              <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setRemarkFor(null)}>Cancel</Button>
              <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={busy} onClick={saveRemark}>Save</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
