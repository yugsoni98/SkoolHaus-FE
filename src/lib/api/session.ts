/**
 * Who is signed in, what they may do and which school they're working in.
 *
 * The screens built before the new backend read permissions as a list of
 * {module_name, sub_modules: [{id, name}]} and a numeric role. legacyPermissions()
 * builds that shape from the new permission codes, so the sidebar and the
 * add, edit and delete buttons keep working unchanged until each screen moves over.
 */
import { ApiError, api, getSchoolId, listAll, setSchoolId } from "./client";
import { myHome, type MyHome } from "./portal";

export interface Me {
  account_id: string;
  org_id: string;
  kind: string;
  first_name: string;
  last_name: string | null;
  preferred_language: string;
  mfa_enabled: boolean;
  supported_by: string | null;
}

export interface MyPermissions {
  /** Permission code → its scope, such as {"org": true} or {"schools": [...]}. */
  codes: Record<string, Record<string, unknown>>;
  roles: string[];
}

export interface School {
  id: string;
  name: Record<string, string>;
  code: string;
  udise_code: string | null;
  board_affiliations: unknown[];
  status: string;
}

export interface AcademicYear {
  id: string;
  school_id: string;
  name: string;
  status: string;
  start_date: string;
  end_date: string;
}

export interface LegacyModule {
  module_id: string;
  module_name: string;
  sub_modules: { id: number; name: string }[];
}

export interface Session {
  me: Me;
  permissions: MyPermissions;
  schools: School[];
  school: School | null;
  years: AcademicYear[];
  activeYear: AcademicYear | null;
  modulesOn: string[];
  /** Their own children (a parent or a student) and their own teaching, from /me/home. */
  home: MyHome | null;
}

/** The User shape App.tsx and the existing screens expect. */
export interface LegacyUser {
  id: string;
  username: string;
  name: string;
  role: number;
  permissions: LegacyModule[];
  acadmic_year_flag: number;
  hasAcademicYear: boolean;
  isFirstTimeLogin: boolean;
  session: Session;
}

const can = (p: MyPermissions, code: string) => Object.prototype.hasOwnProperty.call(p.codes, code);

/** The code reaches a whole school or the organisation, not only the sections someone teaches. */
const wide = (p: MyPermissions, code: string) => {
  const sc = p.codes[code] as { organisation?: boolean; schools?: unknown[] } | undefined;
  return !!sc && (!!sc.organisation || (Array.isArray(sc.schools) && sc.schools.length > 0));
};

let current: Session | null = null;

/** The account signed in, or null; things kept on the device are kept per account. */
export function signedInAccount(): string | null {
  return current?.me.account_id ?? null;
}

/** Whether the person signed in holds a permission code (schoolWide: for the whole school). */
export function canDo(code: string, schoolWide = false): boolean {
  if (!current) return false;
  return schoolWide ? wide(current.permissions, code) : can(current.permissions, code);
}

/**
 * Old module name, the new read and manage codes, the switchable module it needs, and the
 * old sub-module ids and nouns for add, view, edit and delete. The screens check these ids
 * or names, so they are kept exactly as the old backend sent them.
 */
const MODULES: Array<{
  name: string;
  read: string;
  manage: string | null;
  needs?: string;
  /** Lists a whole school's records, so section-scoped teachers don't get it. */
  school?: boolean;
  ids?: [number, number, number, number];
  noun?: string;
}> = [
  { name: "Institute Management", read: "platform.school.read", manage: "platform.school.manage", ids: [1, 2, 3, 4], noun: "Institute" },
  { name: "Role Management", read: "access.role.read", manage: "access.role.manage", ids: [5, 6, 7, 8], noun: "Role" },
  { name: "Academic Year", read: "academic.year.read", manage: "academic.year.manage", ids: [13, 14, 15, 16], noun: "Academic Year" },
  { name: "School Course", read: "academic.structure.read", manage: "academic.structure.manage", ids: [18, 19, 20, 21], noun: "Course" },
  { name: "Section", read: "academic.structure.read", manage: "academic.structure.manage", ids: [22, 23, 24, 25], noun: "Section" },
  { name: "Subject", read: "academic.subject.read", manage: "academic.subject.manage", noun: "Subject" },
  { name: "students", read: "people.student.read", manage: "people.student.manage", noun: "Student" },
  { name: "teachers", read: "people.staff.read", manage: "people.staff.manage", noun: "Staff" },
  { name: "guardians", read: "people.guardian.read", manage: "people.guardian.manage", noun: "Guardian" },
  { name: "admissions", read: "admissions.application.read", manage: "admissions.application.manage", noun: "Application" },
  { name: "exams", read: "exams.read", manage: "exams.plan.manage", needs: "exams", noun: "Exam" },
  { name: "finance", school: true, read: "fees.invoice.read", manage: "fees.structure.manage", needs: "fees", noun: "Fee" },
  { name: "reports", school: true, read: "fees.report.read", manage: null, needs: "fees", noun: "Report" },
  { name: "timetable", read: "timetable.read", manage: "timetable.manage", needs: "timetable", noun: "Timetable" },
  { name: "attendance", read: "attendance.read", manage: "attendance.mark", needs: "attendance", noun: "Attendance" },
  { name: "messages", school: true, read: "comms.notice.read", manage: "comms.notice.publish", needs: "comms", noun: "Notice" },
  { name: "compliance", school: true, read: "people.export", manage: "people.privacy.manage", noun: "Compliance" },
  { name: "audit", read: "audit.event.read", manage: null, noun: "Audit Log" },
  { name: "settings", read: "platform.setting.read", manage: "platform.setting.manage", noun: "Setting" },
];

