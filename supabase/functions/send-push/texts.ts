// What every notification says, in the four languages. Pure, so the app and the server say the same thing:
// supabase/functions/send-push/texts.ts is an identical copy (`npm run sync:notif-texts` in app-native). Edit this one.
// Hebrew follows the app's rule: no gendered forms ("מעקב חדש: נועה", not "נועה התחיל/ה לעקוב").
export type NLang = "he" | "ar" | "en" | "ru";
export type NParams = { who?: string; crew?: string; title?: string; line?: string; text?: string; n?: number };
export type NGroup = "chats" | "crews" | "meetings" | "follows" | "picks" | "saved" | "security";
export type NText = { title: string; body?: string };
type T = (p: NParams) => [string, string?];
type Entry = { group: NGroup; icon: string; he: T; ar: T; en: T; ru: T };

const iso = (s?: string) => `\u2068${s || ""}\u2069`; // a Latin name inside a Hebrew line, and the other way round
const ruN = (n: number, one: string, few: string, many: string) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many);
const more = (p: NParams) => (p.n || 1) > 1;

export const NOTIF_TEXTS = {
  chatMessage: { group: "chats", icon: "send",
    he: p => [more(p) ? `${p.n} הודעות חדשות מ${iso(p.who)}` : `הודעה חדשה מ${iso(p.who)}`, p.text],
    ar: p => [more(p) ? `رسائل جديدة (${p.n}) من ${iso(p.who)}` : `رسالة جديدة من ${iso(p.who)}`, p.text],
    en: p => [more(p) ? `${p.n} new messages from ${iso(p.who)}` : `New message from ${iso(p.who)}`, p.text],
    ru: p => [more(p) ? `Новые сообщения (${p.n}): ${iso(p.who)}` : `Новое сообщение: ${iso(p.who)}`, p.text] },
  crewMessage: { group: "chats", icon: "send",
    he: p => [more(p) ? `${p.n} הודעות חדשות ב"${iso(p.crew)}"` : `הודעה חדשה ב"${iso(p.crew)}"`, p.text ? `${iso(p.who)}: ${p.text}` : undefined],
    ar: p => [more(p) ? `رسائل جديدة (${p.n}) في "${iso(p.crew)}"` : `رسالة جديدة في "${iso(p.crew)}"`, p.text ? `${iso(p.who)}: ${p.text}` : undefined],
    en: p => [more(p) ? `${p.n} new messages in "${iso(p.crew)}"` : `New message in "${iso(p.crew)}"`, p.text ? `${iso(p.who)}: ${p.text}` : undefined],
    ru: p => [more(p) ? `Новые сообщения (${p.n}) в «${iso(p.crew)}»` : `Новое сообщение в «${iso(p.crew)}»`, p.text ? `${iso(p.who)}: ${p.text}` : undefined] },
  crewInvite: { group: "crews", icon: "users",
    he: p => ["הזמנה לחבורה", p.crew], ar: p => ["دعوة إلى مجموعة", p.crew], en: p => ["You're invited to a crew", p.crew], ru: p => ["Приглашение в компанию", p.crew] },
  crewAdded: { group: "crews", icon: "users",
    he: p => ["צירפו אותך לחבורה", p.crew], ar: p => ["تمت إضافتك إلى مجموعة", p.crew], en: p => ["You were added to a crew", p.crew], ru: p => ["Вас добавили в компанию", p.crew] },
  crewPoll: { group: "crews", icon: "users",
    he: p => [`פעילות חדשה ב"${iso(p.crew)}": מגיעים?`, p.title], ar: p => [`نشاط جديد في "${iso(p.crew)}": قادمون؟`, p.title],
    en: p => [`New activity in "${iso(p.crew)}": are you in?`, p.title], ru: p => [`Новая активность в «${iso(p.crew)}»: идёте?`, p.title] },
  crewMeet: { group: "crews", icon: "pin",
    he: p => [`נקבעו מקום ושעה ב"${iso(p.crew)}"`, p.line || p.title], ar: p => [`تم تحديد المكان والوقت في "${iso(p.crew)}"`, p.line || p.title],
    en: p => [`Time and place set in "${iso(p.crew)}"`, p.line || p.title], ru: p => [`Место и время назначены в «${iso(p.crew)}»`, p.line || p.title] },
  crewMeetChanged: { group: "crews", icon: "pin",
    he: p => [`המקום או הזמן שונו ב"${iso(p.crew)}"`, p.line || p.title], ar: p => [`تغيّر المكان أو الوقت في "${iso(p.crew)}"`, p.line || p.title],
    en: p => [`Time or place changed in "${iso(p.crew)}"`, p.line || p.title], ru: p => [`Место или время изменены в «${iso(p.crew)}»`, p.line || p.title] },
  crewGo: { group: "crews", icon: "pin",
    he: p => [`היום נפגשים ב"${iso(p.crew)}"`, p.title], ar: p => [`نلتقي اليوم في "${iso(p.crew)}"`, p.title], en: p => [`Meeting up today: "${iso(p.crew)}"`, p.title], ru: p => [`Сегодня встреча: «${iso(p.crew)}»`, p.title] },
  crewRate: { group: "crews", icon: "star",
    he: p => ["איך היה? אפשר לדרג", p.title], ar: p => ["كيف كان؟ يمكن التقييم", p.title], en: p => ["How was it? You can rate it", p.title], ru: p => ["Как всё прошло? Можно оценить", p.title] },
  crewAllVoted: { group: "crews", icon: "check",
    he: p => [`כולם ענו ב"${iso(p.crew)}"`, "אפשר לקבוע מקום ושעה."], ar: p => [`أجاب الجميع في "${iso(p.crew)}"`, "يمكن تحديد المكان والوقت."],
    en: p => [`Everyone answered in "${iso(p.crew)}"`, "You can set a time and place."], ru: p => [`Все ответили в «${iso(p.crew)}»`, "Можно назначить место и время."] },
  crewBad: { group: "crews", icon: "alert",
    he: p => [`המקום או הזמן לא נוחים ל${iso(p.who)}`, p.crew], ar: p => [`المكان أو الوقت لا يناسب ${iso(p.who)}`, p.crew],
    en: p => [`The time or place doesn't suit ${iso(p.who)}`, p.crew], ru: p => [`Место или время не подходят: ${iso(p.who)}`, p.crew] },
  crewCancel: { group: "crews", icon: "alert",
    he: p => [`ביטול הגעה: ${iso(p.who)}`, p.crew], ar: p => [`إلغاء حضور: ${iso(p.who)}`, p.crew], en: p => [`${iso(p.who)} can't make it`, p.crew], ru: p => [`Отмена участия: ${iso(p.who)}`, p.crew] },
  remindVote: { group: "crews", icon: "clock",
    he: p => [`מחכים לתשובה שלך ב"${iso(p.crew)}"`, p.title], ar: p => [`بانتظار إجابتك في "${iso(p.crew)}"`, p.title], en: p => [`"${iso(p.crew)}" is waiting for your answer`, p.title], ru: p => [`В «${iso(p.crew)}» ждут вашего ответа`, p.title] },
  remindMeet: { group: "crews", icon: "clock",
    he: p => [`עוד לא אישרת מקום ושעה ב"${iso(p.crew)}"`, p.line || p.title], ar: p => [`لم تؤكد بعد المكان والوقت في "${iso(p.crew)}"`, p.line || p.title],
    en: p => [`Confirm the time and place in "${iso(p.crew)}"`, p.line || p.title], ru: p => [`Подтвердите место и время в «${iso(p.crew)}»`, p.line || p.title] },
  meetTomorrow: { group: "meetings", icon: "clock",
    he: p => [`מחר נפגשים ב"${iso(p.crew)}"`, p.line || p.title], ar: p => [`نلتقي غدًا في "${iso(p.crew)}"`, p.line || p.title], en: p => [`Meeting up tomorrow: "${iso(p.crew)}"`, p.line || p.title], ru: p => [`Завтра встреча: «${iso(p.crew)}»`, p.line || p.title] },
  meetToday: { group: "meetings", icon: "clock",
    he: p => [`היום נפגשים ב"${iso(p.crew)}"`, p.line || p.title], ar: p => [`نلتقي اليوم في "${iso(p.crew)}"`, p.line || p.title], en: p => [`Meeting up today: "${iso(p.crew)}"`, p.line || p.title], ru: p => [`Сегодня встреча: «${iso(p.crew)}»`, p.line || p.title] },
  meetSoon: { group: "meetings", icon: "clock",
    he: p => [`עוד מעט נפגשים ב"${iso(p.crew)}"`, p.line || p.title], ar: p => [`نلتقي قريبًا في "${iso(p.crew)}"`, p.line || p.title], en: p => [`Meeting up soon: "${iso(p.crew)}"`, p.line || p.title], ru: p => [`Скоро встреча: «${iso(p.crew)}»`, p.line || p.title] },
  followRequest: { group: "follows", icon: "user",
    he: p => [`בקשת מעקב מ${iso(p.who)}`], ar: p => [`طلب متابعة من ${iso(p.who)}`], en: p => [`Follow request from ${iso(p.who)}`], ru: p => [`Запрос на подписку: ${iso(p.who)}`] },
  followNew: { group: "follows", icon: "user",
    he: p => [`מעקב חדש: ${iso(p.who)}`], ar: p => [`متابعة جديدة: ${iso(p.who)}`], en: p => [`New follower: ${iso(p.who)}`], ru: p => [`Новый подписчик: ${iso(p.who)}`] },
  followApproved: { group: "follows", icon: "check",
    he: p => [`בקשת המעקב אחרי ${iso(p.who)} אושרה`], ar: p => [`تمت الموافقة على متابعة ${iso(p.who)}`], en: p => [`You can now follow ${iso(p.who)}`], ru: p => [`Подписка одобрена: ${iso(p.who)}`] },
  recommended: { group: "picks", icon: "heart",
    he: p => [more(p) ? `${p.n} פעילויות חדשות שמתאימות לך` : "פעילות חדשה שמתאימה לך", p.title], ar: p => [more(p) ? `أنشطة جديدة تناسبك (${p.n})` : "نشاط جديد يناسبك", p.title],
    en: p => [more(p) ? `${p.n} new activities for you` : "A new activity for you", p.title], ru: p => [more(p) ? `${p.n} ${ruN(p.n!, "новая активность", "новые активности", "новых активностей")} для вас` : "Новая активность для вас", p.title] },
  activities: { group: "picks", icon: "sparkle",
    he: p => [more(p) ? `נוספו ${p.n} פעילויות חדשות` : "נוספה פעילות חדשה", p.title], ar: p => [more(p) ? `أضيفت أنشطة جديدة (${p.n})` : "أضيف نشاط جديد", p.title],
    en: p => [more(p) ? `${p.n} new activities added` : "A new activity was added", p.title], ru: p => [more(p) ? `Добавлено: ${p.n} ${ruN(p.n!, "новая активность", "новые активности", "новых активностей")}` : "Добавлена новая активность", p.title] },
  suggestion: { group: "picks", icon: "sparkle",
    he: p => ["היי, חשבנו שזה יעניין אותך", p.title], ar: p => ["مرحبًا، ظننا أن هذا قد يهمك", p.title], en: p => ["Hey, we thought this would interest you", p.title], ru: p => ["Привет! Кажется, это вам понравится", p.title] },
  friendSave: { group: "picks", icon: "heart",
    he: p => [`חדש בשמורים של ${iso(p.who)}`, p.title], ar: p => [`جديد في محفوظات ${iso(p.who)}`, p.title], en: p => [`${iso(p.who)} saved an activity`, p.title], ru: p => [`Новое в сохранённом: ${iso(p.who)}`, p.title] },
  quizReminder: { group: "picks", icon: "clipboard",
    he: () => ["השאלון עוד לא הושלם", "כמה שאלות קצרות, וההמלצות יתאימו לך הרבה יותר."], ar: () => ["لم يكتمل الاستبيان بعد", "بضعة أسئلة قصيرة، وستناسبك التوصيات أكثر."],
    en: () => ["Your questionnaire isn't finished", "A few short questions, and the suggestions will fit you much better."], ru: () => ["Анкета ещё не заполнена", "Несколько коротких вопросов, и рекомендации станут точнее."] },
  savedSoon: { group: "saved", icon: "calendar",
    he: p => ["מחר: פעילות מהרשימה שלך", p.title], ar: p => ["غدًا: نشاط من قائمتك", p.title], en: p => ["Tomorrow: an activity on your list", p.title], ru: p => ["Завтра: активность из твоего списка", p.title] },
  savedClosed: { group: "saved", icon: "alert",
    he: p => ["עדכון בפעילות ששמרת", p.text ? `${p.title} · ${p.text}` : p.title], ar: p => ["تحديث لنشاط حفظته", p.text ? `${p.title} · ${p.text}` : p.title],
    en: p => ["Update to an activity you saved", p.text ? `${p.title} · ${p.text}` : p.title], ru: p => ["Изменение в сохранённой активности", p.text ? `${p.title} · ${p.text}` : p.title] },
  wentAsk: { group: "saved", icon: "pin",
    he: p => ["היית שם? אפשר לסמן", p.title], ar: p => ["هل كنت هناك؟ يمكن وضع علامة", p.title], en: p => ["Were you there? You can mark it", p.title], ru: p => ["Получилось сходить? Можно отметить", p.title] },
  inviteJoined: { group: "follows", icon: "users",
    he: p => [`הצטרפות דרך הקישור שלך: ${iso(p.who)}`], ar: p => [`انضمام عبر رابطك: ${iso(p.who)}`], en: p => [`${iso(p.who)} joined with your link`], ru: p => [`Регистрация по вашей ссылке: ${iso(p.who)}`] },
  buddyMatch: { group: "follows", icon: "users",
    he: p => [`גם ${iso(p.who)} רוצה ללכת עם מישהו`, p.title], ar: p => [`${iso(p.who)} أيضًا يبحث عن رفقة`, p.title], en: p => [`${iso(p.who)} is looking for company too`, p.title], ru: p => [`${iso(p.who)} тоже ищет компанию`, p.title] },
  signupAsk: { group: "saved", icon: "clipboard",
    he: p => ["האם נרשמת? אפשר לסמן", p.title], ar: p => ["هل سجّلت؟ يمكن الإجابة", p.title], en: p => ["Did you sign up? You can answer", p.title], ru: p => ["Получилось записаться? Можно ответить", p.title] },
  // to the team only: accounts with the admin role
  loginAlert: { group: "security", icon: "alert",
    he: p => ["ניסיונות התחברות כושלים חוזרים", `${iso(p.who)} · ${p.n || 0} ב־15 דקות`], ar: p => ["محاولات دخول فاشلة متكررة", `${iso(p.who)} · ${p.n || 0} خلال 15 دقيقة`],
    en: p => ["Repeated failed log-ins", `${iso(p.who)} · ${p.n || 0} in 15 minutes`], ru: p => ["Повторные неудачные входы", `${iso(p.who)} · ${p.n || 0} за 15 минут`] },
} satisfies Record<string, Entry>;
export type NotifKind = keyof typeof NOTIF_TEXTS;

/** Kinds whose text can hold a private message, or where and when someone is meeting: outside the app it is shown only on request. */
export const PRIVATE_BODY = new Set<string>(["chatMessage", "crewMessage", "crewMeet", "crewMeetChanged", "remindMeet", "meetToday", "meetTomorrow", "meetSoon"]);

export function notifText(kind: string, p: NParams, lang: string): NText {
  const e = (NOTIF_TEXTS as Record<string, Entry>)[kind];
  if (!e) return { title: "" };
  const [title, body] = (e[lang as NLang] || e.he)(p || {});
  return { title, body: body || undefined };
}
/** The same, for a lock screen or a shared computer: private parts are left out unless the person chose previews. */
export function outsideText(kind: string, p: NParams, lang: string, previews: boolean): NText {
  if (previews || !PRIVATE_BODY.has(kind)) return notifText(kind, p, lang);
  const { text: _t, line: _l, ...rest } = p || {};
  return notifText(kind, rest, lang);
}
