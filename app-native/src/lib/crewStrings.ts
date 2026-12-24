// Crews (חבורות) and personal chats in the four languages, merged into STRINGS by strings.ts. Every key starts with "cr".
// The Hebrew block sets the type, so a key missing from another language is a TypeScript error.
// Names arrive already wrapped by bidiIsolate(). Arabic and Russian use "Label: n" so no plural form can come out wrong.
// The app's own lines in a chat are stored in Hebrew (the database checks them); crews.ts sysLine() turns them into crSys….
import type { Lang } from "./strings";

const HE = {
  // stages, answers, status
  crStage: { poll: "הצבעה", meet: "תיאום", go: "היפגשות", rate: "דירוג" },
  crStageName: { poll: "הצבעה: מגיעים?", meet: "תיאום פגישה", go: "היום נפגשים", rate: "איך היה?" },
  crRsvp: { yes: "אגיע", maybe: "אולי", no: "לא אגיע" },
  crMeetAns: { ok: "אישור הגעה", cancel: "ביטול הגעה", bad: "הזמן או המקום לא נוח" },
  crStatus: { open: "פתוח", cancelled: "בוטל", waiting: "מחכים לתשובות" },

  // the app's own lines in the chats
  crSysMade: "החבורה נוצרה", crSysNewEvent: "פעילות חדשה נפתחה בחבורה", crSysPoll: "ההצבעה נפתחה", crSysMeet: "תיאום פגישה", crSysGo: "היום נפגשים",
  crSysRate: "הפעילות הסתיימה, אפשר לדרג", crSysCancelled: "הפעילות בוטלה, אף אחד לא מגיע", crSysReopened: "הפעילות נפתחה מחדש",
  crSysBack: (stage: string) => `חזרה לשלב "${stage}"`,
  crSysInvited: (name: string) => `נשלחה הזמנה ל${name}`, crSysJoined: (name: string) => `חבר חדש בחבורה: ${name}`,
  crSysRemoved: (name: string) => `חבר הוסר מהחבורה: ${name}`, crSysLeft: (name: string) => `עזיבה: ${name}`,

  // notices
  crLeft: (crew: string) => `עזבת את "${crew}"`, crCancelled: "הפעילות בוטלה", crNobodyAnswered: "אף אחד לא ענה \"אגיע\" או \"אולי\".", crNobodyComing: "אף אחד לא מגיע.",
  crReopened: "הפעילות נפתחה מחדש", crAllIn: "כולם מגיעים!", crAllInBody: "אפשר לקבוע מקום ושעה.", crPlanChanged: "המקום או הזמן שונו", crPlanSet: "נקבעו מקום ושעה",
  crCanRate: "אפשר לדרג", crRateAdded: "הדירוג נוסף לדף הפעילות", crRateOnlyCrew: "הדירוג נשמר בחבורה, אבל לא עלה לדף הפעילות",
  crDeclined: (crew: string) => `ההזמנה ל"${crew}" נדחתה`, crPicTooBig: "התמונה גדולה מדי", crNoGallery: "אין הרשאה לגלריה", crBadPic: "אי אפשר להשתמש בתמונה הזאת",
  crMadeNotice: (crew: string) => `החבורה "${crew}" נוצרה`, crNewLinkMade: "נוצר קישור חדש",
  crInviteMsg: (crew: string, link: string) => `הזמנה לחבורה "${crew}" במה בי״ם:\n${link}`,

  // counts and lines
  crActs: (n: number) => (n === 1 ? "פעילות אחת" : `${n} פעילויות`), crActsOn: (n: number) => (n === 1 ? "פעילות אחת פועלת" : `${n} פעילויות פועלות`),
  crMembers: (n: number) => `${n} חברים`, crPeekMembers: (n: number) => (n === 1 ? "חבר אחד" : `${n} חברים`), crParticipants: (n: number) => `${n} משתתפים`,
  crComing: (n: number) => `${n} מגיעים`, crMaybeN: (n: number) => `${n} אולי`, crNoAnswerN: (n: number) => `${n} לא ענו`,
  crAnswered: (n: number, of: number) => `${n} מתוך ${of} ענו`, crApproved: (n: number) => `${n} אישרו הגעה`, crPicked: (n: number) => `נבחרו ${n}`,
  crAt: (time: string) => `ב־${time}`, crMeeting: (line: string) => `נפגשים ${line}`,

  // shared words
  crChat: "צ׳אט", crCancel: "ביטול", crClose: "סגירה", crSend: "שליחה", crJoin: "הצטרפות", crAdmin: "ניהול", crMe: "אני", crToday: "היום", crTomorrow: "מחר",
  crNewActivity: "פעילות חדשה", crCrewName: "שם החבורה", crProfileOf: (name: string) => `לפרופיל של ${name}`,

  // social screen
  crSearchAll: "חיפוש אנשים, חבורות וצ׳אטים…", crCrews: "חבורות", crChatsFound: "צ׳אטים", crPeople: "אנשים", crNothingFound: "אופס, אין פה כלום. אולי מילה אחרת?",
  crNoCrews: "עוד אין חבורה? זה הזמן להקים אחת עם החבר׳ה.", crNoChats: "שקט פה. אולי לשלוח למישהו היי? רק מי שבצ׳אט רואה אותו.",
  crMyCrews: "החבורות שלי", crChats: "צ'אטים", crNewCrew: "יאללה חבורה חדשה", crNeedName: "צריך לתת שם לחבורה.", crNamePh: "למשל: החבורה מהשכונה",
  crWhoJoins: "מי מצטרף?", crFriendsOnly: "רק חברים", crCreate: "יאללה, יוצרים חבורה!", crInvites: "הזמנות לחבורות", crNoThanks: "לא תודה",
  crWhoTalk: "עם מי מדברים?", crOneOrMore: "אחד או כמה חברים", crOpenChat: "פתיחת צ׳אט", crNewChat: "צ׳אט חדש", crNoMessages: "עוד אין הודעות",

  // a personal chat
  crChatPrivate: "רק מי שבצ׳אט הזה רואה אותו.", crIceTitle: "שוברים את הקרח?", crIceBody: "ההודעה הראשונה תמיד הכי כיפית.", crMessagePh: "הודעה…",

  // friend picker
  crSearchName: "חיפוש לפי שם", crNoSuchName: "אין פה מישהו בשם הזה. אולי איות אחר?", crNoFriends: "עוד אין פה חברים. חברים הם מי שעוקבים אחד אחרי השני, אז שווה להתחיל לעקוב.",
  crMorePeople: "אנשים נוספים", crSuggested: "הצעות", crAfterFollow: "אפשר להוסיף אותם אחרי שהם עוקבים בחזרה.",

  // invite link, adding members, joining
  crLinkTitle: "קישור הזמנה", crLinkHint: "מי שמקבל את הקישור ונכנס אליו יכול להצטרף לחבורה.", crWhatsapp: "שליחה בוואטסאפ", crCopied: "הועתק", crCopyLink: "העתקת קישור",
  crMoreApps: "עוד אפליקציות", crOldLinkStops: "הקישור הקודם יפסיק לעבוד. להמשיך?", crNewLink: "קישור חדש", crMakeNewLink: "יצירת קישור חדש",
  crAddFriends: "הוספת חברים", crAdd: "הוספה", crAddN: (n: number) => `הוספה (${n})`,
  crOffline: "אין חיבור כרגע. אפשר לנסות שוב.", crJoinFailed: "ההצטרפות לא הצליחה. אפשר לנסות שוב.", crChecking: "בודקים את ההזמנה…", crLinkDead: "הקישור הזה כבר לא פעיל",
  crAskNewLink: "אפשר לבקש מהחבורה קישור חדש.", crInviteTo: (crew: string) => `הזמנה לחבורה "${crew}"`, crAlreadyIn: "כבר הצטרפת לחבורה הזאת.", crEnter: "כניסה", crNotNow: "לא עכשיו",

  // the crew's chat and profile
  crDetails: "פרטי החבורה", crCrewPrivate: "רק חברי החבורה רואים את הצ׳אט.", crCrewMessagePh: "הודעה לחבורה…", crRunning: "פעילויות פועלות",
  crDone: "סיום", crEdit: "עריכה", crLeaveCrew: "עזיבת החבורה", crLeaveAsk: (crew: string) => `לעזוב את "${crew}"?`,
  crLeaveBody: "לא תראו יותר את הפעילויות והצ׳אט של החבורה, ואפשר לחזור רק אם מישהו יצרף אתכם שוב.", crAdminPasses: (name: string) => `הניהול יעבור ל${name}.`, crLeave: "עזיבה",
  crChangePic: "החלפת תמונה", crPickPic: "בחירת תמונה מהגלריה", crRemove: "הסרה", crMembersTitle: "חברי החבורה", crManageHint: "אפשרויות ניהול",
  crRemoveAsk: (name: string) => `להסיר את ${name} מהחבורה?`, crUnadmin: "הסרת ניהול", crMakeAdmin: "הפיכה למנהל", crRemoveFrom: "הסרה מהחבורה",
  crWaiting: "מחכים לאישור", crCancelInvite: "ביטול הזמנה", crUpcoming: "פעילויות קרובות", crEmptyTitle: "השמיכה פרוסה, חסרה תוכנית", crEmptyBody: "עוד אין פעילויות בחבורה.",
  crFirstActivity: "יאללה, פעילות ראשונה", crEnded: "הסתיימו", crCancelledTitle: "בוטלו",
  crCancelledHint: "פעילות מתבטלת כשאף אחד לא ענה \"אגיע\" או \"אולי\". אם מישהו משנה תשובה, היא חוזרת.", crNoPlanYet: "עוד לא נקבעו שעה ומקום",

  // one activity's page
  crCancelledBox: "הפעילות בוטלה: אף אחד לא ענה \"אגיע\" או \"אולי\". מספיקה תשובה אחת כדי לפתוח אותה מחדש.", crHideChat: "הסתרת הצ׳אט", crShowChat: "צ׳אט הפעילות",
  crChosen: "הפעילות שנבחרה", crAdminPicking: "מנהל החבורה עוד לא בחר פעילות.", crWhatDo: "מה עושים?", crPickHint: "בחירת פעילות. מה ששמרת מופיע ראשון.",
  crSearchActivity: "חיפוש פעילות…", crNoActivity: "לא נמצאה פעילות.", crOurActivity: "הפעילות שלנו", crWhoComing: "מי מגיע?",

  // the place-and-time editor
  crWhenWhere: "מתי ואיפה נפגשים?", crReturnHint: "שליחה תחזיר את החבורה לשלב התיאום.", crDay: "יום", crPickDay: "בחירת יום", crIdeas: "הצעות:", crTime: "שעה", crPickTime: "בחירת שעה",
  crPoint: "נקודת מפגש", crPointPh: "למשל: ליד התחנה", crMapHint: "לחיצה על המפה מסמנת את נקודת המפגש.", crMapPick: "מפה לבחירת נקודת מפגש",
  crSentToCrew: "נשלח לחבורה", crSendReturn: "שליחה וחזרה לשלב התיאום", crUpdateAll: "עדכון המקום והשעה לכולם", crSendApprove: "שליחה לחבורה לאישור",
  crPrevMonth: "החודש הקודם", crNextMonth: "החודש הבא", crHours: "שעות", crMinutes: "דקות", crOk: "אישור",

  // stage cards
  crBackTo: (stage: string) => `חזרה לשלב ${stage}`, crSkipTo: (stage: string) => `דילוג לשלב ${stage}`, crBackToName: (stage: string) => `חזרה לשלב: ${stage}`, crBack: "חזרה", crSkip: "דילוג",
  crPollLive: "מגיעים? בחירת תשובה אחת, אפשר לשנות.", crPollClosed: "ההצבעה נסגרה", crToMeet: "מעבר לתיאום פגישה",
  crPickThenApprove: "בחרו מקום ושעה, ואז כולם יאשרו.", crPicking: (name: string) => `${name} בוחר מקום ושעה…`, crPickPlaceTime: "בחירת מקום ושעה",
  crChangedAgain: "המקום או הזמן שונו, צריך לאשר שוב.", crPointMap: "נקודת המפגש", crChangePlan: "שינוי מקום או שעה", crToGo: "מעבר להיפגשות",
  crGoMap: "מפה: נקודת המפגש והמיקום שלך", crLocPrivate: "המיקום שלך מופיע על המפה רק אצלך, ולא נשלח לאף אחד.", crHideLoc: "הסתרת המיקום שלי", crShowLoc: "הצגת המיקום שלי", crEndEvent: "סיום האירוע",
  crRateHint: "מי שהגיע יכול לדרג. הדירוג והתגובה יופיעו בדף הפעילות, לא בחבורה.", crCommentPh: "תגובה (לא חובה)", crPublishRate: "פרסום הדירוג", crRateThanks: "תודה, הדירוג שלך נוסף לדף הפעילות.",
  crRateOnly: "רק מי שאישר הגעה יכול לדרג.", crRateClosed: "הדירוג נסגר.",
  crBackPollHint: "ההצבעה תיפתח שוב לכולם, והתשובות שכבר ניתנו נשמרות. אפשר לשנות כאן את התשובה שלך.", crBackGoHint: "השלב ייפתח שוב לכולם, עם המקום והשעה שנקבעו.",
  crBackPollDone: "סיום וחזרה להצבעה", crBackGoDone: "חזרה לשלב ההיפגשות", crPlanUpdate: "עדכון: מקום או שעה", crEventPage: "דף הפעילות",
};
export type CrewDict = typeof HE;

