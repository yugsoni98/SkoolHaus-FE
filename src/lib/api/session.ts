/**
 * Who is signed in, what they may do and which school they're working in.
 *
 * The screens built before the new backend read permissions as a list of
 * {module_name, sub_modules: [{id, name}]} and a numeric role. legacyPermissions()
 * builds that shape from the new permission codes, so the sidebar and the
 * add, edit and delete buttons keep working unchanged until each screen moves over.
 */
import { ApiError, api, getSchoolId, listAll, setSchoolId } from "./client";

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

/** Old module name → [read code, manage code, the switchable module it needs]. */
const MODULES: Array<[string, string, string | null, string?]> = [
  ["Institute Management", "platform.school.read", "platform.school.manage"],
  ["Role Management", "access.role.read", "access.role.manage"],
  ["Academic Year", "academic.year.read", "academic.year.manage"],
  ["students", "people.student.read", "people.student.manage"],
  ["teachers", "people.staff.read", "people.staff.manage"],
  ["School Course", "academic.structure.read", "academic.structure.manage"],
  ["Section", "academic.structure.read", "academic.structure.manage"],
  ["Subject", "academic.subject.read", "academic.subject.manage"],
  ["exams", "exams.read", "exams.plan.manage", "exams"],
  ["finance", "fees.invoice.read", "fees.structure.manage", "fees"],
  ["reports", "fees.report.read", null, "fees"],
  ["timetable", "timetable.read", "timetable.manage", "timetable"],
  ["attendance", "attendance.read", "attendance.mark", "attendance"],
  ["settings", "platform.setting.read", "platform.setting.manage"],
];

export function legacyPermissions(p: MyPermissions, modulesOn: string[] = []): LegacyModule[] {
  const out: LegacyModule[] = [{ module_id: "dashboard", module_name: "dashboard", sub_modules: [{ id: 2, name: "View" }] }];
  for (const [name, read, manage, needs] of MODULES) {
    if (needs && !modulesOn.includes(needs)) continue;
    if (!can(p, read) && !(manage && can(p, manage))) continue;
    const subs = [{ id: 2, name: "View" }];
    if (manage && can(p, manage)) {
      subs.push({ id: 1, name: "Add" }, { id: 3, name: "Edit" }, { id: 4, name: "Delete" });
      if (name === "Academic Year") subs.push({ id: 17, name: "Set Current Academic Year" });
    }
    out.push({ module_id: name, module_name: name, sub_modules: subs });
  }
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
  const schools = await safe(() => listAll<School>("/platform/schools", {}, 500), [] as School[]);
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
  const activeYear = years.find((y) => y.status === "active") || null;
  return { me, permissions, schools, school, years, activeYear, modulesOn };
}

export function toLegacyUser(s: Session): LegacyUser {
  const name = [s.me.first_name, s.me.last_name].filter(Boolean).join(" ");
  const role = legacyRole(s.me, s.permissions);
  const needsYear = !!s.school && !s.activeYear && can(s.permissions, "academic.year.manage");
  return {
    id: s.me.account_id,
    username: name,
    name,
    role,
    permissions: legacyPermissions(s.permissions, s.modulesOn),
    acadmic_year_flag: needsYear ? 0 : 1,
    hasAcademicYear: !!s.activeYear,
    isFirstTimeLogin: false,
    session: s,
  };
}

/** Switch the school every later call works in. */
export function chooseSchool(id: string): void {
  setSchoolId(id);
}
