import { describe, expect, it } from 'vitest';
import {
  ROOM_CODE_ALPHABET,
  generateRoomCode,
  isBlockedRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
  randomRoomCode,
} from './roomCode.ts';

describe('room code alphabet', () => {
  it('has no confusing characters (O, 0, I, 1, L)', () => {
    for (const ch of ['O', '0', 'I', '1', 'L']) expect(ROOM_CODE_ALPHABET).not.toContain(ch);
  });

  it('has 23 letters and no repeats', () => {
    expect(ROOM_CODE_ALPHABET).toHaveLength(23);
    expect(new Set(ROOM_CODE_ALPHABET).size).toBe(23);
  });
});

describe('randomRoomCode', () => {
  it('always makes 4 allowed letters and never a blocked word', () => {
    for (let i = 0; i < 5000; i++) {
      const code = randomRoomCode();
      expect(code).toMatch(/^[A-Z]{4}$/);
      expect(isValidRoomCode(code)).toBe(true);
      expect(isBlockedRoomCode(code)).toBe(false);
    }
  });

  it('uses every letter of the alphabet (no stuck randomness)', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 2000; i++) for (const ch of randomRoomCode()) seen.add(ch);
    expect(seen.size).toBe(ROOM_CODE_ALPHABET.length);
  });
});

describe('normalizeRoomCode / isValidRoomCode', () => {
  it('accepts lower case and stray spaces', () => {
    expect(normalizeRoomCode(' ab cd ')).toBe('ABCD');
    expect(isValidRoomCode('abcd')).toBe(true);
  });

  it('rejects wrong length, digits and excluded letters', () => {
    for (const bad of ['', 'ABC', 'ABCDE', 'AB1D', 'ABOD', 'ABID', 'ABLD', 'AB-D', 'شسيب']) {
      expect(isValidRoomCode(bad)).toBe(false);
    }
  });
});

describe('generateRoomCode', () => {
  it('skips codes that are already in use', () => {
    const taken = new Set<string>();
    for (let i = 0; i < 500; i++) taken.add(generateRoomCode((c) => taken.has(c)));
    expect(taken.size).toBe(500);
  });

  it('gives up with an error when every code is taken', () => {
    expect(() => generateRoomCode(() => true, 10)).toThrow(/free room code/);
  });
});

describe('blocked codes', () => {
  it('blocks rude words in any letter case', () => {
    expect(isBlockedRoomCode('FUCK')).toBe(true);
    expect(isBlockedRoomCode('fuck')).toBe(true);
    expect(isBlockedRoomCode('ABCD')).toBe(false);
  });
});
