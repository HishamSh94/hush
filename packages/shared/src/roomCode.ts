// Room codes: 4 letters that are easy to read on a TV and type on a phone.

/** A-Z without I, L and O (they look like 1, 1 and 0). */
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const ROOM_CODE_LENGTH = 4;

/**
 * Codes we never hand out because they spell something rude.
 * Only words that can be built from ROOM_CODE_ALPHABET matter. Easy to extend.
 */
const BLOCKED_CODES: ReadonlySet<string> = new Set([
  'FUCK', 'FUKK', 'FUCC', 'FVCK', 'CUNT', 'KUNT', 'TWAT', 'WANK', 'DYKE', 'FAGS', 'FAGG',
  'SHAT', 'CRAP', 'DAMN', 'PRCK', 'NGGR', 'NAZY', 'SEXY', 'SUCK', 'PUSS', 'ARSE', 'JERK',
  // Arabic slang written in Latin letters (Arabizi).
  'KUSS', 'KUSK', 'SHRM', 'ZEBB', 'ZEBY', 'AYRE', 'AYRK', 'MNYK', 'KHRA',
]);

const VALID_CODE = new RegExp(`^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`);

/** Turns what a person typed into the canonical form: " abcd " -> "ABCD". */
export function normalizeRoomCode(input: string): string {
  return input.replace(/\s+/g, '').toUpperCase();
}

/** True only for exactly 4 letters from the allowed alphabet (after normalizing). */
export function isValidRoomCode(input: string): boolean {
  return VALID_CODE.test(normalizeRoomCode(input));
}

export function isBlockedRoomCode(code: string): boolean {
  return BLOCKED_CODES.has(normalizeRoomCode(code));
}

// Web Crypto exists in Node and in every browser; declared here so this
// shared file does not depend on browser-only or Node-only type definitions.
declare const crypto: { getRandomValues<T extends Uint8Array>(array: T): T };

/** Returns a whole number 0 <= n < max, evenly spread (no bias). */
function randomIndex(max: number): number {
  const limit = 256 - (256 % max);
  const byte = new Uint8Array(1);
  for (;;) {
    crypto.getRandomValues(byte);
    if (byte[0]! < limit) return byte[0]! % max;
  }
}

/** Makes one random code. Never returns a blocked word. */
export function randomRoomCode(): string {
  for (;;) {
    let code = '';
    for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
      code += ROOM_CODE_ALPHABET[randomIndex(ROOM_CODE_ALPHABET.length)];
    }
    if (!isBlockedRoomCode(code)) return code;
  }
}

/**
 * Makes a code that is not already in use.
 * `isTaken` is asked about each candidate; gives up after `maxAttempts` (the server then reports "busy").
 */
export function generateRoomCode(isTaken: (code: string) => boolean, maxAttempts = 100): string {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const code = randomRoomCode();
    if (!isTaken(code)) return code;
  }
  throw new Error(`Could not find a free room code after ${maxAttempts} attempts`);
}
