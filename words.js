'use strict';

// Secret words for Imposter, grouped by the category hint the imposter gets.
// Each word is [English, Hebrew]. Every phone shows the word in its own language.
const WORD_BANK = {
  Food: { he: 'אוכל', words: [
    ['Pizza', 'פיצה'], ['Sushi', 'סושי'], ['Hummus', 'חומוס'], ['Pancakes', 'פנקייקים'], ['Burger', 'המבורגר'], ['Falafel', 'פלאפל'], ['Ice cream', 'גלידה'], ['Popcorn', 'פופקורן'],
    ['Spaghetti', 'ספגטי'], ['Tacos', 'טאקו'], ['Shakshuka', 'שקשוקה'], ['Donut', 'סופגנייה'], ['Watermelon', 'אבטיח'], ['Chocolate', 'שוקולד'], ['Omelette', 'חביתה'], ['Croissant', 'קרואסון'],
  ] },
  Animals: { he: 'חיות', words: [
    ['Penguin', 'פינגווין'], ['Giraffe', 'ג׳ירפה'], ['Shark', 'כריש'], ['Kangaroo', 'קנגורו'], ['Octopus', 'תמנון'], ['Camel', 'גמל'], ['Flamingo', 'פלמינגו'], ['Sloth', 'עצלן'],
    ['Elephant', 'פיל'], ['Owl', 'ינשוף'], ['Crocodile', 'תנין'], ['Hedgehog', 'קיפוד'], ['Dolphin', 'דולפין'], ['Lion', 'אריה'], ['Parrot', 'תוכי'], ['Snail', 'חילזון'],
  ] },
  Places: { he: 'מקומות', words: [
    ['Beach', 'חוף ים'], ['Airport', 'שדה תעופה'], ['Hospital', 'בית חולים'], ['Library', 'ספרייה'], ['Gym', 'חדר כושר'], ['Supermarket', 'סופרמרקט'], ['Cinema', 'קולנוע'], ['Zoo', 'גן חיות'],
    ['Desert', 'מדבר'], ['Casino', 'קזינו'], ['Stadium', 'אצטדיון'], ['Museum', 'מוזיאון'], ['Wedding', 'חתונה'], ['Night club', 'מועדון'], ['Campsite', 'קמפינג'], ['School', 'בית ספר'],
  ] },
  Jobs: { he: 'מקצועות', words: [
    ['Pilot', 'טייס'], ['Dentist', 'רופא שיניים'], ['Chef', 'שף'], ['Firefighter', 'כבאי'], ['Teacher', 'מורה'], ['DJ', 'דיג׳יי'], ['Lifeguard', 'מציל'], ['Barber', 'ספר'],
    ['Magician', 'קוסם'], ['Astronaut', 'אסטרונאוט'], ['Plumber', 'אינסטלטור'], ['Waiter', 'מלצר'], ['Lawyer', 'עורך דין'], ['Farmer', 'חקלאי'], ['Detective', 'בלש'], ['Nurse', 'אחות'],
  ] },
  Sports: { he: 'ספורט', words: [
    ['Football', 'כדורגל'], ['Basketball', 'כדורסל'], ['Surfing', 'גלישה'], ['Boxing', 'אגרוף'], ['Tennis', 'טניס'], ['Skiing', 'סקי'], ['Swimming', 'שחייה'], ['Bowling', 'באולינג'],
    ['Golf', 'גולף'], ['Karate', 'קרטה'], ['Cycling', 'רכיבה על אופניים'], ['Yoga', 'יוגה'], ['Darts', 'חצים'], ['Volleyball', 'כדורעף'], ['Marathon', 'מרתון'], ['Ping pong', 'פינג פונג'],
  ] },
  Things: { he: 'חפצים', words: [
    ['Umbrella', 'מטרייה'], ['Toothbrush', 'מברשת שיניים'], ['Sunglasses', 'משקפי שמש'], ['Remote control', 'שלט'], ['Pillow', 'כרית'], ['Backpack', 'תיק גב'], ['Mirror', 'מראה'], ['Candle', 'נר'],
    ['Headphones', 'אוזניות'], ['Wallet', 'ארנק'], ['Ladder', 'סולם'], ['Microwave', 'מיקרוגל'], ['Guitar', 'גיטרה'], ['Balloon', 'בלון'], ['Scissors', 'מספריים'], ['Phone charger', 'מטען לטלפון'],
  ] },
  Vehicles: { he: 'כלי תחבורה', words: [
    ['Bicycle', 'אופניים'], ['Submarine', 'צוללת'], ['Helicopter', 'מסוק'], ['Taxi', 'מונית'], ['Tractor', 'טרקטור'], ['Scooter', 'קורקינט'], ['Train', 'רכבת'], ['Hot air balloon', 'כדור פורח'],
    ['Ambulance', 'אמבולנס'], ['Skateboard', 'סקייטבורד'], ['Yacht', 'יאכטה'], ['Bus', 'אוטובוס'], ['Motorcycle', 'אופנוע'], ['Rocket', 'טיל'], ['Truck', 'משאית'], ['Canoe', 'קאנו'],
  ] },
};

