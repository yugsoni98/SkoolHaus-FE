/** A student leaving the school, and their transfer certificate, in the Students look. */
import { useState, useEffect, useCallback } from "react";
import { LogOut, FileText, Printer, Copy, RotateCcw } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Badge } from "./ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";
import { toast } from "sonner@2.0.3";
import {
  getStudent, leaveSchool, listTcs, issueTc, duplicateTc, cancelTc, printTc,
  type Student, type TransferCertificate, type LeaveKind,
} from "../lib/api/people";
import { errorMessage, ApiError } from "../lib/api/client";
import { canDo } from "../lib/api/session";
import { DataLoader } from "./LoadingScreen";

const isoToday = () => new Date().toISOString().slice(0, 10);
const shortDate = (s: string) => new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const rupees = (p: number) => "₹" + (p / 100).toLocaleString("en-IN");

const KINDS: { value: LeaveKind; label: string }[] = [
  { value: "transfer", label: "Moving to another school" },
  { value: "relocation", label: "Family is moving away" },
  { value: "dropout", label: "Stopped studying" },
  { value: "other", label: "Other" },
];

export default function StudentLeaving({ studentId, name, onClose, onChanged }: {
  studentId: string | null; name: string; onClose: () => void; onChanged: () => void;
}) {
  const [student, setStudent] = useState<Student | null>(null);
  const [tcs, setTcs] = useState<TransferCertificate[]>([]);
  const [leave, setLeave] = useState({ on: isoToday(), kind: "transfer" as LeaveKind, reason: "" });
  const [tc, setTc] = useState({ conduct: "Good", qualified: "not_applicable" as "yes" | "no" | "not_applicable", games: "", remarks: "", override: "" });
  const [dues, setDues] = useState<number | null>(null);
  const [cancelling, setCancelling] = useState<TransferCertificate | null>(null);
  const [why, setWhy] = useState("");
  const [busy, setBusy] = useState(false);
  const canLeave = canDo("people.student.manage");
  const canTc = canDo("people.tc.issue");

  const load = useCallback(async () => {
    if (!studentId) return;
    try {
      const [s, t] = await Promise.all([getStudent(studentId), listTcs(studentId)]);
      setStudent(s);
      setTcs(t);
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't load the student"));
    }
  }, [studentId]);

  useEffect(() => {
    setStudent(null); setTcs([]); setDues(null);
    setLeave({ on: isoToday(), kind: "transfer", reason: "" });
    setTc({ conduct: "Good", qualified: "not_applicable", games: "", remarks: "", override: "" });
    void load();
  }, [load]);

  const run = async (f: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await f();
      toast.success(ok);
      await load();
      onChanged();
    } catch (e) {
      if (e instanceof ApiError && e.code === "people.tc_dues_open") {
        setDues(Number((e.details as { open_dues?: number } | undefined)?.open_dues) || 0);
      } else toast.error(errorMessage(e, "That didn't work"));
    } finally {
      setBusy(false);
    }
  };

  const recordLeaving = () => run(() => leaveSchool(studentId!, { on: leave.on, kind: leave.kind, reason: leave.reason.trim() }), `${name}'s leaving is recorded`);
  const issue = () => run(() => issueTc(studentId!, {
    dues_cleared: true,
    dues_override_reason: dues !== null && tc.override.trim() ? tc.override.trim() : null,
    conduct: tc.conduct.trim() || "Good",
    qualified_for_promotion: tc.qualified,
    games_and_activities: tc.games.trim() || null,
    remarks: tc.remarks.trim() || null,
  }), "Transfer certificate issued");

  const live = tcs.filter((t) => t.status === "issued");
  const left = student && student.status !== "enrolled";

  return (
    <Dialog open={!!studentId} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold text-gray-900">{left ? `Transfer certificate for ${name}` : `${name} leaving the school`}</DialogTitle>
          <DialogDescription>
            {left
              ? `Left on ${student?.left_on ? shortDate(String(student.left_on)) : "-"}. The record stays; the TC is numbered and printed from here.`
              : "Record the day they leave. Their record is kept, and a transfer certificate can be issued after."}
          </DialogDescription>
        </DialogHeader>

        {!student && <DataLoader />}

        {student && !left && (canLeave ? (
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Last day</Label>
                <Input type="date" value={leave.on} onChange={(e) => setLeave({ ...leave, on: e.target.value })} className="h-11 border-gray-200" />
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Why</Label>
                <Select value={leave.kind} onValueChange={(v) => setLeave({ ...leave, kind: v as LeaveKind })}>
                  <SelectTrigger className="h-11 border-gray-200"><SelectValue /></SelectTrigger>
                  <SelectContent>{KINDS.map((k) => <SelectItem key={k.value} value={k.value}>{k.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Reason, as it goes on the TC</Label>
              <Input value={leave.reason} onChange={(e) => setLeave({ ...leave, reason: e.target.value })} placeholder="For example, family moved to Pune" className="h-11 border-gray-200" />
            </div>
            <div className="flex gap-3 pt-2">
              <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={onClose}>Cancel</Button>
              <Button className="flex-1 h-11 bg-red-600 hover:bg-red-700 text-white flex items-center justify-center gap-2" disabled={busy || leave.reason.trim().length < 3} onClick={recordLeaving}>
                <LogOut className="w-4 h-4" />Record Leaving
              </Button>
            </div>
          </div>
        ) : <p className="text-sm text-gray-600 py-4">Ask the office to record this student's leaving.</p>)}

        {student && left && (
          <div className="space-y-4 py-2">
            {tcs.map((t) => (
              <div key={t.id} className="flex items-center justify-between p-3 rounded-xl bg-gray-50">
                <div className="flex items-center gap-3">
                  <FileText className="w-4 h-4 text-gray-500" />
                  <div>
                    <div className="font-mono text-sm">{t.serial_number}{t.copy ? ` (copy ${t.copy})` : ""}</div>
                    <div className="text-xs text-gray-500">{shortDate(t.issued_on)}{t.cancel_reason ? ` · ${t.cancel_reason}` : ""}</div>
                  </div>
                  <Badge className={`border font-medium ${t.status === "issued" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-50 text-slate-700 border-slate-200"}`}>{t.status === "issued" ? "Issued" : "Cancelled"}</Badge>
                </div>
                <div className="flex gap-1">
                  <Button size="sm" variant="ghost" className="h-8 px-2" onClick={() => printTc(t).catch((e) => toast.error(errorMessage(e)))}><Printer className="w-4 h-4" /></Button>
                  {canTc && t.status === "issued" && t.copy === 0 && (
                    <>
                      <Button size="sm" variant="ghost" className="h-8 px-2" title="Duplicate copy" onClick={() => run(() => duplicateTc(t.id), "Duplicate copy made")}><Copy className="w-4 h-4" /></Button>
                      <Button size="sm" variant="ghost" className="h-8 px-2 hover:text-red-600" title="Cancel and reissue" onClick={() => { setCancelling(t); setWhy(""); }}><RotateCcw className="w-4 h-4" /></Button>
                    </>
                  )}
                </div>
              </div>
            ))}

            {canTc && !live.some((t) => t.copy === 0) && (
              <div className="space-y-4 pt-2">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-gray-700">Conduct</Label>
                    <Input value={tc.conduct} onChange={(e) => setTc({ ...tc, conduct: e.target.value })} className="h-11 border-gray-200" />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-gray-700">Qualified for promotion</Label>
                    <Select value={tc.qualified} onValueChange={(v) => setTc({ ...tc, qualified: v as typeof tc.qualified })}>
                      <SelectTrigger className="h-11 border-gray-200"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="yes">Yes</SelectItem>
                        <SelectItem value="no">No</SelectItem>
                        <SelectItem value="not_applicable">Not applicable</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-gray-700">Games and activities</Label>
                  <Input value={tc.games} onChange={(e) => setTc({ ...tc, games: e.target.value })} className="h-11 border-gray-200" />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-gray-700">Remarks</Label>
                  <Input value={tc.remarks} onChange={(e) => setTc({ ...tc, remarks: e.target.value })} className="h-11 border-gray-200" />
                </div>
                {dues !== null && (
                  <div className="space-y-2 p-4 rounded-xl bg-amber-50">
                    <p className="text-sm text-amber-800">{rupees(dues)} in fees is still due. Collect it first, or write why the TC goes out anyway.</p>
                    <Textarea value={tc.override} onChange={(e) => setTc({ ...tc, override: e.target.value })} placeholder="At least 10 characters, kept in the record" className="border-amber-200 bg-white" />
                  </div>
                )}
                <Button className="w-full h-11 bg-primary hover:bg-primary/90 flex items-center justify-center gap-2" disabled={busy || (dues !== null && tc.override.trim().length < 10)} onClick={issue}>
                  <FileText className="w-4 h-4" />Issue Transfer Certificate
                </Button>
              </div>
            )}
            {!canTc && !tcs.length && <p className="text-sm text-gray-600">No TC issued yet. The office issues it.</p>}
          </div>
        )}

        <Dialog open={!!cancelling} onOpenChange={(o) => !o && setCancelling(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="text-xl font-semibold text-gray-900">Cancel {cancelling?.serial_number} and issue a new one?</DialogTitle>
              <DialogDescription>The old number is kept as cancelled. Write what was wrong.</DialogDescription>
            </DialogHeader>
            <Textarea value={why} onChange={(e) => setWhy(e.target.value)} placeholder="For example, the mother's name was spelt wrong" className="border-gray-200" />
            <div className="flex gap-3 pt-2">
              <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setCancelling(null)}>Keep</Button>
              <Button className="flex-1 h-11 bg-red-600 hover:bg-red-700 text-white" disabled={busy || why.trim().length < 10}
                onClick={() => { const t = cancelling!; setCancelling(null); void run(() => cancelTc(t.id, why.trim(), true), "Cancelled, and a new TC issued"); }}>
                Cancel and Reissue
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  );
}
