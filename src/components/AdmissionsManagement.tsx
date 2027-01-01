import { useState, useEffect, useCallback } from "react";
import { motion } from "motion/react";
import { ClipboardList, Plus, Phone, MoreHorizontal, UserPlus, Inbox, CheckCircle2, Clock, CalendarDays, ArrowRight } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Badge } from "./ui/badge";
import { Card, CardContent } from "./ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "./ui/tabs";
import { Label } from "./ui/label";
import { toast } from "sonner@2.0.3";
import {
  listCycles, createCycle, updateCycle, listEnquiries, createEnquiry, updateEnquiry, listApplications,
  createApplication, moveApplication, enrolApplication, statusLabel, NEXT_STATUS, getSeats, putSeats,
  type Cycle, type Enquiry, type Application, type SeatPlan,
} from "../lib/api/admissions";
import { listYears, listClasses, text, type SchoolClass, type Year } from "../lib/api/academic";
import { splitName, possibleDuplicates, type PupilMatch } from "../lib/api/people";
import { errorMessage } from "../lib/api/client";
import ExistingPupilStep from "./ExistingPupilStep";

interface AdmissionsManagementProps {
  sub_modules?: { id: number; name: string }[];
}

const STATUS_TONE: Record<string, string> = {
  new: "bg-blue-50 text-blue-700 border-blue-200",
  contacted: "bg-purple-50 text-purple-700 border-purple-200",
  visit: "bg-amber-50 text-amber-700 border-amber-200",
  dropped: "bg-slate-50 text-slate-700 border-slate-200",
  converted: "bg-emerald-50 text-emerald-700 border-emerald-200",
  submitted: "bg-blue-50 text-blue-700 border-blue-200",
  needs_fixing: "bg-amber-50 text-amber-700 border-amber-200",
  verified: "bg-purple-50 text-purple-700 border-purple-200",
  waitlisted: "bg-slate-50 text-slate-700 border-slate-200",
  offered: "bg-orange-50 text-orange-700 border-orange-200",
  accepted: "bg-emerald-50 text-emerald-700 border-emerald-200",
  enrolled: "bg-emerald-50 text-emerald-700 border-emerald-200",
  rejected: "bg-red-50 text-red-700 border-red-200",
  withdrawn: "bg-slate-50 text-slate-700 border-slate-200",
};

const ACTION_LABEL: Record<string, string> = {
  needs_fixing: "Ask to fix",
  verified: "Mark verified",
  rejected: "Reject",
  withdrawn: "Mark withdrawn",
  submitted: "Mark resubmitted",
  offered: "Offer a seat",
  waitlisted: "Waitlist",
  accepted: "Mark accepted",
};

const today = () => new Date().toISOString().slice(0, 10);

