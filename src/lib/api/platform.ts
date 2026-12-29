/** Schools in the organisation and the modules switched on for each. */
import { api, listAll } from "./client";
import type { Named } from "./academic";
import type { School } from "./session";

export interface Address {
  lines?: string[];
  city?: string | null;
  district?: string | null;
  state?: string | null;
  pin?: string | null;
}

export interface SchoolDetail extends School {
  short_name: Named;
  address: Address;
  medium: string[];
  timezone: string;
  working_days: number[];
  saturdays_off: number[];
  branding: { logo_key?: string | null; icon_key?: string | null; primary?: string | null; accent?: string | null };
  custom: Record<string, unknown>;
}

export interface ModuleInfo {
  key: string;
  name: Named;
  version: string;
  kind: "core" | "switchable" | string;
}

export function listSchools(): Promise<School[]> {
  return listAll<School>("/platform/schools", {}, 500);
}

export function getSchool(id: string): Promise<SchoolDetail> {
  return api.get<SchoolDetail>(`/platform/schools/${id}`, undefined, { school: id });
}

export function createSchool(body: { name: Named; code: string }): Promise<SchoolDetail> {
  return api.post<SchoolDetail>("/platform/schools", body, { school: false });
}

export function updateSchool(id: string, body: Partial<Pick<SchoolDetail, "name" | "short_name" | "address" | "udise_code" | "medium" | "timezone" | "working_days" | "saturdays_off">>): Promise<SchoolDetail> {
  return api.patch<SchoolDetail>(`/platform/schools/${id}`, body, { school: id });
}

/** Every module the product has; the switchable ones can be turned on per school. */
export async function allModules(): Promise<ModuleInfo[]> {
  return (await api.get<{ items: ModuleInfo[] }>("/system/modules", undefined, { school: false })).items || [];
}

/** The modules on for one school, the core ones included. */
export async function schoolModules(schoolId: string): Promise<ModuleInfo[]> {
  return (await api.get<{ items: ModuleInfo[] }>("/me/modules", undefined, { school: schoolId })).items || [];
}

export function switchModule(schoolId: string, key: string, enabled: boolean): Promise<unknown> {
  return api.put(`/platform/schools/${schoolId}/modules/${key}`, { enabled }, { school: schoolId });
}

export function addressText(a: Address | null | undefined): string {
  if (!a) return "";
  return [...(a.lines || []), a.city, a.district, a.state, a.pin].filter(Boolean).join(", ");
}

export interface CustomFieldDef {
  id: string;
  entity: string;
  key: string;
  label: Named;
  field_type: string;
  [key: string]: unknown;
}

/** The institute form's contact fields, kept as the school's own custom fields. */
const SCHOOL_CONTACT_FIELDS: Array<{ key: string; label: string; field_type: string }> = [
  { key: "phone", label: "Phone", field_type: "phone" },
  { key: "email", label: "Email", field_type: "email" },
  { key: "website", label: "Website", field_type: "text" },
  { key: "established_year", label: "Established year", field_type: "number" },
];

/**
 * Make sure the school has the contact fields the institute form collects. They are
 * organisation-wide, so only someone with organisation-wide access can add them; for
 * anyone else this returns the keys that already exist.
 */
export async function ensureSchoolContactFields(): Promise<string[]> {
  const have = new Set(
    ((await api.get<{ items: CustomFieldDef[] }>("/platform/custom-fields", { entity: "school" }, { school: false })).items || []).map((d) => d.key),
  );
  for (const [i, f] of SCHOOL_CONTACT_FIELDS.entries()) {
    if (have.has(f.key)) continue;
    try {
      await api.post("/platform/custom-fields", {
        entity: "school",
        key: f.key,
        label: { en: f.label },
        field_type: f.field_type,
        required: false,
        position: 100 + i,
      }, { school: false });
      have.add(f.key);
    } catch {
      // No organisation-wide access: leave this field out
    }
  }
  return Array.from(have);
}

export function updateSchoolCustom(id: string, custom: Record<string, unknown>): Promise<SchoolDetail> {
  return api.patch<SchoolDetail>(`/platform/schools/${id}`, { custom }, { school: id });
}
