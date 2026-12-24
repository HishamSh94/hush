// The answers of Line It Up's questions. The checking itself (typos, "the" / "ال") is shared: @hush/shared typedAnswer.ts
import { keyOf, keysOf } from '@hush/shared';
import type { QuestionFile } from './questions.ts';

export { findAnswer, keyOf, typos } from '@hush/shared';

/** Every real thing the questions of a language know: typing one of these exactly is never a typo of another. */
export function knownThings(file: QuestionFile): ReadonlySet<string> {
  const known = new Set(file.notTypos.map(keyOf));
  for (const q of file.questions) for (const a of [...q.answers, ...(q.near ?? [])]) for (const key of keysOf(a)) known.add(key);
  return known;
}
