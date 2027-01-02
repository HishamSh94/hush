import { useEffect, useRef, useState, type FormEvent } from 'react';
import { APP_NAME, JOIN_ERROR_TEXT, PLAYER_NAME_MAX, ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from '@hush/shared';
import { LogoFace } from '@hush/theme/logo';
import { texts, useTexts } from '@hush/sdk/language';
import type { AvatarId } from '@hush/shared';
import type { JoinFailure } from '@hush/sdk';
import { AvatarPicker } from './AvatarPicker.tsx';
import { inPhoneApp, tvUrl } from './site.ts';
import { SiteFooter } from './SiteFooter.tsx';

const TEXT = texts(
  {
    failure: {
      ...JOIN_ERROR_TEXT,
      SERVER_UNREACHABLE: import.meta.env.PROD
        ? "Can't reach the game. Check your internet connection and try again."
        : "Can't reach the game. Make sure your phone is on the same Wi-Fi as the TV.",
    } as Record<JoinFailure, string>,
    roomCode: 'Room code',
    codeHelp: 'The 4 letters on the TV',
    yourName: 'Your name',
    namePlaceholder: 'Name',
    nameHelp: `English or Arabic, up to ${PLAYER_NAME_MAX} characters`,
    character: 'Pick your character',
    joining: 'Joining…',
    join: 'Join',
    host: 'Host a party on this screen instead',
    account: 'My account',
  },
  {
    failure: {
      INVALID_CODE: 'رمز الغرفة 4 أحرف. تأكد من الرمز على التلفاز.',
      ROOM_NOT_FOUND: 'لم نجد هذه الغرفة. تأكد من الرمز على التلفاز.',
      ROOM_FULL: 'هذه الغرفة ممتلئة.',
      ROOM_FULL_FREE: 'هذه الغرفة ممتلئة: الحفلات المجانية حتى 4 لاعبين. مع خطة برو يلعب حتى 12 لاعبًا.',
      GAME_STARTED: 'بدأت اللعبة بالفعل. انتظر الجولة القادمة.',
      BLOCKED: 'أخرجك قائد الحفلة، ولا يمكنك العودة إلى هذه الغرفة.',
      SIGN_IN: 'سجّل الدخول لتنضم إلى الحفلة.',
      EMPTY: 'اكتب اسمك من فضلك.',
      TOO_LONG: 'هذا الاسم طويل جدًا.',
      NOT_ALLOWED: 'لنجعل الأسماء لطيفة. جرّب اسمًا آخر.',
      SERVER_UNREACHABLE: import.meta.env.PROD
        ? 'تعذّر الوصول إلى اللعبة. تحقق من اتصالك بالإنترنت وحاول مجددًا.'
        : 'تعذّر الوصول إلى اللعبة. تأكد أن هاتفك على شبكة الواي فاي نفسها التي عليها التلفاز.',
    },
    roomCode: 'رمز الغرفة',
    codeHelp: 'الأحرف الأربعة الظاهرة على التلفاز',
    yourName: 'اسمك',
    namePlaceholder: 'الاسم',
    nameHelp: `بالعربية أو الإنجليزية، حتى ${PLAYER_NAME_MAX} حرفًا`,
    character: 'اختر شخصيتك',
    joining: 'جارٍ الدخول…',
    join: 'ادخل',
    host: 'أو استضف حفلة على هذه الشاشة',
    account: 'حسابي',
  },
);

interface Props {
  initialCode: string;
  initialName: string;
  initialAvatar: AvatarId | null;
  busy: boolean;
  failure: JoinFailure | null;
  onJoin: (code: string, name: string, avatar: AvatarId | null) => void;
  /** Signed in: opens "My account". */
  onAccount?: (() => void) | undefined;
}

/** Keeps only letters that can appear in a room code, in capitals. */
function cleanCodeInput(text: string): string {
  return text
    .toUpperCase()
    .split('')
    .filter((ch) => ROOM_CODE_ALPHABET.includes(ch))
    .join('')
    .slice(0, ROOM_CODE_LENGTH);
}

export function JoinForm({ initialCode, initialName, initialAvatar, busy, failure, onJoin, onAccount }: Props) {
  const t = useTexts(TEXT);
  const [code, setCode] = useState(cleanCodeInput(initialCode));
  const [name, setName] = useState(initialName);
  const [avatar, setAvatar] = useState(initialAvatar);
  const codeInput = useRef<HTMLInputElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);

  // Came from the QR code? The code is filled in, so jump straight to the name.
  useEffect(() => {
    (code.length === ROOM_CODE_LENGTH ? nameInput : codeInput).current?.focus();
    // Only on first show.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!busy) onJoin(code, name, avatar);
  }

  const ready = code.length === ROOM_CODE_LENGTH && name.trim().length > 0;

  return (
    <main className="screen">
      <div className="brand-lockup">
        <LogoFace />
        <h1 className="logo brand">{APP_NAME.toLowerCase()}!</h1>
      </div>
      <form className="join-form" onSubmit={submit} noValidate>
        <label className="field">
          <span className="label">{t.roomCode}</span>
          <input
            ref={codeInput}
            className="input code-input"
            value={code}
            onChange={(e) => setCode(cleanCodeInput(e.target.value))}
            placeholder="ABCD"
            dir="ltr"
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            inputMode="text"
            enterKeyHint="next"
            aria-describedby="code-help"
          />
          <span id="code-help" className="help">
            {t.codeHelp}
          </span>
        </label>

        <label className="field">
          <span className="label">{t.yourName}</span>
          <input
            ref={nameInput}
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.namePlaceholder}
            dir="auto"
            autoComplete="nickname"
            autoCorrect="off"
            spellCheck={false}
            maxLength={PLAYER_NAME_MAX * 4 /* emoji take several characters; the real check is on the server */}
            enterKeyHint="go"
          />
          <span className="help">{t.nameHelp}</span>
        </label>

        <div className="field">
          <span className="label" id="avatar-label">
            {t.character}
          </span>
          <AvatarPicker value={avatar} onPick={setAvatar} label={t.character} />
        </div>

        {failure && (
          <p className="alert" role="alert">
            {t.failure[failure]}
          </p>
        )}

        <button className="button" type="submit" disabled={!ready || busy}>
          {busy ? t.joining : t.join}
        </button>
      </form>
      {onAccount && (
        <button type="button" className="switch-link plain" onClick={onAccount}>
          {t.account}
        </button>
      )}
      {/* The app is for players: a phone is no TV. */}
      {!inPhoneApp() && (
        <a className="switch-link" href={tvUrl()}>
          {t.host}
        </a>
      )}
      <SiteFooter about />
    </main>
  );
}
