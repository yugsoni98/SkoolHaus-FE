// Fetch wrapper kept for the screens that still call it directly.
// It now carries the new sign-in: the in-memory access token, the X-ClassHive-Client and
// X-School-Id headers, the refresh cookie, and one retry after a token refresh on a 401.
// New code should use api() from src/lib/api/client.ts instead.
import { endSession, getAccessToken, getSchoolId, refreshSession } from "../lib/api/client";

export function getAuthToken(): string | null {
  return getAccessToken();
}

export function clearAuthAndRedirect() {
  try {
    localStorage.removeItem('loginResponse');
    localStorage.removeItem('authToken');
    localStorage.removeItem('institute_name');
    localStorage.removeItem('institute_logo');
  } catch {}
  endSession();
  // Redirect to home/login
  if (window.location.pathname !== '/') {
    window.history.replaceState({}, '', '/');
  }
  // Force reload to reset app state if needed
  window.location.reload();
}

function withAuth(init: RequestInit & { auth?: boolean } | undefined): RequestInit {
  const useAuth = init?.auth ?? true; // default: true
  const headers = new Headers(init?.headers || {});
  headers.set('X-ClassHive-Client', 'web');
  if (useAuth) {
    const token = getAuthToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
  }
  const school = getSchoolId();
  if (school && !headers.has('X-School-Id')) headers.set('X-School-Id', school);
  const { auth: _auth, ...rest } = init || {};
  return { ...rest, headers, credentials: 'include' };
}

export async function apiFetch(input: RequestInfo | URL, init?: RequestInit & { auth?: boolean }): Promise<Response> {
  let res = await fetch(input, withAuth(init));
  if (res.status === 401 && (init?.auth ?? true)) {
    if (await refreshSession()) res = await fetch(input, withAuth(init));
    if (res.status === 401) {
      clearAuthAndRedirect();
      throw new Error('Unauthorized');
    }
  }
  return res;
}
