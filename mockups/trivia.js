/* Mockup renderer for Trivia. Same approach as new-games.js: HTML strings with the
   live class names, so approved screens port into app.js with little rework. */
(function () {
  'use strict';

  var P = {
    rom:   { id: 'rom',   name: 'Rom',   character: 'gym-bro',      bg: '#F2614C', me: true },
    danny: { id: 'danny', name: 'Danny', character: 'beer-guy',     bg: '#EC75A1' },
    maya:  { id: 'maya',  name: 'Maya',  character: 'influencer',   bg: '#9C90EE' },
    tomer: { id: 'tomer', name: 'Tomer', character: 'clown',        bg: '#8DBB4A' },
    noa:   { id: 'noa',   name: 'Noa',   character: 'drama-queen',  bg: '#F4AC36' },
    gil:   { id: 'gil',   name: 'Gil',   character: 'always-tired', bg: '#BFD9F7' }
  };
  var CREW = ['rom', 'danny', 'maya', 'tomer', 'noa', 'gil'];

  var CROP_HEAD = [-80, -90, 160, 160];
  var CROP_BIG = [-92, -104, 184, 181];
  function charImg(id, crop) {
    var c = crop || CROP_HEAD, x = c[0], y = c[1], w = c[2], h = c[3];
    var st = 'width:' + (20000 / w).toFixed(2) + '%;height:' + (19800 / h).toFixed(2) + '%;left:' +
      (-(x + 96) * 100 / w).toFixed(2) + '%;top:' + (-(y + 108) * 100 / h).toFixed(2) + '%';
    return '<img class="cimg" src="/characters/' + id + '.svg" alt="" style="' + st + '">';
  }
  function face(p, size, extra) {
    return '<span class="cface' + (p.me ? ' mine' : '') + (extra ? ' ' + extra : '') +
      '" style="width:' + size + 'px;height:' + size + 'px;background:' + p.bg + '">' +
      charImg(p.character, CROP_HEAD) + '</span>';
  }
  function bigFace(p) { return '<div class="fig-img">' + charImg(p.character, CROP_BIG) + '</div>'; }

  function svg(body, s, vb) {
    return '<svg width="' + (s || 22) + '" height="' + (s || 22) + '" viewBox="' + (vb || '0 0 24 24') +
      '" fill="none" stroke="#2E211E" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
  }
  var I = {
    back: svg('<path d="M15 5 L8 12 L15 19"/>'),
    mute: svg('<path d="M4 9 h4 l5-4 v14 l-5-4 H4z"/><path d="M17 9 l4 6M21 9 l-4 6"/>'),
    bolt: '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 L5 14 h6 l-1 8 L19 10 h-6z" fill="#F4AC36" stroke="#2E211E" stroke-width="2.6" stroke-linejoin="round"/></svg>',
    lock: svg('<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 018 0v3"/>', 20),
    crown: '<svg width="30" height="24" viewBox="0 0 34 26" aria-hidden="true"><path d="M3 22 L3 7 L11 14 L17 4 L23 14 L31 7 L31 22 Z" fill="#F4AC36" stroke="#2E211E" stroke-width="3.2" stroke-linejoin="round"/></svg>'
  };
  // the four answer shapes, on their own colour
  var SHAPE = {
    a: '<svg width="17" height="16" viewBox="0 0 20 18" aria-hidden="true"><path d="M10 2 L18 16 H2 Z" fill="#fff" stroke="#2E211E" stroke-width="2.6" stroke-linejoin="round"/></svg>',
    b: '<svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true"><path d="M9 1 L17 9 L9 17 L1 9 Z" fill="#fff" stroke="#2E211E" stroke-width="2.6" stroke-linejoin="round"/></svg>',
    c: '<svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="7" fill="#fff" stroke="#2E211E" stroke-width="2.6"/></svg>',
    d: '<svg width="15" height="15" viewBox="0 0 18 18" aria-hidden="true"><rect x="2" y="2" width="14" height="14" rx="3" fill="#fff" stroke="#2E211E" stroke-width="2.6"/></svg>'
  };
  var TICK = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#2E211E" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13 l5 5 L19 6"/></svg>';
  var CROSS = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"><path d="M6 6 l12 12M18 6 l-12 12"/></svg>';

  var GAMES = {
    imposter: { name: 'Imposter', color: 'var(--grape)', line: 'One of you is faking' },
    charades: { name: 'Charades', color: 'var(--mint)', line: 'Act, no talking' },
    hearts: { name: '3 of Hearts', color: 'var(--pink)', line: 'Draw it and win' },
    whoami: { name: 'Guess Who', color: 'var(--blue)', line: 'Who did you get?' },
    likely: { name: 'Most Likely To', color: 'var(--orange)', line: 'Vote for a bro' },
    race: { name: 'The Race', color: 'var(--coral)', line: 'Run, jump, sabotage' },
    trivia: { name: 'Trivia', color: 'var(--teal)', line: 'Fast and right wins' }
  };

  var ART_TRIVIA =
    '<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 164 150">' +
      '<rect x="20" y="26" width="86" height="66" rx="12" fill="#fff" stroke="#2E211E" stroke-width="4.5"/>' +
      '<path d="M44 92 L40 112 L62 92 Z" fill="#fff" stroke="#2E211E" stroke-width="4.5" stroke-linejoin="round"/>' +
      '<path d="M50 48 a12 12 0 1 1 13 18 v6" fill="none" stroke="#2E211E" stroke-width="7" stroke-linecap="round"/>' +
      '<circle cx="63" cy="79" r="4.6" fill="#2E211E"/>' +
      '<path d="M112 108 L120 124 L136 112" fill="none" stroke="#2E211E" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M126 20 L118 44 h12 l-3 20 L146 38 h-12 z" fill="#F4AC36" stroke="#2E211E" stroke-width="4.5" stroke-linejoin="round"/>' +
    '</svg>';

  function band(game, title, extra, inner) {
    return '<header class="band" style="background:' + GAMES[game].color + '">' +
      '<div class="band-head">' +
        '<button class="square-btn">' + I.back + '</button>' +
        '<h1 class="h-title">' + title + '</h1><span class="grow"></span>' + (extra || '') +
        '<button class="help-btn">?</button>' +
      '</div>' + (inner || '') + '</header>';
  }
  function screen(cls, head, body) {
    return '<div class="screen game' + (cls ? ' ' + cls : '') + '">' + head + '<div class="game-body">' + body + '</div></div>';
  }

  // the question card that sits in the band
  function qCard(n, of, cat, text, adult) {
    return '<div class="tq-card">' +
      '<span class="tq-cat">Question ' + n + ' of ' + of + ' \u00b7 ' + cat +
        (adult ? ' <span class="tq-18">18+</span>' : '') + '</span>' +
      '<b class="tq-text">' + text + '</b></div>';
  }
  function tbar(pct) {
    var cls = pct > 55 ? '' : (pct > 25 ? ' tv-mid' : ' low');
    return '<div class="tbar' + cls + '"><i style="width:' + pct + '%"></i></div>';
  }
  function clock(n) {
    return '<span class="tq-clock' + (n <= 5 ? ' low' : '') + '">' + n + '</span>';
  }

  var ANSWERS = [
    ['a', 'A sloth', 0], ['b', 'A koala', 0], ['c', 'A giraffe', 0], ['d', 'A horse', 0]
  ];
  function answers(state) {
    // state: picked index, right index, mode 'open' | 'locked' | 'reveal'
    return '<div class="ans-grid">' + ANSWERS.map(function (a, i) {
      var cls = 'ans ' + a[0], mark = '', who = '';
      if (state.mode === 'locked' && i === state.picked) { cls += ' picked'; mark = '<span class="mark">' + I.lock + '</span>'; }
      if (state.mode === 'reveal') {
        if (i === state.right) { cls += ' right'; mark = '<span class="mark ok">' + TICK + '</span>'; }
        else if (i === state.picked) { cls += ' wrong'; mark = '<span class="mark no">' + CROSS + '</span>'; }
        else cls += ' dim';
        var ks = (state.faces && state.faces[i]) || [];
        who = '<span class="tv-who">' + (ks.length
          ? ks.map(function (k) { return face(P[k], 26); }).join('')
          : '<span class="tv-none">nobody</span>') + '</span>';
      }
      return '<button class="' + cls + '"><span class="tv-top"><span class="shape">' + SHAPE[a[0]] + '</span>' +
        '<span>' + a[1] + '</span></span>' + who + mark + '</button>';
    }).join('') + '</div>';
  }

  // ================================================================
  // 1. the room, now with seven games
  // ================================================================
  function roomScreen() {
    var order = ['imposter', 'charades', 'hearts', 'whoami', 'likely', 'race', 'trivia'];
    var cards = order.map(function (id) {
      var on = id === 'trivia';
      var art = id === 'trivia' ? ART_TRIVIA :
        '<svg viewBox="0 0 164 150" aria-hidden="true"><rect x="38" y="36" width="88" height="78" rx="14" fill="#fff" stroke="#2E211E" stroke-width="4.5"/></svg>';
      return '<div class="gc-slot' + (on ? ' on' : '') + '">' +
        '<button class="gc"><span class="gc-art" style="background:' + GAMES[id].color + '">' + art + '</span>' +
        '<span class="gc-text"><span class="gc-name">' + GAMES[id].name + '</span><span class="gc-line">' + GAMES[id].line + '</span></span></button>' +
        '<button class="help-btn mini-q">?</button></div>';
    }).join('');
    var players = CREW.map(function (k) {
      var p = P[k];
      return '<div class="rp">' + face(p, 54) + (k === 'rom' ? '<span class="host-star">HOST</span>' : '') +
        '<span class="pname' + (p.me ? ' me-pill' : '') + '">' + p.name + '</span></div>';
    }).join('');
    return '<div class="screen room">' +
      '<div class="room-head"><div><p class="hey">Hey Rom,</p><h1 class="h-title">what are we playing?</h1></div><span class="grow"></span>' +
      '<button class="round-btn small">' + I.mute + '</button></div>' +
      '<section class="room-card"><p class="room-code">Room <b>4821</b></p><div class="room-players">' + players + '</div></section>' +
      '<div class="game-cards">' + cards + '</div>' +
      '<div class="start-row"><p class="start-hint">Everyone is in</p><button class="cta big">Start Trivia</button></div>' +
    '</div>';
  }

  // ================================================================
  // 2. host sets it up
  // ================================================================
  function settings() {
    var cats = [['General', 1], ['Movies & TV', 1], ['Music', 1], ['Sport', 0], ['Science', 1],
      ['History', 0], ['Food', 1], ['Israel', 1], ['Gaming', 0], ['Weird but true', 1], ['18+', 0]];
    return '<div class="screen room" style="padding-bottom:40px">' +
      '<div class="room-head"><div><p class="hey">Trivia</p><h1 class="h-title">Set it up</h1></div></div>' +
      '<div class="room-settings">' +
        '<section class="card">' +
          '<div class="set-row stack"><span class="set-name">Questions<span class="set-sub">How many this round</span></span>' +
            '<span class="seg">' + [5, 10, 15, 20].map(function (n) {
              return '<button class="' + (n === 10 ? 'on' : '') + '">' + n + '</button>'; }).join('') + '</span></div>' +
          '<div class="set-row stack"><span class="set-name">Time per question<span class="set-sub">Answer faster, score more</span></span>' +
            '<span class="seg">' + [10, 15, 20, 30].map(function (n) {
              return '<button class="' + (n === 15 ? 'on' : '') + '">' + n + 's</button>'; }).join('') + '</span></div>' +
        '</section>' +
        '<section class="card">' +
          '<span class="set-name">Categories<span class="set-sub">Pick any. None picked means all of them \u2014 except 18+.</span></span>' +
          '<div class="cat-wrap">' + cats.map(function (c) {
            var adult = c[0] === '18+';
            return '<button class="cat' + (c[1] ? ' on' : '') + '"' +
              (adult ? ' style="border-color:var(--heart);color:var(--heart)"' : '') + '>' + c[0] + '</button>';
          }).join('') + '</div>' +
          '<p class="room-tip" style="margin-top:10px">18+ never comes up unless you pick it here.</p>' +
        '</section>' +
        '<section class="card">' +
          '<div class="set-row"><span class="set-name">Never repeat a question<span class="set-sub">Across every round tonight</span></span>' +
            '<button class="toggle on"><i></i></button></div>' +
          '<div class="set-row"><span class="set-name">Show who answered what<span class="set-sub">On the reveal</span></span>' +
            '<button class="toggle on"><i></i></button></div>' +
        '</section>' +
        '<section class="card dashed" style="padding:14px;text-align:center">1,000 points a question \u2014 500 for right, up to 500 for speed</section>' +
      '</div><div style="height:10px"></div>' +
      '<button class="cta big">Start Trivia</button></div>';
  }

  // ================================================================
  // 3/4. the question — open, then locked in
  // ================================================================
  function question(locked) {
    var head = band('trivia', 'Trivia',
      clock(locked ? 9 : 12) + '<button class="round-btn small" style="background:#fff">' + I.mute + '</button>',
      qCard(3, 10, 'Weird but true', 'Which animal sleeps the most \u2014 up to 22 hours a day?', false));
    var body = tbar(locked ? 60 : 80) +
      answers({ mode: locked ? 'locked' : 'open', picked: locked ? 1 : -1 }) +
      (locked
        ? '<div class="locked-note">' + I.lock + 'Locked in at 5.9s \u2014 waiting for 2 more</div>'
        : '<div class="locked-note">4 of 6 bros have answered</div>') +
      '<div class="grow"></div>';
    return screen('', head, body);
  }

  // ================================================================
  // 5. the reveal
  // ================================================================
  function reveal() {
    var head = band('trivia', 'Trivia', '<button class="round-btn small" style="background:#fff">' + I.mute + '</button>',
      qCard(3, 10, 'Weird but true', 'Which animal sleeps the most \u2014 up to 22 hours a day?', false));
    var body = answers({ mode: 'reveal', picked: 1, right: 2,
      faces: { 1: ['rom', 'gil'], 2: ['danny', 'maya'], 3: ['tomer'] } }) +
      '<div class="tv-pop"><span class="big zero">+0</span><span class="say">' +
        '<b>Koala was the trap.</b><span>A giraffe sleeps about 30 minutes a day. You went koala.</span></span></div>' +
      '<div class="sb"><div class="sb-row tv-lead"><span class="tv-pos">' + I.bolt + '</span>' + face(P.danny, 30) +
        '<span class="tv-nm">Quickest: Danny, 2.1s</span><span class="pts">+910</span></div></div>' +
      '<button class="cta">Next question</button>';
    return screen('', head, body);
  }

  // ================================================================
  // 6. the scoreboard between questions
  // ================================================================
  function scoreboard() {
    var rows = [
      ['danny', 1, 5420, 'up', '+2'], ['maya', 2, 5180, 'down', '-1'], ['rom', 3, 4890, 'up', '+1'],
      ['noa', 4, 3650, 'down', '-2'], ['tomer', 5, 3010, 'same', ''], ['gil', 6, 2240, 'same', '']
    ];
    var head = band('trivia', 'Trivia', '<span class="round-pill">3 / 10</span>', '');
    var body = '<h1 class="display h1" style="text-align:center">Danny is running away with it</h1>' +
      '<div class="sb">' + rows.map(function (r) {
        var p = P[r[0]];
        return '<div class="sb-row' + (r[1] === 1 ? ' tv-lead' : '') + (p.me ? ' me' : '') + '">' +
          '<span class="tv-pos">' + r[1] + '</span>' + face(p, 34) +
          '<span class="tv-nm">' + p.name + (p.me ? ' (you)' : '') + '</span>' +
          '<span class="mv ' + r[3] + '">' + (r[4] || '\u2014') + '</span>' +
          '<span class="pts">' + r[2].toLocaleString('en-US') + '</span></div>';
      }).join('') + '</div>' +
      '<div class="grow"></div><p class="start-hint">Next question in 3\u2026</p>';
    return screen('', head, body);
  }

  // ================================================================
  // 7. the final podium
  // ================================================================
  function podium() {
    // the real podium markup from app.js: .podium > .step with a coloured .block
    var steps = [['maya', 2, 7340], ['danny', 1, 9120], ['rom', 3, 6880]];
    var heights = [96, 130, 70], bgs = ['#E8E2D4', 'var(--yellow)', 'var(--pink)'], nums = [2, 1, 3];
    var pod = '<div class="podium">' + steps.map(function (st, i) {
      var p = P[st[0]];
      return '<div class="step">' + (nums[i] === 1 ? I.crown : '') + face(p, 62) +
        '<b>' + p.name + '</b><span>' + st[2].toLocaleString('en-US') + ' pts</span>' +
        '<div class="block" style="height:' + heights[i] + 'px;background:' + bgs[i] + '">' + nums[i] + '</div></div>';
    }).join('') + '</div>';
    var rest = [['noa', 4, 5110], ['tomer', 5, 4320], ['gil', 6, 3900]].map(function (r) {
      var p = P[r[0]];
      return '<div class="sb-row"><span class="tv-pos">' + r[1] + '</span>' + face(p, 32) +
        '<span class="tv-nm">' + p.name + '</span><span class="pts">' + r[2].toLocaleString('en-US') + '</span></div>';
    }).join('');
    var prizes = [
      ['\u26A1', 'Fastest finger', 'Danny \u2014 1.4s average'],
      ['\uD83E\uDDCA', 'Ice cold', 'Gil \u2014 answered last every time'],
      ['\uD83C\uDFAF', 'Lucky guess', 'Noa \u2014 4 right in the last second']
    ].map(function (a) {
      return '<div class="award"><span class="emoji">' + a[0] + '</span><span class="aw-text">' +
        '<b class="aw-title">' + a[1] + '</b><span class="aw-sub">' + a[2] + '</span></span></div>';
    }).join('');
    var head = band('trivia', 'Trivia', '', '');
    return screen('', head, '<h1 class="display h1">Danny takes it</h1>' +
      '<div class="muted">10 questions \u00b7 Danny got 9 of them</div>' + pod +
      '<div class="sb">' + rest + '</div>' +
      '<span class="set-name" style="font-size:15px">Prizes nobody asked for</span>' +
      '<div class="col" style="gap:8px">' + prizes + '</div>' +
      '<div class="grow"></div><button class="cta">Another round</button>' +
      '<button class="cta ghost">Back to the games</button>');
  }

  // ================================================================
  // 8. Most Likely To gains the same 18+ category
  // ================================================================
  function likely18() {
    var cats = [['Friends', 1], ['Family', 0], ['Awkward', 1], ['Grown-up', 0], ['18+', 1]];
    return '<div class="screen room" style="padding-bottom:40px">' +
      '<div class="room-head"><div><p class="hey">Most Likely To</p><h1 class="h-title">Set it up</h1></div></div>' +
      '<div class="room-settings">' +
        '<section class="card">' +
          '<div class="set-row stack"><span class="set-name">Rounds</span>' +
            '<span class="seg">' + [5, 10, 15, 20].map(function (n) {
              return '<button class="' + (n === 10 ? 'on' : '') + '">' + n + '</button>'; }).join('') + '</span></div>' +
        '</section>' +
        '<section class="card">' +
          '<span class="set-name">Categories<span class="set-sub">The new one is at the end.</span></span>' +
          '<div class="cat-wrap">' + cats.map(function (c) {
            var adult = c[0] === '18+';
            return '<button class="cat' + (c[1] ? ' on' : '') + '"' +
              (adult ? ' style="border-color:var(--heart);' + (c[1] ? 'background:var(--heart);color:#fff' : 'color:var(--heart)') + '"' : '') +
              '>' + c[0] + '</button>';
          }).join('') + '</div>' +
          '<p class="room-tip" style="margin-top:10px">Same rule as Trivia: 18+ only comes up if the host picks it.</p>' +
        '</section>' +
        '<section class="card">' +
          '<div class="set-row"><span class="set-name">Vote for yourself</span><button class="toggle"><i></i></button></div>' +
          '<div class="set-row"><span class="set-name">Show who voted for who</span><button class="toggle on"><i></i></button></div>' +
        '</section>' +
      '</div><div style="height:10px"></div><button class="cta big">Start the night</button></div>';
  }

  var SCREENS = [
    ['The room, with seven games', 'Trivia joins the six. Teal, so it is not mistaken for any of them. (Full length \u2014 on a phone you scroll.)', roomScreen, 'tall'],
    ['Trivia \u2014 host sets it up', 'Questions, seconds, and the categories. 18+ is opt-in and never in the default mix.', settings, 'tall'],
    ['Trivia \u2014 the question is open', 'Question in the band, four answers, clock top right and a bar that drains. The bar is the thing you watch.', function () { return question(false); }],
    ['Trivia \u2014 locked in, waiting', 'Your pick goes dark and tells you your time. Nobody sees anyone else\u2019s answer yet.', function () { return question(true); }],
    ['Trivia \u2014 the reveal', 'Right answer in green, yours in red, the others fade. Faces show who picked what, and the two best times get their points.', reveal],
    ['Trivia \u2014 between questions', 'Standings with movement since the last question, so the room can see a comeback happening.', scoreboard],
    ['Trivia \u2014 the final podium', 'Top three, the rest below, and three joke prizes off the night\u2019s stats. (Full length.)', podium, 'tall'],
    ['Most Likely To \u2014 the new 18+ category', 'The same opt-in category, same red badge, in the game you already have.', likely18, 'tall']
  ];

  document.getElementById('sheet').innerHTML = SCREENS.map(function (s, i) {
    return '<figure class="shot' + (s[3] ? ' ' + s[3] : '') + '"><figcaption><b>' + (i + 1) + '. ' + s[0] +
      '</b><span>' + s[1] + '</span></figcaption><div class="phone" id="shot' + (i + 1) + '">' + s[2]() + '</div></figure>';
  }).join('');
})();
