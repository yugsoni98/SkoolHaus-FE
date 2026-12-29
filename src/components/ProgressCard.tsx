/** The holistic progress card for a family: every part by term, and the parent's or the
 * pupil's own part to fill in. */
import { useState, useEffect, useCallback } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Textarea } from "./ui/textarea";
import { Label } from "./ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { toast } from "sonner@2.0.3";
import { myHpc, saveMyHpc, type MyHpc, type HpcGoal, type HpcLevel, type HpcSource } from "../lib/api/portal";
import { errorMessage, ApiError } from "../lib/api/client";

export const GOAL_NAMES: Record<HpcGoal, string> = {
  health_wellbeing: "Health and well-being",
  effective_communicator: "Communication",
  involved_learner: "Taking part in learning",
};
export const LEVEL_NAMES: Record<HpcLevel, string> = {
  beginning: "Beginning", progressing: "Progressing", proficient: "Proficient", advanced: "Advanced",
};
const SOURCE_NAMES: Record<HpcSource, string> = { teacher: "Teacher", peer: "Classmates", self: "Self", parent: "Parent" };
const LEVEL_TONE: Record<HpcLevel, string> = {
  beginning: "bg-slate-50 text-slate-700 border-slate-200",
  progressing: "bg-amber-50 text-amber-700 border-amber-200",
  proficient: "bg-blue-50 text-blue-700 border-blue-200",
  advanced: "bg-emerald-50 text-emerald-700 border-emerald-200",
};
const SOURCES: HpcSource[] = ["teacher", "peer", "self", "parent"];

export function ProgressCard({ studentId, name }: { studentId: string; name: string }) {
  const [card, setCard] = useState<MyHpc | null>(null);
  const [missing, setMissing] = useState(false);
  const [term, setTerm] = useState(1);
  const [form, setForm] = useState<{ goal: HpcGoal; level: HpcLevel; note: string }>({ goal: "health_wellbeing", level: "progressing", note: "" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    myHpc(studentId).then((c) => { setCard(c); setMissing(false); }).catch((e) => {
      setCard(null);
      if (e instanceof ApiError && e.status === 404) setMissing(true);
    });
  }, [studentId]);
  useEffect(load, [load]);

  if (missing || !card) return null;
  const terms = Array.from(new Set([1, 2, ...card.items.map((x) => x.term)])).sort();
  const mine = card.my_part;
  const existing = card.items.find((x) => x.term === term && x.goal === form.goal && x.source === mine);

  const save = async () => {
    setBusy(true);
    try {
      const items = await saveMyHpc({ student_id: studentId, year_id: card.year_id, term, goal: form.goal, level: form.level, note: form.note.trim() || null });
      setCard({ ...card, items });
      toast.success("Saved to the progress card");
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't save"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden mt-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 border-b border-gray-100">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center"><Sparkles className="w-6 h-6 text-emerald-600" /></div>
          <div>
            <h3 className="font-semibold text-gray-900">Progress Card{card.year ? `, ${card.year}` : ""}</h3>
            <p className="text-sm text-gray-500 mt-1">How {mine === "self" ? "you are" : `${name} is`} growing, seen by the teacher, classmates, {mine === "self" ? "you and your parents" : `${name} and you`}</p>
          </div>
        </div>
        <Select value={String(term)} onValueChange={(v) => setTerm(Number(v))}>
          <SelectTrigger className="h-10 w-32 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
          <SelectContent>{terms.map((t) => <SelectItem key={t} value={String(t)}>Term {t}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse min-w-[600px]">
          <thead>
            <tr className="bg-gray-50/50 border-b border-gray-100">
              <th className="p-3 text-left text-sm font-semibold text-gray-900">Area</th>
              {SOURCES.map((s) => <th key={s} className="p-3 text-left text-sm font-semibold text-gray-900">{SOURCE_NAMES[s]}</th>)}
            </tr>
          </thead>
          <tbody>
            {card.goals.map((g) => (
              <tr key={g} className="border-b border-gray-50">
                <td className="p-3 text-sm font-medium text-gray-900">{GOAL_NAMES[g] || g}</td>
                {SOURCES.map((s) => {
                  const e = card.items.find((x) => x.term === term && x.goal === g && x.source === s);
                  return (
                    <td key={s} className="p-3 align-top">
                      {e ? (
                        <div>
                          <Badge className={`border font-medium ${LEVEL_TONE[e.level]}`}>{LEVEL_NAMES[e.level]}</Badge>
                          {e.note && <p className="text-xs text-gray-500 mt-1">{e.note}</p>}
                        </div>
                      ) : <span className="text-gray-300">-</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="p-6 border-t border-gray-100 bg-gray-50/50 space-y-4">
        <p className="text-sm font-medium text-gray-700">{mine === "self" ? "Your part" : "Your part as a parent"} for Term {term}</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label className="text-sm font-medium text-gray-700">Area</Label>
            <Select value={form.goal} onValueChange={(v) => { const goal = v as HpcGoal; const had = card.items.find((x) => x.term === term && x.goal === goal && x.source === mine); setForm({ goal, level: had?.level || "progressing", note: had?.note || "" }); }}>
              <SelectTrigger className="h-11 border-gray-200 focus:border-primary bg-white"><SelectValue /></SelectTrigger>
              <SelectContent>{card.goals.map((g) => <SelectItem key={g} value={g}>{GOAL_NAMES[g] || g}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label className="text-sm font-medium text-gray-700">Level</Label>
            <Select value={form.level} onValueChange={(v) => setForm({ ...form, level: v as HpcLevel })}>
              <SelectTrigger className="h-11 border-gray-200 focus:border-primary bg-white"><SelectValue /></SelectTrigger>
              <SelectContent>{card.levels.map((l) => <SelectItem key={l} value={l}>{LEVEL_NAMES[l] || l}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-2">
          <Label className="text-sm font-medium text-gray-700">A few words (optional)</Label>
          <Textarea value={form.note} maxLength={500} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder={mine === "self" ? "For example, I read one storybook every week" : "For example, plays cricket every evening"} className="border-gray-200 focus:border-primary bg-white" />
        </div>
        <div className="flex justify-end">
          <Button onClick={save} disabled={busy} className="bg-primary hover:bg-primary/90">{existing ? "Update" : "Save"}</Button>
        </div>
      </div>
    </div>
  );
}
