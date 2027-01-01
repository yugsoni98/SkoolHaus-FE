/** Sign-in, two-step codes, choosing an organisation, sign-out and passwords. */
import { ApiError, api, endSession, setAccessToken } from "./client";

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

// Authenticator app (TOTP) -------------------------------------------------------------

/** True when the server says this sign-in may only set up an authenticator app. */
export function isSetupRequired(err: unknown): boolean {
  return err instanceof ApiError && err.code === "auth.mfa_setup_required";
}

export interface AuthenticatorSecret {
  secret: string;
  otpauth_uri: string;
}

/** The code a sign-in that may only set up an authenticator must give first. */
export interface SetupProof {
  challenge_id: string;
  code: string;
}

/** True when the server wants a code sent to the account's own phone or email first. */
export function isSetupCodeRequired(err: unknown): boolean {
  return err instanceof ApiError && err.code === "auth.mfa_setup_code_required";
}

/** Send that code; the answer says where it went, partly hidden. */
export function sendAuthenticatorSetupCode(): Promise<{ challenge_id: string; sent_to: string }> {
  return api.post("/me/mfa/totp/code", undefined, { school: false });
}

/** Start (or restart) setup: a new secret that only counts once a code from it is checked. */
export function startAuthenticatorSetup(proof?: SetupProof): Promise<AuthenticatorSecret> {
  return api.post<AuthenticatorSecret>(
    "/me/mfa/totp",
    proof ? { challenge_id: proof.challenge_id, code: proof.code.replace(/\s+/g, "") } : undefined,
    { school: false },
  );
}

/** Check the first code; the answer is the one-time list of backup codes. */
export async function confirmAuthenticator(code: string): Promise<string[]> {
  const r = await api.post<{ recovery_codes: string[] }>(
    "/me/mfa/totp/confirm",
    { code: code.replace(/\s+/g, "") },
    { school: false },
  );
  return r.recovery_codes || [];
}

export function removeAuthenticator(): Promise<{ ok: boolean }> {
  return api.del("/me/mfa/totp", { school: false });
}
