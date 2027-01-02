import { describe, expect, it } from 'vitest';
import { pressBack } from './appBack.ts';

const page = (...names: string[]) => {
  const pressed: string[] = [];
  const buttons = names.map((name) => ({ click: () => pressed.push(name) }));
  return { pressed, root: { querySelectorAll: () => buttons } as unknown as ParentNode };
};

describe('Back in the phone app', () => {
  it('closes the window on top, not the step under it', () => {
    const { pressed, root } = page('step', 'window');
    expect(pressBack(root)).toBe(true);
    expect(pressed).toEqual(['window']);
  });
  it('leaves it to the app when there is nothing to close and no room', () => {
    expect(pressBack(page().root)).toBe(false);
  });
});
