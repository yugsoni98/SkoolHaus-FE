/** Parts of Exams & Results: supplementary exams, the school's grade scales, and the
 * school's own exam rules (best of five, grace marks, telling families about results). */
import { useState, useEffect, useCallback } from "react";
import { Award, Plus, Trash2, Save, Pencil, Settings2 } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Badge } from "./ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { Checkbox } from "./ui/checkbox";
import { Label } from "./ui/label";
import { toast } from "sonner@2.0.3";
import {
  supplementaryList, putSupplementary, approveSupplementary, listScales, createScale, updateScale, deleteScale,
  getExamSettings, saveExamSettings,
  type SupplementaryRow, type Scale, type Band, type ExamSettings,
} from "../lib/api/exams";
import { Card, CardContent } from "./ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { errorMessage, ApiError } from "../lib/api/client";
import { getSchoolId } from "../lib/api/client";
import { DataLoader } from "./LoadingScreen";

const RESULT: Record<string, { text: string; tone: string }> = {
  supplementary: { text: "Supplementary due", tone: "bg-orange-50 text-orange-700 border-orange-200" },
  supp_passed: { text: "Passed after supplementary", tone: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  fail: { text: "Not passed", tone: "bg-red-50 text-red-700 border-red-200" },
};

export function SupplementaryPanel({ planId, canEnter, nameOf, paperOutOf = 100 }: { planId: string; canEnter: boolean; nameOf: (id: string) => string; paperOutOf?: number }) {
  const [rows, setRows] = useState<SupplementaryRow[] | null>(null);
  const [edit, setEdit] = useState<{ row: SupplementaryRow; subject: string } | null>(null);
  const [marks, setMarks] = useState("");
  const [out, setOut] = useState(String(paperOutOf));
  const [absent, setAbsent] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    supplementaryList(planId).then(setRows).catch((e) => { setRows([]); toast.error(errorMessage(e, "Failed to load supplementary exams")); });
  }, [planId]);
  useEffect(load, [load]);

  const open = (row: SupplementaryRow, subject: string) => {
    const e = row.entries[subject];
    setEdit({ row, subject });
    setMarks(e?.marks ? String(Number(e.marks)) : "");
    setOut(e ? String(Number(e.max_marks)) : String(paperOutOf));
    setAbsent(!!e?.absent);
  };

  const save = async () => {
    if (!edit) return;
    const m = Number(marks), mx = Number(out);
    if (!absent && (!Number.isFinite(m) || m < 0 || m > mx)) { toast.error(`Marks run from 0 to ${mx}`); return; }
    setBusy(true);
    try {
      await putSupplementary(planId, edit.row.student_id, { subject: edit.subject, max_marks: mx, ...(absent ? { absent: true, marks: null } : { marks: m }) });
      toast.success("Supplementary marks saved; they count once someone else approves them");
      setEdit(null);
      load();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to save"));
    } finally {
      setBusy(false);
    }
  };

  const approve = async () => {
    if (!edit) return;
    setBusy(true);
    try {
      const r = await approveSupplementary(planId, edit.row.student_id, edit.subject);
      toast.success(r.result === "supp_passed" ? "Approved: passed after the supplementary exam" : r.result === "fail" ? "Approved: not passed" : "Supplementary marks approved");
      setEdit(null);
      load();
    } catch (e) {
      if (e instanceof ApiError && e.code === "exams.self_approve") toast.error("Someone who didn't enter these marks approves them, such as the class teacher or principal.");
      else toast.error(errorMessage(e, "Failed to approve"));
    } finally {
      setBusy(false);
    }
  };

  const entry = edit ? edit.row.entries[edit.subject] : undefined;
  const approved = entry?.status === "approved";

  if (!rows) return <DataLoader />;
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      <div className="p-6 border-b border-gray-100">
        <h3 className="font-semibold text-gray-900">Supplementary exams</h3>
        <p className="text-sm text-gray-500 mt-1">Students who missed passing in a few subjects sit the theory paper again; their internal and practical marks stay. Their first marks stay on record beside the new ones, and new marks count once a second person approves them.</p>
      </div>
      <Table>
        <TableHeader>
          <TableRow className="border-b border-gray-100 bg-gray-50/50">
            <TableHead className="font-semibold text-gray-900 py-4">Student</TableHead>
            <TableHead className="font-semibold text-gray-900">Subjects to sit</TableHead>
            <TableHead className="font-semibold text-gray-900">Result</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.student_id} className="border-b border-gray-50 hover:bg-gray-50/50">
              <TableCell className="py-4 font-medium text-gray-900">{nameOf(r.student_id)}</TableCell>
              <TableCell>
                <div className="flex flex-wrap gap-2">
                  {r.failed.map((sub) => {
                    const e = r.entries[sub];
                    const done = r.subjects.find((x) => x.subject === sub)?.supplementary;
                    return (
                      <Button key={sub} size="sm" variant="outline" disabled={!canEnter} onClick={() => open(r, sub)}
                        className={`border-gray-200 ${done?.passed ? "text-emerald-700" : e ? "text-red-600" : "hover:border-primary hover:text-primary"}`}>
                        {sub}{e ? `: ${e.absent ? "AB" : `${Number(e.marks)}/${Number(e.max_marks)}`}${e.status === "approved" ? "" : " (to approve)"}` : ""}
                        {canEnter && <Pencil className="w-3 h-3 ml-1" />}
                      </Button>
                    );
                  })}
                </div>
              </TableCell>
              <TableCell><Badge className={`${RESULT[r.result]?.tone || ""} border font-medium`}>{RESULT[r.result]?.text || r.result}</Badge></TableCell>
            </TableRow>
          ))}
          {rows.length === 0 && <TableRow><TableCell colSpan={3} className="text-center text-gray-500 py-12">No one has a supplementary exam. Work out the results first.</TableCell></TableRow>}
        </TableBody>
      </Table>

      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{edit ? `${edit.subject} supplementary for ${nameOf(edit.row.student_id)}` : ""}</DialogTitle>
            <DialogDescription>{approved ? "These marks are approved and count in the result." : entry ? "Waiting for approval by someone who didn't enter them; the result is worked out again once approved." : "Enter the theory paper's marks and what it is out of; the result is worked out again once someone else approves them."}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Marks</Label>
                <Input value={absent ? "AB" : marks} disabled={absent || approved} onChange={(e) => setMarks(e.target.value)} inputMode="decimal" className="h-11 border-gray-200 font-mono" />
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Out of</Label>
                <Input value={out} disabled={approved} onChange={(e) => setOut(e.target.value)} inputMode="numeric" className="h-11 border-gray-200 font-mono" />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-700"><Checkbox checked={absent} disabled={approved} onCheckedChange={(v) => setAbsent(v === true)} />Absent</label>
            <div className="flex gap-3 pt-2">
              <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setEdit(null)}>{approved ? "Close" : "Cancel"}</Button>
              {!approved && <Button variant={entry ? "outline" : "default"} className={`flex-1 h-11 ${entry ? "border-gray-200" : "bg-primary hover:bg-primary/90"}`} disabled={busy || (!absent && marks.trim() === "")} onClick={save}>Save</Button>}
              {entry && !approved && <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={busy} onClick={approve}>Approve</Button>}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Grade scales --------------------------------------------------------------------------------