export function legacyPermissions(p: MyPermissions, modulesOn: string[] = []): LegacyModule[] {
  const out: LegacyModule[] = [{ module_id: "dashboard", module_name: "dashboard", sub_modules: [{ id: 0, name: "View" }] }];
  for (const m of MODULES) {
    if (m.needs && !modulesOn.includes(m.needs)) continue;
    const manage = !!m.manage && can(p, m.manage);
    if (!can(p, m.read) && !manage) continue;
    if (m.school && !wide(p, m.read) && !(m.manage && wide(p, m.manage))) continue;
    const [add, view, edit, del] = m.ids || [0, 0, 0, 0];
    const noun = m.noun || m.name;
    const subs = [{ id: view, name: `View ${noun}` }];
    if (manage) {
      subs.push({ id: add, name: `Add ${noun}` }, { id: edit, name: `Edit ${noun}` }, { id: del, name: `Delete ${noun}` });
      if (m.name === "Academic Year") subs.push({ id: 17, name: "Set Current Academic Year" });
    }
    out.push({ module_id: m.name, module_name: m.name, sub_modules: subs.filter((x) => x.id || !m.ids) });
  }
  // Everyone can read the notices sent to them
  if (modulesOn.includes("comms")) out.push({ module_id: "inbox", module_name: "inbox", sub_modules: [{ id: 0, name: "View Notice" }] });
  return out;
}

/** The old numeric role: 1 owner of the whole trust, 2 school admin, 3 teacher, 4 parent or student. */
export function legacyRole(me: Me, p: MyPermissions): number {
  if (me.kind !== "staff") return 4;
  if (p.roles.includes("org_owner")) return 1;
  if (can(p, "platform.school.manage") || can(p, "academic.year.manage")) return 2;
  if (can(p, "attendance.mark") || can(p, "exams.marks.enter")) return 3;
  return 4;
}

export function schoolName(s: School | null, lang = "en"): string {
  if (!s) return "";
  return s.name?.[lang] || s.name?.en || Object.values(s.name || {})[0] || s.code;
}

async function safe<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ApiError && (e.status === 403 || e.status === 404)) return fallback;
    throw e;
  }
}

export async function loadSession(): Promise<Session> {
  const [me, permissions] = await Promise.all([
    api.get<Me>("/me", undefined, { school: false }),
    api.get<MyPermissions>("/me/permissions", undefined, { school: false }),
  ]);
  const schools = me.kind === "staff" ? await safe(() => listAll<School>("/platform/schools", {}, 500), [] as School[]) : [];
  const remembered = getSchoolId();
  const school = schools.find((s) => s.id === remembered) || schools[0] || null;
  if ((school?.id ?? null) !== remembered) setSchoolId(school?.id ?? null);
  let years: AcademicYear[] = [];
  let modulesOn: string[] = [];
  if (school) {
    years = await safe(
      async () => (await api.get<{ items: AcademicYear[] } | AcademicYear[]>("/academic/years", { school_id: school.id })),
      [] as AcademicYear[],
    ).then((r) => (Array.isArray(r) ? r : r.items || []));
    modulesOn = await safe(
      async () => {
        const m = await api.get<{ items: Array<{ key: string }> }>("/me/modules");
        return (m?.items || []).map((x) => x.key);
      },
      [] as string[],
    );
  }
  if (me.kind !== "staff") {
    // Parents and students work without a school header; their notices come from /me
    const inbox = await safe(async () => { await api.get("/me/notices", undefined, { school: false }); return true; }, false);
    if (inbox) modulesOn = ["comms"];
  }
  const activeYear = years.find((y) => y.status === "active") || null;
  const home = await safe(() => myHome(), null as MyHome | null);
  return { me, permissions, schools, school, years, activeYear, modulesOn, home };
}

export function toLegacyUser(s: Session): LegacyUser {
  current = s;
  const name = [s.me.first_name, s.me.last_name].filter(Boolean).join(" ");
  const role = legacyRole(s.me, s.permissions);
  const needsYear = !!s.school && !s.activeYear && can(s.permissions, "academic.year.manage");
  return {
    id: s.me.account_id,
    username: name,
    name,
    role,
    permissions: portalPermissions(s),
    acadmic_year_flag: needsYear ? 0 : 1,
    hasAcademicYear: !!s.activeYear,
    isFirstTimeLogin: false,
    session: s,
  };
}

/**
 * The modules a person sees. Staff get what their roles allow; a parent or student gets
 * their own school (fees, attendance, timetable, results). Staff who are also parents get
 * "My Children", and anyone who teaches gets "My Day".
 */
export function portalPermissions(s: Session): LegacyModule[] {
  const staff = s.me.kind === "staff";
  const out = legacyPermissions(staff ? s.permissions : ({ codes: {}, roles: [] } as MyPermissions), s.modulesOn);
  const view = (name: string): LegacyModule => ({ module_id: name, module_name: name, sub_modules: [{ id: 0, name: "View" }] });
  const hasChildren = !!s.home?.family?.children?.length;
  if (s.home?.teaching) out.splice(1, 0, view("my_day"));
  if (!staff) {
    if (!out.some((m) => m.module_name === "inbox")) out.push({ module_id: "inbox", module_name: "inbox", sub_modules: [{ id: 0, name: "View Notice" }] });
    out.splice(1, 0, view("my_fees"), view("my_attendance"), view("my_timetable"), view("my_results"));
  } else if (hasChildren) {
    out.push(view("my_children"));
  }
  return out;
}

/** Switch the school every later call works in. */
export function chooseSchool(id: string): void {
  setSchoolId(id);
}
