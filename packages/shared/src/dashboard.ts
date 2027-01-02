// The owner's private dashboard (hushparty.app/admin): what the server answers and what a player can report.
// Counts only, never names. The server's side: apps/edge/src/dashboard.ts; the page: apps/controller/src/admin.

import type { Controls, LiveNow } from './controls.ts';
import type { PlayerReport } from './playerReport.ts';

/** What can be wrong with a question or card. */
export const REPORT_REASONS = ['answer', 'unclear', 'spelling', 'unsuitable', 'difficulty'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const isReportReason = (value: unknown): value is ReportReason => (REPORT_REASONS as readonly unknown[]).includes(value);

/** One game played, from "Let's play" to its end. */
export interface PlayRecord {
  game: string;
  /** finished: played to the results; stopped: the leader (or a closed TV) ended it early. */
  outcome: 'finished' | 'stopped' | 'crashed';
  /** From the first round to the end (0 when it was stopped on the how-to-play screen). */
  seconds: number;
  rounds: number;
  players: number;
  language: string;
  /** The leader's choices, option id -> choice id. */
  options: Record<string, string>;
}

/** A player reported a question or card. The room adds which one it was. */
export interface ReportRecord {
  game: string;
  language: string;
  item: string;
  text: string;
  answer?: string;
  reason: ReportReason;
}

export interface GameStats {
  id: string;
  started: number;
  finished: number;
  stopped: number;
  crashed: number;
  rounds: number;
  seconds: number;
  medianSeconds: number | null;
  medianRounds: number | null;
  medianPlayers: number | null;
  /** When it was last played (ms), null = not since the details are kept. */
  lastAt: number | null;
  languages: Record<string, number>;
  /** Players in the room -> how many games. */
  sizes: Record<string, number>;
  /** Option id -> choice id -> how many games. */
  options: Record<string, Record<string, number>>;
  perDay: Record<string, number>;
  /** Reported questions that still wait. */
  openReports: number;
}

export interface QuestionReport {
  game: string;
  language: string;
  item: string;
  text: string;
  answer: string;
  count: number;
  reasons: Partial<Record<ReportReason, number>>;
  firstAt: number;
  lastAt: number;
  status: 'open' | 'done';
}

export interface DashboardData {
  now: number;
  /** The period: the last 7, 30… days including today; 0 = since the beginning. */
  days: number;
  /** Counting started (games, joins) / rounds, play time, players and settings are kept since. */
  since: number;
  detailsSince: number;
  /** Today in Jordan, "2026-12-26". */
  today: string;
  parties: { count: number; medianPlayers: number | null; medianMinutes: number | null; medianGames: number | null; perDay: Record<string, number>; sizes: Record<string, number> };
  games: GameStats[];
  /** Games started per hour of the day (0 to 23) and per weekday (0 = Sunday), Jordan time. */
  hours: number[];
  weekdays: number[];
  joins: { joined: number; gaveUp: number; medianSeconds: number | null; problems: Record<string, number> };
  reconnect: { back: number; lost: number };
  /** Player accounts; null where there are none (at home). */
  accounts: { total: number; fresh: number } | null;
  reports: QuestionReport[];
  /** Reported players, the newest first. */
  players: PlayerReport[];
  controls: Controls;
  live: LiveNow;
}
