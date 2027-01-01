import { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import { Activity, AlertTriangle, Building2, History, Lock, LogOut, Mail, Plus, RefreshCw, RotateCcw, Search, ShieldCheck, Trash2, User, XCircle } from "lucide-react";
import { Toaster, toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Badge } from "./ui/badge";
import { Switch } from "./ui/switch";
import { Checkbox } from "./ui/checkbox";
import { Textarea } from "./ui/textarea";
import { Alert, AlertDescription } from "./ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import AnimatedBackground from "./AnimatedBackground";
import { errorMessage } from "../lib/api/client";
import {
  addSchool,
  changeStatus,
  dismissFailedJob,
  failedJobs,
  listTenants,
  onOpsSignedOut,
  onboard,
  opsEvents,
  opsMe,
  opsSignIn,
  opsSignOut,
  opsSignedIn,
  resendOwnerInvite,
  securityLog,
  retryFailedJob,
  setSchoolModule,
  switchableModules,
  tenantDetail,
  type FailedJob,
  type FailedJobState,
  type Operator,
  type OpsEvent,
  type SecurityEvent,
  type Tenant,
  type TenantDetail,
  type TenantStatus,
} from "../lib/api/ops";

const field = "h-11 rounded-xl border-2 border-gray-200 focus:border-skoolhaus-blue focus:ring-skoolhaus-blue/20 bg-white/80";
const primary = "rounded-xl bg-gradient-to-r from-skoolhaus-blue to-skoolhaus-green text-white font-medium";
const card = "border-0 shadow-sm bg-white/80 backdrop-blur-sm rounded-3xl";

const STATUS: Record<TenantStatus, { label: string; tone: string }> = {
  active: { label: "Active", tone: "bg-green-100 text-green-800" },
  suspended: { label: "Paused", tone: "bg-orange-100 text-orange-800" },
  offboarded: { label: "Offboarded", tone: "bg-gray-200 text-gray-700" },
};

const en = (t: Record<string, string> | null | undefined) => (t ? t.en || Object.values(t)[0] || "" : "");
const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
const ACTION: Record<string, string> = {
  "platform.organisation.onboarded": "Onboarded",
  "platform.organisation.viewed": "Viewed",
  "platform.organisation.suspended": "Paused",
  "platform.organisation.reactivated": "Reopened",
  "platform.organisation.offboarded": "Offboarded",
  "platform.school.created": "Added a school",
  "platform.module.enabled": "Switched a module on",
  "platform.module.disabled": "Switched a module off",
  "identity.owner.invite_resent": "Sent the owner's invite again",
  "platform.security_log.viewed": "Read the sign-in activity",
  "platform.failed_job.retried": "Ran a failed job again",
  "platform.failed_job.dismissed": "Dismissed a failed job",
  "platform.failed_jobs.viewed": "Looked at failed jobs",
};

const JOB_STATE: Record<FailedJob["state"], { label: string; tone: string }> = {
  open: { label: "Open", tone: "bg-red-100 text-red-800" },
  retried: { label: "Run again", tone: "bg-blue-100 text-blue-800" },
  dismissed: { label: "Dismissed", tone: "bg-gray-200 text-gray-700" },
};

/** Background jobs that failed every retry: see why, run one again, or dismiss it with a note. */
function FailedJobs() {
  const [state, setState] = useState<FailedJobState>("open");
  const [data, setData] = useState<{ items: FailedJob[]; open: number } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [dismissing, setDismissing] = useState<FailedJob | null>(null);
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      setData(await failedJobs(state));
    } catch (err) {
      setError(errorMessage(err, "Couldn't load failed jobs."));
    }
  }, [state]);
  useEffect(() => {
    void load();
  }, [load]);

  const retry = async (j: FailedJob) => {
    setBusy(j.id);
    try {
      await retryFailedJob(j.id);
      toast.success("Queued to run again.");
      await load();
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't run it again."));
    } finally {
      setBusy(null);
    }
  };
  const dismiss = async () => {
    if (!dismissing) return;
    setBusy(dismissing.id);
    try {
      await dismissFailedJob(dismissing.id, note.trim());
      toast.success("Dismissed.");
      setDismissing(null);
      setNote("");
      await load();
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't dismiss it."));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card className={card}>
      <CardHeader className="space-y-3">
        <div className="flex items-center justify-between">
          <CardTitle>Jobs that failed every retry</CardTitle>
          <div className="flex items-center gap-2">
            {data && data.open > 0 && <Badge className="text-xs bg-red-100 text-red-800">{data.open} open</Badge>}
            <select
              aria-label="Show"
              className="h-11 rounded-xl border-2 border-gray-200 bg-white/80 px-3 text-sm"
              value={state}
              onChange={(e) => setState(e.target.value as FailedJobState)}
            >
              <option value="open">Open</option>
              <option value="retried">Run again</option>
              <option value="dismissed">Dismissed</option>
              <option value="all">All</option>
            </select>
            <Button variant="outline" size="sm" onClick={() => void load()} aria-label="Refresh">
              <RefreshCw className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {error && (
          <div className="text-center py-6 space-y-2">
            <p className="text-sm text-red-600">{error}</p>
            <Button variant="outline" size="sm" onClick={() => void load()}>
              <RefreshCw className="w-4 h-4 mr-2" />
              Try again
            </Button>
          </div>
        )}
        {!error && data === null && <div className="h-40 rounded-2xl bg-gray-100/70 animate-pulse" />}
        {data?.items.length === 0 && <p className="text-sm text-gray-500 text-center py-10">Nothing here. Every job ran.</p>}
        {data?.items.map((j) => (
          <div key={j.id} className="p-3 rounded-xl border border-gray-100 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-medium text-gray-900 text-sm truncate">{j.event || j.task}</p>
                <p className="text-xs text-gray-500">
                  {en(j.org_name) || "No organisation"} · failed {when(j.failed_at)}
                </p>
              </div>
              <Badge className={`text-xs ${JOB_STATE[j.state].tone}`}>{JOB_STATE[j.state].label}</Badge>
            </div>
            <p className="text-xs font-mono text-gray-700 bg-gray-50 rounded-lg p-2 break-all">{j.error}</p>
            {j.state !== "open" && (
              <p className="text-xs text-gray-500">
                {j.handled_by || "Someone"} · {when(j.retried_at || j.dismissed_at)}
                {j.note ? `: ${j.note}` : ""}
              </p>
            )}
            {j.state === "open" && (
              <div className="flex gap-2">
                <Button size="sm" className={primary} disabled={!j.can_retry || busy === j.id} onClick={() => void retry(j)}>
                  <RotateCcw className="w-4 h-4 mr-1" />
                  Run again
                </Button>
                <Button size="sm" variant="outline" disabled={busy === j.id} onClick={() => setDismissing(j)}>
                  <XCircle className="w-4 h-4 mr-1" />
                  Dismiss
                </Button>
              </div>
            )}
          </div>
        ))}
      </CardContent>
      <Dialog open={!!dismissing} onOpenChange={(o) => !o && setDismissing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Dismiss this failed job?</DialogTitle>
            <DialogDescription>It won't run again. Say why, for the team's activity log and the school's own audit log.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="dismiss-note">Why</Label>
            <Textarea id="dismiss-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example: the school sent this notice again by hand" />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDismissing(null)}>
              Cancel
            </Button>
            <Button className={primary} disabled={note.trim().length < 5 || busy === dismissing?.id} onClick={() => void dismiss()}>
              Dismiss
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

const KIND: Record<string, string> = {
  sign_in_failed: "Failed sign-in, unknown person",
  operator_signed_in: "Team member signed in",
  operator_sign_in_failed: "Team sign-in failed",
  operator_sign_in_refused_ip: "Team sign-in from outside the support network",
};

/** Sign-in activity that belongs to no school, newest first, a page at a time. */
function SecurityActivity() {
  const [kind, setKind] = useState("");
  const [rows, setRows] = useState<SecurityEvent[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [trail, setTrail] = useState<(string | null)[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    setRows(null);
    setError("");
    securityLog(kind, cursor)
      .then((r) => {
        setRows(r.items);
        setNext(r.next_cursor);
      })
      .catch((err) => {
        setRows([]);
        setError(errorMessage(err, "Couldn't load sign-in activity."));
      });
  }, [kind, cursor]);
  return (
    <Card className={card}>
      <CardHeader className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <CardTitle>Sign-in activity outside the schools</CardTitle>
          <select
            aria-label="Kind"
            className="h-11 rounded-xl border-2 border-gray-200 bg-white/80 px-3 text-sm"
            value={kind}
            onChange={(e) => {
              setTrail([]);
              setCursor(null);
              setKind(e.target.value);
            }}
          >
            <option value="">Everything</option>
            <option value="sign_in_failed">Failed sign-ins, unknown people</option>
            <option value="operator_">The team's sign-ins</option>
          </select>
        </div>
        <p className="text-xs text-gray-500">People show as a fingerprint of the phone or email they typed, never the value. Reading this is recorded in the activity log.</p>
      </CardHeader>
      <CardContent className="space-y-2">
        {error && <p className="text-sm text-red-600 text-center py-6">{error}</p>}
        {rows === null && <div className="h-40 rounded-2xl bg-gray-100/70 animate-pulse" />}
        {rows?.length === 0 && !error && <p className="text-sm text-gray-500 text-center py-10">Nothing yet.</p>}
        {rows?.map((e) => (
          <div key={e.id} className="text-sm grid grid-cols-12 gap-2 border-b border-gray-100 pb-2">
            <span className="col-span-3 text-gray-500 text-xs">{when(e.at)}</span>
            <span className="col-span-4 text-gray-900">{KIND[e.kind] || e.kind}{e.detail?.locked === true ? " (locked)" : ""}</span>
            <span className="col-span-2 text-gray-700 text-xs">{e.ip || "—"}</span>
            <span className="col-span-3 text-gray-400 text-xs font-mono truncate" title={e.subject_hash || ""}>{e.subject_hash ? e.subject_hash.slice(0, 12) : "—"}</span>
          </div>
        ))}
        <div className="flex justify-end gap-2 pt-2">
          <Button
            variant="outline"
            size="sm"
            disabled={!trail.length}
            onClick={() => {
              setCursor(trail[trail.length - 1] ?? null);
              setTrail(trail.slice(0, -1));
            }}
          >
            Newer
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!next}
            onClick={() => {
              setTrail([...trail, cursor]);
              setCursor(next);
            }}
          >
            Older
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

/** The SkoolHaus team's own sign-in. School accounts can't sign in here. */
function OpsSignIn({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await opsSignIn(email, password, code);
      onDone();
    } catch (err) {
      setError(errorMessage(err, "Couldn't sign in."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="relative min-h-screen overflow-hidden">
      <AnimatedBackground />
      <div className="min-h-screen flex items-center justify-center p-4">
        <motion.div initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="w-full max-w-md">
          <Card className="border-0 shadow-2xl backdrop-blur-md bg-white/95 rounded-3xl overflow-hidden">
            <CardHeader className="text-center pb-4 pt-8">
              <div className="flex justify-center mb-4">
                <img src="/brand/skoolhaus-icon.svg" alt="SkoolHaus" className="h-20 w-20" style={{ imageRendering: "pixelated" }} />
              </div>
              <h1 className="text-2xl font-semibold text-gray-900 mb-2">SkoolHaus team sign-in</h1>
              <p className="text-gray-600 text-sm">For SkoolHaus staff who set up and look after schools. School accounts sign in on the main page.</p>
            </CardHeader>
            <CardContent className="px-8 pb-8">
              {error && (
                <Alert variant="destructive" className="mb-4">
                  <AlertDescription className="text-sm">{error}</AlertDescription>
                </Alert>
              )}
              <form onSubmit={submit} className="space-y-5">
                {[
                  { id: "ops-email", label: "Work email", icon: Mail, type: "email", value: email, set: setEmail, auto: "username" },
                  { id: "ops-password", label: "Password", icon: Lock, type: "password", value: password, set: setPassword, auto: "current-password" },
                  { id: "ops-code", label: "Code from your authenticator app", icon: ShieldCheck, type: "text", value: code, set: setCode, auto: "one-time-code" },
                ].map((f) => (
                  <div key={f.id} className="space-y-2">
                    <Label htmlFor={f.id} className="text-gray-700 font-medium">
                      {f.label}
                    </Label>
                    <div className="relative">
                      <f.icon className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                      <Input id={f.id} type={f.type} autoComplete={f.auto} value={f.value} onChange={(e) => f.set(e.target.value)} className={`pl-10 ${field}`} required />
                    </div>
                  </div>
                ))}
                <Button type="submit" disabled={busy} className={`w-full h-12 ${primary}`}>
                  {busy ? "Signing in..." : "Sign in"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}

function OnboardDialog({ open, onOpenChange, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; onDone: (orgId: string) => void }) {
  const [name, setName] = useState("");
  const [schools, setSchools] = useState([{ name: "", code: "", udise_code: "" }]);
  const [owner, setOwner] = useState({ first_name: "", last_name: "", email: "", phone: "" });
  const [mods, setMods] = useState<{ key: string; name: Record<string, string> }[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!open) return;
    switchableModules()
      .then((m) => {
        setMods(m);
        setPicked(m.map((x) => x.key));
      })
      .catch(() => setMods([]));
  }, [open]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await onboard({
        name: name.trim(),
        kind: schools.length > 1 ? "trust" : "single_school",
        schools: schools.map((s) => ({ name: s.name.trim(), code: s.code.trim(), udise_code: s.udise_code.trim() || null })),
        owner: {
          first_name: owner.first_name.trim(),
          last_name: owner.last_name.trim() || null,
          email: owner.email.trim() || null,
          phone: owner.phone.trim() || null,
        },
        modules: picked,
      });
      toast.success(`${name.trim()} is set up. The owner's invite code has been sent.`);
      setName("");
      setSchools([{ name: "", code: "", udise_code: "" }]);
      setOwner({ first_name: "", last_name: "", email: "", phone: "" });
      onDone(r.org_id);
    } catch (err) {
      setError(errorMessage(err, "Couldn't onboard this school."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl">
        <DialogHeader>
          <DialogTitle>Onboard a school or trust</DialogTitle>
          <DialogDescription>Creates the organisation, its schools and modules, and invites its owner.</DialogDescription>
        </DialogHeader>
        {error && (
          <Alert variant="destructive">
            <AlertDescription className="text-sm">{error}</AlertDescription>
          </Alert>
        )}
        <form onSubmit={submit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="ob-name">Organisation name</Label>
            <Input id="ob-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Saraswati Vidya Trust" className={field} required />
          </div>
          <div className="space-y-3">
            <Label>Schools</Label>
            {schools.map((s, i) => (
              <div key={i} className="grid grid-cols-12 gap-2">
                <Input
                  aria-label={`School ${i + 1} name`}
                  className={`col-span-6 ${field}`}
                  placeholder="School name"
                  value={s.name}
                  onChange={(e) => setSchools(schools.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                  required
                />
                <Input
                  aria-label={`School ${i + 1} code`}
                  className={`col-span-2 ${field}`}
                  placeholder="Code"
                  value={s.code}
                  onChange={(e) => setSchools(schools.map((x, j) => (j === i ? { ...x, code: e.target.value } : x)))}
                  required
                />
                <Input
                  aria-label={`School ${i + 1} UDISE code`}
                  className={`col-span-3 ${field}`}
                  placeholder="UDISE+ (optional)"
                  value={s.udise_code}
                  onChange={(e) => setSchools(schools.map((x, j) => (j === i ? { ...x, udise_code: e.target.value } : x)))}
                />
                <Button
                  type="button"
                  variant="ghost"
                  className="col-span-1 h-11"
                  disabled={schools.length === 1}
                  onClick={() => setSchools(schools.filter((_, j) => j !== i))}
                  aria-label="Remove this school"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            ))}
            <Button type="button" variant="outline" className="rounded-xl" onClick={() => setSchools([...schools, { name: "", code: "", udise_code: "" }])}>
              <Plus className="w-4 h-4 mr-2" />
              Another school
            </Button>
          </div>
          <div className="space-y-3">
            <Label>Owner</Label>
            <div className="grid grid-cols-2 gap-2">
              <Input aria-label="Owner first name" className={field} placeholder="First name" value={owner.first_name} onChange={(e) => setOwner({ ...owner, first_name: e.target.value })} required />
              <Input aria-label="Owner last name" className={field} placeholder="Last name" value={owner.last_name} onChange={(e) => setOwner({ ...owner, last_name: e.target.value })} />
              <Input aria-label="Owner email" className={field} type="email" placeholder="Email" value={owner.email} onChange={(e) => setOwner({ ...owner, email: e.target.value })} />
              <Input aria-label="Owner phone" className={field} placeholder="Phone" value={owner.phone} onChange={(e) => setOwner({ ...owner, phone: e.target.value })} />
            </div>
            <p className="text-xs text-gray-500">The invite code goes to the email or phone. The owner sets a password and an authenticator app when they first sign in.</p>
          </div>
          {mods.length > 0 && (
            <div className="space-y-2">
              <Label>Modules to switch on</Label>
              <div className="grid grid-cols-2 gap-2">
                {mods.map((m) => (
                  <label key={m.key} className="flex items-center gap-2 text-sm text-gray-700">
                    <Checkbox
                      checked={picked.includes(m.key)}
                      onCheckedChange={(v) => setPicked(v === true ? [...picked, m.key] : picked.filter((k) => k !== m.key))}
                    />
                    {en(m.name)}
                  </label>
                ))}
              </div>
            </div>
          )}
          <Button type="submit" disabled={busy} className={`w-full h-12 ${primary}`}>
            {busy ? "Setting up..." : "Onboard and send the owner's invite"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

type Move = "suspend" | "reactivate" | "offboard";
const MOVE_TEXT: Record<Move, { title: string; body: string; button: string }> = {
  suspend: {
    title: "Pause this organisation",
    body: "Everyone in it is signed out at once and can't sign in until you reopen it. Their records stay as they are.",
    button: "Pause and sign everyone out",
  },
  reactivate: { title: "Reopen this organisation", body: "People can sign in again.", button: "Reopen" },
  offboard: {
    title: "Offboard this organisation",
    body: "This can't be undone here. Nobody can sign in again, and nothing can be changed. Records are kept, not deleted.",
    button: "Offboard for good",
  },
};

function TenantPanel({ orgId, onChanged }: { orgId: string; onChanged: () => void }) {
  const [d, setD] = useState<TenantDetail | null>(null);
  const [log, setLog] = useState<OpsEvent[]>([]);
  const [error, setError] = useState("");
  const [move, setMove] = useState<Move | null>(null);
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [newSchool, setNewSchool] = useState({ name: "", code: "", udise_code: "" });

  const load = useCallback(async () => {
    setError("");
    try {
      const [detail, events] = await Promise.all([tenantDetail(orgId), opsEvents(orgId)]);
      setD(detail);
      setLog(events);
    } catch (err) {
      setError(errorMessage(err, "Couldn't load this organisation."));
    }
  }, [orgId]);
  useEffect(() => {
    void load();
  }, [load]);

  const run = async (what: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await what();
      toast.success(done);
      await load();
      onChanged();
    } catch (err) {
      toast.error(errorMessage(err, "That didn't work."));
    } finally {
      setBusy(false);
    }
  };

  if (error) return <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>;
  if (!d) return <div className="h-60 rounded-2xl bg-gray-100/70 animate-pulse" />;
  const open = d.status !== "offboarded";
  const nameNow = en(d.name);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">{nameNow}</h2>
          <p className="text-sm text-gray-600">
            {d.kind === "trust" ? "Trust" : "Single school"} · onboarded {when(d.created_at)}
          </p>
          {d.status_reason && d.status !== "active" && (
            <p className="text-sm text-gray-600 mt-1">
              {STATUS[d.status].label} on {when(d.status_changed_at)}: {d.status_reason}
            </p>
          )}
        </div>
        <Badge className={STATUS[d.status].tone}>{STATUS[d.status].label}</Badge>
      </div>

      <div className="flex flex-wrap gap-2">
        {d.status === "active" && (
          <Button variant="outline" className="rounded-xl" onClick={() => { setMove("suspend"); setReason(""); }}>
            Pause
          </Button>
        )}
        {d.status === "suspended" && (
          <>
            <Button variant="outline" className="rounded-xl" onClick={() => { setMove("reactivate"); setReason(""); }}>
              Reopen
            </Button>
            <Button variant="outline" className="rounded-xl text-red-600 border-red-200" onClick={() => { setMove("offboard"); setReason(""); setConfirm(""); }}>
              Offboard
            </Button>
          </>
        )}
      </div>

      <Card className={card}>
        <CardHeader>
          <CardTitle className="text-base">Schools and modules</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {d.schools.map((s) => (
            <div key={s.id} className="p-4 rounded-2xl border border-gray-100 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-medium text-gray-900">{en(s.name)}</span>
                <span className="text-xs text-gray-500">
                  {s.code}
                  {s.udise_code ? ` · UDISE+ ${s.udise_code}` : ""}
                </span>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {d.switchable_modules.map((key) => (
                  <label key={key} className="flex items-center justify-between gap-2 text-sm text-gray-700 px-3 py-2 rounded-xl bg-gray-50">
                    <span className="capitalize">{key}</span>
                    <Switch
                      checked={s.modules.includes(key)}
                      disabled={!open || busy}
                      onCheckedChange={(v) => run(() => setSchoolModule(d.org_id, s.id, key, v), `${key} ${v ? "on" : "off"} for ${en(s.name)}`)}
                    />
                  </label>
                ))}
              </div>
            </div>
          ))}
          {open && (
            <form
              className="grid grid-cols-12 gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void run(
                  () => addSchool(d.org_id, { name: newSchool.name.trim(), code: newSchool.code.trim(), udise_code: newSchool.udise_code.trim() || null, modules: d.switchable_modules }),
                  `${newSchool.name.trim()} added`,
                ).then(() => setNewSchool({ name: "", code: "", udise_code: "" }));
              }}
            >
              <Input aria-label="New school name" className={`col-span-5 ${field}`} placeholder="New school name" value={newSchool.name} onChange={(e) => setNewSchool({ ...newSchool, name: e.target.value })} required />
              <Input aria-label="New school code" className={`col-span-2 ${field}`} placeholder="Code" value={newSchool.code} onChange={(e) => setNewSchool({ ...newSchool, code: e.target.value })} required />
              <Input aria-label="New school UDISE code" className={`col-span-3 ${field}`} placeholder="UDISE+ (optional)" value={newSchool.udise_code} onChange={(e) => setNewSchool({ ...newSchool, udise_code: e.target.value })} />
              <Button type="submit" disabled={busy} className={`col-span-2 h-11 ${primary}`}>
                Add
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <Card className={card}>
        <CardHeader>
          <CardTitle className="text-base">Owners</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {d.owners.length === 0 && <p className="text-sm text-gray-500">No owner on record.</p>}
          {d.owners.map((o) => (
            <div key={o.account_id} className="flex items-center justify-between p-3 rounded-xl border border-gray-100">
              <div className="flex items-center gap-3">
                <User className="w-4 h-4 text-gray-400" />
                <div>
                  <p className="text-sm font-medium text-gray-900">{o.name}</p>
                  <p className="text-xs text-gray-500">{o.logins.map((l) => l.identifier).join(" · ")}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge className={o.status === "active" ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-700"}>
                  {o.status === "invited" ? "Not signed in yet" : o.status}
                </Badge>
                {o.status === "invited" && d.status === "active" && (
                  <Button size="sm" variant="outline" className="rounded-xl" disabled={busy} onClick={() => run(() => resendOwnerInvite(d.org_id, o.account_id), "Invite sent again")}>
                    Send invite again
                  </Button>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className={card}>
        <CardHeader>
          <CardTitle className="text-base">What the team did here</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 max-h-72 overflow-y-auto">
          {log.length === 0 && <p className="text-sm text-gray-500">Nothing yet.</p>}
          {log.map((e) => (
            <div key={e.id} className="text-sm flex justify-between gap-4 border-b border-gray-100 pb-2">
              <span className="text-gray-900">
                {ACTION[e.action] || e.action}
                {typeof e.details.module === "string" ? `: ${e.details.module}` : ""}
                {typeof e.details.reason === "string" ? `: ${e.details.reason}` : ""}
              </span>
              <span className="text-gray-500 text-xs whitespace-nowrap">
                {e.operator} · {when(e.at)}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>

      <Dialog open={!!move} onOpenChange={(o) => !o && setMove(null)}>
        <DialogContent className="max-w-md rounded-3xl">
          {move && (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void run(() => changeStatus(d.org_id, move, reason.trim(), confirm), MOVE_TEXT[move].title.replace("this organisation", nameNow) + ": done").then(() => setMove(null));
              }}
            >
              <DialogHeader>
                <DialogTitle>{MOVE_TEXT[move].title}</DialogTitle>
                <DialogDescription>{MOVE_TEXT[move].body}</DialogDescription>
              </DialogHeader>
              <div className="space-y-2">
                <Label htmlFor="move-reason">Reason, kept in the log</Label>
                <Textarea id="move-reason" value={reason} onChange={(e) => setReason(e.target.value)} minLength={10} required className="rounded-xl" />
              </div>
              {move === "offboard" && (
                <div className="space-y-2">
                  <Label htmlFor="move-confirm">Type "{nameNow}" to confirm</Label>
                  <Input id="move-confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={field} required />
                </div>
              )}
              <Button
                type="submit"
                disabled={busy || reason.trim().length < 10 || (move === "offboard" && confirm.trim().toLowerCase() !== nameNow.trim().toLowerCase())}
                className={move === "reactivate" ? `w-full h-11 ${primary}` : "w-full h-11 rounded-xl bg-red-600 hover:bg-red-700 text-white"}
              >
                {MOVE_TEXT[move].button}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Console({ me, onSignOut }: { me: Operator; onSignOut: () => void }) {
  const [items, setItems] = useState<Tenant[] | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<TenantStatus | "">("");
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [onboarding, setOnboarding] = useState(false);
  const [log, setLog] = useState<OpsEvent[] | null>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      setItems(await listTenants(status || undefined, q.trim() || undefined));
    } catch (err) {
      setError(errorMessage(err, "Couldn't load organisations."));
    }
  }, [status, q]);
  useEffect(() => {
    void load();
  }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="min-h-screen bg-gray-50/30">
      <header className="h-16 bg-white/90 backdrop-blur-md border-b border-gray-200 flex items-center justify-between px-6">
        <div className="flex items-center gap-3">
          <img src="/brand/skoolhaus-icon.svg" alt="" className="h-8 w-8" style={{ imageRendering: "pixelated" }} />
          <span className="font-semibold text-gray-900">SkoolHaus team console</span>
        </div>
        <div className="flex items-center gap-3 text-sm text-gray-600">
          <span>{me.email}</span>
          <Button variant="ghost" size="sm" onClick={onSignOut}>
            <LogOut className="w-4 h-4 mr-1" />
            Sign out
          </Button>
        </div>
      </header>
      <main className="p-6 lg:p-8">
        <Tabs defaultValue="orgs" onValueChange={(v) => v === "log" && opsEvents().then(setLog).catch(() => setLog([]))}>
          <TabsList className="mb-6">
            <TabsTrigger value="orgs">
              <Building2 className="w-4 h-4 mr-2" />
              Organisations
            </TabsTrigger>
            <TabsTrigger value="log">
              <History className="w-4 h-4 mr-2" />
              Activity log
            </TabsTrigger>
            <TabsTrigger value="security">
              <Activity className="w-4 h-4 mr-2" />
              Sign-in activity
            </TabsTrigger>
            <TabsTrigger value="failed">
              <AlertTriangle className="w-4 h-4 mr-2" />
              Failed jobs
            </TabsTrigger>
          </TabsList>
          <TabsContent value="orgs">
            <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
              <Card className={`${card} xl:col-span-2`}>
                <CardHeader className="space-y-3">
                  <div className="flex items-center justify-between">
                    <CardTitle>Organisations</CardTitle>
                    <Button className={primary} onClick={() => setOnboarding(true)}>
                      <Plus className="w-4 h-4 mr-2" />
                      Onboard
                    </Button>
                  </div>
                  <form
                    className="flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void load();
                    }}
                  >
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                      <Input aria-label="Search organisations" placeholder="Name or owner contact" value={q} onChange={(e) => setQ(e.target.value)} className={`pl-10 ${field}`} />
                    </div>
                    <select
                      aria-label="Status"
                      className="h-11 rounded-xl border-2 border-gray-200 bg-white/80 px-3 text-sm"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as TenantStatus | "")}
                    >
                      <option value="">All</option>
                      <option value="active">Active</option>
                      <option value="suspended">Paused</option>
                      <option value="offboarded">Offboarded</option>
                    </select>
                  </form>
                </CardHeader>
                <CardContent className="space-y-2">
                  {error && (
                    <div className="text-center py-6 space-y-2">
                      <p className="text-sm text-red-600">{error}</p>
                      <Button variant="outline" size="sm" onClick={() => void load()}>
                        <RefreshCw className="w-4 h-4 mr-2" />
                        Try again
                      </Button>
                    </div>
                  )}
                  {!error && items === null && <div className="h-40 rounded-2xl bg-gray-100/70 animate-pulse" />}
                  {items?.length === 0 && <p className="text-sm text-gray-500 text-center py-10">No organisations match.</p>}
                  {items?.map((t) => (
                    <button
                      key={t.org_id}
                      type="button"
                      onClick={() => setPicked(t.org_id)}
                      className={`w-full text-left p-3 rounded-xl border transition-colors ${picked === t.org_id ? "border-skoolhaus-blue bg-blue-50/50" : "border-gray-100 hover:bg-gray-50/80"}`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-gray-900 text-sm">{en(t.name)}</span>
                        <Badge className={`text-xs ${STATUS[t.status].tone}`}>{STATUS[t.status].label}</Badge>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        {t.owner_contact || "No owner contact"} · {when(t.created_at)}
                      </p>
                    </button>
                  ))}
                </CardContent>
              </Card>
              <div className="xl:col-span-3">
                {picked ? (
                  <TenantPanel key={picked} orgId={picked} onChanged={() => void load()} />
                ) : (
                  <Card className={card}>
                    <CardContent>
                      <p className="text-sm text-gray-500 text-center py-16">Pick an organisation to see its schools, modules and owners.</p>
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          </TabsContent>
          <TabsContent value="log">
            <Card className={card}>
              <CardHeader>
                <CardTitle>Everything the team has done</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {log === null && <div className="h-40 rounded-2xl bg-gray-100/70 animate-pulse" />}
                {log?.length === 0 && <p className="text-sm text-gray-500 text-center py-10">Nothing yet.</p>}
                {log?.map((e) => (
                  <div key={e.id} className="text-sm grid grid-cols-12 gap-2 border-b border-gray-100 pb-2">
                    <span className="col-span-3 text-gray-500 text-xs">{when(e.at)}</span>
                    <span className="col-span-3 text-gray-700 text-xs">{e.operator}</span>
                    <span className="col-span-6 text-gray-900">
                      {ACTION[e.action] || e.action}
                      {typeof e.details.name === "string" ? `: ${e.details.name}` : ""}
                      {typeof e.details.module === "string" ? `: ${e.details.module}` : ""}
                      {typeof e.details.reason === "string" ? `: ${e.details.reason}` : ""}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="security">
            <SecurityActivity />
          </TabsContent>
          <TabsContent value="failed">
            <FailedJobs />
          </TabsContent>
        </Tabs>
      </main>
      <OnboardDialog
        open={onboarding}
        onOpenChange={setOnboarding}
        onDone={(id) => {
          setOnboarding(false);
          setPicked(id);
          void load();
        }}
      />
    </div>
  );
}

/** /ops: the SkoolHaus team's own sign-in and console. */
export default function OpsConsole() {
  const [me, setMe] = useState<Operator | null>(null);
  const [checking, setChecking] = useState(false);
  useEffect(() => onOpsSignedOut(() => setMe(null)), []);
  const after = async () => {
    setChecking(true);
    try {
      setMe(await opsMe());
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't open the console."));
    } finally {
      setChecking(false);
    }
  };
  return (
    <>
      {me && opsSignedIn() ? <Console me={me} onSignOut={opsSignOut} /> : checking ? null : <OpsSignIn onDone={after} />}
      <Toaster position="top-right" />
    </>
  );
}
