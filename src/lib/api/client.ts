/**
 * One client for the SkoolHaus API (/api/v1).
 *
 * - The access token lives in memory only. The refresh token is an HttpOnly cookie that the
 *   browser sends to /api/v1/auth, so a page reload signs back in with refreshSession().
 * - Every call sends X-SkoolHaus-Client: web, which the backend needs for refresh and logout.
 * - X-School-Id tells the backend which school the user is working in. It is remembered
 *   between visits and can be turned off for a single call with { school: false }.
 * - On a 401 the client refreshes once and repeats the call; if that fails it signs out.
 * - Errors arrive as {"error": {code, message, details, request_id}} and are thrown as ApiError.
 */

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: Record<string, unknown> | null;
  request_id?: string | null;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: Record<string, unknown>;
  readonly requestId: string | null;

  constructor(status: number, body: ApiErrorBody) {
    super(body.message || "Something went wrong");
    this.name = "ApiError";
    this.status = status;
    this.code = body.code || "error";
    this.details = (body.details as Record<string, unknown>) || {};
    this.requestId = body.request_id ?? null;
  }
}

type Query = Record<string, string | number | boolean | null | undefined | Array<string | number>>;

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Query;
  /** A school id for X-School-Id, false to send none, or leave out for the remembered one. */
  school?: string | false;
  /** Leave out the access token (sign-in calls). */
  auth?: boolean;
  /** Return the Response itself, for files such as PDFs and CSVs. */
  raw?: boolean;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

const SCHOOL_KEY = "skoolhaus.schoolId";

let accessToken: string | null = null;
let accessExpiresAt = 0;
let refreshing: Promise<boolean> | null = null;
const signedOutListeners = new Set<() => void>();

export function apiRoot(): string {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env || {};
  const origin = (env.VITE_API_BASE_URL || "").replace(/\/+$/, "");
  return `${origin}/api/v1`;
}

export function setAccessToken(token: string | null, expiresIn?: number | null): void {
  accessToken = token;
  accessExpiresAt = token && expiresIn ? Date.now() + expiresIn * 1000 : 0;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function getSchoolId(): string | null {
  try {
    // Carry over the school picked before the app was renamed
    const old = localStorage.getItem("classhive.schoolId");
    if (old) {
      if (!localStorage.getItem(SCHOOL_KEY)) localStorage.setItem(SCHOOL_KEY, old);
      localStorage.removeItem("classhive.schoolId");
    }
    return localStorage.getItem(SCHOOL_KEY);
  } catch {
    return null;
  }
}

export function setSchoolId(id: string | null): void {
  try {
    if (id) localStorage.setItem(SCHOOL_KEY, id);
    else localStorage.removeItem(SCHOOL_KEY);
  } catch {
    /* storage may be off in private windows */
  }
  try {
    window.dispatchEvent(new CustomEvent("skoolhaus:school-changed", { detail: id }));
  } catch {
    /* no window in tests */
  }
}

/** Called when the session ends: a failed refresh or a sign-out. */
export function onSignedOut(listener: () => void): () => void {
  signedOutListeners.add(listener);
  return () => signedOutListeners.delete(listener);
}

export function endSession(): void {
  setAccessToken(null);
  signedOutListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      /* a listener's failure must not stop the others */
    }
  });
}

