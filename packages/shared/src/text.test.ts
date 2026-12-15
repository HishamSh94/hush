import { describe, expect, it } from 'vitest';
import { checkPlayerName } from './playerName.ts';
import { answerKey, isOffensive } from './text.ts';

describe('answerKey: are two answers the same?', () => {
  const same = (a: string, b: string) => expect(answerKey(a), `${a} = ${b}`).toBe(answerKey(b));
  const different = (a: string, b: string) => expect(answerKey(a), `${a} != ${b}`).not.toBe(answerKey(b));

  it('ignores case, spaces, punctuation and "the"', () => {
    same('The Octopus', 'octopus');
    same('  octopus!! ', 'Octopus.');
    same('New-York', 'new york');
    same('a banana', 'Banana');
  });

  it('numbers: digits, words, Arabic digits, thousands separators', () => {
    same('3', 'three');
    same('3', '٣');
    same('ثلاثة', '3');
    same('ثلاث', 'Three');
    same('1,000', '1000');
    same('١٠٠٠', '1000');
    different('3', '30');
  });

  it('Arabic: diacritics, letter shapes, "ال"', () => {
    same('القلب', 'قلب');
    same('مَدْرَسَة', 'مدرسه');
    same('أحمد', 'احمد');
    same('مستشفى', 'مستشفي');
    different('قلب', 'كلب');
  });

  it('keeps real differences', () => {
    different('cat', 'cats');
    different('red', 'blue');
  });
});

describe('isOffensive: English and Arabic', () => {
  it('catches bad words, also hidden ones', () => {
    for (const text of ['fuck', 'F.U.C.K', 'f u c k', 'fuuuuck you', 'bullshit', '5h1t', 'dick', 'Dicks', 'كس', 'كسمك', 'يا شرموطة', 'زبي', 'والكس', 'نيك']) {
      expect(isOffensive(text), text).toBe(true);
    }
  });

  it('allows innocent words that look similar', () => {
    for (const text of [
      'Dickens', 'cocktail', 'therapist', 'shiitake', 'assessment', 'class', 'Paris hit', 'dog', 'donkey',
      'كسرة خبز', 'دخول', 'زبيب', 'ميكانيكي', 'كلب', 'حمار', 'طيارة', 'نيكاراغوا', 'Nicaragua', 'cumin', 'analysis',
    ]) {
      expect(isOffensive(text), text).toBe(false);
    }
  });

  it('player names with bad words are refused', () => {
    expect(checkPlayerName('Shithead')).toEqual({ ok: false, problem: 'NOT_ALLOWED' });
    expect(checkPlayerName('شرموط')).toEqual({ ok: false, problem: 'NOT_ALLOWED' });
    expect(checkPlayerName('Hisham')).toEqual({ ok: true, name: 'Hisham' });
  });
});
