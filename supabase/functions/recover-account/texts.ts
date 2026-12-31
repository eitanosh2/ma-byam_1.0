// The two emails, in the account's language.
type T = { dir: "rtl" | "ltr"; verify: string; reset: string; verifyBody: (u: string) => string; resetBody: (u: string) => string; valid: string; ignoreVerify: string; ignoreReset: string };
const TEXTS: Record<string, T> = {
  he: { dir: "rtl", verify: "קוד לאימות המייל", reset: "קוד לסיסמה חדשה",
    verifyBody: u => `זה הקוד לאימות המייל של החשבון ${u} באפליקציית מה בי״ם:`, resetBody: u => `זה הקוד לבחירת סיסמה חדשה לחשבון ${u} באפליקציית מה בי״ם:`,
    valid: "הקוד תקף ל־15 דקות. לא מעבירים אותו לאף אחד, גם לא לצוות שלנו.",
    ignoreVerify: "לא ביקשת קוד? אפשר להתעלם מההודעה.", ignoreReset: "לא ביקשת קוד? אפשר להתעלם מההודעה, והסיסמה לא תשתנה." },
  ar: { dir: "rtl", verify: "رمز تأكيد البريد", reset: "رمز لكلمة مرور جديدة",
    verifyBody: u => `هذا رمز تأكيد البريد للحساب ${u} في تطبيق מה בי״ם:`, resetBody: u => `هذا رمز اختيار كلمة مرور جديدة للحساب ${u} في تطبيق מה בי״ם:`,
    valid: "الرمز صالح لمدة 15 دقيقة. لا تعطوه لأحد، ولا حتى لفريقنا.",
    ignoreVerify: "لم تطلبوا رمزًا؟ يمكن تجاهل الرسالة.", ignoreReset: "لم تطلبوا رمزًا؟ يمكن تجاهل الرسالة، ولن تتغير كلمة المرور." },
  en: { dir: "ltr", verify: "Your email confirmation code", reset: "Your code for a new password",
    verifyBody: u => `This code confirms the email address of the account ${u} in the מה בי״ם app:`, resetBody: u => `This code lets you choose a new password for the account ${u} in the מה בי״ם app:`,
    valid: "It works for 15 minutes. Don't give it to anyone, including our team.",
    ignoreVerify: "Didn't ask for a code? You can ignore this message.", ignoreReset: "Didn't ask for a code? You can ignore this message, and the password stays the same." },
  ru: { dir: "ltr", verify: "Код подтверждения почты", reset: "Код для нового пароля",
    verifyBody: u => `Этот код подтверждает почту аккаунта ${u} в приложении מה בי״ם:`, resetBody: u => `Этот код нужен, чтобы выбрать новый пароль для аккаунта ${u} в приложении מה בי״ם:`,
    valid: "Код действует 15 минут. Не передавайте его никому, даже нашей команде.",
    ignoreVerify: "Код запрашивали не вы? Просто не обращайте внимания на это письмо.", ignoreReset: "Код запрашивали не вы? Просто не обращайте внимания на это письмо, пароль не изменится." },
};
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function mailText(kind: "verify" | "reset", lang: string, username: string, code: string) {
  const t = TEXTS[lang] || TEXTS.he, body = kind === "verify" ? t.verifyBody : t.resetBody, ignore = kind === "verify" ? t.ignoreVerify : t.ignoreReset;
  const plain = `\u2068${username}\u2069`; // the username is in English letters: kept in one piece inside right-to-left text
  return {
    subject: `${t[kind]} · מה בי״ם`,
    text: `${body(plain)}\n\n${code}\n\n${t.valid}\n${ignore}`,
    html: `<!DOCTYPE html><html dir="${t.dir}"><body style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#222"><p>${body(`<b dir="ltr">${esc(username)}</b>`)}</p>`
      + `<p dir="ltr" style="font-size:30px;font-weight:bold;letter-spacing:4px;text-align:center">${esc(code)}</p><p>${t.valid}</p><p style="color:#666">${ignore}</p></body></html>`,
  };
}
