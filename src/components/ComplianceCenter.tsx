/** Compliance: the UDISE+ file, the APAAR checklist and IDs, consents and families' data
 * requests. Same look as the other screens. */
import { useState, useEffect, useCallback } from "react";
import { motion } from "motion/react";
import { ShieldCheck, Download, Upload, FileCheck2, Users, Clock, AlertTriangle, CheckCircle2 } from "lucide-react";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Card, CardContent } from "./ui/card";
import { Textarea } from "./ui/textarea";
import { Label } from "./ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "./ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { toast } from "sonner@2.0.3";
import { activeYear, type Year } from "../lib/api/academic";
import {
  consentOverview, downloadConsents, downloadApaar, importApaar, udiseFile, listDataRequests, makeDataCopy, answerDataRequest,
  PURPOSE_NAMES, KIND_NAMES, type ConsentRow, type Purpose, type ApaarImport, type DataRequest,
} from "../lib/api/privacy";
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

function ConsentsTab({ year }: { year: Year }) {
  const [data, setData] = useState<{ purposes: Purpose[]; items: ConsentRow[] } | null>(null);
  useEffect(() => { consentOverview(year.id).then(setData).catch((e) => { setData({ purposes: [], items: [] }); toast.error(errorMessage(e, "Failed to load consents")); }); }, [year.id]);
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
            <p className="text-sm text-gray-500 mt-1">The latest answer for each purpose. Parents can give or withdraw consent in the app; the office records paper forms on the student's page.</p>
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
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.items.map((r) => (
              <TableRow key={r.student_id} className="border-b border-gray-50">
                <TableCell className="py-3"><div className="font-medium text-gray-900">{r.name}</div><div className="text-xs font-mono text-gray-500">{r.admission_number}</div></TableCell>
                {data.purposes.map((p) => {
                  const v = r.consents[p];
                  return <TableCell key={p}><Badge className={`border font-medium ${v === true ? TONE.given : v === false ? TONE.refused : TONE.none}`}>{v === true ? "Given" : v === false ? "Refused" : "Not asked"}</Badge></TableCell>;
                })}
              </TableRow>
            ))}
            {!data.items.length && <TableRow><TableCell colSpan={data.purposes.length + 1} className="text-center text-gray-500 py-12">No students this year</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
    </>
  );
}

function RequestsTab() {
  const [items, setItems] = useState<DataRequest[] | null>(null);
  const [answer, setAnswer] = useState<{ r: DataRequest; status: "done" | "refused"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => { listDataRequests().then(setItems).catch((e) => { setItems([]); toast.error(errorMessage(e, "Failed to load requests")); }); }, []);
  useEffect(load, [load]);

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
          <p className="text-sm text-gray-500 mt-1">Parents and pupils ask from the app. Do corrections and deletions on the student's page, then write here what was done. Records the school must keep, such as fees, results and transfer certificates, stay.</p>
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
                  {r.status === "open" && (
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
              <div className="flex gap-2">
                <Button variant={answer.status === "done" ? "default" : "outline"} onClick={() => setAnswer({ ...answer, status: "done" })} className={answer.status === "done" ? "bg-primary hover:bg-primary/90" : "border-gray-200"}>Done</Button>
                <Button variant={answer.status === "refused" ? "default" : "outline"} onClick={() => setAnswer({ ...answer, status: "refused" })} className={answer.status === "refused" ? "bg-primary hover:bg-primary/90" : "border-gray-200"}>Can't Do It</Button>
              </div>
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
    </>
  );
}
