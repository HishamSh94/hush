// Create an account or sign in, before joining a room: with Google, or with an email address and a password.
// A new account and a new password both end with the code we email (DECISIONS #37).
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  ACCOUNT_AGE,
  APP_NAME,
  PASSWORD_MAX,
  PASSWORD_MIN,
  PLAYER_NAME_MAX,
  ROOM_CODE_LENGTH,
  ageOn,
  checkPlayerName,
  onlyDigits,
  passwordOk,
  readBirthday,
  type AccountInfo,
  type AccountStatus,
} from '@hush/shared';
import { LogoFace } from '@hush/theme/logo';
import { phoneApp } from '@hush/sdk/phone-app';
import { texts, useLanguage, useTexts } from '@hush/sdk/language';
import {
  createAccount,
  failureOf,
  finishGoogle,
  googleFromApp,
  googleProblem,
  googleUrl,
  loadWaiting,
  newPassword,
  saveWaiting,
  sendAgain,
  signInWith,
  signOut,
  verifyCode,
  type AccountFailure,
  type Waiting,
} from './account.ts';
import { SiteFooter } from './SiteFooter.tsx';
import { inPhoneApp, tvUrl } from './site.ts';

/** The server sends a new code at most this often. */
const RESEND_SECONDS = 30;
const CODE_LENGTH = 6;

