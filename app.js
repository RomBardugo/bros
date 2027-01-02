(function () {
  'use strict';

  const Sound = window.BrosSound;
  const I18N = window.BrosI18n;
  const root = document.getElementById('app');

  // ---------- language (the host picks it for the whole room; English by default) ----------

  let lang = I18N.load();
  // Looks up the Hebrew for an English string; {name} slots are filled in after, as given (escape them first).
  function T(en, vars) {
    let s = lang === 'he' && I18N.HE[en] != null ? I18N.HE[en] : en;
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
    return s;
  }
  // Server messages are English; translate the ones we know.
  function TM(msg) {
    if (lang !== 'he' || msg == null) return msg;
    if (I18N.HE[msg] != null) return I18N.HE[msg];
    for (const [re, he] of I18N.PATTERNS) {
      const m = re.exec(msg);
      if (m) return he.replace(/\$(\d)/g, (x, i) => m[i]);
    }
    return msg;
  }
  // Pick the word in this phone's language when the server sent both.
  const loc = (en, he) => (lang === 'he' && he ? he : en);
  const teamName = (t) => T(t.name);
  function setLang(next) {
    if (next !== 'en' && next !== 'he') next = 'en';
    if (next === lang) return;
    lang = next;
    I18N.save(lang);
    applyLang();
  }
  function applyLang() {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === 'he' ? 'rtl' : 'ltr';
    document.title = T('Bros — game night on every phone');
  }
  const FLAGS = {
    en: '<svg viewBox="0 0 24 16" aria-hidden="true"><rect width="24" height="16" fill="#fff"/><path d="M0 0h24v1.23H0zm0 2.46h24v1.23H0zm0 2.46h24v1.23H0zm0 2.46h24v1.23H0zm0 2.46h24v1.23H0zm0 2.46h24v1.23H0zm0 2.46h24V16H0z" fill="#C8102E"/><rect width="10.5" height="8.6" fill="#0A3161"/><g fill="#fff"><circle cx="2" cy="1.8" r=".55"/><circle cx="5.2" cy="1.8" r=".55"/><circle cx="8.4" cy="1.8" r=".55"/><circle cx="3.6" cy="4.3" r=".55"/><circle cx="6.8" cy="4.3" r=".55"/><circle cx="2" cy="6.8" r=".55"/><circle cx="5.2" cy="6.8" r=".55"/><circle cx="8.4" cy="6.8" r=".55"/></g></svg>',
    he: '<svg viewBox="0 0 24 16" aria-hidden="true"><rect width="24" height="16" fill="#fff"/><rect y="1.6" width="24" height="2.4" fill="#0038B8"/><rect y="12" width="24" height="2.4" fill="#0038B8"/><g fill="none" stroke="#0038B8" stroke-width=".9"><path d="M12 4.9l2.7 4.65H9.3z"/><path d="M12 11.1L9.3 6.45h5.4z"/></g></svg>',
  };
  // Two small flags; the phone's current language is the bright one.
  function langButton() {
    return '<div class="lang-flags" role="group" aria-label="Language / שפה">' +
      [['en', 'English'], ['he', 'עברית']].map(([code, label]) =>
        '<button class="flag' + (lang === code ? ' on' : '') + '" data-act="lang" data-lang="' + code + '" aria-pressed="' + (lang === code) + '" aria-label="' + label + '" title="' + label + '">' + FLAGS[code] + '</button>'
      ).join('') + '</div>';
  }

  const VIBES = [
    { mark: ':)', label: 'Chill' },
    { mark: 'B)', label: 'Cool' },
    { mark: ';)', label: 'Sneaky' },
    { mark: ':O', label: 'Shook' },
  ];
  const TURN_CHOICES = [30, 45, 60, 90];
  const GAMES = {
    imposter: { name: 'Imposter', color: 'var(--grape)', icon: 'mask' },
    charades: { name: 'Charades', color: 'var(--mint)', icon: 'clock' },
    hearts: { name: '3 of Hearts', color: 'var(--pink)', icon: 'heart' },
    whoami: { name: 'Guess Who', color: 'var(--blue)', icon: 'who' },
    likely: { name: 'Most Likely To', color: 'var(--orange)', icon: 'vote' },
    gotcha: { name: 'Don\u2019t Get Got', color: 'var(--coral)', icon: 'mask' },
    scale: { name: 'Number Scale', color: 'var(--sky)', icon: 'score' },
  };
  const GAME_ORDER = ['imposter', 'charades', 'hearts', 'whoami', 'likely', 'gotcha', 'scale'];
  const GOTCHA_TOKEN_CHOICES = [1, 2, 3];
  const GOTCHA_REROLL_CHOICES = [0, 1, 2, 3];
  const GOTCHA_COOLDOWNS = [[0, 'Straight away'], [180, '3 min'], [300, '5 min']];
  const SCALE_CATS = ['Classic', 'Dates & friends', 'Embarrassing'];
  // The order the host sees them in. 18+ sits last, on its own, and is never on by
  // default: the server will not serve it unless it is picked here.
  const LIKELY_ROUND_CHOICES = [5, 10, 15, 20];
  const LIKELY_SECOND_CHOICES = [10, 15, 30];
  const LIKELY_CATS = [
    ['Mixed', 'A bit of everything'],
    ['Friends', 'Nights out and group chats'],
    ['Family', 'Holidays and the family table'],
    ['Awkward', 'Moments you want to forget'],
    ['Grown-up', 'Money, work and growing up'],
    ['18+', 'Only if the host picks it'],
  ];
  const SUIT = { H: '\u2665\uFE0E', D: '\u2666\uFE0E', C: '\u2663\uFE0E', S: '\u2660\uFE0E' };

  // ---------- local state ----------

  const ui = {
    screen: 'welcome', // welcome | join (only before joining a room)
    mode: 'join', // join | create
    code: '',
    name: '',
    vibe: 0,
    word: '',
    person: '',
    personImage: null,
    busy: false,
    sending: false,
    toast: null,
    peeking: false,
    busted: false,       // the "who got you?" picker is open
    accusing: false,     // the "who did you accuse?" picker is open
    clue: null,          // what is typed in the clue box, before it is saved
    order: null,         // the line a bro is arranging, before they lock it
    orderRound: 0,
    openGuess: null,     // whose guess is expanded on the summary
    askQ: '', askLow: '', askHigh: '',
    teamsOpen: false,
    sel: null,
    kickId: null,
    confirm: null,
    revealUntil: 0,
    flash: null,
    whoTab: 'all',
    noteQ: '',
    guess: '',
    ask: '',
    asking: false, // the host is typing their own question
    pile: null,
    help: null, // { game, step } while the how-to-play popup is open
    picking: false, // reopened "Pick your look" from the room
    pickSel: null, // character previewed on "Pick your look"
  };

  let drag = null; // the messy-pile card under my finger
  let session = loadSession();
  let state = null;
  let offset = 0;
  let stream = null;
  let online = true;
  let failures = 0;
  let lastSecond = null;

  function loadSession() {
    try { return JSON.parse(localStorage.getItem('bros.session') || 'null'); } catch (e) { return null; }
  }
  function saveSession(next) {
    session = next;
    try {
      if (next) localStorage.setItem('bros.session', JSON.stringify(next));
      else localStorage.removeItem('bros.session');
    } catch (e) { /* storage blocked: the session lasts until reload */ }
  }

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const now = () => Date.now() + offset;
  const secondsLeft = (endsAt) => Math.max(0, Math.ceil((endsAt - now()) / 1000));
  const plural = (n, word) => (lang === 'he' ? I18N.plural(n, word) : n + ' ' + word + (n === 1 ? '' : 's'));
  const imgUrl = (id) => '/api/rooms/' + session.code + '/images/' + encodeURIComponent(id) + '?token=' + encodeURIComponent(session.token);

  // ---------- server ----------

  async function api(method, path, body) {
    const res = await fetch(path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    let data = {};
    try { data = await res.json(); } catch (e) { /* empty */ }
    if (!res.ok) {
      const err = new Error(data.error || 'Something went wrong. Try again.');
      err.status = res.status;
      throw err;
    }
    return data;
  }

  async function send(type, extra) {
    if (!session) return false;
    try {
      const out = await api('POST', '/api/rooms/' + session.code + '/actions', Object.assign({ token: session.token, type }, extra || {}));
      // The reply carries the new state, so the bro who pressed sees it now instead
      // of after the broadcast has gone round the houses.
      if (out && out.state) { beat(); applyState(out.state); }
      return true;
    } catch (e) {
      if (e.status === 401) return (dropSession(e.message), false);
      // "Not now" means this phone was showing a screen the room has already left —
      // a stale stream, not something the bro did wrong. Catch up quietly instead of
      // telling them off.
      if (e.status === 409 || /not now/i.test(e.message || '')) { resync('stale'); return false; }
      toast(e.message);
      return false;
    }
  }

  // Every fresh state lands here, whether it came down the stream or back from the
  // tap that caused it. Older states are ignored: an action reply can overtake a
  // broadcast, and going backwards is what made screens flicker.
  let stateAt = 0;
  function applyState(next, when) {
    if (!next || !next.room) return;
    const stamp = Number(next.serverNow) || 0;
    if (stamp && stateAt && stamp < stateAt) return;
    stateAt = stamp || stateAt;
    online = true;
    failures = 0;
    offset = stamp - (when || Date.now());
    const prev = state;
    state = next;
    if (next.room.settings.lang) setLang(next.room.settings.lang);
    const grabbed = ui.pickSel && ui.pickSel !== next.me.character && next.room.players.find((p) => p.character === ui.pickSel && p.id !== next.me.id);
    // Only if there is another one to move to. In a room that has used up all 21,
    // "someone took that" would send the player round a grid with no free tile on it.
    const anySpare = CHARS.some((c) => !next.room.players.some((p) => p.character === c.id));
    if (grabbed && anySpare && (ui.picking || !next.me.character)) {
      ui.pickSel = null;
      ui.pickLost = true; // don't let "That's me" silently pick a different one
      toast(T('{name} just took that one', { name: grabbed.name }));
    }
    react(prev, next);
    render();
  }

  // A phone that is backgrounded — locked, or someone opening WhatsApp mid-round —
  // can have its stream killed with no error ever firing, so it sits on whatever was
  // on screen for ever while the game moves on. That was bros stuck on the reveal
  // never seeing the next question. These three catch it.
  let lastBeat = Date.now();
  const beat = () => { lastBeat = Date.now(); };
  function resync(why) {
    if (!session) return;
    lastBeat = Date.now();
    connect(); // closes the dead stream and opens a new one; the server sends state on connect
    if (why === 'visible') render();
  }
  function watchdog() {
    if (!session || !stream) return;
    // The server speaks every 20 seconds. Silence for 45 means the stream is gone,
    // whatever readyState claims.
    if (Date.now() - lastBeat > 45000) resync('silent');
  }
  setInterval(watchdog, 10000);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) resync('visible');
    });
  }
  // Coming back through the back button hands you a frozen page from the cache.
  window.addEventListener('pageshow', (e) => { if (e.persisted) resync('restored'); });

  function connect() {
    if (!session) return;
    if (stream) stream.close();
    const url = '/api/rooms/' + session.code + '/events?token=' + encodeURIComponent(session.token);
    stream = new EventSource(url);
    stream.addEventListener('state', (ev) => {
      beat();
      applyState(JSON.parse(ev.data));
    });
    // The server sends this every 20 seconds. A phone that stops hearing it has a
    // stream that looks open and is not: see watchdog() below.
    stream.addEventListener('ping', () => { beat(); online = true; failures = 0; });
    stream.addEventListener('gone', () => dropSession('You left the room'));
    stream.onerror = async () => {
      online = false;
      render();
      if (!stream || stream.readyState !== EventSource.CLOSED) return; // the browser retries on its own
      failures += 1;
      try {
        const info = await api('GET', '/api/rooms/' + session.code);
        if (!info.exists) return dropSession('That room has closed');
      } catch (e) { /* offline: keep trying */ }
      if (failures > 4) return dropSession('Lost your seat. Join again with the code.');
      setTimeout(connect, 1500 * failures);
    };
  }

  function dropSession(message) {
    if (stream) stream.close();
    stream = null;
    const code = session && session.code;
    saveSession(null);
    state = null;
    ui.screen = 'join';
    ui.teamsOpen = false;
    ui.picking = false;
    ui.pickSel = null;
    ui.code = '';
    history.replaceState(null, '', '/');
    if (message) toast(message);
    render();
  }

  // Sounds and one-off animations, worked out from what changed between two states.
  function react(prev, next) {
    if (!prev || prev.room.stage !== next.room.stage) {
      ui.sel = null;
      ui.kickId = null;
      ui.peeking = false;
      ui.confirm = null;
      if (next.room.stage !== 'lobby') ui.teamsOpen = false;
    }
    const pi = prev && prev.imposter;
    const ni = next.imposter;
    if (ni && ni.step === 'guess' && (!pi || pi.step !== 'guess')) ui.guess = '';
    if (ni && (ni.step === 'result' || ni.step === 'over' || ni.step === 'guess') && pi && pi.step === 'vote') {
      ui.revealUntil = Date.now() + 1700;
      setTimeout(render, 1750);
    }
    // Imposter makes no sounds at all, on purpose.

    const ph = prev && prev.hearts;
    const nh = next.hearts;
    if (nh) {
      const sameRound = ph && ph.round === nh.round;
      if (sameRound && nh.drawn > ph.drawn) {
        Sound.play('flip');
        if (nh.step === 'done') setTimeout(() => Sound.play('win'), 350);
        else setTimeout(() => Sound.play('miss'), 300);
      }
      if (nh.step === 'draw' && nh.current === next.me.id && (!ph || ph.current !== nh.current || !sameRound)) {
        setTimeout(() => Sound.play('yourturn'), sameRound ? 700 : 0);
        try { if (navigator.vibrate) navigator.vibrate([120, 60, 120]); } catch (e) { /* not supported */ }
      }
    }

    // Don't Get Got lives on this. Phones are face down on the table and nobody is
    // watching the feed, so a new entry has to announce itself: the moment somebody
    // owns up, or burns their one shot, is the moment the room wants to look.
    const pg = prev && prev.gotcha;
    const ng = next.gotcha;
    if (ng && pg && ng.step === 'play') {
      const fresh = ng.feed.find((e) => !pg.feed.some((o) => o.id === e.id));
      if (fresh && fresh.actorId !== next.me.id) {
        const who = next.room.players.find((p) => p.id === fresh.actorId);
        const name = who ? who.name : '';
        const other = (id) => { const p = next.room.players.find((x) => x.id === id); return p ? p.name : ''; };
        const quote = fresh.text ? ' \u201c' + loc(fresh.text, fresh.textHe) + '\u201d' : '';
        let line = '';
        let sound = 'pop';
        let buzz = [120, 60, 120];
        if (fresh.type === 'refresh') {
          line = T('Last stand: everyone out of accusations gets one back');
          sound = 'go';
        } else if (fresh.type === 'misfire') {
          line = fresh.atId
            ? T('{name} accused {other} and got it wrong', { name, other: other(fresh.atId) })
            : T('{name} accused someone and got it wrong', { name });
          line += fresh.left > 0 ? ' \u00B7 ' + T('{n} left', { n: fresh.left }) : ' \u00B7 ' + T('shot burned');
          sound = 'miss';
        } else if (fresh.type === 'caught') {
          line = (fresh.byId
            ? T('{name} was caught by {other}', { name, other: other(fresh.byId) })
            : T('{name} got caught', { name })) + quote;
          sound = 'miss';
        } else if (fresh.type === 'win') {
          line = T('{name} landed the hard one and took the night', { name }) + quote;
          sound = 'win';
        } else if (fresh.toTier === 'hard') {
          // The loudest moment in the game: somebody is one mission from the win.
          line = T('{name} is through to the hard one \u2014 one from the win', { name }) + quote;
          sound = 'go';
          buzz = [220, 90, 220, 90, 220];
        } else {
          line = T('{name} nailed the {tier} one', { name, tier: T(TIER_NAME[fresh.tier] || 'Easy').toLowerCase() }) + quote;
          sound = 'correct';
        }
        Sound.play(sound);
        try { if (navigator.vibrate) navigator.vibrate(buzz); } catch (e) { /* not supported */ }
        toast(line);
      }
      const mineNow = ng.mission && (!pg.mission || pg.mission.text !== ng.mission.text);
      if (mineNow) { ui.peeking = false; Sound.play('pop'); }
      if (pg.tier !== ng.tier) { ui.peeking = false; ui.busted = false; ui.accusing = false; }
    }
    if (ng && pg && pg.step === 'play' && ng.step === 'over') Sound.play('win');

    const ps = prev && prev.scale;
    const ns = next.scale;
    if (ns && ps) {
      if (ps.round !== ns.round) { ui.peeking = false; ui.openGuess = null; ui.clue = null; Sound.play('shuffle'); }
      else if (ps.step !== ns.step) {
        ui.peeking = false;
        if (ns.step === 'order') { Sound.play('go'); ui.clue = null; }
        else if (ns.step === 'reveal') Sound.play('reveal');
        else if (ns.step === 'summary') Sound.play('win');
      } else if (ns.step === 'reveal' && ns.revealed > ps.revealed) Sound.play('flip');
      else if (ns.step === 'order' && ns.lockedCount > ps.lockedCount) Sound.play('beep');
      else if (ns.step === 'clues') {
        const was = ps.clues.filter((c) => c.text).length;
        const isNow = ns.clues.filter((c) => c.text).length;
        if (isNow > was) Sound.play('pop');
      }
    }

    const pw = prev && prev.whoami;
    const nw = next.whoami;
    if (nw && pw && pw.round === nw.round) {
      if (pw.me && pw.me.hidden && nw.me && !nw.me.hidden) Sound.play('reveal');
      else if (nw.solved.length > pw.solved.length) Sound.play('correct');
    }
    if (nw && (!pw || pw.round !== nw.round)) Sound.play('shuffle');
    if (nw && pw && pw.round === nw.round && nw.done && !pw.done) Sound.play('win');

    const pc = prev && prev.charades;
    const nc = next.charades;
    if (!nc) return;
    if (pc && pc.step === 'act' && nc.step === 'act' && pc.live && nc.live) {
      if (nc.live.got > pc.live.got) { Sound.play('correct'); flash('plus'); }
      if (nc.live.skipped > pc.live.skipped) { Sound.play('skip'); flash('minus'); }
    }
    if (nc.step === 'act' && (!pc || pc.step !== 'act')) {
      ui.flash = null;
      Sound.play('go');
    }
    if (nc.step === 'summary' && pc && pc.step === 'act') Sound.play('timeup');
    if (nc.step === 'over' && (!pc || pc.step !== 'over')) Sound.play('win');
    if (nc.step === 'summary' && pc && pc.step === 'summary' && pc.lastTurn && nc.lastTurn) {
      const a = pc.lastTurn.log.filter((e) => e.ok).length;
      const b = nc.lastTurn.log.filter((e) => e.ok).length;
      if (b !== a) Sound.play(b > a ? 'correct' : 'skip');
    }
  }

  function flash(kind) {
    ui.flash = { kind, n: (ui.flash ? ui.flash.n : 0) + 1 };
  }

  function toast(text) {
    const id = Math.random();
    ui.toast = { text, id };
    render();
    setTimeout(() => {
      if (ui.toast && ui.toast.id === id) {
        ui.toast = null;
        render();
      }
    }, 3200);
  }

  function confirmTap(key) {
    if (ui.confirm === key) {
      ui.confirm = null;
      return true;
    }
    ui.confirm = key;
    setTimeout(() => {
      if (ui.confirm === key) {
        ui.confirm = null;
        render();
      }
    }, 3000);
    render();
    return false;
  }

  // ---------- helpers for markup ----------

  const ICONS = {
    back: '<path d="M15 5l-7 7 7 7"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    share: '<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M12 3v12M7 8l5-5 5 5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="M5 12l5 5 9-10"/>',
    shuffle: '<path d="M16 3h5v5"/><path d="M4 20L21 3"/><path d="M21 16v5h-5"/><path d="M15 15l6 6"/><path d="M4 4l5 5"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    mask: '<path d="M3 9c3-2 6-2 9 0 3-2 6-2 9 0-.5 5-3 8-6 8-1.5 0-2.3-1-3-2.5-.7 1.5-1.5 2.5-3 2.5-3 0-5.5-3-6-8z"/><circle cx="8" cy="11" r="1.2"/><circle cx="16" cy="11" r="1.2"/>',
    clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5"/><path d="M9 2h6"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 018 0v3"/>',
    heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>',
    who: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12"/><path d="M11 11.5v-2a1.5 1.5 0 0 1 3 0V12"/><path d="M14 10.5a1.5 1.5 0 0 1 3 0V12"/><path d="M17 11.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-2a6 6 0 0 1-4.6-2.2L4.3 15a1.6 1.6 0 0 1 2.5-2L8 14.5"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    sound: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 9a4 4 0 0 1 0 6"/><path d="M19 6.5a7.5 7.5 0 0 1 0 11"/>',
    muted: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 5M22 9l-5 5"/>',
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
    next: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    prev: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
    vote: '<circle cx="12" cy="7" r="3"/><path d="M6 21c.8-4 3-6 6-6s5.2 2 6 6"/><path d="M2 4l3 3M22 4l-3 3"/>',
    hat: '<path d="M6 15V6h12v9"/><path d="M3 15h18v3H3z"/><path d="M6 10h12"/>',
    team: '<circle cx="8" cy="8" r="3"/><circle cx="16.5" cy="8" r="3"/><path d="M2.5 20c.6-3.5 2.6-5.5 5.5-5.5s4.9 2 5.5 5.5"/><path d="M14 15c.8-.3 1.6-.5 2.5-.5 2.9 0 4.9 2 5.5 5.5"/>',
    score: '<path d="M3.5 8h6M6.5 5v6"/><path d="M14.5 8h6"/><path d="M8 21l3-7 3 7M9 18.5h4"/>',
    cards: '<rect x="3" y="6" width="8" height="12" rx="1.5"/><rect x="13" y="6" width="8" height="12" rx="1.5"/><path d="M5.5 9l3 6M8.5 9l-3 6M15.5 9l3 6M18.5 9l-3 6"/>',
    flip: '<rect x="7" y="4" width="10" height="15" rx="1.5"/><path d="M3 10a9 9 0 0 1 3-4M21 14a9 9 0 0 1-3 4"/><path d="M3 6v4h4M21 18v-4h-4"/>',
    heartcard: '<rect x="5" y="2.5" width="14" height="19" rx="2"/><path d="M12 16.5s-3.5-2.1-3.5-4.7A2 2 0 0 1 12 10.6a2 2 0 0 1 3.5 1.2c0 2.6-3.5 4.7-3.5 4.7z"/><path d="M7.5 6.5h1.5"/>',
    addperson: '<circle cx="10" cy="8" r="4"/><path d="M2 21c1.5-4 4.5-6 8-6 1.6 0 3 .4 4.2 1.1"/><path d="M19 14v6M16 17h6"/>',
    hidden: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/><path d="M3 3l18 18"/>',
    ask: '<path d="M8.5 8.5a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1.2-1.5 2.3v.5"/><circle cx="12" cy="18.5" r=".6"/><circle cx="12" cy="12" r="10"/>',
    done: '<circle cx="12" cy="12" r="10"/><path d="M7 12.5l3.5 3.5L17 9"/>',
    crown: '<path d="M4 18h16M4 18l-1.2-9 5.2 4 4-7 4 7 5.2-4L20 18"/>',
  };

  // How-to-play steps for the "?" popup. Keep each step to a title and one or two short lines.
  const RULES = {
    imposter: [
      { icon: 'mask', title: 'One secret word', text: 'Everyone gets the same word. The imposter only gets a hint.' },
      { icon: 'eye', title: 'Peek in secret', text: 'Hold your card to see it. Don\u2019t let anyone look.' },
      { icon: 'chat', title: 'Give a clue', text: 'Take turns saying one thing about the word. 15 seconds per bro. Imposter: blend in!' },
      { icon: 'vote', title: 'Catch the faker', text: 'Tap a bro to vote. Everyone sees the votes. An imposter who gets away must still guess the word.' },
    ],
    charades: [
      { icon: 'hat', title: 'Fill the hat', text: 'Everyone adds a few secret words. Your team gets the other teams\u2019 words.' },
      { icon: 'team', title: 'Make teams', text: 'The host splits you into teams. The turn passes from bro to bro on its own.' },
      { icon: 'hand', title: 'Act it out', text: 'Only the actor sees the word. No talking! Your team shouts guesses.' },
      { icon: 'score', title: 'Score points', text: 'Got it = +1. Skip = \u22121. The team with the most points wins.' },
    ],
    hearts: [
      { icon: 'cards', title: 'Cards face down', text: 'One of them is the 3 of hearts.' },
      { icon: 'flip', title: 'Flip one', text: 'Take turns. On your turn, move cards around and tap one to flip it. Everyone sees your moves.' },
      { icon: 'heartcard', title: 'Find it, win', text: 'Whoever flips the 3 of hearts wins the round.' },
    ],
    whoami: [
      { icon: 'addperson', title: 'Add people', text: 'Everyone adds people: a name, a photo, or both.' },
      { icon: 'hidden', title: 'Who are you?', text: 'Each player gets a secret person. You see everyone\u2019s except your own.' },
      { icon: 'ask', title: 'Ask out loud', text: 'Ask yes-or-no questions to work out who you are.' },
      { icon: 'done', title: 'Guess it', text: 'Think you know? Tap \u201cI figured it out!\u201d to check.' },
    ],
    likely: [
      { icon: 'ask', title: 'One question', text: 'Everyone sees the same question: who\u2019s most likely to\u2026' },
      { icon: 'vote', title: 'Vote in secret', text: 'Tap the bro who fits. Nobody sees your pick until the clock runs out.' },
      { icon: 'score', title: 'The reveal', text: 'Votes pop up together. Most votes wins the title, and a tie counts for everyone tied. Only 2 bros? See if you agree.' },
      { icon: 'crown', title: 'Titles of the night', text: 'After the last round, titles go out from all the votes.' },
    ],
    gotcha: [
      { icon: 'hidden', title: 'Climb three rungs', text: 'Easy, then medium, then hard. One secret mission at a time, and only you can see it. First bro to land the hard one takes the night.' },
      { icon: 'chat', title: 'Just talk', text: 'Put the phone down and do it in normal conversation. Pulled it off? Tap Nailed it and move up a rung.' },
      { icon: 'eye', title: 'One accusation each', text: 'Think a bro is on a mission? Say out loud what you think it is. Right, and they are busted. Wrong, and you have burned your only shot.' },
      { icon: 'done', title: 'Being caught costs time', text: 'You never drop a rung \u2014 the mission just burns and you get another at the same level. The bro who caught you keeps their shot and earns a swap.' },
    ],
    scale: [
      { icon: 'hidden', title: 'A secret number', text: 'Everyone gets a different number from 1 to 100. Only you see yours.' },
      { icon: 'chat', title: 'Say it out loud', text: 'Answer the question at exactly your level \u2014 1 is tame, 100 is unhinged. Then type what you said so nobody forgets.' },
      { icon: 'score', title: 'Line everyone up', text: 'Put all the bros in order, lowest to highest, from what they said. In secret.' },
      { icon: 'crown', title: 'The reveal', text: 'The real order opens one by one. Spot on = 10, one place out = 5, everyone right = 15 more.' },
    ],
  };
  const DIR_ICONS = { back: 1, next: 1, prev: 1 };
  function icon(name, size, width) {
    return '<svg' + (DIR_ICONS[name] ? ' class="dir"' : '') + ' width="' + (size || 22) + '" height="' + (size || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (width || 2.6) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + '</svg>';
  }
  const PLAY = '<svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>';
  const PAUSE = '<svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';

  function player(id) {
    return state && state.room.players.find((p) => p.id === id);
  }
  // A player's character face (games). Callers always show the name next to it.
  const AVATAR_PX = { xs: 24, lg: 56, xl: 88 };
  function avatar(p, cls) {
    const size = AVATAR_PX[cls] || 36;
    if (!p) return '<span class="cface empty" style="width:' + size + 'px;height:' + size + 'px" aria-hidden="true"><b>?</b></span>';
    return face(p, size, state && p.id === state.me.id ? 'mine' : '');
  }
  function nameOf(id) {
    const p = player(id);
    if (!p) return T('Someone');
    return state && p.id === state.me.id ? T('You') : p.name;
  }
  function dis(cond) {
    return cond ? ' disabled' : '';
  }
  function teamOf(index) {
    return state.room.teams[index];
  }
  function teamStyle(t) {
    return 'background:' + t.color + ';color:' + t.ink;
  }
  function muteButton() {
    const m = Sound.isMuted();
    return '<button class="icon-btn square pop" data-act="mute" aria-label="' + (m ? T('Turn sound on') : T('Mute sound')) + '">' + icon(m ? 'muted' : 'sound', 20, 2.4) + '</button>';
  }
  function lobbyButton() {
    if (!state.me.isHost) return '';
    const sure = ui.confirm === 'lobby';
    return sure
      ? '<button class="mini yellow pop" data-act="toLobby">' + T('Sure? Tap again') + '</button>'
      : '<button class="icon-btn square pop" data-act="toLobby" aria-label="' + T('Back to lobby') + '">' + icon('home', 20, 2.4) + '</button>';
  }
  function offlineBar() {
    return session && !online ? '<div class="offline-bar">' + T('Reconnecting…') + '</div>' : '';
  }
  function waitingDots(text) {
    return '<div class="col center"><div class="dots" aria-hidden="true"><span></span><span></span><span></span></div><div class="display" style="font-size:22px">' + esc(text) + '</div></div>';
  }
  function helpButton(game) {
    return '<button class="help-btn pop" data-act="help" data-game="' + game + '" aria-label="' + T('How to play {game}', { game: esc(T(GAMES[game].name)) }) + '">?</button>';
  }
  function gameTag(game, text) {
    return '<span class="row" style="gap:10px;min-width:0"><span class="tag tilt-l" style="background:' + GAMES[game].color + '">' + esc(text) + '</span>' + helpButton(game) + '</span>';
  }
  function helpPopup() {
    const h = ui.help;
    const steps = h && RULES[h.game];
    if (!steps) return '';
    const g = GAMES[h.game];
    const i = Math.min(h.step, steps.length - 1);
    const s = steps[i];
    const last = i === steps.length - 1;
    return '<div class="overlay dim help-wrap" data-act="helpBackdrop" data-key="help-' + h.game + '">' +
      '<div class="help-card" role="dialog" aria-modal="true" aria-labelledby="help-title">' +
        '<div class="help-head" style="background:' + g.color + '">' +
          '<div><div class="label" style="font-size:12px">' + T('How to play') + '</div><div class="display" style="font-size:28px">' + esc(T(g.name)) + '</div></div>' +
          '<button class="icon-btn square pop" style="background:#fff" data-act="helpClose" aria-label="' + T('Close') + '">' + icon('close', 18, 3) + '</button>' +
        '</div>' +
        '<div class="help-body" data-key="hs' + i + '">' +
          '<div class="help-pic" style="background:' + g.color + '">' + icon(s.icon, 64, 2) + '<span>' + (i + 1) + '</span></div>' +
          '<div class="label" style="color:var(--muted)">' + T('Step {n} of {total}', { n: i + 1, total: steps.length }) + '</div>' +
          '<h2 class="display" id="help-title" style="font-size:32px;line-height:1.05">' + esc(T(s.title)) + '</h2>' +
          '<p class="help-text">' + esc(T(s.text)) + '</p>' +
        '</div>' +
        '<div class="help-foot">' +
          '<button class="help-arrow back pop" data-act="helpStep" data-d="-1" aria-label="' + T('Previous step') + '"' + dis(i === 0) + '>' + icon('prev', 26, 3) + '</button>' +
          '<div class="help-dots" aria-hidden="true">' + steps.map((_, k) => '<span class="' + (k === i ? 'on' : '') + '" style="' + (k < i ? 'background:' + g.color : '') + '"></span>').join('') + '</div>' +
          (last
            ? '<button class="help-done pop" data-act="helpClose">' + T('Got it!') + '</button>'
            : '<button class="help-arrow pop" data-act="helpStep" data-d="1" aria-label="' + T('Next step') + '">' + icon('next', 26, 3) + '</button>') +
        '</div>' +
      '</div>' +
    '</div>';
  }

  // ---------- characters ----------

  const CHARS = window.CHARACTERS || [];
  const CHAR_BY_ID = {};
  CHARS.forEach((c) => { CHAR_BY_ID[c.id] = c; });
  // Character pictures share one canvas (-96 -108 200 198). A crop shows part of it in a box.
  const CROP_HEAD = [-80, -90, 160, 160];
  const CROP_TILE = [-92, -108, 194, 180];
  const CROP_BIG = [-92, -104, 184, 181];
  function charImg(id, crop) {
    const [x, y, w, h] = crop || CROP_HEAD;
    const st = 'width:' + (20000 / w).toFixed(2) + '%;height:' + (19800 / h).toFixed(2) + '%;left:' + (-(x + 96) * 100 / w).toFixed(2) + '%;top:' + (-(y + 108) * 100 / h).toFixed(2) + '%';
    return '<img class="cimg" src="/characters/' + esc(id) + '.svg" alt="" draggable="false" style="' + st + '">';
  }
  // A round face. Always shown next to the player's name by the caller.
  function face(p, size, extra) {
    const c = p && CHAR_BY_ID[p.character];
    const s = 'width:' + size + 'px;height:' + size + 'px;background:' + (c ? c.bg : '#fff');
    return '<span class="cface' + (c ? '' : ' empty') + (extra ? ' ' + extra : '') + '" style="' + s + '" aria-hidden="true">' + (c ? charImg(c.id, CROP_HEAD) : '<b>?</b>') + '</span>';
  }
  // Who has this character (not me). Before joining, the list comes from the room info.
  function takenBy(charId) {
    if (session && state) return state.room.players.find((p) => p.character === charId && p.id !== state.me.id) || null;
    return (ui.roomTaken || []).find((t) => t.character === charId) || null;
  }
  const NAV_ICONS = {
    games: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="11" rx="5"/><path d="M8 10.500v4M6 12.500h4M16 12.500h.01"/></svg>',
    me: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4.500 20c1-4 4-5.500 7.500-5.500s6.500 1.500 7.500 5.500"/></svg>',
    down: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
  };

  // ---------- screens: before joining ----------

  // The crowd on the home screen moves. The animation lives in the SVG, and Chromium
  // does not pass prefers-reduced-motion through to an SVG loaded as an <img>, so the
  // page has to ask for the still one itself. The server serves it from the same file.
  function stillArt() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }

  function welcomeScreen() {
    return '<div class="screen welcome">' +
      '<div class="welcome-top"><h1 class="welcome-logo">Bros</h1><p>' + T('Your friends. Your phones. Game on.') + '</p></div>' +
      '<img class="welcome-art" src="/art/welcome-crew' + (stillArt() ? '-still' : '') + '.svg" alt="' + T('Five friends in a group hug, with Bro in the middle') + '">' +
      '<div class="welcome-go"><button class="cta cream big" data-act="toJoin">' + T('Let\u2019s play') + '</button></div>' +
    '</div>';
  }

  function joinScreen() {
    const ready = ui.code.length === 4;
    return '<div class="screen join">' +
      '<div class="join-art">' +
        '<button class="round-btn" data-act="welcome" aria-label="' + T('Back') + '">' + icon('back', 22, 3) + '</button>' +
        langButton() +
        '<img src="/art/bro-wave.svg" alt="' + T('Bro waving hello') + '">' +
      '</div>' +
      '<div class="join-body">' +
        '<h1 class="h-title">' + T('Hi Bro!') + '<br>' + T('Ready to play?') + '</h1>' +
        '<label for="code" class="join-q">' + T('Got a room code from a friend?') + '</label>' +
        '<input id="code" class="soft-field code" data-model="code" data-enter="goJoin" value="' + esc(ui.code) + '" maxlength="4" placeholder="' + T('BRO CODE') + '" dir="ltr" inputmode="numeric" pattern="[0-9]*" autocomplete="off" spellcheck="false">' +
        '<div class="grow"></div>' +
        '<button class="cta" data-act="goJoin"' + dis(!ready || ui.busy) + '>' + (ui.busy ? T('One sec…') : T('Join my friends')) + '</button>' +
        '<button class="cta ghost" data-act="create"' + dis(ui.busy) + '>' + T('Start a new room') + '</button>' +
      '</div>' +
    '</div>';
  }

  function loadingScreen() {
    return '<div class="screen center">' + offlineBar() + '<div class="grow"></div>' + waitingDots(T('Getting your seat…')) + '<div class="grow"></div></div>';
  }

  // ---------- pick your look ----------

  function pickScreen() {
    const joined = !!(session && state);
    const mine = joined ? state.me.character : null;
    // With no cap on the room, a big enough crowd takes all 21. Greying every tile out
    // would leave the next bro with nothing to tap, so once they are gone the grid
    // opens up again and two bros may wear the same face. Names are always on show,
    // which is what the one-character rule was protecting in the first place.
    const spare = CHARS.some((c) => !takenBy(c.id));
    const gone = (id) => spare && takenBy(id);
    let sel = ui.pickSel && CHAR_BY_ID[ui.pickSel] && !gone(ui.pickSel) ? ui.pickSel : null;
    if (!sel) sel = mine || (CHARS.find((c) => !gone(c.id)) || CHARS[0] || {}).id || null;
    ui.pickSel = sel;
    const c = CHAR_BY_ID[sel];
    const firstTime = joined && !mine;
    const sureLeave = ui.confirm === 'leave';
    const back = !joined
      ? '<button class="square-btn" data-act="pickBack" aria-label="' + T('Back') + '">' + icon('back', 22, 3) + '</button>'
      : firstTime
      ? (sureLeave
        ? '<button class="mini-pill" data-act="leave">' + T('Leave? Tap again') + '</button>'
        : '<button class="square-btn" data-act="leave" aria-label="' + T('Leave room') + '">' + icon('back', 22, 3) + '</button>')
      : '<button class="square-btn" data-act="pickClose" aria-label="' + T('Back') + '">' + icon('back', 22, 3) + '</button>';
    const tiles = CHARS.map((ch) => {
      const holder = gone(ch.id);
      if (holder) {
        return '<div class="ptile taken" data-key="t' + ch.id + '"><div class="pbox">' + charImg(ch.id, CROP_TILE) + '</div><span class="plabel"><b>' + T('{name} has it', { name: '<bdi>' + esc(holder.name) + '</bdi>' }) + '</b></span></div>';
      }
      const on = ch.id === sel;
      return '<div class="ptile" data-key="t' + ch.id + '"><button class="pbox' + (on ? ' on' : '') + '" style="background:' + ch.bg + '" data-act="pickSel" data-id="' + ch.id + '" aria-pressed="' + on + '" aria-label="' + esc(T(ch.name)) + '">' + charImg(ch.id, CROP_TILE) + '</button><span class="plabel">' + esc(T(ch.short)) + '</span></div>';
    }).join('');
    return '<div class="screen pick">' + offlineBar() +
      '<div class="pick-top">' +
        '<div class="pick-head">' + back + '<h1 class="h-title">' + T('Pick your look') + '</h1></div>' +
        (c
          ? '<div class="pick-preview" data-key="pv' + c.id + '">' +
              '<div class="pick-big">' + charImg(c.id, CROP_BIG) + '</div>' +
              '<div class="pick-text"><p class="pick-name">' + esc(T(c.name)) + '</p><p class="pick-line">' + esc(T(c.line)) + '</p>' +
              '<label for="name" class="sr">' + T('Your name') + '</label>' +
              '<span class="name-pill"><input id="name" data-model="name" data-enter="pickDone" value="' + esc(ui.name) + '" maxlength="14" placeholder="' + T('Your name') + '" autocomplete="nickname" spellcheck="false">' + icon('edit', 18, 2.6) + '</span></div>' +
            '</div>'
          : '<div class="pick-preview"><p class="pick-line">' + T('Everyone\u2019s taken!') + '</p></div>') +
      '</div>' +
      '<div class="pick-list" tabindex="0" role="region" aria-label="' + T('All characters, scroll for more') + '"><div class="pick-grid">' + tiles + '</div></div>' +
      '<div class="pick-foot">' +
        '<span class="scroll-tag">' + T('{n} bros, scroll', { n: CHARS.length }) + NAV_ICONS.down + '</span>' +
        '<button class="cta" data-act="pickDone"' + dis(!sel || ui.busy || ui.pickLost || !ui.name.trim()) + '>' + (ui.pickLost ? T('Pick another one') : !ui.name.trim() ? T('Write your name') : ui.busy ? T('One sec…') : T('That\u2019s me')) + '</button>' +
      '</div>' +
    '</div>';
  }

  // ---------- lobby ----------

  function startCheck() {
    const r = state.room;
    const n = r.players.length;
    if (r.game === 'imposter') {
      const need = 3 - n;
      if (need > 0) return { ok: false, hint: T('Need {more} to start', { more: plural(need, 'more bro') }) };
      return { ok: true, hint: T('{bros} ready · {imps}', { bros: plural(n, 'bro'), imps: plural(Math.min(r.settings.imposters, r.settings.maxImposters), 'imposter') }) };
    }
    if (r.game === 'hearts') {
      if (n < 2) return { ok: false, hint: T('Need 1 more bro to start') };
      const cards = r.settings.deck === 'full' ? r.settings.decks * 51 + 1 : n;
      return { ok: true, hint: T('{bros} · {n} cards · {table}', { bros: plural(n, 'bro'), n: cards, table: r.settings.table === 'messy' ? T('messy pile') : T('rows') }) };
    }
    if (r.game === 'likely') {
      if (n < 2) return { ok: false, hint: T('Need 1 more bro to start') };
      return { ok: true, hint: T('{bros} \u00B7 {n} rounds \u00B7 {cat}', { bros: plural(n, 'bro'), n: r.settings.likelyRounds, cat: esc(T(r.settings.likelyCat)) }) };
    }
    if (r.game === 'gotcha') {
      const need = 3 - n;
      if (need > 0) return { ok: false, hint: T('Need {more} to start', { more: plural(need, 'more bro') }) };
      return { ok: true, hint: T('{bros} \u00B7 easy \u2192 medium \u2192 hard \u00B7 {n}', {
        bros: plural(n, 'bro'), n: plural(r.settings.gotchaTokens, 'accusation'),
      }) };
    }
    if (r.game === 'scale') {
      const need = 3 - n;
      if (need > 0) return { ok: false, hint: T('Need {more} to start', { more: plural(need, 'more bro') }) };
      if (r.settings.scaleMax === 10 && n > 10) return { ok: false, hint: T('Too many bros for 1\u201310. Switch to 1\u2013100.') };
      const cats = r.settings.scaleCats || [];
      return { ok: true, hint: T('{bros} \u00B7 1\u2013{max} \u00B7 {cat}', {
        bros: plural(n, 'bro'), max: r.settings.scaleMax,
        cat: cats.length ? cats.map((c) => esc(T(c))).join(', ') : T('everything'),
      }) };
    }
    if (r.game === 'whoami') {
      if (n < 2) return { ok: false, hint: T('Need 1 more bro to start') };
      const missing = n - r.poolCount;
      if (missing > 0) return { ok: false, hint: missing === 1 ? T('Add 1 more person to the pool') : T('Add {n} more people to the pool', { n: missing }) };
      return { ok: true, hint: T('{bros} · {n} people in the pool', { bros: plural(n, 'bro'), n: r.poolCount }) };
    }
    const unassigned = r.players.filter((p) => p.team == null || p.team >= r.teams.length).length;
    if (unassigned) return { ok: false, hint: T('{bros} still need a team', { bros: plural(unassigned, 'bro') }) };
    const small = r.teams.find((t) => t.members.length < (n >= 4 ? 2 : 1));
    if (small) return { ok: false, hint: T(n >= 4 ? '{team} needs at least 2 bros' : '{team} needs a bro', { team: teamName(small) }) };
    const fill = Math.max(0, n * r.wordsPerPlayer - r.hatCount);
    return { ok: true, hint: T('{bros} · {n} teams · {words}', { bros: plural(n, 'bro'), n: r.teams.length, words: plural(r.hatCount, 'word') }) + (fill ? T(' + extras') : '') };
  }

  function wordBox() {
    const r = state.room;
    // No cap: write as many as you like. The number next to the label is a count,
    // not a quota, and five is only the point at which we stop nudging.
    const n = r.myWords.length;
    const suggested = r.wordsPerPlayer;
    return '<section class="word-box">' +
      '<div class="row between"><label for="word" class="display" style="font-size:21px">' + T('Drop words in the hat') + '</label>' +
        '<span style="font-weight:900;font-size:14px">' + (n < suggested ? n + ' / ' + suggested : plural(n, 'word')) + '</span></div>' +
      '<div class="row">' +
        '<input id="word" class="field" data-model="word" data-enter="addWord" value="' + esc(ui.word) + '" maxlength="30" placeholder="' + T('e.g. Penguin') + '" autocomplete="off">' +
        '<button class="icon-btn square pop" style="width:48px;height:48px;background:var(--yellow)" data-act="addWord" aria-label="' + T('Add word') + '"' + dis(!ui.word.trim()) + '>' + icon('plus', 22, 3) + '</button>' +
      '</div>' +
      (n ? '<div class="row wrap" style="gap:6px">' + r.myWords.map((w) =>
        '<span class="word-chip popin" data-key="' + esc(w.id) + '">' + esc(w.text) + '<button data-act="removeWord" data-id="' + esc(w.id) + '" aria-label="' + T('Remove {name}', { name: esc(w.text) }) + '">×</button></span>'
      ).join('') + '</div>' : '<div class="small">' + T('Only you can see your words.') + '</div>') +
      '<div class="small">' + T('Five each is plenty, but put in as many as you like. Your team never gets its own words, and the hat tops itself up, so the game runs until you call it.') + '</div>' +
    '</section>';
  }

  function peopleBox() {
    const r = state.room;
    const full = r.myPeople.length >= r.peoplePerPlayer;
    const canAdd = !full && !ui.sending && (ui.person.trim() || ui.personImage);
    return '<section class="people-box">' +
      '<div class="row between"><label for="person" class="display" style="font-size:21px">' + T('Add people to guess') + '</label><span style="font-weight:900;font-size:14px">' + r.myPeople.length + ' / ' + r.peoplePerPlayer + '</span></div>' +
      '<div class="small">' + T('Celebs, friends, characters. A name, a photo, or both. You\u2019ll never get your own.') + '</div>' +
      '<div class="row">' +
        '<label class="photo-pick pop" aria-label="' + (ui.personImage ? T('Change photo') : T('Add a photo')) + '">' +
          (ui.personImage ? '<img src="' + esc(ui.personImage) + '" alt="">' : icon('camera', 24, 2.2)) +
          '<input type="file" accept="image/*" data-file="photo"' + dis(full) + '>' +
        '</label>' +
        '<input id="person" class="field" data-model="person" data-enter="addPerson" value="' + esc(ui.person) + '" maxlength="24" placeholder="' + (full ? T('That\'s your 5!') : ui.personImage ? T('Name (optional)') : T('e.g. Rihanna')) + '" autocomplete="off"' + dis(full) + '>' +
        '<button class="icon-btn square pop" style="width:48px;height:48px;background:var(--yellow)" data-act="addPerson" aria-label="' + T('Add person') + '"' + dis(!canAdd) + '>' + (ui.sending ? '…' : icon('plus', 22, 3)) + '</button>' +
      '</div>' +
      (r.myPeople.length ? '<div class="row wrap" style="gap:6px">' + r.myPeople.map((e) =>
        '<span class="person-chip popin" data-key="' + esc(e.id) + '">' +
          (e.hasImage ? '<img class="thumb" src="' + esc(imgUrl(e.id)) + '" alt="">' : '<span class="thumb">' + esc((e.name || '?').charAt(0).toUpperCase()) + '</span>') +
          '<span class="nm">' + esc(e.name || T('Photo')) + '</span>' +
          '<button data-act="removePerson" data-id="' + esc(e.id) + '" aria-label="' + T('Remove {name}', { name: esc(e.name || T('photo')) }) + '">×</button></span>'
      ).join('') + '</div>' : '<div class="small">' + T('Only you can see who you added.') + '</div>') +
    '</section>';
  }

  function lobbySettings() {
    const r = state.room;
    const host = state.me.isHost;
    if (r.game === 'imposter') {
      if (!host) return '';
      return '<section class="card flat row between" style="padding:12px 14px">' +
        '<div><div style="font-weight:900;font-size:16px">' + T('Imposters') + '</div><div class="muted" style="font-size:13px">' + T('How many liars per round') + '</div></div>' +
        '<div class="stepper"><button class="pop" data-act="imposters" data-d="-1" aria-label="' + T('Fewer imposters') + '"' + dis(r.settings.imposters <= 1) + '>−</button><span class="num">' + r.settings.imposters + '</span><button class="pop" data-act="imposters" data-d="1" aria-label="' + T('More imposters') + '"' + dis(r.settings.imposters >= 3) + '>+</button></div>' +
      '</section>' +
      (r.settings.imposters > r.settings.maxImposters ? '<div class="small">' + T('With {n} bros there will be {imps}.', { n: r.players.length, imps: plural(r.settings.maxImposters, 'imposter') }) + '</div>' : '');
    }
    if (r.game === 'hearts') {
      const st = r.settings;
      const full = st.deck === 'full';
      const seg = (act, attr, opts, cur) => '<div class="seg">' + opts.map((o) => '<button class="' + (cur === o[0] ? 'on' : '') + '" data-act="' + act + '" data-' + attr + '="' + o[0] + '">' + o[1] + '</button>').join('') + '</div>';
      const pill = (t) => '<span class="pill">' + t + '</span>';
      return '<section class="card flat col" style="padding:12px 14px;gap:10px">' +
        '<div class="row between"><span style="font-weight:900;font-size:16px">' + T('Table') + '</span>' +
          (host ? seg('table', 'table', [['messy', T('Messy pile')], ['ordered', T('Ordered')]], st.table) : pill(st.table === 'messy' ? T('Messy pile') : T('Ordered rows'))) + '</div>' +
        '<div class="row between"><span style="font-weight:900;font-size:16px">' + T('Cards') + '</span>' +
          (host ? seg('deck', 'deck', [['perPlayer', T('1 per bro')], ['full', T('Full decks')]], st.deck) : pill(full ? plural(st.decks, 'deck') : T('1 per bro'))) + '</div>' +
        (full && host
          ? '<div class="row between"><span style="font-weight:900;font-size:16px">' + T('Decks') + ' <span class="muted" style="font-size:13px">· ' + T('{n} cards', { n: st.decks * 51 + 1 }) + '</span></span>' +
              '<div class="stepper"><button class="pop" data-act="decks" data-d="-1" aria-label="' + T('One deck less') + '"' + dis(st.decks <= 1) + '>−</button><span class="num">' + st.decks + '</span><button class="pop" data-act="decks" data-d="1" aria-label="' + T('One deck more') + '"' + dis(st.decks >= 4) + '>+</button></div></div>'
          : '') +
        '<div class="muted" style="font-size:13px">' + (full
          ? T('Only one 3 of hearts hides in the whole pile. More decks, longer game.')
          : T('One card per bro, one is the 3 of hearts. Quick and wild.')) + '</div>' +
      '</section>';
    }
    if (r.game === 'likely') {
      const st = r.settings;
      if (!host) {
        return '<section class="card flat col" style="padding:12px 14px;gap:6px">' +
          '<span class="set-name">' + T('Most Likely To') + '</span>' +
          '<span class="set-sub">' + T('{n} rounds \u00B7 {cat} \u00B7 {s}s to vote', { n: st.likelyRounds, cat: esc(T(st.likelyCat)), s: st.likelySeconds }) + '</span>' +
        '</section>';
      }
      const seg = (act, attr, opts, cur) => '<div class="seg">' + opts.map((o) =>
        '<button class="' + (cur === o[0] ? 'on' : '') + '" data-act="' + act + '" data-' + attr + '="' + o[0] + '">' + o[1] + '</button>').join('') + '</div>';
      const cat = LIKELY_CATS.find((c) => c[0] === st.likelyCat);
      const duo = r.players.length === 2; // the server always allows self-votes then
      const selfOn = duo || !!st.likelySelf;
      return '<section class="card flat col" style="padding:12px 14px;gap:12px">' +
          '<div class="set-row stack"><span class="set-name">' + T('Rounds') + '<span class="set-sub">' + T('Questions for the whole night') + '</span></span>' +
            seg('likelyRounds', 'rounds', LIKELY_ROUND_CHOICES.map((n) => [String(n), String(n)]), String(st.likelyRounds)) + '</div>' +
          '<div class="set-row stack"><span class="set-name">' + T('Time to vote') + '<span class="set-sub">' + T('The reveal jumps in once everyone is in') + '</span></span>' +
            seg('likelySeconds', 'seconds', LIKELY_SECOND_CHOICES.map((n) => [String(n), n + 's']), String(st.likelySeconds)) + '</div>' +
        '</section>' +
        '<section class="card flat col" style="padding:12px 14px;gap:8px">' +
          '<span class="set-name">' + T('Questions') + '<span class="set-sub">' + (cat ? T(cat[1]) : '') + '</span></span>' +
          '<div class="cat-wrap">' + LIKELY_CATS.map((c) => {
            const on = st.likelyCat === c[0];
            // 18+ wears a red badge and is never in the default mix: the host picks it.
            const style = c[0] === '18+'
              ? ' style="border:3px solid var(--heart);' + (on ? 'background:var(--heart);color:#fff' : 'color:var(--heart)') + '"'
              : '';
            return '<button class="cat' + (on ? ' on' : '') + '" data-act="likelyCat" data-cat="' + esc(c[0]) + '"' + style + '>' + esc(T(c[0])) + '</button>';
          }).join('') + '</div>' +
        '</section>' +
        '<section class="card flat col" style="padding:12px 14px;gap:12px">' +
          '<div class="set-row"><span class="set-name">' + T('Vote for yourself') + '<span class="set-sub">' + T(duo ? 'Always on with 2 bros' : 'Let a bro pick their own name') + '</span></span>' +
            '<button class="toggle' + (selfOn ? ' on' : '') + '" data-act="likelySelf" role="switch" aria-checked="' + selfOn + '"' + dis(duo) + ' aria-label="' + T('Vote for yourself') + '"><i></i></button></div>' +
          '<div class="set-row"><span class="set-name">' + T('Show who voted') + '<span class="set-sub">' + T('Names under each bro at the reveal') + '</span></span>' +
            '<button class="toggle' + (st.likelyVoters ? ' on' : '') + '" data-act="likelyVoters" role="switch" aria-checked="' + !!st.likelyVoters + '" aria-label="' + T('Show who voted') + '"><i></i></button></div>' +
        '</section>';
    }
    if (r.game === 'gotcha') {
      const st = r.settings;
      if (!host) {
        return '<section class="card flat col" style="padding:12px 14px;gap:6px">' +
          '<span class="set-name">' + T('Don\u2019t Get Got') + '</span>' +
          '<span class="set-sub">' + T('Easy, then medium, then hard. First bro through all three wins.') + '</span>' +
        '</section>';
      }
      const seg = (act, attr, opts, cur) => '<div class="seg">' + opts.map((o) =>
        '<button class="' + (cur === o[0] ? 'on' : '') + '" data-act="' + act + '" data-' + attr + '="' + o[0] + '">' + o[1] + '</button>').join('') + '</div>';
      return '<section class="card flat col" style="padding:12px 14px;gap:12px">' +
          '<div class="set-row stack"><span class="set-name">' + T('Accusations each') + '<span class="set-sub">' + T('One shot for the whole night, burned only if you call it wrong') + '</span></span>' +
            seg('gotchaTokens', 'n', GOTCHA_TOKEN_CHOICES.map((n) => [String(n), String(n)]), String(st.gotchaTokens)) + '</div>' +
          (r.players.length > 7 && st.gotchaTokens === 1
            ? '<div class="small">' + T('With a big room, 2 keeps everyone in it.') + '</div>' : '') +
          '<div class="set-row stack"><span class="set-name">' + T('Free swaps') + '<span class="set-sub">' + T('For a mission this room cannot host') + '</span></span>' +
            seg('gotchaRerolls', 'n', GOTCHA_REROLL_CHOICES.map((n) => [String(n), String(n)]), String(st.gotchaRerolls)) + '</div>' +
          '<div class="set-row stack"><span class="set-name">' + T('After being caught') + '<span class="set-sub">' + T('A wait makes a catch really cost something') + '</span></span>' +
            seg('gotchaCooldown', 'n', GOTCHA_COOLDOWNS.map((c) => [String(c[0]), T(c[1])]), String(st.gotchaCooldown)) + '</div>' +
        '</section>' +
        '<section class="card flat col" style="padding:12px 14px;gap:12px">' +
          '<div class="set-row"><span class="set-name">' + T('Tell the room straight away') + '<span class="set-sub">' + T('Off means every mission is saved for the end') + '</span></span>' +
            '<button class="toggle' + (st.gotchaRevealNow ? ' on' : '') + '" data-act="gotchaReveal" role="switch" aria-checked="' + !!st.gotchaRevealNow + '" aria-label="' + T('Tell the room straight away') + '"><i></i></button></div>' +
          '<div class="set-row"><span class="set-name">' + T('Last stand') + '<span class="set-sub">' + T('When the first bro reaches hard, anyone out of accusations gets one back') + '</span></span>' +
            '<button class="toggle' + (st.gotchaFinalRefresh ? ' on' : '') + '" data-act="gotchaRefresh" role="switch" aria-checked="' + !!st.gotchaFinalRefresh + '" aria-label="' + T('Last stand') + '"><i></i></button></div>' +
        '</section>';
    }
    if (r.game === 'scale') {
      const st = r.settings;
      const cats = st.scaleCats || [];
      if (!host) {
        return '<section class="card flat col" style="padding:12px 14px;gap:6px">' +
          '<span class="set-name">' + T('Number Scale') + '</span>' +
          '<span class="set-sub">' + T('Secret numbers from 1 to {max}. Say your answer, then line everyone up.', { max: st.scaleMax }) + '</span>' +
        '</section>';
      }
      const tooMany = st.scaleMax === 10 && r.players.length > 10;
      const seg = (act, attr, opts, cur) => '<div class="seg">' + opts.map((o) =>
        '<button class="' + (cur === o[0] ? 'on' : '') + '" data-act="' + act + '" data-' + attr + '="' + o[0] + '">' + o[1] + '</button>').join('') + '</div>';
      return '<section class="card flat col" style="padding:12px 14px;gap:12px">' +
          '<div class="set-row stack"><span class="set-name">' + T('The scale') + '<span class="set-sub">' + T('1\u2013100 leaves room to be subtle. 1\u201310 is blunt and fast.') + '</span></span>' +
            seg('scaleMax', 'max', [['100', '1\u2013100'], ['10', '1\u201310']], String(st.scaleMax)) + '</div>' +
          (tooMany ? '<div class="small" style="color:var(--heart);font-weight:800">' + T('1\u201310 only holds 10 bros. Switch to 1\u2013100.') + '</div>' : '') +
        '</section>' +
        '<section class="card flat col" style="padding:12px 14px;gap:8px">' +
          '<span class="set-name">' + T('Questions') + '<span class="set-sub">' + T('Pick none and you get all of them') + '</span></span>' +
          '<div class="cat-wrap">' + SCALE_CATS.map((c) =>
            '<button class="cat' + (cats.includes(c) ? ' on' : '') + '" data-act="scaleCat" data-cat="' + esc(c) + '">' + esc(T(c)) + '</button>').join('') + '</div>' +
        '</section>' +
        '<section class="card flat col" style="padding:12px 14px;gap:12px">' +
          '<div class="set-row"><span class="set-name">' + T('Keep score') + '<span class="set-sub">' + T('Off is just the reveal, no points') + '</span></span>' +
            '<button class="toggle' + (st.scaleScoring ? ' on' : '') + '" data-act="scaleScoring" role="switch" aria-checked="' + !!st.scaleScoring + '" aria-label="' + T('Keep score') + '"><i></i></button></div>' +
        '</section>';
    }
    if (r.game === 'whoami') {
      return peopleBox() +
        '<div class="row between card flat" style="padding:8px 14px;background:var(--yellow)"><span style="font-weight:900">' + T('People in the pool') + '</span><span class="display" style="font-size:28px">' + r.poolCount + '</span></div>';
    }
    const mine = r.players.find((p) => p.id === state.me.id);
    const myTeam = mine && mine.team != null ? teamOf(mine.team) : null;
    const teamCards = r.teams.map((t) =>
      '<div class="team-mini" style="' + teamStyle(t) + '"><b>' + esc(teamName(t)) + '</b><span class="small">' + (t.members.length ? t.members.map((id) => esc(nameOf(id))).join(', ') : T('No one yet')) + '</span></div>'
    ).join('');
    return (host
      ? '<section class="card flat col" style="padding:12px">' +
          '<div class="row between"><span style="font-weight:900;font-size:16px">' + T('Teams') + '</span><button class="mini yellow pop" data-act="openTeams">' + icon('edit', 16) + T('Edit teams') + '</button></div>' +
          '<div class="grid2" style="gap:8px">' + teamCards + '</div>' +
          '<div class="row between"><span style="font-weight:900;font-size:14px">' + T('Seconds per turn') + '</span><div class="seg">' + TURN_CHOICES.map((s) =>
            '<button class="' + (r.settings.turnSeconds === s ? 'on' : '') + '" data-act="seconds" data-s="' + s + '">' + s + '</button>'
          ).join('') + '</div></div>' +
        '</section>'
      : (myTeam
        ? '<div class="row wrap" style="font-weight:900;font-size:15px">' + T('You\'re on {team}', { team: '<span class="tag tilt-l" style="' + teamStyle(myTeam) + ';box-shadow:none;font-size:17px">' + esc(teamName(myTeam)) + '</span>' }) +
            (myTeam.members.length > 1 ? T('with {names}', { names: myTeam.members.filter((id) => id !== state.me.id).map((id) => esc(nameOf(id))).join(' & ') }) : '') + '</div>'
        : '<div class="small">' + T('The host is putting you on a team…') + '</div>')) +
      wordBox() +
      '<div class="row between card flat" style="padding:8px 14px;background:var(--yellow)"><span style="font-weight:900">' + T('Words in the hat') + '</span><span class="display" style="font-size:28px">' + r.hatCount + '</span></div>';
  }

  // Game card pictures from the design handoff (games/*.svg), inline so their Grandstander lettering renders.
  const GAME_ART = {
    "imposter": "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 164 150\"><g transform=\"translate(7 4) scale(.915)\"><g transform=\"translate(34 80) rotate(-12)\"><rect x=\"-26\" y=\"-35\" width=\"52\" height=\"70\" rx=\"10\" fill=\"#fff\" stroke=\"#2E211E\" stroke-width=\"4.500\"/><g transform=\"translate(0 0) scale(0.62) rotate(0)\"><path d=\"M-22 -20 Q0 -32 22 -20 L0 34Z\" fill=\"#FFD24A\" stroke=\"#2E211E\" stroke-width=\"5\" stroke-linejoin=\"round\"/><path d=\"M-26 -20 Q0 -36 26 -20 L23 -10 Q0 -24 -23 -10Z\" fill=\"#D9822B\" stroke=\"#2E211E\" stroke-width=\"4.5\" stroke-linejoin=\"round\"/><circle cx=\"-5\" cy=\"-4\" r=\"5.5\" fill=\"#E8394A\"/><circle cx=\"8\" cy=\"-1\" r=\"4.5\" fill=\"#E8394A\"/><circle cx=\"0\" cy=\"13\" r=\"4.5\" fill=\"#E8394A\"/></g></g><g transform=\"translate(130 80) rotate(12)\"><rect x=\"-26\" y=\"-35\" width=\"52\" height=\"70\" rx=\"10\" fill=\"#fff\" stroke=\"#2E211E\" stroke-width=\"4.500\"/><g transform=\"translate(0 0) scale(0.62) rotate(0)\"><path d=\"M-22 -20 Q0 -32 22 -20 L0 34Z\" fill=\"#FFD24A\" stroke=\"#2E211E\" stroke-width=\"5\" stroke-linejoin=\"round\"/><path d=\"M-26 -20 Q0 -36 26 -20 L23 -10 Q0 -24 -23 -10Z\" fill=\"#D9822B\" stroke=\"#2E211E\" stroke-width=\"4.5\" stroke-linejoin=\"round\"/><circle cx=\"-5\" cy=\"-4\" r=\"5.5\" fill=\"#E8394A\"/><circle cx=\"8\" cy=\"-1\" r=\"4.5\" fill=\"#E8394A\"/><circle cx=\"0\" cy=\"13\" r=\"4.5\" fill=\"#E8394A\"/></g></g><g transform=\"translate(82 58) rotate(0)\"><rect x=\"-26\" y=\"-35\" width=\"52\" height=\"70\" rx=\"10\" fill=\"#fff\" stroke=\"#2E211E\" stroke-width=\"4.500\"/><g transform=\"translate(0 0) scale(0.62) rotate(0)\"><path d=\"M-22 -20 Q0 -32 22 -20 L0 34Z\" fill=\"#FFD24A\" stroke=\"#2E211E\" stroke-width=\"5\" stroke-linejoin=\"round\"/><path d=\"M-26 -20 Q0 -36 26 -20 L23 -10 Q0 -24 -23 -10Z\" fill=\"#D9822B\" stroke=\"#2E211E\" stroke-width=\"4.5\" stroke-linejoin=\"round\"/><circle cx=\"-5\" cy=\"-4\" r=\"5.5\" fill=\"#E8394A\"/><circle cx=\"8\" cy=\"-1\" r=\"4.5\" fill=\"#E8394A\"/><circle cx=\"0\" cy=\"13\" r=\"4.5\" fill=\"#E8394A\"/></g></g><g transform=\"translate(82 98) scale(1.02)\"><g transform=\"translate(0 0) rotate(-5)\"><rect x=\"-26\" y=\"-35\" width=\"52\" height=\"70\" rx=\"10\" fill=\"#F2614C\" stroke=\"#2E211E\" stroke-width=\"4.500\"/><text x=\"0\" y=\"17\" text-anchor=\"middle\" font-family=\"Grandstander, Rubik, sans-serif\" font-weight=\"900\" font-size=\"50\" fill=\"#fff\">?</text></g></g></g></svg>",
    "charades": "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 164 150\"><path d=\"M52 16 H112 Q124 16 124 28 V48 Q124 60 112 60 H90 L80 72 L76 60 H52 Q40 60 40 48 V28 Q40 16 52 16Z\" fill=\"#fff\" stroke=\"#2E211E\" stroke-width=\"4.5\" stroke-linejoin=\"round\"/><text x=\"82\" y=\"49\" text-anchor=\"middle\" font-family=\"Grandstander, Rubik, sans-serif\" font-weight=\"900\" font-size=\"31\" fill=\"#2E211E\">BLA</text><path d=\"M46 68L118 10\" fill=\"none\" stroke=\"#2E211E\" stroke-width=\"13\" stroke-linecap=\"round\" stroke-linejoin=\"round\" /><path d=\"M46 68L118 10\" fill=\"none\" stroke=\"#F2614C\" stroke-width=\"6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" /><g transform=\"translate(38 104) scale(1 1) rotate(-14)\"><path d=\"M-9 -4L-15 -25M-2 -8L-4 -31M6 -8L8 -29M13 -2L20 -20M-12 8L-25 -1\" fill=\"none\" stroke=\"#2E211E\" stroke-width=\"19\" stroke-linecap=\"round\" stroke-linejoin=\"round\" /><circle cx=\"1\" cy=\"6\" r=\"20\" fill=\"#2E211E\"/><path d=\"M-9 -4L-15 -25M-2 -8L-4 -31M6 -8L8 -29M13 -2L20 -20M-12 8L-25 -1\" fill=\"none\" stroke=\"#fff\" stroke-width=\"10.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" /><circle cx=\"1\" cy=\"6\" r=\"15.5\" fill=\"#fff\"/><path d=\"M-15 19 H17 V34 H-15Z\" fill=\"#F2614C\" stroke=\"#2E211E\" stroke-width=\"4.5\" stroke-linejoin=\"round\"/><path d=\"M-5 4v8M2 3v9M9 4v8\" fill=\"none\" stroke=\"#2E211E\" stroke-width=\"2.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" /></g><g transform=\"translate(126 104) scale(-1 1) rotate(-14)\"><path d=\"M-9 -4L-15 -25M-2 -8L-4 -31M6 -8L8 -29M13 -2L20 -20M-12 8L-25 -1\" fill=\"none\" stroke=\"#2E211E\" stroke-width=\"19\" stroke-linecap=\"round\" stroke-linejoin=\"round\" /><circle cx=\"1\" cy=\"6\" r=\"20\" fill=\"#2E211E\"/><path d=\"M-9 -4L-15 -25M-2 -8L-4 -31M6 -8L8 -29M13 -2L20 -20M-12 8L-25 -1\" fill=\"none\" stroke=\"#fff\" stroke-width=\"10.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" /><circle cx=\"1\" cy=\"6\" r=\"15.5\" fill=\"#fff\"/><path d=\"M-15 19 H17 V34 H-15Z\" fill=\"#F2614C\" stroke=\"#2E211E\" stroke-width=\"4.5\" stroke-linejoin=\"round\"/><path d=\"M-5 4v8M2 3v9M9 4v8\" fill=\"none\" stroke=\"#2E211E\" stroke-width=\"2.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" /></g><path d=\"M8 76L2 70M6 92H-1M156 76L162 70M158 92H165M82 94V84M70 98L64 91M94 98L100 91\" fill=\"none\" stroke=\"#fff\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" /></svg>",
    "hearts": "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 164 150\"><g transform=\"translate(42 84) rotate(-24)\"><rect x=\"-26\" y=\"-35\" width=\"52\" height=\"70\" rx=\"10\" fill=\"#9C90EE\" stroke=\"#2E211E\" stroke-width=\"4.500\"/><rect x=\"-18\" y=\"-27\" width=\"36\" height=\"54\" rx=\"6\" fill=\"none\" stroke=\"#2E211E\" stroke-width=\"2.500\"/><path d=\"M0 14 C-22 -2 -17 -17 -8 -17 Q-2 -17 0 -10 Q2 -17 8 -17 C17 -17 22 -2 0 14Z\" transform=\"scale(.6)\" fill=\"#2E211E\"/></g><g transform=\"translate(122 84) rotate(24)\"><rect x=\"-26\" y=\"-35\" width=\"52\" height=\"70\" rx=\"10\" fill=\"#4A97E8\" stroke=\"#2E211E\" stroke-width=\"4.500\"/><rect x=\"-18\" y=\"-27\" width=\"36\" height=\"54\" rx=\"6\" fill=\"none\" stroke=\"#2E211E\" stroke-width=\"2.500\"/><path d=\"M0 14 C-22 -2 -17 -17 -8 -17 Q-2 -17 0 -10 Q2 -17 8 -17 C17 -17 22 -2 0 14Z\" transform=\"scale(.6)\" fill=\"#2E211E\"/></g><g transform=\"translate(82 74) scale(1.3)\"><g transform=\"translate(0 0) rotate(0)\"><rect x=\"-26\" y=\"-35\" width=\"52\" height=\"70\" rx=\"10\" fill=\"#fff\" stroke=\"#2E211E\" stroke-width=\"4.500\"/><text x=\"-15\" y=\"-15\" text-anchor=\"middle\" font-family=\"Grandstander, Rubik, sans-serif\" font-weight=\"900\" font-size=\"18\" fill=\"#2E211E\">3</text><path d=\"M0 14 C-22 -2 -17 -17 -8 -17 Q-2 -17 0 -10 Q2 -17 8 -17 C17 -17 22 -2 0 14Z\" transform=\"translate(3 -20) scale(.52)\" fill=\"#E8394A\"/><path d=\"M0 14 C-22 -2 -17 -17 -8 -17 Q-2 -17 0 -10 Q2 -17 8 -17 C17 -17 22 -2 0 14Z\" transform=\"translate(3 1) scale(.52)\" fill=\"#E8394A\"/><path d=\"M0 14 C-22 -2 -17 -17 -8 -17 Q-2 -17 0 -10 Q2 -17 8 -17 C17 -17 22 -2 0 14Z\" transform=\"translate(3 22) scale(.52 -.52)\" fill=\"#E8394A\"/></g></g></svg>",
    "whoami": "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 164 150\"><g transform=\"translate(82 78) rotate(-5)\"><rect x=\"-44\" y=\"-54\" width=\"88\" height=\"112\" rx=\"8\" fill=\"#fff\" stroke=\"#2E211E\" stroke-width=\"4.500\"/><rect x=\"-34\" y=\"-44\" width=\"68\" height=\"70\" rx=\"4\" fill=\"#FFD98A\" stroke=\"#2E211E\" stroke-width=\"3\"/><path d=\"M-28 25 C-28 6 -14 4 -9 2 C-22 -8 -20 -34 0 -34 C20 -34 22 -8 9 2 C14 4 28 6 28 25Z\" fill=\"#2E211E\"/><text x=\"0\" y=\"1\" text-anchor=\"middle\" font-family=\"Grandstander, Rubik, sans-serif\" font-weight=\"900\" font-size=\"34\" fill=\"#fff\">?</text><path d=\"M-22 42H22\" fill=\"none\" stroke=\"#CDBFB4\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" /></g><g transform=\"translate(86 22) rotate(-5)\"><rect x=\"-19\" y=\"-9\" width=\"38\" height=\"17\" fill=\"#F2614C\" stroke=\"#2E211E\" stroke-width=\"3.500\"/></g><g transform=\"rotate(-14 20 66)\"><text x=\"20\" y=\"66\" text-anchor=\"middle\" font-family=\"Grandstander, Rubik, sans-serif\" font-weight=\"900\" font-size=\"36\" fill=\"#fff\">?</text></g><g transform=\"rotate(14 146 98)\"><text x=\"146\" y=\"98\" text-anchor=\"middle\" font-family=\"Grandstander, Rubik, sans-serif\" font-weight=\"900\" font-size=\"42\" fill=\"#fff\">?</text></g></svg>",
    "likely": "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 164 150\"><g transform=\"rotate(-9 86 56)\"><rect x=\"58\" y=\"16\" width=\"56\" height=\"44\" rx=\"8\" fill=\"#fff\" stroke=\"#2E211E\" stroke-width=\"4.5\"/><path d=\"M70 38 l7 8 l16 -19\" fill=\"none\" stroke=\"#F2614C\" stroke-width=\"6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g><rect x=\"30\" y=\"64\" width=\"104\" height=\"66\" rx=\"14\" fill=\"#fff\" stroke=\"#2E211E\" stroke-width=\"4.5\"/><rect x=\"54\" y=\"76\" width=\"56\" height=\"11\" rx=\"5.5\" fill=\"#2E211E\"/><path d=\"M48 104 v14 M62 100 v18 M76 104 v14\" stroke=\"#2E211E\" stroke-width=\"4\" stroke-linecap=\"round\"/><path d=\"M96 112 l7 7 l14 -16\" fill=\"none\" stroke=\"#5CCBA6\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M14 42 L14 20 L26 30 L35 14 L44 30 L56 20 L56 42 Z\" fill=\"#F4AC36\" stroke=\"#2E211E\" stroke-width=\"4.5\" stroke-linejoin=\"round\"/></svg>",
    "gotcha": "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 164 150\"><g transform=\"translate(60 84) rotate(-8)\"><rect x=\"-46\" y=\"-32\" width=\"92\" height=\"64\" rx=\"9\" fill=\"#fff\" stroke=\"#2E211E\" stroke-width=\"4.5\"/><path d=\"M-46 -26 L0 8 L46 -26\" fill=\"none\" stroke=\"#2E211E\" stroke-width=\"4\" stroke-linejoin=\"round\"/><circle cx=\"0\" cy=\"4\" r=\"13\" fill=\"#F2614C\" stroke=\"#2E211E\" stroke-width=\"4\"/><text x=\"0\" y=\"11\" text-anchor=\"middle\" font-family=\"Grandstander, Rubik, sans-serif\" font-weight=\"900\" font-size=\"17\" fill=\"#fff\">!</text></g><g transform=\"translate(122 40)\"><path d=\"M-28 0 Q0 -21 28 0 Q0 21 -28 0 Z\" fill=\"#fff\" stroke=\"#2E211E\" stroke-width=\"4.5\" stroke-linejoin=\"round\"/><circle cx=\"0\" cy=\"0\" r=\"8.5\" fill=\"#2E211E\"/><circle cx=\"3\" cy=\"-3\" r=\"2.6\" fill=\"#fff\"/></g><path d=\"M12 132 q10 -22 26 -26 q7 -2 6 5 q-1 6 -7 10\" fill=\"none\" stroke=\"#2E211E\" stroke-width=\"8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M26 24 l5 -12 M44 20 l1 -13 M10 40 l-11 -6\" fill=\"none\" stroke=\"#fff\" stroke-width=\"4\" stroke-linecap=\"round\"/></svg>",
    "scale": "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 164 150\"><rect x=\"16\" y=\"96\" width=\"132\" height=\"20\" rx=\"10\" fill=\"#fff\" stroke=\"#2E211E\" stroke-width=\"4.5\"/><rect x=\"18.5\" y=\"98.5\" width=\"60\" height=\"15\" rx=\"7.5\" fill=\"#4A97E8\"/><path d=\"M50 96 v20 M82 94 v24 M114 96 v20\" stroke=\"#2E211E\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><text x=\"18\" y=\"137\" font-family=\"Grandstander, Rubik, sans-serif\" font-weight=\"900\" font-size=\"17\" fill=\"#fff\">1</text><text x=\"122\" y=\"137\" font-family=\"Grandstander, Rubik, sans-serif\" font-weight=\"900\" font-size=\"17\" fill=\"#fff\">100</text><g transform=\"translate(60 48) rotate(-10)\"><rect x=\"-30\" y=\"-38\" width=\"60\" height=\"76\" rx=\"10\" fill=\"#fff\" stroke=\"#2E211E\" stroke-width=\"4.5\"/><text x=\"0\" y=\"16\" text-anchor=\"middle\" font-family=\"Grandstander, Rubik, sans-serif\" font-weight=\"900\" font-size=\"44\" fill=\"#2E211E\">72</text></g><g transform=\"translate(116 44) rotate(12)\"><rect x=\"-26\" y=\"-34\" width=\"52\" height=\"68\" rx=\"9\" fill=\"#F4AC36\" stroke=\"#2E211E\" stroke-width=\"4.5\"/><text x=\"0\" y=\"14\" text-anchor=\"middle\" font-family=\"Grandstander, Rubik, sans-serif\" font-weight=\"900\" font-size=\"38\" fill=\"#2E211E\">?</text></g><path d=\"M44 120 l6 -10\" stroke=\"#fff\" stroke-width=\"4\" stroke-linecap=\"round\"/></svg>",
  };

  const GAME_LINES = { imposter: 'One of you is faking', charades: 'Act, no talking', hearts: 'Draw it and win', whoami: 'Who did you get?', likely: 'Vote for a bro', gotcha: 'Three missions, one winner', scale: 'Where do you land?' };

  function roomPlayers() {
    const r = state.room;
    const host = state.me.isHost;
    return r.players.map((p) => {
      const me = p.id === state.me.id;
      const open = host && ui.kickId === p.id && !me;
      const label = esc(p.name);
      const inner = face(p, 52, me ? 'mine' : '') +
        (p.isHost ? '<span class="host-star" title="' + T('Host') + '">' + T('HOST') + '</span>' : '') +
        '<span class="pname' + (me ? ' me-pill' : '') + '">' + label + '</span>' +
        (!p.character ? '<span class="psub">' + T('picking…') + '</span>' : '');
      return '<div class="rp popin' + (p.connected ? '' : ' offline') + '" data-key="' + esc(p.id) + '">' +
        (host && !me
          ? '<button class="rp-btn" data-act="kickToggle" data-id="' + esc(p.id) + '" aria-label="' + T('Options for {name}', { name: esc(p.name) }) + '">' + inner + '</button>'
          : inner) +
        (open ? '<button class="rp-kick" data-act="kick" data-id="' + esc(p.id) + '">' + T('Remove {name}', { name: esc(p.name) }) + '</button>' : '') +
      '</div>';
    }).join('');
  }

  function gameCards() {
    const r = state.room;
    const host = state.me.isHost;
    return '<div class="game-cards' + (host ? '' : ' guest') + '">' + GAME_ORDER.map((id) => {
      const on = r.game === id;
      const body = '<span class="gc-art" style="background:' + GAMES[id].color + '">' + GAME_ART[id] + '</span>' +
        '<span class="gc-text"><span class="gc-name">' + esc(T(GAMES[id].name)) + '</span><span class="gc-line">' + esc(T(GAME_LINES[id])) + '</span></span>';
      return '<div class="gc-slot' + (on ? ' on' : '') + '">' +
        (host
          ? '<button class="gc" data-act="setGame" data-game="' + id + '" aria-pressed="' + on + '">' + body + '</button>'
          : '<button class="gc" data-act="help" data-game="' + id + '" aria-label="' + T('How to play {game}', { game: esc(T(GAMES[id].name)) }) + '">' + body + '</button>') +
        '<button class="help-btn mini-q pop" data-act="help" data-game="' + id + '" aria-label="' + T('How to play {game}', { game: esc(T(GAMES[id].name)) }) + '">?</button>' +
      '</div>';
    }).join('') + '</div>';
  }

  function lobbyScreen() {
    const r = state.room;
    const host = state.me.isHost;
    const g = GAMES[r.game];
    const check = startCheck();
    const me = player(state.me.id);
    const sureLeave = ui.confirm === 'leave';
    return '<div class="screen room">' +
      offlineBar() +
      '<div class="room-head">' +
        '<button class="me-face" data-act="pickOpen" aria-label="' + T('Change my character') + '">' + face(me, 54, 'mine') + '<span class="me-edit">' + icon('edit', 12, 3) + '</span></button>' +
        '<div class="grow"><p class="hey">' + T('Hey {name},', { name: '<bdi>' + esc(state.me.name) + '</bdi>' }) + '</p><h1 class="h-title">' + (host ? T('what are we playing?') : T('the host picks the game')) + '</h1></div>' +
      '</div>' +
      '<section class="room-card">' +
        '<div class="row between"><p class="room-code">' + T('Room') + ' <b dir="ltr">' + esc(r.code) + '</b>' +
            (r.demo ? '<span class="demo-tag">' + T('Demo') + '</span>' : '') + '</p>' +
          '<div class="row" style="gap:8px"><button class="dark-pill" data-act="invite">' + T('Invite') + '</button></div></div>' +
        (r.demo ? '<p class="demo-note">' + T('The other bros are mock players. Nothing here is counted.') + '</p>' +
          (host ? '<div class="demo-bots">' +
            '<span>' + T('Mock bros') + '</span>' +
            '<button class="step-btn" data-act="fewerBots"' + dis(r.bots <= 0 || r.stage !== 'lobby') + ' aria-label="' + T('One fewer') + '">−</button>' +
            '<b>' + r.bots + '</b>' +
            '<button class="step-btn" data-act="moreBots"' + dis(r.bots >= r.botsMax || r.stage !== 'lobby') + ' aria-label="' + T('One more') + '">+</button>' +
            '<span class="muted">' + T('up to {n}', { n: r.botsMax }) + '</span>' +
          '</div>' : '') : '') +
        '<div class="room-players">' + roomPlayers() + '</div>' +
        '<div class="room-tools">' +
          (host && r.players.length > 1 ? '<span class="room-tip">' + T('Tap a bro to remove them.') + '</span>' : '<span></span>') +
          '<button class="room-leave' + (sureLeave ? ' sure' : '') + '" data-act="leave">' + (sureLeave ? T('Leave? Tap again') : T('Leave room')) + '</button>' +
        '</div>' +
      '</section>' +
      (host ? '' : '<div class="host-picked">' + T('Host picked') + ' <b>' + esc(T(g.name)) + '</b></div>') +
      gameCards() +
      '<div class="room-settings">' + lobbySettings() + '</div>' +
      '<div class="room-foot">' +
        (host
          ? '<div class="start-row"><div class="start-hint">' + esc(check.hint) + '</div><button class="cta" data-act="start"' + dis(!check.ok) + '>' + T('Start {game}', { game: esc(T(g.name)) }) + '</button></div>'
          : '<div class="start-row">' + waitingDots(T('Waiting for the host to start')) + '</div>') +
      '</div>' +
    '</div>';
  }

  function teamsScreen() {
    const r = state.room;
    const sel = ui.sel && player(ui.sel) ? ui.sel : null;
    const chip = (p) => '<button class="chip pop' + (sel === p.id ? ' sel' : '') + '" data-key="' + esc(p.id) + '" data-act="selectBro" data-id="' + esc(p.id) + '">' + avatar(p, '') + '<span class="name">' + esc(p.name) + '</span></button>';
    const bench = r.players.filter((p) => p.team == null || p.team >= r.teams.length);
    const small = r.teams.some((t) => t.members.length < 2);
    const notReady = bench.length > 0 || small;
    return '<div class="screen">' +
      offlineBar() +
      '<div class="row between">' +
        '<button class="icon-btn pop" data-act="closeTeams" aria-label="' + T('Back to lobby') + '">' + icon('back') + '</button>' +
        '<span class="tag tilt-r" style="background:var(--mint)">' + T('Charades · Teams') + '</span>' +
        muteButton() +
      '</div>' +
      '<div><h1 class="display h1">' + T('Set the teams') + '</h1><div class="muted">' + (sel ? T('Now tap a team to move {name}', { name: esc(nameOf(sel)) }) : T('Tap a bro, then tap the team to move them.')) + '</div></div>' +
      '<div class="row">' +
        '<div class="card flat row between" style="flex:1;padding:4px 6px 4px 12px"><span style="font-weight:900">' + T('Teams') + '</span>' +
          '<div class="stepper"><button class="pop" data-act="teamCount" data-d="-1" aria-label="' + T('Fewer teams') + '"' + dis(r.teams.length <= 2) + '>−</button><span class="num">' + r.teams.length + '</span><button class="pop" data-act="teamCount" data-d="1" aria-label="' + T('More teams') + '"' + dis(r.teams.length >= 4) + '>+</button></div>' +
        '</div>' +
        '<button class="mini yellow pop" style="min-height:52px" data-act="shuffleTeams">' + icon('shuffle', 18, 2.4) + T('Shuffle') + '</button>' +
      '</div>' +
      r.teams.map((t) => {
        const members = t.members.map(player).filter(Boolean);
        const canDrop = sel && !t.members.includes(sel);
        return '<section class="team">' +
          '<header style="' + teamStyle(t) + '"><b>' + esc(teamName(t)) + '</b><span style="font-weight:900;font-size:14px">' + plural(members.length, 'bro') + '</span></header>' +
          '<div class="members">' + members.map(chip).join('') +
            (canDrop ? '<button class="drop pop popin" data-act="moveTo" data-team="' + t.index + '" style="background:' + t.color + '22">' + icon('plus', 16, 3) + T('Move {name} here', { name: esc(nameOf(sel)) }) + '</button>' : '') +
            (!members.length && !canDrop ? '<span class="muted" style="padding:6px 4px">' + T('No one yet') + '</span>' : '') +
          '</div></section>';
      }).join('') +
      (bench.length ? '<section class="card dashed col" style="padding:10px"><div class="row" style="font-weight:900;font-size:14px"><i class="blink"></i>' + T('No team yet') + '</div><div class="row wrap" style="gap:8px">' + bench.map(chip).join('') + '</div></section>' : '') +
      '<div class="grow"></div>' +
      '<div class="col" style="gap:8px"><div class="center small" style="font-size:14px">' + (bench.length ? T('{bros} still need a team', { bros: plural(bench.length, 'bro') }) : small ? T('Every team needs at least 2 bros') : T('Looking fair. Let\u2019s go!')) + '</div>' +
        '<button class="btn pop" style="box-shadow:5px 5px 0 var(--mint)" data-act="closeTeams"' + dis(notReady) + '>' + T('Lock in teams') + '</button></div>' +
    '</div>';
  }

  // ---------- Imposter (no sounds on purpose) ----------

  // The colored top of every game screen: back (host), title, round, ?, and the bros
  // this moment is about, each with their name. ids[0] is the main one (in the middle).
  function gameBand(game, title, ids, extra) {
    const host = state.me.isHost;
    const back = !host ? '' : ui.confirm === 'lobby'
      ? '<button class="mini-pill" data-act="toLobby">' + T('Sure? Tap again') + '</button>'
      : '<button class="square-btn" data-act="toLobby" aria-label="' + T('Back to lobby') + '">' + icon('back', 22, 3) + '</button>';
    const people = (ids || []).map(player).filter((p) => p && p.character).slice(0, 3);
    const order = people.length === 3 ? [people[1], people[0], people[2]] : people;
    const fig = (p) => {
      const me = p.id === state.me.id;
      return '<div class="fig' + (p === people[0] ? ' main' : '') + '" data-key="fig' + esc(p.id) + '"><div class="fig-img">' + charImg(p.character, CROP_BIG) + '</div>' +
        '<span class="fig-name' + (me ? ' me' : '') + '">' + (me ? T('{name} (you)', { name: '<bdi>' + esc(p.name) + '</bdi>' }) : '<bdi>' + esc(p.name) + '</bdi>') + '</span></div>';
    };
    return '<header class="band' + (people.length ? ' tall' : '') + '" style="background:' + GAMES[game].color + '">' +
      '<div class="band-head">' + back + '<h1 class="h-title">' + title + '</h1><span class="grow"></span>' + (extra || '') + helpButton(game) + '</div>' +
      (people.length ? '<div class="band-art n' + people.length + '">' + order.map(fig).join('') + '</div>' : '') +
    '</header>';
  }
  function roundPill(n) {
    return '<span class="round-pill">' + T('Round {n}', { n: n }) + '</span>';
  }
  // Every game screen carries the same quiet way out, so a bro who has had enough of
  // one game is never stuck watching it. Two taps, so nobody bows out by a stray thumb.
  function bowOut() {
    const sure = ui.confirm === 'sitout';
    return '<div class="bow-out">' +
      '<button class="bow-btn' + (sure ? ' sure' : '') + '" data-act="sitOut">' +
      (sure ? T('Sit out? Tap again') : T('Sit this one out')) + '</button></div>';
  }
  function gameScreen(cls, band, body, before) {
    return '<div class="screen game' + (cls ? ' ' + cls : '') + '">' + offlineBar() + (before || '') + band +
      '<div class="game-body">' + body + bowOut() + '</div></div>';
  }

  // Where a bro waits after bowing out: still in the room, out of this game.
  function sittingOutScreen() {
    const r = state.room;
    const others = r.players.filter((p) => !p.satOut);
    const game = GAMES[r.game] ? T(GAMES[r.game].name) : '';
    return '<div class="screen game"><header class="band" style="background:var(--off)">' +
        '<div class="band-head"><h1 class="h-title">' + T('Sitting this one out') + '</h1>' +
        '<span class="grow"></span>' + muteButton() + '</div></header>' +
      '<div class="game-body">' +
        '<section class="card col" style="gap:10px;text-align:center">' +
          '<span class="display" style="font-size:26px">' + T('You are out of this round') + '</span>' +
          '<span style="color:var(--muted);font-weight:600">' +
            T('{game} carries on without you. You are back in for whatever is played next — no need to do anything.', { game: esc(game) }) +
          '</span>' +
        '</section>' +
        (others.length
          ? '<section class="card flat col" style="gap:8px">' +
              '<span style="font-weight:800">' + T('Still playing') + '</span>' +
              '<div class="row" style="flex-wrap:wrap;gap:8px">' +
                others.map((p) => '<span class="chip">' + avatar(p, 'xs') + '<bdi>' + esc(p.name) + '</bdi></span>').join('') +
              '</div></section>'
          : '') +
        '<div class="bow-out"><button class="bow-btn" data-act="leave">' +
          (ui.confirm === 'leave' ? T('Leave? Tap again') : T('Leave the room')) + '</button></div>' +
      '</div></div>';
  }

  function secretFace(im) {
    if (im.role === 'imposter') {
      return '<div class="face-up" style="background:var(--tomato)">' +
        '<div style="width:110px;height:110px;border-radius:50%;background:var(--ink);color:#fff;display:flex;align-items:center;justify-content:center;transform:rotate(-8deg)">' + icon('mask', 66, 1.8) + '</div>' +
        '<span class="label" style="font-size:15px;letter-spacing:3px">' + T('You are the') + '</span>' +
        '<span class="big-word" style="font-size:56px">' + T('IMPOSTER') + '</span>' +
        '<span class="pill">' + T('Hint: {cat}', { cat: esc(loc(im.category, im.categoryHe)) }) + '</span>' +
        '<span style="font-weight:800;font-size:15px;max-width:260px">' + T('Blend in. Figure out the word before they figure out you.') + '</span>' +
      '</div>';
    }
    const word = loc(im.word, im.wordHe);
    return '<div class="face-up" style="background:var(--yellow)">' +
      '<span class="label" style="font-size:15px;letter-spacing:3px">' + T('The word is') + '</span>' +
      '<span class="big-word" style="font-size:' + (word.length > 9 ? 48 : 68) + 'px">' + esc(word.toUpperCase()) + '</span>' +
      '<span class="pill">' + T('Category: {cat}', { cat: esc(loc(im.category, im.categoryHe)) }) + '</span>' +
      '<span style="font-weight:800;font-size:15px;max-width:260px;margin-top:8px">' + (im.imposterCount > 1 ? T('Describe it without saying it. Find the fakers (there are {n}).', { n: im.imposterCount }) : T('Describe it without saying it. Find the faker.')) + '</span>' +
    '</div>';
  }

  function imposterCards(im) {
    if (!im.playing) {
      return '<div class="grow"></div>' + waitingDots(T('You joined mid-round')) + '<div class="center muted">' + T('You\u2019ll get a card next round.') + '</div><div class="grow"></div>';
    }
    const seen = im.seen.includes(state.me.id);
    const total = im.participants.length;
    const looked = im.participants.filter((id) => im.seen.includes(id)).length;
    return '<div><h1 class="display h1">' + T('Your secret') + '</h1><div class="muted" style="font-size:15px">' + T('Hide your screen. Hold the card to peek.') + '</div></div>' +
      '<div class="secret' + (ui.peeking ? ' peek' : '') + '" data-peek role="button" tabindex="0" aria-label="' + T('Hold to peek at your secret') + '">' +
        (ui.peeking ? secretFace(im) :
          '<div class="face-down"><div class="hand">' + icon('hand', 58, 1.8) + '</div><div class="display" style="background:var(--ink);border-radius:14px;padding:8px 16px;font-size:24px">' + T('Hold to peek') + '</div></div>') +
      '</div>' +
      '<div class="seen-dots">' + im.participants.map((id) => '<i class="' + (im.seen.includes(id) ? 'on' : '') + '"></i>').join('') + '<span style="margin-inline-start:6px">' + T('{a} of {b} ready', { a: looked, b: total }) + '</span></div>' +
      '<div class="card dashed center" style="font-weight:900;padding:14px">' + (seen
        ? T('You\u2019re ready. Waiting for {more}. The game starts by itself.', { more: plural(total - looked, 'more bro') })
        : T('Hold to peek. Let go when you\u2019re ready. The game starts when everyone let go.')) + '</div>' +
      (state.me.isHost ? '<button class="mini pop" style="align-self:center" data-act="startTalk">' + T('Skip waiting · start talking') + '</button>' : '');
  }

  function hidingChip(im) {
    return '<span class="pill" style="background:var(--ink);color:var(--yellow);border-color:var(--ink)">' + T('{imps} hiding', { imps: plural(im.impsLeft, 'imposter') }) + '</span>';
  }

  function outNote(im) {
    return im.imOut ? '<div class="card dashed center" style="font-weight:900">' + T('You\u2019re out. Keep your secret quiet and watch!') + '</div>' : '';
  }

  function imposterTalk(im) {
    const order = im.order;
    const len = order.length || 1;
    const idx = im.turn % len;
    const lap = Math.floor(im.turn / len) + 1;
    const cur = player(order[idx]);
    const t = im.timer;
    const leftMs = t.running ? Math.max(0, t.endsAt - now()) : t.remainingMs;
    const secs = Math.ceil(leftMs / 1000);
    const clock = Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0');
    const host = state.me.isHost;
    const imp = im.role === 'imposter';
    const peekLabel = imp ? T('IMPOSTER') : im.word ? loc(im.word, im.wordHe).toUpperCase() : '';
    const peekClue = im.category ? T(imp ? 'Hint: {cat}' : 'Category: {cat}', { cat: esc(loc(im.category, im.categoryHe)) }) : '';
    const first = player(order[0]);
    return '<div class="row between"><h1 class="display h1">' + T('Talk it out') + '</h1>' + hidingChip(im) + '</div>' +
      outNote(im) +
      '<section class="card col center" style="gap:10px">' +
        '<span class="label">' + (cur && cur.id === state.me.id ? T('Your turn') : lap > 1 ? T('Round {n} · now talking', { n: lap }) : T('Now talking')) + '</span>' +
        (cur ? '<div class="speaker" data-key="spk' + im.turn + '" style="background:var(--orange)">' + avatar(cur, 'lg') + '<b>' + esc(nameOf(cur.id)) + '</b></div>' : '') +
        '<span class="muted" style="text-align:center">' + T('Say one word or clue about the secret. Keep it vague.') + '</span>' +
      '</section>' +
      (first ? '<div class="starts">' + avatar(first) + '<span>' + (first.id === state.me.id ? '<b>' + T('You start') + '</b>' : T('{name} starts', { name: '<b>' + esc(nameOf(first.id)) + '</b>' })) + '</span></div>' : '') +
      (im.out.length ? '<div class="row wrap" style="gap:8px">' + im.out.map((o) => '<span class="spk out">' + avatar(player(o.id)) + T('{name} · out', { name: esc(nameOf(o.id)) }) + '</span>').join('') + '</div>' : '') +
      '<section class="row" style="align-items:stretch">' +
        '<div class="clock-card' + (t.running ? ' tick' : '') + '"><span class="label" style="font-size:12px">' + T('Discussion') + '</span><b>' + clock + '</b></div>' +
        (host ? '<button class="icon-btn square pop" style="width:76px;height:auto;border-radius:20px;box-shadow:4px 4px 0 var(--ink)" data-act="talkTimer" aria-label="' + (t.running ? T('Pause timer') : T('Start timer')) + '">' + (t.running ? PAUSE : PLAY) + '</button>' : '') +
      '</section>' +
      (im.playing ? '<button class="peek-big' + (ui.peeking ? ' on' + (imp ? ' imp' : '') : '') + '" data-peek aria-label="' + T('Hold to see your word again') + '">' +
        (ui.peeking
          ? '<b>' + esc(peekLabel) + '</b>' + (peekClue ? '<span class="clue">' + peekClue + '</span>' : '') + '<span class="hint">' + T('let go to hide') + '</span>'
          : icon('eye', 40, 2.2) + '<b>' + T('Hold to peek') + '</b><span class="hint">' + T('Hold to see your word again') + '</span>') +
      '</button>' : '') +
      '<div class="grow"></div>' +
      (host
        ? '<div class="row"><button class="btn light pop" style="flex:1;font-size:20px" data-act="nextSpeaker">' + T('Next bro') + '</button><button class="btn pop" style="flex:2;font-size:22px;box-shadow:5px 5px 0 var(--tomato)" data-act="startVote">' + T('Start the vote') + '</button></div>'
        : '<div class="card dashed center" style="font-weight:900">' + T('Point fingers out loud. When the host starts the vote, everyone picks who they think it is.') + '</div>');
  }

  // Small avatars of the bros who voted for someone.
  function voterDots(ids) {
    if (!ids.length) return '';
    return '<span class="voters">' + ids.map((id) => '<span class="voter">' + avatar(player(id), 'xs') + '<i>' + esc(nameOf(id)) + '</i></span>').join('') + '</span>';
  }

  function votersFor(votes, id) {
    return Object.keys(votes || {}).filter((v) => votes[v] === id);
  }

  function imposterVote(im) {
    const alive = im.alive;
    const voted = im.voted;
    const canVote = alive.includes(state.me.id);
    const dots = '<div class="seen-dots">' + alive.map((id) => '<i class="' + (voted.includes(id) ? 'on' : '') + '"></i>').join('') + '<span style="margin-inline-start:6px">' + T('{a} of {b} voted', { a: voted.length, b: alive.length }) + '</span></div>';
    const tiles = '<div class="grid2" role="radiogroup" aria-label="' + T('Vote for the imposter') + '">' + alive.map((id) => {
      const p = player(id);
      const me = id === state.me.id;
      const on = im.myVote === id;
      const by = votersFor(im.votes, id);
      return '<button class="vote-tile pop' + (on ? ' sel' : '') + '" role="radio" aria-checked="' + on + '" data-act="vote" data-id="' + esc(id) + '"' + dis(me || !canVote) + '>' + avatar(p, 'lg') +
        '<span><b>' + esc(nameOf(id)) + '</b><small>' + (me ? T('can\u2019t vote yourself') : on ? T('your vote') : canVote ? T('tap to vote') : '') + '</small>' + voterDots(by) + '</span></button>';
    }).join('') + '</div>';
    const body = (canVote ? '' : outNote(im)) + tiles + dots + '<div class="grow"></div>' +
      (canVote
        ? waitingDots(im.myVote ? T('Voted for {name}. Tap someone else to switch.', { name: esc(nameOf(im.myVote)) }) : T('Tap a bro to vote'))
        : waitingDots(T('Everyone still in is voting…')));
    return '<div class="row between"><div><h1 class="display h1">' + T('Who\u2019s the faker?') + '</h1><div class="muted" style="font-size:15px">' + T('Everyone sees who votes for who. Most votes is out.') + '</div></div></div>' +
      '<div>' + hidingChip(im) + '</div>' + body;
  }

  function voteBars(r) {
    const tally = r && r.tally;
    if (!tally || !tally.length) return '';
    const total = tally.reduce((n, t) => n + t.n, 0) || 1;
    return '<section class="card flat col rise" style="padding:10px 12px;gap:8px;animation-delay:.4s"><div style="font-weight:900;font-size:14px">' + T('How everyone voted') + '</div>' +
      tally.map((t) => {
        const p = player(t.id);
        const by = votersFor(r.votes, t.id);
        return '<div class="col" style="gap:3px"><div class="row" style="gap:8px"><span style="width:84px;font-weight:900;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(nameOf(t.id)) + '</span>' +
          '<div class="bar"><i style="width:' + Math.round(t.n / total * 100) + '%;background:' + esc(p ? p.color : '#ccc') + '"></i></div><b class="display" style="font-size:18px;width:18px;text-align:end">' + t.n + '</b></div>' +
          (by.length ? '<div class="small" style="padding-inline-start:92px">' + T('from {names}', { names: by.map((id) => esc(nameOf(id))).join(', ') }) + '</div>' : '') + '</div>';
      }).join('') + '</section>';
  }

  // The imposters got away: they get one shot at typing the word.
  function imposterGuess(im) {
    if (Date.now() < ui.revealUntil) return drumroll();
    const g = im.guess || {};
    const host = state.me.isHost;
    const r = im.result;
    const last = r && !r.tie ? '<div class="note-strip" style="background:var(--pink)">' + outLine(r) + '.</div>' : '';
    let body;
    if (g.mine && !g.done) {
      body = '<div class="result-card" style="background:var(--tomato)"><span class="label">' + T('You got away!') + '</span><b>' + T('Now name the word') + '</b>' +
          '<span class="pill">' + T('Hint: {cat}', { cat: esc(loc(im.category, im.categoryHe)) }) + '</span></div>' +
        '<div class="small center">' + T('Get it right and you win. Miss it and the crew wins.') + '</div>' +
        '<div class="row">' +
          '<input id="guess" class="field" data-model="guess" data-enter="guessWord" value="' + esc(ui.guess) + '" maxlength="30" placeholder="' + T('The word is…') + '" autocomplete="off" spellcheck="false">' +
          '<button class="go pop" data-act="guessWord"' + dis(!ui.guess.trim()) + '>' + T('Guess') + '</button>' +
        '</div>';
    } else if (g.mine) {
      body = '<div class="result-card" style="background:#fff"><span class="label">' + T('Not it…') + '</span><b>' + T('Your partner still has a shot') + '</b></div>' +
        '<div class="grow"></div>' + waitingDots(T('Waiting for the other imposter…'));
    } else {
      body = '<div class="result-card" style="background:var(--yellow)"><span class="label">' + T('The imposter got away…') + '</span><b>' + T('One last chance') + '</b>' +
          '<span style="font-weight:900">' + T('If they can\u2019t name the word, the crew still wins.') + '</span></div>' +
        '<div class="grow"></div>' + waitingDots(T('The imposter is typing the word…'));
    }
    return '<div class="col" style="gap:14px;padding-top:6px">' + last + body + '</div>' +
      '<div class="grow"></div>' +
      (host && !g.mine ? '<button class="mini pop" style="align-self:center" data-act="skipGuess">' + (ui.confirm === 'skipGuess' ? T('Sure? Tap again') : T('Skip the guess · crew wins')) + '</button>' : '');
  }

  function drumroll() {
    return '<div class="grow"></div><div class="col center" style="gap:22px">' +
      '<h1 class="display h1" style="text-align:center">' + T('Votes are in.<br>Who\u2019s out?') + '</h1>' +
      '<div class="drum shake"><span>?</span></div><div style="font-weight:900">' + T('Drumroll…') + '</div></div><div class="grow"></div>';
  }

  // "Dana was an imposter" / "You were innocent"
  function outLine(r) {
    const me = r.outId === state.me.id;
    if (me) return r.wasImposter ? T('You were an imposter') : T('You were innocent');
    return T(r.wasImposter ? '{name} was an imposter' : '{name} was innocent', { name: esc(nameOf(r.outId)) });
  }

  function imposterResult(im) {
    if (Date.now() < ui.revealUntil) return drumroll();
    const host = state.me.isHost;
    const r = im.result;
    let card;
    if (r.tie) {
      card = '<div class="result-card" style="background:#fff"><span class="label">' + T('It\u2019s a tie!') + '</span><b>' + T('Nobody is out') + '</b></div>' +
        '<div class="note-strip" style="background:var(--yellow)">' + T('Talk some more and vote again.') + '</div>';
    } else {
      const p = player(r.outId);
      const who = esc(nameOf(r.outId));
      card = '<div class="result-card" style="background:' + (r.wasImposter ? 'var(--mint)' : '#fff') + '"><span class="label">' + (r.wasImposter ? T('Busted!') : T('Oops!')) + '</span>' + avatar(p, 'xl') +
        '<b>' + outLine(r) + '</b></div>' +
        '<div class="note-strip" style="background:' + (r.wasImposter ? 'var(--yellow)' : 'var(--pink)') + '">' + T(im.impsLeft === 1 ? '{name} is out. {imps} is still hiding. Keep talking!' : '{name} is out. {imps} are still hiding. Keep talking!', { name: who, imps: plural(im.impsLeft, 'imposter') }) + '</div>';
    }
    return '<div class="col" style="gap:14px;padding-top:6px">' + card + '</div>' + voteBars(r) +
      '<div class="grow"></div>' +
      (host
        ? '<button class="btn pop" style="box-shadow:5px 5px 0 var(--tomato)" data-act="keepTalking">' + T('Keep talking · vote again') + '</button>'
        : '<div class="display center" style="font-size:20px">' + T('Host keeps the game going…') + '</div>');
  }

  function imposterOver(im) {
    if (Date.now() < ui.revealUntil) return drumroll();
    const host = state.me.isHost;
    const score = state.room.imposterScore;
    const imps = im.reveal.imposters.map(player).filter(Boolean);
    const crew = im.winner === 'crew';
    const r = im.result;
    const last = r && !r.tie ? '<div class="note-strip" style="background:#fff">' + outLine(r) + '.</div>' : '';
    const guesses = im.reveal.guesses || [];
    const named = guesses.some((x) => x.ok);
    const sub = crew
      ? (guesses.length ? T('They got away but missed the word!') : imps.length > 1 ? T('Every imposter caught') : T('The imposter got caught'))
      : named ? T('Got away and named the word. Smooth.') : T('They blended in. Smooth.');
    const guessLines = guesses.map((x) => '<div class="note-strip" style="background:' + (x.ok ? 'var(--mint)' : '#fff') + '">' +
      T('{name} guessed “{word}”', { name: esc(nameOf(x.id)), word: esc(x.text) }) + ' ' + (x.ok ? '✓' : '✗') + '</div>').join('');
    return '<div class="col center" style="gap:14px;padding-top:6px">' +
      '<div class="result-card" style="background:' + (crew ? 'var(--mint)' : 'var(--tomato)') + '"><b style="font-size:36px">' + (crew ? T('CREW WINS!') : T('IMPOSTERS WIN!')) + '</b>' +
        '<span style="font-weight:900">' + sub + '</span>' +
        '<div class="row wrap center" style="gap:8px">' + imps.map((p) => '<span class="chip" style="box-shadow:none">' + avatar(p) + '<span class="name">' + esc(nameOf(p.id)) + '</span></span>').join('') + '</div></div>' +
      last + guessLines +
      '<div class="pill rise" style="animation-delay:.35s;display:flex;align-items:center;gap:8px;font-size:16px">' + T('The word was') + ' <span class="display" style="font-size:24px;background:var(--yellow);border:2px solid var(--ink);border-radius:10px;padding:0 8px">' + esc(loc(im.reveal.word, im.reveal.wordHe).toUpperCase()) + '</span></div>' +
    '</div>' +
    '<div class="card flat col rise" style="padding:12px"><div class="row between" style="font-weight:900;font-size:14px"><span>' + T('Tonight\u2019s score') + '</span><span>' + plural(score.crew + score.imposters, 'round') + '</span></div>' +
      '<div class="row"><div class="score-box" style="background:var(--mint)">' + T('Crew') + ' <b>' + score.crew + '</b></div><div class="score-box" style="background:var(--tomato)">' + T('Imposters') + ' <b>' + score.imposters + '</b></div></div></div>' +
    '<div class="grow"></div>' +
    (host
      ? '<div class="row"><button class="btn light pop" style="flex:1;font-size:18px" data-act="toLobbyNow">' + T('Lobby') + '</button><button class="btn pop" style="flex:2;font-size:22px;box-shadow:5px 5px 0 var(--tomato)" data-act="newRound">' + T('New round') + '</button></div>'
      : '<div class="display center" style="font-size:20px">' + T('Next round coming up…') + '</div>');
  }

  function imposterScreen() {
    const im = state.imposter;
    let body = '';
    if (im.step === 'cards') body = imposterCards(im);
    else if (im.step === 'talk') body = imposterTalk(im);
    else if (im.step === 'vote') body = imposterVote(im);
    else if (im.step === 'result') body = imposterResult(im);
    else if (im.step === 'guess') body = imposterGuess(im);
    else body = imposterOver(im);
    let who = [];
    if (im.step === 'cards' && im.playing) who = [state.me.id];
    else if (im.step === 'talk' && im.order.length) who = [im.order[im.turn % im.order.length]];
    else if (im.step === 'result' && im.result && !im.result.tie && Date.now() >= ui.revealUntil) who = [im.result.outId];
    else if (im.step === 'over' && Date.now() >= ui.revealUntil) who = im.reveal.imposters.slice();
    return gameScreen('', gameBand('imposter', T('Imposter'), who, roundPill(im.round)), body);
  }

  // ---------- Charades ----------

  function scoreStrip(ch) {
    const teams = state.room.teams;
    return '<section class="grid2" style="gap:10px">' + teams.map((t, i) =>
      '<div class="team-score ' + (i === ch.teamTurn && ch.step !== 'over' ? 'up' : 'down') + '" style="' + teamStyle(t) + '"><span>' + esc(teamName(t)) + '</span><b>' + ch.scores[i] + '</b></div>'
    ).join('') + '</section>';
  }

  function charadesHeader(ch) {
    let who = [];
    if ((ch.step === 'pick' || ch.step === 'countdown' || ch.step === 'act') && ch.actorId) who = [ch.actorId];
    else if (ch.step === 'summary' && ch.lastTurn) who = [ch.lastTurn.actorId];
    else if (ch.step === 'over') {
      const top = Math.max.apply(null, ch.scores);
      const wi = ch.scores.indexOf(top);
      if (ch.scores.filter((x) => x === top).length === 1) who = teamOf(wi).members.slice(0, 3);
    }
    const title = ch.step === 'act' && ch.actorId
      ? (ch.actorId === state.me.id ? T('Your turn') : T('{name}\u2019s turn', { name: '<bdi>' + esc(nameOf(ch.actorId)) + '</bdi>' }))
      : T('Charades');
    const pill = ch.step === 'over' ? '<span class="round-pill">' + T('Final') + '</span>' : '<span class="round-pill">' + T('Turn {n}', { n: ch.turnsPlayed + (ch.step === 'summary' ? 0 : 1) }) + '</span>';
    return gameBand('charades', title, who, pill + muteButton());
  }

  function charadesPick(ch) {
    const team = teamOf(ch.teamTurn);
    const host = state.me.isHost;
    const members = team.members.map(player).filter(Boolean);
    const actor = ch.actorId ? player(ch.actorId) : null;
    const mine = player(state.me.id);
    const myTeam = mine && mine.team != null ? teamOf(mine.team) : null;
    const meActing = actor && actor.id === state.me.id;
    let body;
    if (meActing) {
      body = '<div class="grow"></div><div class="col center" style="gap:16px"><div class="tag" style="font-size:40px;padding:12px 24px;background:var(--yellow);transform:rotate(-3deg)">' + T('You\u2019re up!') + '</div>' +
        '<div class="muted" style="font-size:16px;text-align:center">' + T('Only you will see the words. Tap Got it or Skip as you go.') + '</div></div><div class="grow"></div>' +
        '<button class="btn pop" style="box-shadow:5px 5px 0 var(--mint)" data-act="startTurn"' + dis(ch.step !== 'pick') + '>' + T('Start the clock') + '</button>';
    } else {
      body = '<div class="grow"></div><div class="col center" style="gap:18px">' +
        (actor ? '' : '<div class="wait-circle">' + icon('hand', 80, 1.8) + '</div>') +
        '<div class="display" style="font-size:28px;text-align:center">' + (actor ? T('{name} is acting next', { name: esc(actor.name) }) : T('Finding an actor…')) + '</div>' +
        (myTeam ? '<div class="card flat" style="padding:10px 14px;font-weight:900">' + T('You\'re on {team}', { team: '<span style="color:' + (myTeam.ink === '#FFFFFF' ? myTeam.color : '#A3301A') + '">' + esc(teamName(myTeam)) + '</span>' }) + '. ' + (mine.team === ch.teamTurn ? T('Get ready to guess!') : T('No helping the other team!')) + '</div>' : '') +
        '</div><div class="grow"></div>' +
        (host && actor && ch.step === 'pick' ? '<button class="mini pop" style="align-self:center" data-act="startTurn">' + T('Start the clock for {name}', { name: esc(actor.name) }) + '</button>' : '<div class="center muted">' + (actor ? T('{name} starts the clock.', { name: esc(actor.name) }) : '') + '</div>');
    }
    return '<div><h1 class="display h1">' + T(members.length === 1 ? '{team} is up!' : '{team} are up!', { team: esc(teamName(team)) }) + '</h1><div class="muted" style="font-size:15px">' + T('{words} left for them · {s} seconds a turn', { words: plural(ch.hatCount, 'word'), s: ch.turnSeconds }) + '</div></div>' + body;
  }

  function charadesCountdown(ch) {
    const n = Math.max(1, Math.min(3, secondsLeft(ch.countdownEndsAt)));
    const actor = player(ch.actorId);
    return '<div class="overlay yellow"><span class="label" style="font-size:18px;letter-spacing:3px">' + T('{name} — PHONE UP!', { name: esc(actor ? (actor.id === state.me.id ? T('You') : actor.name) : '').toUpperCase() }) + '</span>' +
      '<span class="count" data-key="c' + n + '">' + n + '</span></div>';
  }

  function charadesAct(ch) {
    const isActor = ch.actorId === state.me.id;
    const left = secondsLeft(ch.endsAt);
    const total = ch.turnSeconds;
    const dash = (301.6 * (1 - left / total)).toFixed(1);
    const urgent = left <= 10 && left > 0;
    const live = ch.live || { got: 0, skipped: 0, wordNumber: 1 };
    const points = live.got - live.skipped;
    const actorName = nameOf(ch.actorId);
    const mine = player(state.me.id);
    const f = ui.flash;
    const top = '<section class="row between">' +
      '<div class="ring' + (urgent ? ' urgent' : '') + '"><svg width="132" height="132" viewBox="0 0 132 132" role="img" aria-label="' + T('{n} seconds left', { n: left }) + '">' +
        '<circle cx="66" cy="66" r="56" fill="#fff" stroke="#1A1A1A" stroke-width="3"/><circle cx="66" cy="66" r="48" fill="none" stroke="#F0E4BE" stroke-width="14"/>' +
        '<circle cx="66" cy="66" r="48" fill="none" stroke="' + (left <= 10 ? '#FF5A36' : '#3FD08A') + '" stroke-width="14" stroke-dasharray="301.6" stroke-dashoffset="' + dash + '" transform="rotate(-90 66 66)" style="transition:stroke-dashoffset 1s linear"/></svg>' +
        '<span class="secs">' + left + '</span></div>' +
      '<div class="col" style="align-items:flex-end;gap:8px">' +
        '<div class="points"><span style="font-weight:900;font-size:14px">' + T('Points') + '</span><b>' + points + '</b>' +
          (f ? '<span class="float-pt" data-key="f' + f.n + '" style="background:' + (f.kind === 'plus' ? 'var(--mint)' : 'var(--pink)') + '">' + (f.kind === 'plus' ? '+1' : '−1') + '</span>' : '') +
        '</div>' +
        '<div class="row" style="gap:8px;font-weight:900;font-size:14px"><span class="pill" style="background:var(--mint);border-width:2px;padding:2px 10px">✓ ' + live.got + '</span><span class="pill" style="border-width:2px;padding:2px 10px">✗ ' + live.skipped + '</span></div>' +
      '</div></section>';
    let body = '';
    if (isActor) {
      const word = loc(ch.word, ch.wordHe) || '…';
      body = '<div class="word-card" data-key="w' + esc(word) + '"><span class="label" style="font-size:13px;letter-spacing:2px">' + T('Act out · only you see this') + '</span>' +
          '<span class="big-word" style="font-size:' + (word.length > 10 ? 44 : 60) + 'px">' + esc(word.toUpperCase()) + '</span>' +
          '<span class="pill">' + T('No talking. No pointing at things.') + '</span></div>' +
        '<div class="grid2 act-buttons" style="gap:14px;height:120px;flex:none">' +
          '<button class="judge pop" style="background:#fff" data-act="mark" data-result="skip" aria-label="' + T('Skip word, minus one point') + '">' + icon('close', 40, 3) + T('Skip') + '<small style="background:var(--pink)">' + T('−1 point') + '</small></button>' +
          '<button class="judge pop" style="background:var(--mint)" data-act="mark" data-result="got" aria-label="' + T('Got it, plus one point') + '">' + icon('check', 44, 3) + T('Got it!') + '<small>' + T('+1 point') + '</small></button>' +
        '</div>' +
        '<div class="center small" style="color:var(--muted)">' + T('You tap. Anyone can fix a wrong call after the turn.') + '</div>';
    } else {
      const guessing = mine && (mine.team === ch.teamTurn || state.room.players.length < 4); // small groups: everyone guesses
      body = '<div class="guess-card" style="' + (guessing ? '' : 'background:#fff;color:var(--ink)') + '"><span class="display" style="font-size:110px;line-height:1">?</span>' +
        '<span class="display" style="font-size:30px;line-height:1.05">' + (guessing ? T('Watch {name}.<br>Shout your guesses!', { name: esc(actorName) }) : T('{team} are up.<br>Keep it down!', { team: esc(teamName(teamOf(ch.teamTurn))) })) + '</span>' +
        '<span style="font-weight:800">' + (guessing ? T('Word {n} of this turn', { n: live.wordNumber }) : T('Only {name} sees the word', { name: esc(actorName) })) + '</span></div>';
    }
    return top + body;
  }

  function charadesSummary(ch) {
    const host = state.me.isHost;
    const last = ch.lastTurn;
    const pts = last ? last.log.reduce((n, e) => n + (e.ok ? 1 : -1), 0) : 0;
    const okCount = last ? last.log.filter((e) => e.ok).length : 0;
    const nextIdx = (ch.teamTurn + 1) % state.room.teams.length;
    const next = teamOf(nextIdx);
    const signed = (pts > 0 ? '+' : pts < 0 ? '−' : '') + Math.abs(pts);
    const actorName = last ? nameOf(last.actorId) : '';
    return '<h1 class="display" style="font-size:34px;line-height:1">' + T(pts > 0 ? 'Nice one, {name}!' : 'Tough turn, {name}!', { name: esc(actorName) }) + '</h1>' +
      '<section class="card flat col" style="padding:12px;gap:8px">' +
        '<div class="row between"><span class="display" style="font-size:20px">' + T('This turn') + '</span><span class="small" style="color:var(--muted)">' + T('Anyone can tap a word to fix it') + '</span></div>' +
        (last && last.log.length ? last.log.map((e, i) =>
          '<button class="wrow" data-act="fixCall" data-i="' + i + '" style="background:' + (e.ok ? '#DDF7E9' : '#F2EBDA') + '">' + esc(loc(e.word, e.wordHe)) +
            '<span class="row" style="gap:6px"><span class="pt" style="background:' + (e.ok ? 'var(--mint)' : 'var(--pink)') + '">' + (e.ok ? '+1' : '−1') + '</span>' +
            '<span class="avatar" style="width:30px;height:30px;background:#fff">' + icon(e.ok ? 'check' : 'close', 15, 3.5) + '</span></span></button>'
        ).join('') : '<div class="muted">' + T('No words this turn.') + '</div>') +
        '<div class="row between" style="font-weight:900;font-size:14px;border-top:2px dashed var(--ink);padding-top:8px"><span>' + T('{a} guessed − {b} skipped', { a: okCount, b: last ? last.log.length - okCount : 0 }) + '</span><span dir="ltr">= ' + signed + '</span></div>' +
        '<div class="small" style="color:var(--muted)">' + T('Every word here is used up. Guessed or skipped, it never comes back.') + '</div>' +
      '</section>' +
      '<div class="row between card flat" style="padding:8px 14px;background:var(--yellow)"><span style="font-weight:900">' + T('Words left in the hat') + '</span><span class="display" style="font-size:28px">' + ch.wordsLeft + '</span></div>' +
      '<div class="grow"></div>' +
      '<div class="row">' + (host ? '<button class="btn light pop" style="flex:1;font-size:18px" data-act="endGame">' + T('End game') + '</button>' : '') +
        '<button class="btn pop" style="flex:2;font-size:20px;box-shadow:5px 5px 0 ' + next.color + '" data-act="nextTurn">' + (ch.nextHasWords ? T('Next: {team}', { team: esc(teamName(next)) }) : T('See the winner')) + '</button></div>';
  }

  function charadesOver(ch) {
    const teams = state.room.teams;
    const top = Math.max.apply(null, ch.scores);
    const winners = teams.filter((t, i) => ch.scores[i] === top);
    const tie = winners.length > 1;
    const w = winners[0];
    const best = ch.best;
    const host = state.me.isHost;
    const line = teams.map((t, i) => (lang === 'he' ? teamName(t) : t.name.split(' ')[0]) + ' ' + ch.scores[i]).join(' · ');
    return '<div class="grow"></div><div class="col center" style="gap:16px">' +
      '<span class="label rise">' + (tie ? T('We have a') : T('And the winner is')) + '</span>' +
      '<div style="position:relative;margin-top:30px">' +
        (tie ? '' : crownSvg()) +
        '<div class="winner" style="' + (tie ? 'background:var(--yellow)' : teamStyle(w)) + '"><b>' + (tie ? T('Tie!') : esc(teamName(w))) + '</b><div style="font-weight:900;font-size:17px;margin-top:6px">' + esc(line) + '</div></div>' +
      '</div>' +
      (!tie ? '<div class="row wrap center rise" style="animation-delay:.4s;gap:8px">' + w.members.map((id) => '<span class="chip" style="box-shadow:none;padding:4px 12px">' + esc(nameOf(id)) + '</span>').join('') + '</div>' : '') +
      (best && best.points > 0 ? '<div class="pill rise" style="animation-delay:.6s;background:var(--yellow)">' + T('MVP: {name} · +{n} in one turn', { name: esc(nameOf(best.actorId)), n: best.points }) + '</div>' : '') +
    '</div><div class="grow"></div>' +
    (host
      ? '<div class="row"><button class="btn light pop" style="flex:1;font-size:18px" data-act="rematch">' + T('Rematch') + '</button><button class="btn pop" style="flex:2;font-size:21px;box-shadow:5px 5px 0 var(--mint)" data-act="toLobbyNow">' + T('Back to lobby') + '</button></div>'
      : '<div class="display center" style="font-size:20px">' + T('Host is choosing what\u2019s next…') + '</div>');
  }

  function crownSvg() {
    return '<svg class="crown" width="80" height="60" viewBox="0 0 40 30" style="position:absolute;top:-48px;left:50%;margin-left:-40px" aria-hidden="true"><path d="M4 26L2 6l10 8 8-12 8 12 10-8-2 20z" fill="#FFD23F" stroke="#1A1A1A" stroke-width="2.5" stroke-linejoin="round"/></svg>';
  }

  function charadesScreen() {
    const ch = state.charades;
    let body = '';
    if (ch.step === 'pick') body = charadesPick(ch);
    else if (ch.step === 'countdown') body = charadesPick(ch) + charadesCountdown(ch);
    else if (ch.step === 'act') body = charadesAct(ch);
    else if (ch.step === 'summary') body = charadesSummary(ch);
    else body = charadesOver(ch);
    const showStrip = ch.step !== 'over' && ch.step !== 'act';
    return gameScreen('', charadesHeader(ch), (showStrip ? scoreStrip(ch) : '') + body);
  }

  // ---------- 3 of Hearts ----------

  function deckLayout(size) {
    if (size <= 6) return { cols: 3, fs: 30 };
    if (size <= 12) return { cols: 4, fs: 24 };
    if (size <= 20) return { cols: 5, fs: 19 };
    if (size <= 36) return { cols: 6, fs: 15 };
    return { cols: 8, fs: 12 };
  }

  // Same scatter on every phone for a deal. The bro whose turn it is can drag cards, and every phone follows.
  function rng(seed) {
    let a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function pileFor(he) {
    const key = he.round + ':' + he.seed;
    if (ui.pile && ui.pile.key === key) return ui.pile;
    const r = rng(he.seed);
    const g = () => (r() + r() + r()) / 3 - 0.5;
    const pos = {};
    for (let i = 0; i < he.deckSize; i++) pos[i] = { fx: Math.min(1, Math.max(0, 0.5 + g() * 1.5)), fy: Math.min(1, Math.max(0, 0.5 + g() * 1.5)), r: Math.round((r() - 0.5) * 70), z: i + 1 };
    ui.pile = { key, pos, top: he.deckSize + 1 };
    return ui.pile;
  }
  // Where a card sits: the card I'm dragging follows my finger, others follow the server.
  function cardPos(he, pile, i) {
    if (drag && drag.i === i && drag.pos) return drag.pos;
    const m = he.moves && he.moves[i];
    const base = pile.pos[i];
    return m ? { fx: m.fx, fy: m.fy, r: base.r, z: m.z } : base;
  }

  function cardFace(c, winner) {
    return '<span class="rank">' + esc(c.rank) + '</span><span class="suit">' + SUIT[c.suit] + '</span>' + (winner ? '' : '<span class="by">' + esc(nameOf(c.by)) + '</span>');
  }
  function cardLabel(c) {
    return T('{rank} of {suit}, drawn by {name}', { rank: c.rank, suit: T({ H: 'hearts', D: 'diamonds', C: 'clubs', S: 'spades' }[c.suit]), name: nameOf(c.by) });
  }
  const isHeart3 = (c) => c.rank === '3' && c.suit === 'H';

  function deckGrid(he, canDraw) {
    const lay = deckLayout(he.deckSize);
    return '<div class="deck' + (lay.cols >= 8 ? ' tiny' : '') + '" style="--cols:' + lay.cols + ';--card-fs:' + lay.fs + 'px">' + he.cards.map((c) => {
      if (!c.rank) {
        return '<button class="pcard back' + (canDraw ? ' can' : '') + (he.step === 'draw' && !canDraw ? ' locked' : '') + '" data-key="b' + c.i + '" data-act="draw" data-i="' + c.i + '" aria-label="' + T('Face-down card {n}', { n: c.i + 1 }) + '"' + dis(!canDraw) + ' style="animation-delay:' + ((c.i % 7) * 0.12) + 's"></button>';
      }
      const red = c.suit === 'H' || c.suit === 'D';
      return '<div class="pcard up' + (red ? ' red' : '') + (isHeart3(c) ? ' win' : '') + '" data-key="f' + c.i + '" role="img" aria-label="' + esc(cardLabel(c)) + '">' + cardFace(c) + '</div>';
    }).join('') + '</div>';
  }

  function pileTable(he, canDraw) {
    const pile = pileFor(he);
    return '<div class="pile" data-pile>' + he.cards.map((c) => {
      const p = cardPos(he, pile, c.i);
      const win = c.rank && isHeart3(c);
      const style = 'left:calc((100% - 64px) * ' + p.fx.toFixed(4) + ');top:calc((100% - 90px) * ' + p.fy.toFixed(4) + ');z-index:' + (win ? 99999 : p.z) + ';transform:rotate(' + p.r + 'deg)' + (win ? ' scale(1.25)' : '');
      if (!c.rank) {
        return '<button class="pcard pc back' + (canDraw ? '' : he.step === 'draw' ? ' locked' : '') + (drag && drag.i === c.i ? ' drag' : '') + '" data-key="b' + c.i + '" data-pc="' + c.i + '" aria-label="' + (canDraw ? T('Face-down card. Drag to move, tap to flip') : T('Face-down card')) + '" style="' + style + '"></button>';
      }
      const red = c.suit === 'H' || c.suit === 'D';
      return '<div class="pcard pc up' + (red ? ' red' : '') + (win ? ' win' : '') + '" data-key="f' + c.i + '" data-pc="' + c.i + '" role="img" aria-label="' + esc(cardLabel(c)) + '" style="' + style + '">' + cardFace(c, false) + '</div>';
    }).join('') + '</div>';
  }

  function confetti() {
    const cols = ['#FF5A36', '#FFD23F', '#2F5BEA', '#3FD08A', '#FF8FC7', '#B78BFF'];
    let out = '<div class="confetti" aria-hidden="true">';
    for (let i = 0; i < 28; i++) out += '<i style="left:' + ((i * 37) % 100) + '%;background:' + cols[i % 6] + ';animation-delay:' + (((i * 37) % 26) / 10) + 's;animation-duration:' + (2.2 + ((i * 7) % 10) / 10) + 's"></i>';
    return out + '</div>';
  }

  function heartsScreen() {
    const he = state.hearts;
    const host = state.me.isHost;
    const wins = state.room.heartsWins;
    const done = he.step === 'done';
    const mine = !done && he.current === state.me.id;
    const cur = player(he.current);
    const idx = he.order.indexOf(he.current);
    const nextId = he.order.length > 1 ? he.order[(idx + 1) % he.order.length] : null;
    const upNext = !done && !mine && nextId === state.me.id;
    let who = [];
    if (done) who = [he.winnerId];
    else if (cur) {
      const n = he.order.length;
      who = [cur.id];
      if (n > 1) who.push(he.order[(idx - 1 + n) % n]);
      if (n > 2) who.push(he.order[(idx + 1) % n]);
    }
    const header = gameBand('hearts', T('3 of Hearts'), who, roundPill(he.round) + muteButton());
    let banner;
    if (done) {
      const me = he.winnerId === state.me.id;
      banner = '<div class="win-banner" data-key="win' + he.round + '"><b>' + (me ? T('YOU FOUND THE 3') : T('{name} FOUND THE 3', { name: esc((player(he.winnerId) || { name: T('Someone') }).name).toUpperCase() })) + '<span style="color:var(--heart)">' + SUIT.H + '</span>!</b><span>' + T('Found on flip {a} of {b}', { a: he.drawn, b: he.deckSize }) + '</span></div>';
    } else if (mine) {
      banner = '<div class="myturn" data-key="mine' + he.drawn + '"><span class="hand">' + icon('hand', 34, 2.2) + '</span><div><b>' + T('YOUR TURN!') + '</b><span>' + (he.table === 'messy' ? T('Drag cards around, tap one to flip it') : T('Tap any card to flip it')) + '</span></div></div>';
    } else {
      banner = '<div class="theirturn">' + (cur ? avatar(cur, 'lg') : '') + '<div><b>' + (cur ? T('{name} is flipping…', { name: esc(cur.name) }) : T('Waiting…')) + '</b><span>' + (he.table === 'messy' ? T('Watch the cards move. Locked till your turn.') : T('Cards are locked till your turn')) + '</span></div></div>' +
        (upNext ? '<div class="upnext">' + T('You\u2019re up next. Get ready!') + '</div>' : '');
    }
    banner = '<div class="turn-slot">' + banner + '</div>';
    const order = '<div class="row wrap" style="gap:6px">' + he.order.map((id, i) => {
      const p = player(id);
      return '<span class="spk' + (!done && i === idx ? ' now' : '') + '">' + avatar(p) + esc(nameOf(id)) + '</span>';
    }).join('') + '</div>';
    const table = he.table === 'messy' ? pileTable(he, mine) : deckGrid(he, mine);
    let footer;
    if (done) {
      const tally = state.room.players
        .filter((p) => wins[p.id])
        .sort((a, b) => wins[b.id] - wins[a.id])
        .map((p) => '<span class="chip" style="box-shadow:none">' + avatar(p) + '<span class="name">' + esc(nameOf(p.id)) + '</span><b class="display" style="font-size:18px;margin-inline-start:4px">' + wins[p.id] + '</b></span>')
        .join('');
      footer = (tally ? '<section class="card flat col" style="padding:12px"><div style="font-weight:900;font-size:14px">' + T('Tonight\u2019s wins') + '</div><div class="row wrap" style="gap:6px">' + tally + '</div></section>' : '') +
        (host
          ? '<div class="row"><button class="btn light pop" style="flex:1;font-size:18px" data-act="toLobbyNow">' + T('Lobby') + '</button><button class="btn pop" style="flex:2;font-size:22px;box-shadow:5px 5px 0 var(--pink)" data-act="heartsAgain">' + T('Deal again') + '</button></div>'
          : '<div class="display center" style="font-size:20px">' + T('Host is dealing again…') + '</div>');
    } else {
      footer = '<div class="center small">' + T('{a} of {b} cards flipped', { a: he.drawn, b: he.deckSize }) + '</div>' +
        (host ? '<button class="mini pop" style="align-self:center' + (!mine && cur ? '' : ';visibility:hidden') + '" data-act="skipDrawer"' + dis(mine || !cur) + '>' + T('Skip {name}\u2019s turn', { name: esc(cur ? cur.name : '') }) + '</button>' : '');
    }
    return gameScreen(mine ? 'turn-on' : '', header,
      banner + order +
      (!he.playing ? '<div class="card dashed center" style="font-weight:900">' + T('You joined mid-round. You\u2019re in from the next deal.') + '</div>' : '') +
      table + footer,
      (mine ? '<div class="turn-frame" aria-hidden="true"></div>' : '') + (done ? confetti() : ''));
  }

  // ---------- Guess Who ----------

  function personPic(person, holder, big) {
    if (person && person.hasImage) return '<img src="' + esc(imgUrl(person.id)) + '" alt="' + esc(person.name || T('Photo')) + '">';
    const letter = person && person.name ? person.name.charAt(0).toUpperCase() : '?';
    return '<span class="initial" style="' + (big ? 'font-size:72px;' : '') + '">' + esc(letter) + '</span>';
  }

  const NOTE_LABEL = { yes: 'Yes', no: 'No', maybe: 'Kind of' };
  const NOTE_BG = { yes: 'var(--mint)', no: 'var(--tomato)', maybe: 'var(--yellow)' };

  function forehead(person) {
    if (!person) return '<span class="sticker">' + T('Someone who left') + '</span>';
    if (person.hasImage) {
      return '<span class="sticker pic"><img src="' + esc(imgUrl(person.id)) + '" alt="' + esc(person.name || T('Photo')) + '">' + (person.name ? '<b>' + esc(person.name) + '</b>' : '') + '</span>';
    }
    return '<span class="sticker">' + esc(person.name || T('Photo')) + '</span>';
  }

  function whoFinal(wa) {
    const host = state.me.isHost;
    const list = wa.final || [];
    const small = list.length <= 2; // 2 bros: no podium, just who was who
    const placed = small ? [] : list.filter((f) => f.place);
    const podium = [placed[1], placed[0], placed[2]];
    const heights = [96, 130, 70];
    const bgs = ['#E8E2D4', 'var(--yellow)', 'var(--pink)'];
    const nums = [2, 1, 3];
    const pod = '<div class="podium">' + podium.map((f, i) => {
      if (!f) return '<div></div>';
      const p = player(f.playerId);
      return '<div class="step rise" style="animation-delay:' + [0.25, 0, 0.4][i] + 's">' +
        (nums[i] === 1 ? crownSvg().replace('position:absolute;top:-48px;left:50%;margin-left:-40px', 'width:44px;height:33px') : '') +
        avatar(p, 'lg') + '<b>' + esc(nameOf(f.playerId)) + '</b><span>' + T('was {who}', { who: esc(f.person && f.person.name ? f.person.name : T('a photo')) }) + '</span>' +
        '<div class="block" style="height:' + heights[i] + 'px;background:' + bgs[i] + '">' + nums[i] + '</div></div>';
    }).join('') + '</div>';
    const onPodium = placed.slice(0, 3);
    const rest = list.filter((f) => !onPodium.includes(f)).map((f) => {
      const p = player(f.playerId);
      return '<div class="final-row rise">' + (small ? '' : '<span class="display" style="font-size:22px;width:30px">' + (f.place || '–') + '</span>') + avatar(p) + '<b style="flex:1">' + esc(nameOf(f.playerId)) + '</b><span class="muted">' + T(f.place ? 'was {who}' : 'didn\u2019t get {who}', { who: esc(f.person && f.person.name ? f.person.name : T('a photo')) }) + '</span></div>';
    }).join('');
    return '<h1 class="display h1" style="text-align:center">' + (small ? T('Who was who') : T('Final order')) + '</h1>' + (onPodium.length ? pod : '') + rest +
      '<div class="grow"></div>' +
      (host
        ? '<div class="row"><button class="btn light pop" style="flex:1;font-size:18px" data-act="toLobbyNow">' + T('Lobby') + '</button><button class="btn pop" style="flex:2;font-size:21px;box-shadow:5px 5px 0 var(--grape)" data-act="whoAgain">' + T('New round') + '</button></div>'
        : '<div class="center muted">' + T('The host starts a new round.') + '</div>');
  }

  function whoamiScreen() {
    const wa = state.whoami;
    const host = state.me.isHost;
    const header = gameBand('whoami', T('Guess Who'), [], roundPill(wa.round) + muteButton());
    if (wa.done) return gameScreen('', header, whoFinal(wa), confetti());
    const solvedMe = wa.solved.includes(state.me.id);
    let meCard = '';
    if (!wa.playing) {
      meCard = '<div class="card dashed center" style="font-weight:900">' + T('You joined mid-round. You\u2019ll get someone next round. Help the others guess!') + '</div>';
    } else if (wa.me && wa.me.hidden) {
      const sure = ui.confirm === 'gotit';
      meCard = '<section class="me-card"><div class="mystery"><span>?</span></div>' +
        '<div class="info"><div class="display" style="font-size:24px">' + T('Your forehead') + '</div>' +
          '<div class="muted" style="font-size:13px">' + T('Everyone sees it but you. Ask yes or no questions.') + '</div>' +
          '<button class="mini pop' + (sure ? ' yellow' : '') + '" style="align-self:flex-start" data-act="gotIt">' + (sure ? T('Sure? Tap to reveal') : icon('check', 18, 3) + T('I figured it out!')) + '</button>' +
        '</div></section>';
    } else {
      const place = wa.solved.indexOf(state.me.id) + 1;
      meCard = '<section class="solved-card popin"><span class="place">#' + place + '</span><div><span class="label">' + T('You got it! You were') + '</span>' +
        '<div class="display" style="font-size:30px;line-height:1.05;overflow-wrap:anywhere">' + esc(wa.me && wa.me.name ? wa.me.name : T('This one!')) + '</div>' +
        '<span style="font-weight:800;font-size:13px">' + T('Help the others figure theirs out!') + '</span></div></section>';
    }
    const tab = ui.whoTab === 'notes' && wa.playing ? 'notes' : 'all';
    const left = wa.others.filter((o) => !wa.solved.includes(o.playerId));
    const tabs = wa.playing
      ? '<div class="seg tabs" role="tablist"><button role="tab" class="' + (tab === 'all' ? 'on' : '') + '" data-act="whoTab" data-tab="all">' + T('Still guessing ({n})', { n: left.length }) + '</button><button role="tab" class="' + (tab === 'notes' ? 'on' : '') + '" data-act="whoTab" data-tab="notes">' + T('My notes ({n})', { n: wa.notes.length }) + '</button></div>'
      : '';
    let body;
    if (tab === 'notes') {
      const has = !!ui.noteQ.trim();
      body = '<section class="card flat col notes" style="padding:12px;gap:10px">' +
        '<div class="row between"><label for="noteq" class="display" style="font-size:20px">' + T('What I asked') + '</label><span class="small" style="color:var(--muted)">' + T('Only you see this') + '</span></div>' +
        '<input id="noteq" class="field" data-model="noteQ" value="' + esc(ui.noteQ) + '" maxlength="80" placeholder="' + T('e.g. Am I an actor?') + '" autocomplete="off">' +
        '<div class="grid3" style="gap:8px">' + ['yes', 'no', 'maybe'].map((a) =>
          '<button class="mini pop" style="justify-content:center;min-height:44px;background:' + NOTE_BG[a] + '" data-act="addNote" data-a="' + a + '"' + dis(!has) + '>' + T(NOTE_LABEL[a]) + '</button>').join('') + '</div>' +
        (wa.notes.length
          ? '<div class="col" style="gap:4px">' + wa.notes.slice().reverse().map((n) =>
            '<div class="note-row" data-key="n' + esc(n.id) + '"><span>' + esc(n.q) + '</span><span class="row" style="gap:6px"><b style="background:' + NOTE_BG[n.a] + '">' + T(NOTE_LABEL[n.a]) + '</b><button class="x" data-act="removeNote" data-id="' + esc(n.id) + '" aria-label="' + T('Delete note') + '">×</button></span></div>').join('') + '</div>'
          : '<div class="muted">' + T('Write each question you ask and what they answered.') + '</div>') +
      '</section>';
    } else {
      body = (left.length
        ? '<div class="col" style="gap:8px">' + left.map((o) => {
          const p = player(o.playerId);
          return '<div class="fh-row" data-key="' + esc(o.playerId + ':' + (o.person ? o.person.id : '')) + '">' +
            '<div class="who-col">' + avatar(p, 'lg') + '<b>' + esc(p ? p.name : T('Someone')) + '</b></div>' +
            '<div class="col" style="gap:4px;flex:1;min-width:0"><span class="muted" style="font-size:12px">' + (p ? T('{name}\u2019s forehead says', { name: esc(p.name) }) : T('Their forehead says')) + '</span>' + forehead(o.person) + '</div>' +
            (o.addedByMe ? '<span class="mine-tag">' + T('you added') + '</span>' : '') +
          '</div>';
        }).join('') + '</div>'
        : '<div class="card dashed center" style="font-weight:900">' + T('Everyone else figured it out!') + '</div>') +
        (wa.solved.length
          ? '<div class="row wrap" style="gap:6px"><span style="font-weight:900;font-size:13px">' + T('Figured out:') + '</span>' + wa.solved.map((id, i) =>
            '<span class="done-chip popin" data-key="d' + esc(id) + '"><i>' + (i + 1) + '</i>' + esc(nameOf(id)) + '</span>').join('') + '</div>'
          : '');
    }
    const sureAll = ui.confirm === 'revealAll';
    return gameScreen('', header,
      '<div class="center small">' + T('{a} of {b} figured out', { a: wa.solved.length, b: wa.total }) + '</div>' +
      meCard + tabs + body +
      '<div class="grow"></div>' +
      (host
        ? '<button class="btn light pop" style="font-size:18px' + (sureAll ? ';background:var(--yellow)' : '') + '" data-act="revealAll">' + (sureAll ? T('Sure? Ends the round for everyone') : T('End round · show the order')) + '</button>'
        : '<div class="center muted">' + T('Guessing happens out loud. When everyone\u2019s figured out, you\u2019ll see who won.') + '</div>'));
  }


  // ---------- Most Likely To ----------

  function askCard(lk) {
    const q = lk.question;
    const cat = lk.custom ? T('Your question') : loc(q.category, q.categoryHe);
    return '<div class="ask-card"><span class="ask-cat">' + T('Round {a} of {b}', { a: lk.round, b: lk.rounds }) + ' \u00B7 ' + esc(T(cat)) + '</span>' +
      '<span class="ask-lead">' + T('Who\u2019s most likely to\u2026') + '</span>' +
      '<span class="ask-text">' + esc(loc(q.text, q.textHe)) + '</span></div>';
  }

  function voteClock(lk) {
    const left = secondsLeft(lk.endsAt);
    const pct = Math.max(0, Math.min(100, Math.round(left / lk.seconds * 100)));
    return '<div class="vclock' + (left <= 5 ? ' low' : '') + '"><span class="secs">' + T('{n}s', { n: left }) + '</span>' +
      '<span class="vbar"><i style="width:' + pct + '%"></i></span></div>';
  }

  function likelyVote(lk) {
    const r = state.room;
    const mine = lk.myVote;
    const locked = !!mine;
    const out = r.players.filter((pl) => !lk.voted.includes(pl.id));
    const tiles = '<div class="vgrid" role="radiogroup" aria-label="' + T('Who\u2019s most likely to\u2026') + '">' + r.players.map((pl) => {
      const me = pl.id === state.me.id;
      const blocked = me && !lk.allowSelf;
      const on = mine === pl.id;
      return '<button class="vt' + (on ? ' on' : '') + '" role="radio" aria-checked="' + on + '" data-act="likelyVote" data-id="' + esc(pl.id) + '"' + dis(blocked) + '>' +
        face(pl, 46) + '<span class="vt-text"><b class="nm">' + (me ? T('You') : esc(pl.name)) + '</b>' +
        '<small class="sub">' + (blocked ? T('not this round') : on ? T('your pick') : T('tap to pick')) + '</small></span></button>';
    }).join('') + '</div>';
    const foot = locked
      ? '<div class="col center" style="gap:10px">' +
          '<span class="lock-note">' + icon('check', 18, 3.4) + T('Locked in \u00B7 tap another to switch') + '</span>' +
          (out.length ? '<div class="still-out">' + out.map((pl) =>
            '<span class="so">' + face(pl, 22) + esc(pl.name) + '</span>').join('') + '</div>'
            : '<div class="muted">' + T('That\u2019s everyone \u2014 here come the votes.') + '</div>') +
        '</div>'
      : '<div class="center muted">' + T('Nobody sees your pick until the clock runs out.') + '</div>';
    return voteClock(lk) + tiles +
      '<div class="small center">' + T('{a} of {b} in', { a: lk.votedCount, b: r.players.length }) + '</div>' +
      '<div class="grow"></div>' + foot + likelyHostBar(lk);
  }

  function likelyHostBar(lk) {
    if (!state.me.isHost) return '';
    if (lk.step === 'vote') {
      return '<div class="row" style="gap:8px">' +
        '<button class="mini pop" style="flex:1" data-act="likelySkip">' + icon('shuffle', 16, 2.6) + T('Skip it') + '</button>' +
        '<button class="mini pop" style="flex:1" data-act="askOpen">' + icon('edit', 16, 2.6) + T('Ask mine') + '</button>' +
        (lk.votedCount ? '<button class="mini yellow pop" style="flex:1" data-act="likelyReveal">' + T('Reveal now') + '</button>' : '') +
      '</div>';
    }
    return '';
  }

  function askBox() {
    return '<section class="card flat col" style="padding:12px;gap:8px">' +
      '<label for="ask" class="set-name">' + T('Who\u2019s most likely to\u2026') + '</label>' +
      '<div class="row">' +
        '<input id="ask" class="field" data-model="ask" data-enter="likelyAsk" value="' + esc(ui.ask) + '" maxlength="90" placeholder="' + T('e.g. fall asleep first tonight') + '" autocomplete="off">' +
        '<button class="go pop" data-act="likelyAsk"' + dis(!ui.ask.trim()) + '>' + T('Ask') + '</button>' +
      '</div>' +
      '<button class="mini pop" style="align-self:start" data-act="askClose">' + T('Never mind') + '</button>' +
    '</section>';
  }

  function likelyReveal(lk) {
    const r = lk.result;
    const top = r.tally.length ? r.tally[0].n : 0;
    const byId = {};
    for (const t of r.tally) byId[t.id] = t.n;
    // Everyone who got a vote, biggest first; nobody with zero clutters the chart.
    const cols = r.tally.map((t) => {
      const pl = player(t.id);
      const win = r.agree !== false && r.winners.includes(t.id); // 2 bros who disagree: no crown
      const voters = r.votes ? Object.keys(r.votes).filter((v) => r.votes[v] === t.id) : [];
      return '<div class="vcol' + (win ? ' win' : '') + '">' +
        '<span class="vnum">' + t.n + '</span>' +
        '<div class="stack"><span class="col" style="height:' + Math.max(8, Math.round(t.n / top * 100)) + 'px"></span></div>' +
        '<span class="vface">' + face(pl, 40) + (win ? '<span class="vcrown">' + icon('crown', 30, 2.4) + '</span>' : '') + '</span>' +
        '<span class="vname">' + esc(nameOf(t.id)) + '</span>' +
        (r.votes ? '<span class="voted-by">' + voters.map((v) =>
          '<span class="vb">' + face(player(v), 16) + esc(nameOf(v)) + '</span>').join('') + '</span>' : '') +
      '</div>';
    }).join('');
    const who = r.winners.map((id) => esc(nameOf(id)));
    const iWon = r.winners[0] === state.me.id;
    const title = r.agree === false
      ? T('You two don\u2019t agree!')
      : r.agree
      ? (iWon ? T('You both agree: it\u2019s you!') : T('You both agree: {name}', { name: who[0] || '' }))
      : r.winners.length > 1
      ? T('It\u2019s a tie: {names}', { names: who.join(' + ') })
      : iWon
        ? T('That\u2019s you!')
        : T('{name} takes it', { name: who[0] || '' });
    return '<div class="title-card"><span class="emoji">' + (r.agree === false ? '\uD83D\uDE05' : '\uD83D\uDC51') + '</span><b>' + title + '</b>' +
        (r.agree === false ? '' : '<span class="who">' + T('{n} of {total} votes', { n: top, total: r.total }) + '</span>') + '</div>' +
      '<div class="vchart">' + cols + '</div>' +
      '<div class="grow"></div>' +
      (state.me.isHost
        ? '<button class="cta" data-act="likelyNext">' + (lk.round >= lk.rounds ? T('See the titles') : T('Next question')) + '</button>'
        : waitingDots(T('Next one coming up\u2026')));
  }

  function likelyOver(lk) {
    const t = lk.titles;
    const award = (emoji, title, res, sub, gold) => {
      const won = res.ids.length > 0;
      return '<div class="award' + (gold && won ? ' gold' : '') + '"><span class="emoji">' + emoji + '</span>' +
        '<span class="aw-text"><b class="aw-title">' + title + (won ? ' \u00B7 ' + res.ids.map((id) => esc(nameOf(id))).join(' + ') : '') + '</b>' +
        '<span class="aw-sub">' + (won ? sub : T('nobody stood out tonight')) + '</span></span></div>';
    };
    const pick = award('\uD83C\uDFC6', T('Pick of the night'), t.pick, T('{votes} all night', { votes: plural(t.pick.n, 'vote') }), true);
    // Two bros: the other titles need a crowd, so show how often they agreed instead.
    const duo = lk.duo;
    const rate = duo && duo.both ? duo.same / duo.both : 0;
    const match = duo && duo.both
      ? '<div class="award"><span class="emoji">\uD83E\uDDE0</span><span class="aw-text"><b class="aw-title">' +
          T('You agreed on {a} of {b}', { a: duo.same, b: duo.both }) + '</b><span class="aw-sub">' +
          T(rate >= 0.7 ? 'Same brain, two phones' : rate >= 0.4 ? 'You kind of know each other' : 'Have you two even met?') +
        '</span></span></div>'
      : '';
    const awards = duo ? match + pick : [
      pick,
      award('\uD83D\uDC7B', T('The invisible one'), t.invisible, t.invisible.n ? T('only {votes}', { votes: plural(t.invisible.n, 'vote') }) : T('never got a single vote'), false),
      award('\uD83E\uDD1D', T('The loyal one'), t.loyal, T('picked the same bro {times}', { times: plural(t.loyal.n, 'time') }), false),
      award('\uD83D\uDE43', T('The odd one out'), t.odd, T('went against the room {times}', { times: plural(t.odd.n, 'time') }), false),
    ].join('');
    const scores = (lk.scores || []).map((row, i) =>
      '<div class="vote-row"><span class="vr-pos">' + (i + 1) + '</span>' + face(player(row.id), 30) +
      '<span class="vr-name">' + esc(nameOf(row.id)) + '</span>' +
      '<span class="vr-n">' + plural(row.n, 'vote') + '</span></div>').join('');
    return '<h1 class="display h1">' + T('Titles of the night') + '</h1>' +
      '<div class="muted">' + T('From every vote across {n} rounds.', { n: lk.rounds }) + '</div>' +
      '<div class="col" style="gap:8px">' + awards + '</div>' +
      '<span class="set-name" style="font-size:15px">' + T('Votes collected') + '</span>' +
      '<div class="col" style="gap:6px">' + scores + '</div>' +
      '<div class="grow"></div>' +
      (state.me.isHost
        ? '<button class="cta" data-act="likelyAgain">' + T('Play again') + '</button><button class="cta ghost" data-act="toLobbyNow">' + T('Back to the games') + '</button>'
        : waitingDots(T('Waiting for the host\u2026')));
  }

  function likelyScreen() {
    const lk = state.likely;
    let body = '';
    let who = [];
    if (lk.step === 'vote') body = (ui.asking && state.me.isHost ? askBox() : '') + likelyVote(lk);
    else if (lk.step === 'reveal') { body = likelyReveal(lk); who = lk.result.winners.slice(0, 3); }
    else { body = likelyOver(lk); who = lk.titles.pick.ids.slice(0, 1); }
    const head = gameBand('likely', T('Most Likely To'), who, muteButton());
    const ask = lk.step === 'vote' && lk.question ? askCard(lk) : '';
    return gameScreen('', head, ask + body);
  }

  // ---------- Don't Get Got ----------

  const TIER_NAME = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

  // Three rungs across the top. The whole game is "how close is everyone", so a bro
  // should never have to work out where they are.
  function tierLadder(gt) {
    const at = gt.tiers.indexOf(gt.tier);
    return '<div class="rungs">' + gt.tiers.map((t, i) => {
      const done = gt.tier === 'done' || i < at;
      const on = gt.tier === t;
      return '<span class="rung' + (done ? ' done' : '') + (on ? ' on' : '') + ' r-' + t + '">' +
        (done ? icon('check', 14, 4) : '') + T(TIER_NAME[t]) + '</span>';
    }).join('') + '</div>';
  }

  // The mission is face down by default. The whole game rests on nobody over your
  // shoulder reading it, and in a room where everyone is sitting close that is a real
  // risk, so it takes a deliberate press to show it.
  // A mission is anything from a dozen words to a short paragraph. Step the type down
  // rather than let a long one push the buttons off the bottom of the phone.
  function lengthClass(text) {
    if (text.length > 170) return ' xlong';
    if (text.length > 95) return ' long';
    return '';
  }

  function missionCard(gt) {
    const open = ui.peeking;
    const m = gt.mission;
    if (!m) {
      const left = gt.coolUntil ? secondsLeft(gt.coolUntil) : 0;
      return '<div class="mission-card cooling">' +
        (left > 0
          ? icon('clock', 30) + '<p class="cool-head">' + T('Caught. Next one in') + '</p>' +
            '<p class="cool-clock">' + left + '</p>' +
            '<p class="cool-sub">' + T('Same level. Nobody has gained on you.') + '</p>'
          : '<p class="cool-head">' + T('No mission right now') + '</p>') +
      '</div>';
    }
    return '<div class="mission-card' + (open ? ' open' : '') + '">' +
      '<span class="mission-level lvl-' + m.tier + '">' + T(TIER_NAME[m.tier]) + '</span>' +
      (open
        ? '<p class="mission-text' + lengthClass(loc(m.text, m.textHe)) + '">' + esc(loc(m.text, m.textHe)) + '</p>'
        : '<div class="mission-hide">' + icon('hidden', 34) + '<span>' + T('Hold to read your mission') + '</span></div>') +
      '<button class="mission-peek" data-peek aria-label="' + T('Hold to read your mission') + '"></button>' +
    '</div>';
  }

  function gotchaPlay(gt) {
    const pend = gt.pending;
    const last = gt.tier === 'hard';
    return '<div class="gotcha">' +
      tierLadder(gt) +
      (last && !pend ? '<p class="gotcha-goal last">' + T('One away from taking the night') + '</p>' : '') +
      '<div class="gotcha-kit">' +
        '<span class="kit' + (gt.tokens > 0 ? ' live' : ' spent') + '">' + icon('eye', 16) +
          (gt.tokens > 0 ? T('{n} to accuse', { n: gt.tokens }) : T('Accusation spent')) + '</span>' +
        '<span class="kit' + (gt.rerolls > 0 ? ' live' : ' spent') + '">' + icon('shuffle', 16) +
          T('{n} swaps', { n: gt.rerolls }) + '</span>' +
      '</div>' +
      missionCard(gt) +
      (pend ? undoBar(pend) : ui.busted ? bustedPicker() : ui.accusing ? misfirePicker() : gotchaButtons(gt)) +
      (gt.rerolls > 0 && !pend && !ui.busted && !ui.accusing && gt.mission
        ? '<button class="swap-btn" data-act="missionReroll">' + T('Swap this one ({n} left)', { n: gt.rerolls }) + '</button>'
        : '') +
      liveBoard(gt) +
      gotchaFeed(gt) +
    '</div>';
  }

  function undoBar(pend) {
    const left = secondsLeft(pend.until);
    const what = pend.type === 'win' ? T('You won it \u2014 locking in')
      : pend.type === 'done' ? T('Marked as nailed')
      : pend.type === 'caught' ? T('Marked as busted')
      : T('Accusation logged');
    return '<div class="undo-bar"><span>' + what + (left > 0 ? ' \u00B7 ' + left : '') + '</span>' +
      '<button data-act="missionUndo">' + T('Undo') + '</button></div>';
  }

  function gotchaButtons(gt) {
    const none = !gt.mission;
    return '<div class="gotcha-acts">' +
        '<button class="cta big-done" data-act="missionDone"' + dis(none) + '>' + icon('done', 22) + T('Nailed it') + '</button>' +
        '<button class="cta big-bust" data-act="bustedOpen"' + dis(none) + '>' + icon('eye', 22) + T('Busted') + '</button>' +
      '</div>' +
      // Owning up to a bad call is a move of its own: it costs your one shot, so it
      // sits apart from the two buttons about your own mission.
      '<button class="cta ghost misfire-btn" data-act="accuseOpen"' + dis(gt.tokens <= 0) + '>' +
        (gt.tokens > 0 ? T('I accused and got it wrong') : T('No accusations left')) + '</button>';
  }

  function broList(act, attr, filter) {
    const r = state.room;
    const others = r.players.filter((p) => p.id !== state.me.id && !p.satOut && (!filter || filter(p)));
    if (!others.length) return '<p class="busted-none">' + T('Nobody to pick') + '</p>';
    return '<div class="busted-who">' + others.map((p) =>
      '<button class="busted-pick" data-act="' + act + '" data-' + attr + '="' + p.id + '">' +
        avatar(p, 'sm') + '<span>' + esc(p.name) + '</span></button>').join('') + '</div>';
  }

  // Naming the bro who caught you hands them a swap, so only a bro who still had a
  // shot to fire can be named: the server checks it too.
  function bustedPicker() {
    const gt = state.gotcha;
    const armed = (p) => { const b = gt.board.find((x) => x.playerId === p.id); return b && b.tokens > 0; };
    return '<div class="busted-box">' +
      '<p class="busted-q">' + T('Who got you?') + '</p>' +
      '<p class="busted-sub">' + T('Only bros who still have an accusation') + '</p>' +
      broList('missionCaught', 'who', armed) +
      '<button class="cta ghost" data-act="missionCaught" data-who="">' + T('Nobody \u2014 I bottled it') + '</button>' +
      '<button class="cta ghost" data-act="bustedClose">' + T('Cancel') + '</button>' +
    '</div>';
  }

  function misfirePicker() {
    return '<div class="busted-box misfire">' +
      '<p class="busted-q">' + T('Who did you accuse?') + '</p>' +
      '<p class="busted-sub">' + T('This burns your accusation. Nobody learns the mission.') + '</p>' +
      broList('missionMisfire', 'at') +
      '<button class="cta ghost" data-act="accuseClose">' + T('Cancel') + '</button>' +
    '</div>';
  }

  // Everyone's rung and everyone's remaining shot, in the open. Knowing who is one
  // away, and who can still stop them, is the whole tension.
  function liveBoard(gt) {
    return '<div class="live-board">' +
      '<h3 class="feed-title">' + T('Where everyone is') + '</h3>' +
      gt.board.map((row) => {
        const p = player(row.playerId);
        if (!p) return '';
        const won = row.tier === 'done';
        return '<div class="lb-row' + (won ? ' won' : '') + (row.playerId === state.me.id ? ' me' : '') + '">' +
          avatar(p, 'xs') +
          '<span class="lb-name">' + esc(p.name) + '</span>' +
          (row.cooling ? '<span class="lb-cool">' + icon('clock', 13) + '</span>' : '') +
          '<span class="lb-tier t-' + row.tier + '">' + (won ? T('Won') : T(TIER_NAME[row.tier])) + '</span>' +
          '<span class="lb-tok' + (row.tokens > 0 ? '' : ' spent') + '" title="' + T('Accusations left') + '">' +
            icon('eye', 14) + row.tokens + '</span>' +
          (row.catches ? '<span class="lb-catch">' + row.catches + '</span>' : '') +
        '</div>';
      }).join('') +
    '</div>';
  }

  function feedLine(e) {
    const who = player(e.actorId);
    const name = who ? esc(who.name) : '?';
    if (e.type === 'refresh') return T('Last stand: everyone out of accusations gets one back');
    if (e.type === 'misfire') {
      const at = e.atId ? player(e.atId) : null;
      return at ? T('{name} accused {other} and got it wrong', { name, other: esc(at.name) })
                : T('{name} accused someone and got it wrong', { name });
    }
    if (e.type === 'win') return T('{name} landed the hard one and took the night', { name });
    if (e.type === 'caught') {
      const by = e.byId ? player(e.byId) : null;
      return by ? T('{name} was caught by {other}', { name, other: esc(by.name) })
                : T('{name} got caught', { name });
    }
    return e.toTier === 'hard'
      ? T('{name} is through to the hard one \u2014 one from the win', { name })
      : T('{name} nailed the {tier} one', { name, tier: T(TIER_NAME[e.tier] || 'Easy').toLowerCase() });
  }

  function gotchaFeed(gt) {
    if (!gt.feed.length) return '<p class="feed-empty">' + T('Nothing has happened yet. Go and do something.') + '</p>';
    return '<div class="feed">' + gt.feed.slice(0, 14).map((e) =>
      '<div class="feed-row ' + e.type + (e.pending ? ' pending' : '') + '">' +
        (player(e.actorId) ? avatar(player(e.actorId), 'xs') : '') +
        '<div class="feed-text">' + feedLine(e) +
          (e.text ? '<i>\u201c' + esc(loc(e.text, e.textHe)) + '\u201d</i>'
            : (e.type === 'done' || e.type === 'caught' || e.type === 'win'
                ? '<i class="hushed">' + T('saved for the end') + '</i>' : '')) +
        '</div>' +
      '</div>').join('') + '</div>';
  }

  function gotchaOver(gt) {
    const win = gt.winnerId ? player(gt.winnerId) : null;
    const t = gt.titles || {};
    const titleRow = (key, label, note) => {
      const ids = t[key] || [];
      if (!ids.length) return '';
      return '<div class="title-row"><span class="title-name">' + T(label) + '</span>' +
        '<span class="title-who">' + ids.map((id) => {
          const p = player(id); return p ? avatar(p, 'xs') + '<b>' + esc(p.name) + '</b>' : '';
        }).join('') + '</span>' +
        '<span class="title-note">' + T(note) + '</span></div>';
    };
    return '<div class="gotcha-end">' +
      (win
        ? '<div class="winner-card">' + avatar(win, 'lg') +
            '<p class="winner-name">' + esc(win.name) + '</p>' +
            '<p class="winner-sub">' + T('climbed all three and got away with it') + '</p>' +
            '<div class="win-ladder">' + (gt.winLadder || []).map((m) =>
              '<div class="wl-row"><span class="mission-level lvl-' + m.tier + '">' + T(TIER_NAME[m.tier]) + '</span>' +
              '<span>' + esc(loc(m.text, m.textHe)) + '</span></div>').join('') + '</div>' +
          '</div>'
        : '<p class="winner-sub">' + T('Nobody made it to the top.') + '</p>') +
      '<div class="titles">' +
        titleRow('detective', 'The detective', 'most bros caught') +
        titleRow('trigger', 'Quick on the trigger', 'most wrong accusations') +
        titleRow('unbroken', 'Took it on the chin', 'caught the most and kept going') +
      '</div>' +
      '<h3 class="feed-title">' + T('Everything that happened') + '</h3>' +
      gotchaFeed(gt) +
      (state.me.isHost
        ? '<button class="cta" data-act="gotchaAgain">' + T('Play again') + '</button><button class="cta ghost" data-act="toLobbyNow">' + T('Back to the games') + '</button>'
        : waitingDots(T('Waiting for the host\u2026')));
  }

  function gotchaScreen() {
    const gt = state.gotcha;
    const head = gameBand('gotcha', T('Don\u2019t Get Got'), [], muteButton());
    const body = gt.step === 'over' ? gotchaOver(gt) : gotchaPlay(gt);
    const hostBar = gt.step === 'play' && state.me.isHost
      ? '<button class="cta ghost small-end" data-act="gotchaEnd">' + T('Call it and show the titles') + '</button>' : '';
    return gameScreen('gotcha-screen', head, body + hostBar);
  }

  // ---------- Number Scale ----------

  function scalePrompt(sc) {
    const p = sc.prompt;
    if (!p) return '';
    return '<div class="scale-q">' +
      (p.categoryHe || p.category ? '<span class="scale-cat">' + esc(loc(p.category, p.categoryHe)) + '</span>' : '') +
      '<p class="scale-qt">' + esc(loc(p.question, p.questionHe)) + '</p>' +
      '<div class="scale-ends">' +
        '<span class="end low"><b>1</b>' + esc(loc(p.low, p.lowHe)) + '</span>' +
        '<span class="end high"><b>' + sc.rangeMax + '</b>' + esc(loc(p.high, p.highHe)) + '</span>' +
      '</div>' +
    '</div>';
  }

  // Same reasoning as the mission card: the number is the only thing worth hiding, and
  // the bro next to you is exactly who must not see it.
  function numberCard(sc) {
    const open = ui.peeking;
    return '<div class="num-card' + (open ? ' open' : '') + '">' +
      (open
        ? '<span class="num-big">' + sc.myNumber + '</span><span class="num-sub">' + T('Answer at this level') + '</span>'
        : '<div class="num-hide">' + icon('hidden', 30) + '<span>' + T('Hold to see your number') + '</span></div>') +
      '<button class="num-peek" data-peek aria-label="' + T('Hold to see your number') + '"></button>' +
    '</div>';
  }

  function scaleClues(sc) {
    const done = sc.clues.filter((c) => c.text).length;
    const mine = sc.myClue;
    return '<div class="scale-clues">' +
      numberCard(sc) +
      '<div class="clue-entry">' +
        '<label class="clue-label">' + T('Say it out loud first. Then type it here so nobody forgets.') + '</label>' +
        '<div class="row" style="gap:8px">' +
          '<input class="field" type="text" maxlength="80" data-model="clue" placeholder="' + T('What you said\u2026') + '" value="' + esc(ui.clue != null ? ui.clue : mine) + '">' +
          '<button class="cta" data-act="sendClue"' + dis(!(ui.clue != null ? ui.clue : mine).trim()) + '>' + (mine ? T('Change') : T('Save')) + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="clue-board">' +
        '<div class="clue-count">' + T('{a} of {b} have answered', { a: done, b: sc.clues.length }) + '</div>' +
        sc.clues.map((c) => {
          const p = player(c.playerId);
          if (!p) return '';
          return '<div class="clue-row' + (c.text ? '' : ' waiting') + '">' +
            '<div class="clue-main">' + avatar(p, 'xs') +
              '<span class="clue-name">' + esc(p.name) + '</span>' +
              (c.text ? '<span class="clue-said">\u201c' + esc(c.text) + '\u201d</span>' : '<span class="clue-said hushed">' + T('still thinking\u2026') + '</span>') +
            '</div>' +
            (c.text ? reactStrip(sc, c.playerId) : '') +
          '</div>';
        }).join('') +
      '</div>' +
      scaleClock(sc) +
      (state.me.isHost
        ? '<div class="host-bar">' +
            '<button class="cta" data-act="scaleToOrder"' + dis(!sc.canOrder) + '>' + T('Everyone has said it \u2014 line them up') + '</button>' +
            '<button class="cta ghost" data-act="scaleSkip">' + T('Different question') + '</button>' +
            '<button class="cta ghost" data-act="scaleAskOpen">' + T('Ask your own') + '</button>' +
          '</div>'
        : '') +
    '</div>';
  }

  // Reactions on somebody else's answer. The chips that are already there come first,
  // so tapping one is the cheap move and the picker is only for starting a new one: a
  // full row of five buttons against every name turns a board of twenty into a wall.
  function reactStrip(sc, id) {
    if (id === state.me.id) return '';                 // no dead tap on your own answer
    const got = (sc.reactions && sc.reactions[id]) || [];
    const open = ui.reactFor === id;
    const set = sc.reactionSet || [];
    return '<div class="reacts">' +
      got.map((r) => '<button class="react-chip' + (r.mine ? ' mine' : '') + '" data-act="react"' +
        ' data-on="' + id + '" data-emoji="' + r.emoji + '">' +
        '<span class="react-face">' + r.emoji + '</span><span class="react-n">' + r.n + '</span></button>').join('') +
      '<button class="react-add' + (open ? ' open' : '') + '" data-act="reactOpen" data-on="' + id + '"' +
        ' aria-label="' + T('React to this') + '">' + (open ? '\u00D7' : '\u263A+') + '</button>' +
      (open
        ? '<div class="react-pick">' + set.map((e) =>
            '<button class="react-one" data-act="react" data-on="' + id + '" data-emoji="' + e + '">' + e + '</button>'
          ).join('') + '</div>'
        : '') +
    '</div>';
  }

  // The host starts this when the talking has died down, not when the round opens. A
  // clock running from the first second turns a game played out loud into a quiz.
  function scaleClock(sc) {
    const left = sc.endsAt ? secondsLeft(sc.endsAt) : null;
    return '<div class="scale-clock' + (left != null ? ' running' : '') + '">' +
      (left != null
        ? '<span class="clock-left' + (left <= 10 ? ' low' : '') + '">' + left + '</span>' +
          '<span class="clock-word">' + T('seconds left') + '</span>' +
          (state.me.isHost ? '<button class="cta ghost" data-act="scaleClockStop">' + T('Stop the clock') + '</button>' : '')
        : (state.me.isHost ? '<button class="cta ghost" data-act="scaleClock">' + T('Start 30 seconds') + '</button>' : '')) +
    '</div>';
  }

  // The working order lives on the client until it is locked, so a bro can shuffle the
  // list as many times as they like without telling the room anything.
  function workingOrder(sc) {
    if (ui.orderRound !== sc.round || !ui.order) {
      ui.orderRound = sc.round;
      ui.order = (sc.myOrder || sc.shown).slice();
    }
    // A bro who joined or bowed out since we cached it: rebuild rather than show a stale line.
    const live = sc.shown;
    if (ui.order.length !== live.length || !ui.order.every((id) => live.includes(id))) {
      ui.order = live.slice();
    }
    return ui.order;
  }

  // Drag by the handle or use the arrows: both, and both on purpose. See CLAUDE.md for
  // the three reasons the arrows are not tidied away.
  //
  // A bro who wrote nothing is not in the line, so there is nothing here for them to
  // sort. They get told that rather than an empty list.
  function scaleOrdering(sc) {
    if (!sc.inLine) return scaleSatOut(sc);
    const order = workingOrder(sc);
    const locked = sc.myLocked;
    const clueOf = (id) => { const c = sc.clues.find((x) => x.playerId === id); return c ? c.text : null; };
    return '<div class="scale-order">' +
      // Held, not printed. The number is still the only secret in the game at this
      // point, and this is the phase where everyone is head-down over a phone with a
      // bro either side of them.
      '<div class="my-num' + (ui.peeking ? ' open' : '') + '">' +
        (ui.peeking ? T('Your number') + '<b>' + sc.myNumber + '</b>' : icon('hidden', 20) + T('Hold to see your number')) +
        '<button class="num-peek" data-peek aria-label="' + T('Hold to see your number') + '"></button>' +
      '</div>' +
      // The list runs down the screen, so the two ends of the scale are labelled at the
      // top and the bottom of it. Side by side they read as a left-to-right scale,
      // which is the wrong axis and worse again in right-to-left.
      (locked ? '' : '<p class="order-hint">' + T('Drag a bro by the handle, or use the arrows.') + '</p>') +
      '<div class="order-end top">' + T('Lowest') + ' \u00B7 1 \u2193</div>' +
      '<div class="order-list' + (locked ? ' locked' : '') + '">' + order.map((id, i) => {
        const p = player(id);
        if (!p) return '';
        const said = clueOf(id);
        return '<div class="order-row' + (id === state.me.id ? ' me' : '') + '" data-id="' + id + '">' +
          (locked ? '' : '<span class="order-grip" data-grip aria-hidden="true"><i></i><i></i><i></i></span>') +
          '<span class="order-pos">' + (i + 1) + '</span>' + avatar(p, 'xs') +
          '<div class="order-who">' +
            '<span class="order-name">' + esc(p.name) + (id === state.me.id ? ' <i class="you-tag">' + (ui.peeking ? T('you') + ' \u00B7 ' + sc.myNumber : T('you')) + '</i>' : '') + '</span>' +
            (said ? '<span class="order-said">\u201c' + esc(said) + '\u201d</span>' : '<span class="order-said hushed">' + T('said nothing') + '</span>') +
          '</div>' +
          (locked ? '' : '<div class="order-moves">' +
            '<button data-act="orderUp" data-id="' + id + '" aria-label="' + T('Move up') + '"' + dis(i === 0) + '>\u25B2</button>' +
            '<button data-act="orderDown" data-id="' + id + '" aria-label="' + T('Move down') + '"' + dis(i === order.length - 1) + '>\u25BC</button>' +
          '</div>') +
        '</div>';
      }).join('') + '</div>' +
      '<div class="order-end bottom">' + T('Highest') + ' \u00B7 ' + sc.rangeMax + ' \u2191</div>' +
      (locked
        ? '<div class="locked-bar">' + icon('lock', 20) + T('Locked in') +
            '<button data-act="scaleUnlock">' + T('Change it') + '</button></div>'
        : '<button class="cta" data-act="scaleLock">' + T('Lock in my order') + '</button>') +
      '<p class="lock-count">' + T('{a} of {b} locked in', { a: sc.lockedCount, b: sc.line.length }) + '</p>' +
      scaleSatLine(sc) +
      scaleClock(sc) +
      (state.me.isHost && !sc.line.every((id) => sc.lockedIds.includes(id))
        ? '<button class="cta ghost" data-act="scaleReveal">' + T('Reveal without waiting') + '</button>' : '') +
    '</div>';
  }

  // Named, not hidden: a bro who missed the question should be able to see why they are
  // not in the line, and the room should know the line is short on purpose.
  function scaleSatLine(sc) {
    const out = (sc.satThisOne || []).map((id) => player(id)).filter(Boolean);
    if (!out.length) return '';
    return '<p class="sat-line">' + T('Sitting this one out: {who}', { who: out.map((p) => esc(p.name)).join(', ') }) + '</p>';
  }

  // What the bro who wrote nothing sees in place of the line.
  function scaleSatOut(sc) {
    return '<div class="scale-order">' +
      '<div class="sat-out-card">' +
        '<p class="sat-out-head">' + T('You sat this one out') + '</p>' +
        '<p class="sat-out-note">' + T('You did not write what you said, so you are not in the line this round. You are back in on the next question.') + '</p>' +
        '<p class="lock-count">' + T('{a} of {b} locked in', { a: sc.lockedCount, b: sc.line.length }) + '</p>' +
      '</div>' +
      scaleClock(sc) +
      (state.me.isHost && !sc.line.every((id) => sc.lockedIds.includes(id))
        ? '<button class="cta ghost" data-act="scaleReveal">' + T('Reveal without waiting') + '</button>' : '') +
    '</div>';
  }

  function scaleReveal(sc) {
    const truth = sc.truth || [];
    const shownCount = sc.revealed;
    const all = shownCount >= truth.length;
    return '<div class="scale-reveal">' +
      '<p class="reveal-head">' + T('The real order, lowest first') + '</p>' +
      '<div class="truth-list">' + truth.map((row, i) => {
        const p = player(row.playerId);
        if (!p) return '';
        const open = i < shownCount;
        return '<div class="truth-row' + (open ? ' open' : '') + '">' +
          '<span class="truth-pos">' + (i + 1) + '</span>' +
          (open ? avatar(p, 'xs') : '<span class="truth-blank"></span>') +
          '<div class="truth-who">' +
            '<span class="truth-name">' + (open ? esc(p.name) : '\u2026') + '</span>' +
            (open && row.clue ? '<span class="truth-said">\u201c' + esc(row.clue) + '\u201d</span>' : '') +
            (open && row.clue ? reactStrip(sc, row.playerId) : '') +
          '</div>' +
          '<span class="truth-num">' + (open ? row.number : '?') + '</span>' +
        '</div>';
      }).join('') + '</div>' +
      (state.me.isHost
        ? '<div class="host-bar">' +
            (all ? '' : '<button class="cta" data-act="scaleNext">' + T('Next one') + '</button>' +
                        '<button class="cta ghost" data-act="scaleRevealAll">' + T('Show them all') + '</button>') +
            (all ? '<button class="cta" data-act="scaleSummary">' + T('See the scores') + '</button>' : '') +
          '</div>'
        : (all ? waitingDots(T('Waiting for the host\u2026')) : '')) +
    '</div>';
  }

  function scaleSummary(sc) {
    const truth = (sc.truth || []).map((t) => t.playerId);
    const guesses = sc.guesses || [];
    const open = ui.openGuess;
    const tag = (id) => {
      if (!sc.tags) return '';
      if (sc.tags.sharpest === id) return '<span class="round-tag sharp">' + T('read the room') + '</span>';
      if (sc.tags.lost === id) return '<span class="round-tag lost">' + T('miles off') + '</span>';
      return '';
    };
    return '<div class="scale-summary">' +
      '<div class="board">' + guesses.slice().sort((a, b) => (b.score || 0) - (a.score || 0)).map((g) => {
        const p = player(g.playerId);
        if (!p) return '';
        const isOpen = open === g.playerId;
        return '<div class="guess-block">' +
          '<button class="board-row tappable" data-act="openGuess" data-id="' + g.playerId + '">' +
            avatar(p, 'xs') + '<span class="board-name">' + esc(p.name) + tag(g.playerId) + '</span>' +
            '<span class="board-score">' + (g.score == null ? T('no lock') : (sc.scoring ? '+' + g.score : '\u2014')) + '</span>' +
          '</button>' +
          (isOpen && g.order
            ? '<div class="guess-detail">' + g.order.map((id, i) => {
                const q = player(id);
                if (!q) return '';
                const diff = Math.abs(i - truth.indexOf(id));
                const cls = id === g.playerId ? 'self' : diff === 0 ? 'bang' : diff === 1 ? 'close' : 'off';
                return '<span class="guess-chip ' + cls + '">' + (i + 1) + ' ' + esc(q.name) + '</span>';
              }).join('') + '</div>'
            : '') +
        '</div>';
      }).join('') + '</div>' +
      (sc.scoring
        ? '<h3 class="feed-title">' + T('Tonight so far') + '</h3>' +
          '<div class="board">' + sc.total.map((row, i) => {
            const p = player(row.playerId);
            if (!p) return '';
            return '<div class="board-row"><span class="board-rank">' + (i + 1) + '</span>' + avatar(p, 'xs') +
              '<span class="board-name">' + esc(p.name) + '</span><span class="board-score">' + row.n + '</span></div>';
          }).join('') + '</div>'
        : '') +
      (state.me.isHost
        ? '<button class="cta" data-act="scaleAgain">' + T('Next question') + '</button>' +
          '<button class="cta ghost" data-act="scaleEnd">' + T('Back to the games') + '</button>'
        : waitingDots(T('Waiting for the host\u2026'))) +
    '</div>';
  }

  function scaleScreen() {
    const sc = state.scale;
    const head = gameBand('scale', T('Number Scale'), [], muteButton());
    let body;
    // A picker left open on the last question should not greet the next one.
    if (ui.reactRound !== sc.round) { ui.reactRound = sc.round; ui.reactFor = null; }
    if (sc.step === 'clues') body = (ui.asking && state.me.isHost ? scaleAskBox() : '') + scalePrompt(sc) + scaleClues(sc);
    else if (sc.step === 'order') body = scalePrompt(sc) + scaleOrdering(sc);
    else if (sc.step === 'reveal') body = scalePrompt(sc) + scaleReveal(sc);
    else body = scaleSummary(sc);
    return gameScreen('scale-screen', head, roundPill(sc.round) + body);
  }

  function scaleAskBox() {
    return '<div class="ask-box card flat col" style="padding:12px 14px;gap:8px">' +
      '<input class="field" type="text" maxlength="120" data-model="askQ" placeholder="' + T('Your question\u2026') + '" value="' + esc(ui.askQ || '') + '">' +
      '<div class="row" style="gap:8px">' +
        '<input class="field" type="text" maxlength="40" data-model="askLow" placeholder="' + T('1 means\u2026') + '" value="' + esc(ui.askLow || '') + '">' +
        '<input class="field" type="text" maxlength="40" data-model="askHigh" placeholder="' + T('100 means\u2026') + '" value="' + esc(ui.askHigh || '') + '">' +
      '</div>' +
      '<div class="row" style="gap:8px">' +
        '<button class="cta" data-act="scaleAsk"' + dis(!(ui.askQ || '').trim()) + '>' + T('Ask it') + '</button>' +
        '<button class="cta ghost" data-act="askClose">' + T('Cancel') + '</button>' +
      '</div>' +
    '</div>';
  }

  function moveInOrder(id, by) {
    const list = ui.order;
    if (!list) return;
    const i = list.indexOf(id);
    const j = i + by;
    if (i < 0 || j < 0 || j >= list.length) return;
    list[i] = list[j];
    list[j] = id;
    Sound.play('move');
    render();
  }

  // ---------- render ----------

  function screenHtml() {
    if (!session) return ui.screen === 'pick' ? pickScreen() : ui.screen === 'join' ? joinScreen() : welcomeScreen();
    if (!state) return loadingScreen();
    if (!state.me.character || ui.picking) return pickScreen();
    const stage = state.room.stage;
    if (stage !== 'lobby' && state.me.satOut) return sittingOutScreen();
    if (stage === 'imposter' && state.imposter) return imposterScreen();
    if (stage === 'charades' && state.charades) return charadesScreen();
    if (stage === 'hearts' && state.hearts) return heartsScreen();
    if (stage === 'whoami' && state.whoami) return whoamiScreen();
    if (stage === 'likely' && state.likely) return likelyScreen();
    if (stage === 'gotcha' && state.gotcha) return gotchaScreen();
    if (stage === 'scale' && state.scale) return scaleScreen();
    if (ui.teamsOpen && state.me.isHost && state.room.game === 'charades') return teamsScreen();
    return lobbyScreen();
  }

  // The Number Scale row currently in the air, if any. Declared up here because
  // render() below reads it, and render() can run before the listeners are set up.
  let ordDrag = null;

  function render() {
    // A row being dragged is positioned by hand, outside the DOM the patcher builds.
    // Another bro locking in would otherwise redraw the list from under the finger.
    // The state is still applied; endOrderDrag renders as soon as the row lands.
    if (ordDrag) return;
    const html = screenHtml() + (session && state ? helpPopup() : '') + (ui.toast ? '<div class="toast" role="status" data-key="t' + ui.toast.id + '">' + esc(TM(ui.toast.text)) + '</div>' : '');
    const next = document.createElement('div');
    next.innerHTML = html;
    morphChildren(root, next);
  }

  // A tiny DOM patcher: keeps focus, typed text and running animations between updates.
  function sameNode(a, b) {
    if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) return false;
    if (a.nodeType === 1) {
      const ka = a.getAttribute('data-key');
      const kb = b.getAttribute('data-key');
      if (ka !== kb) return false;
    }
    return true;
  }
  function morph(from, to) {
    for (const attr of Array.from(from.attributes)) if (!to.hasAttribute(attr.name)) from.removeAttribute(attr.name);
    for (const attr of Array.from(to.attributes)) if (from.getAttribute(attr.name) !== attr.value) from.setAttribute(attr.name, attr.value);
    if (from.nodeName === 'INPUT') {
      if (from.type !== 'file') {
        const want = to.getAttribute('value') || '';
        if (from.value !== want) from.value = want;
      }
      from.disabled = to.hasAttribute('disabled');
      return;
    }
    if (from.nodeName === 'BUTTON') from.disabled = to.hasAttribute('disabled');
    morphChildren(from, to);
  }
  function morphChildren(from, to) {
    const oldKids = Array.from(from.childNodes);
    const newKids = Array.from(to.childNodes);
    newKids.forEach((n, i) => {
      const o = oldKids[i];
      if (!o) from.appendChild(n);
      else if (!sameNode(o, n)) from.replaceChild(n, o);
      else if (o.nodeType === 3 || o.nodeType === 8) {
        if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue;
      } else morph(o, n);
    });
    for (let i = newKids.length; i < oldKids.length; i++) from.removeChild(oldKids[i]);
  }

  // Shrinks a photo on the phone before upload, so it travels fast.
  function shrinkImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const max = 360;
        const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('That file isn\u2019t a picture we can use'));
      };
      img.src = url;
    });
  }

  // Joins or creates the room with the name typed on the join screen.
  async function enterRoom(character) {
    const name = ui.name.trim();
    const body = { name, vibe: ui.vibe, lang, character };
    const data = ui.mode === 'create'
      ? await api('POST', '/api/rooms', body)
      : await api('POST', '/api/rooms/' + ui.code + '/join', body);
    saveSession({ code: data.code, token: data.token, playerId: data.playerId });
    try { localStorage.setItem('bros.profile', JSON.stringify({ name, vibe: ui.vibe })); } catch (e) { /* ignore */ }
    history.replaceState(null, '', '/r/' + data.code);
    ui.picking = false;
    ui.pickSel = null;
    ui.pickLost = false;
    ui.roomTaken = [];
    ui.screen = 'join';
    state = null;
    connect();
  }

  // "Pick your look" before joining: the room's taken characters, refreshed every few seconds.
  function openPrePick(mode, taken) {
    ui.mode = mode;
    ui.roomTaken = taken;
    ui.pickSel = null;
    ui.pickLost = false;
    ui.screen = 'pick';
    if (!ui.name.trim()) focusSoon('name');
  }
  async function refreshTaken() {
    if (session || ui.screen !== 'pick' || ui.mode !== 'join') return;
    try {
      const info = await api('GET', '/api/rooms/' + ui.code);
      if (session || ui.screen !== 'pick') return;
      if (!info.exists) {
        ui.screen = 'join';
        toast('That room has closed');
      } else {
        ui.roomTaken = info.taken || [];
        const grabbed = ui.pickSel && takenBy(ui.pickSel);
        if (grabbed) {
          ui.pickSel = null;
          ui.pickLost = true;
          toast(T('{name} just took that one', { name: grabbed.name }));
        }
      }
      render();
    } catch (e) { /* offline: try again next tick */ }
  }
  setInterval(refreshTaken, 2500);

  // ---------- actions from taps ----------

  const actions = {
    lang(el) {
      const next = el.dataset.lang === 'he' ? 'he' : 'en';
      if (next === lang) return;
      if (state && session) {
        if (!state.me.isHost) return;
        send('setLang', { lang: next });
      }
      setLang(next);
      render();
    },
    help(el) {
      if (!RULES[el.dataset.game]) return;
      ui.help = { game: el.dataset.game, step: 0 };
      render();
      const close = root.querySelector('.help-card [data-act="helpClose"]');
      if (close) close.focus();
    },
    helpStep(el) {
      if (!ui.help) return;
      const max = RULES[ui.help.game].length - 1;
      ui.help.step = Math.max(0, Math.min(max, ui.help.step + Number(el.dataset.d)));
      render();
    },
    helpClose() {
      ui.help = null;
      render();
    },
    helpBackdrop(el, e) {
      if (e.target === el) actions.helpClose();
    },
    toJoin() {
      ui.screen = 'join';
      render();
      focusSoon(ui.name.trim() ? 'code' : 'name');
    },
    welcome() {
      ui.screen = 'welcome';
      render();
    },
    async goJoin() {
      if (ui.code.length !== 4) return focusSoon('code');
      if (ui.busy) return;
      ui.busy = true;
      render();
      try {
        const info = await api('GET', '/api/rooms/' + ui.code);
        if (!info.exists) toast('No room with that code. Check with the host!');
        else {
          if (info.lang) setLang(info.lang);
          openPrePick('join', info.taken || []);
        }
      } catch (e) {
        toast(e.message);
      }
      ui.busy = false;
      render();
    },
    create() {
      if (ui.busy) return;
      openPrePick('create', []);
      render();
    },
    pickBack() {
      ui.screen = 'join';
      ui.roomTaken = [];
      render();
    },
    moreBots() { send('setBots', { count: (state.room.bots || 0) + 1 }); },
    fewerBots() { send('setBots', { count: (state.room.bots || 0) - 1 }); },
    pickSel(el) {
      ui.pickSel = el.dataset.id;
      ui.pickLost = false;
      render();
    },
    async pickDone() {
      const id = ui.pickSel;
      const name = ui.name.trim();
      if (!id || !name || ui.busy || ui.pickLost) return;
      ui.busy = true;
      render();
      if (!session) {
        // Not in the room yet: join (or create it) with the name and the character together.
        try {
          await enterRoom(id);
        } catch (e) {
          toast(e.message);
          if (e.status === 409) refreshTaken();
        }
        ui.busy = false;
        render();
        return;
      }
      let ok = true;
      if (name !== state.me.name) ok = await send('setName', { name });
      if (ok && id !== state.me.character) ok = await send('pickCharacter', { character: id });
      ui.busy = false;
      if (ok) {
        ui.picking = false;
        window.scrollTo(0, 0);
      }
      render();
    },
    pickOpen() {
      ui.picking = true;
      ui.pickLost = false;
      ui.pickSel = state.me.character;
      ui.name = state.me.name;
      ui.kickId = null;
      render();
      window.scrollTo(0, 0);
    },
    pickClose() {
      ui.picking = false;
      ui.name = state.me.name;
      render();
    },
    toTop() {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    async leave() {
      if (!confirmTap('leave')) return;
      await send('leave');
      dropSession('You left the room');
    },
    sitOut() {
      if (!confirmTap('sitout')) return;
      send('sitOut');
    },
    async invite() {
      const url = location.origin + '/r/' + state.room.code;
      const text = T('Join my Bros room! Code: {code}', { code: state.room.code });
      try {
        if (navigator.share) {
          await navigator.share({ title: 'Bros', text, url });
          return;
        }
        await navigator.clipboard.writeText(url);
        toast('Invite link copied!');
      } catch (e) {
        if (e && e.name === 'AbortError') return;
        toast('Room code: ' + state.room.code);
      }
    },
    setGame(el) { send('setGame', { game: el.dataset.game }); },
    imposters(el) { send('setImposters', { count: state.room.settings.imposters + Number(el.dataset.d) }); },
    likelyRounds(el) { send('setLikelyRounds', { rounds: Number(el.dataset.rounds) }); },
    likelySeconds(el) { send('setLikelySeconds', { seconds: Number(el.dataset.seconds) }); },
    likelyCat(el) { send('setLikelyCat', { cat: el.dataset.cat }); },
    likelySelf() { send('setLikelySelf', { on: !state.room.settings.likelySelf }); },
    likelyVoters() { send('setLikelyVoters', { on: !state.room.settings.likelyVoters }); },
    likelyVote(el) { send('likelyVote', { playerId: el.dataset.id }); },
    likelySkip() { send('likelySkip'); },
    likelyReveal() { send('likelyReveal'); },
    likelyNext() { send('likelyNext'); },
    likelyAgain() { send('likelyAgain'); },
    askOpen() { ui.asking = true; render(); },
    askClose() { ui.asking = false; ui.ask = ''; ui.askQ = ''; ui.askLow = ''; ui.askHigh = ''; render(); },

    // don't get got
    gotchaTokens(el) { send('setGotchaTokens', { n: Number(el.dataset.n) }); },
    gotchaRerolls(el) { send('setGotchaRerolls', { n: Number(el.dataset.n) }); },
    gotchaCooldown(el) { send('setGotchaCooldown', { n: Number(el.dataset.n) }); },
    gotchaReveal() { send('setGotchaReveal', { on: !state.room.settings.gotchaRevealNow }); },
    gotchaRefresh() { send('setGotchaRefresh', { on: !state.room.settings.gotchaFinalRefresh }); },
    missionDone() { ui.peeking = false; send('missionDone'); },
    bustedOpen() { ui.busted = true; ui.accusing = false; ui.peeking = false; render(); },
    bustedClose() { ui.busted = false; render(); },
    accuseOpen() { ui.accusing = true; ui.busted = false; ui.peeking = false; render(); },
    accuseClose() { ui.accusing = false; render(); },
    missionCaught(el) { ui.busted = false; ui.peeking = false; send('missionCaught', { byId: el.dataset.who || null }); },
    missionMisfire(el) { ui.accusing = false; send('missionMisfire', { atId: el.dataset.at || null }); },
    missionUndo() { send('missionUndo'); },
    missionReroll() { ui.peeking = false; send('missionReroll'); },
    gotchaEnd() { if (!confirmTap('gotchaend')) return; send('gotchaEnd'); },
    gotchaAgain() { send('gotchaAgain'); },

    // number scale
    scaleMax(el) { send('setScaleMax', { max: Number(el.dataset.max) }); },
    scaleCat(el) { send('toggleScaleCat', { cat: el.dataset.cat }); },
    scaleScoring() { send('setScaleScoring', { on: !state.room.settings.scaleScoring }); },
    sendClue() {
      const text = (ui.clue != null ? ui.clue : (state.scale ? state.scale.myClue : '')).trim();
      if (!text) return;
      ui.clue = null;
      send('scaleClue', { text });
    },
    scaleToOrder() { send('scaleToOrder'); },
    scaleClock() { send('scaleClock'); },
    reactOpen(el) {
      const on = el.getAttribute('data-on');
      ui.reactFor = ui.reactFor === on ? null : on;
      render();
    },
    react(el) {
      ui.reactFor = null;
      Sound.play('pop');
      send('scaleReact', { on: el.getAttribute('data-on'), emoji: el.getAttribute('data-emoji') });
    },
    scaleClockStop() { send('scaleClockStop'); },
    scaleSkip() { ui.clue = null; send('scaleSkip'); },
    scaleAskOpen() { ui.asking = true; render(); },
    scaleAsk() {
      const text = (ui.askQ || '').trim();
      if (!text) return;
      ui.asking = false; ui.clue = null;
      const low = (ui.askLow || '').trim();
      const high = (ui.askHigh || '').trim();
      ui.askQ = ''; ui.askLow = ''; ui.askHigh = '';
      send('scaleAsk', { text, low, high });
    },
    // Reordering is local until it is locked, so these two never touch the server.
    orderUp(el) { moveInOrder(el.dataset.id, -1); },
    orderDown(el) { moveInOrder(el.dataset.id, 1); },
    scaleLock() { send('scaleLock', { order: (ui.order || []).slice() }); },
    scaleUnlock() { send('scaleUnlock'); },
    scaleReveal() { if (!confirmTap('screveal')) return; send('scaleReveal'); },
    scaleNext() { send('scaleNext'); },
    scaleRevealAll() { send('scaleRevealAll'); },
    scaleSummary() { send('scaleSummary'); },
    scaleAgain() { ui.openGuess = null; ui.clue = null; send('scaleAgain'); },
    scaleEnd() { send('scaleEnd'); },
    openGuess(el) { ui.openGuess = ui.openGuess === el.dataset.id ? null : el.dataset.id; render(); },
    async likelyAsk() {
      const text = ui.ask.trim();
      if (!text) return;
      if (await send('likelyAsk', { text })) { ui.ask = ''; ui.asking = false; }
    },
    seconds(el) { send('setTurnSeconds', { seconds: Number(el.dataset.s) }); },
    deck(el) { send('setDeck', { deck: el.dataset.deck }); },
    table(el) { send('setTable', { table: el.dataset.table }); },
    decks(el) { send('setDecks', { count: state.room.settings.decks + Number(el.dataset.d) }); },
    addWord() {
      const text = ui.word.trim();
      if (!text) return;
      ui.word = '';
      render();
      send('addWord', { text });
      focusSoon('word');
    },
    removeWord(el) { send('removeWord', { wordId: el.dataset.id }); },
    async addPerson() {
      const name = ui.person.trim();
      const image = ui.personImage;
      if ((!name && !image) || ui.sending) return;
      ui.sending = true;
      render();
      const ok = await send('addPerson', { name, image });
      ui.sending = false;
      if (ok) {
        ui.person = '';
        ui.personImage = null;
      }
      render();
    },
    removePerson(el) { send('removePerson', { personId: el.dataset.id }); },
    kickToggle(el) {
      ui.kickId = ui.kickId === el.dataset.id ? null : el.dataset.id;
      render();
    },
    kick(el) {
      ui.kickId = null;
      send('kick', { playerId: el.dataset.id });
    },
    start() { send('start'); },
    openTeams() {
      ui.teamsOpen = true;
      ui.sel = null;
      render();
      window.scrollTo(0, 0);
    },
    closeTeams() {
      ui.teamsOpen = false;
      ui.sel = null;
      render();
      window.scrollTo(0, 0);
    },
    teamCount(el) {
      Sound.play('pop');
      ui.sel = null;
      send('setTeamCount', { count: state.room.teams.length + Number(el.dataset.d) });
    },
    shuffleTeams() {
      Sound.play('shuffle');
      ui.sel = null;
      send('shuffleTeams');
    },
    selectBro(el) {
      Sound.play('pop');
      ui.sel = ui.sel === el.dataset.id ? null : el.dataset.id;
      render();
    },
    moveTo(el) {
      const id = ui.sel;
      if (!id) return;
      Sound.play('move');
      ui.sel = null;
      render();
      send('assignTeam', { playerId: id, team: Number(el.dataset.team) });
    },
    mute() {
      Sound.setMuted(!Sound.isMuted());
      if (!Sound.isMuted()) Sound.play('pop');
      render();
    },
    toLobby() {
      if (!confirmTap('lobby')) return;
      send('toLobby');
    },
    toLobbyNow() { send('toLobby'); },

    // Imposter
    startTalk() { send('startTalk'); },
    nextSpeaker() { send('nextSpeaker'); },
    talkTimer() { send('talkTimer'); },
    startVote() { send('startVote'); },
    vote(el) {
      const im = state.imposter;
      if (!im || im.step !== 'vote' || im.myVote === el.dataset.id) return;
      send('vote', { playerId: el.dataset.id });
    },
    async guessWord() {
      const text = ui.guess.trim();
      if (!text || ui.busy) return;
      ui.busy = true;
      const ok = await send('guessWord', { text });
      ui.busy = false;
      if (ok) ui.guess = '';
      render();
    },
    skipGuess() {
      if (!confirmTap('skipGuess')) return;
      send('skipGuess');
    },
    keepTalking() { send('keepTalking'); },
    newRound() { send('newRound'); },

    // Charades
    startTurn() { send('startTurn'); },
    mark(el) { send('mark', { result: el.dataset.result }); },
    fixCall(el) { send('fixCall', { index: Number(el.dataset.i) }); },
    nextTurn() { send('nextTurn'); },
    endGame() { send('endGame'); },
    rematch() { send('rematch'); },

    // 3 of Hearts
    draw(el) { send('draw', { index: Number(el.dataset.i) }); },
    skipDrawer() { send('skipDrawer'); },
    heartsAgain() { send('heartsAgain'); },

    // Guess Who
    gotIt() {
      if (!confirmTap('gotit')) return;
      send('gotIt');
    },
    revealAll() {
      if (!confirmTap('revealAll')) return;
      send('revealAll');
    },
    whoAgain() { send('whoAgain'); },
    whoTab(el) {
      ui.whoTab = el.dataset.tab;
      render();
      if (ui.whoTab === 'notes') focusSoon('noteq');
    },
    async addNote(el) {
      const q = ui.noteQ.trim();
      if (!q) return;
      ui.noteQ = '';
      render();
      const ok = await send('addNote', { q, a: el.dataset.a });
      if (!ok) ui.noteQ = q;
      render();
      focusSoon('noteq');
    },
    removeNote(el) { send('removeNote', { noteId: el.dataset.id }); },
  };

  function focusSoon(id) {
    setTimeout(() => {
      const el = document.getElementById(id);
      if (el && !el.disabled) el.focus();
    }, 60);
  }

  root.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled || !root.contains(el)) return;
    if (el.dataset.act === 'helpBackdrop' && e.target !== el) return;
    Sound.unlock();
    const fn = actions[el.dataset.act];
    if (fn) fn(el, e);
  });

  root.addEventListener('input', (e) => {
    const el = e.target;
    const model = el.dataset && el.dataset.model;
    if (!model) return;
    let value = el.value;
    if (model === 'code') {
      value = value.replace(/[^0-9]/g, '').slice(0, 4);
      if (el.value !== value) el.value = value;
    }
    ui[model] = value;
    render();
  });

  root.addEventListener('change', async (e) => {
    const el = e.target;
    if (!el.dataset || el.dataset.file !== 'photo' || !el.files || !el.files[0]) return;
    const file = el.files[0];
    el.value = '';
    try {
      ui.personImage = await shrinkImage(file);
      render();
      focusSoon('person');
    } catch (err) {
      toast(err.message);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (!ui.help) return;
    const max = RULES[ui.help.game].length - 1;
    if (e.key === 'Escape') actions.helpClose();
    const fwd = lang === 'he' ? 'ArrowLeft' : 'ArrowRight';
    const bwd = lang === 'he' ? 'ArrowRight' : 'ArrowLeft';
    if (e.key === fwd && ui.help.step < max) { ui.help.step++; render(); }
    else if (e.key === bwd && ui.help.step > 0) { ui.help.step--; render(); }
  });
  root.addEventListener('keydown', (e) => {
    const el = e.target;
    if (e.key === 'Enter' && el.dataset && el.dataset.enter) {
      e.preventDefault();
      const fn = actions[el.dataset.enter];
      if (fn) fn(el, e);
    }
    if ((e.key === ' ' || e.key === 'Enter') && el.hasAttribute && el.hasAttribute('data-peek') && !e.repeat) {
      e.preventDefault();
      startPeek();
    }
  });
  root.addEventListener('keyup', (e) => {
    if (e.target.hasAttribute && e.target.hasAttribute('data-peek')) stopPeek();
  });

  // Hold to peek. Three games hide something on the owner's own screen: the imposter's
  // word, a secret mission and a secret number. All of them are read the same way, so a
  // bro learns the gesture once.
  function startPeek() {
    if (!state) return;
    const stage = state.room.stage;
    const ok = (stage === 'imposter' && state.imposter && state.imposter.playing)
      || (stage === 'gotcha' && state.gotcha && state.gotcha.step === 'play')
      || (stage === 'scale' && state.scale);
    if (!ok) return;
    if (!ui.peeking) {
      ui.peeking = true;
      render();
    }
  }
  // Letting go of the card means "I'm ready". Still holding = not ready yet.
  function stopPeek() {
    if (ui.peeking) {
      ui.peeking = false;
      const im = state && state.imposter;
      if (im && im.playing && im.step === 'cards' && !im.seen.includes(state.me.id)) send('peek');
      render();
    }
  }
  root.addEventListener('pointerdown', (e) => {
    if (e.target.closest('[data-peek]')) {
      e.preventDefault();
      startPeek();
    }
  });
  window.addEventListener('pointerup', stopPeek);
  window.addEventListener('pointercancel', stopPeek);
  window.addEventListener('blur', stopPeek);
  root.addEventListener('contextmenu', (e) => {
    if (e.target.closest('[data-peek]')) e.preventDefault();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopPeek();
  });

  // Messy pile (3 of Hearts): on your turn, drag cards around (everyone sees it) and tap one to flip it.
  let lastMoveSent = 0;
  let moveTimer = null;
  function sendMove(final) {
    if (!drag) return;
    const d = drag;
    const go = () => {
      moveTimer = null;
      lastMoveSent = Date.now();
      send('moveCard', { index: d.i, fx: Number(d.pos.fx.toFixed(4)), fy: Number(d.pos.fy.toFixed(4)) });
    };
    if (final) {
      if (moveTimer) clearTimeout(moveTimer);
      go();
      return;
    }
    if (moveTimer) return;
    const wait = Math.max(0, 120 - (Date.now() - lastMoveSent));
    moveTimer = setTimeout(go, wait);
  }
  root.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('[data-pc]');
    if (!el || !state || !state.hearts || !ui.pile) return;
    const he = state.hearts;
    if (he.step !== 'draw' || he.current !== state.me.id) return; // only the bro whose turn it is moves cards
    const area = el.closest('[data-pile]');
    if (!area) return;
    const i = Number(el.dataset.pc);
    const start = cardPos(he, ui.pile, i);
    if (!start) return;
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    const rect = area.getBoundingClientRect();
    el.style.zIndex = 99998;
    drag = { el, i, id: e.pointerId, sx: e.clientX, sy: e.clientY, fx: start.fx, fy: start.fy, w: Math.max(1, rect.width - 64), h: Math.max(1, rect.height - 90), moved: false, pos: null };
  });
  root.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.sx;
    const dy = e.clientY - drag.sy;
    if (!drag.moved && Math.hypot(dx, dy) < 7) return;
    drag.moved = true;
    const base = ui.pile.pos[drag.i];
    drag.pos = {
      fx: Math.min(1.05, Math.max(-0.05, drag.fx + dx / drag.w)),
      fy: Math.min(1.05, Math.max(-0.05, drag.fy + dy / drag.h)),
      r: base ? base.r : 0,
      z: 99998,
    };
    drag.el = root.querySelector('[data-pc="' + drag.i + '"]') || drag.el;
    drag.el.classList.add('drag');
    drag.el.style.left = 'calc((100% - 64px) * ' + drag.pos.fx.toFixed(4) + ')';
    drag.el.style.top = 'calc((100% - 90px) * ' + drag.pos.fy.toFixed(4) + ')';
    sendMove(false);
  });
  function endDrag(e) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    const d = drag;
    if (d.moved && d.pos) {
      sendMove(true);
      const he = state && state.hearts;
      if (he) {
        he.moves = he.moves || {};
        const top = Object.values(he.moves).reduce((z, m) => Math.max(z, m.z), he.deckSize);
        he.moves[d.i] = { fx: d.pos.fx, fy: d.pos.fy, z: top + 1 };
      }
    }
    drag = null;
    d.el.classList.remove('drag');
    if (!d.moved && e && e.type === 'pointerup') {
      const he = state && state.hearts;
      const card = he && he.cards[d.i];
      if (he && he.step === 'draw' && he.current === state.me.id && card && !card.rank) {
        Sound.unlock();
        send('draw', { index: d.i });
        return;
      }
    }
    render();
  }
  root.addEventListener('pointerup', endDrag);
  root.addEventListener('pointercancel', endDrag);

  // ---------- dragging the Number Scale line ----------
  //
  // Only the handle starts a drag (`touch-action: none` is on the handle alone), so
  // the rest of the row still scrolls the page the way every other screen does. That
  // was the objection to a drag here and it is the part worth keeping. The arrows stay
  // next to it: they are the one-handed way, they work with a screen reader, and on a
  // long line they beat dragging a row past fifteen others.
  //
  // Rows move by transform only while the finger is down. Nothing is re-rendered and
  // ui.order is not touched until the row lands, so a half-finished drag cannot leave
  // the line in a state nobody chose.
  const ROW_GAP = 7; // .order-list gap

  function rowsNow(list) {
    return Array.from(list.querySelectorAll('.order-row'));
  }

  function setPos(row, n) {
    const pos = row.querySelector('.order-pos');
    if (pos && pos.textContent !== String(n)) pos.textContent = String(n);
  }

  root.addEventListener('pointerdown', (e) => {
    const grip = e.target.closest('[data-grip]');
    if (!grip || ordDrag) return;
    const row = grip.closest('.order-row');
    const list = row && row.closest('.order-list');
    if (!row || !list || list.classList.contains('locked')) return;
    const rows = rowsNow(list);
    const from = rows.indexOf(row);
    if (from < 0) return;
    e.preventDefault();
    try { grip.setPointerCapture(e.pointerId); } catch (err) { /* older browsers cope without */ }
    ordDrag = {
      id: e.pointerId,
      rows,
      ids: rows.map((r) => r.dataset.id),
      boxes: rows.map((r) => r.getBoundingClientRect()),
      from,
      to: from,
      y: e.clientY,
      moved: false,
    };
    row.classList.add('lift');
  });

  root.addEventListener('pointermove', (e) => {
    const d = ordDrag;
    if (!d || e.pointerId !== d.id) return;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.abs(dy) < 5) return; // a tap on the handle is not a drag
    d.moved = true;
    const mine = d.boxes[d.from];
    d.rows[d.from].style.transform = 'translateY(' + Math.round(dy) + 'px)';
    // Where the row would land: how many of the others it has been carried past.
    const centre = mine.top + mine.height / 2 + dy;
    let to = 0;
    for (let i = 0; i < d.boxes.length; i++) {
      if (i === d.from) continue;
      if (d.boxes[i].top + d.boxes[i].height / 2 < centre) to++;
    }
    const step = mine.height + ROW_GAP;
    for (let i = 0; i < d.rows.length; i++) {
      if (i === d.from) continue;
      let shift = 0;
      let at = i;
      if (to > d.from && i > d.from && i <= to) { shift = -step; at = i - 1; }
      else if (to < d.from && i >= to && i < d.from) { shift = step; at = i + 1; }
      d.rows[i].style.transform = shift ? 'translateY(' + shift + 'px)' : '';
      // The numbers have to follow the row under the finger, or the line reads as
      // 1, 2, 3 with a 1 sitting in third place.
      setPos(d.rows[i], at + 1);
    }
    setPos(d.rows[d.from], to + 1);
    if (to !== d.to) { d.to = to; Sound.play('move'); }
  });

  function endOrderDrag(e) {
    const d = ordDrag;
    if (!d || (e && e.pointerId !== d.id)) return;
    ordDrag = null;
    for (const r of d.rows) { r.style.transform = ''; r.classList.remove('lift'); }
    // Only commit if the line on screen is still the line we are holding. A bro who
    // joined or bowed out mid-drag rebuilds it, and reordering the old one would
    // shuffle the wrong names.
    const live = ui.order;
    const same = live && live.length === d.ids.length && d.ids.every((id) => live.includes(id));
    if (d.moved && d.to !== d.from && same) {
      const next = d.ids.slice();
      next.splice(d.to, 0, next.splice(d.from, 1)[0]);
      ui.order = next;
      Sound.play('move');
    }
    render();
  }
  root.addEventListener('pointerup', endOrderDrag);
  root.addEventListener('pointercancel', endOrderDrag);

  // Clock: redraw timers and play countdown sounds (Charades only).
  setInterval(() => {
    if (!state) return;
    const ch = state.charades;
    const im = state.imposter;
    let active = false;
    if (ch && ch.step === 'countdown' && ch.countdownEndsAt) {
      active = true;
      const s = secondsLeft(ch.countdownEndsAt);
      const key = 'cd' + s;
      if (s > 0 && lastSecond !== key) {
        lastSecond = key;
        Sound.play('beep');
      }
    } else if (ch && ch.step === 'act' && ch.endsAt) {
      active = true;
      const s = secondsLeft(ch.endsAt);
      const key = 'act' + s;
      if (s > 0 && s <= 10 && lastSecond !== key) {
        lastSecond = key;
        Sound.play('tick');
      }
    } else if (im && im.step === 'talk' && im.timer.running) {
      active = true;
    }
    const lk = state.likely;
    if (lk && lk.step === 'vote' && lk.endsAt) {
      active = true;
      const s = secondsLeft(lk.endsAt);
      const key = 'lk' + s;
      if (s > 0 && s <= 5 && lastSecond !== key) {
        lastSecond = key;
        Sound.play('tick');
      }
    }
    // Don't Get Got has two counting-down things on screen: the five-second undo and
    // the cooldown after a catch. Neither gets a broadcast per second, so they only
    // move if the page repaints itself.
    // Number Scale's clock is started by hand, so there is no broadcast per second
    // behind it either.
    const nsc = state.scale;
    if (nsc && nsc.endsAt && (nsc.step === 'clues' || nsc.step === 'order')) {
      active = true;
      const s = secondsLeft(nsc.endsAt);
      const key = 'ns' + s;
      if (s > 0 && s <= 5 && lastSecond !== key) {
        lastSecond = key;
        Sound.play('tick');
      }
    }
    const gt = state.gotcha;
    if (gt && gt.step === 'play') {
      if (gt.pending && gt.pending.until > now()) active = true;
      if (!gt.mission && gt.coolUntil && gt.coolUntil > now()) active = true;
    }
    if (active) render();
  }, 250);

  // ---------- start ----------

  try {
    const profile = JSON.parse(localStorage.getItem('bros.profile') || 'null');
    if (profile) {
      ui.name = profile.name || '';
      ui.vibe = profile.vibe || 0;
    }
  } catch (e) { /* ignore */ }

  // Tell the server this phone opened the site, so "how many bros came by" can be
  // answered. The id is random, made here, and means nothing anywhere else: no name,
  // no room, nothing typed. Clearing site data throws it away and a new one is made.
  function ping() {
    let aid = '';
    try {
      aid = localStorage.getItem('bros.aid') || '';
      if (!/^[A-Za-z0-9_-]{8,24}$/.test(aid)) {
        aid = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6);
        localStorage.setItem('bros.aid', aid);
      }
    } catch (e) { aid = ''; } // private mode: it still counts as a visit, just not a unique one
    try {
      fetch('/api/t', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aid }),
        keepalive: true,
      }).catch(() => {});
    } catch (e) { /* counting must never break the app */ }
  }

  const link = location.pathname.match(/^\/r\/([0-9]{4})\/?$/);
  if (link) {
    const code = link[1].toUpperCase();
    if (session && session.code !== code) saveSession(null);
    ui.code = code;
    if (!session) history.replaceState(null, '', '/');
  }
  if (session) {
    history.replaceState(null, '', '/r/' + session.code);
    connect();
  }
  applyLang();
  render();
  ping();
  if (link && !session) {
    ui.screen = 'join';
    render();
    focusSoon(ui.name.trim() ? 'code' : 'name');
  }
})();
