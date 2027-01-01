/**
 * The SkoolHaus team's console (/api/v1/platform-ops). Operators sign in separately from
 * schools: their token is kept in memory only, never sent to school routes, and school
 * tokens never work here.
 */
import { ApiError, type ApiErrorBody, apiRoot } from "./client";

let opsToken: string | null = null;
let opsExpiresAt = 0;
const listeners = new Set<() => void>();

export function opsSignedIn(): boolean {
  return !!opsToken && Date.now() < opsExpiresAt;
}

export function onOpsSignedOut(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function opsSignOut(): void {
  opsToken = null;
  opsExpiresAt = 0;
  listeners.forEach((fn) => fn());
}

async function call<T>(method: string, path: string, body?: unknown, query?: Record<string, string | undefined>): Promise<T> {
  const url = new URL(`${apiRoot()}/platform-ops${path}`, typeof window !== "undefined" ? window.location.origin : "http://localhost");
  for (const [k, v] of Object.entries(query || {})) if (v) url.searchParams.set(k, v);
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (opsToken) headers.Authorization = `Bearer ${opsToken}`;
  const res = await fetch(url.toString(), { method, headers, body: body === undefined ? undefined : JSON.stringify(body), credentials: "omit" });
  if (!res.ok) {
    let err: ApiErrorBody = { code: `http_${res.status}`, message: res.statusText || "Request failed" };
    try {
      const data = await res.json();
      if (data?.error) err = data.error;
    } catch {
      /* not JSON */
    }
    if (res.status === 401 && path !== "/auth/login") opsSignOut();
    throw new ApiError(res.status, err);
  }
  return (await res.json()) as T;
}

export async function opsSignIn(email: string, password: string, code: string): Promise<void> {
  const r = await call<{ access_token: string; expires_in: number }>("POST", "/auth/login", {
    email: email.trim(),
    password,
    code: code.replace(/\s+/g, ""),
  });
  opsToken = r.access_token;
  opsExpiresAt = Date.now() + r.expires_in * 1000;
}

export interface Operator {
  id: string;
  email: string;
  name: string;
}

export type TenantStatus = "active" | "suspended" | "offboarded";

export interface Tenant {
  org_id: string;
  name: Record<string, string>;
  kind: string;
  status: TenantStatus;
  status_reason: string | null;
  status_changed_at: string | null;
  owner_contact: string | null;
  created_at: string | null;
}

export interface TenantDetail extends Tenant {
  schools: { id: string; name: Record<string, string>; code: string; udise_code: string | null; modules: string[] }[];
  switchable_modules: string[];
  owners: { account_id: string; name: string; status: string; logins: { kind: string; identifier: string }[] }[];
  allow_support_access: boolean | null;
}

export interface OpsEvent {
  id: string;
  at: string;
  operator: string;
  action: string;
  org_id: string | null;
  target_type: string | null;
  target_id: string | null;
  details: Record<string, unknown>;
  ip: string | null;
}

export interface NewSchool {
  name: string;
  code: string;
  udise_code?: string | null;
}

export const opsMe = () => call<Operator>("GET", "/me");
export const listTenants = async (status?: TenantStatus, q?: string) =>
  (await call<{ items: Tenant[] }>("GET", "/organisations", undefined, { status, q })).items;
export const tenantDetail = (orgId: string) => call<TenantDetail>("GET", `/organisations/${orgId}`);
export const onboard = (body: {
  name: string;
  kind: "single_school" | "trust";
  schools: NewSchool[];
  owner: { first_name: string; last_name?: string | null; email?: string | null; phone?: string | null };
  modules: string[];
}) => call<{ org_id: string; schools: string[] }>("POST", "/organisations", body);
export const addSchool = (orgId: string, body: NewSchool & { modules: string[] }) =>
  call<{ school_id: string }>("POST", `/organisations/${orgId}/schools`, body);
export const setSchoolModule = (orgId: string, schoolId: string, key: string, enabled: boolean) =>
  call<{ enabled: boolean }>("PUT", `/organisations/${orgId}/schools/${schoolId}/modules/${key}`, { enabled });
export const changeStatus = (orgId: string, move: "suspend" | "reactivate" | "offboard", reason: string, confirmName?: string) =>
  call<Tenant & { signed_out: number }>("POST", `/organisations/${orgId}/${move}`, { reason, confirm_name: confirmName || null });
export const resendOwnerInvite = (orgId: string, accountId: string) =>
  call<{ ok: boolean }>("POST", `/organisations/${orgId}/owners/${accountId}/invite`, {});
export const opsEvents = async (orgId?: string) =>
  (await call<{ items: OpsEvent[] }>("GET", "/events", undefined, { org_id: orgId, limit: "100" })).items;

/** A sign-in event that belongs to no school: a failed sign-in for someone unknown, or the
 * team's own sign-ins. People show only as keyed hashes. */
export interface SecurityEvent {
  id: string;
  at: string;
  kind: string;
  subject_hash: string | null;
  ip: string | null;
  user_agent: string | null;
  request_id: string | null;
  detail: Record<string, unknown>;
}

export const securityLog = (kind?: string, cursor?: string | null) =>
  call<{ items: SecurityEvent[]; next_cursor: string | null }>("GET", "/security-log", undefined, {
    kind: kind || undefined,
    cursor: cursor || undefined,
    limit: "100",
  });

export type FailedJobState = "open" | "retried" | "dismissed" | "all";

export interface FailedJob {
  id: string;
  task: string;
  event: string | null;
  event_id: string | null;
  org_id: string | null;
  org_name: Record<string, string> | null;
  error: string;
  failed_at: string;
  retried_at: string | null;
  dismissed_at: string | null;
  handled_by: string | null;
  note: string | null;
  state: "open" | "retried" | "dismissed";
  can_retry: boolean;
}

/** Background jobs that failed every retry, newest first, with how many are still open. */
export const failedJobs = (state: FailedJobState = "open") =>
  call<{ items: FailedJob[]; open: number }>("GET", "/failed-jobs", undefined, { state });
export const retryFailedJob = (id: string, note?: string) =>
  call<{ id: string; state: string }>("POST", `/failed-jobs/${id}/retry`, { note: note || null });
export const dismissFailedJob = (id: string, note: string) =>
  call<{ id: string; state: string }>("POST", `/failed-jobs/${id}/dismiss`, { note });

/** Every switchable module the product has, for the onboarding form. */
export async function switchableModules(): Promise<{ key: string; name: Record<string, string> }[]> {
  const res = await fetch(`${apiRoot()}/system/modules`, { credentials: "omit" });
  if (!res.ok) return [];
  const data = (await res.json()) as { items: { key: string; kind: string; name: Record<string, string> }[] };
  return (data.items || []).filter((m) => m.kind === "switchable");
}
