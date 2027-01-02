// The page the phone's browser shows after "Continue with Google" when the trip began in the Hush Party app
// (accounts.ts). It opens the app by itself; a browser that wants a tap first has the button.

/** The Android app's ID (apps/tv-android/app/build.gradle.kts). */
const APP = 'app.hushparty';

/** Only our own app can receive this address: "package" names it, so another app can't catch the code. */
export const appLink = (code: string | null) => `intent://signed-in${code ? `?code=${code}` : ''}#Intent;scheme=hushparty;package=${APP};end`;

const TEXT = {
  en: { dir: 'ltr', title: 'Back to Hush Party', button: 'Open Hush Party', note: 'You can close this page afterwards.' },
  ar: { dir: 'rtl', title: 'العودة إلى هش بارتي', button: 'افتح هش بارتي', note: 'يمكنك إغلاق هذه الصفحة بعد ذلك.' },
} as const;

/** `code`: letters, digits, "-" and "_" only, or null when the sign-in didn't work (the app then says so). */
export function backToAppPage(code: string | null, language: 'en' | 'ar'): string {
  const t = TEXT[language];
  const link = appLink(code).replace(/&/g, '&amp;');
  return `<!DOCTYPE html>
<html lang="${language}" dir="${t.dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0;url=${link}">
<title>${t.title}</title>
<style>
body { margin: 0; min-height: 100vh; display: grid; place-content: center; gap: 20px; padding: 24px; box-sizing: border-box; text-align: center; background: #2857e0; color: #fff; font: 700 18px/1.5 system-ui, sans-serif; }
h1 { margin: 0; font-size: 28px; }
a { padding: 16px 28px; border-radius: 20px; background: #ffd23f; color: #10214f; font-size: 20px; text-decoration: none; box-shadow: 0 6px 0 #d39a00; }
p { margin: 0; font-weight: 500; }
</style>
</head>
<body>
<h1>${t.title}</h1>
<a href="${link}">${t.button}</a>
<p>${t.note}</p>
</body>
</html>
`;
}
