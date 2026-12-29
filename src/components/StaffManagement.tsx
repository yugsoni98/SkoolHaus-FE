import { useState, useEffect, useCallback } from "react";
import { motion } from "motion/react";
import { UserCheck, Plus, Search, Edit, MoreHorizontal, Briefcase, Users, Clock } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Badge } from "./ui/badge";
import { Card, CardContent } from "./ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { Label } from "./ui/label";
import { toast } from "sonner@2.0.3";
import { listStaff, addStaffMember, updateStaff, splitName, type StaffMember } from "../lib/api/people";
import { listRoles, type Role } from "../lib/api/access";
import { errorMessage } from "../lib/api/client";

interface StaffManagementProps {
  sub_modules?: { id: number; name: string }[];
}

const EMPLOYMENT = [
  { value: "permanent", label: "Permanent" },
  { value: "probation", label: "Probation" },
  { value: "contract", label: "Contract" },
  { value: "part_time", label: "Part time" },
  { value: "visiting", label: "Visiting" },
];

const emptyForm = {
  name: "",
  phone: "",
  email: "",
  designation: "",
  department: "",
  employmentType: "permanent",
  employeeCode: "",
  joinedOn: new Date().toISOString().slice(0, 10),
  roleId: "none",
};

export default function StaffManagement({ sub_modules = [] }: StaffManagementProps) {
  const canManage = sub_modules.some((s) => s.name.startsWith("Add"));
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [department, setDepartment] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [rows, r] = await Promise.all([listStaff(), canManage ? listRoles().catch(() => []) : Promise.resolve([])]);
      setStaff(rows as StaffMember[]);
      setRoles((r as Role[]).filter((x) => x.template_key !== "org_owner"));
    } catch (e) {
      toast.error(errorMessage(e, "Failed to load staff"));
    } finally {
      setLoading(false);
    }
  }, [canManage]);

  useEffect(() => { void load(); }, [load]);

  const departments = Array.from(new Set(staff.map((s) => s.department).filter(Boolean))) as string[];
  const filtered = staff.filter((s) => {
    const q = searchTerm.toLowerCase();
    const hit = !q || (s.name || "").toLowerCase().includes(q) || (s.employee_code || "").toLowerCase().includes(q) || s.designation.toLowerCase().includes(q);
    return hit && (department === "all" || s.department === department);
  });
  const teaching = staff.filter((s) => Array.isArray(s.can_teach) && s.can_teach.length > 0).length;
  const onProbation = staff.filter((s) => s.employment_type === "probation").length;

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = (s: StaffMember) => {
    setEditing(s);
    setForm({ ...emptyForm, name: s.name || "", designation: s.designation, department: s.department || "", employmentType: s.employment_type, employeeCode: s.employee_code || "", joinedOn: s.joined_on });
    setDialogOpen(true);
  };

  const save = async () => {
    if (!form.designation.trim()) return toast.error("Designation is required");
    setSaving(true);
    try {
      if (editing) {
        await updateStaff(editing.id, { designation: form.designation.trim(), department: form.department.trim() || null, employment_type: form.employmentType });
        toast.success("Staff member updated");
      } else {
        if (!form.name.trim()) return toast.error("Name is required");
        if (!form.phone.trim() && !form.email.trim()) return toast.error("Add a phone number or email, so they can sign in");
        await addStaffMember({
          ...splitName(form.name),
          phone: form.phone.trim() || null,
          email: form.email.trim() || null,
          role_id: form.roleId === "none" ? null : form.roleId,
          designation: form.designation.trim(),
          department: form.department.trim() || null,
          joined_on: form.joinedOn,
          employment_type: form.employmentType as "permanent",
          employee_code: form.employeeCode.trim() || null,
        });
        toast.success("Staff member added, and a sign-in invite was sent");
      }
      setDialogOpen(false);
      void load();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to save staff member"));
    } finally {
      setSaving(false);
    }
  };

  const set = (k: keyof typeof emptyForm, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const typeLabel = (v: string) => EMPLOYMENT.find((e) => e.value === v)?.label || v;

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-8">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center shadow-sm">
            <UserCheck className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Staff Management</h1>
            <p className="text-gray-600 mt-1">Teachers and other staff of this school</p>
          </div>
        </div>
        {canManage && (
          <Button onClick={openAdd} className="flex items-center gap-2 bg-primary hover:bg-primary/90 transition-colors">
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Add Staff</span>
          </Button>
        )}
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {[
          { label: "Total Staff", value: staff.length, icon: Users, tone: "bg-blue-50 text-blue-600" },
          { label: "Teaching", value: teaching, icon: UserCheck, tone: "bg-emerald-50 text-emerald-600" },
          { label: "Departments", value: departments.length, icon: Briefcase, tone: "bg-purple-50 text-purple-600" },
          { label: "On Probation", value: onProbation, icon: Clock, tone: "bg-amber-50 text-amber-600" },
        ].map((c) => (
          <Card key={c.label} className="border-gray-200 hover:shadow-md transition-shadow">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">{c.label}</p>
                  <p className="text-2xl font-semibold text-gray-900 mt-2">{c.value}</p>
                </div>
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${c.tone.split(" ")[0]}`}>
                  <c.icon className={`w-6 h-6 ${c.tone.split(" ")[1]}`} />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <Input placeholder="Search by name, employee code or designation" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-10 border-gray-200 focus:border-primary focus:ring-primary/20 h-11" />
          </div>
          <Select value={department} onValueChange={setDepartment}>
            <SelectTrigger className="h-11 lg:w-56 border-gray-200 focus:border-primary">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Departments</SelectItem>
              {departments.map((d) => (
                <SelectItem key={d} value={d}>{d}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-b border-gray-100 bg-gray-50/50">
              <TableHead className="font-semibold text-gray-900 py-4">Staff Member</TableHead>
              <TableHead className="font-semibold text-gray-900">Employee Code</TableHead>
              <TableHead className="font-semibold text-gray-900">Department</TableHead>
              <TableHead className="font-semibold text-gray-900">Type</TableHead>
              <TableHead className="font-semibold text-gray-900">Joined</TableHead>
              {canManage && <TableHead className="font-semibold text-gray-900">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((s) => (
              <TableRow key={s.id} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                <TableCell className="py-4">
                  <div className="flex items-center gap-3">
                    <Avatar className="w-10 h-10 border-2 border-white shadow-sm">
                      <AvatarFallback className="bg-primary/10 text-primary font-medium">
                        {(s.name || "?").split(" ").map((n) => n[0]).join("").slice(0, 2)}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <div className="font-semibold text-gray-900">{s.name || "Unnamed"}</div>
                      <div className="text-sm text-gray-500">{s.designation}</div>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  {s.employee_code ? <span className="font-mono text-sm bg-gray-100 px-2 py-1 rounded-md">{s.employee_code}</span> : <span className="text-gray-400">-</span>}
                </TableCell>
                <TableCell>
                  {s.department ? <Badge variant="outline" className="bg-blue-50 border-blue-200 text-blue-700">{s.department}</Badge> : <span className="text-gray-400">-</span>}
                </TableCell>
                <TableCell>
                  <Badge className={`border font-medium ${s.employment_type === "probation" ? "bg-amber-50 text-amber-700 border-amber-200" : "bg-emerald-50 text-emerald-700 border-emerald-200"}`}>{typeLabel(s.employment_type)}</Badge>
                </TableCell>
                <TableCell className="font-medium text-gray-900">{new Date(s.joined_on).toLocaleDateString("en-IN")}</TableCell>
                {canManage && (
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0 hover:bg-gray-100">
                          <MoreHorizontal className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-40">
                        <DropdownMenuItem onClick={() => openEdit(s)} className="flex items-center gap-2">
                          <Edit className="w-4 h-4" />
                          Edit
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                )}
              </TableRow>
            ))}
            {!loading && filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-gray-500 py-12">No staff found</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </motion.div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <UserCheck className="w-5 h-5 text-primary" />
              </div>
              {editing ? "Edit Staff Member" : "Add Staff Member"}
            </DialogTitle>
            <DialogDescription>
              {editing ? "Update their role in this school" : "They get a sign-in invite on the phone or email you give"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            {!editing && (
              <>
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-gray-700">Full Name *</Label>
                  <Input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g., Priya Mehta" className="h-11 border-gray-200 focus:border-primary" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-gray-700">Phone</Label>
                    <Input value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="98290 41111" className="h-11 border-gray-200 focus:border-primary font-mono" />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-gray-700">Email</Label>
                    <Input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="name@school.in" className="h-11 border-gray-200 focus:border-primary" />
                  </div>
                </div>
              </>
            )}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Designation *</Label>
                <Input value={form.designation} onChange={(e) => set("designation", e.target.value)} placeholder="e.g., PGT Physics" className="h-11 border-gray-200 focus:border-primary" />
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Department</Label>
                <Input value={form.department} onChange={(e) => set("department", e.target.value)} placeholder="e.g., Science" className="h-11 border-gray-200 focus:border-primary" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Employment Type</Label>
                <Select value={form.employmentType} onValueChange={(v) => set("employmentType", v)}>
                  <SelectTrigger className="h-11 border-gray-200 focus:border-primary">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EMPLOYMENT.map((e) => (
                      <SelectItem key={e.value} value={e.value}>{e.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {!editing && (
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-gray-700">Joined On *</Label>
                  <Input type="date" value={form.joinedOn} onChange={(e) => set("joinedOn", e.target.value)} className="h-11 border-gray-200 focus:border-primary" />
                </div>
              )}
            </div>
            {!editing && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-gray-700">Employee Code</Label>
                  <Input value={form.employeeCode} onChange={(e) => set("employeeCode", e.target.value)} placeholder="e.g., T-014" className="h-11 border-gray-200 focus:border-primary font-mono" />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-gray-700">Role</Label>
                  <Select value={form.roleId} onValueChange={(v) => set("roleId", v)}>
                    <SelectTrigger className="h-11 border-gray-200 focus:border-primary">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No role yet</SelectItem>
                      {roles.map((r) => (
                        <SelectItem key={r.id} value={r.id}>{(r.name as any)?.en || r.template_key || "Role"}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
            <div className="flex gap-3 pt-4">
              <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" onClick={save} disabled={saving}>
                {saving ? "Saving..." : editing ? "Save Changes" : "Add Staff"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
