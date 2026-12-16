import type { Visibility } from "./components/LeaderboardPage";

/**
 * Who may see the numbers is chosen before the GitHub sign-in. The choice is kept in this browser; the sign-in is a
 * round trip through GitHub, so a second key carries it over until the new account exists and it can be applied.
 */
const CHOICE_KEY = "lott_signup_visibility";
const PENDING_KEY = "lott_pending_visibility";
/** An account younger than this counts as new; for an older one the choice is dropped, an existing setting never changes. */
export const NEW_ACCOUNT_MS = 15 * 60 * 1000;

const valid = (v: unknown): v is Visibility => v === "public" || v === "connections" || v === "private";

function get(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function set(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* private mode: the choice just does not stick */
  }
}

/** The choice shown on the start page; the database's own default (public) until the person picks. */
export function readSignupChoice(): Visibility {
  const v = get(CHOICE_KEY);
  return valid(v) ? v : "public";
}
export const saveSignupChoice = (v: Visibility) => set(CHOICE_KEY, v);

/** Remembered at the moment of signing in, applied once the new account exists. */
export const setPendingVisibility = (v: Visibility) => set(PENDING_KEY, v);
export function readPendingVisibility(): Visibility | null {
  const v = get(PENDING_KEY);
  return valid(v) ? v : null;
}
export const clearPendingVisibility = () => set(PENDING_KEY, null);

/** True for an account created in the last few minutes (the `created_at` of the auth user). */
export function isNewAccount(createdAt: string | undefined, now = Date.now()): boolean {
  const t = createdAt ? Date.parse(createdAt) : NaN;
  return Number.isFinite(t) && now - t >= 0 && now - t <= NEW_ACCOUNT_MS;
}
