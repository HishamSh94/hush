// The phone's side of player accounts (the server's side: apps/edge/src/accounts.ts).
import { ACCOUNTS, type AccountError, type AccountInfo, type AccountStatus, type AvatarId, type RoomLanguage } from '@hush/shared';
import { usingEdgeServer } from '@hush/sdk';
import { edgeServerUrl } from './site.ts';

const TEST_KEY = 'hush.accounts';

/** Does this phone see the sign-in screens? (See ACCOUNTS in packages/shared/src/site.ts.) */
export function accountsWanted(): boolean {
  if (!usingEdgeServer()) return false; // the standby server has no accounts
  if (import.meta.env.VITE_ACCOUNTS === 'on' || ACCOUNTS === 'on') return true;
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
export const sendCode = (email: string, language: RoomLanguage) => ask<object>('code', { email, language });
export const verifyCode = async (email: string, code: string, name?: string) =>
  (await ask<{ me: AccountInfo }>('verify', { email, code, name })).me;
export const saveProfile = async (change: { name?: string; avatar?: AvatarId }) =>
  (await ask<{ me: AccountInfo }>('profile', change)).me;
export const signOut = () => ask<object>('signout', {});
export const deleteAccount = () => ask<object>('delete', {});

/** A link (not a request): the whole page goes to Google and comes back. */
export function googleUrl(roomCode: string): string {
  const url = new URL('/auth/google', edgeServerUrl());
  url.searchParams.set('back', roomCode ? `/j/${roomCode}` : '/join');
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

export interface Waiting {
  email: string;
  name?: string;
  sentAt: number;
}

export function loadWaiting(): Waiting | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(WAITING_KEY) ?? 'null') as Waiting | null;
    return saved && typeof saved.email === 'string' && Date.now() - saved.sentAt < WAITING_MS ? saved : null;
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