const ALL_WORDS = Object.entries(WORD_BANK).flatMap(([category, c]) =>
  c.words.map(([word, wordHe]) => ({ word, wordHe, category, categoryHe: c.he, key: category + ':' + word }))
);

// Easy-to-act words that top up the Charades hat when the crew adds too few. [English, Hebrew]
const CHARADES_WORDS = [
  ['Penguin', 'פינגווין'], ['Moonwalk', 'מונווק'], ['Brushing teeth', 'לצחצח שיניים'], ['Titanic', 'טיטאניק'], ['Skydiving', 'צניחה חופשית'],
  ['Spaghetti', 'ספגטי'], ['Karate', 'קרטה'], ['Selfie', 'סלפי'], ['Zombie', 'זומבי'], ['Surfing', 'גלישה'],
  ['Kangaroo', 'קנגורו'], ['Fishing', 'דייג'], ['Juggling', 'ג׳אגלינג'], ['Ballet', 'בלט'], ['Boxing', 'אגרוף'],
  ['Yoga', 'יוגה'], ['Pizza', 'פיצה'], ['Elephant', 'פיל'], ['Superhero', 'גיבור על'], ['Dentist', 'רופא שיניים'],
  ['Firefighter', 'כבאי'], ['Chef', 'שף'], ['Magician', 'קוסם'], ['Pirate', 'פיראט'], ['Robot', 'רובוט'],
  ['Ghost', 'רוח רפאים'], ['Vampire', 'ערפד'], ['Monkey', 'קוף'], ['Snake', 'נחש'], ['Chicken', 'תרנגולת'],
  ['Gorilla', 'גורילה'], ['Dinosaur', 'דינוזאור'], ['Shark', 'כריש'], ['Butterfly', 'פרפר'], ['Frog', 'צפרדע'],
  ['Cat', 'חתול'], ['Dog', 'כלב'], ['Horse', 'סוס'], ['Cowboy', 'קאובוי'], ['Astronaut', 'אסטרונאוט'],
  ['Bowling', 'באולינג'], ['Golf', 'גולף'], ['Tennis', 'טניס'], ['Basketball', 'כדורסל'], ['Swimming', 'שחייה'],
  ['Skiing', 'סקי'], ['Skateboarding', 'סקייטבורד'], ['Wrestling', 'היאבקות'], ['Cycling', 'רכיבה על אופניים'], ['Rowing', 'חתירה'],
  ['Archery', 'קשתות'], ['Fencing', 'סייף'], ['Climbing', 'טיפוס'], ['Hula hoop', 'חישוק'], ['Jump rope', 'קפיצה בחבל'],
  ['Tug of war', 'משיכת חבל'], ['Hide and seek', 'מחבואים'], ['Limbo', 'לימבו'], ['Cartwheel', 'גלגלון'], ['Push-ups', 'שכיבות סמיכה'],
  ['Driving', 'נהיגה'], ['Flying a kite', 'להעיף עפיפון'], ['Baking a cake', 'לאפות עוגה'], ['Washing dishes', 'לשטוף כלים'], ['Ironing', 'גיהוץ'],
  ['Vacuuming', 'לשאוב אבק'], ['Painting a wall', 'לצבוע קיר'], ['Gardening', 'גינון'], ['Sneezing', 'עיטוש'], ['Yawning', 'פיהוק'],
  ['Snoring', 'נחירות'], ['Hiccups', 'שיהוקים'], ['Crying', 'בכי'], ['Laughing', 'צחוק'], ['Whistling', 'שריקה'],
  ['Sleepwalking', 'סהרוריות'], ['Texting', 'לשלוח הודעה'], ['Taking a photo', 'לצלם תמונה'], ['Shaving', 'גילוח'], ['Brushing hair', 'להסתרק'],
  ['Guitar', 'גיטרה'], ['Drums', 'תופים'], ['Piano', 'פסנתר'], ['Violin', 'כינור'], ['Trumpet', 'חצוצרה'],
  ['DJ', 'דיג׳יי'], ['Singing', 'שירה'], ['Opera', 'אופרה'], ['Rock star', 'כוכב רוק'], ['Air guitar', 'גיטרת אוויר'],
  ['Umbrella', 'מטרייה'], ['Toothbrush', 'מברשת שיניים'], ['Scissors', 'מספריים'], ['Camera', 'מצלמה'], ['Telescope', 'טלסקופ'],
  ['Microphone', 'מיקרופון'], ['Ladder', 'סולם'], ['Hammer', 'פטיש'], ['Balloon', 'בלון'], ['Rollercoaster', 'רכבת הרים'],
  ['Helicopter', 'מסוק'], ['Submarine', 'צוללת'], ['Bicycle', 'אופניים'], ['Train', 'רכבת'], ['Rocket', 'טיל'],
  ['Tractor', 'טרקטור'], ['Elevator', 'מעלית'], ['Escalator', 'מדרגות נעות'], ['Treadmill', 'הליכון'], ['Washing machine', 'מכונת כביסה'],
  ['Harry Potter', 'הארי פוטר'], ['Spider-Man', 'ספיידרמן'], ['Batman', 'באטמן'], ['Star Wars', 'מלחמת הכוכבים'], ['Frozen', 'לשבור את הקרח'],
  ['Jaws', 'מלתעות'], ['King Kong', 'קינג קונג'], ['Tarzan', 'טרזן'], ['The Lion King', 'מלך האריות'], ['Home Alone', 'שכחו אותי בבית'],
  ['Shrek', 'שרק'], ['Mr. Bean', 'מיסטר בין'], ['James Bond', 'ג׳יימס בונד'], ['Indiana Jones', 'אינדיאנה ג׳ונס'], ['Ninja', 'נינג׳ה'],
  ['Sumo wrestler', 'מתאבק סומו'], ['Mermaid', 'בת ים'], ['Unicorn', 'חד קרן'], ['Dragon', 'דרקון'], ['Mummy', 'מומיה'],
  ['Wedding', 'חתונה'], ['Birthday party', 'מסיבת יום הולדת'], ['Job interview', 'ראיון עבודה'], ['First date', 'דייט ראשון'], ['Traffic jam', 'פקק תנועה'],
  ['Thunderstorm', 'סופת רעמים'], ['Earthquake', 'רעידת אדמה'], ['Snowball fight', 'מלחמת כדורי שלג'], ['Pillow fight', 'מלחמת כריות'], ['Campfire', 'מדורה'],
  ['Beach', 'חוף ים'], ['Haunted house', 'בית רדוף'], ['Circus', 'קרקס'], ['Zoo', 'גן חיות'], ['Gym', 'חדר כושר'],
  ['Library', 'ספרייה'], ['Hospital', 'בית חולים'], ['Airport', 'שדה תעופה'], ['Supermarket', 'סופרמרקט'], ['Volcano', 'הר געש'],
  // Israeli extras that act out well
  ['Kibbutz', 'קיבוץ'], ['Matkot', 'מטקות'], ['Army base', 'בסיס צבאי'], ['Shuk', 'שוק'], ['Bar mitzvah', 'בר מצווה'],
];

module.exports = { WORD_BANK, ALL_WORDS, CHARADES_WORDS };
