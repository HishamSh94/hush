// The results of a team game: the teams and their points, not one player after another (owner, 2026-12-26).
// A game played in teams leaves its teams in the last view it showed.
import type { GameInfo } from './game.ts';
import { playedInTeams } from './game.ts';
import { texts } from './language.ts';

export interface TeamResult {
  id: string;
  /** The team's own name; null: the ready-made one (TEAM_LABEL). */
  name: string | null;
  tone: 'coral' | 'teal';
  members: string[];
  /** Null: this game has no team points (Jakaroo). */
  score: number | null;
  /** 1 or 2; both 1 = a tie. */
  place: 1 | 2;
}

export const TEAM_LABEL = texts<Record<string, string>>(
  { coral: 'Team Coral', teal: 'Team Teal', 'team-1': 'Team 1', 'team-2': 'Team 2' },
  { coral: 'الفريق المرجاني', teal: 'الفريق الفيروزي', 'team-1': 'الفريق 1', 'team-2': 'الفريق 2' },
);

/** The two teams, winner first; null when this game was not played in teams. */
export function teamResults(info: GameInfo | undefined, lastView: unknown): TeamResult[] | null {
  if (!playedInTeams(info, lastView)) return null;
  const raw = (lastView as { teams?: unknown } | null)?.teams;
  if (!Array.isArray(raw) || raw.length !== 2) return null;
  const teams = raw as { id: string; name?: string | null; members?: { id: string }[]; score?: number; won?: boolean }[];
  if (!teams.every((t) => Array.isArray(t.members))) return null;
  const strength = (t: (typeof teams)[number]) => (t.won !== undefined ? Number(t.won) : (t.score ?? 0));
  const best = Math.max(...teams.map(strength));
  return teams
    .map((t, i) => ({
      id: t.id,
      name: t.name ?? null,
      tone: i === 0 ? ('coral' as const) : ('teal' as const),
      members: t.members!.map((m) => m.id),
      score: t.score ?? null,
      place: strength(t) === best ? (1 as const) : (2 as const),
    }))
    .sort((a, b) => a.place - b.place);
}
