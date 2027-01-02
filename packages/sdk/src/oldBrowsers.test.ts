import { expect, it } from 'vitest';
import { helpOldBrowsers } from './oldBrowsers.ts';

it('gives old browsers what they miss, and leaves new ones alone', async () => {
  const [array, string, signal] = [{}, {}, {}] as [{ at: typeof Array.prototype.at }, object, { timeout: typeof AbortSignal.timeout }];
  helpOldBrowsers(array, string, signal);
  const list = ['a', 'b', 'c'];
  for (const n of [-1, 0, 2, 3, -4]) expect(array.at.call(list, n)).toBe(list.at(n));
  const wait = signal.timeout(5);
  expect(wait.aborted).toBe(false);
  await new Promise((done) => setTimeout(done, 30));
  expect(wait.aborted).toBe(true);

  const own = { at: 'its own' };
  helpOldBrowsers(own, {}, undefined);
  expect(own.at).toBe('its own');
});
