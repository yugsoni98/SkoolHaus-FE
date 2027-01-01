/** Attendance pieces: punch machines, the UDISE+ days card, registers kept offline, and
 * printing. Same look as the Attendance screen. */
import { useState, useEffect, useCallback } from "react";
import { Fingerprint, Plus, Power, Link2, Trash2, Landmark, WifiOff, Send, Download, Printer, KeyRound, AlertTriangle } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Badge } from "./ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { Label } from "./ui/label";
import { toast } from "sonner@2.0.3";
import {
  listDevices, addDevice, editDevice, newDeviceKey, deviceUsers, setDeviceUser, removeDeviceUser, fillUdiseDays, udiseExport,
  queuedSheets, sendQueued, monthRegister, sheetsToReview, resendReviewed, dropReviewed, type Device, type DeviceUser, type ReviewSheet,
} from "../lib/api/attendance";
import { listStaff, listStudents } from "../lib/api/people";
import { parseCsv } from "../lib/api/fees";
import { errorMessage } from "../lib/api/client";
import { canDo } from "../lib/api/session";
import { DataLoader } from "./LoadingScreen";
import { printTable } from "../lib/print";

const when = (s: string | null) => (s ? new Date(s).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "never");
const apiOrigin = () => (import.meta.env.VITE_API_BASE_URL || window.location.origin).replace(/\/+$/, "");

