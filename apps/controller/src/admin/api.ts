// What the dashboard asks the server (apps/edge/src/worker.ts). Only the owner's account gets an answer.
import type { ContentCount, ContentEntry, ControlChange, Controls, DashboardData, ProAnswer, ProRequest, QuestionReport } from '@hush/shared';
import { edgeServerUrl } from '../site.ts';

const ask = (query: string, init: RequestInit = {}) =>
  fetch(new URL(`/auth/admin${query}`, edgeServerUrl()), { credentials: 'include', signal: AbortSignal.timeout(15_000), ...init });

export type Problem = 'SIGN_IN' | 'NOT_OWNER' | 'FAILED';

export async function load(days: number): Promise<DashboardData | Problem> {
  try {
    const response = await ask(`?days=${days}`);
    if (response.status === 401) return 'SIGN_IN';
    if (response.status === 403) return 'NOT_OWNER';
    return response.ok ? ((await response.json()) as DashboardData) : 'FAILED';
  } catch {
    return 'FAILED';
  }
}

async function read<T>(query: string): Promise<T> {
  const response = await ask(query);
  if (!response.ok) throw new Error('FAILED');
  return (await response.json()) as T;
}
export const loadCounts = () => read<ContentCount[]>('?content=all');
export const loadContent = (game: string, language: string) => read<ContentEntry[]>(`?content=${encodeURIComponent(game)}&language=${language}`);

/** Changes a switch or the message. Returns everything as it is now, or why not. */
export async function change(what: ControlChange): Promise<Controls | 'LAST_ONE' | 'FAILED'> {
  try {
    const response = await ask('', { method: 'POST', body: JSON.stringify(what) });
    if (response.status === 409) return 'LAST_ONE';
    return response.ok ? ((await response.json()) as { controls: Controls }).controls : 'FAILED';
  } catch {
    return 'FAILED';
  }
}

/** Hush Pro given by hand. In the body, never in the address: it holds email addresses. */
export async function askPro(what: ProRequest): Promise<ProAnswer | 'NOT_SET_UP' | 'NO_ACCOUNT' | 'FAILED'> {
  try {
    const response = await ask('', { method: 'POST', body: JSON.stringify(what) });
    if (response.status === 503) return 'NOT_SET_UP';
    if (response.status === 404) return 'NO_ACCOUNT';
    return response.ok ? ((await response.json()) as ProAnswer) : 'FAILED';
  } catch {
    return 'FAILED';
  }
}

/** A reported player was looked at, or not after all. */
export async function markPlayer(player: number, status: 'open' | 'done'): Promise<boolean> {
  try {
    return (await ask('', { method: 'POST', body: JSON.stringify({ player, status }) })).ok;
  } catch {
    return false;
  }
}

export async function markReport({ game, language, item }: QuestionReport, status: QuestionReport['status']): Promise<boolean> {
  try {
    return (await ask('', { method: 'POST', body: JSON.stringify({ game, language, item, status }) })).ok;
  } catch {
    return false;
  }
}
