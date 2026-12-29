/** Roles, the permission codes they hold, and who holds them. */
import { api } from "./client";
import type { Named } from "./academic";

export interface Role {
  id: string;
  name: Named;
  template_key: string | null;
  system: boolean;
  mfa_required: boolean;
  codes: string[];
}

export interface PermissionDef {
  code: string;
  module_key: string;
  description: string;
  sensitive: boolean;
}

export interface Assignment {
  id: string;
  account_id: string;
  role_id: string;
  scope_type: string;
  school_ids: string[];
  valid_from: string;
  valid_until: string | null;
}

export function listRoles(): Promise<Role[]> {
  return api.get<Role[]>("/access/roles", undefined, { school: false });
}

export function createRole(body: { name: Named; codes: string[]; mfa_required?: boolean }): Promise<Role> {
  return api.post<Role>("/access/roles", body, { school: false });
}

export function updateRole(id: string, body: { name?: Named; codes?: string[] }): Promise<Role> {
  return api.patch<Role>(`/access/roles/${id}`, body, { school: false });
}

export function deleteRole(id: string): Promise<{ ok: boolean }> {
  return api.del(`/access/roles/${id}`, { school: false });
}

export function listPermissions(): Promise<PermissionDef[]> {
  return api.get<PermissionDef[]>("/access/permissions", undefined, { school: false });
}

export function listAssignments(accountId?: string): Promise<Assignment[]> {
  return api.get<Assignment[]>("/access/assignments", { account_id: accountId }, { school: false });
}

export function assignRole(body: { account_id: string; role_id: string; scope_type: "organisation" | "schools" | "sections" | "children" | "self"; school_ids?: string[] }): Promise<Assignment> {
  return api.post<Assignment>("/access/assignments", body, { school: false });
}

export function removeAssignment(id: string): Promise<{ ok: boolean }> {
  return api.del(`/access/assignments/${id}`, { school: false });
}
