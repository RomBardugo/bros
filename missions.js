'use strict';

// "Don't Get Got" missions. Each is [English, Hebrew].
//
// What makes one work: it has to be doable sitting around a table with no props,
// it has to be checkable (somebody can honestly say "yes, that happened"), and it
// has to be funnier when it is read out afterwards than it was while it happened.
// A mission that needs an object the room might not have, or that nobody would
// ever notice, is a bad mission however clever it reads.
const MISSIONS = {
  easy: { he: 'קליל', items: [
    ['Get someone to hand you something off the table without saying "pass" or "give"',
     'תגרום למישהו להגיש לך משהו מהשולחן בלי להגיד "תביא" או "תעביר"'],
    ['Work an old-fashioned word into the conversation without anyone asking why',
     'תשחיל מילה מיושנת לשיחה בלי שאף אחד ישאל למה אמרת אותה'],
    ['Get someone to ask you if you are cold',
     'תגרום למישהו לשאול אותך אם קר לך'],
    ['Get someone to repeat a sentence because they think you did not hear it',
     'תגרום למישהו לחזור על משפט כי הוא חושב שלא שמעת'],
    ['Get someone to look at the ceiling',
     'תגרום למישהו להסתכל על התקרה'],
    ['Get someone to say the word "exactly"',
     'תגרום למישהו להגיד את המילה "בדיוק"'],
    ['Get someone to offer you a drink',
     'תגרום למישהו להציע לך משהו לשתות'],
    ['Get someone to check the time twice within a minute',
     'תגרום למישהו לבדוק את השעה פעמיים תוך דקה'],
    ['Get someone to agree with an opinion you do not actually hold',
     'תגרום למישהו להסכים עם דעה שאתה לא באמת מחזיק בה'],
    ['Get someone to laugh at a joke you deliberately tell badly',
     'תגרום למישהו לצחוק מבדיחה שסיפרת גרוע בכוונה'],
    ['Get someone to say your name three times in one conversation',
     'תגרום למישהו להגיד את השם שלך שלוש פעמים בשיחה אחת'],
    ['Get someone to show you something on their phone',
     'תגרום למישהו להראות לך משהו בטלפון שלו'],
  ] },
  medium: { he: 'בינוני', items: [
    ['Get two different people to swap seats',
     'תגרום לשני אנשים שונים להחליף מקומות ישיבה'],
    ['Get someone to yawn, without asking and without pointing it out',
     'תגרום למישהו לפהק, בלי לבקש ובלי להגיד כלום על זה'],
    ['Get someone to finish a sentence you started',
     'תגרום למישהו להשלים משפט שאתה התחלת'],
    ['Get someone to take a photo of something you pointed at',
     'תגרום למישהו לצלם משהו שהצבעת עליו'],
    ['Get someone to google something mid-conversation to prove you wrong',
     'תגרום למישהו לחפש בגוגל באמצע שיחה כדי להוכיח שאתה טועה'],
    ['Get someone to use a word you invented, as if it is a real word',
     'תגרום למישהו להשתמש במילה שהמצאת, כאילו היא מילה אמיתית'],
    ['Get someone to stand up and then sit back down without being asked to',
     'תגרום למישהו לקום ואז לשבת בחזרה בלי שביקשת'],
    ['Get someone to tell a story you have already heard them tell tonight',
     'תגרום למישהו לספר סיפור שכבר שמעת אותו מספר הערב'],
    ['Get someone to compliment something you are wearing',
     'תגרום למישהו להחמיא לך על משהו שאתה לובש'],
    ['Get someone to whisper, when there is no reason to whisper',
     'תגרום למישהו ללחוש, כשאין שום סיבה ללחוש'],
    ['Get someone to count something out loud',
     'תגרום למישהו לספור משהו בקול'],
    ['Get someone to say "I was just about to say that"',
     'תגרום למישהו להגיד "בדיוק עמדתי להגיד את זה"'],
  ] },
  chaos: { he: 'כאוס', items: [
    ['State a wrong fact with total confidence and get someone to correct you',
     'תגיד עובדה שגויה בביטחון מוחלט ותגרום למישהו לתקן אותך'],
    ['Get three people to raise a glass or clap without asking them to',
     'תגרום לשלושה אנשים להרים כוסית או למחוא כפיים בלי לבקש'],
    ['Get someone to defend you in an argument you started on purpose',
     'תגרום למישהו להגן עליך בוויכוח שפתחת בכוונה'],
    ['Convince the room you have a skill you do not have',
     'תשכנע את החדר שיש לך כישרון שאין לך'],
    ['Get someone to imitate an accent',
     'תגרום למישהו לחקות מבטא'],
    ['Get the room to spend a full minute arguing about something meaningless',
     'תגרום לחדר להתווכח דקה שלמה על משהו חסר משמעות'],
    ['Get someone to take your side against a person who is not in the room',
     'תגרום למישהו לצדד בך נגד מישהו שלא נמצא בחדר'],
    ['Get someone to teach you something they think you do not know',
     'תגרום למישהו ללמד אותך משהו שהוא חושב שאתה לא יודע'],
    ['Start a sentence, stop halfway, and get someone to beg you to finish it',
     'תתחיל משפט, תעצור באמצע, ותגרום למישהו להתחנן שתסיים'],
    ['Get two people to disagree about something you said five minutes earlier',
     'תגרום לשני אנשים לריב על משהו שאמרת חמש דקות קודם'],
    ['Get someone to admit they were wrong about something',
     'תגרום למישהו להודות שהוא טעה במשהו'],
    ['Get someone to ask the room a question you planted in their head',
     'תגרום למישהו לשאול את החדר שאלה ששתלת לו בראש'],
  ] },
};

const DIFFICULTIES = Object.keys(MISSIONS);

// One flat list with a stable id, so a room can remember what it has handed out.
const ALL_MISSIONS = [];
for (const key of DIFFICULTIES) {
  MISSIONS[key].items.forEach(([text, he], i) => {
    ALL_MISSIONS.push({ id: key + '-' + i, difficulty: key, difficultyHe: MISSIONS[key].he, text, textHe: he });
  });
}

// Catch a broken row at boot rather than mid-game on somebody's phone.
const seen = new Set();
for (const m of ALL_MISSIONS) {
  if (!m.text || !m.textHe) throw new Error('mission ' + m.id + ' is missing a language');
  const key = m.text.toLowerCase();
  if (seen.has(key)) throw new Error('mission ' + m.id + ' is a duplicate');
  seen.add(key);
}

module.exports = { MISSIONS, DIFFICULTIES, ALL_MISSIONS };
