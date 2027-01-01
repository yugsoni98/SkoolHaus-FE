import { useState } from "react";
import { UserCheck, UserPlus } from "lucide-react";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";
import { MATCH_REASON, type PupilMatch } from "../lib/api/people";

interface ExistingPupilStepProps {
  matches: PupilMatch[];
  saving?: boolean;
  /** Admit this pupil again on their own record. */
  onLink: (match: PupilMatch) => void;
  /** Make a new record anyway; the reason goes in the audit log. */
  onCreateAnyway: (reason: string) => void;
  onBack: () => void;
}

const STATUS: Record<string, string> = {
  enrolled: "Current pupil",
  left: "Left the school",
  passed_out: "Passed out",
};

/** "This looks like an existing pupil": link the admission to them, or create anyway. */
export default function ExistingPupilStep({ matches, saving, onLink, onCreateAnyway, onBack }: ExistingPupilStepProps) {
  const [reason, setReason] = useState("");
  const [creating, setCreating] = useState(false);
  const ready = reason.trim().length >= 10;

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-xl border border-amber-200 bg-amber-50 text-sm text-amber-800">
        This looks like a pupil the school already has. Link the admission to their record so their history stays in one place, or create a new record if this is a different child.
      </div>
      <div className="space-y-3">
        {matches.map((m) => (
          <div key={m.student_id} className="p-4 rounded-xl border border-gray-200 bg-white flex items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="font-medium text-gray-900">{m.name}</p>
              <p className="text-sm text-gray-600">
                Adm. No. <span className="font-mono">{m.admission_number}</span>
                {m.birth_date ? ` · Born ${m.birth_date}` : ""}
                {m.last_class ? ` · ${m.last_class}` : ""}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Badge variant="outline" className={m.status === "enrolled" ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "bg-slate-50 border-slate-200 text-slate-700"}>
                  {STATUS[m.status] || m.status}{m.left_on ? ` on ${m.left_on}` : ""}
                </Badge>
                {m.reasons.map((r) => (
                  <Badge key={r} variant="outline" className="bg-blue-50 border-blue-200 text-blue-700">{MATCH_REASON[r] || r}</Badge>
                ))}
              </div>
            </div>
            <Button size="sm" className="bg-primary hover:bg-primary/90 flex items-center gap-2 shrink-0" disabled={saving} onClick={() => onLink(m)}>
              <UserCheck className="w-4 h-4" />
              Link
            </Button>
          </div>
        ))}
      </div>
      {creating ? (
        <div className="space-y-2">
          <Label className="text-sm font-medium text-gray-700">Why is this a different child? *</Label>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g., Twins with the same name; a different child" className="border-gray-200 focus:border-primary" />
          <p className="text-xs text-gray-500">At least 10 characters. This is kept in the audit log.</p>
        </div>
      ) : null}
      <div className="flex gap-3 pt-2">
        <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={onBack} disabled={saving}>Back</Button>
        <Button
          variant="outline"
          className="flex-1 h-11 border-gray-200 hover:border-primary hover:text-primary flex items-center gap-2"
          disabled={saving || (creating && !ready)}
          onClick={() => (creating ? onCreateAnyway(reason.trim()) : setCreating(true))}
        >
          <UserPlus className="w-4 h-4" />
          {creating ? (saving ? "Saving..." : "Create new record") : "Create anyway"}
        </Button>
      </div>
    </div>
  );
}
