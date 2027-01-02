// The phone's side of player accounts (the server's side: apps/edge/src/accounts.ts).
import { ACCOUNTS, type AccountError, type AccountInfo, type AccountSecurity, type AccountStatus, type AvatarId, type RoomLanguage } from '@hush/shared';
import { usingEdgeServer } from '@hush/sdk';
import { edgeServerUrl } from './site.ts';

const TEST_KEY = 'hush.accounts';

/** Does this phone see the sign-in screens? (See ACCOUNTS in packages/shared/src/site.ts.) */
export function accountsWanted(): boolean {
  if (!usingEdgeServer()) return false; // the standby server has no accounts
  if (import.meta.env.VITE_ACCOUNTS === 'on') return true;
  if (import.meta.env.DEV) return false; // at home: only with npm run dev:accounts
  if (ACCOUNTS === 'on') return true;
  if (ACCOUNTS !== 'test') return false;
  try {
    const asked = new URLSearchParams(location.search).get('accounts');
    if (asked === 'on') localStorage.setItem(TEST_KEY, 'on');
    if (asked === 'off') localStorage.removeItem(TEST_KEY);
    return localStorage.getItem(TEST_KEY) === 'on';
  } catch {
    return false;
  }
}

export type AccountFailure = AccountError | 'UNREACHABLE';

export class AccountRefusedError extends Error {
  readonly reason: AccountFailure;
  constructor(reason: AccountFailure) {
    super(reason);
    this.name = 'AccountRefusedError';
    this.reason = reason;
  }
}

/** What went wrong, for the screen. */
export const failureOf = (error: unknown): AccountFailure =>
  error instanceof AccountRefusedError ? error.reason : 'UNREACHABLE';

async function ask<T>(path: string, body?: object): Promise<T> {
  let response: Response;
  let answer: unknown;
  try {
    response = await fetch(new URL(`/auth/${path}`, edgeServerUrl()), {
      credentials: 'include', // at home the server is on another port
      signal: AbortSignal.timeout(15_000),
      ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
    });
    answer = await response.json();
  } catch {
    throw new AccountRefusedError('UNREACHABLE');
  }
  if (!response.ok) throw new AccountRefusedError((answer as { error?: AccountError } | null)?.error ?? 'SERVER');
  return answer as T;
}

export const accountStatus = () => ask<AccountStatus>('me');
/** The "create account" form. The birthday as typed: day, month, year. */
export interface NewAccount {
  name: string;
  birthday: string;
  email: string;
  password: string;
}
/** Both send a code by email; the ticket goes back with the code. Nothing is made or changed before the right code. */
export const createAccount = async (form: NewAccount, language: RoomLanguage) =>
  (await ask<{ ticket: string }>('create', { ...form, language })).ticket;
export const newPassword = async (email: string, password: string, language: RoomLanguage) =>
  (await ask<{ ticket: string }>('reset', { email, password, language })).ticket;
export const sendAgain = (ticket: string, language: RoomLanguage) => ask<object>('again', { ticket, language });
export const verifyCode = async (ticket: string, code: string) => (await ask<{ me: AccountInfo }>('verify', { ticket, code })).me;
/** Signed in ("me"), or a ticket: this account also wants the code we just emailed. */
export const signInWith = (email: string, password: string, language: RoomLanguage) =>
  ask<{ me: AccountInfo; ticket?: undefined } | { ticket: string; me?: undefined }>('signin', { email, password, language });
/** Somebody new with Google: their birthday makes the account (AccountStatus.newcomer). */
export const finishGoogle = async (birthday: string) => (await ask<{ me: AccountInfo }>('birthday', { birthday })).me;
export const accountSecurity = () => ask<AccountSecurity>('security');
export const setTwoStep = (twoStep: boolean) => ask<AccountSecurity>('security', { twoStep });
export const saveProfile = async (change: { name?: string; avatar?: AvatarId }) =>
  (await ask<{ me: AccountInfo }>('profile', change)).me;
export const signOut = () => ask<object>('signout', {});
export const deleteAccount = () => ask<object>('delete', {});

/** Inside the phone app: where its browser page has to go. The app comes back to `back`, signed in (accounts.ts on the server). */
export const googleFromApp = async (back: string, language: RoomLanguage) => (await ask<{ url: string }>('google/app', { back, language })).url;

/** A link (not a request): the whole page goes to Google and comes back. */
export function googleUrl(back: string): string {
  const url = new URL('/auth/google', edgeServerUrl());
  url.searchParams.set('back', back);
  return url.toString();
}

/** "?signin=failed" after a trip to Google that didn't work. Read once, then cleaned from the address bar. */
export function googleProblem(): 'failed' | 'email' | null {
  const why = new URLSearchParams(location.search).get('signin');
  if (why !== 'failed' && why !== 'email') return null;
  history.replaceState(null, '', location.pathname);
  return why;
}

// ---------- Waiting for the code ----------
// Reading the email means leaving this page, and phones often reload it on the way back: remember where we were.

const WAITING_KEY = 'hush.signin';
const WAITING_MS = 10 * 60_000;

/** Never the password: the server already has it (as a hash), waiting for the code. */
export interface Waiting {
  email: string;
  ticket: string;
  from: 'create' | 'reset' | 'signin';
  sentAt: number;
}

export function loadWaiting(): Waiting | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(WAITING_KEY) ?? 'null') as Waiting | null;
    return saved && typeof saved.email === 'string' && typeof saved.ticket === 'string' && Date.now() - saved.sentAt < WAITING_MS ? saved : null;
  } catch {
    return null;
  }
}

export function saveWaiting(waiting: Waiting | null) {
  try {
    if (waiting) sessionStorage.setItem(WAITING_KEY, JSON.stringify(waiting));
    else sessionStorage.removeItem(WAITING_KEY);
  } catch {
    /* private browsing: a reload then starts over */
  }
}
