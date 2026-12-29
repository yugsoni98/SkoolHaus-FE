/** Sign-in, two-step codes, choosing an organisation, sign-out and passwords. */
import { api, endSession, setAccessToken } from "./client";

export interface OrgOption {
  account_id: string;
  org_id: string;
  org_name: Record<string, string>;
  kind: string;
}

export interface SignInResult {
  status: "signed_in" | "mfa_required" | "choose_organisation";
  access_token?: string | null;
  expires_in?: number | null;
  ticket?: string | null;
  options?: OrgOption[];
}

function keep(result: SignInResult): SignInResult {
  if (result.status === "signed_in" && result.access_token) {
    setAccessToken(result.access_token, result.expires_in);
  }
  return result;
}

/** Email or phone number, and password. */
export async function signInWithPassword(identifier: string, password: string): Promise<SignInResult> {
  return keep(
    await api.post<SignInResult>(
      "/auth/login/password",
      { identifier: identifier.trim(), password },
      { auth: false, school: false },
    ),
  );
}

/** The 6-digit code from an authenticator app, or a backup code. */
export async function verifyTwoStepCode(ticket: string, code: string): Promise<SignInResult> {
  return keep(
    await api.post<SignInResult>(
      "/auth/login/mfa",
      { ticket, code: code.replace(/\s+/g, "") },
      { auth: false, school: false },
    ),
  );
}

/** When one person has accounts in more than one organisation. */
export async function chooseOrganisation(ticket: string, accountId: string): Promise<SignInResult> {
  return keep(
    await api.post<SignInResult>(
      "/auth/select-org",
      { ticket, account_id: accountId },
      { auth: false, school: false },
    ),
  );
}

export async function signOut(): Promise<void> {
  try {
    await api.post("/auth/logout", undefined, { school: false });
  } finally {
    endSession();
  }
}

export interface Challenge {
  challenge_id: string;
  message: string;
}

export function requestPasswordReset(identifier: string): Promise<Challenge> {
  return api.post<Challenge>(
    "/auth/password/reset/request",
    { identifier: identifier.trim() },
    { auth: false, school: false },
  );
}

export function confirmPasswordReset(challengeId: string, code: string, newPassword: string): Promise<{ ok: boolean }> {
  return api.post(
    "/auth/password/reset/confirm",
    { challenge_id: challengeId, code: code.trim(), new_password: newPassword },
    { auth: false, school: false },
  );
}

export function changePassword(currentPassword: string, newPassword: string): Promise<{ ok: boolean }> {
  return api.post("/me/password", { current_password: currentPassword, new_password: newPassword }, { school: false });
}
