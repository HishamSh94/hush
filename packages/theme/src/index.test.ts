import { describe, expect, it } from 'vitest';
import { seatTone } from './index.ts';

describe('seatTone', () => {
  it('cycles through the four tones by seat', () => {
    expect([1, 2, 3, 4, 5, 10].map(seatTone)).toEqual(['coral', 'teal', 'yellow', 'lavender', 'coral', 'teal']);
  });
});
