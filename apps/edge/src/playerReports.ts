// Reported players ("Report a player" on the phone): kept in the accounts database for the owner's dashboard.
// Never who sent a report. They go with the account when it is deleted, and after 90 days (cleanUpAccounts).
// The privacy page promises both.
import type { PlayerReport, PlayerReportReason } from '@hush/shared';
import { ready, type AccountDb } from './accounts.ts';

/** Most open reports kept about one account: enough to see that something is wrong. */
export const OPEN_MAX = 20;

export async function savePlayerReport(db: AccountDb, about: { account: string; name: string; reason: PlayerReportReason }, now: number): Promise<void> {
  await ready(db);
  await db
    .prepare(
      `INSERT INTO player_reports (account_id, name, reason, reported_at, done) SELECT id, ?2, ?3, ?4, 0 FROM accounts
       WHERE id = ?1 AND (SELECT COUNT(*) FROM player_reports WHERE account_id = ?1 AND done = 0) < ${OPEN_MAX}`,
    )
    .bind(about.account, about.name, about.reason, now)
    .run();
}

export async function playerReports(db: AccountDb): Promise<PlayerReport[]> {
  await ready(db);
  const rows = await db
    .prepare(
      `SELECT r.id, r.name, r.reason, r.reported_at AS at, CASE WHEN r.done = 1 THEN 'done' ELSE 'open' END AS status, a.id AS account, a.email
       FROM player_reports r JOIN accounts a ON a.id = r.account_id ORDER BY r.reported_at DESC, r.id DESC LIMIT 300`,
    )
    .bind()
    .all<PlayerReport>();
  return rows.results;
}

export async function markPlayerReport(db: AccountDb, id: number, status: PlayerReport['status']): Promise<void> {
  await ready(db);
  await db.prepare('UPDATE player_reports SET done = ?2 WHERE id = ?1').bind(id, status === 'done' ? 1 : 0).run();
}
