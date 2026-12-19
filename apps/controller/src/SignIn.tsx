// Create an account or sign in, before joining a room: Google, or an email address and the code we send there.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { APP_NAME, PLAYER_NAME_MAX, ROOM_CODE_LENGTH, checkPlayerName, type AccountInfo, type AccountStatus } from '@hush/shared';
import { LogoFace } from '@hush/theme/logo';
import { texts, useLanguage, useTexts } from '@hush/sdk/language';
import { failureOf, googleProblem, googleUrl, loadWaiting, saveWaiting, sendCode, verifyCode, type AccountFailure, type Waiting } from './account.ts';
import { SiteFooter } from './SiteFooter.tsx';
import { tvUrl } from './site.ts';

/** The server sends a new code at most this often. */
const RESEND_SECONDS = 30;
const CODE_LENGTH = 6;

export const ACCOUNT_TEXT = texts(
  {
    failure: {
      BAD_EMAIL: "That email address doesn't look right.",
      BAD_NAME: "We can't use that name. Try another one.",
      WRONG_CODE: 'Wrong code. Check the email and try again.',
      CODE_EXPIRED: 'This code no longer works. Ask for a new one.',
      TOO_MANY: 'Too many tries. Wait a little, then try again.',
      SEND_FAILED: "We couldn't send the email. Try again.",
      NOT_SET_UP: "This way to sign in isn't available right now.",
      SIGN_IN: 'You were signed out. Sign in again.',
      SERVER: 'Something went wrong. Try again.',
      UNREACHABLE: "Can't reach the game. Check your internet connection and try again.",
    } as Record<AccountFailure, string>,
  },
  {
    failure: {
      BAD_EMAIL: 'عنوان البريد الإلكتروني غير صحيح.',
      BAD_NAME: 'لا يمكن استخدام هذا الاسم. جرّب اسمًا آخر.',
      WRONG_CODE: 'الرمز غير صحيح. تأكد من الرسالة وحاول مجددًا.',
      CODE_EXPIRED: 'لم يعد هذا الرمز صالحًا. اطلب رمزًا جديدًا.',
      TOO_MANY: 'محاولات كثيرة. انتظر قليلًا ثم حاول مجددًا.',
      SEND_FAILED: 'تعذّر إرسال الرسالة. حاول مجددًا.',
      NOT_SET_UP: 'طريقة الدخول هذه غير متاحة الآن.',
      SIGN_IN: 'تم تسجيل خروجك. سجّل الدخول مجددًا.',
      SERVER: 'حدث خطأ ما. حاول مجددًا.',
      UNREACHABLE: 'تعذّر الوصول إلى اللعبة. تحقق من اتصالك بالإنترنت وحاول مجددًا.',
    },
  },
);

const TEXT = texts(
  {
    joiningRoom: "You're joining room",
    welcome: 'Party games on your TV, played with your phones.',
    create: 'Create account',
    signIn: 'Sign in',
    once: 'You do this once. Next time you go straight into the room.',
    ages: `${APP_NAME} is for ages 13 and up.`,
    google: 'Continue with Google',
    or: 'or with your email',
    name: 'Your name',
    namePlaceholder: 'Name',
    nameHelp: `English or Arabic, up to ${PLAYER_NAME_MAX} characters`,
    email: 'Your email',
    emailHelp: 'Other players never see it',
    sendCode: 'Email me a code',
    sending: 'Sending…',
    agreeBefore: 'By continuing you confirm you are 13 or older and accept the ',
    terms: 'terms',
    and: ' and ',
    privacy: 'privacy policy',
    agreeAfter: '.',
    back: 'Back',
    checkEmail: 'Check your email',
    sentTo: 'We sent a 6-digit code to',
    code: 'Your code',
    spam: 'Not there? Look in your spam folder.',
    go: 'Continue',
    checking: 'Checking…',
    again: 'Send a new code',
    againIn: (s: number) => `New code in ${s} s`,
    sentAgain: 'We sent a new code.',
    host: 'Host a party on this screen instead',
    googleFailed: "Google sign-in didn't finish. Try again, or use your email.",
    googleEmail: 'You already have an account with this email. Sign in with your email below.',
  },
  {
    joiningRoom: 'أنت تدخل الغرفة',
    welcome: 'ألعاب جماعية على التلفاز، تلعبونها بهواتفكم.',
    create: 'أنشئ حسابًا',
    signIn: 'سجّل الدخول',
    once: 'مرة واحدة فقط. في المرة القادمة تدخل الغرفة مباشرة.',
    ages: 'هش بارتي لمن هم في سن 13 فما فوق.',
    google: 'المتابعة باستخدام Google',
    or: 'أو ببريدك الإلكتروني',
    name: 'اسمك',
    namePlaceholder: 'الاسم',
    nameHelp: `بالعربية أو الإنجليزية، حتى ${PLAYER_NAME_MAX} حرفًا`,
    email: 'بريدك الإلكتروني',
    emailHelp: 'لا يراه اللاعبون الآخرون أبدًا',
    sendCode: 'أرسل لي رمزًا',
    sending: 'جارٍ الإرسال…',
    agreeBefore: 'بالمتابعة تؤكد أن عمرك 13 عامًا أو أكثر وتوافق على ',
    terms: 'الشروط',
    and: ' و',
    privacy: 'سياسة الخصوصية',
    agreeAfter: '.',
    back: 'رجوع',
    checkEmail: 'افتح بريدك الإلكتروني',
    sentTo: 'أرسلنا رمزًا من 6 أرقام إلى',
    code: 'الرمز',
    spam: 'لم تجده؟ ابحث في البريد غير المرغوب فيه.',
    go: 'متابعة',
    checking: 'جارٍ التحقق…',
    again: 'أرسل رمزًا جديدًا',
    againIn: (s) => `رمز جديد بعد ${s} ث`,
    sentAgain: 'أرسلنا رمزًا جديدًا.',
    host: 'أو استضف حفلة على هذه الشاشة',
    googleFailed: 'لم يكتمل الدخول عبر Google. حاول مجددًا، أو استخدم بريدك الإلكتروني.',
    googleEmail: 'لديك حساب بهذا البريد الإلكتروني. سجّل الدخول ببريدك في الأسفل.',
  },
);