export default function AdmissionsManagement({ sub_modules = [] }: AdmissionsManagementProps) {
  const canManage = sub_modules.some((s) => s.name.startsWith("Add"));
  const [years, setYears] = useState<Year[]>([]);
  const [cycles, setCycles] = useState<Cycle[]>([]);
  const [cycleId, setCycleId] = useState("");
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [seats, setSeats] = useState<SeatPlan[]>([]);
  const [seatDraft, setSeatDraft] = useState<Record<string, string>>({});
  const [tab, setTab] = useState("enquiries");
  const [dialog, setDialog] = useState<null | "cycle" | "enquiry" | "application" | "enrol">(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [target, setTarget] = useState<Application | null>(null);
  const [saving, setSaving] = useState(false);
  const [matches, setMatches] = useState<PupilMatch[] | null>(null);

  const cycle = cycles.find((c) => c.id === cycleId) || null;
  const board = years.find((y) => y.id === cycle?.year_id)?.board || null;
  // One row per grade: a school with two boards has two "Class 6" classes, but seats and
  // applications are per grade.
  const grades = classes.filter((c, i) => classes.findIndex((x) => x.grade_level === c.grade_level) === i);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const className = (c: SchoolClass) => text(c.name) || `Class ${c.grade_level}`;
  // A class without a board of its own follows the year's board.
  const sameBoard = (c: SchoolClass) => (c.board || board || "") === (board || "");
  const gradeName = (g: string) => {
    const c = classes.find((x) => x.grade_level === g && sameBoard(x)) || classes.find((x) => x.grade_level === g);
    return c ? className(c) : `Class ${g}`;
  };

  const loadCycles = useCallback(async () => {
    try {
      const [c, y] = await Promise.all([listCycles(), listYears()]);
      setCycles(c);
      setYears(y);
      setCycleId((prev) => prev || c.find((x) => x.status === "open")?.id || c[0]?.id || "");
    } catch (e) {
      toast.error(errorMessage(e, "Failed to load admissions"));
    }
  }, []);

  const loadCycle = useCallback(async () => {
    if (!cycle) return;
    try {
      const [e, a, cl, st] = await Promise.all([listEnquiries(cycle.id), listApplications(cycle.id), listClasses(cycle.year_id), getSeats(cycle.id)]);
      setEnquiries(e);
      setApplications(a);
      setClasses(cl);
      setSeats(st);
      setSeatDraft(Object.fromEntries(st.map((x) => [x.grade_level, String(x.total_seats)])));
    } catch (err) {
      toast.error(errorMessage(err, "Failed to load this admission season"));
    }
  }, [cycle?.id, cycle?.year_id]);

  useEffect(() => { void loadCycles(); }, [loadCycles]);
  useEffect(() => { void loadCycle(); }, [loadCycle]);

  const open = (d: typeof dialog, init: Record<string, string> = {}) => {
    setForm(init);
    setMatches(null);
    setDialog(d);
  };

  const run = async (fn: () => Promise<unknown>, done: string) => {
    setSaving(true);
    try {
      await fn();
      toast.success(done);
      setDialog(null);
      await loadCycle();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const saveCycle = () => {
    if (!form.year_id || !form.name?.trim() || !form.opens_on || !form.closes_on) return toast.error("Fill in the year, name and dates");
    void run(async () => {
      const c = await createCycle({ year_id: form.year_id, name: form.name.trim(), opens_on: form.opens_on, closes_on: form.closes_on });
      await loadCycles();
      setCycleId(c.id);
    }, "Admission season created");
  };

  const saveEnquiry = () => {
    if (!cycle) return;
    if (!form.child_name?.trim() || !form.grade_level || !form.guardian_name?.trim() || !form.phone?.trim()) return toast.error("Fill in the child, class, parent and phone");
    void run(() => createEnquiry({
      cycle_id: cycle.id,
      child_name: form.child_name.trim(),
      birth_date: form.birth_date || null,
      grade_level: form.grade_level,
      guardian_name: form.guardian_name.trim(),
      phone: form.phone.trim(),
      email: form.email?.trim() || null,
      source: form.source || "walk_in",
      follow_up_on: form.follow_up_on || null,
      note: form.note?.trim() || null,
    }), "Enquiry added");
  };

  const saveApplication = () => {
    if (!cycle) return;
    if (!form.child_name?.trim() || !form.birth_date || !form.gender || !form.grade_level || !form.guardian_name?.trim()) return toast.error("Fill in the child, birth date, gender, class and parent");
    const child = splitName(form.child_name);
    const parent = splitName(form.guardian_name);
    void run(() => createApplication({
      cycle_id: cycle.id,
      grade_level: form.grade_level,
      pool: form.pool === "rte" ? "rte" : "general",
      child: { ...child, birth_date: form.birth_date, gender: form.gender as "male", previous_school: form.previous_school?.trim() || null },
      guardians: [{ relation: (form.relation || "father") as "father", ...parent, phone: form.phone?.trim() || null, email: form.email?.trim() || null }],
      enquiry_id: form.enquiry_id || null,
    }), "Application added");
  };

  const saveSeats = () => {
    if (!cycle) return;
    const rows = grades
      .map((c) => ({ grade_level: c.grade_level, total_seats: parseInt(seatDraft[c.grade_level] || "", 10) }))
      .filter((r) => Number.isFinite(r.total_seats) && r.total_seats >= 0);
    if (!rows.length) return toast.error("Enter the seats for at least one class");
    void run(() => putSeats(cycle.id, rows), "Seats saved");
  };

  const enrol = async (choice: { link_student_id?: string; create_anyway_reason?: string } = {}) => {
    if (!target || !form.section_id) return toast.error("Choose a section");
    setSaving(true);
    try {
      await enrolApplication(target.id, form.section_id, choice);
      toast.success(choice.link_student_id ? "Linked to the existing pupil and admitted" : "Student admitted and enrolled");
      setMatches(null);
      setDialog(null);
      await loadCycle();
    } catch (e) {
      const found = possibleDuplicates(e);
      if (found) setMatches(found);
      else toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const toApplication = (e: Enquiry) => open("application", {
    enquiry_id: e.id,
    child_name: e.child_name,
    birth_date: e.birth_date || "",
    grade_level: e.grade_level,
    guardian_name: e.guardian_name,
    phone: e.phone,
    email: e.email || "",
    relation: "father",
  });

  const stats = [
    { label: "Enquiries", value: enquiries.length, icon: Inbox, bg: "bg-blue-50", fg: "text-blue-600" },
    { label: "Applications", value: applications.length, icon: ClipboardList, bg: "bg-purple-50", fg: "text-purple-600" },
    { label: "Seats Offered", value: applications.filter((a) => ["offered", "accepted"].includes(a.status)).length, icon: Clock, bg: "bg-amber-50", fg: "text-amber-600" },
    { label: "Enrolled", value: applications.filter((a) => a.status === "enrolled").length, icon: CheckCircle2, bg: "bg-emerald-50", fg: "text-emerald-600" },
  ];

  // The classes of the applied grade. With two boards teaching the same grade, the year's
  // board picks one; where that doesn't settle it, every section is shown with its board.
  const gradeClasses = target ? classes.filter((c) => c.grade_level === target.grade_level) : [];
  const ofBoard = gradeClasses.filter((c) => sameBoard(c));
  const enrolClasses = gradeClasses.length > 1 && ofBoard.length === 1 ? ofBoard : gradeClasses;
  const enrolSections: { id: string; name: string }[] = enrolClasses.flatMap((c) =>
    (((c as any).sections || []) as any[]).map((x) => ({
      id: String(x.id),
      name: enrolClasses.length > 1 ? `${x.name} · ${className(c)}${c.board ? ` (${String(c.board).toUpperCase()})` : ""}` : String(x.name),
    })),
  );

  const field = (k: string, label: string, props: Record<string, unknown> = {}) => (
    <div className="space-y-2">
      <Label className="text-sm font-medium text-gray-700">{label}</Label>
      <Input value={form[k] || ""} onChange={(e) => set(k, e.target.value)} className="h-11 border-gray-200 focus:border-primary" {...props} />
    </div>
  );

  const gradeSelect = (
    <div className="space-y-2">
      <Label className="text-sm font-medium text-gray-700">Class *</Label>
      <Select value={form.grade_level || ""} onValueChange={(v) => set("grade_level", v)}>
        <SelectTrigger className="h-11 border-gray-200 focus:border-primary">
          <SelectValue placeholder="Select class" />
        </SelectTrigger>
        <SelectContent>
          {grades.map((c) => (
            <SelectItem key={c.id} value={c.grade_level}>{className(c)}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-8">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center shadow-sm">
            <ClipboardList className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Admissions</h1>
            <p className="text-gray-600 mt-1">Enquiries, applications and new admissions</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {cycles.length > 0 && (
            <Select value={cycleId} onValueChange={setCycleId}>
              <SelectTrigger className="h-10 w-56 border-gray-200 focus:border-primary">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {cycles.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.name} ({statusLabel(c.status)})</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {canManage && (
            <Button variant="outline" onClick={() => open("cycle", { opens_on: today() })} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary transition-colors">
              <CalendarDays className="w-4 h-4" />
              <span className="hidden sm:inline">New Season</span>
            </Button>
          )}
          {canManage && cycle && tab !== "seats" && (
            <Button onClick={() => open(tab === "applications" ? "application" : "enquiry", { relation: "father", source: "walk_in" })} className="flex items-center gap-2 bg-primary hover:bg-primary/90 transition-colors">
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">{tab === "applications" ? "Add Application" : "Add Enquiry"}</span>
            </Button>
          )}
        </div>
      </motion.div>

      {cycle && cycle.status !== "open" && canManage && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6 flex items-center justify-between gap-4">
          <p className="text-sm text-amber-800">
            {cycle.status === "draft" ? "This admission season is not open yet, so it takes no applications." : "This admission season is closed."}
          </p>
          {cycle.status === "draft" && (
            <Button size="sm" className="bg-primary hover:bg-primary/90" onClick={() => run(async () => { await updateCycle(cycle.id, { status: "open" }); await loadCycles(); }, "Admission season opened")}>
              Open Season
            </Button>
          )}
        </div>
      )}

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((c) => (
          <Card key={c.label} className="border-gray-200 hover:shadow-md transition-shadow">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">{c.label}</p>
                  <p className="text-2xl font-semibold text-gray-900 mt-2">{c.value}</p>
                </div>
                <div className={`w-12 h-12 ${c.bg} rounded-xl flex items-center justify-center`}>
                  <c.icon className={`w-6 h-6 ${c.fg}`} />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </motion.div>

      {!cycle ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
          <p className="text-gray-600">No admission season yet. Create one to start taking enquiries.</p>
        </div>
      ) : (
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="mb-4">
            <TabsTrigger value="enquiries">Enquiries</TabsTrigger>
            <TabsTrigger value="applications">Applications</TabsTrigger>
            <TabsTrigger value="seats">Seats</TabsTrigger>
          </TabsList>

          <TabsContent value="enquiries">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-gray-100 bg-gray-50/50">
                    <TableHead className="font-semibold text-gray-900 py-4">Child</TableHead>
                    <TableHead className="font-semibold text-gray-900">Class</TableHead>
                    <TableHead className="font-semibold text-gray-900">Parent</TableHead>
                    <TableHead className="font-semibold text-gray-900">Follow Up</TableHead>
                    <TableHead className="font-semibold text-gray-900">Status</TableHead>
                    {canManage && <TableHead className="font-semibold text-gray-900">Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {enquiries.map((e) => (
                    <TableRow key={e.id} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                      <TableCell className="py-4 font-semibold text-gray-900">{e.child_name}</TableCell>
                      <TableCell><Badge variant="outline" className="bg-blue-50 border-blue-200 text-blue-700">{gradeName(e.grade_level)}</Badge></TableCell>
                      <TableCell>
                        <div className="font-medium text-gray-900">{e.guardian_name}</div>
                        <div className="text-sm text-gray-500 flex items-center gap-1 font-mono"><Phone className="w-3 h-3" />{e.phone}</div>
                      </TableCell>
                      <TableCell className="text-gray-700">{e.follow_up_on ? new Date(e.follow_up_on).toLocaleDateString("en-IN") : "-"}</TableCell>
                      <TableCell><Badge className={`${STATUS_TONE[e.status] || ""} border font-medium`}>{statusLabel(e.status)}</Badge></TableCell>
                      {canManage && (
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm" className="h-8 w-8 p-0 hover:bg-gray-100"><MoreHorizontal className="w-4 h-4" /></Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              {!e.application_id && (
                                <DropdownMenuItem onClick={() => toApplication(e)} className="flex items-center gap-2"><ArrowRight className="w-4 h-4" />Start Application</DropdownMenuItem>
                              )}
                              {(["contacted", "visit", "dropped"] as const).filter((s) => s !== e.status && !e.application_id).map((s) => (
                                <DropdownMenuItem key={s} onClick={() => run(() => updateEnquiry(e.id, { status: s }), "Enquiry updated")}>
                                  {s === "contacted" ? "Mark contacted" : s === "visit" ? "Visit booked" : "Mark dropped"}
                                </DropdownMenuItem>
                              ))}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                  {enquiries.length === 0 && (
                    <TableRow><TableCell colSpan={6} className="text-center text-gray-500 py-12">No enquiries yet</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>

          <TabsContent value="applications">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-gray-100 bg-gray-50/50">
                    <TableHead className="font-semibold text-gray-900 py-4">Child</TableHead>
                    <TableHead className="font-semibold text-gray-900">Application No</TableHead>
                    <TableHead className="font-semibold text-gray-900">Class</TableHead>
                    <TableHead className="font-semibold text-gray-900">Age</TableHead>
                    <TableHead className="font-semibold text-gray-900">Status</TableHead>
                    {canManage && <TableHead className="font-semibold text-gray-900">Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {applications.map((a) => {
                    const name = [a.child.first_name, a.child.last_name].filter(Boolean).join(" ");
                    const next = NEXT_STATUS[a.status] || [];
                    return (
                      <TableRow key={a.id} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                        <TableCell className="py-4">
                          <div className="font-semibold text-gray-900">{name}</div>
                          <div className="text-sm text-gray-500">{a.guardians?.[0] ? [a.guardians[0].first_name, a.guardians[0].last_name].filter(Boolean).join(" ") : ""}</div>
                        </TableCell>
                        <TableCell><span className="font-mono text-sm bg-gray-100 px-2 py-1 rounded-md">{a.application_number}</span></TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Badge variant="outline" className="bg-blue-50 border-blue-200 text-blue-700">{gradeName(a.grade_level)}</Badge>
                            {a.pool === "rte" && <Badge variant="outline" className="bg-purple-50 border-purple-200 text-purple-700">RTE</Badge>}
                          </div>
                        </TableCell>
                        <TableCell className={a.age?.ok === false ? "text-red-600 font-medium" : "text-gray-700"}>
                          {a.age?.years != null ? `${a.age.years}y ${a.age.months ?? 0}m` : "-"}
                        </TableCell>
                        <TableCell><Badge className={`${STATUS_TONE[a.status] || ""} border font-medium`}>{statusLabel(a.status)}</Badge></TableCell>
                        {canManage && (
                          <TableCell>
                            {(next.length > 0 || a.status === "accepted") && (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="sm" className="h-8 w-8 p-0 hover:bg-gray-100"><MoreHorizontal className="w-4 h-4" /></Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-48">
                                  {a.status === "accepted" && (
                                    <DropdownMenuItem onClick={() => { setTarget(a); open("enrol"); }} className="flex items-center gap-2"><UserPlus className="w-4 h-4" />Admit to a section</DropdownMenuItem>
                                  )}
                                  {next.map((s) => (
                                    <DropdownMenuItem key={s} className={s === "rejected" ? "text-red-600" : ""} onClick={() => run(() => moveApplication(a.id, s), "Application updated")}>
                                      {ACTION_LABEL[s] || statusLabel(s)}
                                    </DropdownMenuItem>
                                  ))}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            )}
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                  {applications.length === 0 && (
                    <TableRow><TableCell colSpan={6} className="text-center text-gray-500 py-12">No applications yet</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
          <TabsContent value="seats">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-gray-100 bg-gray-50/50">
                    <TableHead className="font-semibold text-gray-900 py-4">Class</TableHead>
                    <TableHead className="font-semibold text-gray-900">Total Seats</TableHead>
                    <TableHead className="font-semibold text-gray-900">General</TableHead>
                    <TableHead className="font-semibold text-gray-900">RTE 25%</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {grades.map((c) => {
                    const plan = seats.find((x) => x.grade_level === c.grade_level);
                    return (
                      <TableRow key={c.id} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                        <TableCell className="py-4"><Badge variant="outline" className="bg-blue-50 border-blue-200 text-blue-700">{className(c)}</Badge></TableCell>
                        <TableCell>
                          {canManage ? (
                            <Input type="number" min={0} value={seatDraft[c.grade_level] ?? ""} onChange={(e) => setSeatDraft((d) => ({ ...d, [c.grade_level]: e.target.value }))} placeholder="Not admitting" className="h-10 w-36 border-gray-200 focus:border-primary" />
                          ) : (
                            <span className="font-medium text-gray-900">{plan?.total_seats ?? "-"}</span>
                          )}
                        </TableCell>
                        <TableCell className="text-gray-700">{plan ? `${plan.general_filled} of ${plan.general_seats} filled` : "-"}</TableCell>
                        <TableCell className="text-gray-700">{plan ? `${plan.rte_filled} of ${plan.rte_seats} filled` : "-"}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              {canManage && classes.length > 0 && (
                <div className="flex justify-end p-6 border-t border-gray-100 bg-gray-50/30">
                  <Button className="bg-primary hover:bg-primary/90" onClick={saveSeats} disabled={saving}>{saving ? "Saving..." : "Save Seats"}</Button>
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      )}

      <Dialog open={dialog !== null} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <ClipboardList className="w-5 h-5 text-primary" />
              </div>
              {dialog === "cycle" ? "New Admission Season" : dialog === "enquiry" ? "Add Enquiry" : dialog === "application" ? "Add Application" : "Admit Student"}
            </DialogTitle>
            <DialogDescription>
              {dialog === "cycle" ? "The dates when this school takes applications" : dialog === "enrol" ? (matches ? "This looks like an existing pupil" : "Choose the section for this child") : "Details from the parent"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 mt-4">
            {dialog === "cycle" && (
              <>
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-gray-700">Academic Year *</Label>
                  <Select value={form.year_id || ""} onValueChange={(v) => set("year_id", v)}>
                    <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue placeholder="Select year" /></SelectTrigger>
                    <SelectContent>
                      {years.filter((y) => y.status !== "closed").map((y) => (
                        <SelectItem key={y.id} value={y.id}>{y.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {field("name", "Season Name *", { placeholder: "e.g., Admissions 2027-28" })}
                <div className="grid grid-cols-2 gap-4">
                  {field("opens_on", "Opens On *", { type: "date" })}
                  {field("closes_on", "Closes On *", { type: "date" })}
                </div>
              </>
            )}

            {(dialog === "enquiry" || dialog === "application") && (
              <>
                {field("child_name", "Child's Full Name *", { placeholder: "e.g., Aarav Sharma" })}
                <div className="grid grid-cols-2 gap-4">
                  {gradeSelect}
                  {field("birth_date", dialog === "application" ? "Date of Birth *" : "Date of Birth", { type: "date" })}
                </div>
                {dialog === "application" && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-gray-700">Gender *</Label>
                      <Select value={form.gender || ""} onValueChange={(v) => set("gender", v)}>
                        <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue placeholder="Select gender" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="male">Male</SelectItem>
                          <SelectItem value="female">Female</SelectItem>
                          <SelectItem value="transgender">Transgender</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-gray-700">Seat Type</Label>
                      <Select value={form.pool || "general"} onValueChange={(v) => set("pool", v)}>
                        <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="general">General</SelectItem>
                          <SelectItem value="rte">RTE 25%</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-4">
                  {field("guardian_name", "Parent's Name *", { placeholder: "e.g., Rakesh Sharma" })}
                  {field("phone", dialog === "enquiry" ? "Phone *" : "Phone", { placeholder: "98290 41111", className: "h-11 border-gray-200 focus:border-primary font-mono" })}
                </div>
                {dialog === "enquiry" ? (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-gray-700">How They Heard</Label>
                      <Select value={form.source || "walk_in"} onValueChange={(v) => set("source", v)}>
                        <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="walk_in">Walk-in</SelectItem>
                          <SelectItem value="phone">Phone call</SelectItem>
                          <SelectItem value="website">Website</SelectItem>
                          <SelectItem value="referral">Referral</SelectItem>
                          <SelectItem value="social">Social media</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {field("follow_up_on", "Follow Up On", { type: "date" })}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-gray-700">Relation</Label>
                      <Select value={form.relation || "father"} onValueChange={(v) => set("relation", v)}>
                        <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="father">Father</SelectItem>
                          <SelectItem value="mother">Mother</SelectItem>
                          <SelectItem value="guardian">Guardian</SelectItem>
                          <SelectItem value="grandparent">Grandparent</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {field("previous_school", "Previous School", { placeholder: "Optional" })}
                  </div>
                )}
                {field("email", "Email", { type: "email", placeholder: "parent@email.com" })}
              </>
            )}

            {dialog === "enrol" && target && matches && (
              <ExistingPupilStep
                matches={matches}
                saving={saving}
                onLink={(m) => void enrol({ link_student_id: m.student_id })}
                onCreateAnyway={(reason) => void enrol({ create_anyway_reason: reason })}
                onBack={() => setMatches(null)}
              />
            )}

            {dialog === "enrol" && target && !matches && (
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Section of {gradeName(target.grade_level)} *</Label>
                <Select value={form.section_id || ""} onValueChange={(v) => set("section_id", v)}>
                  <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue placeholder="Select section" /></SelectTrigger>
                  <SelectContent>
                    {enrolSections.map((s) => (
                      <SelectItem key={s.id} value={s.id}>Section {s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {!(dialog === "enrol" && matches) && <div className="flex gap-3 pt-4">
              <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setDialog(null)}>Cancel</Button>
              <Button
                className="flex-1 h-11 bg-primary hover:bg-primary/90"
                disabled={saving}
                onClick={dialog === "cycle" ? saveCycle : dialog === "enquiry" ? saveEnquiry : dialog === "application" ? saveApplication : () => void enrol()}
              >
                {saving ? "Saving..." : dialog === "enrol" ? "Admit" : "Save"}
              </Button>
            </div>}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
