/* Mockup renderer for the two new games.
   Written the way app.js builds screens (HTML strings + the same class names),
   so approved screens port over with very little rework. */
(function () {
  'use strict';

  // ---------- the crew in these mockups ----------
  var P = {
    rom:   { id: 'rom',   name: 'Rom',   character: 'gym-bro',      bg: '#F2614C', me: true },
    danny: { id: 'danny', name: 'Danny', character: 'beer-guy',     bg: '#EC75A1' },
    maya:  { id: 'maya',  name: 'Maya',  character: 'influencer',   bg: '#9C90EE' },
    tomer: { id: 'tomer', name: 'Tomer', character: 'clown',        bg: '#8DBB4A' },
    noa:   { id: 'noa',   name: 'Noa',   character: 'drama-queen',  bg: '#F4AC36' },
    gil:   { id: 'gil',   name: 'Gil',   character: 'always-tired', bg: '#BFD9F7' }
  };
  var CREW = ['rom', 'danny', 'maya', 'tomer', 'noa', 'gil'];

  // ---------- character pictures, cropped exactly like app.js ----------
  var CROP_HEAD = [-80, -90, 160, 160];
  var CROP_TILE = [-92, -108, 194, 180];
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
  function bigFace(p) {
    return '<div class="fig-img">' + charImg(p.character, CROP_BIG) + '</div>';
  }

  // ---------- small icons, in the house stroke style ----------
  function svg(body, s, vb) {
    return '<svg width="' + (s || 22) + '" height="' + (s || 22) + '" viewBox="' + (vb || '0 0 24 24') +
      '" fill="none" stroke="#2E211E" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
  }
  var I = {
    back: svg('<path d="M15 5 L8 12 L15 19"/>'),
    crown: '<svg width="30" height="24" viewBox="0 0 34 26" aria-hidden="true"><path d="M3 22 L3 7 L11 14 L17 4 L23 14 L31 7 L31 22 Z" fill="#F4AC36" stroke="#2E211E" stroke-width="3.2" stroke-linejoin="round"/></svg>',
    flag: '<svg width="22" height="24" viewBox="0 0 22 24" aria-hidden="true"><path d="M5 23 L5 2" stroke="#2E211E" stroke-width="3" stroke-linecap="round"/><path d="M5 3 h13 v10 H5z" fill="#fff" stroke="#2E211E" stroke-width="2.6"/><path d="M5 3h4.3v3.3H5zm8.7 0H18v3.3h-4.3zM9.3 6.3h4.4v3.4H9.3zM5 9.7h4.3V13H5zm8.7 0H18V13h-4.3z" fill="#2E211E"/></svg>',
    jump: svg('<path d="M4 19 h16"/><path d="M12 15 L12 5"/><path d="M7 10 L12 5 L17 10"/>'),
    swerve: '<svg width="24" height="24" viewBox="0 0 26 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 22 V14 a6 6 0 016-6 h6"/><path d="M15 4 L20 8 L15 12"/></svg>',
    mute: svg('<path d="M4 9 h4 l5-4 v14 l-5-4 H4z"/><path d="M17 9 l4 6M21 9 l-4 6"/>'),
    shoeL: svg('<path d="M4 17 h9 l5 3 H4z"/><path d="M6 17 V8"/>', 20),
    shoeR: svg('<path d="M20 17 h-9 l-5 3 h14z"/><path d="M18 17 V8"/>', 20),
    clock: svg('<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>'),
    lock: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 018 0v3"/></svg>',
    bolt: '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 L5 14 h6 l-1 8 L19 10 h-6z" fill="#F4AC36" stroke="#2E211E" stroke-width="2.6" stroke-linejoin="round"/></svg>'
  };

  // ---------- the two new game cards for the room menu (no people, per the spec) ----------
  var ART = {
    likely:
      '<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 164 150">' +
        '<g transform="rotate(-9 86 56)">' +
          '<rect x="58" y="16" width="56" height="44" rx="8" fill="#fff" stroke="#2E211E" stroke-width="4.5"/>' +
          '<path d="M70 38 l7 8 l16 -19" fill="none" stroke="#F2614C" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>' +
        '</g>' +
        '<rect x="30" y="64" width="104" height="66" rx="14" fill="#fff" stroke="#2E211E" stroke-width="4.5"/>' +
        '<rect x="54" y="76" width="56" height="11" rx="5.5" fill="#2E211E"/>' +
        '<path d="M48 104 v14 M62 100 v18 M76 104 v14" stroke="#2E211E" stroke-width="4" stroke-linecap="round"/>' +
        '<path d="M96 112 l7 7 l14 -16" fill="none" stroke="#5CCBA6" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M14 42 L14 20 L26 30 L35 14 L44 30 L56 20 L56 42 Z" fill="#F4AC36" stroke="#2E211E" stroke-width="4.5" stroke-linejoin="round"/>' +
      '</svg>',
    race:
      '<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 164 150">' +
        '<path d="M110 128 L110 20" stroke="#2E211E" stroke-width="5" stroke-linecap="round"/>' +
        '<path d="M110 22 h42 v30 h-42z" fill="#fff" stroke="#2E211E" stroke-width="4.5" stroke-linejoin="round"/>' +
        '<path d="M110 22h10.5v10H110zm21 0h10.5v10H131zm-10.5 10H131v10h-10.5zM110 42h10.5v10H110zm21 0h10.5v10H131z" fill="#2E211E"/>' +
        '<path d="M22 110 h86" stroke="#2E211E" stroke-width="4.5" stroke-linecap="round"/>' +
        '<path d="M14 84 h28 M10 98 h22" stroke="#2E211E" stroke-width="4.5" stroke-linecap="round" opacity=".5"/>' +
        '<g transform="translate(56 104) rotate(-6)">' +
          '<path d="M-20 4 Q-14 -14 2 -16 Q-4 -2 16 2 Q2 12 -20 4 Z" fill="#F4AC36" stroke="#2E211E" stroke-width="4" stroke-linejoin="round"/>' +
          '<path d="M2 -16 Q10 -20 14 -14" fill="none" stroke="#2E211E" stroke-width="4" stroke-linecap="round"/>' +
        '</g>' +
      '</svg>'
  };

  var GAMES = {
    imposter: { name: 'Imposter', line: 'One of you is faking', color: 'var(--grape)' },
    charades: { name: 'Charades', line: 'Act, no talking', color: 'var(--mint)' },
    hearts: { name: '3 of Hearts', line: 'Draw it and win', color: 'var(--pink)' },
    whoami: { name: 'Guess Who', line: 'Who did you get?', color: 'var(--blue)' },
    likely: { name: 'Most Likely To', line: 'Vote on your crew', color: 'var(--orange)' },
    race: { name: 'The Race', line: 'Run, jump, sabotage', color: 'var(--coral)' }
  };

  // ---------- shells, straight out of app.js ----------
  function band(game, title, ids, extra, inner) {
    var people = (ids || []).map(function (k) { return P[k]; });
    var order = people.length === 3 ? [people[1], people[0], people[2]] : people;
    var fig = function (p) {
      return '<div class="fig' + (p === people[0] ? ' main' : '') + '">' + bigFace(p) +
        '<span class="fig-name' + (p.me ? ' me' : '') + '">' + (p.me ? p.name + ' (you)' : p.name) + '</span></div>';
    };
    return '<header class="band' + (people.length ? ' tall' : '') + '" style="background:' + GAMES[game].color + '">' +
      '<div class="band-head">' +
        '<button class="square-btn">' + I.back + '</button>' +
        '<h1 class="h-title">' + title + '</h1><span class="grow"></span>' +
        (extra || '') +
        '<button class="help-btn">?</button>' +
      '</div>' +
      (inner || '') +
      (people.length ? '<div class="band-art n' + people.length + '">' + order.map(fig).join('') + '</div>' : '') +
    '</header>';
  }
  function screen(cls, head, body) {
    return '<div class="screen game' + (cls ? ' ' + cls : '') + '">' + head + '<div class="game-body">' + body + '</div></div>';
  }
  function pill(t) { return '<span class="round-pill">' + t + '</span>'; }

  // ================================================================
  // 1. The room: six games now
  // ================================================================
  function roomScreen() {
    var order = ['imposter', 'charades', 'hearts', 'whoami', 'likely', 'race'];
    var cards = order.map(function (id) {
      var on = id === 'likely';
      return '<div class="gc-slot' + (on ? ' on' : '') + '">' +
        '<button class="gc">' +
          '<span class="gc-art" style="background:' + GAMES[id].color + '">' + (ART[id] || blankArt(id)) + '</span>' +
          '<span class="gc-text"><span class="gc-name">' + GAMES[id].name + '</span><span class="gc-line">' + GAMES[id].line + '</span></span>' +
        '</button>' +
        '<button class="help-btn mini-q">?</button>' +
      '</div>';
    }).join('');
    var players = CREW.map(function (k) {
      var p = P[k];
      return '<div class="rp">' + face(p, 54) +
        (k === 'rom' ? '<span class="host-star">HOST</span>' : '') +
        '<span class="pname' + (p.me ? ' me-pill' : '') + '">' + p.name + '</span></div>';
    }).join('');
    return '<div class="screen room">' +
      '<div class="room-head"><div><p class="hey">Hey Rom</p><h1 class="h-title">Your room</h1></div><span class="grow"></span>' +
        '<button class="round-btn small">' + I.mute + '</button></div>' +
      '<section class="room-card"><p class="room-code">Bro code <b>4821</b></p><div class="room-players">' + players + '</div>' +
        '<p class="room-tip">Tap a bro to make them host or send them home.</p></section>' +
      '<p class="host-picked">You picked <b>Most Likely To</b></p>' +
      '<div class="game-cards">' + cards + '</div>' +
    '</div>';
  }
  // the four live games keep their own pictures, copied straight out of app.js
  function blankArt(id) { return (window.LIVE_ART && window.LIVE_ART[id]) || ''; }

  // ================================================================
  // 2. Most Likely To — host settings in the lobby
  // ================================================================
  function likelySettings() {
    var cats = [['Friends', true], ['Family', true], ['Awkward', true], ['Grown-up', false], ['Mixed', false]];
    return '<div class="screen room" style="padding-bottom:40px">' +
      '<div class="room-head"><div><p class="hey">Most Likely To</p><h1 class="h-title">Set it up</h1></div></div>' +
      '<div class="room-settings">' +
        '<section class="card">' +
          '<div class="set-row stack"><span class="set-name">Rounds<span class="set-sub">How many questions tonight</span></span>' +
            '<span class="seg">' + [5, 10, 15, 20].map(function (n) {
              return '<button class="' + (n === 10 ? 'on' : '') + '">' + n + '</button>';
            }).join('') + '</span></div>' +
        '</section>' +
        '<section class="card">' +
          '<span class="set-name">Categories<span class="set-sub">Pick one or more. Mixed pulls from all of them.</span></span>' +
          '<div class="cat-wrap">' + cats.map(function (c) {
            return '<button class="cat' + (c[1] ? ' on' : '') + '">' + c[0] + '</button>';
          }).join('') + '</div>' +
        '</section>' +
        '<section class="card">' +
          '<div class="set-row"><span class="set-name">Vote for yourself<span class="set-sub">Off by default</span></span>' +
            '<button class="toggle"><i></i></button></div>' +
          '<div class="set-row"><span class="set-name">Show who voted for who<span class="set-sub">After every reveal</span></span>' +
            '<button class="toggle on"><i></i></button></div>' +
          '<div class="set-row stack"><span class="set-name">Time to vote</span>' +
            '<span class="seg">' + [10, 15, 30].map(function (n) {
              return '<button class="' + (n === 15 ? 'on' : '') + '">' + n + 's</button>';
            }).join('') + '</span></div>' +
        '</section>' +
        '<section class="card dashed" style="padding:14px;text-align:center">6 bros in the room — everyone is in</section>' +
      '</div>' +
      '<div style="height:10px"></div>' +
      '<button class="cta big">Start the night</button>' +
    '</div>';
  }

  // ================================================================
  // 3. Most Likely To — the question and the vote
  // ================================================================
  function likelyVote(locked) {
    var ask = '<div class="ask-card"><span class="ask-cat">Round 3 of 10 \u00b7 Friends</span>' +
      '<span class="ask-lead">Who\u2019s most likely to\u2026</span>' +
      '<b class="ask-text">show up late to their own wedding?</b></div>';
    var head = band('likely', 'Most Likely To', [], '<button class="round-btn small" style="background:#fff">' + I.mute + '</button>', ask);

    var picked = 'danny';
    var tiles = '<div class="vgrid">' + CREW.map(function (k) {
      var p = P[k];
      var on = k === picked;
      var self = p.me;
      return '<button class="vt' + (on ? ' on' : '') + '"' + (self || locked ? ' disabled' : '') + '>' + face(p, 46) +
        '<span class="vt-text"><span class="nm">' + (self ? 'You' : p.name) + '</span>' +
        '<span class="sub">' + (self ? 'no self-votes' : on ? (locked ? 'locked in' : 'your pick') : locked ? '' : 'tap to pick') + '</span></span></button>';
    }).join('') + '</div>';

    var clock = '<div class="vclock' + (locked ? '' : ' low') + '"><b class="secs">' + (locked ? '6s' : '4s') + '</b>' +
      '<span class="vbar"><i style="width:' + (locked ? '40%' : '27%') + '"></i></span></div>';

    var foot = locked
      ? '<div class="col" style="gap:10px;align-items:center">' +
          '<span class="lock-note">' + I.lock + 'Locked in \u2014 waiting for 2 bros</span>' +
          '<div class="still-out">' + ['maya', 'gil'].map(function (k) {
            return '<span class="so">' + face(P[k], 26) + P[k].name + '</span>';
          }).join('') + '</div>' +
          '<span class="muted" style="text-align:center">All in early? The reveal starts straight away.</span>' +
        '</div>'
      : '<button class="cta big">Lock in Danny</button>';

    var hostRow = '<div class="row" style="gap:8px;justify-content:center">' +
      '<button class="mini">Skip this one</button>' +
      '<button class="mini">Write your own</button>' +
      '<span class="small" style="color:var(--muted);font-weight:400">host only</span></div>';
    var body = clock + hostRow +
      '<div class="muted" style="text-align:center">' + (locked ? '4 of 6 have locked in' : '3 of 6 have locked in') + '</div>' +
      tiles +
      '<div class="grow"></div>' +
      '<section class="card dashed" style="padding:12px;text-align:center">' +
        (locked ? 'Your pick is sealed. Nobody sees it until the reveal.'
                : 'Nobody sees your pick until the reveal \u2014 not even the host.') + '</section>' +
      '<div class="grow"></div>' + foot;
    return screen('', head, body);
  }

  // ================================================================
  // 4. Most Likely To — the reveal
  // ================================================================
  function likelyReveal() {
    var head = band('likely', 'Most Likely To', ['danny'], '<button class="round-btn small" style="background:#fff">' + I.mute + '</button>');
    var tally = [
      { k: 'danny', n: 3, by: ['rom', 'tomer', 'noa'] },
      { k: 'tomer', n: 2, by: ['danny', 'maya'] },
      { k: 'maya', n: 1, by: ['gil'] },
      { k: 'gil', n: 0, by: [] },
      { k: 'noa', n: 0, by: [] },
      { k: 'rom', n: 0, by: [] }
    ];
    var top = tally[0].n;
    var chart = '<section class="card" style="padding:14px 10px"><div class="vchart">' + tally.map(function (t, i) {
      var p = P[t.k];
      var h = t.n ? Math.round(t.n / top * 104) + 6 : 6;
      return '<div class="vcol' + (t.n === top ? ' win' : '') + '">' +
        '<div class="stack"><b class="vnum">' + t.n + '</b>' +
        '<span class="col" style="height:' + h + 'px;animation-delay:' + (i * 70) + 'ms"></span></div>' +
        '<span class="vface">' + face(p, 40) + (t.n === top ? '<span class="vcrown">' + I.crown + '</span>' : '') + '</span>' +
        '<span class="vname">' + (p.me ? 'You' : p.name) + '</span>' +
        '<span class="voted-by">' + t.by.map(function (k) {
          return '<span class="vb" style="padding:1px">' + face(P[k], 18) + '</span>';
        }).join('') + '</span></div>';
    }).join('') + '</div></section>';

    var legend = '<div class="muted" style="text-align:center">Small faces = who voted for them.</div>';

    var body = '<div class="row" style="gap:10px;align-items:flex-start">' +
        '<span style="font-size:30px;line-height:1">\uD83E\uDD35</span>' +
        '<div><div class="label" style="color:var(--muted)">ROUND 3 OF 10</div>' +
        '<h1 class="display h1" style="font-size:26px">Danny gets the title</h1>' +
        '<div class="muted">3 of 6 votes \u2014 \u201clate to his own wedding\u201d</div></div></div>' +
      chart + legend + '<div class="grow"></div>' +
      '<button class="cta big">Next question</button>' +
      '<div class="muted" style="text-align:center">Rolls on by itself in 8s</div>';
    return screen('', head, body);
  }

  // ================================================================
  // 5. Most Likely To — titles for the night
  // ================================================================
  function likelyTitles() {
    var head = band('likely', 'Most Likely To', ['danny', 'gil', 'maya'], pill('Final') + '<button class="round-btn small" style="background:#fff">' + I.mute + '</button>');
    var awards = [
      ['\uD83D\uDC51', 'Pick of the night', 'danny', 'Danny', '11 votes', true],
      ['\uD83D\uDC7B', 'The invisible one', 'gil', 'Gil', '1 vote', false],
      ['\uD83E\uDD1D', 'The loyal one', 'maya', 'Maya \u2014 voted Tomer', '6 times', false],
      ['\uD83E\uDD2A', 'The odd one out', 'noa', 'Noa \u2014 against the room', '7 times', false]
    ];
    var body = '<h1 class="display h1">Titles of the night</h1>' +
      '<div class="muted">10 rounds, 6 bros, one legend.</div>' +
      '<div class="col" style="gap:10px">' + awards.map(function (a) {
        return '<div class="award' + (a[5] ? ' gold' : '') + '"><span class="emoji">' + a[0] + '</span>' +
          face(P[a[2]], 38) +
          '<span class="aw-text"><b class="aw-title">' + a[1] + '</b><span class="aw-sub">' + a[3] + '</span></span>' +
          '<span class="aw-n">' + a[4] + '</span></div>';
      }).join('') + '</div>' +
      '<div class="grow"></div>' +
      '<button class="cta big">Another game</button>' +
      '<button class="cta ghost">Back to the games</button>';
    return screen('', head, body);
  }

  // ================================================================
  // 6. The Race — host settings
  // ================================================================
  // ================================================================
  // 8. The Race — running, sabotage charged
  // ================================================================
  var OBST = {
    crate: '<svg width="60" height="60" viewBox="0 0 60 60" aria-hidden="true">' +
      '<rect x="9" y="12" width="46" height="46" rx="6" fill="#1C1412" opacity=".45"/>' +
      '<rect x="5" y="5" width="46" height="46" rx="6" fill="#C98B4B" stroke="#2E211E" stroke-width="3.2"/>' +
      '<path d="M5 20.5h46M5 36h46" stroke="#A3692E" stroke-width="2.6"/>' +
      '<path d="M11 5v46M45 5v46" stroke="#A3692E" stroke-width="2" opacity=".45"/>' +
      '<path d="M15 9v8M35 24v8M23 40v8" stroke="#8C5522" stroke-width="1.8" stroke-linecap="round" opacity=".7"/>' +
      '<g stroke="#6B5A54" stroke-width="4" fill="none" stroke-linecap="round">' +
        '<path d="M5 14V11a6 6 0 016-6h3"/><path d="M51 14V11a6 6 0 00-6-6h-3"/>' +
        '<path d="M5 42v3a6 6 0 006 6h3"/><path d="M51 42v3a6 6 0 01-6 6h-3"/></g>' +
      '<path d="M11 9h28" stroke="#fff" stroke-width="2.4" opacity=".3" stroke-linecap="round"/></svg>',
    puddle: '<svg width="76" height="50" viewBox="0 0 76 50" aria-hidden="true">' +
      '<path d="M13 34 Q9 17 31 13 Q57 7 69 19 Q79 31 59 43 Q33 52 19 44 Q11 40 13 34Z" fill="#1C1412" opacity=".35"/>' +
      '<path d="M10 30 Q6 13 28 9 Q54 3 66 15 Q76 27 56 39 Q30 48 16 40 Q8 36 10 30Z" fill="#2F6FB8" stroke="#2E211E" stroke-width="3"/>' +
      '<path d="M17 28 Q15 17 31 14 Q50 10 60 19" fill="none" stroke="#6FB1EE" stroke-width="4.5" stroke-linecap="round"/>' +
      '<ellipse cx="41" cy="26" rx="14" ry="7" fill="none" stroke="#fff" stroke-width="2" opacity=".4"/>' +
      '<ellipse cx="41" cy="26" rx="7" ry="3.4" fill="none" stroke="#fff" stroke-width="2" opacity=".6"/>' +
      '<path d="M22 36 Q31 39 41 38" fill="none" stroke="#fff" stroke-width="2.4" opacity=".35" stroke-linecap="round"/></svg>',
    rock: '<svg width="62" height="54" viewBox="0 0 62 54" aria-hidden="true">' +
      '<path d="M12 38 Q7 22 21 14 Q36 5 49 15 Q61 26 51 41 Q39 53 23 49 Q13 46 12 38Z" fill="#1C1412" opacity=".4"/>' +
      '<path d="M9 34 Q4 18 18 10 Q33 1 46 11 Q58 22 48 37 Q36 49 20 45 Q10 42 9 34Z" fill="#8E99A6" stroke="#2E211E" stroke-width="3.2"/>' +
      '<path d="M9 34 L24 20 L33 31 L21 45 Q10 42 9 34Z" fill="#6C7785"/>' +
      '<path d="M24 20 L38 12 L47 23 L33 31Z" fill="#B9C6D6"/>' +
      '<path d="M24 20 L33 31 L47 23M33 31 L21 45" fill="none" stroke="#2E211E" stroke-width="2.2" stroke-linejoin="round"/></svg>',
    cone: '<svg width="54" height="54" viewBox="0 0 54 54" aria-hidden="true">' +
      '<rect x="9" y="11" width="41" height="41" rx="8" fill="#1C1412" opacity=".42"/>' +
      '<rect x="4" y="4" width="41" height="41" rx="8" fill="#C4472A" stroke="#2E211E" stroke-width="3"/>' +
      '<circle cx="24.5" cy="24.5" r="15" fill="#F2614C" stroke="#2E211E" stroke-width="2.4"/>' +
      '<circle cx="24.5" cy="24.5" r="10" fill="#F6EFE6" stroke="#2E211E" stroke-width="2.2"/>' +
      '<circle cx="24.5" cy="24.5" r="4.6" fill="#F2614C" stroke="#2E211E" stroke-width="2"/></svg>',
    tyre: '<svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">' +
      '<circle cx="29" cy="30" r="21" fill="#1C1412" opacity=".42"/>' +
      '<circle cx="25" cy="25" r="21" fill="#3A3330" stroke="#2E211E" stroke-width="3"/>' +
      '<g stroke="#17110F" stroke-width="3.4" stroke-linecap="round">' +
        '<path d="M37 25h7M33.5 33.5l4.9 4.9M25 37v7M16.5 33.5l-4.9 4.9M13 25H6M16.5 16.5l-4.9-4.9M25 13V6M33.5 16.5l4.9-4.9"/></g>' +
      '<circle cx="25" cy="25" r="10" fill="#6B5A54" stroke="#2E211E" stroke-width="2.4"/>' +
      '<circle cx="25" cy="25" r="4" fill="#3A3330"/>' +
      '<path d="M12 13 A18 18 0 0 1 31 6" fill="none" stroke="#fff" stroke-width="2.4" opacity=".22"/></svg>',
    oil: '<svg width="80" height="46" viewBox="0 0 80 46" aria-hidden="true">' +
      '<path d="M13 32 Q8 15 32 11 Q60 6 72 19 Q80 32 56 41 Q30 48 18 41 Q11 38 13 32Z" fill="#1C1412" opacity=".35"/>' +
      '<path d="M10 28 Q5 11 29 7 Q57 2 69 15 Q77 28 53 37 Q27 44 15 37 Q8 34 10 28Z" fill="#241B18" stroke="#2E211E" stroke-width="3"/>' +
      '<path d="M20 24 Q18 14 34 11 Q52 8 62 17" fill="none" stroke="#9C90EE" stroke-width="4" stroke-linecap="round" opacity=".7"/>' +
      '<path d="M30 31 Q42 34 54 29" fill="none" stroke="#5CCBA6" stroke-width="3.4" stroke-linecap="round" opacity=".6"/>' +
      '<ellipse cx="44" cy="21" rx="9" ry="4.5" fill="#fff" opacity=".2"/></svg>',
    banana: '<svg width="52" height="44" viewBox="0 0 52 44" aria-hidden="true">' +
      '<path d="M29 12 Q19 21 12 17 Q17 32 29 30 Q42 32 45 16 Q38 21 29 12Z" fill="#1C1412" opacity=".4"/>' +
      '<path d="M26 8 Q16 17 9 13 Q14 28 26 26 Q39 28 42 12 Q35 17 26 8Z" fill="#F4AC36" stroke="#2E211E" stroke-width="3.2" stroke-linejoin="round"/>' +
      '<path d="M26 8 Q24 17 26 26" fill="none" stroke="#C98B19" stroke-width="2.2"/>' +
      '<circle cx="26" cy="19" r="5" fill="#FFF0C9" stroke="#2E211E" stroke-width="2.4"/>' +
      '<path d="M13 15 Q17 21 22 23" fill="none" stroke="#fff" stroke-width="2" opacity=".45" stroke-linecap="round"/></svg>'
  };

  // speed streaks trailing behind a bro
  var DUST = '<svg width="42" height="34" viewBox="0 0 42 34" aria-hidden="true">' +
    '<rect x="7" y="0" width="4" height="17" rx="2" fill="#fff" opacity=".30"/>' +
    '<rect x="19" y="4" width="4" height="24" rx="2" fill="#fff" opacity=".22"/>' +
    '<rect x="31" y="0" width="4" height="14" rx="2" fill="#fff" opacity=".15"/></svg>';

  // Looking straight down at the track. Your lane is the wide one in the middle,
  // with a slice of the bro either side, and only profile pictures move on it.
  function topView(dir, opts) {
    opts = opts || {};
    var vertical = dir === 'v';
    var at = function (pct) { return vertical ? 'bottom:' + pct + '%' : 'inset-inline-start:' + pct + '%'; };
    var across = function (pct) { return vertical ? 'inset-inline-start:' + pct + '%' : 'top:' + pct + '%'; };

    // the painted surface: kerbs, lane edges, centre dashes, rubber laid down on the racing line
    var road = '<span class="tv-road"></span><span class="tv-kerb l"></span><span class="tv-kerb r"></span>' +
      [8, 32.5, 67.5, 92].map(function (x) { return '<span class="tv-edge" style="' + across(x) + '"></span>'; }).join('') +
      [20, 50, 80].map(function (x) { return '<span class="tv-dash" style="' + across(x) + '"></span>'; }).join('') +
      [44, 56].map(function (x) { return '<span class="tv-rubber" style="' + across(x) + '"></span>'; }).join('');

    var runner = function (p, pct, state, lateral) {
      var big = !!p.me;
      var size = big ? 54 : 34;
      var sh = vertical
        ? 'width:' + (size - 8) + 'px;height:' + Math.round(size / 4) + 'px;top:' + (size - 8) + 'px;inset-inline-start:50%;margin-inline-start:-' + ((size - 8) / 2) + 'px'
        : 'width:' + (size - 6) + 'px;height:' + Math.round(size / 4) + 'px;top:' + (size - 6) + 'px;inset-inline-start:0';
      var dust = vertical
        ? 'top:' + (size + 16) + 'px;inset-inline-start:50%;margin-inline-start:-21px'
        : 'top:' + (size - 22) + 'px;inset-inline-end:92%';
      var side = lateral ? ';inset-inline-start:' + lateral + '%' : '';
      return '<span class="tv-runner' + (big ? ' me' : '') + (state ? ' ' + state : '') + '" style="' + at(pct) + side + '">' +
        (state === 'jump' ? '<span class="tv-ring" style="width:' + (size + 18) + 'px;height:' + (size + 18) + 'px;top:-9px;inset-inline-start:-9px"></span>' : '') +
        '<span class="tv-dust" style="' + dust + '">' + DUST + '</span>' +
        '<span class="tv-shadow" style="' + sh + '"></span>' +
        (state === 'trip' ? '<span class="tv-stars">\u2728</span>' : '') +
        face(p, size) + '<span class="tv-nm">' + (p.me ? 'You' : p.name) + '</span></span>';
    };

    var lane = function (cls, inner) { return '<div class="tv-lane ' + cls + '">' + inner + '</div>'; };
    var obstacle = function (o) {
      var mod = o[3] || '';
      var cueCls = mod === 'fake' ? ' fake' : (mod.indexOf('open') === 0 ? ' swerve' : '');
      return '<span class="tv-obst' + (mod ? ' ' + mod : '') + '" style="' + at(o[1]) + '">' + OBST[o[0]] +
        (o[2] ? '<span class="tv-cue' + cueCls + '">' + o[2] + '</span>' : '') + '</span>';
    };
    var mine = runner(P.rom, opts.me || 26, opts.jump ? 'jump' : '', opts.meX) +
      (opts.obst || []).map(obstacle).join('');

    return '<div class="topview ' + dir + '">' + road +
      (opts.finish ? '<span class="tv-finish" style="' + at(opts.finish) + '"></span>' : '') +
      '<span class="tv-meters">' + (opts.meters || '62 m left') + '</span>' +
      lane('side a', runner(P.danny, opts.a || 44, opts.aState) + (opts.aObst || []).map(obstacle).join('')) +
      lane('mine', mine) +
      lane('side b', runner(P.maya, opts.b || 74, opts.bState) + (opts.bObst || []).map(obstacle).join('')) +
      (opts.fog ? '<span class="tv-fog">\uD83C\uDF2B\uFE0F Can\u2019t see a thing \u2014 3s</span>' : '') +
    '</div>';
  }
  function raceSettings() {
    var sabs = ['\uD83C\uDF4C Banana', '\u2744\uFE0F Freeze', '\uD83C\uDF2B\uFE0F Fog', '\uD83C\uDFAD Fake block', '\u26A1 Lightning'];
    return '<div class="screen room" style="padding-bottom:40px">' +
      '<div class="room-head"><div><p class="hey">The Race</p><h1 class="h-title">Set it up</h1></div></div>' +
      '<div class="room-settings">' +
        '<section class="card">' +
          '<div class="set-row stack"><span class="set-name">Track<span class="set-sub">Medium is about 35 seconds</span></span>' +
            '<span class="seg">' + [['Short', '25s'], ['Medium', '35s'], ['Long', '45s']].map(function (n) {
              return '<button class="' + (n[0] === 'Medium' ? 'on' : '') + '">' + n[0] + '</button>';
            }).join('') + '</span></div>' +
          '<div class="set-row stack"><span class="set-name">Races<span class="set-sub">Points add up over the series</span></span>' +
            '<span class="seg">' + [1, 3, 5].map(function (n) {
              return '<button class="' + (n === 3 ? 'on' : '') + '">' + n + '</button>';
            }).join('') + '</span></div>' +
        '</section>' +
        '<section class="card">' +
          '<div class="set-row"><span class="set-name">Sabotage<span class="set-sub">Off means a clean race \u2014 hazards only</span></span>' +
            '<button class="toggle on"><i></i></button></div>' +
          '<div class="cat-wrap">' + sabs.map(function (c) {
            return '<span class="cat on" style="font-size:14px">' + c + '</span>';
          }).join('') + '</div>' +
        '</section>' +
        '<section class="card dashed" style="padding:14px;text-align:center">' +
          'Same hazards for everyone, in the same places.<br>Up to <b>8 bros</b> in a race \u2014 the rest watch this one out.</section>' +
      '</div>' +
      '<div style="height:10px"></div>' +
      '<button class="cta big">To the start line</button>' +
    '</div>';
  }

  // ---------- standings: everyone, their progress, and one tap to aim ----------
  function standings(rows, target) {
    return '<section class="standings">' + rows.map(function (r, i) {
      var p = P[r.k];
      return '<button class="st' + (p.me ? ' me' : '') + (r.k === target ? ' target' : '') + '">' +
        '<span class="pos">' + (i + 1) + '</span>' + face(p, 24) +
        '<span class="nm">' + (p.me ? 'You' : p.name) + '</span>' +
        '<span class="prog"><i style="width:' + r.at + '%"></i></span>' +
        (r.k === target ? '<span class="aim">\u25C0</span>' : '') +
      '</button>';
    }).join('') + '</section>';
  }

  // ---------- the pads: rhythm at the bottom, the two verbs above ----------
  function racePads(opts) {
    opts = opts || {};
    var act = '<div class="pads">' +
      '<button class="pad act jump' + (opts.jump ? ' now' : '') + '">' + I.jump + 'Jump' +
        (opts.jump ? '<span class="perfect">PERFECT</span><span class="timing"><i style="width:58%"></i></span>' : '') + '</button>' +
      '<button class="pad act swerve' + (opts.swerve ? ' now' : '') + '">' + I.swerve + 'Swerve' +
        (opts.swerve ? '<span class="perfect">NOW</span><span class="timing"><i style="width:45%"></i></span>' : '') + '</button>' +
    '</div>';
    var run = '<div class="pads">' +
      '<button class="pad foot run' + (opts.nextLeft ? ' next' : '') + '">' + I.shoeL + 'Left' + (opts.nextLeft ? '<small>next</small>' : '') + '</button>' +
      '<button class="pad foot run' + (opts.nextLeft ? '' : ' next') + '">' + I.shoeR + 'Right' + (opts.nextLeft ? '' : '<small>next</small>') + '</button>' +
    '</div>';
    var pace = '<div class="pace-row"><b>Pace</b>' +
      '<span class="pace"><i style="width:' + (opts.pace || 82) + '%"></i><span class="cap"></span></span>' +
      '<span class="muted">' + (opts.paceNote || 'full \u2014 no faster') + '</span></div>';
    return act + run + pace;
  }

  function raceHead() {
    return band('race', 'The Race', [], pill('1 / 3') +
      '<button class="round-btn small" style="background:#fff">' + I.mute + '</button>');
  }
  var FIELD = [
    { k: 'maya', at: 78 }, { k: 'rom', at: 61 }, { k: 'danny', at: 55 },
    { k: 'tomer', at: 40 }, { k: 'noa', at: 33 }, { k: 'gil', at: 18 }
  ];
  function sabButton(ready) {
    return ready
      ? '<button class="sab ready"><span class="sab-icon">\uD83C\uDF4C</span>' +
        '<span class="sab-text"><b class="sab-title">Banana \u2192 Maya</b>' +
        '<span class="sab-sub">Tap a bro above to aim somewhere else</span></span>' +
        '<span class="sab-stack"><i class="on"></i><i></i></span></button>'
      : '<button class="sab" disabled><span class="sab-fill" style="width:38%"></span>' +
        '<span class="sab-icon" style="opacity:.4">' + I.bolt + '</span>' +
        '<span class="sab-text"><b class="sab-title">Charging</b>' +
        '<span class="sab-sub">Keep running. A clean jump fills it faster.</span></span>' +
        '<span class="sab-stack"><i></i><i></i></span></button>';
  }

  // 1. something to jump
  function raceJump() {
    return screen('', raceHead(), standings(FIELD, 'maya') +
      topView('v', { me: 22, a: 42, b: 70, bState: 'jump',
        obst: [['crate', 46, 'Jump!'], ['tyre', 92]], aObst: [['rock', 20]] }) +
      sabButton(true) + racePads({ jump: true, nextLeft: false, pace: 82 }));
  }
  // 2. something to swerve round
  function raceSwerve() {
    return screen('', raceHead(), standings(FIELD, 'maya') +
      topView('v', { me: 20, meX: 8, a: 36, b: 62,
        obst: [['puddle', 42, '\u2190 Swerve', 'open-l'], ['crate', 92]], bObst: [['oil', 24, '', 'open-r']] }) +
      sabButton(true) + racePads({ swerve: true, nextLeft: true, pace: 82 }));
  }
  // 3. the fake block, with its tell
  function raceFake() {
    return screen('', raceHead(), standings(FIELD, 'danny') +
      topView('v', { me: 22, a: 50, b: 66,
        obst: [['crate', 48, 'see-through = fake', 'fake'], ['rock', 90]] }) +
      sabButton(false) + racePads({ nextLeft: true, pace: 82 }));
  }
  // 4. somebody got you
  function raceHit() {
    var rows = [
      { k: 'maya', at: 82 }, { k: 'danny', at: 66 }, { k: 'rom', at: 58 },
      { k: 'tomer', at: 44 }, { k: 'noa', at: 36 }, { k: 'gil', at: 22 }
    ];
    var lane = '<div style="position:relative;display:flex;flex:1">' +
      '<span class="hit-card">' + face(P.danny, 26) + 'Danny fogged you!</span>' +
      topView('v', { me: 22, a: 48, b: 80, meters: '68 m left', fog: true,
        obst: [['rock', 58], ['banana', 40]] }) +
    '</div>';
    return screen('', raceHead(), standings(rows, 'danny') + lane +
      sabButton(false) + racePads({ nextLeft: true, pace: 54, paceNote: 'slowed' }));
  }

  function raceCount() {
    var head = raceHead();
    var body = '<div class="count-big"><span class="num">3</span>' +
      '<div class="display" style="font-size:22px">Find your rhythm</div>' +
      '<div class="muted" style="text-align:center;max-width:280px">Left, right, left. Steady beats fast \u2014 the pace bar caps out either way.</div></div>' +
      standings(FIELD.map(function (r) { return { k: r.k, at: 2 }; }), null);
    return screen('', head, body);
  }

  function racePodium() {
    var head = band('race', 'The Race', ['maya'], pill('1 / 3') +
      '<button class="round-btn small" style="background:#fff">' + I.mute + '</button>');
    var steps = [
      { k: 'danny', place: 2, h: 66, c: 'var(--cream-2)', pts: 5 },
      { k: 'maya', place: 1, h: 92, c: 'var(--orange)', pts: 7 },
      { k: 'rom', place: 3, h: 48, c: 'var(--pink)', pts: 4 }
    ];
    var podium = '<div class="podium">' + steps.map(function (s) {
      var p = P[s.k];
      return '<div class="step">' + face(p, 46) + '<b>' + (p.me ? 'You' : p.name) + '</b>' +
        '<span>' + s.pts + ' pts</span>' +
        '<div class="block" style="height:' + s.h + 'px;background:' + s.c + '">' + s.place + '</div></div>';
    }).join('') + '</div>';
    var rest = ['tomer', 'noa', 'gil'].map(function (k, i) {
      var p = P[k];
      return '<div class="race-row"><span class="rr-pos">' + (i + 4) + '</span>' + face(p, 32) +
        '<span class="rr-name">' + p.name + '</span><span class="rr-pts">' + (3 - i) + (3 - i === 1 ? ' pt' : ' pts') + '</span></div>';
    }).join('');
    var prizes = [
      ['\uD83E\uDD38', 'The faceplant', 'Gil \u2014 5 trips'],
      ['\uD83D\uDE08', 'The saboteur', 'Danny \u2014 4 hits landed'],
      ['\uD83C\uDFAF', 'The target', 'Rom \u2014 took 5 of them']
    ].map(function (a) {
      return '<div class="award"><span class="emoji">' + a[0] + '</span>' +
        '<span class="aw-text"><b class="aw-title">' + a[1] + '</b><span class="aw-sub">' + a[2] + '</span></span></div>';
    }).join('');
    return screen('', head, '<h1 class="display h1">Maya takes it</h1>' +
      '<div class="muted">Race 1 of 3 \u2014 points carry over.</div>' + podium +
      '<div class="col" style="gap:8px">' + rest + '</div>' +
      '<span class="set-name" style="font-size:15px">Prizes nobody asked for</span>' +
      '<div class="col" style="gap:8px">' + prizes + '</div>' +
      '<div class="grow"></div>' +
      '<button class="cta">Next race</button>' +
      '<button class="cta ghost">Back to the games</button>');
  }

  // ---------- lay the screens out ----------
  var SCREENS = [
    ['The room, with six games', 'The two new cards sit with the four that are live. Pictures only, no bros on them. (Shown full length \u2014 on a phone you scroll to it.)', roomScreen, 'tall'],
    ['Most Likely To \u2014 host sets it up', 'Rounds, categories, and the three switches from the spec.', likelySettings, ''],
    ['Most Likely To \u2014 question and vote', 'The question lives in the band. Votes are secret until the reveal.', function () { return likelyVote(false); }],
    ['Most Likely To \u2014 locked in, waiting', 'Who is still out, and the reveal jumps the clock once everyone is in.', function () { return likelyVote(true); }],
    ['Most Likely To \u2014 the reveal', 'Columns climb over each bro, the winner gets the crown, voters show below.', likelyReveal],
    ['Most Likely To \u2014 titles of the night', 'The four titles from the spec, off the whole night\u2019s votes.', likelyTitles],
    ['The Race \u2014 host sets it up', 'Shorter races, three by default, five sabotages, capped at eight bros.', raceSettings],
    ['The Race \u2014 3, 2, 1', 'The countdown now teaches the rhythm instead of \u201cmash it\u201d.', raceCount],
    ['The Race \u2014 something to jump', 'Raised hazards mean jump. The pad shows the timing bar and the PERFECT window.', raceJump],
    ['The Race \u2014 something to swerve', 'Flat, wide hazards leave a gap on one side. Swerve into it \u2014 the second verb.', raceSwerve],
    ['The Race \u2014 the fake block', 'See-through with a dashed edge: that is the tell. Spot it and run straight through.', raceFake],
    ['The Race \u2014 somebody got you', 'A one-second card names who did it. The pads never get covered.', raceHit],
    ['The Race \u2014 podium and prizes', 'Three steps, the rest below, and the three joke prizes. (Shown full length \u2014 on a phone you scroll to the prizes.)', racePodium, 'tall']
  ];

  var out = SCREENS.map(function (s, i) {
    return '<figure class="shot' + (s[3] ? ' ' + s[3] : '') + '"><figcaption><b>' + (i + 1) + '. ' + s[0] + '</b><span>' + s[1] + '</span></figcaption>' +
      '<div class="phone" id="shot' + (i + 1) + '">' + s[2]() + '</div></figure>';
  }).join('');
  document.getElementById('sheet').innerHTML = out;
})();
