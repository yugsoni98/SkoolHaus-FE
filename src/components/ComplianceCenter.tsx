/** Compliance: the UDISE+ file, the APAAR checklist and IDs, consents and families' data
 * requests. Same look as the other screens. */
import { useState, useEffect, useCallback } from "react";
import { motion } from "motion/react";
import { ShieldCheck, Download, Upload, FileCheck2, Users, Clock, AlertTriangle, CheckCircle2, FileText, Lock } from "lucide-react";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Card, CardContent } from "./ui/card";
import { Textarea } from "./ui/textarea";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "./ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { toast } from "sonner@2.0.3";
import { activeYear, type Year } from "../lib/api/academic";
import {
  consentOverview, downloadConsents, downloadApaar, importApaar, udiseFile, listDataRequests, makeDataCopy, answerDataRequest,
  uploadConsentProof, recordPaperConsent, consentProofLink, planErasure, approveErasure, listLegalHolds, placeLegalHold, liftLegalHold,
  PURPOSE_NAMES, KIND_NAMES, type ConsentRow, type ConsentProof, type Purpose, type ApaarImport, type DataRequest, type LegalHold,
} from "../lib/api/privacy";
import { listStudents, type StudentRow } from "../lib/api/people";
import { errorMessage } from "../lib/api/client";
import { canDo } from "../lib/api/session";
import { UdiseCard } from "./AttendanceExtras";
import { DataLoader } from "./LoadingScreen";

const apiOrigin = () => (((import.meta as unknown as { env: Record<string, string | undefined> }).env.VITE_API_BASE_URL) || window.location.origin).replace(/\/+$/, "");
const nice = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const TONE = {
  given: "bg-emerald-50 text-emerald-700 border-emerald-200",
  refused: "bg-red-50 text-red-700 border-red-200",
  none: "bg-slate-50 text-slate-600 border-slate-200",
};

export default function ComplianceCenter() {
  const [tab, setTab] = useState("udise");
  const [year, setYear] = useState<Year | null | undefined>(undefined);
  useEffect(() => { activeYear().then(setYear).catch(() => setYear(null)); }, []);
  const canPrivacy = canDo("people.privacy.manage", true);
  const canExport = canDo("people.export", true);

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-4 mb-8">
        <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center shadow-sm"><ShieldCheck className="w-6 h-6 text-white" /></div>
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Compliance</h1>
          <p className="text-gray-600 mt-1">Government files, parents' consent and families' data requests{year ? ` for ${year.name}` : ""}</p>
        </div>
      </motion.div>
      {year === undefined ? <DataLoader /> : !year ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center text-gray-600">Set up the academic year first.</div>
      ) : (
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="mb-6">
            {canExport && <TabsTrigger value="udise">UDISE+</TabsTrigger>}
            {canExport && <TabsTrigger value="apaar">APAAR</TabsTrigger>}
            <TabsTrigger value="consents">Consents</TabsTrigger>
            {canPrivacy && <TabsTrigger value="requests">Data Requests</TabsTrigger>}
          </TabsList>
          {canExport && <TabsContent value="udise">{tab === "udise" && <UdiseTab year={year} />}</TabsContent>}
          {canExport && <TabsContent value="apaar">{tab === "apaar" && <ApaarTab year={year} />}</TabsContent>}
          <TabsContent value="consents">{tab === "consents" && <ConsentsTab year={year} />}</TabsContent>
          {canPrivacy && <TabsContent value="requests">{tab === "requests" && <RequestsTab />}</TabsContent>}
        </Tabs>
      )}
    </div>
  );
}

