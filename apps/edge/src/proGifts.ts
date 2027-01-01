// Hush Pro the owner gives by hand (dashboard → Pro): find an account by its email address, give it Pro for a while,
// take it back, and the list of everybody who got it. Sales will be kept apart from these, in a table of their own.
import { FIND_MIN, PRO_MAX_MS, PRO_PERIODS, type ProAccount, type ProAnswer, type ProPeriod, type ProRequest } from '@hush/shared';
import { ready, type AccountDb } from './accounts.ts';

const DAY = 86_400_000;
/** Ended gifts stay on the list this long. */
export const KEEP_ENDED_MS = 90 * DAY;
/** Accounts one search shows. */
export const FOUND_MAX = 20;

/** Reads one request from the dashboard; null when it isn't one. */
export function readProRequest(raw: unknown, now: number): ProRequest | null {
  if (!raw || typeof raw !== 'object') return null;
  const { pro, email, id, period, until } = raw as Record<string, unknown>;
  if (pro === 'list') return { pro };
  if (pro === 'find') {
    const letters = typeof email === 'string' ? email.trim().toLowerCase() : '';
    return letters.length >= FIND_MIN && letters.length <= 254 ? { pro, email: letters } : null;
  }
  if (typeof id !== 'string' || !id || id.length > 60) return null;
  if (pro === 'remove') return { pro, id };
  if (pro !== 'give') return null;
  if (typeof period === 'string' && Object.hasOwn(PRO_PERIODS, period)) return { pro, id, period: period as ProPeriod };
  return typeof until === 'number' && Number.isSafeInteger(until) && until > now && until <= now + PRO_MAX_MS ? { pro, id, until } : null;
}

interface Row {
  id: string;
  email: string;
  name: string | null;
  google: number;
  password: number;
  created_at: number;
  seen_at: number;
  until: number | null;
  given_at: number | null;
}
const SELECT = `SELECT a.id, a.email, a.name, a.google_id IS NOT NULL AS google, s.password IS NOT NULL AS password,
    a.created_at, a.seen_at, g.until, g.given_at
  FROM accounts a LEFT JOIN account_secrets s ON s.account_id = a.id`;

const shown = (rows: Row[]): ProAccount[] =>
  rows.map((r) => ({ id: r.id, email: r.email, name: r.name, google: r.google === 1, password: r.password === 1, createdAt: r.created_at, seenAt: r.seen_at, until: r.until, givenAt: r.given_at }));

/** Does what was asked. Null: that account no longer exists. */
export async function answerPro(db: AccountDb, asked: ProRequest, now: number): Promise<ProAnswer | null> {
  await ready(db);
  if (asked.pro === 'give') {
    // A period is added to the time they still have; a date is the end, whatever they had.
    const [from, add] = 'period' in asked ? [now, PRO_PERIODS[asked.period] * DAY] : [asked.until, 0];
    const row = await db
      .prepare(
        `INSERT INTO pro_gifts (account_id, until, given_at) SELECT id, ?2 + ?3, ?4 FROM accounts WHERE id = ?1
         ON CONFLICT (account_id) DO UPDATE SET
           given_at = CASE WHEN pro_gifts.until > ?4 THEN pro_gifts.given_at ELSE ?4 END,
           until = CASE WHEN ?3 > 0 THEN MIN(MAX(pro_gifts.until, ?2) + ?3, ?5) ELSE ?2 END
         RETURNING until`,
      )
      .bind(asked.id, from, add, now, now + PRO_MAX_MS)
      .first<{ until: number }>();
    if (!row) return null;
    console.log(`[pro] given to ${asked.id.slice(0, 8)} until ${new Date(row.until).toISOString().slice(0, 10)}`);
  }
  if (asked.pro === 'remove') {
    await db.prepare('DELETE FROM pro_gifts WHERE account_id = ?1').bind(asked.id).run();
    console.log(`[pro] taken back from ${asked.id.slice(0, 8)}`);
  }
  const given = await db.prepare(`${SELECT} JOIN pro_gifts g ON g.account_id = a.id ORDER BY g.until DESC, a.email LIMIT 500`).bind().all<Row>();
  if (asked.pro !== 'find') return { given: shown(given.results) };
  const found = await db
    .prepare(`${SELECT} LEFT JOIN pro_gifts g ON g.account_id = a.id WHERE instr(a.email, ?1) > 0 ORDER BY instr(a.email, ?1), a.email LIMIT ${FOUND_MAX}`)
    .bind(asked.email)
    .all<Row>();
  return { given: shown(given.results), found: shown(found.results) };
}