type Draft = { id?: string; name: string; bands: { grade: string; from: string; to: string; remark: string }[] };

const blank: Draft = { name: "", bands: [
  { grade: "A", from: "80", to: "100", remark: "" },
  { grade: "B", from: "60", to: "79", remark: "" },
  { grade: "C", from: "40", to: "59", remark: "" },
  { grade: "D", from: "0", to: "39", remark: "" },
] };

export function ScalesPanel({ onChanged }: { onChanged: () => void }) {
  const [scales, setScales] = useState<Scale[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    listScales().then(setScales).catch((e) => { setScales([]); toast.error(errorMessage(e, "Failed to load grade scales")); });
  }, []);
  useEffect(load, [load]);

  const save = async () => {
    if (!draft) return;
    const bands: Band[] = draft.bands.map((b) => ({ grade: b.grade.trim(), from: Number(b.from), to: Number(b.to), remark: b.remark.trim() || null }));
    if (!draft.name.trim() || bands.some((b) => !b.grade || !Number.isFinite(b.from) || !Number.isFinite(b.to))) { toast.error("Name the scale and fill in every band"); return; }
    setBusy(true);
    try {
      if (draft.id) await updateScale(draft.id, { name: draft.name.trim(), bands });
      else await createScale({ school_id: getSchoolId(), name: draft.name.trim(), bands });
      toast.success("Grade scale saved");
      setDraft(null);
      load();
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e, "Bands must cover 0 to 100 with no gaps or overlaps"));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (s: Scale) => {
    try {
      await deleteScale(s.id);
      toast.success(`${s.name} deleted`);
      load();
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to delete the scale"));
    }
  };

  if (!scales) return <DataLoader />;
  return (
    <>
      <div className="flex justify-end mb-4">
        <Button onClick={() => setDraft(JSON.parse(JSON.stringify(blank)))} className="flex items-center gap-2 bg-primary hover:bg-primary/90"><Plus className="w-4 h-4" />New Grade Scale</Button>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {scales.map((s) => (
          <div key={s.id} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center"><Award className="w-5 h-5 text-blue-600" /></div>
                <div>
                  <h3 className="font-semibold text-gray-900">{s.name}</h3>
                  <p className="text-xs text-gray-500">{s.school_id ? "This school" : "Every school"}</p>
                </div>
              </div>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" className="h-8 px-2" onClick={() => setDraft({ id: s.id, name: s.name, bands: s.bands.map((b) => ({ grade: b.grade, from: String(b.from), to: String(b.to), remark: b.remark || "" })) })}><Pencil className="w-4 h-4" /></Button>
                <Button size="sm" variant="ghost" className="h-8 px-2 hover:text-red-600" onClick={() => remove(s)}><Trash2 className="w-4 h-4" /></Button>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {s.bands.map((b) => <Badge key={b.grade} variant="outline" className="font-mono">{b.grade} {b.from}-{b.to}</Badge>)}
            </div>
          </div>
        ))}
      </div>

      <Dialog open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{draft?.id ? "Edit grade scale" : "New grade scale"}</DialogTitle>
            <DialogDescription>Bands run from 0 to 100 with no gaps. Once results using a scale are published its bands are locked.</DialogDescription>
          </DialogHeader>
          {draft && (
            <div className="space-y-4 mt-2">
              <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="For example, Rajasthan Board grades" className="h-11 border-gray-200" />
              <div className="grid grid-cols-12 gap-2 text-xs font-medium text-gray-500 px-1">
                <span className="col-span-2">Grade</span><span className="col-span-2">From %</span><span className="col-span-2">To %</span><span className="col-span-5">Remark</span>
              </div>
              {draft.bands.map((b, i) => {
                const set = (patch: Partial<typeof b>) => setDraft({ ...draft, bands: draft.bands.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
                return (
                  <div key={i} className="grid grid-cols-12 gap-2">
                    <Input value={b.grade} onChange={(e) => set({ grade: e.target.value.toUpperCase().slice(0, 8) })} className="col-span-2 h-10 border-gray-200 font-mono" />
                    <Input value={b.from} onChange={(e) => set({ from: e.target.value })} inputMode="numeric" className="col-span-2 h-10 border-gray-200 font-mono" />
                    <Input value={b.to} onChange={(e) => set({ to: e.target.value })} inputMode="numeric" className="col-span-2 h-10 border-gray-200 font-mono" />
                    <Input value={b.remark} onChange={(e) => set({ remark: e.target.value })} className="col-span-5 h-10 border-gray-200" />
                    <Button variant="ghost" size="sm" onClick={() => setDraft({ ...draft, bands: draft.bands.filter((_, j) => j !== i) })} className="col-span-1 h-10 px-2 text-gray-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></Button>
                  </div>
                );
              })}
              <Button size="sm" variant="ghost" onClick={() => setDraft({ ...draft, bands: [...draft.bands, { grade: "", from: "", to: "", remark: "" }] })} className="text-primary"><Plus className="w-3 h-3 mr-1" />Add band</Button>
              <div className="flex gap-3 pt-2">
                <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setDraft(null)}>Cancel</Button>
                <Button className="flex-1 h-11 bg-primary hover:bg-primary/90 flex items-center justify-center gap-2" disabled={busy} onClick={save}><Save className="w-4 h-4" />Save</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}


const BOARD_CLASSES = ["9", "10", "11", "12"];

/** The school's own exam rules. Each is off until the school switches it on. */
export function ExamRulesPanel({ canChange }: { canChange: boolean }) {
  const [cfg, setCfg] = useState<ExamSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const school = getSchoolId();

  useEffect(() => {
    if (!school) return;
    getExamSettings(school).then(setCfg).catch((e) => toast.error(errorMessage(e, "Failed to load the exam rules")));
  }, [school]);

  if (!school) return null;
  if (!cfg) return <DataLoader />;
  const set = (patch: Partial<ExamSettings>) => setCfg((c) => (c ? { ...c, ...patch } : c));
  const toggleGrade = (g: string) => set({ best_of_five_grades: cfg.best_of_five_grades.includes(g) ? cfg.best_of_five_grades.filter((x) => x !== g) : [...cfg.best_of_five_grades, g] });

  const save = async () => {
    setBusy(true);
    try {
      const { school_id: _omit, ...body } = cfg;
      setCfg(await saveExamSettings(school, body));
      toast.success("Exam rules saved; they count the next time results are worked out");
    } catch (e) {
      toast.error(errorMessage(e, "Exam rules not saved"));
    } finally {
      setBusy(false);
    }
  };

  const num = (v: string, lo: number, hi: number) => Math.min(Math.max(parseInt(v || String(lo), 10) || lo, lo), hi);

  return (
    <Card className="border-gray-200 mt-6">
      <CardContent className="p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center"><Settings2 className="w-5 h-5 text-primary" /></div>
          <div>
            <h3 className="font-semibold text-gray-900 text-lg">School Exam Rules</h3>
            <p className="text-sm text-gray-600">For every exam plan in this school. Each rule is off until you switch it on.</p>
          </div>
        </div>

        <div className="space-y-3">
          <label className="flex items-center gap-2 text-sm font-medium text-gray-900">
            <Checkbox disabled={!canChange} checked={cfg.best_of_five} onCheckedChange={(v) => set({ best_of_five: v === true })} />
            CBSE best of five
          </label>
          <p className="text-xs text-gray-500 ml-6">With more than five subjects, the overall percentage and the result come from the best five. A subject left out doesn't count, passed or not.</p>
          {cfg.best_of_five && (
            <div className="ml-6 grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">For Classes</Label>
                <div className="flex flex-wrap gap-2">
                  {BOARD_CLASSES.map((g) => {
                    const on = cfg.best_of_five_grades.includes(g);
                    return (
                      <button key={g} type="button" disabled={!canChange} onClick={() => toggleGrade(g)}
                        className={`px-3 py-1.5 rounded-lg border text-sm transition-colors ${on ? "bg-primary text-white border-primary" : "bg-white text-gray-700 border-gray-200 hover:border-primary"}`}>
                        Class {g}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Languages Among the Five</Label>
                <Select disabled={!canChange} value={String(cfg.best_of_five_languages)} onValueChange={(v) => set({ best_of_five_languages: Number(v) })}>
                  <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">Any five subjects</SelectItem>
                    <SelectItem value="1">At least one language</SelectItem>
                    <SelectItem value="2">At least two languages</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-3">
          <label className="flex items-center gap-2 text-sm font-medium text-gray-900">
            <Checkbox disabled={!canChange} checked={cfg.grace_marks} onCheckedChange={(v) => set({ grace_marks: v === true })} />
            Grace marks
          </label>
          <p className="text-xs text-gray-500 ml-6">A pupil just short of a pass gets the marks they need, only when it makes them pass. Grace shows on the result and the report card, and is recorded.</p>
          {cfg.grace_marks && (
            <div className="ml-6 grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Up to (marks in all)</Label>
                <Input disabled={!canChange} value={String(cfg.grace_max_marks)} onChange={(e) => set({ grace_max_marks: num(e.target.value, 1, 20) })} inputMode="numeric" className="h-11 border-gray-200 focus:border-primary font-mono" />
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">In up to (subjects)</Label>
                <Input disabled={!canChange} value={String(cfg.grace_max_subjects)} onChange={(e) => set({ grace_max_subjects: num(e.target.value, 1, 5) })} inputMode="numeric" className="h-11 border-gray-200 focus:border-primary font-mono" />
              </div>
            </div>
          )}
        </div>

        <div className="space-y-3">
          <label className="flex items-center gap-2 text-sm font-medium text-gray-900">
            <Checkbox disabled={!canChange} checked={cfg.results_notice} onCheckedChange={(v) => set({ results_notice: v === true })} />
            Tell families when results are published
          </label>
          <p className="text-xs text-gray-500 ml-6">Parents, and pupils with their own login, get a notice in the app's Notices with a push where the app is installed.</p>
          {cfg.results_notice && (
            <label className="ml-6 flex items-center gap-2 text-sm text-gray-700">
              <Checkbox disabled={!canChange} checked={cfg.results_by_sms_whatsapp} onCheckedChange={(v) => set({ results_by_sms_whatsapp: v === true })} />
              Also by SMS or WhatsApp for parents without the app (test mode until the school's accounts are set up)
            </label>
          )}
        </div>

        {canChange && (
          <div className="flex justify-end">
            <Button disabled={busy} onClick={save} className="flex items-center gap-2 bg-primary hover:bg-primary/90"><Save className="w-4 h-4" />Save Rules</Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
