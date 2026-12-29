// Moved to src/lib/api/auth.ts, which talks to the new /api/v1 backend.
// Kept so any old import keeps working.
export {
  signInWithPassword as login,
  signOut as logout,
  changePassword,
} from "../lib/api/auth";
export type { SignInResult as LoginResponse } from "../lib/api/auth";