type Step = 'start' | 'create' | 'signin' | 'code';

interface Props {
  /** The room from the QR code, or ''. */
  roomCode: string;
  ways: Pick<AccountStatus, 'google' | 'email'>;
  /** Why we are here again, e.g. the session ended. */
  failure: AccountFailure | null;
  onSignedIn: (me: AccountInfo) => void;
}

export function SignIn({ roomCode, ways, failure: firstFailure, onSignedIn }: Props) {
  const t = useTexts(TEXT);
  const failureText = useTexts(ACCOUNT_TEXT).failure;
  const language = useLanguage();
  const [google] = useState(googleProblem);
  const [waiting, setWaiting] = useState<Waiting | null>(loadWaiting);
  const [step, setStep] = useState<Step>(() => (google ? 'signin' : waiting ? 'code' : 'start'));
  const [name, setName] = useState(waiting?.name ?? '');
  const [email, setEmail] = useState(waiting?.email ?? '');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(() =>
    google === 'failed' ? t.googleFailed : google === 'email' ? t.googleEmail : firstFailure ? failureText[firstFailure] : null,
  );

  const goTo = (next: Step) => {
    setProblem(null);
    setStep(next);
  };

  /** Asks for a code. True when it is on its way. */
  async function request(newEmail: string, newName?: string): Promise<boolean> {
    setBusy(true);
    setProblem(null);
    try {
      await sendCode(newEmail, language);
      const next: Waiting = { email: newEmail.trim(), sentAt: Date.now(), ...(newName ? { name: newName } : {}) };
      saveWaiting(next);
      setWaiting(next);
      return true;
    } catch (error) {
      setProblem(failureText[failureOf(error)]);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (step === 'create') {
      const checked = checkPlayerName(name);
      if (!checked.ok) return setProblem(failureText.BAD_NAME);
      if (await request(email, checked.name)) setStep('code');
    } else if (await request(email)) {
      setStep('code');
    }
  }

  const alert = problem && (
    <p className="alert" role="alert">
      {problem}
    </p>
  );
  const top = (title: string, to: Step) => (
    <div className="signin-head">
      <button type="button" className="setup-back" onClick={() => goTo(to)} aria-label={t.back}>
        <span aria-hidden="true">{language === 'ar' ? '›' : '‹'}</span>
      </button>
      <h1>{title}</h1>
    </div>
  );

  if (step === 'code' && waiting) {
    return (
      <CodeStep
        key={waiting.email}
        waiting={waiting}
        top={top(t.checkEmail, waiting.name ? 'create' : 'signin')}
        onAgain={() => request(waiting.email, waiting.name)}
        onSignedIn={(me) => {
          saveWaiting(null);
          onSignedIn(me);
        }}
      />
    );
  }

  if (step === 'create' || step === 'signin') {
    const ready = email.trim() !== '' && (step === 'signin' || name.trim() !== '');
    return (
      <main className="screen">
        <form className="join-form" onSubmit={(e) => void submit(e)} noValidate>
          {top(step === 'create' ? t.create : t.signIn, 'start')}
          {alert}
          {ways.google && (
            <a className="button secondary google-button" href={googleUrl(roomCode)}>
              <GoogleMark />
              {t.google}
            </a>
          )}
          {ways.google && ways.email && <p className="or-line">{t.or}</p>}
          {ways.email && step === 'create' && (
            <label className="field">
              <span className="label">{t.name}</span>
              <input
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.namePlaceholder}
                dir="auto"
                autoComplete="nickname"
                autoCorrect="off"
                spellCheck={false}
                maxLength={PLAYER_NAME_MAX * 4}
                enterKeyHint="next"
              />
              <span className="help">{t.nameHelp}</span>
            </label>
          )}
          {ways.email && (
            <label className="field">
              <span className="label">{t.email}</span>
              <input
                className="input email-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                dir="ltr"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                maxLength={254}
                enterKeyHint="send"
              />
              <span className="help">{t.emailHelp}</span>
            </label>
          )}
          {ways.email && (
            <button className="button" type="submit" disabled={!ready || busy}>
              {busy ? t.sending : t.sendCode}
            </button>
          )}
          {!ways.email && !ways.google && <p className="alert">{failureText.NOT_SET_UP}</p>}
          <p className="help agree">
            {t.agreeBefore}
            <a href="/terms" target="_blank" rel="noreferrer">
              {t.terms}
            </a>
            {t.and}
            <a href="/privacy" target="_blank" rel="noreferrer">
              {t.privacy}
            </a>
            {t.agreeAfter}
          </p>
        </form>
      </main>
    );
  }

  return (
    <main className="screen">
      <div className="brand-lockup">
        <LogoFace />
        <h1 className="logo brand">{APP_NAME.toLowerCase()}!</h1>
      </div>
      {roomCode.length === ROOM_CODE_LENGTH ? (
        <p className="signin-room">
          <span>{t.joiningRoom}</span>
          <bdi dir="ltr" className="sticker">
            {roomCode}
          </bdi>
        </p>
      ) : (
        <p className="hint">{t.welcome}</p>
      )}
      <div className="join-form">
        {alert}
        <button type="button" className="button" onClick={() => goTo('create')}>
          {t.create}
        </button>
        <button type="button" className="button secondary" onClick={() => goTo('signin')}>
          {t.signIn}
        </button>
      </div>
      <p className="hint small-hint">
        {t.once}
        <br />
        <strong>{t.ages}</strong>
      </p>
      <a className="switch-link" href={tvUrl()}>
        {t.host}
      </a>
      <SiteFooter about />
    </main>
  );
}

