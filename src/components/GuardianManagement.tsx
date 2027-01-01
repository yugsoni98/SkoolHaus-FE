import { useState, useEffect, useCallback } from "react";
import { DataLoader } from "./LoadingScreen";
import { motion } from "motion/react";
import { Users, Search, Phone, Mail, Send, UserCheck, Smartphone, Baby, AlertTriangle } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Badge } from "./ui/badge";
import { Card, CardContent } from "./ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { toast } from "sonner@2.0.3";
import { listStudents, studentGuardians, inviteGuardian, findGuardiansByPhone, listGuardianFlags, resolveGuardianFlag, type Guardian, type GuardianFlag } from "../lib/api/people";
import { activeYear, listClasses, text, type SchoolClass } from "../lib/api/academic";
import { errorMessage } from "../lib/api/client";

interface GuardianManagementProps {
  sub_modules?: { id: number; name: string }[];
}

interface GuardianRow {
  guardian: Guardian;
  children: string[];
}

const RELATION: Record<string, string> = {
  father: "Father",
  mother: "Mother",
  guardian: "Guardian",
  grandparent: "Grandparent",
  sibling: "Sibling",
  other: "Other",
};

export default function GuardianManagement({ sub_modules = [] }: GuardianManagementProps) {
  const canManage = sub_modules.some((s) => s.name.startsWith("Add"));
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [rows, setRows] = useState<GuardianRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [phone, setPhone] = useState("");
  const [inviting, setInviting] = useState<string | null>(null);
  // Guardians an import or admission made beside another with the same phone
  const [flags, setFlags] = useState<GuardianFlag[]>([]);
  const [settling, setSettling] = useState<string | null>(null);

  const loadFlags = useCallback(async () => {
    try {
      setFlags(await listGuardianFlags());
    } catch {
      setFlags([]); // staff who can't see guardians school-wide simply don't get the list
    }
  }, []);

  useEffect(() => { void loadFlags(); }, [loadFlags]);

  const settle = async (f: GuardianFlag, action: "separate" | "merge") => {
    setSettling(f.id);
    try {
      await resolveGuardianFlag(f.id, action);
      setFlags((prev) => prev.filter((x) => x.id !== f.id));
      toast.success(action === "merge" ? `${f.guardian.name} merged into ${f.other.name}` : "Kept as two different people");
      if (action === "merge") void loadSection();
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't save that"));
    } finally {
      setSettling(null);
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const year = await activeYear();
        const list = year ? await listClasses(year.id) : [];
        setClasses(list);
        const first = list[0];
        const sec = (first as any)?.sections?.[0];
        if (first && sec) {
          setClassId(first.id);
          setSectionId(String(sec.id));
        }
      } catch (e) {
        toast.error(errorMessage(e, "Failed to load classes"));
      }
    })();
  }, []);

  const sections: { id: string; name: string }[] = ((classes.find((c) => c.id === classId) as any)?.sections || []).map((x: any) => ({ id: String(x.id), name: String(x.name) }));

  // Parents of every student in one section
  const loadSection = useCallback(async () => {
    if (!sectionId) return;
    setLoading(true);
    try {
      const students = await listStudents({ section_id: sectionId, status: "enrolled" });
      const byId = new Map<string, GuardianRow>();
      for (let i = 0; i < students.length; i += 8) {
        const batch = students.slice(i, i + 8);
        const found = await Promise.all(batch.map((s) => studentGuardians(s.id).then((g) => ({ s, g })).catch(() => ({ s, g: [] as Guardian[] }))));
        for (const { s, g } of found) {
          for (const x of g) {
            const row = byId.get(x.id) || { guardian: x, children: [] };
            if (!row.children.includes(s.name)) row.children.push(s.name);
            byId.set(x.id, row);
          }
        }
      }
      setRows(Array.from(byId.values()).sort((a, b) => a.guardian.first_name.localeCompare(b.guardian.first_name)));
    } catch (e) {
      toast.error(errorMessage(e, "Failed to load guardians"));
    } finally {
      setLoading(false);
    }
  }, [sectionId]);

  useEffect(() => { void loadSection(); }, [loadSection]);

  const searchPhone = async () => {
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 10) return toast.error("Enter a 10-digit mobile number");
    setLoading(true);
    try {
      const found = await findGuardiansByPhone(digits.slice(-10));
      setRows(found.map((g) => ({ guardian: g, children: [] })));
      if (!found.length) toast.info("No parent or guardian has this number");
    } catch (e) {
      toast.error(errorMessage(e, "Search failed"));
    } finally {
      setLoading(false);
    }
  };

  const invite = async (g: Guardian) => {
    setInviting(g.id);
    try {
      const r = await inviteGuardian(g.id);
      setRows((prev) => prev.map((x) => (x.guardian.id === g.id ? { ...x, guardian: { ...x.guardian, account_id: r.account_id } } : x)));
      toast.success(`Parent app invite sent to ${g.first_name}`);
    } catch (e) {
      toast.error(errorMessage(e, "Invite failed"));
    } finally {
      setInviting(null);
    }
  };

  const onApp = rows.filter((r) => r.guardian.account_id).length;
  const children = new Set(rows.flatMap((r) => r.children)).size;
  const feeContacts = rows.filter((r) => r.guardian.gets_fee_messages).length;
  const className = (c: SchoolClass) => text(c.name) || `Class ${c.grade_level}`;

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-8">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center shadow-sm">
            <Users className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Parents & Guardians</h1>
            <p className="text-gray-600 mt-1">Contacts for each class, and who is on the parent app</p>
          </div>
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {[
          { label: "Guardians", value: rows.length, icon: Users, bg: "bg-blue-50", fg: "text-blue-600" },
          { label: "Children", value: children, icon: Baby, bg: "bg-purple-50", fg: "text-purple-600" },
          { label: "On Parent App", value: onApp, icon: Smartphone, bg: "bg-emerald-50", fg: "text-emerald-600" },
          { label: "Fee Contacts", value: feeContacts, icon: UserCheck, bg: "bg-amber-50", fg: "text-amber-600" },
        ].map((c) => (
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

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
        <div className="flex flex-col lg:flex-row gap-4">
          <Select value={classId} onValueChange={(v) => { setClassId(v); const c: any = classes.find((x) => x.id === v); setSectionId(c?.sections?.[0] ? String(c.sections[0].id) : ""); }}>
            <SelectTrigger className="h-11 lg:w-48 border-gray-200 focus:border-primary">
              <SelectValue placeholder="Select class" />
            </SelectTrigger>
            <SelectContent>
              {classes.map((c) => (
                <SelectItem key={c.id} value={c.id}>{className(c)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={sectionId} onValueChange={setSectionId}>
            <SelectTrigger className="h-11 lg:w-40 border-gray-200 focus:border-primary">
              <SelectValue placeholder="Select section" />
            </SelectTrigger>
            <SelectContent>
              {sections.map((s) => (
                <SelectItem key={s.id} value={s.id}>Section {s.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <Input placeholder="Or find a parent by mobile number" value={phone} onChange={(e) => setPhone(e.target.value)} onKeyDown={(e) => e.key === "Enter" && searchPhone()} className="pl-10 border-gray-200 focus:border-primary focus:ring-primary/20 h-11 font-mono" />
          </div>
          <Button onClick={searchPhone} variant="outline" className="h-11 px-6 border-gray-200 hover:border-primary hover:text-primary transition-colors">
            Search
          </Button>
        </div>
      </motion.div>

      {flags.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-white rounded-xl shadow-sm border border-amber-200 overflow-hidden mb-6">
          <div className="flex items-center gap-3 px-6 py-4 border-b border-amber-100 bg-amber-50/60">
            <AlertTriangle className="w-5 h-5 text-amber-600" />
            <div>
              <div className="font-semibold text-gray-900">Possible same family ({flags.length})</div>
              <div className="text-sm text-gray-600">A file or an admission gave a phone already on record under another name. The child was not linked to that person; check and keep them apart or merge them.</div>
            </div>
          </div>
          <Table>
            <TableHeader>
              <TableRow className="border-b border-gray-100 bg-gray-50/50">
                <TableHead className="font-semibold text-gray-900 py-4">Child</TableHead>
                <TableHead className="font-semibold text-gray-900">New guardian</TableHead>
                <TableHead className="font-semibold text-gray-900">Already on record</TableHead>
                <TableHead className="font-semibold text-gray-900">Decide</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {flags.map((f) => (
                <TableRow key={f.id} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                  <TableCell className="py-4">
                    <div className="font-semibold text-gray-900">{f.student.name}</div>
                    <div className="text-sm text-gray-500">{f.student.admission_number} · {f.source === "admission" ? "Admission" : "Import"}</div>
                  </TableCell>
                  <TableCell>
                    <div className="text-gray-900">{f.guardian.name}</div>
                    {f.guardian.phones?.[0] && (
                      <div className="text-sm text-gray-700 flex items-center gap-1 font-mono"><Phone className="w-3 h-3" />{f.guardian.phones[0]}</div>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="text-gray-900">{f.other.name}</div>
                    <div className="text-sm text-gray-500">
                      {f.reason === "other_relation" ? "Same name and phone, another relation" : "Same phone, another name"} · {f.other.children} {f.other.children === 1 ? "child" : "children"}
                    </div>
                  </TableCell>
                  <TableCell>
                    {canManage ? (
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" disabled={settling === f.id} onClick={() => settle(f, "separate")} className="border-gray-200 hover:border-primary hover:text-primary">
                          Different people
                        </Button>
                        <Button size="sm" variant="outline" disabled={settling === f.id || f.guardian.signs_in} onClick={() => settle(f, "merge")} className="border-gray-200 hover:border-primary hover:text-primary">
                          Same person, merge
                        </Button>
                      </div>
                    ) : (
                      <span className="text-sm text-gray-400">Waiting for the office</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </motion.div>
      )}

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-b border-gray-100 bg-gray-50/50">
              <TableHead className="font-semibold text-gray-900 py-4">Guardian</TableHead>
              <TableHead className="font-semibold text-gray-900">Contact</TableHead>
              <TableHead className="font-semibold text-gray-900">Children</TableHead>
              <TableHead className="font-semibold text-gray-900">Parent App</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(({ guardian: g, children: kids }) => {
              const name = [g.first_name, g.last_name].filter(Boolean).join(" ");
              const elsewhere = (g as any).elsewhere === true;
              return (
                <TableRow key={g.id} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                  <TableCell className="py-4">
                    <div className="flex items-center gap-3">
                      <Avatar className="w-10 h-10 border-2 border-white shadow-sm">
                        <AvatarFallback className="bg-primary/10 text-primary font-medium">{name.split(" ").map((n) => n[0]).join("").slice(0, 2)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <div className="font-semibold text-gray-900">{name}</div>
                        <div className="text-sm text-gray-500">{RELATION[g.relation] || (elsewhere ? "In another school" : "Guardian")}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    {g.phones?.[0] && (
                      <div className="text-sm text-gray-700 flex items-center gap-1 font-mono">
                        <Phone className="w-3 h-3" />
                        {g.phones[0]}
                      </div>
                    )}
                    {g.email && (
                      <div className="text-sm text-gray-500 flex items-center gap-1">
                        <Mail className="w-3 h-3" />
                        {g.email}
                      </div>
                    )}
                    {elsewhere && <span className="text-sm text-gray-400">Hidden</span>}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {kids.length
                        ? kids.map((k) => (
                            <Badge key={k} variant="outline" className="bg-blue-50 border-blue-200 text-blue-700">{k}</Badge>
                          ))
                        : <span className="text-sm text-gray-500">{(g as any).children ? `${(g as any).children} linked` : "-"}</span>}
                    </div>
                  </TableCell>
                  <TableCell>
                    {g.account_id ? (
                      <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 border font-medium">Invited</Badge>
                    ) : canManage && !elsewhere ? (
                      <Button size="sm" variant="outline" disabled={inviting === g.id || (!g.phones?.length && !g.email)} onClick={() => invite(g)} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary">
                        <Send className="w-3 h-3" />
                        {inviting === g.id ? "Sending..." : "Invite"}
                      </Button>
                    ) : (
                      <span className="text-sm text-gray-400">Not yet</span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
            {!loading && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="text-center text-gray-500 py-12">No parents or guardians found</TableCell>
              </TableRow>
            )}
            {loading && (
              <TableRow>
                <TableCell colSpan={4} className="p-0"><DataLoader label="Loading parents" /></TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </motion.div>
    </div>
  );
}
