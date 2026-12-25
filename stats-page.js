'use strict';

// The /stats page. Plain HTML built on the server, no scripts, no fonts, no network:
// it has to open on a phone at a party over bad wifi.
const GAME_NAMES = {
  imposter: 'Imposter', charades: 'Charades', hearts: '3 of Hearts', whoami: 'Guess Who',
  likely: 'Most Likely To', race: 'The Race', trivia: 'Trivia', other: 'Other',
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function statsPage(sum, opts = {}) {
  const { days = 30, key = '', note = '' } = opts;
  const t = sum.total;
  const link = (n, label) => '<a class="tab' + (n === days ? ' on' : '') + '" href="/stats?days=' + n +
    (key ? '&key=' + encodeURIComponent(key) : '') + '">' + label + '</a>';

  const tiles = [
    [t.visitors, 'Visitors', 'Counted once a day each. The same bro on two nights counts twice.'],
    [t.visits, 'Page opens', 'Every time the site was loaded.'],
    [t.rooms, 'Rooms made', 'A host created a room.'],
    [t.joins, 'Bros joined', 'Someone joined a room, host included.'],
  ].map(([n, label, why]) => '<div class="tile"><b>' + n.toLocaleString('en-US') + '</b><span>' + label +
    '</span><i>' + esc(why) + '</i></div>').join('');

  const rows = sum.games.length ? sum.games.map((g) => '<tr>' +
    '<td class="g">' + esc(GAME_NAMES[g.game] || g.game) + '</td>' +
    '<td>' + g.starts + '</td>' +
    '<td><b>' + g.playerMinutes.toLocaleString('en-US') + '</b></td>' +
    '<td>' + g.minutes.toLocaleString('en-US') + '</td>' +
    '<td>' + g.avgMinutes + '</td>' +
    '<td>' + g.avgPlayers + '</td>' +
    '<td>' + g.rematches + ' <span class="pc">' + g.rematchRate + '%</span></td>' +
    '<td>' + g.bailed + '</td></tr>').join('')
    : '<tr><td colspan="8" class="empty">No game has been played in this window yet.</td></tr>';

  const max = Math.max(1, ...sum.perDay.map((d) => d.visitors));
  const chart = sum.perDay.length
    ? sum.perDay.map((d) => '<div class="bar" title="' + d.day + ': ' + d.visitors + ' visitors, ' +
        d.rooms + ' rooms"><i style="height:' + Math.round((d.visitors / max) * 100) + '%"></i>' +
        '<span>' + d.day.slice(5) + '</span></div>').join('')
    : '<p class="empty">Nothing recorded yet.</p>';

  return '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<meta name="robots" content="noindex, nofollow">' +
    '<title>Bros \u2014 stats</title><style>' +
    ':root{--ink:#2E211E;--cream:#FFF4E9;--card:#fff;--muted:#6B5A54;--coral:#F2614C;--mint:#5CCBA6;--teal:#2BA6A0;--off:#EADFD3}' +
    '*{box-sizing:border-box}body{margin:0;padding:22px 16px 60px;background:var(--cream);color:var(--ink);' +
    'font:500 15px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}' +
    '.wrap{max-width:900px;margin:0 auto}h1{font-size:25px;margin:0 0 3px}' +
    '.sub{color:var(--muted);margin:0 0 16px;font-size:13.5px}' +
    '.tabs{display:flex;gap:8px;margin-bottom:16px;flex-wrap:wrap}' +
    '.tab{padding:7px 14px;border:2px solid var(--ink);border-radius:999px;text-decoration:none;color:var(--ink);font-weight:700;font-size:13.5px;background:var(--card)}' +
    '.tab.on{background:var(--ink);color:#fff}' +
    '.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:18px}' +
    '.tile{background:var(--card);border:2px solid var(--ink);border-radius:16px;padding:12px 14px}' +
    '.tile b{display:block;font-size:30px;line-height:1.05}' +
    '.tile span{display:block;font-weight:700;font-size:13.5px;margin-top:2px}' +
    '.tile i{display:block;font-style:normal;color:var(--muted);font-size:11.5px;margin-top:5px;line-height:1.35}' +
    'section{background:var(--card);border:2px solid var(--ink);border-radius:16px;padding:14px;margin-bottom:16px;overflow-x:auto}' +
    'h2{font-size:16px;margin:0 0 3px}.hint{color:var(--muted);font-size:12.5px;margin:0 0 12px}' +
    'table{border-collapse:collapse;width:100%;font-size:13.5px;min-width:620px}' +
    'th,td{text-align:right;padding:7px 9px;border-bottom:1px solid var(--off);white-space:nowrap}' +
    'th:first-child,td:first-child{text-align:left}th{font-size:11.5px;text-transform:uppercase;letter-spacing:.4px;color:var(--muted)}' +
    'tr:first-child td{background:#FFF8EE}td.g{font-weight:800}.pc{color:var(--muted);font-size:12px}' +
    '.empty{color:var(--muted);text-align:center;padding:18px 0}' +
    '.chart{display:flex;align-items:flex-end;gap:3px;height:140px;min-width:420px}' +
    // One day must not render as a wall of colour, so a bar never grows past a bar's width.
    '.bar{max-width:46px}' +
    '.bar{flex:1 1 auto;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;height:100%;gap:4px;min-width:14px}' +
    '.bar i{display:block;width:100%;background:var(--teal);border-radius:4px 4px 0 0;min-height:2px}' +
    '.bar span{font-size:9px;color:var(--muted);writing-mode:vertical-rl;transform:rotate(180deg)}' +
    '.note{background:#FFF1D6;border:2px solid var(--ink);border-radius:14px;padding:11px 13px;font-size:13px;margin-bottom:16px}' +
    '</style></head><body><div class="wrap">' +
    '<h1>Bros \u2014 stats</h1>' +
    '<p class="sub">' + (sum.from ? esc(sum.from) + ' to ' + esc(sum.to) : 'nothing recorded yet') + '</p>' +
    (note ? '<div class="note">' + note + '</div>' : '') +
    '<div class="tabs">' + link(7, 'Last 7 days') + link(30, 'Last 30 days') + link(365, 'Last year') + '</div>' +
    '<div class="tiles">' + tiles + '</div>' +
    '<section><h2>Which game the room actually wants</h2>' +
    '<p class="hint">Sorted by bro-minutes: minutes played times how many were playing. ' +
    'One bro for ten minutes is 10; five bros for ten minutes is 50. ' +
    '<b>Again</b> is a room starting the same game twice in a row \u2014 the clearest "that was good" the app can see. ' +
    '<b>Dropped</b> means the game ended inside a minute.</p>' +
    '<table><tr><th>Game</th><th>Starts</th><th>Bro-min</th><th>Minutes</th><th>Avg min</th>' +
    '<th>Avg bros</th><th>Again</th><th>Dropped</th></tr>' + rows + '</table></section>' +
    '<section><h2>Visitors a day</h2><p class="hint">Peak rooms open at once: ' + t.peakRooms + '</p>' +
    '<div class="chart">' + chart + '</div></section>' +
    '</div></body></html>';
}

module.exports = { statsPage, GAME_NAMES };