/** Western digits only, whatever keyboard they came from. */
const cleanCode = (text: string) =>
  text
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .replace(/\D/g, '')
    .slice(0, CODE_LENGTH);

function CodeStep({
  waiting,
  top,
  onAgain,
  onSignedIn,
}: {
  waiting: Waiting;
  top: ReactNode;
  /** Sends a new code; the problem, if any, is shown by the parent's state, so we only need to know if it worked. */
  onAgain: () => Promise<boolean>;
  onSignedIn: (me: AccountInfo) => void;
}) {
  const t = useTexts(TEXT);
  const failureText = useTexts(ACCOUNT_TEXT).failure;
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [wait, setWait] = useState(() => secondsLeft(waiting.sentAt));
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => input.current?.focus(), []);
  useEffect(() => {
    setWait(secondsLeft(waiting.sentAt));
    const tick = setInterval(() => setWait(secondsLeft(waiting.sentAt)), 500);
    return () => clearInterval(tick);
  }, [waiting.sentAt]);

  async function check(full: string) {
    if (busy || full.length !== CODE_LENGTH) return;
    setBusy(true);
    setProblem(null);
    setNote(null);
    try {
      onSignedIn(await verifyCode(waiting.email, full, waiting.name));
    } catch (error) {
      const reason = failureOf(error);
      setProblem(failureText[reason]);
      if (reason !== 'UNREACHABLE') setCode('');
      setBusy(false);
      input.current?.focus();
    }
  }

  return (
    <main className="screen">
      <form
        className="join-form"
        onSubmit={(e) => {
          e.preventDefault();
          void check(code);
        }}
        noValidate
      >
        {top}
        <p className="sent-to">
          {t.sentTo} <bdi dir="ltr">{waiting.email}</bdi>
        </p>
        <label className="field">
          <span className="label">{t.code}</span>
          <input
            ref={input}
            className="input digits-input"
            value={code}
            onChange={(e) => {
              const next = cleanCode(e.target.value);
              setCode(next);
              if (next.length === CODE_LENGTH) void check(next); // pasted or filled in by the phone: no extra tap
            }}
            placeholder="000000"
            dir="ltr"
            inputMode="numeric"
            autoComplete="one-time-code"
            enterKeyHint="go"
          />
          <span className="help">{t.spam}</span>
        </label>
        {problem && (
          <p className="alert" role="alert">
            {problem}
          </p>
        )}
        {note && (
          <p className="help" role="status">
            {note}
          </p>
        )}
        <button className="button" type="submit" disabled={busy || code.length !== CODE_LENGTH}>
          {busy ? t.checking : t.go}
        </button>
        <button
          type="button"
          className="switch-link plain"
          disabled={wait > 0 || busy}
          onClick={() => {
            setProblem(null);
            setNote(null);
            void onAgain().then((ok) => (ok ? setNote(t.sentAgain) : setProblem(failureText.SEND_FAILED)));
          }}
        >
          {wait > 0 ? t.againIn(wait) : t.again}
        </button>
      </form>
    </main>
  );
}

const secondsLeft = (sentAt: number) => Math.max(0, Math.ceil(RESEND_SECONDS - (Date.now() - sentAt) / 1000));

/** Google's own "G", in Google's own colours, as their sign-in rules ask. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" width="24" height="24" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