function buildUrl(path: string, query?: Query): string {
  const url = /^https?:\/\//.test(path) ? path : `${apiRoot()}${path.startsWith("/") ? "" : "/"}${path}`;
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) value.forEach((v) => params.append(key, String(v)));
    else params.append(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${url}${url.includes("?") ? "&" : "?"}${qs}` : url;
}

async function readError(res: Response): Promise<ApiError> {
  let body: ApiErrorBody = { code: `http_${res.status}`, message: res.statusText || "Request failed" };
  try {
    const data = await res.json();
    if (data && typeof data === "object" && data.error) body = data.error as ApiErrorBody;
    else if (data && typeof data === "object" && typeof data.detail === "string")
      body = { code: `http_${res.status}`, message: data.detail };
  } catch {
    /* not JSON */
  }
  return new ApiError(res.status, body);
}

/** Get a new access token from the refresh cookie. Several callers share one request. */
export function refreshSession(): Promise<boolean> {
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const res = await fetch(buildUrl("/auth/refresh"), {
          method: "POST",
          credentials: "include",
          headers: { Accept: "application/json", "X-SkoolHaus-Client": "web" },
        });
        if (!res.ok) {
          setAccessToken(null);
          return false;
        }
        const data = await res.json();
        if (data?.status === "signed_in" && data.access_token) {
          setAccessToken(data.access_token, data.expires_in);
          return true;
        }
        setAccessToken(null);
        return false;
      } catch {
        return false;
      } finally {
        setTimeout(() => {
          refreshing = null;
        }, 0);
      }
    })();
  }
  return refreshing;
}

function isBodyInit(body: unknown): body is BodyInit {
  return (
    typeof body === "string" ||
    (typeof FormData !== "undefined" && body instanceof FormData) ||
    (typeof Blob !== "undefined" && body instanceof Blob) ||
    (typeof URLSearchParams !== "undefined" && body instanceof URLSearchParams) ||
    body instanceof ArrayBuffer
  );
}

async function send(path: string, opts: RequestOptions): Promise<Response> {
  const headers = new Headers(opts.headers || {});
  headers.set("Accept", headers.get("Accept") || "application/json");
  headers.set("X-SkoolHaus-Client", "web");
  if (opts.auth !== false && accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  const school = opts.school === undefined ? getSchoolId() : opts.school;
  if (school) headers.set("X-School-Id", school);
  let body: BodyInit | undefined;
  if (opts.body !== undefined && opts.body !== null) {
    if (isBodyInit(opts.body)) body = opts.body;
    else {
      headers.set("Content-Type", "application/json");
      body = JSON.stringify(opts.body);
    }
  }
  return fetch(buildUrl(path, opts.query), {
    method: opts.method || (body ? "POST" : "GET"),
    headers,
    body,
    credentials: "include",
    signal: opts.signal,
  });
}

export async function request<T = unknown>(path: string, opts: RequestOptions = {}): Promise<T> {
  // Refresh a little before the token runs out, so a call doesn't fail first.
  if (opts.auth !== false && accessToken && accessExpiresAt && Date.now() > accessExpiresAt - 30_000) {
    await refreshSession();
  }
  let res = await send(path, opts);
  if (res.status === 401 && opts.auth !== false) {
    if (await refreshSession()) res = await send(path, opts);
    if (res.status === 401) {
      endSession();
      throw await readError(res);
    }
  }
  if (!res.ok && res.status !== 304) throw await readError(res);
  if (opts.raw) return res as unknown as T;
  if (res.status === 204 || res.status === 304) return undefined as T;
  const type = res.headers.get("content-type") || "";
  if (type.includes("application/json")) return (await res.json()) as T;
  return (await res.text()) as unknown as T;
}

export const api = {
  get: <T = unknown>(path: string, query?: Query, opts: RequestOptions = {}) =>
    request<T>(path, { ...opts, method: "GET", query }),
  post: <T = unknown>(path: string, body?: unknown, opts: RequestOptions = {}) =>
    request<T>(path, { ...opts, method: "POST", body }),
  put: <T = unknown>(path: string, body?: unknown, opts: RequestOptions = {}) =>
    request<T>(path, { ...opts, method: "PUT", body }),
  patch: <T = unknown>(path: string, body?: unknown, opts: RequestOptions = {}) =>
    request<T>(path, { ...opts, method: "PATCH", body }),
  del: <T = unknown>(path: string, opts: RequestOptions = {}) =>
    request<T>(path, { ...opts, method: "DELETE" }),
};

/** A message to show people, from any error. */
export function errorMessage(err: unknown, fallback = "Something went wrong. Please try again."): string {
  if (err instanceof ApiError) return err.message || fallback;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

/** Walk a cursor-paged list ({items, next_cursor}) to the end, up to `max` items. */
export async function listAll<T>(path: string, query: Query = {}, max = 2000): Promise<T[]> {
  const out: T[] = [];
  let cursor: string | null | undefined;
  do {
    const page = await api.get<{ items: T[]; next_cursor?: string | null }>(path, {
      ...query,
      ...(cursor ? { cursor } : {}),
    });
    out.push(...(page.items || []));
    cursor = page.next_cursor;
  } while (cursor && out.length < max);
  return out;
}
