// The sign-in email, in the player's language. Nothing a stranger typed goes into it (no names), so nobody
// can use our address to send their own words.
import { APP_NAME } from '@hush/shared';

export const CODE_SENDER = { email: 'hello@hushparty.app', name: APP_NAME };

export function codeEmail(code: string, language: 'en' | 'ar') {
  const t =
    language === 'ar'
      ? {
          subject: `${code} هو رمز الدخول إلى هش بارتي`,
          title: 'رمز الدخول',
          body: 'اكتب هذا الرمز على هاتفك لتدخل الحفلة. يعمل الرمز لمدة 10 دقائق ولمرة واحدة.',
          ignore: 'لم تطلب هذا الرمز؟ تجاهل هذه الرسالة، ولا تعطِ الرمز لأحد.',
        }
      : {
          subject: `${code} is your ${APP_NAME} code`,
          title: 'Your sign-in code',
          body: 'Type this code on your phone to join the party. It works once, for 10 minutes.',
          ignore: "Didn't ask for this code? Ignore this email, and don't give the code to anyone.",
        };
  const dir = language === 'ar' ? 'rtl' : 'ltr';
  return {
    subject: t.subject,
    text: `${t.title}: ${code}\n\n${t.body}\n\n${t.ignore}\n`,
    html: `<!doctype html><html lang="${language}" dir="${dir}"><body style="margin:0;background:#fff1cc;padding:24px;font-family:system-ui,'Segoe UI',Tahoma,sans-serif;color:#2a1b5c">
<div style="max-width:420px;margin:0 auto;background:#fff;border:3px solid #2a1b5c;border-radius:20px;padding:24px;text-align:center">
<p style="font-size:22px;font-weight:800;margin:0 0 12px">${t.title}</p>
<p dir="ltr" style="font-size:38px;font-weight:800;letter-spacing:8px;margin:0 0 16px;background:#ffc93c;border-radius:14px;padding:10px">${code}</p>
<p style="font-size:16px;margin:0 0 12px">${t.body}</p>
<p style="font-size:14px;margin:0;color:#5b4e86">${t.ignore}</p>
</div></body></html>`,
  };
}
