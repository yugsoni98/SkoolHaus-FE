/** A family's consents and data requests for one child, on the portal's overview. */
import { useState, useEffect, useCallback } from "react";
import { ShieldCheck, Download } from "lucide-react";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Textarea } from "./ui/textarea";
import { Label } from "./ui/label";
import { Switch } from "./ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { toast } from "sonner@2.0.3";
import { myPrivacy, giveConsent, askDataRequest, myDataCopy, PURPOSE_NAMES, KIND_NAMES, type MyPrivacyChild, type Purpose, type RequestKind } from "../lib/api/privacy";
import { errorMessage, ApiError } from "../lib/api/client";

const apiOrigin = () => (((import.meta as unknown as { env: Record<string, string | undefined> }).env.VITE_API_BASE_URL) || window.location.origin).replace(/\/+$/, "");
const nice = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const HELP: Record<Purpose, string> = {
  apaar: "The school creates the APAAR ID, the national student ID, with the child's details",
  photo_public: "Photos of the child on the school's website, social media or notice boards",
  third_party_sharing: "Sharing the child's details with partners, such as exam or activity providers",
  marketing: "Messages about offers and events that aren't about the child's schooling",
  whatsapp: "School alerts on WhatsApp",
};

export function FamilyPrivacy({ studentId }: { studentId: string }) {
  const [child, setChild] = useState<MyPrivacyChild | null>(null);
  const [purposes, setPurposes] = useState<Purpose[]>([]);
  const [form, setForm] = useState<{ kind: RequestKind; detail: string }>({ kind: "copy", detail: "" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    myPrivacy().then((r) => { setPurposes(r.purposes); setChild(r.children.find((c) => c.student_id === studentId) || null); }).catch(() => setChild(null));
  }, [studentId]);
  useEffect(load, [load]);
  if (!child) return null;

  const toggle = async (p: Purpose, given: boolean) => {
    setBusy(true);
    try {
      await giveConsent(studentId, p, given);
      toast.success(given ? "Consent given" : "Consent withdrawn");
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const ask = async () => {
    setBusy(true);
    try {
      const r = await askDataRequest(studentId, form.kind, form.detail.trim() || null);
      toast.success(`Request sent. The school answers by ${nice(r.due_on)}.`);
      setForm({ kind: "copy", detail: "" });
      load();
    } catch (e) {
      toast.error(e instanceof ApiError && e.code === "people.data_request_open" ? "You already have a request like this open" : errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const download = async (id: string) => {
    try {
      const r = await myDataCopy(id);
      window.open(apiOrigin() + r.url, "_blank");
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't get the copy"));
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden mt-6">
      <div className="flex items-center gap-4 p-6 border-b border-gray-100">
        <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center"><ShieldCheck className="w-6 h-6 text-blue-600" /></div>
        <div>
          <h3 className="font-semibold text-gray-900">Privacy and Consent</h3>
          <p className="text-sm text-gray-500 mt-1">{child.can_consent ? "What you allow the school to do with your child's details. You can change these at any time." : "What your parents have allowed the school to do."}</p>
        </div>
      </div>
      <div className="divide-y divide-gray-100">
        {purposes.map((p) => {
          const v = child.consents.current[p];
          return (
            <div key={p} className="flex items-center justify-between gap-4 px-6 py-4">
              <div>
                <p className="font-medium text-gray-900">{PURPOSE_NAMES[p] || p}</p>
                <p className="text-sm text-gray-500">{HELP[p]}</p>
              </div>
              {child.can_consent ? (
                <Switch checked={v === true} disabled={busy} onCheckedChange={(on) => toggle(p, on)} />
              ) : (
                <Badge className={`border font-medium ${v === true ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-50 text-slate-600 border-slate-200"}`}>{v === true ? "Allowed" : v === false ? "Not allowed" : "Not asked"}</Badge>
              )}
            </div>
          );
        })}
      </div>
      <div className="p-6 border-t border-gray-100 bg-gray-50/50 space-y-4">
        <p className="text-sm font-medium text-gray-700">Ask the school about the data it holds</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label className="text-sm font-medium text-gray-700">I want</Label>
            <Select value={form.kind} onValueChange={(v) => setForm({ ...form, kind: v as RequestKind })}>
              <SelectTrigger className="h-11 border-gray-200 focus:border-primary bg-white"><SelectValue /></SelectTrigger>
              <SelectContent>{(Object.keys(KIND_NAMES) as RequestKind[]).map((k) => <SelectItem key={k} value={k}>{KIND_NAMES[k]}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label className="text-sm font-medium text-gray-700">{form.kind === "copy" ? "Anything to add (optional)" : form.kind === "correction" ? "What is wrong, and what it should say" : "What should be deleted"}</Label>
            <Textarea value={form.detail} maxLength={1000} onChange={(e) => setForm({ ...form, detail: e.target.value })} className="border-gray-200 focus:border-primary bg-white" />
          </div>
        </div>
        <div className="flex justify-end">
          <Button onClick={ask} disabled={busy || (form.kind !== "copy" && !form.detail.trim())} className="bg-primary hover:bg-primary/90">Send Request</Button>
        </div>
        {child.requests.map((r) => (
          <div key={r.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white border border-gray-100 rounded-xl px-4 py-3">
            <div className="text-sm">
              <span className="font-medium text-gray-900">{KIND_NAMES[r.kind]}</span>
              <span className="text-gray-500"> · asked {r.created_at ? nice(r.created_at) : ""}{r.status === "open" ? ` · answer due by ${nice(r.due_on)}` : ""}</span>
              {r.response && <div className="text-gray-600 mt-1">{r.response}</div>}
            </div>
            <div className="flex items-center gap-2">
              <Badge className={`border font-medium ${r.status === "done" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : r.status === "refused" ? "bg-red-50 text-red-700 border-red-200" : "bg-amber-50 text-amber-700 border-amber-200"}`}>{r.status === "open" ? "Waiting" : r.status === "done" ? "Done" : "Not possible"}</Badge>
              {r.kind === "copy" && r.status === "done" && r.has_copy && <Button size="sm" variant="ghost" onClick={() => download(r.id)} className="text-primary"><Download className="w-4 h-4 mr-1" />Download</Button>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