export const ACCOUNT_TEXT = texts(
  {
    failure: {
      BAD_EMAIL: "That email address doesn't look right.",
      BAD_NAME: "We can't use that name. Try another one.",
      BAD_BIRTHDAY: "That date of birth doesn't look right. Check the day, month and year.",
      TOO_YOUNG: `Sorry, ${APP_NAME} is for ages ${ACCOUNT_AGE} and up.`,
      WEAK_PASSWORD: `Choose a password with at least ${PASSWORD_MIN} characters that is hard to guess.`,
      WRONG_LOGIN: 'Wrong email or password. If you joined with Google, use the Google button.',
      NO_ACCOUNT: 'There is no account with this email yet. Create one.',
      WRONG_CODE: 'Wrong code. Check the email and try again.',
      CODE_EXPIRED: 'This code no longer works. Ask for a new one.',
      TOO_MANY: 'Too many tries. Wait a little, then try again.',
      SEND_FAILED: "We couldn't send the email. Try again.",
      GOOGLE_AGAIN: 'That took too long. Continue with Google again.',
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
      BAD_BIRTHDAY: 'تاريخ الميلاد غير صحيح. تأكد من اليوم والشهر والسنة.',
      TOO_YOUNG: `عذرًا، هش بارتي لمن هم في سن ${ACCOUNT_AGE} فما فوق.`,
      WEAK_PASSWORD: `اختر كلمة مرور من ${PASSWORD_MIN} أحرف أو أكثر يصعب تخمينها.`,
      WRONG_LOGIN: 'البريد الإلكتروني أو كلمة المرور غير صحيحة. إذا سجّلت عبر Google فاستخدم زر Google.',
      NO_ACCOUNT: 'لا يوجد حساب بهذا البريد الإلكتروني بعد. أنشئ حسابًا.',
      WRONG_CODE: 'الرمز غير صحيح. تأكد من الرسالة وحاول مجددًا.',
      CODE_EXPIRED: 'لم يعد هذا الرمز صالحًا. اطلب رمزًا جديدًا.',
      TOO_MANY: 'محاولات كثيرة. انتظر قليلًا ثم حاول مجددًا.',
      SEND_FAILED: 'تعذّر إرسال الرسالة. حاول مجددًا.',
      GOOGLE_AGAIN: 'انتهت المهلة. تابع باستخدام Google مرة أخرى.',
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
    birthday: 'Date of birth',
    birthdayHelp: 'Other players never see it',
    lastStep: 'One last question',
    lastStepNote: 'You are creating an account with',
    day: 'Day',
    month: 'Month',
    year: 'Year',
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    password: 'Password',
    newPassword: 'New password',
    passwordHelp: `At least ${PASSWORD_MIN} characters`,
    confirm: 'Confirm password',
    mismatch: "The two passwords aren't the same.",
    show: 'Show',
    hide: 'Hide',
    showPassword: 'Show password',
    codeNext: 'Next, we email you a code to confirm your address.',
    forgot: 'Forgot your password?',
    reset: 'New password',
    resetNote: 'Choose a new password. We email you a code to confirm it is you.',
    sending: 'One moment…',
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
    googleEmail: 'You already have an account with this email. Sign in with your password below.',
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
    birthday: 'تاريخ الميلاد',
    birthdayHelp: 'لا يراه اللاعبون الآخرون أبدًا',
    lastStep: 'سؤال أخير',
    lastStepNote: 'أنت تنشئ حسابًا بالبريد',
    day: 'اليوم',
    month: 'الشهر',
    year: 'السنة',
    months: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
    password: 'كلمة المرور',
    newPassword: 'كلمة المرور الجديدة',
    passwordHelp: `${PASSWORD_MIN} أحرف على الأقل`,
    confirm: 'تأكيد كلمة المرور',
    mismatch: 'كلمتا المرور غير متطابقتين.',
    show: 'إظهار',
    hide: 'إخفاء',
    showPassword: 'إظهار كلمة المرور',
    codeNext: 'بعد ذلك نرسل إليك رمزًا لتأكيد بريدك الإلكتروني.',
    forgot: 'نسيت كلمة المرور؟',
    reset: 'كلمة مرور جديدة',
    resetNote: 'اختر كلمة مرور جديدة. سنرسل إليك رمزًا لنتأكد أنه أنت.',
    sending: 'لحظة…',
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
    googleEmail: 'لديك حساب بهذا البريد الإلكتروني. سجّل الدخول بكلمة المرور في الأسفل.',
  },
);

type Step = 'start' | 'create' | 'signin' | 'reset' | 'code' | 'birthday';

interface Props {
  /** The room from the QR code, or ''. */
  roomCode: string;
  /** The page to come back to from Google, when it is not the room's (the owner's dashboard). */
  back?: string;
  /** Where to begin: 'signin' where only somebody with an account has something to do. */
  first?: 'start' | 'signin';
  ways: Pick<AccountStatus, 'google' | 'email' | 'newcomer'>;
  /** Why we are here again, e.g. the session ended. */
  failure: AccountFailure | null;
  onSignedIn: (me: AccountInfo) => void;
}

export function SignIn({ roomCode, back, first = 'start', ways, failure: firstFailure, onSignedIn }: Props) {
  const t = useTexts(TEXT);
  const failureText = useTexts(ACCOUNT_TEXT).failure;
  const language = useLanguage();
  const [google] = useState(googleProblem);
  const [waiting, setWaiting] = useState<Waiting | null>(loadWaiting);
  const [step, setStep] = useState<Step>(() => (google ? 'signin' : ways.newcomer ? 'birthday' : waiting ? 'code' : first));
  const [name, setName] = useState('');
  const [born, setBorn] = useState<Born>({ day: '', month: '', year: '' });
  const birthday = born.day && born.month && born.year ? `${born.day}/${born.month}/${born.year}` : '';
  const [email, setEmail] = useState(waiting?.email ?? '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(() =>
    google === 'failed' ? t.googleFailed : google === 'email' ? t.googleEmail : firstFailure ? failureText[firstFailure] : null,
  );

  const goTo = (next: Step) => {
    setProblem(null);
    setPassword('');
    setConfirm('');
    setStep(next);
  };

  /** What is wrong with the form, before asking the server (which checks it all again). */
  function wrongWith(step: Step): string | null {
    if (step === 'create') {
      if (!checkPlayerName(name).ok) return failureText.BAD_NAME;
      const day = readBirthday(birthday);
      const age = day ? ageOn(day, Date.now()) : -1;
      if (age < 0) return failureText.BAD_BIRTHDAY;
      if (age < ACCOUNT_AGE) return failureText.TOO_YOUNG;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return failureText.BAD_EMAIL;
    if (step === 'signin') return null;
    if (!passwordOk(password, email)) return failureText.WEAK_PASSWORD;
    return password === confirm ? null : t.mismatch;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const wrong = wrongWith(step);
    setProblem(wrong);
    if (wrong) return;
    setBusy(true);
    try {
      const from = step === 'create' || step === 'signin' ? step : 'reset';
      let ticket: string;
      if (from === 'signin') {
        const answer = await signInWith(email, password, language);
        if (answer.me) return onSignedIn(answer.me);
        ticket = answer.ticket; // two-step sign-in: the code we emailed comes next
      } else if (from === 'create') ticket = await createAccount({ name, birthday, email, password }, language);
      else ticket = await newPassword(email, password, language);
      const next: Waiting = { email: email.trim(), ticket, from, sentAt: Date.now() };
      saveWaiting(next);
      setWaiting(next);
      goTo('code');
    } catch (error) {
      setProblem(failureText[failureOf(error)]);
    } finally {
      setBusy(false);
    }
  }

  const backTo = back ?? (roomCode ? `/j/${roomCode}` : '/join');

  /** In the phone app: Google's page opens in the phone's browser, over the app. */
  async function openGoogle() {
    if (busy) return;
    setProblem(null);
    setBusy(true);
    try {
      if (!phoneApp()?.google?.(await googleFromApp(backTo, language))) setProblem(failureText.NOT_SET_UP);
    } catch (error) {
      setProblem(failureText[failureOf(error)]);
    } finally {
      setBusy(false);
    }
  }

  async function sendBirthday(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setProblem(null);
    setBusy(true);
    try {
      onSignedIn(await finishGoogle(birthday));
    } catch (error) {
      const reason = failureOf(error);
      // The server has forgotten who Google said this is: back to the first screen, which says why.
      if (reason === 'TOO_YOUNG' || reason === 'GOOGLE_AGAIN') goTo('start');
      setProblem(failureText[reason]);
      setBusy(false);
    }
  }

  const alert = problem && (
    <p className="alert" role="alert">
      {problem}
    </p>
  );
  const agree = (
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
  );
  const top = (title: string, to: Step, onBack = () => goTo(to)) => (
    <div className="signin-head">
      <button data-back type="button" className="setup-back" onClick={onBack} aria-label={t.back}>
        <span aria-hidden="true">{language === 'ar' ? '›' : '‹'}</span>
      </button>
      <h1>{title}</h1>
    </div>
  );

  if (step === 'code' && waiting) {
    return (
      <CodeStep
        key={waiting.ticket}
        waiting={waiting}
        top={top(t.checkEmail, waiting.from)}
        onAgain={async () => {
          await sendAgain(waiting.ticket, language);
          const next = { ...waiting, sentAt: Date.now() };
          saveWaiting(next);
          setWaiting(next);
        }}
        onSignedIn={(me) => {
          saveWaiting(null);
          onSignedIn(me);
        }}
      />
    );
  }

  if (step === 'birthday') {
    // "Back": the server forgets who Google said this is. If it can't be reached, it forgets by itself in ten minutes.
    const goBack = () => {
      void signOut().catch(() => undefined);
      goTo('start');
    };
    return (
      <main className="screen">
        <form className="join-form" onSubmit={(e) => void sendBirthday(e)} noValidate>
          {top(t.lastStep, 'start', goBack)}
          <p className="sent-to">
            {t.lastStepNote} <bdi dir="ltr">{ways.newcomer}</bdi>
          </p>
          <BirthdayLists value={born} onChange={setBorn} />
          {alert}
          <button className="button" type="submit" disabled={birthday === '' || busy}>
            {busy ? t.sending : t.go}
          </button>
          {agree}
        </form>
      </main>
    );
  }

  if (step === 'create' || step === 'signin' || step === 'reset') {
    const ready =
      email.trim() !== '' &&
      password !== '' &&
      (step === 'signin' || confirm !== '') &&
      (step !== 'create' || (name.trim() !== '' && birthday !== ''));
    const title = { create: t.create, signin: t.signIn, reset: t.reset }[step];
    // Inside the app, only when it knows the way through the browser.
    const inApp = inPhoneApp();
    const google = ways.google && step !== 'reset' && (!inApp || phoneApp()?.google !== undefined);
    return (
      <main className="screen">
        <form className="join-form" onSubmit={(e) => void submit(e)} noValidate>
          {top(title, step === 'reset' ? 'signin' : 'start')}
          {google && !inApp && (
            <a className="button secondary google-button" href={googleUrl(backTo)}>
              <GoogleMark />
              {t.google}
            </a>
          )}
          {google && inApp && (
            <button type="button" className="button secondary google-button" disabled={busy} onClick={() => void openGoogle()}>
              <GoogleMark />
              {t.google}
            </button>
          )}
          {google && ways.email && <p className="or-line">{t.or}</p>}
          {step === 'reset' && <p className="sent-to">{t.resetNote}</p>}
          {ways.email && step === 'create' && (
            <>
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
              <BirthdayLists value={born} onChange={setBorn} />
            </>
          )}
          {ways.email && (
            <>
              <label className="field">
                <span className="label">{t.email}</span>
                <input
                  className="input email-input ltr-input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  dir="ltr"
                  autoComplete={step === 'create' ? 'email' : 'username'}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={254}
                  enterKeyHint="next"
                />
                {step === 'create' && <span className="help">{t.emailHelp}</span>}
              </label>
              <PasswordField
                key={step}
                label={step === 'reset' ? t.newPassword : t.password}
                help={step === 'signin' ? undefined : t.passwordHelp}
                value={password}
                onChange={setPassword}
                isNew={step !== 'signin'}
                last={step === 'signin'}
              />
              {step !== 'signin' && <PasswordField label={t.confirm} value={confirm} onChange={setConfirm} isNew last />}
            </>
          )}
          {alert}
          {ways.email && (
            <button className="button" type="submit" disabled={!ready || busy}>
              {busy ? t.sending : step === 'signin' ? t.signIn : t.go}
            </button>
          )}
          {ways.email && step === 'create' && <p className="help agree">{t.codeNext}</p>}
          {ways.email && step === 'signin' && (
            <button type="button" className="switch-link plain" onClick={() => goTo('reset')}>
              {t.forgot}
            </button>
          )}
          {!ways.email && !ways.google && <p className="alert">{failureText.NOT_SET_UP}</p>}
          {agree}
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

/** What is chosen in the three lists ("05", "03", "2001"); '' = nothing yet. */
interface Born {
  day: string;
  month: string;
  year: string;
}

const two = (n: number) => String(n).padStart(2, '0');

/** Date of birth as three lists, newest year first: a phone shows each one in its own picker, nothing to type. */
function BirthdayLists({ value, onChange }: { value: Born; onChange: (value: Born) => void }) {
  const t = useTexts(TEXT);
  const thisYear = new Date().getFullYear();
  // February without a year yet: 29 days. Day 0 of the next month is the last day of this one.
  const daysIn = (b: Born) => (b.month ? new Date(Number(b.year || 2000), Number(b.month), 0).getDate() : 31);
  const pick = (part: keyof Born, choice: string) => {
    const next = { ...value, [part]: choice };
    // 31, then "April": there is no such day, so it has to be chosen again.
    onChange(Number(next.day) > daysIn(next) ? { ...next, day: '' } : next);
  };
  const lists: [keyof Born, string, [string, string][]][] = [
    ['day', t.day, Array.from({ length: daysIn(value) }, (_, i) => [two(i + 1), String(i + 1)])],
    ['month', t.month, t.months.map((name, i) => [two(i + 1), name])],
    ['year', t.year, Array.from({ length: 110 }, (_, i) => [String(thisYear - i), String(thisYear - i)])],
  ];
  return (
    <fieldset className="field birthday">
      <legend className="label">{t.birthday}</legend>
      <div className="birthday-lists">
        {lists.map(([part, label, options]) => (
          <select key={part} className="input" aria-label={label} value={value[part]} onChange={(e) => pick(part, e.target.value)}>
            <option value="" disabled>
              {label}
            </option>
            {options.map(([choice, text]) => (
              <option key={choice} value={choice}>
                {text}
              </option>
            ))}
          </select>
        ))}
      </div>
      <span className="help">{t.birthdayHelp}</span>
    </fieldset>
  );
}

const cleanCode = (text: string) => onlyDigits(text).slice(0, CODE_LENGTH);

function PasswordField({
  label,
  help,
  value,
  onChange,
  isNew,
  last = false,
}: {
  label: string;
  help?: string | undefined;
  value: string;
  onChange: (value: string) => void;
  /** Tells the phone's password manager to suggest one, or to fill in the saved one. */
  isNew: boolean;
  last?: boolean;
}) {
  const t = useTexts(TEXT);
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <div className="field">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <div className="password-box">
        <input
          id={id}
          className="input ltr-input"
          type={shown ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          dir="ltr"
          autoComplete={isNew ? 'new-password' : 'current-password'}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={PASSWORD_MAX}
          enterKeyHint={last ? 'go' : 'next'}
        />
        <button type="button" onClick={() => setShown(!shown)} aria-label={t.showPassword} aria-pressed={shown}>
          {shown ? t.hide : t.show}
        </button>
      </div>
      {help && <span className="help">{help}</span>}
    </div>
  );
}

function CodeStep({
  waiting,
  top,
  onAgain,
  onSignedIn,
}: {
  waiting: Waiting;
  top: ReactNode;
  /** Sends a new code. */
  onAgain: () => Promise<void>;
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
      onSignedIn(await verifyCode(waiting.ticket, full));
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
            setBusy(true);
            onAgain()
              .then(
                () => setNote(t.sentAgain),
                (error: unknown) => setProblem(failureText[failureOf(error)]),
              )
              .finally(() => setBusy(false));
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
