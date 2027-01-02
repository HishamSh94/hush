// "Report a question": something is wrong with the question or card just played. The phone only says why;
// the server knows which question it was, so nothing secret is shown here. It goes to the owner's dashboard.
import { useEffect, useRef, useState } from 'react';
import { REPORT_REASONS, type GameSnapshot } from '@hush/shared';
import type { PartyConnection } from '@hush/sdk';
import { texts, useTexts } from '@hush/sdk/language';
import { PHONE_GAMES } from './games.ts';

const TEXT = texts(
  {
    question: 'Report a question',
    card: 'Report a card',
    which: 'Which one?',
    last: 'The latest',
    before: 'The one before',
    why: 'What is wrong?',
    reasons: { answer: 'The answer is wrong', unclear: "It isn't clear", spelling: 'Spelling mistake', unsuitable: "It isn't suitable", difficulty: 'Too easy or too hard' },
    thanks: "Thank you! We'll check it.",
    close: 'Close',
  },
  {
    question: 'أبلغ عن سؤال',
    card: 'أبلغ عن بطاقة',
    which: 'أيّهما؟',
    last: 'الأخير',
    before: 'الذي قبله',
    why: 'ما المشكلة؟',
    reasons: { answer: 'الإجابة خاطئة', unclear: 'غير واضح', spelling: 'خطأ إملائي', unsuitable: 'غير مناسب', difficulty: 'سهل جدًا أو صعب جدًا' },
    thanks: 'شكرًا لك! سنراجعه.',
    close: 'إغلاق',
  },
);

export function ReportQuestion({ game, connection }: { game: GameSnapshot; connection: PartyConnection }) {
  const t = useTexts(TEXT);
  const [open, setOpen] = useState(false);
  const [back, setBack] = useState<0 | 1>(0);
  const [sent, setSent] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const kind = PHONE_GAMES[game.id]?.info.reports;
  const many = game.reportable ?? 0;

  useEffect(() => {
    if (!open) return;
    sheet.current?.querySelector<HTMLElement>('.menu-item')?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [open]);
  useEffect(() => {
    if (!sent) return;
    const timer = setTimeout(() => {
      setSent(false);
      setOpen(false);
    }, 1800);
    return () => clearTimeout(timer);
  }, [sent]);

  if (!kind || many === 0) return null;
  const start = () => {
    setBack(0);
    setSent(false);
    setOpen(true);
  };
  return (
    <>
      <button className="report-link" onClick={start}>
        {t[kind]}
      </button>
      {open && (
        <div className="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="sheet sticker" role="dialog" aria-modal="true" aria-label={t[kind]} ref={sheet}>
            <div className="sheet-head">
              <h2>{t[kind]}</h2>
              <button data-back className="sheet-close" onClick={() => setOpen(false)} aria-label={t.close}>
                ×
              </button>
            </div>
            {sent ? (
              <p className="report-thanks" role="status">{t.thanks}</p>
            ) : (
              <div className="menu-list">
                {many > 1 && (
                  <>
                    <p className="hint">{t.which}</p>
                    <div className="report-which" role="group" aria-label={t.which}>
                      {([0, 1] as const).map((n) => (
                        <button key={n} className={back === n ? 'on' : ''} aria-pressed={back === n} onClick={() => setBack(n)}>
                          {n === 0 ? t.last : t.before}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                <p className="hint">{t.why}</p>
                {REPORT_REASONS.filter((reason) => kind === 'question' || reason !== 'answer').map((reason) => (
                  <button
                    key={reason}
                    className="menu-item"
                    onClick={() => {
                      connection.send({ type: 'report', reason, back });
                      setSent(true);
                    }}
                  >
                    {t.reasons[reason]}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
