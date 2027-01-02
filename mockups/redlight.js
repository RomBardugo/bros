/* Mockup renderer for Red Light (דג מלוח).
   Built on the live band + .game-body shell and the real character pictures, so an
   approved screen ports over with very little rework. Nothing here ships. */
(function () {
  'use strict';

  var MINT = '#5CCBA6';
  var P = {
    rom:   { id: 'rom',   name: 'Rom',   character: 'gym-bro',      bg: '#F2614C', me: true },
    danny: { id: 'danny', name: 'Danny', character: 'beer-guy',     bg: '#EC75A1' },
    maya:  { id: 'maya',  name: 'Maya',  character: 'influencer',   bg: '#9C90EE' },
    tomer: { id: 'tomer', name: 'Tomer', character: 'clown',        bg: '#8DBB4A' },
    noa:   { id: 'noa',   name: 'Noa',   character: 'drama-queen',  bg: '#F4AC36' },
    gil:   { id: 'gil',   name: 'Gil',   character: 'always-tired', bg: '#BFD9F7' }
  };

  var CROP_HEAD = [-80, -90, 160, 160];
  var CROP_BIG = [-92, -104, 184, 181];
  function fit(crop) {
    var c = crop || CROP_HEAD, x = c[0], y = c[1], w = c[2], h = c[3];
    return 'width:' + (20000 / w).toFixed(2) + '%;height:' + (19800 / h).toFixed(2) + '%;left:' +
      (-(x + 96) * 100 / w).toFixed(2) + '%;top:' + (-(y + 108) * 100 / h).toFixed(2) + '%';
  }
  var EYE_FIT = fit(CROP_BIG);
  function charImg(id, crop) {
    return '<img class="cimg" src="/characters/' + id + '.svg" alt="" style="' + fit(crop) + '">';
  }
  /* ---- eyes shut ----
     The counter is not peeking, and that has to be visible at a glance. Rather than
     21 more drawings, the eye region is painted over in the character's own skin and
     a closed lid is drawn on top. The skin tone is the fill of that character's ear
     circle, which every one of the 21 has; the eye region is the same patch on all of
     them even though the eye shapes differ, so one pair of lids fits the set. */
  var SKIN = {
    'beer-guy': '#F1B58D',
    'smoker': '#C98256',
    'drunk': '#EDB48C',
    'wired-one': '#F6D3BA',
    'drama-queen': '#F8CBA8',
    'plant-dad': '#C98A5E',
    'always-hungry': '#F2BE98',
    'clown': '#F3BE95',
    'snob': '#F8D2B4',
    'always-tired': '#DDA27A',
    'gym-bro': '#C2825A',
    'know-it-all': '#8A5638',
    'influencer': '#F3C09A',
    'crier': '#F8D3B8',
    'uncle': '#F0BE98',
    'conspiracy-guy': '#EBB893',
    'tourist': '#F58A6E',
    'dj': '#A86B45',
    'party-animal': '#9A6240',
    'flirt': '#F7D3B8',
    'rebel': '#D89A6C'
  };
  function shutEyes(id) {
    var s = SKIN[id] || '#F1B58D';
    return '<svg class="cimg eyes-shut" viewBox="-96 -108 200 198" aria-hidden="true" ' +
      'style="' + EYE_FIT + '">' +
      // paint out whatever eyes this character has
      '<circle cx="-16" cy="-1" r="21" fill="' + s + '"/>' +
      '<circle cx="16" cy="-1" r="21" fill="' + s + '"/>' +
      // and draw them shut: a lid that curves down, with a lash at the outer corner
      '<g fill="none" stroke="#2E211E" stroke-width="5" stroke-linecap="round">' +
        '<path d="M-30 -4 Q-16 9 -3 -4"/><path d="M3 -4 Q16 9 30 -4"/>' +
        '<path d="M-31 2 l-6 5M31 2 l6 5" stroke-width="4"/>' +
      '</g>' +
    '</svg>';
  }

  function face(p, size) {
    return '<span class="cface' + (p.me ? ' mine' : '') + '" style="width:' + size + 'px;height:' + size +
      'px;background:' + p.bg + '">' + charImg(p.character, CROP_HEAD) + '</span>';
  }
  var BACK = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2E211E" stroke-width="3" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';

  /* The game-card picture: one bro with his hands over his eyes, three creeping up
     behind him, the nearest caught mid-step. Same flat-fill, thick-ink style as the
     other seven cards. */
  var RLART =
    '<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 164 150">' +
    '<g stroke="#2E211E" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round">' +
      // three small bros creeping up at the back
      '<g transform="translate(34 52)"><circle cx="0" cy="0" r="12" fill="#9C90EE"/>' +
        '<path d="M-9 13 Q0 8 9 13 L11 32 H-11Z" fill="#fff"/></g>' +
      '<g transform="translate(82 44)"><circle cx="0" cy="0" r="11" fill="#F4AC36"/>' +
        '<path d="M-8 12 Q0 7 8 12 L10 29 H-10Z" fill="#fff"/></g>' +
      // the one caught mid-step: leaning, one leg out
      '<g transform="translate(128 54) rotate(14)"><circle cx="0" cy="0" r="12" fill="#8DBB4A"/>' +
        '<path d="M-9 13 Q0 8 9 13 L11 32 H-11Z" fill="#fff"/>' +
        '<path d="M8 30 L20 36" fill="none"/></g>' +
      // the counter, big and front, back to them, hands over his eyes
      '<g transform="translate(82 112)">' +
        '<path d="M-30 38 Q-30 6 0 6 Q30 6 30 38Z" fill="#F2614C"/>' +
        '<circle cx="0" cy="-16" r="26" fill="#FFD7B0"/>' +
        // Two palms clamped over the eyes, wider than the face and with fingers
        // showing. Neat bars sitting on the eye line read as spectacles.
        '<g transform="translate(-15 -18) rotate(-10)">' +
          '<rect x="-13" y="-11" width="27" height="23" rx="9" fill="#F6C9A6"/>' +
          '<path d="M-6 -7v15M1 -8v16M8 -7v15" fill="none" stroke-width="2.4" opacity=".45"/>' +
        '</g>' +
        '<g transform="translate(15 -18) rotate(10)">' +
          '<rect x="-14" y="-11" width="27" height="23" rx="9" fill="#F6C9A6"/>' +
          '<path d="M-7 -7v15M0 -8v16M7 -7v15" fill="none" stroke-width="2.4" opacity=".45"/>' +
        '</g>' +
      '</g>' +
    '</g></svg>';

  // ---------- the shell ----------
  function shell(title, body, pill) {
    return '<div class="screen game">' +
      '<header class="band" style="background:' + MINT + '">' +
        '<div class="band-head">' +
          '<button class="square-btn">' + BACK + '</button>' +
          '<h1 class="h-title">' + title + '</h1><span class="grow"></span>' +
          (pill ? '<span class="round-pill">' + pill + '</span>' : '') +
          '<button class="help-btn">?</button>' +
        '</div>' +
      '</header>' +
      '<div class="game-body rl-body">' + body + '</div>' +
    '</div>';
  }

  // ---------- the yard ----------
  var TOTAL = 14;
  function yard(counter, rows, opts) {
    opts = opts || {};
    var lanes = rows.map(function (r) {
      var p = P[r.who];
      var pct = Math.round((r.steps / TOTAL) * 100);
      return '<div class="lane">' +
        '<div class="bro' + (p.me ? ' me' : '') + (r.state ? ' ' + r.state : '') +
          '" style="bottom:calc(' + pct + '% + 6px)">' +
          (/stepping/.test(r.state || '')
            ? '<span class="streak"><i></i><i></i></span><span class="dust"><i></i><i></i><i></i></span>'
            : '') +
          face(p, 34) + '<span class="bro-nm">' + p.name + '</span>' +
        '</div>' +
      '</div>';
    }).join('');
    return '<div class="yard' + (opts.blind ? ' blind' : '') + '">' +
      '<div class="yard-top">' +
        '<div class="count-fig">' +
          '<div class="count-face" style="background:' + P[counter].bg + '">' +
            charImg(P[counter].character, CROP_BIG) + '</div>' +
          (opts.eyes === 'open' ? '' : shutEyes(P[counter].character)) +
        '</div>' +
        '<span class="count-name">' + P[counter].name + '</span>' +
        '<span class="count-role">' + (opts.role || 'is counting\u2026') + '</span>' +
      '</div>' +
      '<div class="lanes">' + lanes + '<div class="touch-line"><span class="touch-tag">touch him</span></div></div>' +
    '</div>';
  }

  function verdict(kind, head, line, pts) {
    return '<div class="verdict ' + kind + '"><h3>' + head + '</h3><p>' + line + '</p>' +
      '<div class="pts">' + pts.map(function (t) { return '<span class="pt">' + t + '</span>'; }).join('') + '</div></div>';
  }

  var SHOTS = [];
  function shot(title, note, html, tall) { SHOTS.push({ title: title, note: note, html: html, tall: tall }); }

  var ADV = [
    { who: 'maya', steps: 6 }, { who: 'rom', steps: 11 }, { who: 'tomer', steps: 3 },
    { who: 'noa', steps: 7 }, { who: 'gil', steps: 5 }
  ];

  // 1 — the room
  shot('The room, with the eighth card',
    'Red Light takes the mint green, the one colour the other seven leave free. The picture is a bro with his hands over his eyes and three creeping up behind him.',
    shell('Your room',
      '<div class="game-cards">' +
        [['Imposter', 0], ['Charades', 0], ['3 of Hearts', 0], ['Guess Who', 0],
         ['Most Likely To', 0], ['Don\u2019t Get Got', 0], ['Number Scale', 0], ['Red Light', 1]]
        .map(function (g) {
          return '<div class="gc-slot' + (g[1] ? ' on' : '') + '"><button class="gc">' +
            '<span class="gc-art" style="background:' + (g[1] ? MINT : '#EADFD3') + '">' + (g[1] ? RLART : '') + '</span>' +
            '<span class="gc-text"><span class="gc-name">' + g[0] + '</span>' +
            '<span class="gc-line">' + (g[1] ? 'Creep up while he is not looking' : '\u00a0') + '</span></span>' +
          '</button></div>';
        }).join('') +
      '</div>'), true);

  // 2 — host setup
  shot('The host sets it up',
    'Two dials and nothing else. Everybody already knows this game, so there is nothing to explain.',
    shell('Red Light',
      '<section class="card"><div class="set-row stack">' +
        '<span class="set-name">How far is the yard?<span class="set-sub">Steps to reach the counter</span></span>' +
        '<span class="seg"><button>10</button><button class="on">14</button><button>20</button></span></div></section>' +
      '<section class="card"><div class="set-row stack">' +
        '<span class="set-name">The night ends at<span class="set-sub">Or whenever you say</span></span>' +
        '<span class="seg"><button class="on">10</button><button>15</button><button>20</button></span></div></section>' +
      '<p class="steps-left">The counter changes every round, so everybody gets both sides of it.</p>' +
      '<span class="grow"></span>' +
      '<button class="cta">Start counting</button>'));

  // 3 — counter, eyes covered
  shot('The counter \u2014 eyes covered',
    'His own picture fills the top with his hands over his eyes, and everybody else is a blur. He knows they are creeping; he cannot see who. He presses when he likes \u2014 mid-count, on three, or after a long cruel silence.',
    shell('Red Light',
      '<div class="beat"><b>2</b><span>one\u2026 two\u2026 three\u2026</span></div>' +
      yard('danny', ADV, { blind: true }) +
      '<button class="turn-btn">Turn around!</button>'));

  // 4 — the turn
  shot('The counter \u2014 the turn',
    'The blur drops and three bros are still mid-step, leaning, with dust at their feet. Everyone else is frozen. That is the read, and it holds for about a second before they all settle.',
    shell('Red Light',
      yard('danny', [
        { who: 'maya', steps: 6, state: 'stepping' }, { who: 'rom', steps: 11, state: 'stepping' },
        { who: 'tomer', steps: 3 }, { who: 'noa', steps: 7, state: 'stepping' }, { who: 'gil', steps: 5 }
      ], { eyes: 'open', role: 'shouts \u201cRed light!\u201d' }) +
      '<div class="accuse-bar"><b>5</b><span>Tap whoever you saw move</span></div>'));

  // 5 — right
  shot('Got him',
    'Rom was the nearest of the three who moved, so Danny went for him. Eleven steps gone. The other two who moved got away with it and take a point each.',
    shell('Red Light',
      yard('danny', [
        { who: 'maya', steps: 6, state: 'safe' }, { who: 'rom', steps: 0, state: 'caught me' },
        { who: 'tomer', steps: 3 }, { who: 'noa', steps: 7, state: 'safe' }, { who: 'gil', steps: 5 }
      ], { eyes: 'open', role: 'points at Rom' }) +
      verdict('good', 'Got him!', 'Rom was moving. Straight back to the line.',
        ['Danny +1', 'Maya +1 dodge', 'Noa +1 dodge'])));

  // 6 — wrong
  shot('False accusation',
    'Tomer had stopped a second and a half before the turn. He takes the bonus, Danny loses a point, and nobody goes back.',
    shell('Red Light',
      yard('danny', [
        { who: 'maya', steps: 6, state: 'safe' }, { who: 'rom', steps: 11, state: 'safe me' },
        { who: 'tomer', steps: 3, state: 'accused' }, { who: 'noa', steps: 7, state: 'safe' }, { who: 'gil', steps: 5 }
      ], { eyes: 'open', role: 'pointed at Tomer' }) +
      verdict('bad', 'False accusation!', 'Tomer had already stopped. Nobody loses their ground.',
        ['Danny \u22121', 'Tomer +1', '3 dodges +1'])));

  // 7 — advancer creeping
  shot('Creeping up \u2014 your screen',
    'No blur on this side: you see the whole yard, and your bro wears the halo. One tap is one step. Every extra tap is a bet that he has not turned yet.',
    shell('Red Light',
      '<div class="beat"><b>2</b><span>Danny is counting\u2026</span></div>' +
      yard('danny', ADV, {}) +
      '<button class="creep">Creep forward<small>one tap, one step</small></button>' +
      '<p class="steps-left">3 steps to Danny</p>'));

  // 8 — frozen
  shot('Frozen \u2014 waiting to be pointed at',
    'The button locks the instant he turns. Everybody stares at the same screen and hopes. This is the quiet second the whole game is built around.',
    shell('Red Light',
      yard('danny', [
        { who: 'maya', steps: 6 }, { who: 'rom', steps: 11, state: 'stepping me' },
        { who: 'tomer', steps: 3 }, { who: 'noa', steps: 7 }, { who: 'gil', steps: 5 }
      ], { eyes: 'open', role: 'is looking\u2026' }) +
      '<button class="creep locked">Frozen<small>Danny turned around</small></button>'));

  // 9 — got away with it
  shot('You got away with it',
    'You were moving and he went for somebody else. Your eleven steps stand, and the dodge is worth a point.',
    shell('Red Light',
      yard('danny', [
        { who: 'maya', steps: 6 }, { who: 'rom', steps: 11, state: 'safe me' },
        { who: 'tomer', steps: 3, state: 'accused' }, { who: 'noa', steps: 7 }, { who: 'gil', steps: 5 }
      ], { eyes: 'open', role: 'pointed at Tomer' }) +
      verdict('good', 'He went for Tomer', 'You were moving and he missed you. Eleven steps still yours.',
        ['You +1 dodge'])));

  // 10 — touching him
  shot('Touching the counter',
    'Fourteen steps and a hand on his shoulder. Round won, three points, and you are the next one with your eyes covered.',
    shell('Red Light',
      yard('danny', [
        { who: 'maya', steps: 6 }, { who: 'rom', steps: 14, state: 'safe me' },
        { who: 'tomer', steps: 3 }, { who: 'noa', steps: 7 }, { who: 'gil', steps: 5 }
      ], { eyes: 'open', role: 'never saw it coming' }) +
      verdict('good', 'Rom got him!', 'Round to Rom. He counts next.', ['Rom +3'])));

  // 11 — scores
  shot('Where everybody stands',
    'Two seconds between rounds. Then the next counter is already covering his eyes \u2014 no menus, no loading.',
    shell('Red Light',
      '<div class="board">' +
        [['Danny', 'danny', 7], ['Rom', 'rom', 6], ['Noa', 'noa', 4], ['Maya', 'maya', 3],
         ['Gil', 'gil', 2], ['Tomer', 'tomer', 0]].map(function (r, i) {
          var p = P[r[1]];
          return '<div class="board-row' + (p.me ? ' me' : '') + '"><span class="rk">' + (i + 1) + '</span>' +
            face(p, 30) + '<span class="nm">' + r[0] + '</span><span class="sc">' + r[2] + '</span></div>';
        }).join('') +
      '</div>' +
      '<p class="steps-left">First to 10 takes the night.</p>' +
      '<span class="grow"></span>' +
      '<button class="cta">Next round</button>', 'Round 6'));

  var sheet = document.getElementById('sheet');
  sheet.innerHTML = SHOTS.map(function (s, i) {
    return '<figure class="shot' + (s.tall ? ' tall' : '') + '">' +
      '<figcaption><b>' + (i + 1) + '. ' + s.title + '</b><span>' + s.note + '</span></figcaption>' +
      '<div class="phone">' + s.html + '</div></figure>';
  }).join('');
})();