export const CREW_STRINGS: Record<Lang, CrewDict> = {
  he: HE,
  ar: {
    crStage: { poll: "تصويت", meet: "تنسيق", go: "لقاء", rate: "تقييم" },
    crStageName: { poll: "تصويت: من سيأتي؟", meet: "تنسيق اللقاء", go: "نلتقي اليوم", rate: "كيف كان؟" },
    crRsvp: { yes: "سآتي", maybe: "ربما", no: "لن آتي" },
    crMeetAns: { ok: "تأكيد الحضور", cancel: "إلغاء الحضور", bad: "الوقت أو المكان لا يناسبني" },
    crStatus: { open: "مفتوح", cancelled: "أُلغي", waiting: "بانتظار الإجابات" },

    crSysMade: "تم إنشاء المجموعة", crSysNewEvent: "نشاط جديد في المجموعة", crSysPoll: "بدأ التصويت", crSysMeet: "تنسيق اللقاء", crSysGo: "نلتقي اليوم",
    crSysRate: "انتهى النشاط، يمكن التقييم", crSysCancelled: "أُلغي النشاط، لن يأتي أحد", crSysReopened: "فُتح النشاط من جديد",
    crSysBack: stage => `عودة إلى مرحلة "${stage}"`,
    crSysInvited: name => `أُرسلت دعوة إلى ${name}`, crSysJoined: name => `انضمام إلى المجموعة: ${name}`,
    crSysRemoved: name => `إزالة من المجموعة: ${name}`, crSysLeft: name => `مغادرة: ${name}`,

    crLeft: crew => `غادرت "${crew}"`, crCancelled: "أُلغي النشاط", crNobodyAnswered: "لم يُجب أحد بـ\"سآتي\" أو \"ربما\".", crNobodyComing: "لن يأتي أحد.",
    crReopened: "فُتح النشاط من جديد", crAllIn: "الجميع سيأتي!", crAllInBody: "يمكن تحديد المكان والوقت.", crPlanChanged: "تغيّر المكان أو الوقت", crPlanSet: "تم تحديد المكان والوقت",
    crCanRate: "يمكن التقييم", crRateAdded: "أُضيف التقييم إلى صفحة النشاط", crRateOnlyCrew: "حُفظ التقييم في المجموعة، لكنه لم يصل إلى صفحة النشاط",
    crDeclined: crew => `رُفضت الدعوة إلى "${crew}"`, crPicTooBig: "الصورة كبيرة جدًا", crNoGallery: "لا إذن للوصول إلى الصور", crBadPic: "لا يمكن استخدام هذه الصورة",
    crMadeNotice: crew => `تم إنشاء المجموعة "${crew}"`, crNewLinkMade: "تم إنشاء رابط جديد",
    crInviteMsg: (crew, link) => `دعوة إلى المجموعة "${crew}" في «מה בי״ם»:\n${link}`,

    crActs: n => (n === 1 ? "نشاط واحد" : `الأنشطة: ${n}`), crActsOn: n => (n === 1 ? "نشاط واحد جارٍ" : `الأنشطة الجارية: ${n}`),
    crMembers: n => `الأعضاء: ${n}`, crPeekMembers: n => (n === 1 ? "عضو واحد" : `الأعضاء: ${n}`), crParticipants: n => `المشاركون: ${n}`,
    crComing: n => `سيأتون: ${n}`, crMaybeN: n => `ربما: ${n}`, crNoAnswerN: n => `بلا إجابة: ${n}`,
    crAnswered: (n, of) => `أجابوا: ${n} من ${of}`, crApproved: n => `أكدوا الحضور: ${n}`, crPicked: n => `تم اختيار: ${n}`,
    crAt: time => `الساعة ${time}`, crMeeting: line => `نلتقي ${line}`,

    crChat: "محادثة", crCancel: "إلغاء", crClose: "إغلاق", crSend: "إرسال", crJoin: "انضمام", crAdmin: "إدارة", crMe: "أنا", crToday: "اليوم", crTomorrow: "غدًا",
    crNewActivity: "نشاط جديد", crCrewName: "اسم المجموعة", crProfileOf: name => `إلى ملف ${name}`,

    crSearchAll: "بحث عن أشخاص ومجموعات ومحادثات…", crCrews: "مجموعات", crChatsFound: "محادثات", crPeople: "أشخاص", crNothingFound: "لا شيء هنا. ربما كلمة أخرى؟",
    crNoCrews: "لا مجموعة بعد؟ حان الوقت لإنشاء واحدة مع الأصدقاء.", crNoChats: "هدوء هنا. ما رأيك بإرسال تحية لأحد؟ لا يرى المحادثة إلا من فيها.",
    crMyCrews: "مجموعاتي", crChats: "محادثات", crNewCrew: "يلا، مجموعة جديدة", crNeedName: "يجب إعطاء المجموعة اسمًا.", crNamePh: "مثلًا: مجموعة الحي",
    crWhoJoins: "من سينضم؟", crFriendsOnly: "الأصدقاء فقط", crCreate: "يلا، ننشئ مجموعة!", crInvites: "دعوات إلى مجموعات", crNoThanks: "لا شكرًا",
    crWhoTalk: "مع من نتحدث؟", crOneOrMore: "صديق أو أكثر", crOpenChat: "فتح محادثة", crNewChat: "محادثة جديدة", crNoMessages: "لا رسائل بعد",

    crChatPrivate: "لا يرى هذه المحادثة إلا من فيها.", crIceTitle: "نكسر الجليد؟", crIceBody: "الرسالة الأولى هي الأمتع دائمًا.", crMessagePh: "رسالة…",

    crSearchName: "بحث بالاسم", crNoSuchName: "لا أحد هنا بهذا الاسم. ربما بكتابة أخرى؟", crNoFriends: "لا أصدقاء هنا بعد. الأصدقاء هم من يتابعون بعضهم، فلنبدأ بالمتابعة.",
    crMorePeople: "أشخاص آخرون", crSuggested: "اقتراحات", crAfterFollow: "يمكن إضافتهم بعد أن يردّوا المتابعة.",

    crLinkTitle: "رابط دعوة", crLinkHint: "كل من يصله الرابط ويفتحه يمكنه الانضمام إلى المجموعة.", crWhatsapp: "إرسال عبر واتساب", crCopied: "تم النسخ", crCopyLink: "نسخ الرابط",
    crMoreApps: "تطبيقات أخرى", crOldLinkStops: "سيتوقف الرابط السابق عن العمل. هل نتابع؟", crNewLink: "رابط جديد", crMakeNewLink: "إنشاء رابط جديد",
    crAddFriends: "إضافة أصدقاء", crAdd: "إضافة", crAddN: n => `إضافة (${n})`,
    crOffline: "لا اتصال الآن. يمكن المحاولة مجددًا.", crJoinFailed: "لم ينجح الانضمام. يمكن المحاولة مجددًا.", crChecking: "نتحقق من الدعوة…", crLinkDead: "هذا الرابط لم يعد يعمل",
    crAskNewLink: "يمكن طلب رابط جديد من المجموعة.", crInviteTo: crew => `دعوة إلى المجموعة "${crew}"`, crAlreadyIn: "سبق أن انضممت إلى هذه المجموعة.", crEnter: "دخول", crNotNow: "ليس الآن",

    crDetails: "تفاصيل المجموعة", crCrewPrivate: "لا يرى المحادثة إلا أعضاء المجموعة.", crCrewMessagePh: "رسالة إلى المجموعة…", crRunning: "أنشطة جارية",
    crDone: "تم", crEdit: "تعديل", crLeaveCrew: "مغادرة المجموعة", crLeaveAsk: crew => `مغادرة "${crew}"؟`,
    crLeaveBody: "لن تظهر لك أنشطة المجموعة ومحادثتها بعد الآن، ولا عودة إلا إذا أضافك أحد من جديد.", crAdminPasses: name => `ستنتقل الإدارة إلى ${name}.`, crLeave: "مغادرة",
    crChangePic: "تغيير الصورة", crPickPic: "اختيار صورة من المعرض", crRemove: "إزالة", crMembersTitle: "أعضاء المجموعة", crManageHint: "خيارات الإدارة",
    crRemoveAsk: name => `إزالة ${name} من المجموعة؟`, crUnadmin: "إلغاء الإدارة", crMakeAdmin: "منح الإدارة", crRemoveFrom: "إزالة من المجموعة",
    crWaiting: "بانتظار الموافقة", crCancelInvite: "إلغاء الدعوة", crUpcoming: "أنشطة قريبة", crEmptyTitle: "البساط مفروش، تنقصنا خطة", crEmptyBody: "لا أنشطة في المجموعة بعد.",
    crFirstActivity: "يلا، أول نشاط", crEnded: "انتهت", crCancelledTitle: "أُلغيت",
    crCancelledHint: "يُلغى النشاط عندما لا يجيب أحد بـ\"سآتي\" أو \"ربما\". إذا غيّر أحد إجابته، يعود النشاط.", crNoPlanYet: "لم يُحدَّد الوقت والمكان بعد",

    crCancelledBox: "أُلغي النشاط: لم يُجب أحد بـ\"سآتي\" أو \"ربما\". تكفي إجابة واحدة لفتحه من جديد.", crHideChat: "إخفاء المحادثة", crShowChat: "محادثة النشاط",
    crChosen: "النشاط المختار", crAdminPicking: "لم تختر إدارة المجموعة نشاطًا بعد.", crWhatDo: "ماذا نفعل؟", crPickHint: "اختيار نشاط. ما حفظته يظهر أولًا.",
    crSearchActivity: "بحث عن نشاط…", crNoActivity: "لم يُعثر على نشاط.", crOurActivity: "نشاطنا", crWhoComing: "من سيأتي؟",

    crWhenWhere: "متى وأين نلتقي؟", crReturnHint: "الإرسال يعيد المجموعة إلى مرحلة التنسيق.", crDay: "اليوم", crPickDay: "اختيار اليوم", crIdeas: "اقتراحات:", crTime: "الساعة", crPickTime: "اختيار الساعة",
    crPoint: "نقطة اللقاء", crPointPh: "مثلًا: قرب المحطة", crMapHint: "الضغط على الخريطة يحدد نقطة اللقاء.", crMapPick: "خريطة لاختيار نقطة اللقاء",
    crSentToCrew: "أُرسل إلى المجموعة", crSendReturn: "إرسال وعودة إلى مرحلة التنسيق", crUpdateAll: "تحديث المكان والوقت للجميع", crSendApprove: "إرسال إلى المجموعة للموافقة",
    crPrevMonth: "الشهر السابق", crNextMonth: "الشهر التالي", crHours: "ساعات", crMinutes: "دقائق", crOk: "موافق",

    crBackTo: stage => `عودة إلى مرحلة ${stage}`, crSkipTo: stage => `انتقال إلى مرحلة ${stage}`, crBackToName: stage => `عودة إلى مرحلة: ${stage}`, crBack: "عودة", crSkip: "تخطٍّ",
    crPollLive: "من سيأتي؟ إجابة واحدة، ويمكن تغييرها.", crPollClosed: "انتهى التصويت", crToMeet: "الانتقال إلى تنسيق اللقاء",
    crPickThenApprove: "نختار مكانًا ووقتًا، ثم يوافق الجميع.", crPicking: name => `بانتظار المكان والوقت من ${name}…`, crPickPlaceTime: "اختيار المكان والوقت",
    crChangedAgain: "تغيّر المكان أو الوقت، يجب التأكيد من جديد.", crPointMap: "نقطة اللقاء", crChangePlan: "تغيير المكان أو الوقت", crToGo: "الانتقال إلى اللقاء",
    crGoMap: "خريطة: نقطة اللقاء وموقعك", crLocPrivate: "موقعك يظهر على الخريطة عندك فقط، ولا يُرسل إلى أحد.", crHideLoc: "إخفاء موقعي", crShowLoc: "إظهار موقعي", crEndEvent: "إنهاء النشاط",
    crRateHint: "يمكن لمن حضر أن يقيّم. يظهر التقييم والتعليق في صفحة النشاط، لا في المجموعة.", crCommentPh: "تعليق (اختياري)", crPublishRate: "نشر التقييم", crRateThanks: "شكرًا، أُضيف تقييمك إلى صفحة النشاط.",
    crRateOnly: "التقييم فقط لمن أكد الحضور.", crRateClosed: "انتهى التقييم.",
    crBackPollHint: "سيُفتح التصويت من جديد للجميع، والإجابات السابقة محفوظة. يمكن تغيير إجابتك هنا.", crBackGoHint: "ستُفتح المرحلة من جديد للجميع، بالمكان والوقت المحددين.",
    crBackPollDone: "تم، عودة إلى التصويت", crBackGoDone: "عودة إلى مرحلة اللقاء", crPlanUpdate: "تحديث: المكان أو الوقت", crEventPage: "صفحة النشاط",
  },
  en: {
    crStage: { poll: "Vote", meet: "Plan", go: "Meet up", rate: "Rate" },
    crStageName: { poll: "Vote: are you in?", meet: "Planning the meetup", go: "Meeting up today", rate: "How was it?" },
    crRsvp: { yes: "I'm in", maybe: "Maybe", no: "Can't make it" },
    crMeetAns: { ok: "I'll be there", cancel: "I can't come", bad: "Time or place doesn't work" },
    crStatus: { open: "Open", cancelled: "Cancelled", waiting: "Waiting for answers" },

    crSysMade: "The crew was created", crSysNewEvent: "A new activity was opened in the crew", crSysPoll: "The vote is open", crSysMeet: "Planning the meetup", crSysGo: "Meeting up today",
    crSysRate: "The activity is over, you can rate it", crSysCancelled: "The activity was cancelled, nobody is coming", crSysReopened: "The activity is open again",
    crSysBack: stage => `Back to "${stage}"`,
    crSysInvited: name => `Invite sent to ${name}`, crSysJoined: name => `New in the crew: ${name}`,
    crSysRemoved: name => `Removed from the crew: ${name}`, crSysLeft: name => `Left the crew: ${name}`,

    crLeft: crew => `You left "${crew}"`, crCancelled: "The activity was cancelled", crNobodyAnswered: "Nobody answered \"I'm in\" or \"Maybe\".", crNobodyComing: "Nobody is coming.",
    crReopened: "The activity is open again", crAllIn: "Everyone's in!", crAllInBody: "You can set a time and place.", crPlanChanged: "The time or place changed", crPlanSet: "Time and place are set",
    crCanRate: "You can rate it now", crRateAdded: "Your rating is on the activity page", crRateOnlyCrew: "Your rating was saved in the crew, but didn't reach the activity page",
    crDeclined: crew => `You declined the invite to "${crew}"`, crPicTooBig: "The picture is too big", crNoGallery: "No access to your photos", crBadPic: "This picture can't be used",
    crMadeNotice: crew => `The crew "${crew}" was created`, crNewLinkMade: "New link created",
    crInviteMsg: (crew, link) => `Join the crew "${crew}" on Mah Ba’im:\n${link}`,

    crActs: n => (n === 1 ? "1 activity" : `${n} activities`), crActsOn: n => (n === 1 ? "1 active activity" : `${n} active activities`),
    crMembers: n => (n === 1 ? "1 member" : `${n} members`), crPeekMembers: n => (n === 1 ? "1 member" : `${n} members`), crParticipants: n => `${n} people`,
    crComing: n => `${n} coming`, crMaybeN: n => `${n} maybe`, crNoAnswerN: n => `${n} no answer yet`,
    crAnswered: (n, of) => `${n} of ${of} answered`, crApproved: n => `${n} confirmed`, crPicked: n => `${n} picked`,
    crAt: time => `at ${time}`, crMeeting: line => `Meeting ${line}`,

    crChat: "Chat", crCancel: "Cancel", crClose: "Close", crSend: "Send", crJoin: "Join", crAdmin: "Admin", crMe: "Me", crToday: "Today", crTomorrow: "Tomorrow",
    crNewActivity: "New activity", crCrewName: "Crew name", crProfileOf: name => `Go to ${name}'s profile`,

    crSearchAll: "Search people, crews and chats…", crCrews: "Crews", crChatsFound: "Chats", crPeople: "People", crNothingFound: "Oops, nothing here. Maybe another word?",
    crNoCrews: "No crew yet? Time to start one with your friends.", crNoChats: "It's quiet here. Why not say hi to someone? Only the people in a chat can see it.",
    crMyCrews: "My crews", crChats: "Chats", crNewCrew: "Start a new crew", crNeedName: "The crew needs a name.", crNamePh: "For example: The neighborhood crew",
    crWhoJoins: "Who's joining?", crFriendsOnly: "friends only", crCreate: "Let's create a crew!", crInvites: "Crew invites", crNoThanks: "No thanks",
    crWhoTalk: "Who do you want to talk to?", crOneOrMore: "one friend or more", crOpenChat: "Open chat", crNewChat: "New chat", crNoMessages: "No messages yet",

    crChatPrivate: "Only the people in this chat can see it.", crIceTitle: "Break the ice?", crIceBody: "The first message is always the most fun.", crMessagePh: "Message…",

    crSearchName: "Search by name", crNoSuchName: "Nobody here by that name. Maybe another spelling?", crNoFriends: "No friends here yet. Friends are people who follow each other, so start following.",
    crMorePeople: "More people", crSuggested: "Suggestions", crAfterFollow: "You can add them once they follow you back.",

    crLinkTitle: "Invite link", crLinkHint: "Anyone who gets the link and opens it can join the crew.", crWhatsapp: "Send on WhatsApp", crCopied: "Copied", crCopyLink: "Copy link",
    crMoreApps: "More apps", crOldLinkStops: "The old link will stop working. Continue?", crNewLink: "New link", crMakeNewLink: "Create a new link",
    crAddFriends: "Add friends", crAdd: "Add", crAddN: n => `Add (${n})`,
    crOffline: "No connection right now. You can try again.", crJoinFailed: "Joining didn't work. You can try again.", crChecking: "Checking the invite…", crLinkDead: "This link no longer works",
    crAskNewLink: "You can ask the crew for a new link.", crInviteTo: crew => `Invite to the crew "${crew}"`, crAlreadyIn: "You're already in this crew.", crEnter: "Open", crNotNow: "Not now",

    crDetails: "Crew details", crCrewPrivate: "Only crew members can see the chat.", crCrewMessagePh: "Message the crew…", crRunning: "Active now",
    crDone: "Done", crEdit: "Edit", crLeaveCrew: "Leave the crew", crLeaveAsk: crew => `Leave "${crew}"?`,
    crLeaveBody: "You won't see the crew's activities and chat anymore, and you can come back only if someone adds you again.", crAdminPasses: name => `${name} will become the admin.`, crLeave: "Leave",
    crChangePic: "Change picture", crPickPic: "Choose a picture", crRemove: "Remove", crMembersTitle: "Crew members", crManageHint: "Admin options",
    crRemoveAsk: name => `Remove ${name} from the crew?`, crUnadmin: "Remove as admin", crMakeAdmin: "Make admin", crRemoveFrom: "Remove from crew",
    crWaiting: "Waiting for an answer", crCancelInvite: "Cancel invite", crUpcoming: "Upcoming activities", crEmptyTitle: "The blanket is out, now you need a plan", crEmptyBody: "No activities in the crew yet.",
    crFirstActivity: "Add the first activity", crEnded: "Ended", crCancelledTitle: "Cancelled",
    crCancelledHint: "An activity is cancelled when nobody answers \"I'm in\" or \"Maybe\". If someone changes their answer, it comes back.", crNoPlanYet: "No time or place yet",

    crCancelledBox: "The activity was cancelled: nobody answered \"I'm in\" or \"Maybe\". One answer is enough to open it again.", crHideChat: "Hide chat", crShowChat: "Activity chat",
    crChosen: "The chosen activity", crAdminPicking: "The crew's admin hasn't picked an activity yet.", crWhatDo: "What are we doing?", crPickHint: "Pick an activity. The ones you saved come first.",
    crSearchActivity: "Search activities…", crNoActivity: "No activity found.", crOurActivity: "Our activity", crWhoComing: "Who's coming?",

    crWhenWhere: "When and where are we meeting?", crReturnHint: "Sending takes the crew back to planning.", crDay: "Day", crPickDay: "Pick a day", crIdeas: "Suggestions:", crTime: "Time", crPickTime: "Pick a time",
    crPoint: "Meeting point", crPointPh: "For example: by the station", crMapHint: "Tap the map to mark the meeting point.", crMapPick: "Map for picking a meeting point",
    crSentToCrew: "Sent to the crew", crSendReturn: "Send and go back to planning", crUpdateAll: "Update everyone", crSendApprove: "Send to the crew to confirm",
    crPrevMonth: "Previous month", crNextMonth: "Next month", crHours: "Hours", crMinutes: "Minutes", crOk: "OK",

    crBackTo: stage => `Back to ${stage}`, crSkipTo: stage => `Skip to ${stage}`, crBackToName: stage => `Back to: ${stage}`, crBack: "Back", crSkip: "Skip",
    crPollLive: "Are you in? Pick one answer, you can change it.", crPollClosed: "The vote is closed", crToMeet: "Go on to planning",
    crPickThenApprove: "Pick a time and place, then everyone confirms.", crPicking: name => `${name} is picking a time and place…`, crPickPlaceTime: "Pick a time and place",
    crChangedAgain: "The time or place changed, please confirm again.", crPointMap: "The meeting point", crChangePlan: "Change time or place", crToGo: "Go on to meeting up",
    crGoMap: "Map: the meeting point and your location", crLocPrivate: "Only you can see your location on the map. It isn't sent to anyone.", crHideLoc: "Hide my location", crShowLoc: "Show my location", crEndEvent: "End the activity",
    crRateHint: "Anyone who came can rate. Ratings and comments appear on the activity page, not in the crew.", crCommentPh: "Comment (optional)", crPublishRate: "Post rating", crRateThanks: "Thanks, your rating is on the activity page.",
    crRateOnly: "Only people who confirmed can rate.", crRateClosed: "Rating is closed.",
    crBackPollHint: "The vote will open again for everyone, and answers already given are kept. You can change yours here.", crBackGoHint: "This step will open again for everyone, with the time and place already set.",
    crBackPollDone: "Done, back to the vote", crBackGoDone: "Back to meeting up", crPlanUpdate: "Update: time or place", crEventPage: "Activity page",
  },
  ru: {
    crStage: { poll: "Опрос", meet: "План", go: "Встреча", rate: "Оценка" },
    crStageName: { poll: "Опрос: идём?", meet: "Договариваемся о встрече", go: "Встречаемся сегодня", rate: "Как всё прошло?" },
    crRsvp: { yes: "Приду", maybe: "Может быть", no: "Не приду" },
    crMeetAns: { ok: "Точно приду", cancel: "Не смогу прийти", bad: "Время или место не подходит" },
    crStatus: { open: "Открыто", cancelled: "Отменено", waiting: "Ждём ответов" },

    crSysMade: "Компания создана", crSysNewEvent: "В компании новая активность", crSysPoll: "Опрос открыт", crSysMeet: "Договариваемся о встрече", crSysGo: "Встречаемся сегодня",
    crSysRate: "Активность завершилась, можно оценить", crSysCancelled: "Активность отменена, никто не идёт", crSysReopened: "Активность снова открыта",
    crSysBack: stage => `Возврат к этапу «${stage}»`,
    crSysInvited: name => `Приглашение отправлено: ${name}`, crSysJoined: name => `Новый участник: ${name}`,
    crSysRemoved: name => `Больше не в компании: ${name}`, crSysLeft: name => `Выход из компании: ${name}`,

    crLeft: crew => `Вы вышли из «${crew}»`, crCancelled: "Активность отменена", crNobodyAnswered: "Никто не ответил «Приду» или «Может быть».", crNobodyComing: "Никто не идёт.",
    crReopened: "Активность снова открыта", crAllIn: "Идут все!", crAllInBody: "Можно назначить место и время.", crPlanChanged: "Место или время изменены", crPlanSet: "Место и время назначены",
    crCanRate: "Можно оценить", crRateAdded: "Оценка добавлена на страницу активности", crRateOnlyCrew: "Оценка сохранена в компании, но не попала на страницу активности",
    crDeclined: crew => `Приглашение в «${crew}» отклонено`, crPicTooBig: "Картинка слишком большая", crNoGallery: "Нет доступа к галерее", crBadPic: "Эту картинку нельзя использовать",
    crMadeNotice: crew => `Компания «${crew}» создана`, crNewLinkMade: "Новая ссылка создана",
    crInviteMsg: (crew, link) => `Приглашение в компанию «${crew}» в «Ма Баим»:\n${link}`,

    crActs: n => (n === 1 ? "1 активность" : `Активностей: ${n}`), crActsOn: n => `Идёт сейчас: ${n}`,
    crMembers: n => `Участников: ${n}`, crPeekMembers: n => `Участников: ${n}`, crParticipants: n => `Участников: ${n}`,
    crComing: n => `Придут: ${n}`, crMaybeN: n => `Может быть: ${n}`, crNoAnswerN: n => `Без ответа: ${n}`,
    crAnswered: (n, of) => `Ответили: ${n} из ${of}`, crApproved: n => `Точно придут: ${n}`, crPicked: n => `Выбрано: ${n}`,
    crAt: time => `в ${time}`, crMeeting: line => `Встречаемся: ${line}`,

    crChat: "Чат", crCancel: "Отмена", crClose: "Закрыть", crSend: "Отправить", crJoin: "Вступить", crAdmin: "Админ", crMe: "Я", crToday: "Сегодня", crTomorrow: "Завтра",
    crNewActivity: "Новая активность", crCrewName: "Название компании", crProfileOf: name => `Открыть профиль: ${name}`,

    crSearchAll: "Поиск людей, компаний и чатов…", crCrews: "Компании", crChatsFound: "Чаты", crPeople: "Люди", crNothingFound: "Ой, тут пусто. Может, другое слово?",
    crNoCrews: "Ещё нет компании? Самое время собрать её с друзьями.", crNoChats: "Тут тихо. Может, написать кому-нибудь «привет»? Чат видят только его участники.",
    crMyCrews: "Мои компании", crChats: "Чаты", crNewCrew: "Новая компания", crNeedName: "Компании нужно название.", crNamePh: "Например: компания с района",
    crWhoJoins: "Кто с нами?", crFriendsOnly: "только друзья", crCreate: "Создаём компанию!", crInvites: "Приглашения в компании", crNoThanks: "Нет, спасибо",
    crWhoTalk: "С кем поговорим?", crOneOrMore: "один друг или несколько", crOpenChat: "Открыть чат", crNewChat: "Новый чат", crNoMessages: "Сообщений пока нет",

    crChatPrivate: "Этот чат видят только его участники.", crIceTitle: "Растопим лёд?", crIceBody: "Первое сообщение всегда самое весёлое.", crMessagePh: "Сообщение…",

    crSearchName: "Поиск по имени", crNoSuchName: "Никого с таким именем. Может, пишется иначе?", crNoFriends: "Друзей пока нет. Друзья — это те, кто подписан друг на друга, так что можно начать с подписок.",
    crMorePeople: "Ещё люди", crSuggested: "Рекомендации", crAfterFollow: "Их можно добавить после взаимной подписки.",

    crLinkTitle: "Ссылка-приглашение", crLinkHint: "Любой, кто получит ссылку и откроет её, сможет вступить в компанию.", crWhatsapp: "Отправить в WhatsApp", crCopied: "Скопировано", crCopyLink: "Копировать",
    crMoreApps: "Другие", crOldLinkStops: "Старая ссылка перестанет работать. Продолжить?", crNewLink: "Новая ссылка", crMakeNewLink: "Создать новую ссылку",
    crAddFriends: "Добавить друзей", crAdd: "Добавить", crAddN: n => `Добавить (${n})`,
    crOffline: "Сейчас нет связи. Можно попробовать ещё раз.", crJoinFailed: "Вступить не получилось. Можно попробовать ещё раз.", crChecking: "Проверяем приглашение…", crLinkDead: "Эта ссылка больше не работает",
    crAskNewLink: "Можно попросить у компании новую ссылку.", crInviteTo: crew => `Приглашение в компанию «${crew}»`, crAlreadyIn: "Вы уже в этой компании.", crEnter: "Войти", crNotNow: "Не сейчас",

    crDetails: "О компании", crCrewPrivate: "Чат видят только участники компании.", crCrewMessagePh: "Сообщение компании…", crRunning: "Идут сейчас",
    crDone: "Готово", crEdit: "Изменить", crLeaveCrew: "Выйти из компании", crLeaveAsk: crew => `Выйти из «${crew}»?`,
    crLeaveBody: "Активности и чат компании больше не будут видны, а вернуться можно, только если кто-то добавит вас снова.", crAdminPasses: name => `Управление перейдёт к участнику ${name}.`, crLeave: "Выйти",
    crChangePic: "Сменить фото", crPickPic: "Выбрать фото из галереи", crRemove: "Удалить", crMembersTitle: "Участники компании", crManageHint: "Управление участником",
    crRemoveAsk: name => `Удалить ${name} из компании?`, crUnadmin: "Убрать из админов", crMakeAdmin: "Сделать админом", crRemoveFrom: "Удалить из компании",
    crWaiting: "Ждём ответа", crCancelInvite: "Отменить приглашение", crUpcoming: "Ближайшие активности", crEmptyTitle: "Плед расстелен, не хватает плана", crEmptyBody: "В компании пока нет активностей.",
    crFirstActivity: "Добавить первую активность", crEnded: "Завершились", crCancelledTitle: "Отменены",
    crCancelledHint: "Активность отменяется, если никто не ответил «Приду» или «Может быть». Если кто-то изменит ответ, она вернётся.", crNoPlanYet: "Время и место ещё не назначены",

    crCancelledBox: "Активность отменена: никто не ответил «Приду» или «Может быть». Хватит одного ответа, чтобы открыть её снова.", crHideChat: "Скрыть чат", crShowChat: "Чат активности",
    crChosen: "Выбранная активность", crAdminPicking: "Админ компании ещё не выбрал активность.", crWhatDo: "Чем займёмся?", crPickHint: "Выберите активность. Сохранённые идут первыми.",
    crSearchActivity: "Поиск активности…", crNoActivity: "Ничего не нашлось.", crOurActivity: "Наша активность", crWhoComing: "Кто идёт?",

    crWhenWhere: "Когда и где встречаемся?", crReturnHint: "После отправки компания вернётся к этапу «План».", crDay: "День", crPickDay: "Выбрать день", crIdeas: "Варианты:", crTime: "Время", crPickTime: "Выбрать время",
    crPoint: "Место встречи", crPointPh: "Например: у остановки", crMapHint: "Нажмите на карту, чтобы отметить место встречи.", crMapPick: "Карта для выбора места встречи",
    crSentToCrew: "Отправлено компании", crSendReturn: "Отправить и вернуться к плану", crUpdateAll: "Обновить место и время для всех", crSendApprove: "Отправить компании",
    crPrevMonth: "Предыдущий месяц", crNextMonth: "Следующий месяц", crHours: "Часы", crMinutes: "Минуты", crOk: "Готово",

    crBackTo: stage => `Вернуться к этапу «${stage}»`, crSkipTo: stage => `Перейти к этапу «${stage}»`, crBackToName: stage => `Назад к этапу: ${stage}`, crBack: "Назад", crSkip: "Дальше",
    crPollLive: "Идём? Выберите один ответ, его можно изменить.", crPollClosed: "Опрос закрыт", crToMeet: "Договориться о встрече",
    crPickThenApprove: "Выберите место и время, а потом все подтвердят.", crPicking: name => `${name} выбирает место и время…`, crPickPlaceTime: "Выбрать место и время",
    crChangedAgain: "Место или время изменены, нужно подтвердить снова.", crPointMap: "Место встречи", crChangePlan: "Изменить место или время", crToGo: "Перейти к встрече",
    crGoMap: "Карта: место встречи и ваша геопозиция", crLocPrivate: "Вашу геопозицию на карте видите только вы, она никому не отправляется.", crHideLoc: "Скрыть мою геопозицию", crShowLoc: "Показать мою геопозицию", crEndEvent: "Завершить активность",
    crRateHint: "Оценить может каждый, кто был. Оценка и отзыв появятся на странице активности, а не в компании.", crCommentPh: "Отзыв (необязательно)", crPublishRate: "Опубликовать оценку", crRateThanks: "Спасибо, оценка добавлена на страницу активности.",
    crRateOnly: "Оценить могут только те, кто подтвердил участие.", crRateClosed: "Оценка закрыта.",
    crBackPollHint: "Опрос снова откроется для всех, прежние ответы сохранятся. Свой ответ можно изменить здесь.", crBackGoHint: "Этап снова откроется для всех, с теми же местом и временем.",
    crBackPollDone: "Готово, назад к опросу", crBackGoDone: "Вернуться к встрече", crPlanUpdate: "Обновление: место или время", crEventPage: "Страница активности",
  },
};
