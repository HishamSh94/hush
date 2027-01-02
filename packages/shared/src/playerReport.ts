// "Report a player": what a phone may send, and what the owner sees in the dashboard (Reports). Google Play asks for it
// wherever players see each other's names and texts.

export const PLAYER_REPORT_REASONS = ['name', 'texts', 'bullying', 'other'] as const;
export type PlayerReportReason = (typeof PLAYER_REPORT_REASONS)[number];
export const isPlayerReportReason = (value: unknown): value is PlayerReportReason => (PLAYER_REPORT_REASONS as readonly unknown[]).includes(value);

/** One report. Who sent it is not kept. */
export interface PlayerReport {
  id: number;
  /** The name they used in that room. */
  name: string;
  reason: PlayerReportReason;
  at: number;
  status: 'open' | 'done';
  /** The reported account. */
  account: string;
  email: string;
}