function save(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Download or print one section's month register. */
export function RegisterButtons({ sectionId, sectionName, month }: { sectionId: string; sectionName: string; month: string }) {
  const [busy, setBusy] = useState(false);
  const label = new Date(`${month}-01`).toLocaleString("en-IN", { month: "long", year: "numeric" });
  const go = async (what: "xlsx" | "csv" | "print") => {
    if (!sectionId) return;
    setBusy(true);
    try {
      if (what === "print") {
        const csv = (await (await monthRegister(sectionId, month, "csv")).text()).replace(/^\ufeff/, "");
        const [header = [], ...rows] = parseCsv(csv);
        printTable(`Attendance register: ${sectionName}`, label, header, rows);
      } else {
        save(await monthRegister(sectionId, month, what), `register-${sectionName.replace(/\s+/g, "-")}-${month}.${what}`);
      }
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't get the register"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex gap-2">
      <Button variant="outline" size="sm" disabled={busy} onClick={() => go("xlsx")} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary"><Download className="w-4 h-4" />Month in Excel</Button>
      <Button variant="outline" size="sm" disabled={busy} onClick={() => go("csv")} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary"><Download className="w-4 h-4" />CSV</Button>
      <Button variant="outline" size="sm" disabled={busy} onClick={() => go("print")} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary"><Printer className="w-4 h-4" />Print</Button>
    </div>
  );
}

/** Registers kept on this device while the internet was down, and ones someone else
 * changed meanwhile, which wait for the teacher to send their marks again or keep the
 * newer copy. */
export function OfflineBanner({ onSent, tick }: { onSent: () => void; tick: number }) {
  const [count, setCount] = useState(queuedSheets().length);
  const [review, setReview] = useState<ReviewSheet[]>(sheetsToReview());
  const [busy, setBusy] = useState(false);
  const refresh = () => { setCount(queuedSheets().length); setReview(sheetsToReview()); };

  const send = useCallback(async (quiet = false) => {
    if (!queuedSheets().length) { refresh(); return; }
    setBusy(true);
    try {
      const r = await sendQueued();
      refresh();
      if (r.saved) toast.success(`${r.saved} register${r.saved === 1 ? "" : "s"} kept on this device sent`);
      if (r.conflicts.length) toast.error(`${r.conflicts.length} register${r.conflicts.length === 1 ? " was" : "s were"} changed by someone else meanwhile. Check ${r.conflicts.length === 1 ? "it" : "them"} below.`);
      for (const f of r.failed) toast.error(`${f.section_name}'s register for ${f.date} wasn't accepted. Open it and mark again.`);
      if (r.saved || r.conflicts.length || r.failed.length) onSent();
    } catch (e) {
      if (!quiet) toast.error(errorMessage(e, "Still offline; the registers stay on this device"));
    } finally {
      setBusy(false);
    }
  }, [onSent]);

  useEffect(() => { refresh(); }, [tick]);
  useEffect(() => {
    const on = () => void send(true);
    window.addEventListener("online", on);
    void send(true);
    return () => window.removeEventListener("online", on);
  }, [send]);

  const differs = (r: ReviewSheet) => r.marks.filter((m) => (r.latest_marks[m.student_id] || "P") !== m.mark).length;
  const mine = (r: ReviewSheet) => { resendReviewed(r.client_id); refresh(); void send(false); };
  const theirs = (r: ReviewSheet) => { dropReviewed(r.client_id); refresh(); toast.success("Kept the newer register; your offline marks were dropped"); onSent(); };

  if (!count && !review.length) return null;
  return (
    <>
      {count > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-sm text-amber-800">
            <WifiOff className="w-5 h-5" />
            {count} register{count === 1 ? " is" : "s are"} saved on this device and will be sent when the internet is back.
          </div>
          <Button size="sm" disabled={busy} onClick={() => send(false)} className="flex items-center gap-2 bg-primary hover:bg-primary/90"><Send className="w-4 h-4" />Send Now</Button>
        </div>
      )}
      {review.map((r) => (
        <div key={r.client_id} className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-sm text-red-800">
            <AlertTriangle className="w-5 h-5" />
            <span>Someone else changed {r.section_name || "this class"}'s register for {r.date}{r.period ? `, period ${r.period}` : ""} while yours was on this device. {differs(r)} {differs(r) === 1 ? "pupil is" : "pupils are"} marked differently.</span>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={busy} onClick={() => theirs(r)} className="border-gray-200 hover:border-primary hover:text-primary whitespace-nowrap">Keep Theirs</Button>
            <Button size="sm" disabled={busy} onClick={() => mine(r)} className="flex items-center gap-2 bg-primary hover:bg-primary/90 whitespace-nowrap"><Send className="w-4 h-4" />Send Mine</Button>
          </div>
        </div>
      ))}
    </>
  );
}

/** Fill days attended into each enrolment, then download the UDISE+ student file. */
export function UdiseCard({ yearId }: { yearId: string }) {
  const [busy, setBusy] = useState(false);
  const [filled, setFilled] = useState<number | null>(null);
  const canExport = canDo("people.export", true);
  const fill = async () => {
    setBusy(true);
    try {
      const r = await fillUdiseDays(yearId);
      setFilled(r.students);
      toast.success(`Days attended filled in for ${r.students} students`);
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't fill the days attended"));
    } finally {
      setBusy(false);
    }
  };
  const download = async () => {
    setBusy(true);
    try {
      const r = await udiseExport(yearId);
      toast.success(`${r.rows} students in the file`);
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't make the UDISE+ file"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6 flex flex-col lg:flex-row gap-4 lg:items-center justify-between">
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center"><Landmark className="w-6 h-6 text-emerald-600" /></div>
        <div>
          <h3 className="font-semibold text-gray-900">UDISE+ days attended</h3>
          <p className="text-sm text-gray-500 mt-1">{filled === null ? "Count each student's days attended this year into their record, for the UDISE+ student file." : `Filled in for ${filled} students.`}</p>
        </div>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" disabled={busy} onClick={fill} className="border-gray-200 hover:border-primary hover:text-primary">Fill Days Attended</Button>
        {canExport && <Button disabled={busy} onClick={download} className="flex items-center gap-2 bg-primary hover:bg-primary/90"><Download className="w-4 h-4" />UDISE+ File</Button>}
      </div>
    </div>
  );
}

// Punch machines ---------------------------------------------------------------------------------

type Person = { id: string; name: string; kind: "staff" | "student"; tag: string };

export function DevicesPanel() {
  const [devices, setDevices] = useState<Device[] | null>(null);
  const [users, setUsers] = useState<{ items: DeviceUser[]; unmatched: { pin: string; punches: number; last: string }[] }>({ items: [], unmatched: [] });
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ serial: "", name: "", ip: "" });
  const [matching, setMatching] = useState<string | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [shownKey, setShownKey] = useState<{ name: string; url: string } | null>(null);

  const load = useCallback(() => {
    listDevices().then(setDevices).catch((e) => { setDevices([]); toast.error(errorMessage(e, "Failed to load machines")); });
    deviceUsers().then(setUsers).catch(() => {});
  }, []);
  useEffect(load, [load]);

  useEffect(() => {
    if (!matching || people.length) return;
    Promise.all([listStaff().catch(() => []), listStudents().catch(() => [])]).then(([st, pu]) => {
      setPeople([
        ...st.map((s: any) => ({ id: String(s.id), name: String(s.name || ""), kind: "staff" as const, tag: String(s.employee_code || s.designation || "Staff") })),
        ...pu.map((p) => ({ id: p.id, name: p.name, kind: "student" as const, tag: p.admission_number })),
      ]);
    });
  }, [matching, people.length]);

  const add = async () => {
    setBusy(true);
    try {
      const made = await addDevice({ serial: form.serial.trim(), name: form.name.trim(), allowed_ip: form.ip.trim() || null });
      toast.success("Machine added");
      setAddOpen(false);
      setShownKey({ name: made.name, url: `${apiOrigin()}/api/v1/attendance/iclock/k/${made.key}` });
      setForm({ serial: "", name: "", ip: "" });
      load();
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't add the machine"));
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (d: Device) => {
    try {
      await editDevice(d.id, { active: !d.active });
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const rekey = async (d: Device) => {
    if (d.has_key && !window.confirm(`Make a new key for ${d.name}? The old key stops working at once, so the machine needs the new server path.`)) return;
    try {
      const made = await newDeviceKey(d.id);
      setShownKey({ name: made.name, url: `${apiOrigin()}/api/v1/attendance/iclock/k/${made.key}` });
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const match = async (p: Person) => {
    if (!matching) return;
    try {
      await setDeviceUser({ pin: matching, ...(p.kind === "staff" ? { staff_id: p.id } : { student_id: p.id }) });
      toast.success(`User ${matching} is now ${p.name}`);
      setMatching(null);
      setQ("");
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const unmatch = async (u: DeviceUser) => {
    try {
      await removeDeviceUser(u.id);
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  if (!devices) return <DataLoader />;
  const found = q.trim().length >= 2 ? people.filter((p) => `${p.name} ${p.tag}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8) : [];

  return (
    <>
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden mb-6">
        <div className="p-6 border-b border-gray-100 flex flex-col lg:flex-row gap-4 lg:items-center justify-between">
          <div>
            <h3 className="font-semibold text-gray-900">Punch machines</h3>
            <p className="text-sm text-gray-500 mt-1">Each machine sends with its own key, shown when you add it. A machine that can't take a server path is heard only from the school's pinned address.</p>
          </div>
          <Button onClick={() => setAddOpen(true)} className="flex items-center gap-2 bg-primary hover:bg-primary/90"><Plus className="w-4 h-4" />Add Machine</Button>
        </div>
        <Table>
          <TableBody>
            {devices.map((d) => (
              <TableRow key={d.id} className="border-b border-gray-50">
                <TableCell className="py-4">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 bg-blue-50 rounded-lg flex items-center justify-center"><Fingerprint className="w-5 h-5 text-blue-600" /></div>
                    <div>
                      <div className="font-medium text-gray-900">{d.name}</div>
                      <div className="text-xs font-mono text-gray-500">{d.serial}{d.has_key ? " · has a key" : ""}{d.allowed_ip ? ` · from ${d.allowed_ip}` : ""}</div>
                      {!d.can_be_heard && <div className="text-xs text-red-600 mt-1">Not heard until it has a key or a pinned address</div>}
                      {d.refused_count > 0 && (
                        <div className="text-xs text-amber-700 mt-1 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          Refused {d.refused_count} {d.refused_count === 1 ? "call" : "calls"} without its key, last {when(d.refused_at)}{d.refused_ip ? ` from ${d.refused_ip}` : ""}
                        </div>
                      )}
                      {(d.clock_flagged || 0) > 0 && (
                        <div className="text-xs text-amber-700 mt-1 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          {d.clock_flagged} {d.clock_flagged === 1 ? "punch" : "punches"} not counted: the machine's clock looks wrong. Set its date and time.
                        </div>
                      )}
                    </div>
                  </div>
                </TableCell>
                <TableCell className="text-sm text-gray-600">Last heard {when(d.last_seen)}</TableCell>
                <TableCell><Badge className={`border font-medium ${d.active ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-50 text-slate-700 border-slate-200"}`}>{d.active ? "On" : "Off"}</Badge></TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="outline" onClick={() => rekey(d)} className="flex items-center gap-1 border-gray-200 hover:border-primary hover:text-primary"><KeyRound className="w-3 h-3" />{d.has_key ? "New Key" : "Make Key"}</Button>
                    <Button size="sm" variant="outline" onClick={() => toggle(d)} className="flex items-center gap-1 border-gray-200 hover:border-primary hover:text-primary"><Power className="w-3 h-3" />{d.active ? "Switch Off" : "Switch On"}</Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {!devices.length && <TableRow><TableCell colSpan={4} className="text-center text-gray-500 py-12">No machine added yet</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-6 border-b border-gray-100"><h3 className="font-semibold text-gray-900">Who each machine user is</h3></div>
          <Table>
            <TableHeader>
              <TableRow className="border-b border-gray-100 bg-gray-50/50">
                <TableHead className="font-semibold text-gray-900 py-4">User ID</TableHead>
                <TableHead className="font-semibold text-gray-900">Person</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.items.map((u) => (
                <TableRow key={u.id} className="border-b border-gray-50">
                  <TableCell className="py-3 font-mono">{u.pin}</TableCell>
                  <TableCell>{u.name || "-"} <span className="text-xs text-gray-500">{u.staff_id ? "Staff" : "Student"}</span></TableCell>
                  <TableCell className="text-right"><Button size="sm" variant="ghost" onClick={() => unmatch(u)} className="h-8 px-2 hover:text-red-600"><Trash2 className="w-4 h-4" /></Button></TableCell>
                </TableRow>
              ))}
              {!users.items.length && <TableRow><TableCell colSpan={3} className="text-center text-gray-500 py-10">None matched yet</TableCell></TableRow>}
            </TableBody>
          </Table>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-6 border-b border-gray-100">
            <h3 className="font-semibold text-gray-900">User IDs seen but not matched</h3>
            <p className="text-sm text-gray-500 mt-1">Punches from these IDs count for no one until you match them.</p>
          </div>
          <Table>
            <TableBody>
              {users.unmatched.map((u) => (
                <TableRow key={u.pin} className="border-b border-gray-50">
                  <TableCell className="py-3 font-mono">{u.pin}</TableCell>
                  <TableCell className="text-sm text-gray-600">{u.punches} punches, last {when(u.last)}</TableCell>
                  <TableCell className="text-right"><Button size="sm" variant="outline" onClick={() => setMatching(u.pin)} className="flex items-center gap-1 border-gray-200 hover:border-primary hover:text-primary"><Link2 className="w-3 h-3" />Match</Button></TableCell>
                </TableRow>
              ))}
              {!users.unmatched.length && <TableRow><TableCell colSpan={3} className="text-center text-gray-500 py-10">Every ID is matched</TableCell></TableRow>}
            </TableBody>
          </Table>
          <div className="p-4 border-t border-gray-100">
            <Button size="sm" variant="ghost" className="text-primary" onClick={() => { const pin = window.prompt("User ID on the machine"); if (pin && /^[0-9A-Za-z]{1,20}$/.test(pin.trim())) setMatching(pin.trim()); }}><Plus className="w-3 h-3 mr-1" />Match an ID by hand</Button>
          </div>
        </div>
      </div>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add a punch machine</DialogTitle>
            <DialogDescription>The serial number is on the machine's label or its About screen.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div className="space-y-2"><Label className="text-sm font-medium text-gray-700">Serial number</Label><Input value={form.serial} onChange={(e) => setForm({ ...form, serial: e.target.value.replace(/[^A-Za-z0-9_-]/g, "") })} className="h-11 border-gray-200 font-mono" /></div>
            <div className="space-y-2"><Label className="text-sm font-medium text-gray-700">Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="For example, Main gate" className="h-11 border-gray-200" /></div>
            <div className="space-y-2"><Label className="text-sm font-medium text-gray-700">School's fixed IP address (only if the machine can't take a server path)</Label><Input value={form.ip} onChange={(e) => setForm({ ...form, ip: e.target.value })} placeholder="The school's internet address" className="h-11 border-gray-200 font-mono" /></div>
            <div className="flex gap-3 pt-2">
              <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setAddOpen(false)}>Cancel</Button>
              <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={busy || form.serial.length < 4 || !form.name.trim()} onClick={add}>Add</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!shownKey} onOpenChange={(o) => { if (!o) setShownKey(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Server path for {shownKey?.name}</DialogTitle>
            <DialogDescription>Put this in the machine's cloud server settings. It holds the machine's own key, which is shown only now, so copy it before you close this.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 font-mono text-xs break-all select-all">{shownKey?.url}</div>
            <p className="text-xs text-gray-500">If the machine only takes an address and no path, it can't send the key. Pin the school's fixed IP address on it instead.</p>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => { if (shownKey) void navigator.clipboard?.writeText(shownKey.url).then(() => toast.success("Copied")).catch(() => {}); }}>Copy</Button>
              <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" onClick={() => setShownKey(null)}>Done</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!matching} onOpenChange={(o) => { if (!o) { setMatching(null); setQ(""); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Who is user {matching}?</DialogTitle>
            <DialogDescription>Search a staff member or a student by name, admission number or employee code.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type at least two letters" className="h-11 border-gray-200" />
            {!people.length && <DataLoader />}
            {found.map((p) => (
              <button key={`${p.kind}:${p.id}`} type="button" onClick={() => match(p)} className="w-full flex items-center justify-between px-4 py-3 rounded-xl hover:bg-gray-50 text-left border border-gray-100">
                <span className="font-medium text-gray-900">{p.name}</span>
                <span className="text-xs text-gray-500">{p.kind === "staff" ? "Staff" : "Student"} · {p.tag}</span>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

