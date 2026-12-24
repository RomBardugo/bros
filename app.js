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
    race: { name: 'The Race', color: 'var(--coral)', icon: 'flag' },
  };
  const GAME_ORDER = ['imposter', 'charades', 'hearts', 'whoami', 'likely', 'race'];
  const RACE_TRACKS = [['short', 'Short'], ['medium', 'Medium'], ['long', 'Long']];
  const RACE_SERIES_CHOICES = [1, 3, 5];
  const RACE_SABS = [['banana', '\uD83C\uDF4C'], ['freeze', '\u2744\uFE0F'], ['fog', '\uD83C\uDF2B\uFE0F'], ['fake', '\uD83C\uDFAD'], ['lightning', '\u26A1']];
  const LIKELY_ROUND_CHOICES = [5, 10, 15, 20];
  const LIKELY_SECOND_CHOICES = [10, 15, 30];
  const LIKELY_CATS = [
    ['Mixed', 'A bit of everything'],
    ['Friends', 'Nights out and group chats'],
    ['Family', 'Holidays and the family table'],
    ['Awkward', 'Moments you want to forget'],
    ['Grown-up', 'Money, work and growing up'],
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
      await api('POST', '/api/rooms/' + session.code + '/actions', Object.assign({ token: session.token, type }, extra || {}));
      return true;
    } catch (e) {
      if (e.status === 401) dropSession(e.message);
      else toast(e.message);
      return false;
    }
  }

  function connect() {
    if (!session) return;
    if (stream) stream.close();
    const url = '/api/rooms/' + session.code + '/events?token=' + encodeURIComponent(session.token);
    stream = new EventSource(url);
    stream.addEventListener('state', (ev) => {
      const next = JSON.parse(ev.data);
      online = true;
      failures = 0;
      offset = next.serverNow - Date.now();
      const prev = state;
      state = next;
      if (next.room.settings.lang) setLang(next.room.settings.lang);
      const grabbed = ui.pickSel && ui.pickSel !== next.me.character && next.room.players.find((p) => p.character === ui.pickSel && p.id !== next.me.id);
      if (grabbed && (ui.picking || !next.me.character)) {
        ui.pickSel = null;
        ui.pickLost = true; // don't let "That's me" silently pick a different one
        toast(T('{name} just took that one', { name: grabbed.name }));
      }
      react(prev, next);
      render();
    });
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

    // The race simulation runs only while this phone is actually running.
    const pr = prev && prev.race;
    const nr = next.race;
    if (!nr || nr.step !== 'run' || nr.watching || (nr.me && nr.me.done)) {
      if (sim.on) raceStop();
    } else if (!sim.on || !pr || pr.step !== 'run' || pr.heat !== nr.heat) {
      raceStart(nr.heat);
    } else if (nr.me) {
      // the server is the one that knows how far I really am
      if (Math.abs(nr.me.at - sim.at) > 6) sim.at = nr.me.at;
    }
    if (nr && pr && nr.step === 'podium' && pr.step === 'run') Sound.play('win');
    if (nr && nr.me && nr.me.hitKind && (!pr || !pr.me || pr.me.hitKind !== nr.me.hitKind || pr.me.hitBy !== nr.me.hitBy)) {
      Sound.play('miss');
      if (navigator.vibrate) { try { navigator.vibrate([40, 60, 40]); } catch (e) { /* no buzz */ } }
    }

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
    flag: '<path d="M6 21V4"/><path d="M6 5h12v8H6z"/><path d="M6 9h12"/><path d="M12 5v8"/>',
    jump: '<path d="M4 19h16"/><path d="M12 15V5"/><path d="M7 10l5-5 5 5"/>',
    swerve: '<path d="M6 21v-7a6 6 0 016-6h6"/><path d="M15 4l5 4-5 4"/>',
    shoe: '<path d="M3 17h10l5 3H3z"/><path d="M6 17V8"/>',
    bolt: '<path d="M13 2 5 14h6l-1 8 9-12h-6z"/>',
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
      { icon: 'score', title: 'The reveal', text: 'Votes pop up together. Most votes wins the title \u2014 a tie means everyone tied gets it.' },
      { icon: 'crown', title: 'Titles of the night', text: 'After the last round, four titles go out from all the votes.' },
    ],
    race: [
      { icon: 'shoe', title: 'Run the rhythm', text: 'Tap Left, Right, Left in time. Steady beats fast \u2014 the pace bar caps out either way.' },
      { icon: 'jump', title: 'Two verbs', text: 'Jump what sticks up. Swerve round what lies flat. A see-through block is fake \u2014 run straight through.' },
      { icon: 'bolt', title: 'Sabotage', text: 'Clean jumps charge your bolt. Tap a bro in the standings to aim, then fire.' },
      { icon: 'flag', title: 'Points', text: 'First over the line takes the most. Points add up over the series.' },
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

  function welcomeScreen() {
    return '<div class="screen welcome">' +
      '<div class="welcome-top"><h1 class="welcome-logo">Bros</h1><p>' + T('Your friends. Your phones. Game on.') + '</p></div>' +
      '<img class="welcome-art" src="/art/welcome-crew.svg" alt="' + T('Five friends in a group hug, with Bro in the middle') + '">' +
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
    let sel = ui.pickSel && CHAR_BY_ID[ui.pickSel] && !takenBy(ui.pickSel) ? ui.pickSel : null;
    if (!sel) sel = mine || (CHARS.find((c) => !takenBy(c.id)) || {}).id || null;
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
      const holder = takenBy(ch.id);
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
      const need = 3 - n;
      if (need > 0) return { ok: false, hint: T('Need {more} to start', { more: plural(need, 'more bro') }) };
      return { ok: true, hint: T('{bros} \u00B7 {n} rounds \u00B7 {cat}', { bros: plural(n, 'bro'), n: r.settings.likelyRounds, cat: esc(T(r.settings.likelyCat)) }) };
    }
    if (r.game === 'race') {
      if (n < 2) return { ok: false, hint: T('Need 1 more bro to start') };
      const trackName = (id) => (RACE_TRACKS.find((o) => o[0] === id) || ['', id])[1];
      const racers = Math.min(n, 8);
      return { ok: true, hint: T('{bros} \u00B7 {track} \u00B7 {races}', {
        bros: plural(racers, 'bro'), track: esc(T(trackName(r.settings.raceTrack))), races: plural(r.settings.raceSeries, 'race') }) };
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
    const full = r.myWords.length >= r.wordsPerPlayer;
    return '<section class="word-box">' +
      '<div class="row between"><label for="word" class="display" style="font-size:21px">' + T('Drop words in the hat') + '</label><span style="font-weight:900;font-size:14px">' + r.myWords.length + ' / ' + r.wordsPerPlayer + '</span></div>' +
      '<div class="row">' +
        '<input id="word" class="field" data-model="word" data-enter="addWord" value="' + esc(ui.word) + '" maxlength="30" placeholder="' + (full ? T('That\'s your 5!') : T('e.g. Penguin')) + '" autocomplete="off"' + dis(full) + '>' +
        '<button class="icon-btn square pop" style="width:48px;height:48px;background:var(--yellow)" data-act="addWord" aria-label="' + T('Add word') + '"' + dis(full || !ui.word.trim()) + '>' + icon('plus', 22, 3) + '</button>' +
      '</div>' +
      (r.myWords.length ? '<div class="row wrap" style="gap:6px">' + r.myWords.map((w) =>
        '<span class="word-chip popin" data-key="' + esc(w.id) + '">' + esc(w.text) + '<button data-act="removeWord" data-id="' + esc(w.id) + '" aria-label="' + T('Remove {name}', { name: esc(w.text) }) + '">×</button></span>'
      ).join('') + '</div>' : '<div class="small">' + T('Only you can see your words.') + '</div>') +
      '<div class="small">' + T('Up to 5 each. Your team never gets its own words. Not enough? We fill in the rest.') + '</div>' +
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
      return '<section class="card flat col" style="padding:12px 14px;gap:12px">' +
          '<div class="set-row stack"><span class="set-name">' + T('Rounds') + '<span class="set-sub">' + T('Questions for the whole night') + '</span></span>' +
            seg('likelyRounds', 'rounds', LIKELY_ROUND_CHOICES.map((n) => [String(n), String(n)]), String(st.likelyRounds)) + '</div>' +
          '<div class="set-row stack"><span class="set-name">' + T('Time to vote') + '<span class="set-sub">' + T('The reveal jumps in once everyone is in') + '</span></span>' +
            seg('likelySeconds', 'seconds', LIKELY_SECOND_CHOICES.map((n) => [String(n), n + 's']), String(st.likelySeconds)) + '</div>' +
        '</section>' +
        '<section class="card flat col" style="padding:12px 14px;gap:8px">' +
          '<span class="set-name">' + T('Questions') + '<span class="set-sub">' + (cat ? T(cat[1]) : '') + '</span></span>' +
          '<div class="cat-wrap">' + LIKELY_CATS.map((c) =>
            '<button class="cat' + (st.likelyCat === c[0] ? ' on' : '') + '" data-act="likelyCat" data-cat="' + esc(c[0]) + '">' + esc(T(c[0])) + '</button>').join('') + '</div>' +
        '</section>' +
        '<section class="card flat col" style="padding:12px 14px;gap:12px">' +
          '<div class="set-row"><span class="set-name">' + T('Vote for yourself') + '<span class="set-sub">' + T('Let a bro pick their own name') + '</span></span>' +
            '<button class="toggle' + (st.likelySelf ? ' on' : '') + '" data-act="likelySelf" role="switch" aria-checked="' + !!st.likelySelf + '" aria-label="' + T('Vote for yourself') + '"><i></i></button></div>' +
          '<div class="set-row"><span class="set-name">' + T('Show who voted') + '<span class="set-sub">' + T('Names under each bro at the reveal') + '</span></span>' +
            '<button class="toggle' + (st.likelyVoters ? ' on' : '') + '" data-act="likelyVoters" role="switch" aria-checked="' + !!st.likelyVoters + '" aria-label="' + T('Show who voted') + '"><i></i></button></div>' +
        '</section>';
    }
    if (r.game === 'race') {
      const st = r.settings;
      const trackName = (id) => (RACE_TRACKS.find((o) => o[0] === id) || ['', id])[1];
      const sabNames = { banana: 'Banana', freeze: 'Freeze', fog: 'Fog', fake: 'Fake block', lightning: 'Lightning' };
      if (!host) {
        return '<section class="card flat col" style="padding:12px 14px;gap:6px">' +
          '<span class="set-name">' + T('The Race') + '</span>' +
          '<span class="set-sub">' + T('{track} track \u00B7 {races} \u00B7 {sab}', {
            track: esc(T(trackName(st.raceTrack))), races: plural(st.raceSeries, 'race'),
            sab: st.raceSab ? T('sabotage on') : T('clean race'),
          }) + '</span>' +
        '</section>';
      }
      return '<section class="card flat col" style="padding:12px 14px;gap:12px">' +
          '<div class="set-row stack"><span class="set-name">' + T('Track') + '<span class="set-sub">' + T('Medium is about 35 seconds') + '</span></span>' +
            '<div class="seg">' + RACE_TRACKS.map((o) =>
              '<button class="' + (st.raceTrack === o[0] ? 'on' : '') + '" data-act="raceTrack" data-track="' + o[0] + '">' + esc(T(o[1])) + '</button>').join('') + '</div></div>' +
          '<div class="set-row stack"><span class="set-name">' + T('Races') + '<span class="set-sub">' + T('Points add up over the series') + '</span></span>' +
            '<div class="seg">' + RACE_SERIES_CHOICES.map((n) =>
              '<button class="' + (st.raceSeries === n ? 'on' : '') + '" data-act="raceSeries" data-races="' + n + '">' + n + '</button>').join('') + '</div></div>' +
        '</section>' +
        '<section class="card flat col" style="padding:12px 14px;gap:8px">' +
          '<div class="set-row"><span class="set-name">' + T('Sabotage') + '<span class="set-sub">' + T('Off means a clean race \u2014 hazards only') + '</span></span>' +
            '<button class="toggle' + (st.raceSab ? ' on' : '') + '" data-act="raceSab" role="switch" aria-checked="' + !!st.raceSab + '" aria-label="' + T('Sabotage') + '"><i></i></button></div>' +
          (st.raceSab
            ? '<div class="cat-wrap">' + RACE_SABS.map((k) =>
                '<button class="cat' + (st.raceSabs.indexOf(k[0]) >= 0 ? ' on' : '') + '" data-act="raceSabKind" data-kind="' + k[0] + '">' + k[1] + ' ' + esc(T(sabNames[k[0]])) + '</button>').join('') + '</div>'
            : '') +
        '</section>' +
        '<section class="card flat dashed" style="padding:12px 14px;text-align:center;font-size:14px">' +
          T('Same hazards for everyone, in the same places.') + '<br>' +
          T('Up to 8 bros in a race \u2014 the rest watch this one out.') +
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
    "race": "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 164 150\"><path d=\"M110 128 L110 20\" stroke=\"#2E211E\" stroke-width=\"5\" stroke-linecap=\"round\"/><path d=\"M110 22 h42 v30 h-42z\" fill=\"#fff\" stroke=\"#2E211E\" stroke-width=\"4.5\" stroke-linejoin=\"round\"/><path d=\"M110 22h10.5v10H110zm21 0h10.5v10H131zm-10.5 10H131v10h-10.5zM110 42h10.5v10H110zm21 0h10.5v10H131z\" fill=\"#2E211E\"/><path d=\"M22 110 h86\" stroke=\"#2E211E\" stroke-width=\"4.5\" stroke-linecap=\"round\"/><path d=\"M14 84 h28 M10 98 h22\" stroke=\"#2E211E\" stroke-width=\"4.5\" stroke-linecap=\"round\" opacity=\".5\"/><g transform=\"translate(56 104) rotate(-6)\"><path d=\"M-20 4 Q-14 -14 2 -16 Q-4 -2 16 2 Q2 12 -20 4 Z\" fill=\"#F4AC36\" stroke=\"#2E211E\" stroke-width=\"4\" stroke-linejoin=\"round\"/><path d=\"M2 -16 Q10 -20 14 -14\" fill=\"none\" stroke=\"#2E211E\" stroke-width=\"4\" stroke-linecap=\"round\"/></g></svg>"
  };
  const GAME_LINES = { imposter: 'One of you is faking', charades: 'Act, no talking', hearts: 'Draw it and win', whoami: 'Who did you get?', likely: 'Vote for a bro', race: 'Run, jump, sabotage' };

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
        '<div class="row between"><p class="room-code">' + T('Room') + ' <b dir="ltr">' + esc(r.code) + '</b></p>' +
          '<div class="row" style="gap:8px"><button class="dark-pill" data-act="invite">' + T('Invite') + '</button></div></div>' +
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
  function gameScreen(cls, band, body, before) {
    return '<div class="screen game' + (cls ? ' ' + cls : '') + '">' + offlineBar() + (before || '') + band + '<div class="game-body">' + body + '</div></div>';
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
      const win = r.winners.includes(t.id);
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
    const title = r.winners.length > 1
      ? T('It\u2019s a tie: {names}', { names: who.join(' + ') })
      : r.winners[0] === state.me.id
        ? T('That\u2019s you!')
        : T('{name} takes it', { name: who[0] || '' });
    return '<div class="title-card"><span class="emoji">\uD83D\uDC51</span><b>' + title + '</b>' +
        '<span class="who">' + T('{n} of {total} votes', { n: top, total: r.total }) + '</span></div>' +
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
    const awards = [
      award('\uD83C\uDFC6', T('Pick of the night'), t.pick, T('{votes} all night', { votes: plural(t.pick.n, 'vote') }), true),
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
        ? '<button class="cta" data-act="likelyAgain">' + T('Play again') + '</button><button class="cta ghost" data-act="toLobby">' + T('Back to the games') + '</button>'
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

  // ---------- The Race ----------
  // The server lays out the track and owns the standings, the clock and sabotage.
  // Everything between taps runs here, on your own phone, at the screen's own rate:
  // waiting for a round trip on every footstep would make running feel like mud.

  const RACE_TOP_SPEED = 8;        // metres a second at full pace
  const RACE_PACE_MAX = 1.2;       // you can tap past full pace; it just buys nothing
  const RACE_PACE_GAIN = 0.22;     // one footstep, in step
  const RACE_PACE_DROP = 0.5;      // pace lost per second when you stop tapping
  const RACE_WINDOW = 3.6;         // metres either side of a hazard where a verb counts
  const RACE_TICK_MS = 320;        // how often we tell the server where we are

  const sim = {
    on: false,
    at: 0,            // metres
    pace: 0,
    foot: 'l',        // the foot that goes next
    last: 0,          // timestamp of the last frame
    stumbleUntil: 0,
    earlyAt: 0,       // last tap that came in before the hazard was close enough
    cleared: {},      // hazard index -> 'clean' | 'hit'
    flash: null,      // { text, kind, until }
    sentAt: 0,
    clean: 0,         // clean hazards not yet reported
    frame: null,
    heat: 0,
  };

  function raceObstacles() {
    return (state && state.race && state.race.obstacles) || [];
  }

  // The hazard you are running at: the next one you have not dealt with.
  function raceNext() {
    const obs = raceObstacles();
    for (let i = 0; i < obs.length; i++) {
      if (sim.cleared[i]) continue;
      if (obs[i].at > sim.at - RACE_WINDOW) return { i, o: obs[i], gap: obs[i].at - sim.at };
    }
    return null;
  }

  function raceStop() {
    sim.on = false;
    if (sim.frame) cancelAnimationFrame(sim.frame);
    sim.frame = null;
  }

  function raceStart(heat) {
    raceStop();
    sim.on = true;
    sim.at = 0;
    sim.pace = 0;
    sim.foot = 'l';
    sim.last = performance.now();
    sim.stumbleUntil = 0;
    sim.earlyAt = 0;
    sim.cleared = {};
    sim.flash = null;
    sim.sentAt = 0;
    sim.clean = 0;
    sim.heat = heat;
    sim.frame = requestAnimationFrame(raceFrame);
  }

  function raceSay(text, kind) {
    sim.flash = { text, kind, until: performance.now() + 900 };
  }

  function raceFrame(ms) {
    if (!sim.on) return;
    sim.frame = requestAnimationFrame(raceFrame);
    const rc = state && state.race;
    if (!rc || rc.step !== 'run' || !rc.me || rc.me.done) { raceStop(); render(); return; }
    const dt = Math.min(0.1, Math.max(0, (ms - sim.last) / 1000));
    sim.last = ms;

    sim.pace = Math.max(0, sim.pace - RACE_PACE_DROP * dt);
    let speed = RACE_TOP_SPEED * Math.min(1, sim.pace);
    if (ms < sim.stumbleUntil) speed *= 0.35;
    if (rc.me.frozenFor > 0) speed = 0;
    else if (rc.me.slowedFor > 0) speed *= 0.5;

    const before = sim.at;
    sim.at = Math.min(rc.length, sim.at + speed * dt);

    // a hazard you ran straight into without doing anything about it
    const obs = raceObstacles();
    for (let i = 0; i < obs.length; i++) {
      if (sim.cleared[i]) continue;
      if (before <= obs[i].at && sim.at > obs[i].at) {
        if (obs[i].fake) { sim.cleared[i] = 'clean'; sim.clean += 1; raceSay(T('Fake \u2014 ran right through'), 'good'); }
        else raceTrip(i, ms);
      }
    }
    if (sim.flash && ms > sim.flash.until) sim.flash = null;

    if (sim.at >= rc.length) { raceTell(true); raceStop(); render(); return; }
    if (ms - sim.sentAt > RACE_TICK_MS) raceTell(false);
    renderRace();
  }

  function raceTrip(i, ms) {
    sim.cleared[i] = 'hit';
    sim.pace = Math.min(sim.pace, 0.3);
    sim.stumbleUntil = ms + 700;
    raceSay(T('Ouch!'), 'bad');
    if (navigator.vibrate) { try { navigator.vibrate(60); } catch (e) { /* no buzz */ } }
  }

  // Tell the server where we are. Ticks are quiet on the server: it pushes the
  // standings to everyone on its own clock instead of once per tap.
  function raceTell(force) {
    sim.sentAt = performance.now();
    const clean = sim.clean;
    sim.clean = 0;
    send('raceTick', { at: Math.round(sim.at * 10) / 10, clean: clean > 0 });
    if (force) { /* the finish is worth an immediate push */ }
  }

  function raceStep(foot) {
    const rc = state && state.race;
    if (!sim.on || !rc || rc.step !== 'run') return;
    if (rc.me && rc.me.frozenFor > 0) return;
    if (foot === sim.foot) {
      sim.pace = Math.min(RACE_PACE_MAX, sim.pace + RACE_PACE_GAIN);
      sim.foot = foot === 'l' ? 'r' : 'l';
    } else {
      sim.pace = Math.max(0.15, sim.pace - 0.1); // out of step: no gain, but you keep jogging
    }
  }

  function raceVerb(verb) {
    const rc = state && state.race;
    if (!sim.on || !rc || rc.step !== 'run') return;
    const next = raceNext();
    if (!next || Math.abs(next.gap) > RACE_WINDOW) {
      // One early tap costs a little. Mashing the pad costs no more than that, so
      // nobody can hammer themselves to a standstill in front of a hazard.
      const ms = performance.now();
      if (ms - sim.earlyAt > 500) { sim.earlyAt = ms; sim.pace = Math.max(0.2, sim.pace - 0.12); }
      raceSay(T('Too early'), 'bad');
      return;
    }
    if (next.o.fake) {
      sim.cleared[next.i] = 'hit';
      sim.pace = Math.min(sim.pace, 0.5);
      raceSay(T('It was fake!'), 'bad');
      return;
    }
    if (next.o.verb === verb) {
      sim.cleared[next.i] = 'clean';
      sim.clean += 1;
      sim.pace = Math.min(RACE_PACE_MAX, sim.pace + 0.08);
      raceSay(Math.abs(next.gap) < 1.6 ? T('PERFECT') : T('Clear!'), 'good');
    } else {
      raceTrip(next.i, performance.now());
    }
  }

  // ---------- the race screens ----------

  function raceBand(rc) {
    return gameBand('race', T('The Race'),
      rc.step === 'podium' || rc.step === 'series' ? (rc.result || []).slice(0, 1).map((r) => r.id) : [],
      '<span class="round-pill">' + T('{a} / {b}', { a: rc.heat, b: rc.heats }) + '</span>' + muteButton());
  }

  function raceStandings(rc) {
    const target = rc.me && rc.me.target;
    return '<section class="standings">' + rc.standings.map((r, i) => {
      const p = player(r.id);
      if (!p) return '';
      const me = r.id === state.me.id;
      const pct = Math.min(100, Math.round((r.at / rc.length) * 100));
      return '<button class="st' + (me ? ' me' : '') + (r.id === target ? ' target' : '') + (r.done ? ' home' : '') + '"' +
        (rc.sabOn && !me && !r.done ? ' data-act="raceAim" data-id="' + esc(r.id) + '"' : ' disabled') + '>' +
        '<span class="pos">' + (r.place || i + 1) + '</span>' + face(p, 24) +
        '<span class="nm"><bdi>' + (me ? T('You') : esc(p.name)) + '</bdi></span>' +
        '<span class="prog"><i style="width:' + pct + '%"></i></span>' +
        (r.id === target ? '<span class="aim">\u25C0</span>' : '') +
      '</button>';
    }).join('') + '</section>';
  }

  const RACE_OBST = {
    crate: '<svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true"><rect x="9" y="12" width="43" height="43" rx="6" fill="#1C1412" opacity=".45"/><rect x="5" y="5" width="43" height="43" rx="6" fill="#C98B4B" stroke="#2E211E" stroke-width="3.2"/><path d="M5 19h43M5 34h43" stroke="#A3692E" stroke-width="2.6"/><path d="M11 5v43M42 5v43" stroke="#A3692E" stroke-width="2" opacity=".45"/><g stroke="#6B5A54" stroke-width="4" fill="none" stroke-linecap="round"><path d="M5 14V11a6 6 0 016-6h3"/><path d="M48 14V11a6 6 0 00-6-6h-3"/><path d="M5 39v3a6 6 0 006 6h3"/><path d="M48 39v3a6 6 0 01-6 6h-3"/></g></svg>',
    rock: '<svg width="58" height="50" viewBox="0 0 58 50" aria-hidden="true"><path d="M12 36 Q7 21 20 13 Q34 5 46 14 Q57 24 48 38 Q36 49 21 46 Q13 43 12 36Z" fill="#1C1412" opacity=".4"/><path d="M9 32 Q4 17 17 9 Q31 1 43 10 Q54 20 45 34 Q33 45 18 42 Q10 39 9 32Z" fill="#8E99A6" stroke="#2E211E" stroke-width="3.2"/><path d="M9 32 L23 19 L31 29 L20 42 Q10 39 9 32Z" fill="#6C7785"/><path d="M23 19 L36 11 L44 21 L31 29Z" fill="#B9C6D6"/><path d="M23 19 L31 29 L44 21M31 29 L20 42" fill="none" stroke="#2E211E" stroke-width="2.2" stroke-linejoin="round"/></svg>',
    tyre: '<svg width="52" height="52" viewBox="0 0 52 52" aria-hidden="true"><circle cx="27" cy="28" r="20" fill="#1C1412" opacity=".42"/><circle cx="24" cy="24" r="20" fill="#3A3330" stroke="#2E211E" stroke-width="3"/><g stroke="#17110F" stroke-width="3.4" stroke-linecap="round"><path d="M35 24h7M32 32l4.6 4.6M24 35v7M16 32l-4.6 4.6M13 24H6M16 16l-4.6-4.6M24 13V6M32 16l4.6-4.6"/></g><circle cx="24" cy="24" r="9.5" fill="#6B5A54" stroke="#2E211E" stroke-width="2.4"/><circle cx="24" cy="24" r="4" fill="#3A3330"/></svg>',
    cone: '<svg width="50" height="50" viewBox="0 0 50 50" aria-hidden="true"><rect x="8" y="10" width="38" height="38" rx="8" fill="#1C1412" opacity=".42"/><rect x="4" y="4" width="38" height="38" rx="8" fill="#C4472A" stroke="#2E211E" stroke-width="3"/><circle cx="23" cy="23" r="13.5" fill="#F2614C" stroke="#2E211E" stroke-width="2.4"/><circle cx="23" cy="23" r="9" fill="#F6EFE6" stroke="#2E211E" stroke-width="2.2"/><circle cx="23" cy="23" r="4.2" fill="#F2614C" stroke="#2E211E" stroke-width="2"/></svg>',
    puddle: '<svg width="72" height="46" viewBox="0 0 72 46" aria-hidden="true"><path d="M13 32 Q9 16 30 12 Q54 7 65 18 Q75 29 56 40 Q31 48 18 41 Q11 38 13 32Z" fill="#1C1412" opacity=".35"/><path d="M10 28 Q6 12 27 8 Q51 3 62 14 Q72 25 53 36 Q28 44 15 37 Q8 34 10 28Z" fill="#2F6FB8" stroke="#2E211E" stroke-width="3"/><path d="M17 26 Q15 16 30 13 Q47 9 56 18" fill="none" stroke="#6FB1EE" stroke-width="4.5" stroke-linecap="round"/><ellipse cx="39" cy="24" rx="13" ry="6.5" fill="none" stroke="#fff" stroke-width="2" opacity=".4"/></svg>',
    oil: '<svg width="74" height="42" viewBox="0 0 74 42" aria-hidden="true"><path d="M13 30 Q8 14 30 10 Q56 5 67 18 Q74 30 52 38 Q28 45 17 38 Q11 35 13 30Z" fill="#1C1412" opacity=".35"/><path d="M10 26 Q5 10 27 6 Q53 1 64 14 Q71 26 49 34 Q25 41 14 34 Q8 31 10 26Z" fill="#241B18" stroke="#2E211E" stroke-width="3"/><path d="M19 22 Q17 13 32 10 Q49 7 58 16" fill="none" stroke="#9C90EE" stroke-width="4" stroke-linecap="round" opacity=".7"/><path d="M28 29 Q40 32 51 27" fill="none" stroke="#5CCBA6" stroke-width="3.4" stroke-linecap="round" opacity=".6"/></svg>',
    banana: '<svg width="48" height="40" viewBox="0 0 48 40" aria-hidden="true"><path d="M26 10 Q17 19 11 15 Q16 29 26 27 Q38 29 41 14 Q35 19 26 10Z" fill="#1C1412" opacity=".4"/><path d="M24 7 Q15 16 9 12 Q14 26 24 24 Q36 26 39 11 Q33 16 24 7Z" fill="#F4AC36" stroke="#2E211E" stroke-width="3.2" stroke-linejoin="round"/><path d="M24 7 Q22 16 24 24" fill="none" stroke="#C98B19" stroke-width="2.2"/></svg>',
  };
  const RACE_STREAKS = '<svg width="38" height="30" viewBox="0 0 38 30" aria-hidden="true"><rect x="6" y="0" width="4" height="15" rx="2" fill="#fff" opacity=".30"/><rect x="17" y="4" width="4" height="21" rx="2" fill="#fff" opacity=".22"/><rect x="28" y="0" width="4" height="12" rx="2" fill="#fff" opacity=".15"/></svg>';

  // Straight down at the track. Your lane is the wide one in the middle, with a
  // slice of the bro either side, and only faces move on it.
  function raceTrack(rc) {
    const ahead = 90; // metres of track the screen holds
    const pos = (m) => ((m - sim.at + 18) / ahead) * 100; // bottom %, you sit near the bottom
    const road = '<span class="tv-road"></span><span class="tv-kerb l"></span><span class="tv-kerb r"></span>' +
      [8, 32.5, 67.5, 92].map((x) => '<span class="tv-edge" style="inset-inline-start:' + x + '%"></span>').join('') +
      [20, 50, 80].map((x) => '<span class="tv-dash" style="inset-inline-start:' + x + '%"></span>').join('') +
      [44, 56].map((x) => '<span class="tv-rubber" style="inset-inline-start:' + x + '%"></span>').join('');

    const runner = (p, pct, big, lateral, state2) => {
      const size = big ? 52 : 32;
      return '<span class="tv-runner' + (big ? ' me' : '') + (state2 ? ' ' + state2 : '') +
        '" style="bottom:' + pct + '%' + (lateral ? ';inset-inline-start:' + lateral + '%' : '') + '">' +
        '<span class="tv-dust" style="top:' + (size + 14) + 'px;inset-inline-start:50%;margin-inline-start:-19px">' + RACE_STREAKS + '</span>' +
        '<span class="tv-shadow" style="width:' + (size - 8) + 'px;height:' + Math.round(size / 4) + 'px;top:' + (size - 8) + 'px;inset-inline-start:50%;margin-inline-start:-' + ((size - 8) / 2) + 'px"></span>' +
        (state2 === 'trip' ? '<span class="tv-stars">\u2728</span>' : '') +
        face(p, size) + '<span class="tv-nm"><bdi>' + (big ? T('You') : esc(p.name)) + '</bdi></span></span>';
    };

    const fogged = rc.me && rc.me.foggedFor > 0;
    const obs = fogged ? [] : raceObstacles();
    const next = raceNext();
    const hazards = obs.map((o, i) => {
      const pct = pos(o.at);
      if (pct < -14 || pct > 104 || sim.cleared[i] === 'clean') return '';
      const mod = o.fake ? ' fake' : (o.open ? ' open-' + o.open : '');
      const mine = next && next.i === i && Math.abs(next.gap) < 14;
      const cue = !mine ? '' : o.fake ? T('fake') : o.verb === 'jump' ? T('Jump!') : (o.open === 'l' ? T('Swerve \u2192') : T('\u2190 Swerve'));
      return '<span class="tv-obst' + mod + '" style="bottom:' + pct + '%">' + (RACE_OBST[o.kind] || '') +
        (cue ? '<span class="tv-cue' + (o.fake ? ' fake' : (o.open ? ' swerve' : '')) + '">' + cue + '</span>' : '') + '</span>';
    }).join('');

    // the bro either side of you, by where they are in the standings
    const others = rc.standings.filter((r) => r.id !== state.me.id).slice(0, 2);
    const sideLane = (r, cls) => {
      const p = r && player(r.id);
      const pct = r ? pos(r.at) : -50;
      return '<div class="tv-lane ' + cls + '">' + (p && pct > -14 && pct < 104 ? runner(p, pct, false) : '') + '</div>';
    };
    const me = player(state.me.id);
    const stumbling = performance.now() < sim.stumbleUntil;
    const finish = rc.length - sim.at < ahead ? '<span class="tv-finish" style="bottom:' + pos(rc.length) + '%"></span>' : '';
    const left = Math.max(0, Math.round(rc.length - sim.at));

    return '<div class="topview v">' + road + finish +
      '<span class="tv-meters">' + T('{n} m left', { n: left }) + '</span>' +
      sideLane(others[0], 'side a') +
      '<div class="tv-lane mine">' + hazards +
        (me ? runner(me, 18, true, null, stumbling ? 'trip' : '') : '') + '</div>' +
      sideLane(others[1], 'side b') +
      (fogged ? '<span class="tv-fog">\uD83C\uDF2B\uFE0F ' + T('Can\u2019t see a thing') + '</span>' : '') +
      (sim.flash ? '<span class="tv-flash ' + sim.flash.kind + '">' + sim.flash.text + '</span>' : '') +
    '</div>';
  }

  const RACE_SAB_ART = { banana: '\uD83C\uDF4C', freeze: '\u2744\uFE0F', fog: '\uD83C\uDF2B\uFE0F', fake: '\uD83C\uDFAD', lightning: '\u26A1' };

  function raceSabButton(rc) {
    if (!rc.sabOn || !rc.me) return '';
    const target = rc.me.target && player(rc.me.target);
    if (rc.me.stock > 0) {
      return '<button class="sab ready" data-act="raceFire">' +
        '<span class="sab-icon">' + icon('bolt', 22) + '</span>' +
        '<span class="sab-text"><b class="sab-title">' + (target
          ? T('Fire at {name}', { name: '<bdi>' + esc(target.name) + '</bdi>' })
          : T('Fire at whoever is ahead')) + '</b>' +
        '<span class="sab-sub">' + T('Tap a bro above to aim somewhere else') + '</span></span>' +
        '<span class="sab-stack">' + [0, 1].map((i) => '<i class="' + (i < rc.me.stock ? 'on' : '') + '"></i>').join('') + '</span></button>';
    }
    return '<button class="sab" disabled><span class="sab-fill" style="width:' + rc.me.charge + '%"></span>' +
      '<span class="sab-icon" style="opacity:.4">' + icon('bolt', 22) + '</span>' +
      '<span class="sab-text"><b class="sab-title">' + T('Charging') + '</b>' +
      '<span class="sab-sub">' + T('Keep running. A clean jump fills it faster.') + '</span></span>' +
      '<span class="sab-stack"><i></i><i></i></span></button>';
  }

  function racePads(rc) {
    const next = raceNext();
    const near = next && Math.abs(next.gap) < 10 && !next.o.fake;
    const jumpNow = near && next.o.verb === 'jump';
    const swerveNow = near && next.o.verb === 'swerve';
    const bar = (gap) => '<span class="timing"><i style="width:' + Math.max(0, Math.round(100 - (Math.abs(gap) / 10) * 100)) + '%"></i></span>';
    const act = '<div class="pads">' +
      '<button class="pad act jump' + (jumpNow ? ' now' : '') + '" data-act="raceJump">' + icon('jump', 22) + T('Jump') +
        (jumpNow ? '<span class="perfect">' + (Math.abs(next.gap) < 1.6 ? T('PERFECT') : T('NOW')) + '</span>' + bar(next.gap) : '') + '</button>' +
      '<button class="pad act swerve' + (swerveNow ? ' now' : '') + '" data-act="raceSwerve">' + icon('swerve', 22) + T('Swerve') +
        (swerveNow ? '<span class="perfect">' + (Math.abs(next.gap) < 1.6 ? T('PERFECT') : T('NOW')) + '</span>' + bar(next.gap) : '') + '</button>' +
    '</div>';
    const run = '<div class="pads">' +
      '<button class="pad foot run' + (sim.foot === 'l' ? ' next' : '') + '" data-act="raceLeft">' + icon('shoe', 20) + T('Left') + (sim.foot === 'l' ? '<small>' + T('next') + '</small>' : '') + '</button>' +
      '<button class="pad foot run' + (sim.foot === 'r' ? ' next' : '') + '" data-act="raceRight">' + icon('shoe', 20) + T('Right') + (sim.foot === 'r' ? '<small>' + T('next') + '</small>' : '') + '</button>' +
    '</div>';
    const full = sim.pace >= 1;
    // The bar runs past the cap mark: anything beyond it is wasted taps, and you
    // can see that it is. Speed itself stops at the mark.
    const pace = '<div class="pace-row"><b>' + T('Pace') + '</b>' +
      '<span class="pace"><i style="width:' + Math.round(Math.min(RACE_PACE_MAX, sim.pace) / RACE_PACE_MAX * 100) + '%"></i><span class="cap"></span></span>' +
      '<span class="muted">' + (rc.me && rc.me.slowedFor > 0 ? T('slowed') : full ? T('full \u2014 no faster') : T('keep the beat')) + '</span></div>';
    return act + run + pace;
  }

  function raceCountScreen(rc) {
    const left = Math.max(0, Math.ceil((rc.startAt - now()) / 1000));
    return '<div class="count-big"><span class="num">' + (left || T('GO!')) + '</span>' +
      '<div class="display" style="font-size:22px">' + T('Find your rhythm') + '</div>' +
      '<div class="muted" style="text-align:center;max-width:280px">' + T('Left, right, left. Steady beats fast \u2014 the pace bar caps out either way.') + '</div></div>';
  }

  function racePodium(rc) {
    const rows = rc.result || [];
    const top = rows.slice(0, 3);
    const order = top.length === 3 ? [top[1], top[0], top[2]] : top;
    const heights = { 1: 92, 2: 66, 3: 48 };
    const colors = { 1: 'var(--orange)', 2: 'var(--cream-2)', 3: 'var(--pink)' };
    const podium = '<div class="podium">' + order.map((r) => {
      const p = player(r.id);
      if (!p) return '';
      return '<div class="step">' + face(p, 46) + '<b><bdi>' + (r.id === state.me.id ? T('You') : esc(p.name)) + '</bdi></b>' +
        '<span>' + plural(r.pts, 'pt') + '</span>' +
        '<div class="block" style="height:' + heights[r.place] + 'px;background:' + colors[r.place] + '">' + r.place + '</div></div>';
    }).join('') + '</div>';
    const rest = rows.slice(3).map((r) => {
      const p = player(r.id);
      if (!p) return '';
      return '<div class="race-row"><span class="rr-pos">' + r.place + '</span>' + face(p, 32) +
        '<span class="rr-name"><bdi>' + (r.id === state.me.id ? T('You') : esc(p.name)) + '</bdi></span>' +
        '<span class="rr-pts">' + plural(r.pts, 'pt') + '</span></div>';
    }).join('');
    const more = rc.heat < rc.heats;
    return '<h2 class="display" style="text-align:center;font-size:26px">' + T('Race {a} of {b}', { a: rc.heat, b: rc.heats }) + '</h2>' +
      podium + (rest ? '<section class="card flat col" style="padding:8px 10px;gap:4px">' + rest + '</section>' : '') +
      (state.me.isHost
        ? '<button class="cta" data-act="raceSkip">' + (more ? T('Next race') : T('See the series')) + '</button>' +
          '<button class="cta ghost" data-act="raceEnd">' + T('End the series') + '</button>'
        : '<p class="muted" style="text-align:center">' + (more ? T('Next race coming up\u2026') : T('Host is wrapping up\u2026')) + '</p>');
  }

  function raceSeries(rc) {
    const rows = rc.series || [];
    const win = rows.length && rows[0].pts;
    return '<h2 class="display" style="text-align:center;font-size:26px">' + T('The series') + '</h2>' +
      '<section class="card flat col" style="padding:10px;gap:6px">' + rows.map((r, i) => {
        const p = player(r.id);
        if (!p) return '';
        return '<div class="race-row' + (r.pts === win ? ' won' : '') + '"><span class="rr-pos">' + (i + 1) + '</span>' + face(p, 34) +
          '<span class="rr-name"><bdi>' + (r.id === state.me.id ? T('You') : esc(p.name)) + '</bdi></span>' +
          '<span class="rr-pts">' + plural(r.pts, 'pt') + '</span></div>';
      }).join('') + '</section>' +
      (state.me.isHost
        ? '<button class="cta" data-act="raceAgain">' + T('Race again') + '</button>' +
          '<button class="cta ghost" data-act="toLobby">' + T('Back to the games') + '</button>'
        : '<p class="muted" style="text-align:center">' + T('Host is choosing what\u2019s next\u2026') + '</p>');
  }

  function raceScreen() {
    const rc = state.race;
    const head = raceBand(rc);
    if (rc.step === 'podium') return gameScreen('', head, racePodium(rc));
    if (rc.step === 'series') return gameScreen('', head, raceSeries(rc));
    if (rc.watching) {
      return gameScreen('', head, raceStandings(rc) +
        '<section class="card flat dashed" style="padding:16px;text-align:center">' +
          T('A race holds 8 bros. You are in the next one \u2014 cheer this one on!') + '</section>');
    }
    if (rc.step === 'count') return gameScreen('', head, raceCountScreen(rc) + raceStandings(rc));
    const hit = rc.me && rc.me.hitBy && player(rc.me.hitBy);
    const hitCard = hit
      ? '<span class="hit-card">' + face(hit, 26) + T('{name} got you!', { name: '<bdi>' + esc(hit.name) + '</bdi>' }) + '</span>'
      : '';
    const done = rc.me && rc.me.done;
    return gameScreen('', head, raceStandings(rc) +
      (done
        ? '<section class="card flat" style="padding:20px;text-align:center"><div class="display" style="font-size:24px">' +
            T('Home in {n}', { n: rc.me.place }) + '</div><p class="muted">' + T('Waiting for the rest\u2026') + '</p></section>'
        : '<div class="track-wrap">' + hitCard + raceTrack(rc) + '</div>' + raceSabButton(rc) + racePads(rc)));
  }

  // Between server pushes only the track and the pads change. The DOM patcher
  // already touches nothing else, so a throttled full render is cheap enough and
  // keeps one code path for the screen.
  let raceDrawn = 0;
  function renderRace() {
    const ms = performance.now();
    if (ms - raceDrawn < 45) return; // about 22 frames a second is plenty for faces
    raceDrawn = ms;
    render();
  }

  // ---------- render ----------

  function screenHtml() {
    if (!session) return ui.screen === 'pick' ? pickScreen() : ui.screen === 'join' ? joinScreen() : welcomeScreen();
    if (!state) return loadingScreen();
    if (!state.me.character || ui.picking) return pickScreen();
    const stage = state.room.stage;
    if (stage === 'imposter' && state.imposter) return imposterScreen();
    if (stage === 'charades' && state.charades) return charadesScreen();
    if (stage === 'hearts' && state.hearts) return heartsScreen();
    if (stage === 'whoami' && state.whoami) return whoamiScreen();
    if (stage === 'likely' && state.likely) return likelyScreen();
    if (stage === 'race' && state.race) return raceScreen();
    if (ui.teamsOpen && state.me.isHost && state.room.game === 'charades') return teamsScreen();
    return lobbyScreen();
  }

  function render() {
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
        else if (info.full) toast('That room is full (12 bros max)');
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
    raceTrack(el) { send('setRaceTrack', { track: el.dataset.track }); },
    raceSeries(el) { send('setRaceSeries', { races: Number(el.dataset.races) }); },
    raceSab() { send('setRaceSab', { on: !state.room.settings.raceSab }); },
    raceSabKind(el) { send('setRaceSabKind', { kind: el.dataset.kind }); },
    raceLeft() { raceStep('l'); renderRace(); },
    raceRight() { raceStep('r'); renderRace(); },
    raceJump() { raceVerb('jump'); renderRace(); },
    raceSwerve() { raceVerb('swerve'); renderRace(); },
    raceAim(el) { send('raceAim', { playerId: el.dataset.id }); },
    raceFire() { send('raceFire'); },
    raceSkip() { send('raceSkip'); },
    raceAgain() { send('raceAgain'); },
    raceEnd() { send('raceEnd'); },
    askOpen() { ui.asking = true; render(); },
    askClose() { ui.asking = false; ui.ask = ''; render(); },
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

  // Hold to peek (Imposter)
  function startPeek() {
    if (!state || !state.imposter || !state.imposter.playing) return;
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
    const rc = state.race;
    if (rc && rc.step === 'count' && !rc.watching) {
      active = true;
      const s = secondsLeft(rc.startAt);
      const key = 'rc' + s;
      if (lastSecond !== key) {
        lastSecond = key;
        Sound.play(s > 0 ? 'beep' : 'go');
      }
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
  if (link && !session) {
    ui.screen = 'join';
    render();
    focusSoon(ui.name.trim() ? 'code' : 'name');
  }
})();
