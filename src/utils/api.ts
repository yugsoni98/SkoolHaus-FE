// Lightweight fetch wrapper with 401 handling
// - Adds Authorization if token is provided or present in localStorage
// - On 401, clears auth-related storage and redirects to login
// - Returns the Response (so callers can parse JSON and handle errors as before)

export function getAuthToken(): string | null {
  return localStorage.getItem('authToken');
}

export function clearAuthAndRedirect() {
  try {
    localStorage.removeItem('loginResponse');
    localStorage.removeItem('authToken');
    localStorage.removeItem('institute_name');
    localStorage.removeItem('institute_logo');
  } catch {}
  // Redirect to home/login
  if (window.location.pathname !== '/') {
    window.history.replaceState({}, '', '/');
  }
  // Force reload to reset app state if needed
  window.location.reload();
}

export async function apiFetch(input: RequestInfo | URL, init?: RequestInit & { auth?: boolean }): Promise<Response> {
  const useAuth = init?.auth ?? true; // default: true
  const headers = new Headers(init?.headers || {});
  if (useAuth) {
    const token = getAuthToken();
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }
  const finalInit: RequestInit = { ...init, headers };
  const res = await fetch(input, finalInit);
  if (res.status === 401) {
    clearAuthAndRedirect();
    // Optionally, throw to stop caller flow
    throw new Error('Unauthorized');
  }
  return res;
}
