import { describe, expect, it } from 'vitest';
import { PLAYER_NAME_MAX, checkPlayerName, hasArabic, normalizePlayerName, visibleLength } from './playerName.ts';

describe('normalizePlayerName', () => {
  it('trims and collapses spaces', () => {
    expect(normalizePlayerName('  Sara   M  ')).toBe('Sara M');
  });

  it('keeps Arabic letters and diacritics', () => {
    expect(normalizePlayerName('  هِشام ')).toBe('هِشام');
  });

  it('keeps mixed Arabic and English', () => {
    expect(normalizePlayerName('Ali علي')).toBe('Ali علي');
  });

  it('removes hidden direction-flipping and zero-width characters', () => {
    // U+202E (right-to-left override) can make "evil" display as "live".
    expect(normalizePlayerName('‮evil')).toBe('evil');
    expect(normalizePlayerName('Sa​ra⁦')).toBe('Sara');
    expect(normalizePlayerName('﻿Omar‏')).toBe('Omar');
  });

  it('turns new lines and tabs into single spaces', () => {
    expect(normalizePlayerName('Lina\n\tK')).toBe('Lina K');
  });
});

describe('checkPlayerName', () => {
  it('accepts a normal name and returns it cleaned', () => {
    expect(checkPlayerName('  Noor ')).toEqual({ ok: true, name: 'Noor' });
  });

  it('rejects empty or invisible-only names', () => {
    expect(checkPlayerName('   ')).toEqual({ ok: false, problem: 'EMPTY' });
    expect(checkPlayerName('​‮')).toEqual({ ok: false, problem: 'EMPTY' });
  });

  it(`allows exactly ${PLAYER_NAME_MAX} characters and rejects more`, () => {
    expect(checkPlayerName('A'.repeat(PLAYER_NAME_MAX)).ok).toBe(true);
    expect(checkPlayerName('A'.repeat(PLAYER_NAME_MAX + 1))).toEqual({ ok: false, problem: 'TOO_LONG' });
  });

  it('counts an emoji or a letter with diacritics as one character', () => {
    expect(visibleLength('👨‍👩‍👧')).toBe(1);
    expect(visibleLength('هِ')).toBe(1);
    expect(checkPlayerName('😀'.repeat(PLAYER_NAME_MAX)).ok).toBe(true);
  });
});

describe('hasArabic', () => {
  it('detects Arabic text so the UI can show it right-to-left', () => {
    expect(hasArabic('مرحبا')).toBe(true);
    expect(hasArabic('Ali علي')).toBe(true);
    expect(hasArabic('Hello')).toBe(false);
  });
});
