'use strict';

// Secret words for Imposter, grouped by the category hint the imposter gets.
// Each word is [English, Hebrew]. Every phone shows the word in its own language.
const WORD_BANK = {
  Food: { he: 'אוכל', words: [
    ['Pizza', 'פיצה'], ['Sushi', 'סושי'], ['Hummus', 'חומוס'], ['Pancakes', 'פנקייקים'], ['Burger', 'המבורגר'], ['Falafel', 'פלאפל'], ['Ice cream', 'גלידה'], ['Popcorn', 'פופקורן'],
    ['Spaghetti', 'ספגטי'], ['Tacos', 'טאקו'], ['Shakshuka', 'שקשוקה'], ['Donut', 'סופגנייה'], ['Watermelon', 'אבטיח'], ['Chocolate', 'שוקולד'], ['Omelette', 'חביתה'], ['Croissant', 'קרואסון'],
    ['Schnitzel', 'שניצל'], ['Bamba', 'במבה'], ['Hot dog', 'נקניקייה'], ['Nachos', 'נאצ׳וס'], ['Cheesecake', 'עוגת גבינה'], ['Sabich', 'סביח'], ['Cereal', 'דגני בוקר'], ['Lasagna', 'לזניה'],
  ] },
  Animals: { he: 'חיות', words: [
    ['Penguin', 'פינגווין'], ['Giraffe', 'ג׳ירפה'], ['Shark', 'כריש'], ['Kangaroo', 'קנגורו'], ['Octopus', 'תמנון'], ['Camel', 'גמל'], ['Flamingo', 'פלמינגו'], ['Sloth', 'עצלן'],
    ['Elephant', 'פיל'], ['Owl', 'ינשוף'], ['Crocodile', 'תנין'], ['Hedgehog', 'קיפוד'], ['Dolphin', 'דולפין'], ['Lion', 'אריה'], ['Parrot', 'תוכי'], ['Snail', 'חילזון'],
    ['Cockroach', 'ג׳וק'], ['Gorilla', 'גורילה'], ['Llama', 'לאמה'], ['Mosquito', 'יתוש'], ['Pigeon', 'יונה'], ['Skunk', 'בואש'], ['Chicken', 'תרנגולת'], ['Panda', 'פנדה'],
  ] },
  Places: { he: 'מקומות', words: [
    ['Beach', 'חוף ים'], ['Airport', 'שדה תעופה'], ['Hospital', 'בית חולים'], ['Library', 'ספרייה'], ['Gym', 'חדר כושר'], ['Supermarket', 'סופרמרקט'], ['Cinema', 'קולנוע'], ['Zoo', 'גן חיות'],
    ['Desert', 'מדבר'], ['Casino', 'קזינו'], ['Stadium', 'אצטדיון'], ['Museum', 'מוזיאון'], ['Wedding', 'חתונה'], ['Night club', 'מועדון'], ['Campsite', 'קמפינג'], ['School', 'בית ספר'],
    ['Prison', 'כלא'], ['Bank', 'בנק'], ['Laundromat', 'מכבסה'], ['Waterpark', 'פארק מים'], ['Spa', 'ספא'], ['Bar', 'בר'], ['Car wash', 'שטיפת מכוניות'], ['Dentist office', 'מרפאת שיניים'],
  ] },
  Jobs: { he: 'מקצועות', words: [
    ['Pilot', 'טייס'], ['Dentist', 'רופא שיניים'], ['Chef', 'שף'], ['Firefighter', 'כבאי'], ['Teacher', 'מורה'], ['DJ', 'דיג׳יי'], ['Lifeguard', 'מציל'], ['Barber', 'ספר'],
    ['Magician', 'קוסם'], ['Astronaut', 'אסטרונאוט'], ['Plumber', 'אינסטלטור'], ['Waiter', 'מלצר'], ['Lawyer', 'עורך דין'], ['Farmer', 'חקלאי'], ['Detective', 'בלש'], ['Nurse', 'אחות'],
    ['Clown', 'ליצן'], ['Influencer', 'משפיען'], ['Taxi driver', 'נהג מונית'], ['Personal trainer', 'מאמן כושר'], ['Security guard', 'מאבטח'], ['Pizza guy', 'שליח פיצה'], ['Wedding planner', 'מפיק חתונות'], ['Spy', 'מרגל'],
  ] },
  Sports: { he: 'ספורט', words: [
    ['Football', 'כדורגל'], ['Basketball', 'כדורסל'], ['Surfing', 'גלישה'], ['Boxing', 'אגרוף'], ['Tennis', 'טניס'], ['Skiing', 'סקי'], ['Swimming', 'שחייה'], ['Bowling', 'באולינג'],
    ['Golf', 'גולף'], ['Karate', 'קרטה'], ['Cycling', 'רכיבה על אופניים'], ['Yoga', 'יוגה'], ['Darts', 'חצים'], ['Volleyball', 'כדורעף'], ['Marathon', 'מרתון'], ['Ping pong', 'פינג פונג'],
    ['Sumo', 'סומו'], ['Bungee jumping', 'בנג׳י'], ['Arm wrestling', 'הורדת ידיים'], ['Hide and seek', 'מחבואים'], ['Paintball', 'פיינטבול'], ['Horse riding', 'רכיבה על סוסים'], ['Skydiving', 'צניחה חופשית'], ['Matkot', 'מטקות'],
  ] },
  Things: { he: 'חפצים', words: [
    ['Umbrella', 'מטרייה'], ['Toothbrush', 'מברשת שיניים'], ['Sunglasses', 'משקפי שמש'], ['Remote control', 'שלט'], ['Pillow', 'כרית'], ['Backpack', 'תיק גב'], ['Mirror', 'מראה'], ['Candle', 'נר'],
    ['Headphones', 'אוזניות'], ['Wallet', 'ארנק'], ['Ladder', 'סולם'], ['Microwave', 'מיקרוגל'], ['Guitar', 'גיטרה'], ['Balloon', 'בלון'], ['Scissors', 'מספריים'], ['Phone charger', 'מטען לטלפון'],
    ['Selfie stick', 'מקל סלפי'], ['Fidget spinner', 'ספינר'], ['Toilet paper', 'נייר טואלט'], ['Lighter', 'מצית'], ['Duct tape', 'דבק איזולירבנד'], ['Rubber chicken', 'תרנגולת גומי'], ['Lottery ticket', 'כרטיס לוטו'], ['Fake mustache', 'שפם מזויף'],
  ] },
  Vehicles: { he: 'כלי תחבורה', words: [
    ['Bicycle', 'אופניים'], ['Submarine', 'צוללת'], ['Helicopter', 'מסוק'], ['Taxi', 'מונית'], ['Tractor', 'טרקטור'], ['Scooter', 'קורקינט'], ['Train', 'רכבת'], ['Hot air balloon', 'כדור פורח'],
    ['Ambulance', 'אמבולנס'], ['Skateboard', 'סקייטבורד'], ['Yacht', 'יאכטה'], ['Bus', 'אוטובוס'], ['Motorcycle', 'אופנוע'], ['Rocket', 'טיל'], ['Truck', 'משאית'], ['Canoe', 'קאנו'],
    ['Golf cart', 'רכב גולף'], ['Shopping cart', 'עגלת סופר'], ['Tank', 'טנק'], ['Ice cream truck', 'משאית גלידה'], ['Segway', 'סגוויי'], ['Camel ride', 'רכיבה על גמל'], ['Limousine', 'לימוזינה'], ['Cable car', 'רכבל'],
  ] },
  Drinks: { he: 'משקאות', words: [
    ['Coffee', 'קפה'], ['Beer', 'בירה'], ['Lemonade', 'לימונדה'], ['Milkshake', 'מילקשייק'], ['Tequila', 'טקילה'], ['Hot chocolate', 'שוקו חם'], ['Energy drink', 'משקה אנרגיה'], ['Wine', 'יין'],
    ['Arak', 'ערק'], ['Smoothie', 'שייק פירות'], ['Coconut water', 'מי קוקוס'], ['Tea', 'תה'], ['Cola', 'קולה'], ['Champagne', 'שמפניה'], ['Iced coffee', 'אייס קפה'], ['Mojito', 'מוחיטו'],
  ] },
  Clothes: { he: 'בגדים', words: [
    ['Flip-flops', 'כפכפים'], ['Tuxedo', 'טוקסידו'], ['Pajamas', 'פיג׳מה'], ['Swimsuit', 'בגד ים'], ['Socks', 'גרביים'], ['Hoodie', 'קפוצ׳ון'], ['Tie', 'עניבה'], ['Crocs', 'קרוקס'],
    ['Wedding dress', 'שמלת כלה'], ['Cowboy hat', 'כובע בוקרים'], ['Raincoat', 'מעיל גשם'], ['Onesie', 'אוברול'], ['High heels', 'נעלי עקב'], ['Bathrobe', 'חלוק רחצה'], ['Scarf', 'צעיף'], ['Underwear', 'תחתונים'],
  ] },
  'At a party': { he: 'במסיבה', words: [
    ['Karaoke', 'קריוקי'], ['Birthday cake', 'עוגת יום הולדת'], ['Disco ball', 'כדור דיסקו'], ['Confetti', 'קונפטי'], ['Beer pong', 'ביר פונג'], ['Hangover', 'הנגאובר'], ['Selfie', 'סלפי'], ['Slow dance', 'ריקוד סלואו'],
    ['Bouncer', 'סלקטור'], ['Playlist', 'פלייליסט'], ['Shots', 'צ׳ייסרים'], ['Dance floor', 'רחבת ריקודים'], ['Costume', 'תחפושת'], ['Pizza delivery', 'משלוח פיצה'], ['Neighbors complaining', 'שכנים מתלוננים'], ['Last bus home', 'האוטובוס האחרון הביתה'],
  ] },
  Characters: { he: 'דמויות', words: [
    ['Batman', 'באטמן'], ['Shrek', 'שרק'], ['Harry Potter', 'הארי פוטר'], ['SpongeBob', 'בובספוג'], ['Santa Claus', 'סנטה קלאוס'], ['Spider-Man', 'ספיידרמן'], ['Mario', 'מריו'], ['Pikachu', 'פיקאצ׳ו'],
    ['Darth Vader', 'דארת׳ ויידר'], ['Mickey Mouse', 'מיקי מאוס'], ['Homer Simpson', 'הומר סימפסון'], ['Superman', 'סופרמן'], ['Barbie', 'ברבי'], ['Pinocchio', 'פינוקיו'], ['Dracula', 'דרקולה'], ['Tarzan', 'טרזן'],
  ] },
  Countries: { he: 'מדינות', words: [
    ['Italy', 'איטליה'], ['Japan', 'יפן'], ['Brazil', 'ברזיל'], ['Egypt', 'מצרים'], ['Mexico', 'מקסיקו'], ['Thailand', 'תאילנד'], ['France', 'צרפת'], ['Greece', 'יוון'],
    ['India', 'הודו'], ['Australia', 'אוסטרליה'], ['Iceland', 'איסלנד'], ['Jamaica', 'ג׳מייקה'], ['Russia', 'רוסיה'], ['China', 'סין'], ['Spain', 'ספרד'], ['Canada', 'קנדה'],
  ] },
  'At home': { he: 'בבית', words: [
    ['Fridge', 'מקרר'], ['Couch', 'ספה'], ['Toilet', 'אסלה'], ['Washing machine', 'מכונת כביסה'], ['Bathtub', 'אמבטיה'], ['Alarm clock', 'שעון מעורר'], ['Vacuum cleaner', 'שואב אבק'], ['Bunk bed', 'מיטת קומותיים'],
    ['Doorbell', 'פעמון'], ['Air conditioner', 'מזגן'], ['Trash can', 'פח זבל'], ['Blender', 'בלנדר'], ['Hammock', 'ערסל'], ['Rubber duck', 'ברווז גומי'], ['Wi-Fi router', 'ראוטר'], ['Fly swatter', 'מחבט זבובים'],
  ] },
  Hobbies: { he: 'תחביבים', words: [
    ['Fishing', 'דיג'], ['Gaming', 'גיימינג'], ['Gardening', 'גינון'], ['Knitting', 'סריגה'], ['Camping', 'קמפינג'], ['Painting', 'ציור'], ['Baking', 'אפייה'], ['Poker', 'פוקר'],
    ['Tattoos', 'קעקועים'], ['Magic tricks', 'קסמים'], ['Stand-up comedy', 'סטנדאפ'], ['Bird watching', 'צפרות'], ['Skateboarding', 'סקייטבורד'], ['Chess', 'שחמט'], ['Hiking', 'טיולים'], ['Barbecue', 'מנגל'],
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
  // funny everyday moments (2026-12-20)
  ['Waking up late', 'לקום מאוחר'], ['Parallel parking', 'חנייה במקביל'], ['Stepping on Lego', 'לדרוך על לגו'], ['Losing your phone', 'לאבד את הטלפון'], ['Bad haircut', 'תספורת גרועה'],
  ['Opening a stuck jar', 'לפתוח צנצנת תקועה'], ['Brain freeze', 'כאב ראש מגלידה'], ['Mosquito at night', 'יתוש בלילה'], ['Walking on hot sand', 'ללכת על חול חם'], ['Sneezing', 'להתעטש'],
  ['Hiccups', 'שיהוקים'], ['Dad dancing', 'ריקוד של אבא'], ['Taking a selfie', 'לצלם סלפי'], ['Airport security', 'בידוק בשדה תעופה'], ['Changing a diaper', 'להחליף חיתול'],
  ['Ordering food', 'להזמין אוכל'], ['Assembling IKEA furniture', 'להרכיב רהיט מאיקאה'], ['Haircut', 'תספורת'], ['Yoga class', 'שיעור יוגה'], ['Drunk texting', 'לשלוח הודעות שיכור'],
  ['Stuck in an elevator', 'תקוע במעלית'], ['Speed dating', 'ספיד דייטינג'], ['Waiter carrying plates', 'מלצר עם צלחות'], ['Air guitar', 'גיטרה אוויר'], ['Robot dance', 'ריקוד רובוט'],
  ['Fainting', 'להתעלף'], ['Sleepwalking', 'סהרוריות'], ['Tightrope walker', 'לוליין'], ['Cowboy', 'קאובוי'], ['Pirate', 'פיראט'],
  ['Superman flying', 'סופרמן עף'], ['Chicken dance', 'ריקוד התרנגולת'], ['Mime in a box', 'פנטומימאי בקופסה'], ['Lifting weights', 'להרים משקולות'], ['Bee sting', 'עקיצת דבורה'],
  ['Barbecue', 'מנגל'], ['Pizza toss', 'לזרוק בצק פיצה'], ['Getting a tattoo', 'לעשות קעקוע'], ['Rock concert', 'הופעת רוק'], ['Water slide', 'מגלשת מים'],
  ['Wrapping a present', 'לעטוף מתנה'], ['Burnt toast', 'טוסט שרוף'], ['Slipping on a banana', 'להחליק על בננה'], ['Trying to sleep', 'מנסה להירדם'], ['Wedding proposal', 'הצעת נישואין'],
  ['Hide and seek', 'מחבואים'], ['Sumo', 'סומו'], ['Dentist', 'רופא שיניים'], ['Selfie with a celeb', 'סלפי עם סלב'], ['Running late for a flight', 'מאחר לטיסה'],
];

// drop accidental repeats (same English word)
{ const seen = new Set(); for (let i = CHARADES_WORDS.length - 1; i >= 0; i--) { const k = CHARADES_WORDS[i][0].toLowerCase(); if (seen.has(k)) CHARADES_WORDS.splice(i, 1); else seen.add(k); } }

module.exports = { WORD_BANK, ALL_WORDS, CHARADES_WORDS };
