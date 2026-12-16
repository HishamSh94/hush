import { useEffect, useRef, useState, type FormEvent } from 'react';
import { APP_NAME, JOIN_ERROR_TEXT, PLAYER_NAME_MAX, ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from '@hush/shared';
import type { AvatarId } from '@hush/shared';
import type { JoinFailure } from '@hush/sdk';
import { AvatarPicker } from './AvatarPicker.tsx';
import { SERVER_URL, tvUrl } from './site.ts';
import { SiteFooter } from './SiteFooter.tsx';

export const FAILURE_TEXT: Record<JoinFailure, string> = {
  ...JOIN_ERROR_TEXT,
  SERVER_UNREACHABLE: SERVER_URL
    ? "Can't reach the game. Check your internet connection and try again."
    : "Can't reach the game. Make sure your phone is on the same Wi-Fi as the TV.",
};

interface Props {
  initialCode: string;
  initialName: string;
  initialAvatar: AvatarId | null;
  busy: boolean;
  failure: JoinFailure | null;
  onJoin: (code: string, name: string, avatar: AvatarId | null) => void;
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

export function JoinForm({ initialCode, initialName, initialAvatar, busy, failure, onJoin }: Props) {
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
      <h1 className="logo brand">{APP_NAME.toLowerCase()}!</h1>
      <form className="join-form" onSubmit={submit} noValidate>
        <label className="field">
          <span className="label">Room code</span>
          <input
            ref={codeInput}
            className="input code-input"
            value={code}
            onChange={(e) => setCode(cleanCodeInput(e.target.value))}
            placeholder="ABCD"
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            inputMode="text"
            enterKeyHint="next"
            aria-describedby="code-help"
          />
          <span id="code-help" className="help">
            The 4 letters on the TV
          </span>
        </label>

        <label className="field">
          <span className="label">Your name</span>
          <input
            ref={nameInput}
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name"
            dir="auto"
            autoComplete="nickname"
            autoCorrect="off"
            spellCheck={false}
            maxLength={PLAYER_NAME_MAX * 4 /* emoji take several characters; the real check is on the server */}
            enterKeyHint="go"
          />
          <span className="help">English or Arabic, up to {PLAYER_NAME_MAX} characters</span>
        </label>

        <div className="field">
          <span className="label" id="avatar-label">
            Pick your character
          </span>
          <AvatarPicker value={avatar} onPick={setAvatar} label="Pick your character" />
        </div>

        {failure && (
          <p className="alert" role="alert">
            {FAILURE_TEXT[failure]}
          </p>
        )}

        <button className="button" type="submit" disabled={!ready || busy}>
          {busy ? 'Joining…' : 'Join'}
        </button>
      </form>
      <a className="switch-link" href={tvUrl()}>
        Host a party on this screen instead
      </a>
      <SiteFooter about />
    </main>
  );
}
