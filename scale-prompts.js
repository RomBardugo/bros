'use strict';

// "Number Scale" prompts. Each is [English, Hebrew, low label, low label (he),
// high label, high label (he)].
//
// A prompt works when the whole 1-to-100 range is funny. If only the top end is
// worth saying, everyone pushes to 100 and there is nothing to order. The low end
// has to be worth saying out loud too.
const PROMPTS = {
  Classic: { he: 'קלאסי', items: [
    ['Worst thing to bring to a first date', 'הדבר הכי גרוע להביא לדייט ראשון',
     'mildly odd', 'קצת מוזר', 'the date is over in a minute', 'הדייט נגמר תוך דקה'],
    ['Reason to cancel on your friends five minutes before', 'סיבה לבטל על חברים חמש דקות לפני',
     'a weak excuse', 'תירוץ עלוב', 'nobody could argue with it', 'סיבה שאי אפשר להתווכח איתה'],
    ['Excuse to give the officer who pulled you over', 'תירוץ לתת לשוטר שעצר אותך',
     'boring and believable', 'משעמם ואמין', 'straight to questioning', 'ישר לחקירה'],
    ['Thing to take to a desert island', 'פריט לקחת לאי בודד',
     'practical', 'פרקטי', 'completely useless', 'חסר תועלת לחלוטין'],
    ['Song playing as you walk into a room', 'שיר שמתנגן כשאתה נכנס לחדר',
     'modest', 'צנוע', 'dramatic and mortifying', 'דרמטי ומביך בטירוף'],
    ['Way to answer "so what do you do?"', 'דרך לענות על "אז במה אתה עוסק?"',
     'normal', 'נורמלי', 'they regret asking', 'הוא מתחרט ששאל'],
    ['Thing to say in a lift with one stranger', 'משפט להגיד במעלית עם זר אחד',
     'polite', 'מנומס', 'they take the stairs next time', 'בפעם הבאה הוא ילך במדרגות'],
    ['Pet to keep in a small flat', 'חיית מחמד לדירה קטנה',
     'sensible', 'הגיוני', 'the neighbours call someone', 'השכנים מתקשרים למישהו'],
  ] },
  'Dates & friends': { he: 'דייטים וחברים', items: [
    ['Red flag on a first date', 'דגל אדום בדייט ראשון',
     'barely worth noticing', 'בקושי שווה תשומת לב', 'leave through the window', 'תברח דרך החלון'],
    ['Thing to text someone at 2am', 'הודעה לשלוח למישהו בשתיים בלילה',
     'harmless', 'לא נורא', 'you cannot take it back', 'אי אפשר להחזיר את זה'],
    ['Reason to unfollow a friend', 'סיבה להפסיק לעקוב אחרי חבר',
     'petty but fair', 'קטנוני אבל מוצדק', 'friendship over', 'סוף החברות'],
    ['Gift that says you did not think about it', 'מתנה שמשדרת שלא חשבת עליה',
     'a bit lazy', 'קצת עצלני', 'actively insulting', 'ממש מעליב'],
    ['Thing to admit on a third date', 'דבר להודות בו בדייט שלישי',
     'endearing', 'מחמם לב', 'they are already calling a taxi', 'הוא כבר מזמין מונית'],
    ['Way to end a group chat argument', 'דרך לסיים ויכוח בקבוצה',
     'mature', 'בוגר', 'the group splits in two', 'הקבוצה מתפצלת לשתיים'],
    ['Thing to say to your friend about their new partner', 'משפט להגיד לחבר על בן או בת הזוג החדשים',
     'supportive', 'תומך', 'you are not invited to the wedding', 'אתה לא מוזמן לחתונה'],
    ['Reason to leave a party without saying goodbye', 'סיבה לעזוב מסיבה בלי להיפרד',
     'understandable', 'מובן', 'they will talk about it for years', 'ידברו על זה שנים'],
  ] },
  Awkward: { he: 'פאדיחות', items: [
    ['Line to open a wedding speech with', 'משפט לפתוח איתו נאום בחתונה',
     'moving', 'מרגש', 'the ceremony is ruined', 'החופה נהרסה'],
    ['Thing to get caught doing at work', 'דבר להיתפס עושה בעבודה',
     'mildly embarrassing', 'קצת מביך', 'you clear your desk today', 'אתה מפנה את השולחן היום'],
    ['Thing to call your teacher by mistake', 'דבר לקרוא למורה שלך בטעות',
     'you both move on', 'שניכם ממשיכים הלאה', 'you change schools', 'אתה מחליף בית ספר'],
    ['Thing to say when you forget someone\u2019s name', 'משפט להגיד כששכחת שם של מישהו',
     'smooth', 'חלק', 'they definitely noticed', 'הוא בהחלט שם לב'],
    ['Message to send to the wrong person', 'הודעה לשלוח לאדם הלא נכון',
     'you can laugh it off', 'אפשר לצחוק מזה', 'you move abroad', 'אתה עובר לחו"ל'],
    ['Thing to do at a friend\u2019s family dinner', 'דבר לעשות בארוחה משפחתית של חבר',
     'they forgive you', 'סולחים לך', 'you are a story they tell', 'אתה הופך לסיפור שמספרים'],
    ['Reason your camera was on in a meeting', 'סיבה שהמצלמה שלך הייתה דלוקה בפגישה',
     'nothing happened', 'לא קרה כלום', 'HR is already typing', 'משאבי אנוש כבר מקלידים'],
    ['Thing to be recognised for in your home town', 'דבר להיות מוכר בזכותו בעיר שלך',
     'quietly respected', 'מכובד בשקט', 'you cannot show your face', 'אי אפשר להראות פנים'],
  ] },
  Hypotheticals: { he: 'תרחישים', items: [
    ['Superpower nobody would want', 'כוח על שאף אחד לא היה רוצה',
     'slightly useful', 'קצת שימושי', 'actively ruins your life', 'הורס לך את החיים'],
    ['Law to pass if you ran the country for a day', 'חוק להעביר אם היית מנהל את המדינה ליום',
     'reasonable', 'סביר', 'there are riots by evening', 'עד הערב יש מהומות'],
    ['Thing to do with a million in cash tonight', 'מה לעשות עם מיליון במזומן הערב',
     'responsible', 'אחראי', 'gone by morning', 'נעלם עד הבוקר'],
    ['Animal to fight for money', 'חיה להילחם בה בשביל כסף',
     'you would win', 'אתה מנצח', 'you do not come back', 'אתה לא חוזר'],
    ['Way to spend your last day on Earth', 'איך לבלות את היום האחרון על כדור הארץ',
     'peaceful', 'רגוע', 'the news covers it', 'זה בחדשות'],
    ['Job you would be catastrophically bad at', 'עבודה שהיית גרוע בה בצורה קטסטרופלית',
     'you would cope', 'היית מסתדר', 'people get hurt', 'אנשים נפגעים'],
    ['Thing to name a child after losing a bet', 'שם לתת לילד אחרי שהפסדת בהתערבות',
     'they forgive you', 'הוא סולח לך', 'they sue you at eighteen', 'הוא תובע אותך בגיל 18'],
    ['Rule to add to football', 'חוק להוסיף לכדורגל',
     'it might work', 'אולי זה יעבוד', 'the sport is dead', 'הענף מת'],
  ] },
};

const CATEGORIES = Object.keys(PROMPTS);

const ALL_PROMPTS = [];
for (const key of CATEGORIES) {
  PROMPTS[key].items.forEach(([q, qHe, lo, loHe, hi, hiHe], i) => {
    ALL_PROMPTS.push({
      id: key.toLowerCase().replace(/[^a-z]+/g, '') + '-' + i,
      category: key, categoryHe: PROMPTS[key].he,
      question: q, questionHe: qHe, low: lo, lowHe: loHe, high: hi, highHe: hiHe,
    });
  });
}

const seen = new Set();
for (const p of ALL_PROMPTS) {
  if (!p.question || !p.questionHe || !p.low || !p.lowHe || !p.high || !p.highHe) {
    throw new Error('prompt ' + p.id + ' is missing a field');
  }
  if (seen.has(p.question.toLowerCase())) throw new Error('prompt ' + p.id + ' is a duplicate');
  seen.add(p.question.toLowerCase());
}

module.exports = { PROMPTS, CATEGORIES, ALL_PROMPTS };