function UdiseTab({ year }: { year: Year }) {
  const [busy, setBusy] = useState(false);
  const withAadhaar = canDo("people.student.read_identity", true);
  const get = async (aadhaar: boolean) => {
    setBusy(true);
    try {
      const r = await udiseFile(year.id, aadhaar);
      window.open(apiOrigin() + r.url, "_blank");
      toast.success(`${r.rows} students in the file`);
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't make the UDISE+ file"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {canDo("attendance.report.read", true) && <UdiseCard yearId={year.id} />}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 flex flex-col lg:flex-row gap-4 lg:items-center justify-between">
        <div>
          <h3 className="font-semibold text-gray-900">UDISE+ student file</h3>
          <p className="text-sm text-gray-500 mt-1">One row per student in the codes the UDISE+ student form uses, ready to copy in. Fill the days attended first if the form needs them.</p>
        </div>
        <div className="flex gap-2">
          <Button disabled={busy} onClick={() => get(false)} className="flex items-center gap-2 bg-primary hover:bg-primary/90"><Download className="w-4 h-4" />Download</Button>
          {withAadhaar && <Button variant="outline" disabled={busy} onClick={() => get(true)} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary"><Download className="w-4 h-4" />With Full Aadhaar</Button>}
        </div>
      </div>
    </>
  );
}

function ApaarTab({ year }: { year: Year }) {
  const [file, setFile] = useState<File | null>(null);
  const [check, setCheck] = useState<ApaarImport | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (save: boolean) => {
    if (!file) return;
    setBusy(true);
    try {
      const r = await importApaar(file, !save);
      setCheck(r);
      if (r.saved) { toast.success(`APAAR IDs saved for ${r.rows} students`); setFile(null); }
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't read the file"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex items-center gap-3 mb-2"><FileCheck2 className="w-5 h-5 text-primary" /><h3 className="font-semibold text-gray-900">APAAR checklist</h3></div>
        <p className="text-sm text-gray-500">Each student with what creating an APAAR ID on the UDISE+ portal asks for, and what is still missing, such as the name as on Aadhaar or the parent's consent.</p>
        <div className="flex gap-2 mt-4">
          <Button onClick={() => downloadApaar(year.id, "xlsx").catch((e) => toast.error(errorMessage(e)))} className="flex items-center gap-2 bg-primary hover:bg-primary/90"><Download className="w-4 h-4" />Excel</Button>
          <Button variant="outline" onClick={() => downloadApaar(year.id, "csv").catch((e) => toast.error(errorMessage(e)))} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary"><Download className="w-4 h-4" />CSV</Button>
        </div>
      </div>
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex items-center gap-3 mb-2"><Upload className="w-5 h-5 text-primary" /><h3 className="font-semibold text-gray-900">Add APAAR IDs from a file</h3></div>
        <p className="text-sm text-gray-500">An Excel or CSV file with the columns admission_number and apaar_id. Every row is checked first, and nothing is saved unless all of them pass.</p>
        <input type="file" accept=".xlsx,.csv" onChange={(e) => { setFile(e.target.files?.[0] || null); setCheck(null); }} className="mt-4 block w-full text-sm text-gray-600" />
        <div className="flex gap-2 mt-4">
          <Button variant="outline" disabled={!file || busy} onClick={() => run(false)} className="border-gray-200 hover:border-primary hover:text-primary">Check</Button>
          <Button disabled={!file || busy || !check || check.problems.length > 0 || check.saved} onClick={() => run(true)} className="bg-primary hover:bg-primary/90">Save {check && !check.problems.length ? `${check.rows} IDs` : ""}</Button>
        </div>
        {check && check.problems.length > 0 && (
          <div className="mt-4 bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-800">
            <div className="font-medium mb-1">{check.problems.length} row{check.problems.length === 1 ? "" : "s"} need fixing:</div>
            <ul className="list-disc pl-5 space-y-0.5">{check.problems.slice(0, 10).map((p, i) => <li key={i}>Row {p.row}: {p.problem}</li>)}</ul>
          </div>
        )}
      </div>
    </div>
  );
}

function ProofLine({ p }: { p: ConsentProof | null | undefined }) {
  if (!p || p.method !== "paper") return null;
  if (p.proof === "scan" && p.proof_document_id) {
    const id = p.proof_document_id;
    const open = () => consentProofLink(id).then((r) => window.open(apiOrigin() + r.url, "_blank")).catch((e) => toast.error(errorMessage(e)));
    return <button type="button" onClick={open} className="mt-1 flex items-center gap-1 text-xs text-primary hover:underline"><FileText className="w-3 h-3" />Paper, scan</button>;
  }
  if (p.proof === "note") return <div className="mt-1 text-xs text-gray-500 max-w-[10rem] truncate" title={p.paper_kept_at || ""}>Paper, {p.paper_kept_at}</div>;
  return <div className="mt-1 text-xs text-amber-700">Paper, no proof</div>;
}

const EMPTY_PAPER = { purpose: "apaar" as Purpose, given: true, keptAt: "", file: null as File | null };

function ConsentsTab({ year }: { year: Year }) {
  const [data, setData] = useState<{ purposes: Purpose[]; items: ConsentRow[] } | null>(null);
  const [paper, setPaper] = useState<{ row: ConsentRow; purpose: Purpose; given: boolean; keptAt: string; file: File | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const canRecord = canDo("people.guardian.manage", true);
  const load = useCallback(() => { consentOverview(year.id).then(setData).catch((e) => { setData({ purposes: [], items: [] }); toast.error(errorMessage(e, "Failed to load consents")); }); }, [year.id]);
  useEffect(load, [load]);
  const savePaper = async () => {
    if (!paper) return;
    setBusy(true);
    try {
      const doc = paper.file ? await uploadConsentProof(paper.row.student_id, paper.file, paper.file.name) : null;
      await recordPaperConsent(paper.row.student_id, {
        purpose: paper.purpose,
        given: paper.given,
        proof_document_id: doc ? doc.id : null,
        paper_kept_at: paper.keptAt.trim() || null,
      });
      toast.success("Paper form recorded");
      setPaper(null);
      load();
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't record the form"));
    } finally {
      setBusy(false);
    }
  };
  if (!data) return <DataLoader />;
  const count = (p: Purpose, v: boolean | null) => data.items.filter((x) => x.consents[p] === v).length;
  const apaarOk = count("apaar", true);
  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {[
          ["Students", String(data.items.length), Users, "bg-blue-50", "text-blue-600"],
          ["APAAR Consent Given", String(apaarOk), CheckCircle2, "bg-emerald-50", "text-emerald-600"],
          ["APAAR Not Asked", String(count("apaar", null)), Clock, "bg-amber-50", "text-amber-600"],
          ["APAAR Refused", String(count("apaar", false)), AlertTriangle, "bg-red-50", "text-red-600"],
        ].map(([t, v, Icon, bg, fg]) => {
          const I = Icon as typeof Users;
          return (
            <Card key={t as string} className="border-gray-200"><CardContent className="p-6"><div className="flex items-center justify-between"><div><p className="text-sm font-medium text-gray-600">{t as string}</p><p className="text-2xl font-semibold text-gray-900 mt-2">{v as string}</p></div><div className={`w-12 h-12 ${bg} rounded-xl flex items-center justify-center`}><I className={`w-6 h-6 ${fg}`} /></div></div></CardContent></Card>
          );
        })}
      </div>
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
        <div className="p-6 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-semibold text-gray-900">Parents' answers</h3>
            <p className="text-sm text-gray-500 mt-1">The latest answer for each purpose. Parents can give or withdraw consent in the app; the office records paper forms here, with a scan of the form or where it is kept.</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => downloadConsents(year.id, "xlsx").catch((e) => toast.error(errorMessage(e)))} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary"><Download className="w-4 h-4" />Excel</Button>
            <Button variant="outline" size="sm" onClick={() => downloadConsents(year.id, "csv").catch((e) => toast.error(errorMessage(e)))} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary"><Download className="w-4 h-4" />CSV</Button>
          </div>
        </div>
        <Table>
          <TableHeader>
            <TableRow className="border-b border-gray-100 bg-gray-50/50">
              <TableHead className="font-semibold text-gray-900 py-4">Student</TableHead>
              {data.purposes.map((p) => <TableHead key={p} className="font-semibold text-gray-900">{PURPOSE_NAMES[p] || p}</TableHead>)}
              {canRecord && <TableHead />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.items.map((r) => (
              <TableRow key={r.student_id} className="border-b border-gray-50">
                <TableCell className="py-3"><div className="font-medium text-gray-900">{r.name}</div><div className="text-xs font-mono text-gray-500">{r.admission_number}</div></TableCell>
                {data.purposes.map((p) => {
                  const v = r.consents[p];
                  return <TableCell key={p}><Badge className={`border font-medium ${v === true ? TONE.given : v === false ? TONE.refused : TONE.none}`}>{v === true ? "Given" : v === false ? "Refused" : "Not asked"}</Badge><ProofLine p={r.proof?.[p]} /></TableCell>;
                })}
                {canRecord && (
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" onClick={() => setPaper({ row: r, ...EMPTY_PAPER, purpose: data.purposes[0] || "apaar" })} className="border-gray-200 hover:border-primary hover:text-primary">Record Paper Form</Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
            {!data.items.length && <TableRow><TableCell colSpan={data.purposes.length + (canRecord ? 2 : 1)} className="text-center text-gray-500 py-12">No students this year</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>

      <Dialog open={!!paper} onOpenChange={(o) => !o && setPaper(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Record a paper consent form</DialogTitle>
            <DialogDescription>{paper ? `For ${paper.row.name}. Add a scan or photo of the signed form, or say where the paper is kept.` : ""}</DialogDescription>
          </DialogHeader>
          {paper && (
            <div className="space-y-4 mt-2">
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Purpose</Label>
                <Select value={paper.purpose} onValueChange={(v) => setPaper({ ...paper, purpose: v as Purpose })}>
                  <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                  <SelectContent>{data.purposes.map((p) => <SelectItem key={p} value={p}>{PURPOSE_NAMES[p] || p}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="flex gap-2">
                <Button variant={paper.given ? "default" : "outline"} onClick={() => setPaper({ ...paper, given: true })} className={paper.given ? "bg-primary hover:bg-primary/90" : "border-gray-200"}>Given</Button>
                <Button variant={!paper.given ? "default" : "outline"} onClick={() => setPaper({ ...paper, given: false })} className={!paper.given ? "bg-primary hover:bg-primary/90" : "border-gray-200"}>Refused</Button>
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Scan or photo of the form</Label>
                <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" onChange={(e) => setPaper({ ...paper, file: e.target.files?.[0] || null })} className="block w-full text-sm text-gray-600" />
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Or where the paper is kept</Label>
                <Input value={paper.keptAt} maxLength={200} placeholder="Office file C-12, 2026-27" onChange={(e) => setPaper({ ...paper, keptAt: e.target.value })} className="h-11 border-gray-200 focus:border-primary" />
              </div>
              <div className="flex gap-3">
                <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setPaper(null)}>Cancel</Button>
                <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={busy || (!paper.file && paper.keptAt.trim().length < 3)} onClick={savePaper}>Save</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function RequestsTab() {
  const [items, setItems] = useState<DataRequest[] | null>(null);
  const [answer, setAnswer] = useState<{ r: DataRequest; status: "done" | "refused"; text: string } | null>(null);
  const [planFor, setPlanFor] = useState<DataRequest | null>(null);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => { listDataRequests().then(setItems).catch((e) => { setItems([]); toast.error(errorMessage(e, "Failed to load requests")); }); }, []);
  useEffect(load, [load]);

  const makePlan = async (r: DataRequest) => {
    setBusy(true);
    try {
      const fresh = await planErasure(r.id);
      setPlanFor(fresh);
      setReply((t) => t || "Your child's personal data has been deleted. Records the law makes the school keep remain, as listed in the school's retention rules.");
      load();
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't make the plan"));
    } finally {
      setBusy(false);
    }
  };
  const approve = async () => {
    if (!planFor?.plan) return;
    setBusy(true);
    try {
      await approveErasure(planFor.id, planFor.plan.fingerprint, reply.trim());
      toast.success("Erased. The family sees your answer in the app.");
      setPlanFor(null);
      setReply("");
      load();
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't erase"));
    } finally {
      setBusy(false);
    }
  };

  const copy = async (r: DataRequest) => {
    setBusy(true);
    try {
      await makeDataCopy(r.id);
      toast.success("Copy prepared. Mark the request done to send it to the family.");
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const send = async () => {
    if (!answer) return;
    setBusy(true);
    try {
      await answerDataRequest(answer.r.id, answer.status, answer.text.trim());
      toast.success("Answer saved; the family sees it in the app");
      setAnswer(null);
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!items) return <DataLoader />;
  const open = items.filter((r) => r.status === "open");
  return (
    <>
      {open.some((r) => r.overdue) && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6 text-sm text-red-800">{open.filter((r) => r.overdue).length} request{open.filter((r) => r.overdue).length === 1 ? " is" : "s are"} past the due date.</div>
      )}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="p-6 border-b border-gray-100">
          <h3 className="font-semibold text-gray-900">Families' data requests</h3>
          <p className="text-sm text-gray-500 mt-1">Parents and pupils ask from the app. Do corrections on the student's page, then write here what was done. For a deletion, make the plan; a second person approves it and the system erases. Records the school must keep, such as fees, results and transfer certificates, stay.</p>
        </div>
        <Table>
          <TableHeader>
            <TableRow className="border-b border-gray-100 bg-gray-50/50">
              <TableHead className="font-semibold text-gray-900 py-4">Student</TableHead>
              <TableHead className="font-semibold text-gray-900">Asked For</TableHead>
              <TableHead className="font-semibold text-gray-900">Due</TableHead>
              <TableHead className="font-semibold text-gray-900">Status</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((r) => (
              <TableRow key={r.id} className="border-b border-gray-50 align-top">
                <TableCell className="py-4 font-medium text-gray-900">{r.student || "-"}</TableCell>
                <TableCell className="text-sm text-gray-700 max-w-sm">
                  <div>{KIND_NAMES[r.kind]}</div>
                  {r.detail && <div className="text-xs text-gray-500 mt-1">{r.detail}</div>}
                  {r.response && <div className="text-xs text-gray-500 mt-1">Answer: {r.response}</div>}
                </TableCell>
                <TableCell className={r.overdue ? "text-red-600 font-medium" : "text-gray-700"}>{nice(r.due_on)}</TableCell>
                <TableCell><Badge className={`border font-medium ${r.status === "done" ? TONE.given : r.status === "refused" ? TONE.refused : r.overdue ? TONE.refused : "bg-amber-50 text-amber-700 border-amber-200"}`}>{r.status === "open" ? (r.overdue ? "Overdue" : "Open") : r.status === "done" ? "Done" : "Refused"}</Badge></TableCell>
                <TableCell className="text-right">
                  {r.status === "open" && r.kind === "erasure" && (
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => setAnswer({ r, status: "refused", text: "" })} className="border-gray-200 hover:border-primary hover:text-primary">Refuse</Button>
                      <Button size="sm" disabled={busy} onClick={() => (r.plan ? setPlanFor(r) : makePlan(r))} className="bg-primary hover:bg-primary/90">{r.plan ? "View Plan" : "Make Plan"}</Button>
                    </div>
                  )}
                  {r.status === "open" && r.kind !== "erasure" && (
                    <div className="flex justify-end gap-2">
                      {r.kind === "copy" && !r.has_copy && <Button size="sm" variant="outline" disabled={busy} onClick={() => copy(r)} className="border-gray-200 hover:border-primary hover:text-primary">Prepare Copy</Button>}
                      <Button size="sm" disabled={busy || (r.kind === "copy" && !r.has_copy)} onClick={() => setAnswer({ r, status: "done", text: r.kind === "copy" ? "The copy of your child's data is ready to download." : "" })} className="bg-primary hover:bg-primary/90">Answer</Button>
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {!items.length && <TableRow><TableCell colSpan={5} className="text-center text-gray-500 py-12">No requests yet</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>

      <Dialog open={!!answer} onOpenChange={(o) => !o && setAnswer(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Answer the request</DialogTitle>
            <DialogDescription>{answer ? `${KIND_NAMES[answer.r.kind]} for ${answer.r.student || "the student"}. The family sees your answer in the app.` : ""}</DialogDescription>
          </DialogHeader>
          {answer && (
            <div className="space-y-4 mt-2">
              {answer.r.kind !== "erasure" && (
                <div className="flex gap-2">
                  <Button variant={answer.status === "done" ? "default" : "outline"} onClick={() => setAnswer({ ...answer, status: "done" })} className={answer.status === "done" ? "bg-primary hover:bg-primary/90" : "border-gray-200"}>Done</Button>
                  <Button variant={answer.status === "refused" ? "default" : "outline"} onClick={() => setAnswer({ ...answer, status: "refused" })} className={answer.status === "refused" ? "bg-primary hover:bg-primary/90" : "border-gray-200"}>Can't Do It</Button>
                </div>
              )}
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">{answer.status === "done" ? "What was done" : "Why not"}</Label>
                <Textarea value={answer.text} maxLength={1000} onChange={(e) => setAnswer({ ...answer, text: e.target.value })} className="border-gray-200 focus:border-primary" />
              </div>
              <div className="flex gap-3">
                <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setAnswer(null)}>Cancel</Button>
                <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={busy || answer.text.trim().length < 3} onClick={send}>Save Answer</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!planFor} onOpenChange={(o) => !o && setPlanFor(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Deletion plan</DialogTitle>
            <DialogDescription>{planFor?.plan ? `${planFor.plan.student.name} (${planFor.plan.student.admission_number}). Made ${new Date(planFor.plan.made_at).toLocaleString("en-IN")}. A second person approves it; the one who made it can't.` : ""}</DialogDescription>
          </DialogHeader>
          {planFor?.plan && (
            <div className="space-y-5 mt-2">
              {planFor.plan.blockers.length > 0 && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-800">
                  <div className="font-medium mb-1 flex items-center gap-2"><AlertTriangle className="w-4 h-4" />Nothing can be erased yet:</div>
                  <ul className="list-disc pl-5 space-y-0.5">{planFor.plan.blockers.map((b) => <li key={b.code}>{b.message}</li>)}</ul>
                </div>
              )}
              <div>
                <h4 className="font-semibold text-gray-900 mb-2">What goes</h4>
                <div className="space-y-2">
                  {planFor.plan.erase.map((l) => (
                    <div key={l.rule} className="flex items-start justify-between gap-4 border border-gray-100 rounded-lg p-3">
                      <div><div className="text-sm text-gray-900">{l.what}</div><div className="text-xs text-gray-500 mt-0.5">{l.why}</div></div>
                      <Badge className={`border font-medium shrink-0 ${l.count ? TONE.refused : TONE.none}`}>{l.count}</Badge>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h4 className="font-semibold text-gray-900 mb-2">What stays, and why</h4>
                <div className="space-y-2">
                  {planFor.plan.keep.map((l) => (
                    <div key={l.rule} className="flex items-start justify-between gap-4 border border-gray-100 rounded-lg p-3">
                      <div><div className="text-sm text-gray-900">{l.what}{l.minimal ? " (reduced)" : ""}</div><div className="text-xs text-gray-500 mt-0.5">{l.why}</div></div>
                      <Badge className={`border font-medium shrink-0 ${TONE.given}`}>{l.count}</Badge>
                    </div>
                  ))}
                </div>
              </div>
              {planFor.plan.guardians.length > 0 && (
                <div>
                  <h4 className="font-semibold text-gray-900 mb-2">Guardians</h4>
                  <ul className="space-y-1 text-sm">
                    {planFor.plan.guardians.map((g) => <li key={g.id} className="text-gray-700"><span className="font-medium text-gray-900">{g.name}</span> ({g.relation}): {g.why}</li>)}
                  </ul>
                  {planFor.plan.accounts > 0 && <p className="text-xs text-gray-500 mt-2">{planFor.plan.accounts} sign-in account{planFor.plan.accounts === 1 ? "" : "s"} will be closed.</p>}
                </div>
              )}
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">What the family is told</Label>
                <Textarea value={reply} maxLength={1000} onChange={(e) => setReply(e.target.value)} className="border-gray-200 focus:border-primary" />
              </div>
              <div className="flex gap-3">
                <Button variant="outline" className="flex-1 h-11 border-gray-200" disabled={busy} onClick={() => makePlan(planFor)}>Make Plan Again</Button>
                <Button className="flex-1 h-11 bg-red-600 hover:bg-red-700 text-white" disabled={busy || planFor.plan.blockers.length > 0 || reply.trim().length < 3} onClick={approve}>Approve and Erase</Button>
              </div>
              <p className="text-xs text-gray-500">Erasing can't be undone. Each step is in the audit log.</p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <LegalHolds />
    </>
  );
}

function LegalHolds() {
  const [items, setItems] = useState<LegalHold[] | null>(null);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<StudentRow[]>([]);
  const [pick, setPick] = useState<StudentRow | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => { listLegalHolds().then(setItems).catch((e) => { setItems([]); toast.error(errorMessage(e, "Failed to load legal holds")); }); }, []);
  useEffect(load, [load]);
  const search = async () => {
    if (q.trim().length < 2) return;
    try {
      setFound((await listStudents({ q: q.trim() })).slice(0, 8));
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  const place = async () => {
    if (!pick) return;
    setBusy(true);
    try {
      await placeLegalHold(pick.id, reason.trim());
      toast.success(`Legal hold placed on ${pick.name}`);
      setPick(null); setReason(""); setFound([]); setQ("");
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const lift = async (h: LegalHold) => {
    setBusy(true);
    try {
      await liftLegalHold(h.student_id);
      toast.success(`Legal hold lifted for ${h.name}`);
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mt-6">
      <div className="flex items-center gap-3 mb-2"><Lock className="w-5 h-5 text-primary" /><h3 className="font-semibold text-gray-900">Legal holds</h3></div>
      <p className="text-sm text-gray-500">A court case or an inquiry may need a pupil's records kept. While a hold stands, nothing of theirs is erased.</p>
      {items === null ? <DataLoader /> : (
        <div className="mt-4 space-y-2">
          {items.map((h) => (
            <div key={h.student_id} className="flex items-center justify-between gap-4 border border-gray-100 rounded-lg p-3">
              <div><div className="text-sm font-medium text-gray-900">{h.name} <span className="text-xs font-mono text-gray-500">{h.admission_number}</span></div><div className="text-xs text-gray-500 mt-0.5">{h.reason}{h.placed_at ? ` · since ${nice(h.placed_at)}` : ""}</div></div>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => lift(h)} className="border-gray-200 hover:border-primary hover:text-primary">Lift</Button>
            </div>
          ))}
          {!items.length && <div className="text-sm text-gray-500">No holds.</div>}
        </div>
      )}
      <div className="mt-4 grid grid-cols-1 lg:grid-cols-3 gap-3 items-end">
        <div className="space-y-2">
          <Label className="text-sm font-medium text-gray-700">Student</Label>
          <div className="flex gap-2">
            <Input value={pick ? pick.name : q} onChange={(e) => { setPick(null); setQ(e.target.value); }} onKeyDown={(e) => e.key === "Enter" && search()} placeholder="Name or admission number" className="h-11 border-gray-200 focus:border-primary" />
            <Button variant="outline" onClick={search} className="h-11 border-gray-200 hover:border-primary hover:text-primary">Find</Button>
          </div>
          {!pick && found.length > 0 && (
            <div className="border border-gray-100 rounded-lg divide-y divide-gray-50">
              {found.map((st) => <button key={st.id} type="button" onClick={() => { setPick(st); setFound([]); }} className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50">{st.name} <span className="text-xs font-mono text-gray-500">{st.admission_number}</span></button>)}
            </div>
          )}
        </div>
        <div className="space-y-2">
          <Label className="text-sm font-medium text-gray-700">Reason</Label>
          <Input value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder="District court case 45/2026" className="h-11 border-gray-200 focus:border-primary" />
        </div>
        <Button disabled={busy || !pick || reason.trim().length < 5} onClick={place} className="h-11 bg-primary hover:bg-primary/90">Place Hold</Button>
      </div>
    </div>
  );
}
