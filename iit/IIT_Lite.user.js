// ==UserScript==
// @name         IIT Lite
// @namespace    illy-general-phone
// @version      1.0.18
// @description  IIT Lite (ISP Illy Tools), the phone bundle for Illyriad (menu at the lower left, floating chat): Illy menu, CitySend (save and send city trades), HubSend (Trade Hub trades), PrestigeSend (send resources in a chosen split), CityGrid, MapNotes, CheckDistance and UI (black and gray page theme). No city lists or account names are included: the scripts read the cities of whichever account is logged in. Install only this one.
// @match        https://elgea.illyriad.co.uk/*
// @exclude      https://elgea.illyriad.co.uk/Account/*
// @grant        none
// @updateURL    https://infinitysp.net/iit/IIT_Lite.user.js
// @downloadURL  https://infinitysp.net/iit/IIT_Lite.user.js
// @run-at       document-start
// ==/UserScript==

// Sections written for document-idle (CitySend, HubSend, Military) run through this: at once when the page is parsed, otherwise when it is.
function __illyLate(fn) {
  if (document.readyState !== 'loading') fn(); else document.addEventListener('DOMContentLoaded', fn, { once: true });
}

// ======================= IllyMenu 0.5.23 =======================

/*
  REGISTER (put this in any other illy script; works whatever the load order):
    (window.__illyMenuQ = window.__illyMenuQ || []).push({
      group: 'Trades',                       // heading in the menu
      label: 'City Send',                    // text, or a function returning text (re-read each time the menu opens)
      onClick: () => { ... },                // runs when the entry is clicked
      keepOpen: false,                       // true = menu stays open after click (for toggles)
      top: false                             // true = a line item at the top of the menu, with no group heading to open
    });
  Scripts should also listen for the 'illymenu-ready' event and, if they show fallback buttons, hide them.
*/

(function () {
  'use strict';
  const W = window;
  if (W.IllyMenu) return;

  // ---------- settings ----------
  const ICON_TOP = '10px';     // distance from the BOTTOM of the window (phone bundle)
  const ICON_RIGHT = '10px';    // distance from the right of the window
  const ICON_SIZE = 28;        // px (was 32)

  // Menu order of the groups (related groups next to each other); a group not listed here goes after these, in the order it was added.
  const GROUP_ORDER = ['Cities', 'Trades', 'Military', 'Population', 'Inventory', 'Battle'];
  // Groups shown under one heading: the City Send and Hub Send scripts keep their own group names, the menu joins them here.
  const GROUP_ALIAS = { 'City Trades': 'Trades', 'Hub Trades': 'Trades' };
  const groupOf = it => GROUP_ALIAS[it.group] || it.group || 'Scripts';

  const items = [];

  // Menu colours (the dark cyan look of the Userscripts Theme Guide; orange stays for a Save mode that is ON) and the Matrix rain behind the open list (user request, 29 Nov):
  // two faint layers of green glyph columns fall slowly behind the entries; the layers are SVG tiles drawn here, animated by background-position, so no script runs while the menu is open.
  const MX = {
    bright: '#2de2e6', text: '#d6e6f7', dim: '#7f95ad', hover: '#7ffbff', edge: '#1f4a6e', panel: '#0d1626', fillTop: '#12304a', fillBot: '#0b1d31',
    glow: 'rgba(45,226,230,.35)', glowSoft: 'rgba(45,226,230,.18)', hoverBg: 'rgba(45,226,230,.12)', font: "'Segoe UI',Arial,sans-serif",
    rainColour: '#ffc61a', rainOpacity: 0.8   // rain brightness; 0 turns the rain off
  };
  const GLYPHS = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎ0123456789αβγδεζηθικλμνξπρστφχψωΓΔΘΛΞΠΣΦΨΩ';
  function rainTile(w, h, cols, rows, seed) {   // one tile of falling columns; the tile repeats downward, so the top and bottom fade to nothing
    let n = seed, r = () => (n = (n * 9301 + 49297) % 233280) / 233280, out = '';
    for (let c = 0; c < cols; c++) {
      const x = Math.round((c + 0.5) * w / cols), start = Math.floor(r() * rows * 0.4), len = 4 + Math.floor(r() * (rows - 4 - start));
      for (let k = 0; k < len; k++) {
        const y = Math.round((start + k + 1) * h / (rows + 1)), op = (0.12 + 0.88 * (k + 1) / len).toFixed(2);
        out += '<text x="' + x + '" y="' + y + '" fill="' + MX.rainColour + '" fill-opacity="' + op + '">' + GLYPHS[Math.floor(r() * GLYPHS.length)] + '</text>';
      }
    }
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" font-family="monospace" font-size="11" text-anchor="middle">' + out + '</svg>';
    return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
  }
  const RAIN_CSS = MX.rainOpacity > 0 ? `
  #illy-menu-list{background-image:${rainTile(96, 190, 6, 14, 7)},${rainTile(132, 260, 8, 18, 23)};background-size:96px 190px,132px 260px;background-blend-mode:normal;animation:illyRain 7s linear infinite}
  #illy-menu-list::before{content:"";position:absolute;inset:0;border-radius:6px;background:rgba(13,22,38,${(1 - MX.rainOpacity).toFixed(2)});pointer-events:none}
  #illy-menu-list>*{position:relative}
  @keyframes illyRain{to{background-position:0 190px,0 260px}}
  @media (prefers-reduced-motion:reduce){#illy-menu-list{animation:none}}` : '';


  const css = `
  #illy-menu-btn{position:fixed;bottom:4%;left:${ICON_RIGHT};min-width:0 !important;height:calc(${ICON_SIZE}px*var(--illy-s,1));z-index:2147483647;border-radius:calc(${ICON_SIZE / 2}px*var(--illy-s,1));border:1px solid ${MX.edge};background:linear-gradient(180deg,${MX.fillTop},${MX.fillBot});color:${MX.bright};font:bold calc(17px*var(--illy-s,1)) ${MX.font};line-height:calc(${ICON_SIZE - 2}px*var(--illy-s,1));text-align:center;padding:0 calc(16px*var(--illy-s,1)) !important;width:auto !important;letter-spacing:.02em;cursor:pointer;opacity:.9}
  #illy-menu-btn:hover{opacity:1;border-color:${MX.bright};box-shadow:0 0 12px ${MX.glow}}
  html[data-city-save="1"] #illy-menu-btn,html[data-hub-save="1"] #illy-menu-btn{background:#d97a00;border-color:#7a4300;color:#fff;opacity:1;box-shadow:0 0 0 3px rgba(217,122,0,.45)}
  #illy-menu-list{display:none;position:fixed;bottom:calc(4% + 50px);left:${ICON_RIGHT};z-index:2147483647;min-width:calc(220px*var(--illy-s,1));background:${MX.panel};border:1px solid ${MX.edge};border-radius:6px;padding:4px 0;box-shadow:0 0 18px ${MX.glowSoft},0 4px 14px rgba(0,0,0,.6);font:calc(13px*var(--illy-s,1)) ${MX.font};color:${MX.text};max-height:calc(96% - 70px);overflow-y:auto}
  #illy-menu-list .im-head{padding:calc(4px*var(--illy-s,1)) calc(10px*var(--illy-s,1)) calc(2px*var(--illy-s,1));font-size:calc((11px + 2pt)*var(--illy-s,1));font-weight:bold;color:${MX.bright};text-transform:uppercase;letter-spacing:.04em;cursor:pointer;user-select:none}
  #illy-menu-list .im-head:hover{color:${MX.hover};background:${MX.hoverBg};text-shadow:0 0 6px ${MX.bright},0 0 12px ${MX.glow}}
  #illy-menu-list .im-item{display:block;width:100%;text-align:left;background:none;border:0;padding:calc(5px*var(--illy-s,1)) calc(12px*var(--illy-s,1));font:calc((13px + 2pt)*var(--illy-s,1)) ${MX.font};color:${MX.text};cursor:pointer}
  #illy-menu-list .im-item:hover{background:${MX.hoverBg};color:${MX.hover}}
  #illy-menu-list .im-close{margin-top:calc(4px*var(--illy-s,1));border-top:1px solid ${MX.dim};color:${MX.dim}}
  #illy-menu-list .im-empty{padding:6px 12px;color:${MX.dim}}
  `;
  const cssAll = css + RAIN_CSS;

  // The button and the list follow the width of the browser window: full size from 1600 px wide, then smaller as the window narrows (83% at 1300 px,
  // 75% from about 1150 px). The height is not used: a short window already limits the list through its own max-height and scrolling.
  function applyScale() {
    const k = 1.25;   // phone: fixed, larger touch size
    document.documentElement.style.setProperty('--illy-s', k.toFixed(3));
  }

  function build() {
    applyScale();
    W.addEventListener('resize', applyScale);
    const style = document.createElement('style');
    style.textContent = cssAll;
    document.head.appendChild(style);

    const btn = document.createElement('button');
    btn.id = 'illy-menu-btn';
    btn.title = 'Illy scripts';
    btn.textContent = 'Illy';
    const list = document.createElement('div');
    list.id = 'illy-menu-list';
    document.body.appendChild(btn);
    document.body.appendChild(list);

    const text = v => (typeof v === 'function' ? v() : v);

    // Groups start folded every time the menu is opened (reset in the button's click handler below); a click on a heading opens or folds it while the menu stays open (not remembered).
    const openList = [];
    const openGroups = () => openList;

    function render() {
      list.innerHTML = '';
      if (!items.length) { list.innerHTML = '<div class="im-empty">No scripts registered</div>'; return; }
      // line items (top: true) come first and have no group to open
      items.filter(it => it.top).forEach(it => {
        const b = document.createElement('button');
        b.className = 'im-item';
        b.textContent = text(it.label);
        b.addEventListener('click', e => {
          e.stopPropagation();
          try { it.onClick && it.onClick(); } catch (err) { console.error('[IllyMenu] entry failed', err); }
          if (it.keepOpen) render(); else list.style.display = 'none';
        });
        list.appendChild(b);
      });
      const groups = [];
      items.filter(it => !it.top).forEach(it => { const g = groupOf(it); if (!groups.includes(g)) groups.push(g); });
      const rank = g => { const i = GROUP_ORDER.indexOf(g); return i < 0 ? GROUP_ORDER.length : i; };
      groups.sort((a, b) => rank(a) - rank(b));   // stable: unlisted groups keep their order
      groups.forEach(g => {
        const h = document.createElement('div');
        h.className = 'im-head';
        const open = openGroups().includes(g);
        h.textContent = (open ? '▾ ' : '▸ ') + g;
        h.addEventListener('click', e => {
          e.stopPropagation();
          const o = openGroups();
          const i = o.indexOf(g);
          if (i >= 0) o.splice(i, 1); else o.push(g);
          render();
        });
        list.appendChild(h);
        if (!open) return;
        items.filter(it => !it.top && groupOf(it) === g).forEach(it => {
          const b = document.createElement('button');
          b.className = 'im-item';
          b.textContent = text(it.label);
          b.addEventListener('click', e => {
            e.stopPropagation();
            try { it.onClick && it.onClick(); } catch (err) { console.error('[IllyMenu] entry failed', err); }
            if (it.keepOpen) render(); else list.style.display = 'none';
          });
          list.appendChild(b);
        });
      });
      const x = document.createElement('button');   // Close: folds the menu without choosing an entry
      x.className = 'im-item im-close';
      x.textContent = '✕ Close';
      x.addEventListener('click', e => { e.stopPropagation(); list.style.display = 'none'; });
      list.appendChild(x);
    }

    btn.addEventListener('click', e => {
      e.stopPropagation();
      if (list.style.display === 'block') { list.style.display = 'none'; return; }
      openList.length = 0;   // every group is folded each time the menu is opened (the game is one page, so a page load alone would keep an opened group open for the whole visit)
      render();
      list.style.display = 'block';
    });
    document.addEventListener('click', e => {
      if (list.style.display === 'block' && !e.target.closest('#illy-menu-list')) list.style.display = 'none';
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') list.style.display = 'none'; });

    // Phone: keep the button and the list on the VISIBLE part of the screen whatever the zoom or the browser bars do
    // (fixed elements follow the layout viewport, which can be off screen when the page is zoomed or in desktop-site mode).
    function place() {
      const vv = W.visualViewport;
      if (!vv) return;
      const k = 1 / vv.scale;
      const bh = btn.offsetHeight || 36;
      const y = vv.offsetTop + vv.height * 0.96 - bh * k;
      const x = vv.offsetLeft + 10 * k;
      const set = (el, o) => Object.keys(o).forEach(n => el.style.setProperty(n, o[n], 'important'));
      list.style.maxHeight = Math.max(80, (y - vv.offsetTop - 12 * k) / k) + 'px';
      const lh = list.style.display === 'block' ? list.offsetHeight : 0;
      set(btn, { bottom: 'auto', right: 'auto', 'transform-origin': '0 0', transform: 'scale(' + k + ')', top: y + 'px', left: x + 'px' });
      set(list, { bottom: 'auto', right: 'auto', 'transform-origin': '0 0', transform: 'scale(' + k + ')', top: (y - 4 * k - lh * k) + 'px', left: x + 'px' });
    }
    if (W.visualViewport) { W.visualViewport.addEventListener('resize', place); W.visualViewport.addEventListener('scroll', place); }
    W.addEventListener('resize', place);
    btn.addEventListener('click', () => setTimeout(place, 0));
    list.addEventListener('click', () => setTimeout(place, 0));
    place();
    setInterval(place, 1000);
  }

  // ---------- registration: drain anything queued earlier, then take new entries directly ----------
  function add(item) { if (item && item.label && item.onClick) items.push(item); }
  const q = (W.__illyMenuQ = W.__illyMenuQ || []);
  q.splice(0).forEach(add);
  q.push = function (item) { add(item); return items.length; };
  W.IllyMenu = { register: add };


  function start() {
    build();
    W.dispatchEvent(new Event('illymenu-ready'));
    console.log('[IllyMenu] loaded');
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();

// ======================= CitySend 0.9.22 =======================
__illyLate(function () {

(function () {
  'use strict';

  // <illy-helpers esc sleep cleanName cities>   (from Illy_Helpers.js: edit there, then run Build_Scripts.py helpers)
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // "03. Citadel (Capital) - Legendary City" -> "03. Citadel"
  function cleanName(t) {
    t = t.replace(/\s+/g, ' ').trim();
    const m = t.match(/^(\d+\.\s.*?)(?:\s*\(|\s+-\s|$)/);
    return m ? m[1].trim() : t;
  }

  // The cities of the logged-in account and the active one. Cities come from the game's city menu (.cityMenu[data-townid], first child div = name);
  // the active city is the one city name found in the top 90 px of the page. A script wraps findActiveCity with its own panel, so that its own text is not read:
  //     function activeCity() { return findActiveCity('#my-panel'); }
  function citySelect() {   // fallback only: a <select> of cities near the top of the page
    return [...document.querySelectorAll('select')].find(s => {
      const r = s.getBoundingClientRect();
      return r.top >= 0 && r.top < 140 && r.height > 0 && s.options.length > 0 && /^\d+\.\s/.test(s.options[0].textContent.trim());
    }) || null;
  }
  function accountCities() {
    const els = [...document.querySelectorAll('.cityMenu[data-townid]')];
    if (els.length) {
      const seen = new Set();
      return els.map(el => {
        const d = el.getElementsByTagName('div')[0];
        const m = el.textContent.match(/(-?\d+)\s*[|,]\s*(-?\d+)\s*\]?\s*$/) || el.textContent.match(/(-?\d+)\s*\|\s*(-?\d+)/);
        return { id: el.getAttribute('data-townid'), name: cleanName(d ? d.textContent : el.textContent), selected: false, xy: m ? m[1] + '|' + m[2] : '' };
      }).filter(c => c.id && c.name && !seen.has(c.id) && seen.add(c.id));
    }
    const s = citySelect();
    if (!s) return [];
    return [...s.options].map(o => ({
      id: /^\d+$/.test(o.value) ? o.value : '',
      name: cleanName(o.textContent),
      selected: o.selected
    })).filter(c => c.name);
  }
  function findActiveCity(skip) {
    const cities = accountCities();
    const sel = cities.find(c => c.selected);
    if (sel) return sel;
    const texts = [];
    [...document.querySelectorAll('body *')].filter(el => {
      if (el.closest('.cityMenu') || (skip && el.closest(skip))) return false;
      const r = el.getBoundingClientRect();
      return r.top >= 0 && r.top < 90 && r.height > 0 && r.height < 60;
    }).forEach(el => {
      if (el.tagName === 'SELECT') [...el.selectedOptions].forEach(o => texts.push(o.textContent));
      else if (el.tagName === 'INPUT') texts.push(el.value);
      else if (!el.children.length) texts.push(el.textContent);
    });
    const hits = cities.filter(c => texts.some(t => t && t.includes(c.name)));
    return hits.length === 1 ? hits[0] : null;
  }
  // </illy-helpers>
  function activeCity() { return findActiveCity('#dbs-root'); }

  const SEND_URL = '/Trade/SendTrade';
  const OWN_KEY = 'citySendTrades';   // own saves: { "<townId or city name>": [trade, ...] }; DurcTools data is not used
  const DELAY_MS = 2500;              // pause between sends
  const FAIL_WORDS = /error|not enough|insufficient|fail|invalid|cannot|unable/i;
  const ALL_CITIES = [
    // no city list in the general bundle
  ].map(a => ({ acct: a[0], id: a[1], name: a[2], xy: a[3] }));

  let running = false;
  let stopFlag = false;
  let saveArmed = false;              // true only for 1.5 s while Save current page order presses the page's own Send (captured, not sent)
  let uiKey = null;                   // selected city key in the panel
  let uiMode = 'send';                // 'send' | 'save'
  let uiPick = null;                  // destination picker open: a row index in the Send tab
  let pickQ = '';                     // picker search text
  let uiNew = null;                   // { key, oi }: the order just saved; only it is pre-ticked in the Send tab


  // ---------- cities of the logged-in account (from the game's city dropdown) ----------
  // Same source DurcTools3 uses: elements .cityMenu[data-townid] in the game's city menu (first child div = name)
  // Active city: the selected option if a <select> is used, else the one city whose name appears in the top bar

  // ---------- saved trades ----------
  function loadOwn() {
    try {
      const o = JSON.parse(localStorage.getItem(OWN_KEY) || '{}');
      return o && typeof o === 'object' && !Array.isArray(o) ? o : {};
    } catch (e) { return {}; }
  }
  function saveOwn(o) { localStorage.setItem(OWN_KEY, JSON.stringify(o)); }

  function stamp(t) { return Number(t.dated || t.date || t.time) || 0; }
  function stampLabel(t) {
    const n = stamp(t);
    if (!n) return 'no date';
    const d = new Date(n);
    return isNaN(d) ? 'no date' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  }

  // Switch the game to one of this account's cities by clicking its row in the city menu (the active row is div.cityMenu.selected).
  // Three targets are tried in turn (the row's name box, the row, a link in it), each with real mouse events and 3.5 s to show as active.
  async function switchToCity(id) {
    const cur = () => { const e = document.querySelector('.cityMenu.selected'); if (e) return e.getAttribute('data-townid'); const a = activeCity(); return a ? a.id : null; };
    if (cur() === id) return true;
    const row = document.querySelector('.cityMenu[data-townid="' + id + '"]');
    if (!row) return false;
    const fire = el => ['mousedown', 'mouseup', 'click'].forEach(t => el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: window })));
    for (const el of [row.getElementsByTagName('div')[0], row, row.querySelector('a')].filter(Boolean)) {
      fire(el);
      for (let t = 0; t < 3500; t += 250) { if (cur() === id) { await sleep(600); return true; } await sleep(250); }
    }
    console.log('[CitySend] city row that did not switch:', row.outerHTML.slice(0, 600));
    return false;
  }

  function buildGroups() {
    const cities = accountCities();
    const own = loadOwn();
    const mine = cities.length
      ? cities.map(c => ({ id: c.id, name: c.name }))
      : Object.keys(own).map(k => ({ id: /^[0-9]+$/.test(k) ? k : '', name: (own[k][0] && own[k][0].sourceName) || k }));   // fallback if the city dropdown is not found
    // the cities of the other account follow, so the list shows both accounts; they can be viewed and edited but not sent from
    const have = new Set(mine.map(c => c.id));
    const others = ALL_CITIES.filter(c => !have.has(c.id)).map(c => ({ id: c.id, name: c.name, other: c.acct }));
    const base = mine.concat(others);
    return base.map(c => {
      const key = c.id || c.name;
      const ownList = own[key] || [];
      const trades = ownList.map((t, oi) => ({ t, src: 'own', oi }));
      trades.sort((a, b) => (stamp(b.t) - stamp(a.t)) || ((b.oi === undefined ? -1 : b.oi) - (a.oi === undefined ? -1 : a.oi)));   // most recent first; trades without a date go last
      return { key, id: c.id, name: c.name, other: c.other || '', trades };
    });
  }

  function itemNames(trade) {
    const names = Object.assign({}, trade.names || {});
    try {
      const doc = new DOMParser().parseFromString(trade.itemsHtml || '', 'text/html');
      doc.querySelectorAll('tr[id^="cons"]').forEach(tr => {
        const id = tr.id.replace('cons', '');
        const t = tr.querySelector('td.left');
        if (t) names[id] = t.textContent.trim();
      });
    } catch (e) { /* ignore */ }
    return names;
  }

  function summarise(trade) {
    const names = itemNames(trade);
    const parts = [];
    const inp = trade.inputs || [];
    for (let i = 0; i < inp.length; i++) {
      if (inp[i][0] === 'ItemId' && inp[i + 1] && inp[i + 1][0] === 'Quantity') {
        parts.push((names[inp[i][1]] || 'Item ' + inp[i][1]) + ' ' + Number(inp[i + 1][1]).toLocaleString());
      }
    }
    return parts.join(', ') || '(no items found)';
  }

  function bodyOf(trade) {
    const p = new URLSearchParams();
    (trade.inputs || []).forEach(([k, v]) => p.append(k, v));
    return p.toString();
  }

  function coords(trade) {
    const f = k => { const x = (trade.inputs || []).find(i => i[0] === k); return x ? x[1] : '?'; };
    return f('SendX') + '|' + f('SendY');
  }

  // destination shown as a city name when the coordinates belong to one of the account's cities
  function destLabel(trade) {
    const c = coords(trade);
    const city = ALL_CITIES.find(x => x.xy === c) || accountCities().find(x => x.xy && x.xy === c);
    if (city) return city.name;
    return /^-?\d+\|-?\d+$/.test(trade.destName || '') ? 'Other city' : trade.destName;
  }

  // The city name in the game's "To City:" field (the request itself carries only X and Y)
  function pageDestName() {
    const lab = [...document.querySelectorAll('td,th,span,div,label,b,strong')]
      .find(e => !e.children.length && /^\s*To City:?\s*$/i.test(e.textContent) && !e.closest('#dbs-root'));
    const inputs = [...document.querySelectorAll('input')].filter(i => i.value && !i.closest('#dbs-root') && (i.type === 'text' || !i.type));
    if (lab) {
      const lr = lab.getBoundingClientRect();
      const cx = (lr.left + lr.right) / 2;
      const below = inputs.map(i => ({ i, r: i.getBoundingClientRect() }))
        .filter(x => x.r.top >= lr.top - 4 && x.r.left - 40 <= cx && x.r.right + 40 >= cx)
        .sort((a, b) => (a.r.top - lr.top) - (b.r.top - lr.top));
      if (below.length) return below[0].i.value.trim();
    }
    const m = inputs.find(i => /^\d+[a-z]?\.\s/.test(i.value.trim()));   // fallback: an input holding "NN. City name"
    return m ? m.value.trim() : '';
  }

  // ---------- capture the page's own city send (save mode) ----------
  function consignmentNames() {
    const names = {};
    document.querySelectorAll('tr[id^="cons"]').forEach(tr => {
      const id = tr.id.replace('cons', '');
      const t = tr.querySelector('td.left');
      if (t) names[id] = t.textContent.trim();
    });
    return names;
  }

  function captureTrade(body) {
    try { learnDest(); } catch (e) { /* nothing to learn */ }
    const city = activeCity();
    if (!city) throw new Error('active city not found; nothing saved');
    const p = new URLSearchParams(String(body));
    const inputs = [...p.entries()];
    const x = p.get('SendX'), y = p.get('SendY');
    let destName = pageDestName() || (x + '|' + y);
    const trade = {
      sourceName: city.name,
      destName,
      dated: Date.now(),
      url: location.href,
      inputs,
      names: consignmentNames()
    };
    const own = loadOwn();
    const key = city.id || city.name;
    (own[key] = own[key] || []).push(trade);
    saveOwn(own);
    return { trade, city, key, oi: own[key].length - 1 };
  }

  // Save the order that is on the city trade page without a Save mode: presses the page's own Send with capture forced on for a moment,
  // so the stored body is exactly what the page would send (same method as HubSend). Nothing is sent.
  function saveCurrentPageOrder() {
    const table = document.querySelector('#consignment');
    if (!table) { toast('Open the city Trade, Send page and build the order first (destination, items), then save it.'); return; }
    if (!table.querySelector('tr[id^="cons"]')) { toast('The Consignment is empty. Add items first.'); return; }
    const scope = table.closest('form') || document;
    const btn = [...scope.querySelectorAll('input[type="submit"],input[type="button"],button')]
      .find(b => /send/i.test(b.value || b.textContent || '') && !/remove|all/i.test(b.value || b.textContent || '') && !b.closest('#dbs-root,#dbs-panel'));
    if (!btn) { toast('Page Send button not found on this page.'); return; }
    const was = saveArmed;
    saveArmed = true;
    btn.click();
    setTimeout(() => { saveArmed = was; }, 1500);
  }

  // Opening the Save New Order tab takes the game to the plain Trade, Orders page of the ACTIVE city (no city switch). Already on an Orders page = nothing changes.
  function openOrderPage() {
    if (/^#\/Trade\/Orders/i.test(location.hash)) return;
    location.assign(location.origin + '/#/Trade/Orders');
  }

  const origOpen = XMLHttpRequest.prototype.open;
  const origSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url) {
    this._csUrl = String(url);
    return origOpen.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function (body) {
    if (saveArmed && /\/Trade\/SendTrade(\?|$)/i.test(this._csUrl || '')) {
      try {
        const r = captureTrade(body);
        toast('Saved to ' + r.city.name + ' (NOT sent), destination ' + destLabel(r.trade) + ': ' + summarise(r.trade) + '. It is now listed in the City Send panel.');
        console.log('[CitySend] saved', r);
        uiNew = { key: r.key, oi: r.oi };
        uiKey = r.key;
        uiMode = 'send';
        panel.style.display = 'block';
        render();
      } catch (e) {
        console.error('[CitySend] save failed', e);
        toast('Save failed: ' + e.message);
      }
      try { this.abort(); } catch (e) { /* ignore */ }
      return;   // never forward to the server
    }
    return origSend.apply(this, arguments);
  };

  // ---------- UI ----------
  const css = `
  #dbs-root{position:fixed;left:8px;bottom:8px;z-index:2147483647;font:13px 'Segoe UI',Arial,sans-serif;color:#d6e6f7}
  #dbs-btn,#dbs-hide{background:linear-gradient(180deg,#12304a,#0b1d31);color:#2de2e6;border:1px solid #1f4a6e;border-radius:4px;padding:6px 10px;cursor:pointer}
  #dbs-panel{display:none;position:fixed;left:8px;bottom:calc(4% + 52px);top:auto;right:auto;max-height:calc(96% - 70px) !important;z-index:2147483647;width:390px !important;box-sizing:border-box !important;max-width:calc(100vw - 16px) !important;max-height:80vh;overflow:auto;background-color:#060a12;background-image:radial-gradient(600px 300px at 80% -10%,#10223d 0,transparent 60%),linear-gradient(rgba(45,226,230,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(45,226,230,.045) 1px,transparent 1px);background-size:auto,36px 36px,36px 36px;color:#d6e6f7;border:1px solid #1c3350;border-radius:6px;padding:10px;scrollbar-width:thin;scrollbar-color:#24456b #060a12;box-shadow:0 0 18px rgba(45,226,230,.18),0 4px 14px rgba(0,0,0,.6)}
  #dbs-panel h3{margin:0 0 6px;font-size:14px;color:#2de2e6;letter-spacing:.04em;text-shadow:0 0 14px rgba(45,226,230,.45);cursor:move}
  #dbs-panel table{border-collapse:collapse;width:100%;margin:6px 0}
  #dbs-panel td{border-bottom:1px solid #1c3350;padding:3px 4px;vertical-align:top}
  #dbs-panel b{color:#eaf3ff}
  #dbs-panel select,#dbs-panel input[type=text]{background:#08111e;color:#d6e6f7;border:1px solid #1c3350;border-radius:4px;padding:3px 6px}
  #dbs-panel input[type=checkbox]{accent-color:#2de2e6}
  #dbs-panel button{margin:4px 8px 4px 0 !important;padding:3px 7px !important;min-width:0 !important;width:auto !important;height:auto !important;font-size:12px !important;line-height:1.3 !important;cursor:pointer}
  #dbs-panel button:not(.dbs-tab){background:linear-gradient(180deg,#12304a,#0b1d31) !important;background-image:linear-gradient(180deg,#12304a,#0b1d31) !important;color:#2de2e6 !important;border:1px solid #1f4a6e !important;border-radius:4px !important;box-shadow:none !important;text-shadow:none !important;font-weight:600 !important;text-align:center !important}
  #dbs-panel button:not(.dbs-tab):hover{border-color:#2de2e6 !important;box-shadow:0 0 12px rgba(45,226,230,.35) !important;color:#fff !important}
  #dbs-panel button:disabled{opacity:.45;cursor:default}
  #dbs-panel .dbs-modes{margin:6px 0}
  #dbs-panel .dbs-tab{margin:0 4px 0 0;padding:4px 8px;border:1px solid #1f4a6e;border-radius:4px;background:#08111e;color:#7f95ad;font-weight:bold;cursor:pointer}
  #dbs-panel .dbs-tab.on{background:rgba(45,226,230,.14);color:#2de2e6;border-color:#2de2e6}
  #dbs-log{white-space:pre-wrap;font:12px Consolas,monospace;background:#08111e;color:#d6e6f7;border:1px solid #1c3350;padding:4px;max-height:160px;overflow:auto;margin-top:6px}
  #dbs-toast{position:fixed;left:8px;bottom:46px;z-index:2147483647;max-width:420px;background:#0d1626;color:#d6e6f7;border:1px solid #1f4a6e;font:12px 'Segoe UI',Arial,sans-serif;padding:6px 10px;border-radius:4px;display:none}
  .dbs-pick{border:1px solid #1f4a6e;border-radius:4px;background:#08111e;padding:6px;margin:6px 0}
  .dbs-pick input{width:96%;padding:4px;margin:4px 0}
  .dbs-pl{max-height:200px;overflow:auto;border:1px solid #1c3350}
  .dbs-pl .gh{background:#12304a;color:#2de2e6;font-weight:bold;padding:2px 6px}
  .dbs-pl .pc{padding:3px 8px;cursor:pointer;border-bottom:1px solid #12233a}
  .dbs-pl .pc:hover{background:rgba(45,226,230,.08)}
  .dbs-warn{color:#ff5d73;font-weight:bold}
  .dbs-tag{color:#7f95ad;font-size:11px}
  #dbs-hide{margin-left:2px;opacity:.85}
  #dbs-root.min #dbs-btn{display:none}
  #dbs-root.min #dbs-hide{padding:0 4px;font-size:11px;opacity:.35}
  #dbs-root.min #dbs-hide:hover{opacity:1}
  #dbs-root:not(.fb) #dbs-btn,#dbs-root:not(.fb) #dbs-hide{display:none}
  `;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = 'dbs-root';
  root.innerHTML = '<div id="dbs-panel"></div><button id="dbs-btn">City Send</button><button id="dbs-hide" title="Hide or show the City Send button">&#8211;</button>';
  document.body.appendChild(root);
  const toastEl = document.createElement('div');
  toastEl.id = 'dbs-toast';
  document.body.appendChild(toastEl);
  const panel = root.querySelector('#dbs-panel');
  console.log('[CitySend] loaded');

  let toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.style.display = 'none'; }, 6000);
  }

  // hide / show the fallback button so it does not cover the game (remembered between pages)
  const hideBtn = root.querySelector('#dbs-hide');
  function setMin(min) {
    root.classList.toggle('min', min);
    hideBtn.innerHTML = min ? '+' : '&#8211;';
    if (min) panel.style.display = 'none';
    try { localStorage.setItem('dbsHidden', min ? '1' : '0'); } catch (e) { /* ignore */ }
  }
  hideBtn.addEventListener('click', e => { e.stopPropagation(); setMin(!root.classList.contains('min')); }, true);
  try { setMin(localStorage.getItem('dbsHidden') === '1'); } catch (e) { /* ignore */ }

  // drag the panel by its title
  let drag = null;
  panel.addEventListener('mousedown', e => {
    if (!e.target.closest('h3')) return;
    const r = panel.getBoundingClientRect();
    drag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
    panel.style.right = 'auto';
    panel.style.left = r.left + 'px';
    panel.style.top = r.top + 'px';
    e.preventDefault();
  });
  document.addEventListener('mousemove', e => {
    if (!drag) return;
    panel.style.left = Math.max(0, e.clientX - drag.dx) + 'px';
    panel.style.top = Math.max(0, e.clientY - drag.dy) + 'px';
  });
  document.addEventListener('mouseup', () => { drag = null; });

  root.querySelector('#dbs-btn').addEventListener('click', e => {
    e.stopPropagation();
    panel.style.display = panel.style.display === 'block' ? 'none' : 'block';
    if (panel.style.display === 'block') {
      try { render(); }
      catch (err) {
        console.error('[CitySend] render failed', err);
        panel.innerHTML = '<h3>City Send</h3><span class="dbs-warn">Error: ' + esc(err.message) + '</span>';
      }
    }
  }, true);

  // open the panel on a given tab, on the active city (menu entries use this)
  function openPanel(mode) {
    uiMode = mode;
    uiNew = null;
    uiKey = null;   // render() then picks the active city
    panel.style.display = 'block';
    try { render(); }
    catch (err) {
      console.error('[CitySend] render failed', err);
      panel.innerHTML = '<h3>City Send</h3><span class="dbs-warn">Error: ' + esc(err.message) + '</span>';
    }
  }


  // ---------- other players' destination cities: learned from the trade page, remembered, offered in the picker ----------
  // When the game's own To City finder shows a city (id, name, owner, coordinates) that is not in ALL_CITIES or this account's list, it is stored in localStorage
  // `citySendDests`, so a city of any other player can be picked as a destination and loaded with its owner, like the ISP and Otsu cities.
  const DEST_KEY = 'citySendDests';
  function learnedDests() { try { return JSON.parse(localStorage.getItem(DEST_KEY) || '[]'); } catch (e) { return []; } }
  function learnDest() {
    const val = s => { const e = document.querySelector(s); return e ? String(e.value || '').trim() : ''; };
    const id = val('#finderTownID'), name = val('#finderTownName'), sx = val('input[name="SendX"]'), sy = val('input[name="SendY"]');
    if (!/^\d+$/.test(id) || !name || !/^-?\d+$/.test(sx) || !/^-?\d+$/.test(sy)) return;
    const fx = val('#finderX'), fy = val('#finderY');
    if ((fx && fx !== sx) || (fy && fy !== sy)) return;   // the fields disagree: a half-updated page, store nothing
    const xy = sx + '|' + sy;
    if (ALL_CITIES.some(c => c.id === id || c.xy === xy) || accountCities().some(c => c.id === id)) return;
    const rec = { id, name, xy, player: val('#finderPlayerName'), playerId: val('#finderPlayerID') };
    const list = learnedDests(), i = list.findIndex(c => c.id === id);
    if (i >= 0) { if (JSON.stringify(list[i]) === JSON.stringify(rec)) return; list[i] = rec; } else list.push(rec);
    try { localStorage.setItem(DEST_KEY, JSON.stringify(list)); } catch (e) { /* storage full or blocked: the city is simply not remembered */ }
  }
  setInterval(() => { try { learnDest(); } catch (e) { /* page not ready */ } }, 1500);

  // ---------- destination picker (cities of both accounts) ----------
  // ISP and Otsu cities plus the cities of whatever account is logged in (any player), so the script works on a foreign account too
  function pickCities() {
    const known = new Set(ALL_CITIES.map(c => c.id));
    const here = accountCities().filter(c => c.id && c.xy && !known.has(c.id)).map(c => ({ acct: 'This account', id: c.id, name: c.name, xy: c.xy }));
    const learned = learnedDests().filter(c => !known.has(c.id) && !here.some(h => h.id === c.id)).map(c => ({ acct: 'Players', id: c.id, name: c.name, xy: c.xy, player: c.player, playerId: c.playerId }));
    return ALL_CITIES.concat(here, learned);
  }
  function typedXY(q) {   // "100|-200", "100,-200" or "100 -200"
    const m = q.trim().match(/^(-?\d+)\s*[|,\/ ]\s*(-?\d+)$/);
    return m ? m[1] + '|' + m[2] : '';
  }
  function pickListHtml() {
    const q = pickQ.trim().toLowerCase();
    const all = pickCities();
    const xy = typedXY(q);
    let h = xy ? '<div class="pc" data-xy="' + esc(xy) + '">Use coordinates <b>' + esc(xy) + '</b></div>' : '';
    ['ISP', 'Otsu', 'This account', 'Players'].forEach(acct => {
      const list = all.map((c, k) => ({ c, k })).filter(x => x.c.acct === acct && (!q || (x.c.name + ' ' + x.c.xy + ' ' + (x.c.player || '')).toLowerCase().includes(q)));
      if (!list.length) return;
      h += '<div class="gh">' + acct + ' (' + list.length + ')</div>' + list.map(x => '<div class="pc" data-k="' + x.k + '">' + esc(x.c.name) + (x.c.player ? ' (' + esc(x.c.player) + ')' : '') + ' <span class="dbs-tag">' + esc(x.c.xy) + '</span></div>').join('');
    });
    return h || '<div class="pc">No city matches. Type coordinates such as 100|-200 to use them directly.</div>';
  }
  // title: what the pick is for; onPick(city) is called with the chosen { acct, id, name, xy }
  function pickerHtml(title) {
    return '<div class="dbs-pick"><b>' + esc(title) + '</b><input id="dbs-q" placeholder="Search a city name or coordinates" value="' + esc(pickQ) + '"><div class="dbs-pl" id="dbs-pl">' + pickListHtml() + '</div><button id="dbs-pcancel">Cancel</button></div>';
  }
  function wirePicker(onPick) {
    const q = panel.querySelector('#dbs-q'), pl = panel.querySelector('#dbs-pl');
    q.oninput = () => { pickQ = q.value; pl.innerHTML = pickListHtml(); };
    pl.onclick = e => {
      const xy = e.target.closest('.pc[data-xy]');
      if (xy) { onPick({ acct: '', id: '', name: xy.dataset.xy, xy: xy.dataset.xy }); return; }
      const el = e.target.closest('.pc[data-k]');
      if (el) onPick(pickCities()[+el.dataset.k]);
    };
    panel.querySelector('#dbs-pcancel').onclick = () => { uiPick = null; render(); };
    q.focus();
  }
  // copy a saved trade to a new destination and store it under the same source city
  function retarget(group, row, city) {
    const copy = JSON.parse(JSON.stringify(row.t));
    const [px, py] = city.xy.split('|');
    copy.inputs = (copy.inputs || []).map(([k, v]) => [k, k === 'SendX' ? px : k === 'SendY' ? py : v]);
    copy.destName = city.name;
    copy.dated = Date.now();
    copy.sourceName = copy.sourceName || group.name;
    copy.names = Object.assign({}, itemNames(row.t));
    const own = loadOwn();
    (own[group.key] = own[group.key] || []).push(copy);
    saveOwn(own);
    uiNew = { key: group.key, oi: own[group.key].length - 1 };
    uiPick = null;
    toast('Saved a copy for ' + group.name + ' to ' + city.name + ' (NOT sent): ' + summarise(copy) + '.');
    render();
  }

  function render() {
    const groups = buildGroups();
    if (!groups.length) {
      panel.innerHTML = '<h3>City Send</h3>No cities found. Open a game page with the city dropdown at the top, or save an order in the Save New Order tab first.<br><button id="dbs-close">Close</button>';
      panel.querySelector('#dbs-close').onclick = () => { panel.style.display = 'none'; };
      return;
    }
    const active = activeCity();
    const sel = groups.find(g => g.key === uiKey) || (active && groups.find(g => g.name === active.name)) || groups[0];
    uiKey = sel.key;
    const activeIsSel = !!active && active.name === sel.name;

    let body;
    if (uiMode === 'save') {
      body = `
      <div>Orders are saved under the <b>active city</b>${active ? ' (' + esc(active.name) + ')' : ''}.</div>
      ${active && !activeIsSel ? '<div class="dbs-warn">The selected city is ' + esc(sel.name) + ', but the active city is ' + esc(active.name) + '. Pick ' + esc(sel.name) + ' in the City dropdown above to save under it.</div>' : ''}
      <div><button id="dbs-new">Save current page order as new trade</button></div>
      <button id="dbs-close">Close</button>
      <div id="dbs-log"></div>`;
    } else {
      body = `
      <div><button id="dbs-all">Tick all</button><button id="dbs-none">Deselect all</button></div>
      <div id="dbs-note"></div>
      ${sel.trades.length ? '' : '<div>No saved trades for this city. Use the "Save New Order" tab.</div>'}
      ${typeof uiPick === 'number' && sel.trades[uiPick] ? pickerHtml('New destination for: ' + summarise(sel.trades[uiPick].t)) : ''}
      ${typeof uiPick === 'string' && /^L\d+$/.test(uiPick) && sel.trades[+uiPick.slice(1)] ? pickerHtml('Load into the trade page, to destination: ' + summarise(sel.trades[+uiPick.slice(1)].t)) : ''}
      <table>${sel.trades.map((x, i) => `
        <tr><td><input type="checkbox" class="dbs-ck" data-i="${i}"${!uiNew || uiNew.key !== sel.key || (x.src === 'own' && x.oi === uiNew.oi) ? ' checked' : ''}></td>
        <td><b>${esc(destLabel(x.t))}</b> (${esc(coords(x.t))}) <span class="dbs-tag">${uiNew && uiNew.key === sel.key && x.oi === uiNew.oi ? 'just saved' : 'saved here'}</span> <span class="dbs-tag">${esc(stampLabel(x.t))}</span><br>${esc(summarise(x.t))}<br><button class="dbs-load" data-i="${i}">Load into trade page</button><button class="dbs-loadto" data-i="${i}">Load to other destination</button><button class="dbs-chg" data-i="${i}">Change destination</button></td></tr>`).join('')}
      </table>
      <label id="dbs-confirm-row"><input type="checkbox" id="dbs-confirm"> I confirm <b>${esc(sel.name)}</b> is the active city in the game</label><br>
      <button id="dbs-go">Send Trade</button><button id="dbs-stop">Stop</button><button id="dbs-del">Delete ticked</button><button id="dbs-close">Close</button>
      <div id="dbs-log"></div>`;
    }

    panel.innerHTML = `
      <h3>City Send</h3>
      <div>City:
        <select id="dbs-src">${groups.map(g => `<option value="${esc(g.key)}"${g === sel ? ' selected' : ''}>${g.other ? '[' + esc(g.other) + '] ' : ''}${esc(g.name)} (${g.trades.length})</option>`).join('')}</select>
        <button id="dbs-next">Next City</button>
      </div>
      <div class="dbs-modes">
        <button class="dbs-tab${uiMode === 'send' ? ' on' : ''}" data-mode="send">Send Saved Trades</button><button class="dbs-tab${uiMode === 'save' ? ' on' : ''}" data-mode="save">Save New Order</button>
      </div>
      ${body}`;

    // Next City: the next city of the logged-in account in the game's city menu order (wraps round), then the same switch as the dropdown
    panel.querySelector('#dbs-next').onclick = () => {
      const mine = groups.filter(g => !g.other && g.id);
      if (mine.length < 2) { toast('The city list was not found (or the account has one city).'); return; }
      const cur = document.querySelector('.cityMenu.selected'), curId = cur ? cur.getAttribute('data-townid') : (active ? active.id : null);
      const g = mine[(mine.findIndex(x => x.id === curId) + 1) % mine.length];
      goToGroup(g);
    };
    panel.querySelector('#dbs-src').onchange = e => goToGroup(groups.find(x => x.key === e.target.value));
    async function goToGroup(g) {
      if (!g) return;
      uiKey = g.key; uiNew = null; uiPick = null;
      render();
      if (!g || g.other || !g.id) return;   // the other account's cities can only be viewed
      toast('Switching to ' + g.name + '...');
      const ok = await switchToCity(g.id);
      if (ok) toast('Now in ' + g.name + '.'); else { const a = document.querySelector('.cityMenu.selected'); toast('Could not switch to ' + g.name + ' (the active row reads ' + (a ? a.textContent.replace(/\s+/g, ' ').trim().slice(0, 30) : 'nothing') + ').', 9000); }
      render();
    }
    panel.querySelectorAll('.dbs-tab').forEach(t => { t.onclick = () => { uiMode = t.dataset.mode; uiPick = null; if (uiMode === 'save') { uiNew = null; openOrderPage(); } render(); }; });
    panel.querySelector('#dbs-close').onclick = () => { panel.style.display = 'none'; };

    if (uiMode === 'save') {
      panel.querySelector('#dbs-new').onclick = saveCurrentPageOrder;
      return;
    }

    const note = panel.querySelector('#dbs-note');
    const confirmBox = panel.querySelector('#dbs-confirm');
    if (sel.other) {
      note.innerHTML = '<span class="dbs-warn">' + esc(sel.name) + ' belongs to the ' + esc(sel.other) + ' account. You can view and change its trades here, but a send always leaves from the active city of the account you are logged in to, so Send Trade is disabled. Log in to ' + esc(sel.other) + ' to send.</span>';
      panel.querySelector('#dbs-go').disabled = true;
    } else if (activeIsSel) {
      note.textContent = 'Active city detected: ' + active.name;
      confirmBox.checked = true;
    } else {
      note.innerHTML = '<span class="dbs-warn">Active city not detected as ' + esc(sel.name) + '. Pick it in the City dropdown above, or tick the confirmation box.</span>';
    }
    panel.querySelectorAll('.dbs-load').forEach(b => { b.onclick = () => { loadIntoPage(sel.trades[+b.dataset.i].t); }; });
    panel.querySelectorAll('.dbs-loadto').forEach(b => { b.onclick = () => { uiPick = 'L' + b.dataset.i; render(); }; });
    panel.querySelector('#dbs-all').onclick = () => panel.querySelectorAll('.dbs-ck').forEach(c => { c.checked = true; });
    panel.querySelector('#dbs-none').onclick = () => panel.querySelectorAll('.dbs-ck').forEach(c => { c.checked = false; });
    panel.querySelectorAll('.dbs-chg').forEach(b => { b.onclick = () => { uiPick = +b.dataset.i; render(); }; });
    if (typeof uiPick === 'number' && sel.trades[uiPick]) wirePicker(c => retarget(sel, sel.trades[uiPick], c));
    else if (typeof uiPick === 'string' && /^L\d+$/.test(uiPick) && sel.trades[+uiPick.slice(1)]) {
      const row = sel.trades[+uiPick.slice(1)];
      wirePicker(c => {   // load a copy aimed at the picked city; nothing is stored
        const copy = JSON.parse(JSON.stringify(row.t));
        const [px, py] = c.xy.split('|');
        copy.inputs = (copy.inputs || []).map(([k, v]) => [k, k === 'SendX' ? px : k === 'SendY' ? py : v]);
        copy.destName = c.name;
        copy.names = Object.assign({}, itemNames(row.t));
        uiPick = null;
        loadIntoPage(copy);
        render();
      });
    }
    panel.querySelector('#dbs-stop').onclick = () => { stopFlag = true; };
    panel.querySelector('#dbs-go').onclick = () => run(sel);
    panel.querySelector('#dbs-del').onclick = () => {
      const ticked = [...panel.querySelectorAll('.dbs-ck')].filter(c => c.checked).map(c => sel.trades[+c.dataset.i]);
      if (!ticked.length) { log('Nothing ticked.'); return; }
      if (!window.confirm('Delete ' + ticked.length + ' saved trade(s) for ' + sel.name + '?')) return;
      const own = loadOwn();
      const drop = new Set(ticked.filter(x => x.src === 'own').map(x => x.oi));
      if (drop.size) { own[sel.key] = (own[sel.key] || []).filter((_, i) => !drop.has(i)); saveOwn(own); }
      lastSig = storeSig();
      render();
      log('Deleted ' + ticked.length + ' trade(s).');
    };
  }

  function log(msg) {
    const el = panel.querySelector('#dbs-log');
    if (el) { el.textContent += msg + '\n'; el.scrollTop = el.scrollHeight; }
  }


  async function run(group) {
    if (running) return;
    if (group.other) { log('Not sent: ' + group.name + ' belongs to the ' + group.other + ' account.'); return; }
    const confirmed = panel.querySelector('#dbs-confirm').checked;
    const picks = [...panel.querySelectorAll('.dbs-ck')].filter(c => c.checked).map(c => group.trades[+c.dataset.i].t);
    if (!picks.length) { log('Nothing ticked.'); return; }
    if (!confirmed) { log('Tick the active city confirmation first.'); return; }
    if (!window.confirm('Send ' + picks.length + ' trade(s) from ' + group.name + '?')) { log('Cancelled.'); return; }

    running = true; stopFlag = false;
    log('Sending ' + picks.length + ' trade(s) from ' + group.name);
    for (let n = 0; n < picks.length; n++) {
      if (stopFlag) { log('Stopped.'); break; }
      const t = picks[n];
      const label = (n + 1) + '/' + picks.length + ' to ' + destLabel(t) + ' (' + coords(t) + '): ' + summarise(t);
      try {
        const res = await fetch(SEND_URL, {
          method: 'POST',
          headers: {
            'accept': '*/*',
            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
            'x-requested-with': 'XMLHttpRequest'
          },
          body: bodyOf(t),
          credentials: 'include'
        });
        const text = await res.text();
        const snippet = text.replace(/\s+/g, ' ').slice(0, 200);
        if (!res.ok) { log('FAILED ' + label + '\n      HTTP ' + res.status + ' ' + snippet); break; }
        if (FAIL_WORDS.test(snippet)) { log('CHECK ' + label + '\n      reply: ' + snippet + '\n      Stopping so you can look.'); break; }
        log('OK ' + label + (snippet ? '\n      reply: ' + snippet : ''));
      } catch (e) {
        log('ERROR ' + label + '\n      ' + e.message); break;
      }
      if (n < picks.length - 1) await sleep(DELAY_MS);
    }
    running = false;
    log('Done.');
  }

  // ---------- export the account's cities (town ID and name) as a text file ----------
  function exportCities() {
    const cities = accountCities();
    if (!cities.length) { toast('No cities found. Open the game city menu once and try again.'); return; }
    const lines = ['TownId\tCity\tCoordinates'].concat(cities.map(c => (c.id || '?') + '\t' + c.name + '\t' + (c.xy || '')));
    const blob = new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'Illy_Cities.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('Saved Illy_Cities.txt (' + cities.length + ' cities) to your Downloads folder.');
  }

  // ---------- load a saved order into the game's own trade page (Trade, Orders) so it can be edited and sent with the game's Send ----------
  // Page structure (from Dump Trade Form, 13 Nov 2026): table#consignment with rows tr#cons<ItemId> (icon span, td.left name, hidden ItemId, text Quantity, Remove button);
  // hidden SendX and SendY inputs (several), finderTownName and finderTownID for the To City, finderPlayerName and finderPlayerID for the To Player, finderX and finderY for display.
  const OWNERS = { ISP: { name: 'AccountA', id: '0' }, Otsu: { name: 'AccountB', id: '0' } };

  function treeItem(name) {
    const tree = document.querySelector('#tree');
    if (!tree) return null;
    for (const ins of tree.querySelectorAll('a > ins[title]')) {
      const m = ins.getAttribute('title').replace(/^[\s\u00a0]+/, '').match(/^(.*) \(([\d,]+)\)$/);
      if (m && m[1] === name) {
        const cls = ins.className.split(/\s+/).filter(c => c && !/^jstree/.test(c)).join(' ');
        return { cls, qty: Number(m[2].replace(/,/g, '')), a: ins.parentElement };
      }
    }
    return null;
  }

  // open Trade, Orders for the destination coordinates (#/Trade/Orders/<x>/<y>), wait for the order form, then fill it
  function loadIntoPage(trade) {
    const inp0 = trade.inputs || [];
    const g = k => { const x = inp0.find(i => i[0] === k); return x ? x[1] : ''; };
    const want = '#/Trade/Orders/' + g('SendX') + '/' + g('SendY');
    const old = document.querySelector('#consignment');
    if (old && location.hash === want) return fillTradePage(trade);
    if (!/^-?\d+$/.test(g('SendX')) || !/^-?\d+$/.test(g('SendY'))) return fillTradePage(trade);
    location.assign(location.origin + '/' + want);   // the same link as typing it in the address bar
    let tries = 0;
    const timer = setInterval(() => {
      tries++;
      const t = document.querySelector('#consignment');
      // the form is ready when it is a new element, or (if the game re-uses it) after 2 s on the right hash
      if (location.hash === want && t && document.querySelector('#tree') && (t !== old || tries >= 10)) { clearInterval(timer); fillTradePage(trade); }
      else if (tries > 50) { clearInterval(timer); toast('The trade page did not open for ' + coords(trade) + ' (address is ' + location.hash + '). Open it yourself, then load again.'); }
    }, 200);
    return true;
  }

  function fillTradePage(trade) {
    const table = document.querySelector('#consignment');
    if (!table) { toast('Open the city Trade page first (Trade, pick any destination, so the order form shows), then load again.'); return false; }
    const inp = trade.inputs || [];
    const get = k => { const x = inp.find(i => i[0] === k); return x ? x[1] : ''; };
    const sx = get('SendX'), sy = get('SendY');
    const setAll = (sel, v) => document.querySelectorAll(sel).forEach(e => { e.value = v; });
    // destination
    setAll('input[name="SendX"]', sx); setAll('input[name="SendY"]', sy);
    setAll('#finderX', sx); setAll('#finderY', sy);
    const city = pickCities().find(c => c.xy === sx + '|' + sy);
    if (city) {
      setAll('#finderTownName', city.name); setAll('#finderTownID', city.id);
      const o = OWNERS[city.acct] || (city.player ? { name: city.player, id: city.playerId } : null);
      if (o) { setAll('#finderPlayerName', o.name); setAll('#finderPlayerID', o.id); }
    } else {
      setAll('#finderTownName', trade.destName && !/^-?\d+\|-?\d+$/.test(trade.destName) ? trade.destName : '');
    }
    // items: replace the rows of the current order
    const names = itemNames(trade);
    table.querySelectorAll('tr[id^="cons"]').forEach(tr => tr.remove());
    const tree = document.querySelector('#tree');
    if (tree) tree.querySelectorAll('a.jstree-clicked').forEach(a => a.classList.remove('jstree-clicked'));
    const hasDt = !!(window.dt && window.dt.trade);
    const short = [];
    let n = 0;
    for (let i = 0; i < inp.length; i++) {
      if (inp[i][0] !== 'ItemId' || !inp[i + 1] || inp[i + 1][0] !== 'Quantity') continue;
      const id = inp[i][1], q = inp[i + 1][1], nm = names[id] || ('Item ' + id);
      const t = treeItem(nm);
      const cls = t ? t.cls : 'base';
      const tr = document.createElement('tr');
      tr.id = 'cons' + id;
      tr.innerHTML = '<td><span class="name ' + esc(cls) + '" data="' + (/^base( |$)/.test(cls) ? 'c' : 'i') + '=' + esc(id) + '" title="' + esc(nm) + '"></span></td><td class="left">' + esc(nm) + '</td><td class="right">' +
        (hasDt && t ? '<input type="button" onclick="dt.trade.sendAll(event)" title="Send all" data-qty="' + t.qty + '" class="greenB">' : '') +
        '<input type="hidden" value="' + esc(id) + '" name="ItemId" style="width: 70px;"><input type="text" name="Quantity" value="' + esc(q) + '" style="width: 70px;" placeholder="1000"' + (hasDt ? ' onblur="dt.trade.getVanTots()"' : '') + '></td>' +
        '<td><input type="submit" class="short remCon" value="Remove" tabindex="-1"></td>';
      table.querySelector('tbody').appendChild(tr);
      if (t) { t.a.classList.add('jstree-clicked'); if (Number(q) > t.qty) { short.push(nm + ' (' + Number(q).toLocaleString() + ' wanted, ' + t.qty.toLocaleString() + ' here)'); tr.querySelector('input[name="Quantity"]').style.outline = '2px solid #c00'; } }
      else short.push(nm + ' (not in this city)');
      n++;
    }
    try { if (hasDt && window.dt.trade.getVanTots) window.dt.trade.getVanTots(); } catch (e) { /* ignore */ }
    toast('Loaded ' + n + ' item(s) for ' + (city ? city.name : coords(trade)) + '. Check the quantities, then press Send Trade Mission.' +
      (short.length ? ' Short or missing here: ' + short.join('; ') + '.' : ''));
    return true;
  }

  // keep the open panel in step with the saved trades (own saves), so a delete or a save made elsewhere shows without closing and reopening the menu
  function storeSig() {
    return localStorage.getItem(OWN_KEY) || '';
  }
  let lastSig = storeSig();
  setInterval(() => {
    const sig = storeSig();
    if (sig === lastSig) return;
    lastSig = sig;
    if (panel.style.display !== 'block' || running || uiPick !== null || panel.contains(document.activeElement) && document.activeElement.tagName === 'INPUT' && document.activeElement.type === 'text') return;
    try { render(); } catch (e) { console.error('[CitySend] refresh failed', e); }
  }, 1000);

  // ---------- IllyMenu: menu entries; floating button only if the menu is not installed ----------
  const menuQ = (window.__illyMenuQ = window.__illyMenuQ || []);
  // One entry: the City Send panel on the Save New Order tab for the active city, and the Trade, Orders page of that city. The Send tab is inside the panel.
  menuQ.push({ group: 'City Trades', label: 'Send City Trades', onClick: () => { openPanel('save'); openOrderPage(); } });
  window.addEventListener('illymenu-ready', () => root.classList.remove('fb'));
  setTimeout(() => { if (!window.IllyMenu) root.classList.add('fb'); }, 1500);
})();
});

// ======================= HubSend 0.4.20 =======================
__illyLate(function () {

(function () {
  'use strict';

  // <illy-helpers esc sleep>   (from Illy_Helpers.js: edit there, then run Build_Scripts.py helpers)
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // </illy-helpers>

  const DEFAULT_HUB = '';           // Castle of Mercy: listed first and selected by default in the panel
  const HUBS = {};   // HubId in #/Trade/HubOrders?HubId=<id>; all are always listed
  // Hub list recorded from the Trade Hubs pages (select#HubId, options "Name [in Region] Traders: ..."), kept in this browser; recorded names replace the built-in ones
  const HUBS_KEY = 'hubSendHubList';
  const hubsNow = () => { let rec = {}; try { rec = JSON.parse(localStorage.getItem(HUBS_KEY) || '{}'); } catch (e) { rec = {}; } return Object.assign({}, HUBS, rec); };
  function recordHubs() {
    const s = document.querySelector('select#HubId');
    if (!s) return;
    const rec = {};
    [...s.options].forEach(o => { const id = o.value, m = o.textContent.replace(/\s+/g, ' ').trim().match(/^(.*?)\s*(?:\[in\s|Traders:|$)/); if (/^[1-9]\d*$/.test(id) && m && m[1]) rec[id] = m[1]; });
    if (!Object.keys(rec).length) return;
    const txt = JSON.stringify(rec);
    try { if (localStorage.getItem(HUBS_KEY) !== txt) localStorage.setItem(HUBS_KEY, txt); } catch (e) { /* storage blocked */ }
  }
  // Default trade city, one per account: the one of the two that the logged-in account's city menu holds is used.
  const DEFAULT_CITY_IDS = [];   // no default trade city in the general bundle
  const SEND_URL = '/Trade/SendHubTrade';
  const STORE_KEY = 'hubSendTrades';   // own key; DurcTools3 never touches it
  const DELAY_MS = 2500;               // pause between sends
  const FAIL_WORDS = /error|not enough|insufficient|fail|invalid|cannot|unable/i;

  // Both accounts' cities (same list as CitySend): [account, townId, name, 'x|y']. townId is the ToId of a hub send.
  const ALL_CITIES = [
    // no city list in the general bundle
  ].map(a => ({ acct: a[0], id: a[1], name: a[2], xy: a[3] }));

  let saveMode = false;                // true only for 1.5 s while Save current page order presses the page's own Send (captured, not sent)
  let running = false;
  let stopFlag = false;
  let uiPick = null;                   // destination picker open: a row index (saved trade)
  let pickQ = '';                      // picker search text
  let uiHub = null;                    // selected source hub in the panel

  // ---------- storage ----------
  function loadTrades() {
    try {
      const list = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }
  function saveTrades(list) { localStorage.setItem(STORE_KEY, JSON.stringify(list)); }


  // ---------- helpers ----------
  // name of an id from any <select> option on the page (hub, destination, caravan set)
  function optionText(value) {
    for (const o of document.querySelectorAll('select option')) {
      if (o.value === String(value)) return o.textContent.trim().replace(/\s+/g, ' ');
    }
    return '';
  }

  // item names from the consignment rows (same markup the city trade page uses)
  function consignmentNames() {
    const names = {};
    document.querySelectorAll('tr[id^="cons"]').forEach(tr => {
      const id = tr.id.replace('cons', '');
      const t = tr.querySelector('td.left');
      if (t) names[id] = t.textContent.trim();
    });
    return names;
  }

  function cityName(id) { const c = ALL_CITIES.find(x => x.id === String(id)); return c ? c.name : ''; }

  function paramsOf(trade) { return new URLSearchParams(trade.body); }

  function summarise(trade) {
    const pairs = [...paramsOf(trade).entries()];
    const parts = [];
    for (let i = 0; i < pairs.length; i++) {
      if (pairs[i][0] === 'ItemId' && pairs[i + 1] && pairs[i + 1][0] === 'Quantity') {
        const id = pairs[i][1];
        parts.push(((trade.names || {})[id] || 'Item ' + id) + ' ' + Number(pairs[i + 1][1]).toLocaleString());
      }
    }
    return parts.join(', ') || '(no items found in body)';
  }

  // ---------- capture the page's own hub send ----------
  function captureTrade(body) {
    const p = new URLSearchParams(String(body));
    let destName = optionText(p.get('ToId')) || cityName(p.get('ToId')) || 'Town ' + p.get('ToId');
    const trade = {
      hubId: p.get('FromHub'),
      hubName: optionText(p.get('FromHub')) || 'Hub ' + p.get('FromHub'),
      toId: p.get('ToId'),
      destName,
      owningTown: p.get('OwningTown'),
      setName: optionText(p.get('OwningTown')),
      names: consignmentNames(),
      dated: Date.now(),
      body: p.toString()
    };
    const list = loadTrades();
    list.push(trade);
    saveTrades(list);
    return trade;
  }

  const origOpen = XMLHttpRequest.prototype.open;
  const origSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url) {
    this._dhsUrl = String(url);
    return origOpen.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function (body) {
    if (saveMode && /\/Trade\/SendHubTrade/i.test(this._dhsUrl || '')) {
      try {
        const t = captureTrade(body);
        toast('Saved (not sent): ' + t.destName + ' from ' + t.hubName + ': ' + summarise(t));
        console.log('[HubSend] saved', t);
        uiHub = t.hubId;
        if (panel.style.display === 'block') render();
      } catch (e) {
        console.error('[HubSend] save failed', e);
        toast('Save failed: ' + e.message);
      }
      try { this.abort(); } catch (e) { /* ignore */ }
      return;   // never forward to the server
    }
    return origSend.apply(this, arguments);
  };

  // ---------- UI ----------
  const css = `
  #dhs-root{position:fixed;left:8px;bottom:46px;z-index:2147483647;font:13px 'Segoe UI',Arial,sans-serif;color:#d6e6f7}
  #dhs-btn,#dhs-hide{background:linear-gradient(180deg,#12304a,#0b1d31);color:#2de2e6;border:1px solid #1f4a6e;border-radius:4px;padding:6px 10px;cursor:pointer;margin-right:4px}
  #dhs-hide{opacity:.85}
  #dhs-panel{display:none;position:fixed;left:8px;bottom:calc(4% + 52px);top:auto;right:auto;max-height:calc(96% - 70px) !important;z-index:2147483647;width:390px !important;box-sizing:border-box !important;max-width:calc(100vw - 16px) !important;max-height:80vh;overflow:auto;background-color:#060a12;background-image:radial-gradient(600px 300px at 80% -10%,#10223d 0,transparent 60%),linear-gradient(rgba(45,226,230,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(45,226,230,.045) 1px,transparent 1px);background-size:auto,36px 36px,36px 36px;color:#d6e6f7;border:1px solid #1c3350;border-radius:6px;padding:10px;scrollbar-width:thin;scrollbar-color:#24456b #060a12;box-shadow:0 0 18px rgba(45,226,230,.18),0 4px 14px rgba(0,0,0,.6)}
  #dhs-panel h3{margin:0 0 6px;font-size:14px;color:#2de2e6;letter-spacing:.04em;text-shadow:0 0 14px rgba(45,226,230,.45);cursor:move}
  #dhs-panel table{border-collapse:collapse;width:100%;margin:6px 0}
  #dhs-panel td{border-bottom:1px solid #1c3350;padding:3px 4px;vertical-align:top}
  #dhs-panel b{color:#eaf3ff}
  #dhs-panel select,#dhs-panel input[type=text]{background:#08111e;color:#d6e6f7;border:1px solid #1c3350;border-radius:4px;padding:3px 6px}
  #dhs-panel input[type=checkbox]{accent-color:#2de2e6}
  #dhs-panel button{margin:4px 8px 4px 0 !important;padding:3px 7px !important;min-width:0 !important;width:auto !important;height:auto !important;font-size:12px !important;line-height:1.3 !important;background:linear-gradient(180deg,#12304a,#0b1d31) !important;background-image:linear-gradient(180deg,#12304a,#0b1d31) !important;color:#2de2e6 !important;border:1px solid #1f4a6e !important;border-radius:4px !important;box-shadow:none !important;text-shadow:none !important;font-weight:600 !important;text-align:center !important;cursor:pointer}
  #dhs-panel button:hover{border-color:#2de2e6 !important;box-shadow:0 0 12px rgba(45,226,230,.35) !important;color:#fff !important}
  #dhs-panel button:disabled{opacity:.45;cursor:default}
  #dhs-log{white-space:pre-wrap;font:12px Consolas,monospace;background:#08111e;color:#d6e6f7;border:1px solid #1c3350;padding:4px;max-height:160px;overflow:auto;margin-top:6px}
  #dhs-toast{position:fixed;left:8px;bottom:84px;z-index:2147483647;max-width:420px;background:#0d1626;color:#d6e6f7;border:1px solid #1f4a6e;font:12px 'Segoe UI',Arial,sans-serif;padding:6px 10px;border-radius:4px;display:none}
  .dhs-warn{color:#ff5d73;font-weight:bold}
  .dhs-tag{color:#7f95ad;font-size:11px}
  .dhs-pick{border:1px solid #1f4a6e;border-radius:4px;background:#08111e;padding:6px;margin:6px 0}
  .dhs-pick input{width:96%;padding:4px;margin:4px 0}
  .dhs-pl{max-height:200px;overflow:auto;border:1px solid #1c3350}
  .dhs-pl .gh{background:#12304a;color:#2de2e6;font-weight:bold;padding:2px 6px}
  .dhs-pl .pc{padding:3px 8px;cursor:pointer;border-bottom:1px solid #12233a}
  .dhs-pl .pc:hover{background:rgba(45,226,230,.08)}
  #dhs-root.min #dhs-btn{display:none}
  #dhs-root.min #dhs-hide{padding:0 4px;font-size:11px;opacity:.35}
  #dhs-root.min #dhs-hide:hover{opacity:1}
  #dhs-root:not(.fb) #dhs-btn,#dhs-root:not(.fb) #dhs-hide{display:none}
  `;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = 'dhs-root';
  root.innerHTML = '<div id="dhs-panel"></div><button id="dhs-btn">Hub Send</button><button id="dhs-hide" title="Hide or show the Hub buttons">&#8211;</button>';
  document.body.appendChild(root);
  const toastEl = document.createElement('div');
  toastEl.id = 'dhs-toast';
  document.body.appendChild(toastEl);
  const panel = root.querySelector('#dhs-panel');
  console.log('[HubSend] loaded');

  // hide / show the buttons so they do not cover the game (remembered between pages)
  const hideBtn = root.querySelector('#dhs-hide');
  function setMin(min) {
    root.classList.toggle('min', min);
    hideBtn.innerHTML = min ? '+' : '&#8211;';
    if (min) panel.style.display = 'none';
    try { localStorage.setItem('dhsHidden', min ? '1' : '0'); } catch (e) { /* ignore */ }
  }
  hideBtn.addEventListener('click', e => { e.stopPropagation(); setMin(!root.classList.contains('min')); }, true);
  try { setMin(localStorage.getItem('dhsHidden') === '1'); } catch (e) { /* ignore */ }

  let toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.style.display = 'none'; }, 6000);
  }


  // drag the panel by its title
  let drag = null;
  panel.addEventListener('mousedown', e => {
    if (!e.target.closest('h3')) return;
    const r = panel.getBoundingClientRect();
    drag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
    panel.style.right = 'auto';
    panel.style.left = r.left + 'px';
    panel.style.top = r.top + 'px';
    e.preventDefault();
  });
  document.addEventListener('mousemove', e => {
    if (!drag) return;
    panel.style.left = Math.max(0, e.clientX - drag.dx) + 'px';
    panel.style.top = Math.max(0, e.clientY - drag.dy) + 'px';
  });
  document.addEventListener('mouseup', () => { drag = null; });

  root.querySelector('#dhs-btn').addEventListener('click', e => {
    e.stopPropagation();
    panel.style.display = panel.style.display === 'block' ? 'none' : 'block';
    if (panel.style.display === 'block') {
      try { render(); }
      catch (err) {
        console.error('[HubSend] render failed', err);
        panel.innerHTML = '<h3>Hub Send</h3><span class="dhs-warn">Error: ' + esc(err.message) + '</span>';
      }
    }
  }, true);

  // ---------- destination picker (cities of both accounts; limited to the page's Destination list when it is showing) ----------
  function pageDestIds() {
    const sel = formSelects().find(x => [...x.options].some(o => ALL_CITIES.some(c => c.id === o.value) && !/from/i.test(o.textContent)));
    return sel ? new Set([...sel.options].map(o => o.value)) : null;
  }
  function pickListHtml() {
    const q = pickQ.trim().toLowerCase();
    const avail = pageDestIds();
    let h = '';
    ['ISP', 'Otsu'].forEach(acct => {
      const list = ALL_CITIES.map((c, k) => ({ c, k })).filter(x => x.c.acct === acct && (!avail || avail.has(x.c.id)) && (!q || (x.c.name + ' ' + x.c.xy).toLowerCase().includes(q)));
      if (!list.length) return;
      h += '<div class="gh">' + acct + ' (' + list.length + ')</div>' + list.map(x => '<div class="pc" data-k="' + x.k + '">' + esc(x.c.name) + ' <span class="dhs-tag">' + esc(x.c.xy) + '</span></div>').join('');
    });
    return h || '<div class="pc">No city matches.</div>';
  }
  function pickerHtml(title) {
    return '<div class="dhs-pick"><b>' + esc(title) + '</b><input id="dhs-q" placeholder="Search a city name or coordinates" value="' + esc(pickQ) + '"><div class="dhs-pl" id="dhs-pl">' + pickListHtml() + '</div><button id="dhs-pcancel">Cancel</button></div>';
  }
  function wirePicker(onPick) {
    const q = panel.querySelector('#dhs-q'), pl = panel.querySelector('#dhs-pl');
    q.oninput = () => { pickQ = q.value; pl.innerHTML = pickListHtml(); };
    pl.onclick = e => {
      const el = e.target.closest('.pc[data-k]');
      if (el) onPick(ALL_CITIES[+el.dataset.k]);
    };
    panel.querySelector('#dhs-pcancel').onclick = () => { uiPick = null; render(); };
    q.focus();
  }

  // copy a saved trade to a new destination (ToId) and store it under the same hub
  function retarget(trade, city) {
    const copy = JSON.parse(JSON.stringify(trade));
    const p = paramsOf(copy);
    p.set('ToId', city.id);
    copy.body = p.toString();
    copy.toId = city.id;
    copy.destName = city.name;
    copy.dated = Date.now();
    const list = loadTrades();
    list.push(copy);
    saveTrades(list);
    uiPick = null;
    toast('Saved a copy to ' + city.name + ' (NOT sent): ' + summarise(copy) + '.');
    render(copy.hubId);
  }

  // ---------- load a saved trade into the Hub Orders page so it can be edited and sent with the page's own Send ----------
  // the <select>s of the Send Inventory form only (never the city menu or the top bar, whose IDs are the same city IDs)
  function formSelects() {
    const table = document.querySelector('#consignment');
    if (!table) return [];
    let scope = table.closest('form');
    if (!scope) {
      scope = table.parentElement;
      for (let k = 0; k < 8 && scope && scope !== document.body && scope.querySelectorAll('select').length < 2; k++) scope = scope.parentElement;
    }
    if (!scope || scope === document.body || scope === document.documentElement) return [];
    return [...scope.querySelectorAll('select')].filter(x => !x.closest('#dhs-root'));
  }
  // kind: 'dest' (a city name option) or 'set' (a caravan set option, text like "3 from 17. Cyprus")
  function setSelect(value, kind) {
    const isSet = o => /from/i.test(o.textContent);
    const cands = formSelects().map(x => ({ x, o: [...x.options].find(o => o.value === String(value) && (kind === 'set' ? isSet(o) : !isSet(o))) })).filter(c => c.o);
    if (!cands.length) return false;
    const { x } = cands[0];
    x.value = String(value);
    x.dispatchEvent(new Event('change', { bubbles: true }));
    try { if (window.jQuery) window.jQuery(x).trigger('change'); } catch (e) { /* ignore */ }
    return true;
  }
  function treeItem(name) {
    const tree = document.querySelector('#tree');
    if (!tree) return null;
    for (const ins of tree.querySelectorAll('a > ins[title]')) {
      const m = ins.getAttribute('title').replace(/^[\s ]+/, '').match(/^(.*) \(([\d,]+)\)$/);
      if (m && m[1] === name) {
        const cls = ins.className.split(/\s+/).filter(c => c && !/^jstree/.test(c)).join(' ');
        return { cls, qty: Number(m[2].replace(/,/g, '')), a: ins.parentElement };
      }
    }
    return null;
  }
  const sleepMs = ms => new Promise(r => setTimeout(r, ms));
  async function waitFor(cond, ms) {
    for (let t = 0; t < ms; t += 200) { if (cond()) return true; await sleepMs(200); }
    return !!cond();
  }
  // Switch to the account's default trade city (click its row in the game's city menu; the active row is div.cityMenu.selected),
  // then open the default hub's Orders page. A failed switch only shows a message and the hub page opens for the current city.
  const DEF_KEY = 'hubSendDefaults';   // { city: townId or '', hub: HubId } chosen in the panel; kept in this browser
  const loadDef = () => { try { return JSON.parse(localStorage.getItem(DEF_KEY) || '{}'); } catch (e) { return {}; } };
  const saveDef = d => { try { localStorage.setItem(DEF_KEY, JSON.stringify(d)); } catch (e) { toast('Could not save the choice (browser storage blocked).'); } };
  const menuCities = () => [...document.querySelectorAll('.cityMenu[data-townid]')].map(el => {
    const d = el.getElementsByTagName('div')[0], t = (d ? d.textContent : el.textContent).replace(/\s+/g, ' ').trim(), m = t.match(/^(\d+\w?\.\s.*?)(?:\s*\(|\s+-\s|$)/);
    return { id: el.getAttribute('data-townid'), name: m ? m[1].trim() : t };
  }).filter((c, i, a) => c.id && c.name && a.findIndex(x => x.id === c.id) === i);
  // the chosen city, else (own bundles) the built-in default found in this account's menu, else '' (stay in the current city)
  const defCity = () => { const d = loadDef(); return d.city !== undefined && d.city !== null ? d.city : (DEFAULT_CITY_IDS.find(i => document.querySelector('.cityMenu[data-townid="' + i + '"]')) || ''); };
  const defHub = () => { const d = loadDef(); return d.hub && /^\d+$/.test(String(d.hub)) ? String(d.hub) : DEFAULT_HUB; };
  async function goDefaultHub() {
    const id = defCity() && document.querySelector('.cityMenu[data-townid="' + defCity() + '"]') ? defCity() : '';
    const cur = () => { const e = document.querySelector('.cityMenu.selected'); return e ? e.getAttribute('data-townid') : null; };
    if (id && cur() !== id) {
      // try the row's name box with full mouse events, then the row itself, then a link inside it; each gets 3.5 s to show as the active row
      const row = document.querySelector('.cityMenu[data-townid="' + id + '"]');
      const fire = el => ['mousedown', 'mouseup', 'click'].forEach(t => el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: window })));
      const tries = [row.getElementsByTagName('div')[0], row, row.querySelector('a')].filter(Boolean);
      let ok = false;
      for (const el of tries) {
        fire(el);
        if (await waitFor(() => cur() === id, 3500)) { ok = true; break; }
      }
      if (ok) await sleepMs(800);
      else {
        const act = document.querySelector('.cityMenu.selected');
        toast('Could not switch to the default trade city (the active row reads ' + (act ? act.textContent.replace(/\s+/g, ' ').trim().slice(0, 30) : 'nothing') + '); opening the hub page for the current city.', 9000);
        console.log('[HubSend] city row that did not switch:', row.outerHTML.slice(0, 600));
      }
    }
    const want = defHub() ? '#/Trade/HubOrders?HubId=' + defHub() : '#/Trade/HubInventory';   // no hub chosen or recorded yet: open the hub list, which records the account's hubs
    if (location.hash !== want) location.assign(location.origin + '/' + want);
  }
  // open the saved trade's own hub (#/Trade/HubOrders?HubId=<id>, the id is the FromHub of the order), then fill the order
  async function loadIntoPage(trade) {
    const want = '#/Trade/HubOrders?HubId=' + trade.hubId;
    if (/^\d+$/.test(String(trade.hubId)) && location.hash !== want) {
      const old = document.querySelector('#consignment');
      location.assign(location.origin + '/' + want);
      await waitFor(() => location.hash === want && document.querySelector('#consignment') && document.querySelector('#consignment') !== old, 10000);
      await sleepMs(800);   // let the destination and caravan set lists fill for this hub
    }
    return fillHubPage(trade);
  }
  function fillHubPage(trade) {
    const table = document.querySelector('#consignment');
    if (!table) { toast('Open the Hub Orders page first (Trade Hubs, Orders, pick the hub so the Send Inventory form shows), then load again.'); return false; }
    const p = paramsOf(trade);
    const warn = [];
    if (!setSelect(trade.toId, 'dest')) warn.push('destination ' + trade.destName + ' is not in the page list');
    if (trade.owningTown && !setSelect(trade.owningTown, 'set')) warn.push('caravan set ' + (trade.setName || trade.owningTown) + ' is not available here');
    const pairs = [...p.entries()];
    table.querySelectorAll('tr[id^="cons"]').forEach(tr => tr.remove());
    const tree = document.querySelector('#tree');
    if (tree) tree.querySelectorAll('a.jstree-clicked').forEach(a => a.classList.remove('jstree-clicked'));
    const hasDt = !!(window.dt && window.dt.trade);
    const names = trade.names || {};
    const short = [];
    let n = 0;
    for (let i = 0; i < pairs.length; i++) {
      if (pairs[i][0] !== 'ItemId' || !pairs[i + 1] || pairs[i + 1][0] !== 'Quantity') continue;
      const id = pairs[i][1], q = pairs[i + 1][1], nm = names[id] || ('Item ' + id);
      const t = treeItem(nm);
      const cls = t ? t.cls : 'base';
      const tr = document.createElement('tr');
      tr.id = 'cons' + id;
      tr.innerHTML = '<td><span class="name ' + esc(cls) + '" data="' + (/^base( |$)/.test(cls) ? 'c' : 'i') + '=' + esc(id) + '" title="' + esc(nm) + '"></span></td><td class="left">' + esc(nm) + '</td><td class="right">' +
        (hasDt && t ? '<input type="button" onclick="dt.trade.sendAll(event)" title="Send all" data-qty="' + t.qty + '" class="greenB">' : '') +
        '<input type="hidden" value="' + esc(id) + '" name="ItemId" style="width: 70px;"><input type="text" name="Quantity" value="' + esc(q) + '" style="width: 70px;" placeholder="1000"' + (hasDt ? ' onblur="dt.trade.getVanTots()"' : '') + '></td>' +
        '<td><input type="submit" class="short remCon" value="Remove" tabindex="-1"></td>';
      table.querySelector('tbody').appendChild(tr);
      if (t) { t.a.classList.add('jstree-clicked'); if (Number(q) > t.qty) { short.push(nm + ' (' + Number(q).toLocaleString() + ' wanted, ' + t.qty.toLocaleString() + ' here)'); tr.querySelector('input[name="Quantity"]').style.outline = '2px solid #c00'; } }
      else short.push(nm + ' (not at this hub)');
      n++;
    }
    try { if (hasDt && window.dt.trade.getVanTots) window.dt.trade.getVanTots(); } catch (e) { /* ignore */ }
    toast('Loaded ' + n + ' item(s) for ' + trade.destName + '. Check the quantities, then press the page\'s Send.' +
      (warn.length ? ' Check: ' + warn.join('; ') + '.' : '') +
      (short.length ? ' Short or missing: ' + short.join('; ') + '.' : ''));
    return true;
  }

  // set up a new order on the page (hub, destination, caravan set, items), then save it without sending:
  // presses the page's own Send with capture forced on, so the stored body is exactly what the page would send
  function saveCurrentPageOrder() {
    const table = document.querySelector('#consignment');
    if (!table) { toast('Open the Hub Orders page and build the order first (hub, destination, caravan set, items), then save it.'); return; }
    if (!table.querySelector('tr[id^="cons"]')) { toast('The Consignment is empty. Add items first.'); return; }
    const scope = table.closest('form') || document;
    const btn = [...scope.querySelectorAll('input[type="submit"],input[type="button"],button')]
      .find(b => /send/i.test(b.value || b.textContent || '') && !/remove|all/i.test(b.value || b.textContent || '') && !b.closest('#dhs-root'));
    if (!btn) { toast('Page Send button not found on this page.'); return; }
    const was = saveMode;
    saveMode = true;
    btn.click();
    setTimeout(() => { saveMode = was; }, 1500);
  }

  function render(selectedHub) {
    if (selectedHub) uiHub = selectedHub;
    const all = loadTrades();
    const HN = hubsNow();
    const hubs = [...new Set(Object.keys(HN).concat(all.map(t => t.hubId)))].sort((a, b) => (b === DEFAULT_HUB) - (a === DEFAULT_HUB));   // all five hubs, Castle of Mercy first
    const hubId = hubs.includes(uiHub) ? uiHub : hubs[0];
    uiHub = hubId;
    const rows = all.map((t, i) => ({ t, i })).filter(x => x.t.hubId === hubId).sort((a, b) => (b.t.dated || 0) - (a.t.dated || 0));   // most recent first
    const label = id => esc(HN[id] || (all.find(t => t.hubId === id) || {}).hubName || 'Hub ' + id);
    const picking = typeof uiPick === 'number' && all[uiPick];
    panel.innerHTML = `
      <h3>Hub Send saved trades</h3>
      <div>Select Your Trade City from Dropdown: <select id="dhs-dcity"><option value="">(stay in the current city)</option>${menuCities().map(c => `<option value="${esc(c.id)}"${c.id === defCity() ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
        <br>Select your <b style="color:#2de2e6">Default Trade Hub</b>:<br><select id="dhs-dhub">${defHub() ? '' : '<option value="">(choose a hub)</option>'}${Object.keys(HN).sort((a, b) => (b === DEFAULT_HUB) - (a === DEFAULT_HUB)).map(h => `<option value="${esc(h)}"${h === defHub() ? ' selected' : ''}>${esc(HN[h])}</option>`).join('')}</select><div class="dhs-warn">Must have trader in Trade City to use</div>${Object.keys(HN).length ? '' : '<div class="dhs-warn">No hubs recorded yet: open Trade Hubs once (the Send Hub Trades entry does this) to load your hubs.</div>'}</div>
      <div><button id="dhs-new">Save current page order as new trade</button><br><span class="dhs-tag">Build the order on the Hub Orders page (hub, destination, caravan set, items), then click this. It is saved, not sent.</span></div>
      ${picking ? pickerHtml('New destination for: ' + summarise(all[uiPick])) : ''}
      <div>Source hub:
        <select id="dhs-src">${hubs.map(h => `<option value="${esc(h)}"${h === hubId ? ' selected' : ''}>${label(h)} (${all.filter(t => t.hubId === h).length})</option>`).join('')}</select>
      </div>
      ${rows.length ? `
      <div class="dhs-warn">The caravan set in each trade must still be at this hub when you send.</div>
      <table>${rows.map(({ t, i }) => `
        <tr><td><input type="checkbox" class="dhs-ck" data-i="${i}" checked></td>
        <td><b>${esc(t.destName)}</b>${t.setName ? ' via ' + esc(t.setName) : ''}<br>${esc(summarise(t))}<br><button class="dhs-load" data-i="${i}">Load into trade page</button><button class="dhs-chg" data-i="${i}">Change destination</button></td></tr>`).join('')}
      </table>
      <button id="dhs-go">Send Trade</button><button id="dhs-stop">Stop</button><button id="dhs-del">Delete ticked</button>` : '<div>No saved trades for this hub. Open its Hub Orders page, build the consignment, then press <b>Save current page order as new trade</b>.</div>'}
      <button id="dhs-close">Close</button>
      <div id="dhs-log"></div>`;
    panel.querySelector('#dhs-close').onclick = () => { panel.style.display = 'none'; };
    panel.querySelector('#dhs-new').onclick = saveCurrentPageOrder;
    panel.querySelector('#dhs-dcity').onchange = e => { const d = loadDef(); d.city = e.target.value; saveDef(d); toast('Going to ' + (e.target.value ? e.target.selectedOptions[0].textContent : 'the current city') + ' and the default hub...'); goDefaultHub(); };
    panel.querySelector('#dhs-dhub').onchange = e => { const d = loadDef(); d.hub = e.target.value; saveDef(d); toast('Opening ' + e.target.selectedOptions[0].textContent + '...'); goDefaultHub(); };
    if (picking) wirePicker(c => retarget(all[uiPick], c));
    panel.querySelector('#dhs-src').onchange = e => { uiPick = null; render(e.target.value); };
    if (!rows.length) return;
    panel.querySelectorAll('.dhs-load').forEach(b => { b.onclick = () => { loadIntoPage(all[+b.dataset.i]); }; });
    panel.querySelectorAll('.dhs-chg').forEach(b => { b.onclick = () => { uiPick = +b.dataset.i; render(); }; });
    panel.querySelector('#dhs-stop').onclick = () => { stopFlag = true; };
    panel.querySelector('#dhs-go').onclick = () => run(hubId, rows);
    panel.querySelector('#dhs-del').onclick = () => {
      const idx = new Set([...panel.querySelectorAll('.dhs-ck')].filter(c => c.checked).map(c => +c.dataset.i));
      if (!idx.size) return;
      if (!window.confirm('Delete ' + idx.size + ' saved hub trade(s)?')) return;
      saveTrades(loadTrades().filter((_, i) => !idx.has(i)));
      render(hubId);
    };
  }

  function log(msg) {
    const el = panel.querySelector('#dhs-log');
    if (el) { el.textContent += msg + '\n'; el.scrollTop = el.scrollHeight; }
  }


  async function run(hubId, rows) {
    if (running) return;
    const ticked = new Set([...panel.querySelectorAll('.dhs-ck')].filter(c => c.checked).map(c => +c.dataset.i));
    const picks = rows.filter(x => ticked.has(x.i)).map(x => x.t);
    if (!picks.length) { log('Nothing ticked.'); return; }
    const hubName = picks[0].hubName;
    if (!window.confirm('Send ' + picks.length + ' trade(s) from ' + hubName + '?')) { log('Cancelled.'); return; }

    running = true; stopFlag = false;
    log('Sending ' + picks.length + ' trade(s) from ' + hubName);
    for (let n = 0; n < picks.length; n++) {
      if (stopFlag) { log('Stopped.'); break; }
      const t = picks[n];
      const label = (n + 1) + '/' + picks.length + ' to ' + t.destName + ': ' + summarise(t);
      try {
        const res = await fetch(SEND_URL, {
          method: 'POST',
          headers: {
            'accept': '*/*',
            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
            'x-requested-with': 'XMLHttpRequest'
          },
          body: t.body,
          credentials: 'include'
        });
        const text = await res.text();
        const snippet = text.replace(/\s+/g, ' ').slice(0, 200);
        if (!res.ok) { log('FAILED ' + label + '\n      HTTP ' + res.status + ' ' + snippet); break; }
        if (FAIL_WORDS.test(snippet)) { log('CHECK ' + label + '\n      reply: ' + snippet + '\n      Stopping so you can look.'); break; }
        log('OK ' + label + (snippet ? '\n      reply: ' + snippet : ''));
      } catch (e) {
        log('ERROR ' + label + '\n      ' + e.message); break;
      }
      if (n < picks.length - 1) await sleep(DELAY_MS);
    }
    running = false;
    log('Done.');
  }

  // keep the open panel in step with the saved trades, so a change made elsewhere shows without closing and reopening the menu
  let lastSig = (localStorage.getItem(STORE_KEY) || '') + (localStorage.getItem(HUBS_KEY) || '');
  setInterval(() => {
    recordHubs();
    const sig = (localStorage.getItem(STORE_KEY) || '') + (localStorage.getItem(HUBS_KEY) || '');
    if (sig === lastSig) return;
    lastSig = sig;
    if (panel.style.display !== 'block' || running || uiPick !== null) return;
    try { render(); } catch (e) { console.error('[HubSend] refresh failed', e); }
  }, 1000);

  // ---------- IllyMenu: menu entries; floating buttons only if the menu is not installed ----------
  const menuQ = (window.__illyMenuQ = window.__illyMenuQ || []);
  // One entry: opens the Hub Send panel and goes to the default trade city and default hub's Orders page (chosen in the panel). The save-page button is inside the panel.
  menuQ.push({ group: 'Hub Trades', label: 'Send Hub Trades', onClick: () => { if (panel.style.display !== 'block') root.querySelector('#dhs-btn').click(); goDefaultHub(); } });
  window.addEventListener('illymenu-ready', () => root.classList.remove('fb'));
  setTimeout(() => { if (!window.IllyMenu) root.classList.add('fb'); }, 1500);
})();
});

// ======================= PrestigeSend 0.2.3 =======================
__illyLate(function () {

(function () {
  'use strict';

  // <illy-helpers toast esc sleep>   (from Illy_Helpers.js: edit there, then run Build_Scripts.py helpers)
  // A short message at the top of the page, in the dark cyan theme. ms = how long it stays (6000 when not given).
  function toast(msg, ms) {
    const t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;left:50%;top:44px;transform:translateX(-50%);z-index:2147483647;background:#0d1626;color:#d6e6f7;border:1px solid #1f4a6e;padding:8px 14px;border-radius:6px;font:13px Segoe UI,Arial,sans-serif;max-width:80vw;box-shadow:0 0 14px rgba(45,226,230,.25),0 2px 10px rgba(0,0,0,.5)';
    document.body.appendChild(t);
    setTimeout(() => t.remove(), ms || 6000);
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // </illy-helpers>

  const RES = ['Wood', 'Clay', 'Iron', 'Stone'];
  const MAX_TOTAL = 210000;              // the maximum: 70 vans of 3,000
  const TOTALS = [180000, 200000, MAX_TOTAL];   // the three choices; 180,000 is 45,000 of each when the split is even
  const DEFAULT_TOTAL = TOTALS[0];
  const DEFAULT_SPLIT = '25 25 25 25';   // Wood Clay Iron Stone, percent
  const KEY = 'prestigeSend';            // { link, total, split } kept in this browser
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
  const save = d => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* storage blocked */ } };
  const EXTRA_CITIES = [];   // desktop bundle only: Build_Scripts.py puts the cities of both accounts here as [account, id, name, 'x|y']
  const fmt = n => Number(n).toLocaleString('en-US');

  // ---------- input parsing ----------
  // the pasted link (or just "x|y") gives the destination square: .../#/Trade/Orders/540/-1965
  function parseDest(text) {
    const t = String(text || '');
    const m = t.match(/Trade\/Orders\/(-?\d+)\/(-?\d+)/i) || t.match(/^\s*\[?\s*(-?\d+)\s*[|,]\s*(-?\d+)\s*\]?\s*$/);
    return m ? { x: m[1], y: m[2] } : null;
  }
  // "25 25 25 25", "25/25/25/25" or "25,25,25,25" -> four percents that add up to 100
  function parseSplit(text) {
    const nums = (String(text || '').match(/\d+(?:\.\d+)?/g) || []).map(Number);
    if (nums.length !== 4) return { err: 'Type a number in each of the four boxes.' };
    const sum = nums.reduce((a, b) => a + b, 0);
    if (Math.abs(sum - 100) > 0.001) return { err: 'The four percentages add up to ' + sum + ', not 100.' };
    return { pct: nums };
  }
  const parseTotal = text => { const n = parseInt(String(text || '').replace(/[^\d]/g, ''), 10); return n > 0 ? n : null; };
  const amounts = (total, pct) => pct.map(p => Math.floor(total * p / 100));   // rounded down, so the sum can be a few under the total

  // ---------- panel ----------
  const css = `
  #ps-panel{display:none;position:fixed;left:8px;bottom:calc(4% + 52px);top:auto;right:auto;max-height:calc(96% - 70px) !important;z-index:2147483647;width:390px !important;box-sizing:border-box !important;max-width:calc(100vw - 16px) !important;max-height:80vh;overflow:auto;background-color:#060a12;background-image:radial-gradient(600px 300px at 80% -10%,#10223d 0,transparent 60%),linear-gradient(rgba(45,226,230,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(45,226,230,.045) 1px,transparent 1px);background-size:auto,36px 36px,36px 36px;color:#d6e6f7;border:1px solid #1c3350;border-radius:6px;padding:10px;font:13px 'Segoe UI',Arial,sans-serif;scrollbar-width:thin;scrollbar-color:#24456b #060a12;box-shadow:0 0 18px rgba(45,226,230,.18),0 4px 14px rgba(0,0,0,.6)}
  #ps-panel h3{margin:0 0 6px;font-size:14px;color:#2de2e6;letter-spacing:.04em;text-shadow:0 0 14px rgba(45,226,230,.45);cursor:move}
  #ps-panel label{display:block;margin:8px 0 2px;color:#eaf3ff;font-weight:600}
  #ps-panel input[type=text]{box-sizing:border-box !important;width:100% !important;background:#08111e !important;color:#d6e6f7 !important;border:1px solid #1c3350 !important;border-radius:4px !important;padding:4px 6px !important;font:13px 'Segoe UI',Arial,sans-serif !important}
  #ps-panel .pct{display:block;margin:0 0 4px;font-weight:400}
  #ps-panel .pct input{width:52px !important;text-align:right}
  #ps-panel input[type=text]:focus{border-color:#2de2e6 !important;outline:none}
  #ps-panel table{border-collapse:collapse;width:100%;margin-top:6px}
  #ps-panel td{border-bottom:1px solid #1c3350;padding:3px 4px;color:#d6e6f7 !important}
  #ps-panel td.r{text-align:right}
  #ps-panel .tag{font-size:11px;color:#7f95ad !important}
  #ps-panel .warn{font-weight:700;color:#ff5d73 !important}
  #ps-panel button{margin:4px 8px 4px 0 !important;padding:3px 7px !important;min-width:0 !important;width:auto !important;height:auto !important;font-size:12px !important;line-height:1.3 !important;background:linear-gradient(180deg,#12304a,#0b1d31) !important;background-image:linear-gradient(180deg,#12304a,#0b1d31) !important;color:#2de2e6 !important;border:1px solid #1f4a6e !important;border-radius:4px !important;box-shadow:none !important;text-shadow:none !important;font-weight:600 !important;text-align:center !important;cursor:pointer}
  #ps-panel button:hover{border-color:#2de2e6 !important;box-shadow:0 0 12px rgba(45,226,230,.35) !important;color:#fff !important}
  `;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  const panel = document.createElement('div');
  panel.id = 'ps-panel';
  document.body.appendChild(panel);

  let drag = null;
  panel.addEventListener('mousedown', e => {
    if (!e.target.closest('h3')) return;
    const r = panel.getBoundingClientRect();
    drag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
    e.preventDefault();
  });
  document.addEventListener('mousemove', e => { if (drag) { panel.style.left = (e.clientX - drag.dx) + 'px'; panel.style.top = (e.clientY - drag.dy) + 'px'; panel.style.right = 'auto'; } });
  document.addEventListener('mouseup', () => { drag = null; });

  function state() {
    const d = load();
    return { link: d.link || '', total: TOTALS.includes(d.total) ? d.total : DEFAULT_TOTAL, split: d.split || DEFAULT_SPLIT };
  }
  // shows the destination, the split check and the amounts for the typed values
  function preview() {
    const link = panel.querySelector('#ps-link').value, tot = (panel.querySelector('.ps-tot:checked') || {}).value, spl = [...panel.querySelectorAll('.ps-pct')].map(i => i.value.trim() || '0').join(' ');
    const dest = parseDest(link), total = parseTotal(tot), sp = parseSplit(spl);
    save({ link, total: total || undefined, split: spl });
    const out = panel.querySelector('#ps-out');
    const lines = [];
    lines.push(dest ? '<span class="tag">Destination square ' + esc(dest.x) + '|' + esc(dest.y) + '</span>' : '<span class="warn">Paste the link of the player\'s city Trade Orders page (…#/Trade/Orders/x/y).</span>');
    if (!total) lines.push('<div class="warn">Type the total amount.</div>');
    if (sp.err) lines.push('<div class="warn">' + esc(sp.err) + '</div>');
    let ok = !!(dest && total && sp.pct);
    if (total && sp.pct) {
      const a = amounts(total, sp.pct);
      lines.push('<table>' + RES.map((n, i) => '<tr><td>' + n + '</td><td class="r">' + sp.pct[i] + '%</td><td class="r">' + fmt(a[i]) + '</td></tr>').join('') +
        '<tr><td><b>Total</b></td><td class="r">100%</td><td class="r"><b>' + fmt(a.reduce((x, y) => x + y, 0)) + '</b></td></tr></table>');
    }
    out.innerHTML = lines.join('');
    panel.querySelector('#ps-load').disabled = !ok;
    panel.querySelector('#ps-load').style.opacity = ok ? '' : '.45';
    return ok ? { dest, total, pct: sp.pct } : null;
  }

  function render() {
    const s = state();
    panel.innerHTML = `
      <h3>Prestige Send</h3>
      <div class="tag" id="ps-from"></div>
      <label for="ps-city">Destination: one of your cities</label>
      <select id="ps-city" style="box-sizing:border-box;width:100%;background:#08111e;color:#d6e6f7;border:1px solid #1c3350;border-radius:4px;padding:4px 6px;font:13px 'Segoe UI',Arial,sans-serif"><option value="">(pick a city, or paste a link below)</option>${ownCities().map(c => `<option value="${esc(c.xy)}"${s.link && parseDest(s.link) && (parseDest(s.link).x + '|' + parseDest(s.link).y) === c.xy ? ' selected' : ''}>${esc(c.name)} (${esc(c.xy)})</option>`).join('')}</select>
      <label for="ps-link">Or destination link</label>
      <input type="text" id="ps-link" placeholder="https://elgea.illyriad.co.uk/#/Trade/Orders/540/-1965" value="${esc(s.link)}">
      <label>Total to send</label>
      <div>${TOTALS.map(n => `<label style="display:inline-block;margin:0 16px 0 0;font-weight:400"><input type="checkbox" class="ps-tot" value="${n}"${n === s.total ? ' checked' : ''} style="accent-color:#2de2e6"> ${n === MAX_TOTAL ? 'MAX' : fmt(n)}</label>`).join('')}</div>
      <label>Split in percent</label>
      <label style="margin:0 0 4px;font-weight:400"><input type="checkbox" id="ps-def" style="accent-color:#2de2e6"> Default distribution (25 / 25 / 25 / 25)</label>
      <div>${RES.map((n, i) => `<span class="pct"><input type="text" class="ps-pct" inputmode="decimal" value="${esc((String(s.split).match(/\d+(?:\.\d+)?/g) || [])[i] || 0)}"> % ${n}</span>`).join('')}</div>
      <div class="tag">The four percentages must add up to 100%.</div>
      <div id="ps-out"></div>
      <button id="ps-load">Load into trade page</button><button id="ps-send">Send Trade</button><button id="ps-next">Next City</button><button id="ps-reset">Reset</button><button id="ps-close">Close</button>
      <div class="tag">Load fills the game's own trade page and sends nothing. Send Trade asks you to confirm, then presses the page's own Send.</div>`;
    const def = panel.querySelector('#ps-def'), pcts = [...panel.querySelectorAll('.ps-pct')];
    const syncDef = () => { def.checked = pcts.every(i => i.value.trim() === '25'); };
    def.onchange = () => { if (def.checked) pcts.forEach(i => { i.value = '25'; }); preview(); };
    pcts.forEach(i => i.addEventListener('input', syncDef));
    syncDef();
    panel.querySelectorAll('.ps-tot').forEach(c => { c.onchange = () => { panel.querySelectorAll('.ps-tot').forEach(o => { o.checked = o === c; }); preview(); }; });   // two checkboxes, one total at a time
    ['#ps-link', '.ps-pct'].forEach(sel => panel.querySelectorAll(sel).forEach(el => {
      el.addEventListener('input', preview);
      el.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); preview(); } });
    }));
    // a picked city writes its Trade Orders link into the link box, which stays the one source of the destination
    const cs = panel.querySelector('#ps-city'), lk = panel.querySelector('#ps-link');
    cs.onchange = () => { if (cs.value) { lk.value = location.origin + '/#/Trade/Orders/' + cs.value.replace('|', '/'); preview(); } };
    lk.addEventListener('input', () => { const d = parseDest(lk.value); cs.value = d && [...cs.options].some(o => o.value === d.x + '|' + d.y) ? d.x + '|' + d.y : ''; });
    panel.querySelector('#ps-load').onclick = () => { const v = preview(); if (v) loadIntoPage(v); };
    panel.querySelector('#ps-send').onclick = () => { const v = preview(); if (v) sendPage(v); };
    panel.querySelector('#ps-next').onclick = nextCity;
    panel.querySelector('#ps-reset').onclick = () => { save({ link: panel.querySelector('#ps-link').value }); render(); };
    panel.querySelector('#ps-close').onclick = () => { panel.style.display = 'none'; };
    preview();
    showCity();
  }

  // ---------- load into the game's trade page ----------
  const waitFor = async (cond, ms) => { for (let t = 0; t < ms; t += 200) { if (cond()) return true; await sleep(200); } return !!cond(); };
  const rows = () => document.querySelectorAll('#consignment tr[id^="cons"]');
  // the item list (#tree) shows each item as <a><ins class="base wood_24"></ins>Wood (228844)</a>: the name and the stock are plain text of the link
  function treeItem(name) {
    const tree = document.querySelector('#tree');
    if (!tree) return null;
    for (const a of tree.querySelectorAll('a')) {
      const m = a.textContent.replace(/[\s ]+/g, ' ').trim().match(/^(.*) \(([\d,]+)\)$/);
      if (m && m[1] === name) return { qty: Number(m[2].replace(/,/g, '')), a };
    }
    return null;
  }
  function clickNode(a) {
    try { if (window.jQuery) { window.jQuery(a).trigger('click'); return; } } catch (e) { /* fall through */ }
    ['mousedown', 'mouseup', 'click'].forEach(t => a.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: window })));
  }

  let busy = false;
  async function loadIntoPage(v) {
    if (busy) return;
    busy = true;
    try {
      const want = '#/Trade/Orders/' + v.dest.x + '/' + v.dest.y;
      const old = document.querySelector('#consignment');
      if (location.hash !== want) {
        location.assign(location.origin + '/' + want);
        await waitFor(() => location.hash === want && document.querySelector('#consignment') && document.querySelector('#tree') && document.querySelector('#consignment') !== old, 10000);
      } else await sleep(300);
      const table = document.querySelector('#consignment');
      if (!table || !document.querySelector('#tree')) { toast('The trade page did not open for ' + v.dest.x + '|' + v.dest.y + '. Open it yourself, then load again.'); return; }
      await sleep(800);
      // destination square (the page's own finder fills the city and player names from the address)
      document.querySelectorAll('input[name="SendX"]').forEach(e => { e.value = v.dest.x; });
      document.querySelectorAll('input[name="SendY"]').forEach(e => { e.value = v.dest.y; });
      document.querySelectorAll('#finderX').forEach(e => { e.value = v.dest.x; });
      document.querySelectorAll('#finderY').forEach(e => { e.value = v.dest.y; });
      // empty the current consignment
      rows().forEach(tr => tr.remove());
      const tree = document.querySelector('#tree');
      tree.querySelectorAll('a.jstree-clicked').forEach(a => a.classList.remove('jstree-clicked'));
      // add each resource the way a click on the item tree does, so the game builds the row and its ItemId itself
      const a = amounts(v.total, v.pct), short = [], missing = [];
      for (let i = 0; i < RES.length; i++) {
        const t = treeItem(RES[i]);
        if (!t) { missing.push(RES[i] + ' (not in this city\'s item list)'); continue; }
        const before = rows().length;
        clickNode(t.a);
        let added = await waitFor(() => rows().length > before, 2500);
        if (!added) { clickNode(t.a); added = await waitFor(() => rows().length > before, 2500); }   // an item the game still counts as selected needs a second click
        if (!added) { missing.push(RES[i] + ' (the game added no row)'); console.log('[PrestigeSend] tree item that added no row:', t.a.outerHTML.slice(0, 400)); continue; }
        const tr = [...rows()].pop(), q = tr.querySelector('input[name="Quantity"]');
        if (q) {
          q.value = a[i];
          q.dispatchEvent(new Event('input', { bubbles: true })); q.dispatchEvent(new Event('change', { bubbles: true })); q.dispatchEvent(new Event('blur', { bubbles: true }));
          if (a[i] > t.qty) { q.style.outline = '2px solid #c00'; short.push(RES[i] + ' (' + fmt(a[i]) + ' wanted, ' + fmt(t.qty) + ' here)'); }
        } else missing.push(RES[i] + ' (no quantity box)');
      }
      try { if (window.dt && window.dt.trade && window.dt.trade.getVanTots) window.dt.trade.getVanTots(); } catch (e) { /* ignore */ }
      toast('Loaded ' + (RES.length - missing.length) + ' of 4 resources for ' + v.dest.x + '|' + v.dest.y + '. Check the To City and quantities, then press the page\'s Send.' +
        (short.length ? ' Short here: ' + short.join('; ') + '.' : '') + (missing.length ? ' Missing: ' + missing.join('; ') + '.' : ''), 12000);
    } finally { busy = false; }
  }

  // the logged-in account's cities from the game's city menu (name and square); every city is listed, so the chosen destination stays selected whichever city is active
  function ownCities() {
    const seen = new Set(), out = [];
    document.querySelectorAll('.cityMenu[data-townid]').forEach(el => {
      const id = el.getAttribute('data-townid');
      if (seen.has(id)) return;
      seen.add(id);
      const m = el.textContent.match(/(-?\d+)\s*\|\s*(-?\d+)/) || el.textContent.match(/(-?\d+)\s*,\s*(-?\d+)\s*\]?\s*$/);
      if (m) out.push({ name: rowName(el), xy: m[1] + '|' + m[2] });
    });
    EXTRA_CITIES.forEach(c => { if (!out.some(o => o.xy === c[3])) out.push({ name: '[' + c[0] + '] ' + c[2], xy: c[3] }); });   // the other account's cities follow
    return out;
  }

  // ---------- next city: switch the game's active city to the next row of its city menu (wraps round) ----------
  const cityRows = () => [...document.querySelectorAll('.cityMenu[data-townid]')].filter((e, i, a) => a.findIndex(x => x.getAttribute('data-townid') === e.getAttribute('data-townid')) === i);
  const activeRow = () => document.querySelector('.cityMenu.selected');
  const rowName = el => { const d = el.getElementsByTagName('div')[0]; return ((d ? d.textContent : el.textContent) || '').replace(/\s+/g, ' ').trim().replace(/\s*\(.*$/, ''); };
  function showCity() { const el = panel.querySelector('#ps-from'), a = activeRow(); if (el) el.textContent = 'Sending from: ' + (a ? rowName(a) : '(active city not found)'); }
  setInterval(() => { if (panel.style.display === 'block') showCity(); }, 1000);
  let switching = false;
  async function nextCity() {
    if (switching) return;
    const list = cityRows(), cur = activeRow();
    if (list.length < 2 || !cur) { toast('The city list was not found (or the account has one city).'); return; }
    const i = list.findIndex(e => e.getAttribute('data-townid') === cur.getAttribute('data-townid'));
    const next = list[(i + 1) % list.length], id = next.getAttribute('data-townid');
    switching = true;
    try {
      const isNow = () => { const a = activeRow(); return a && a.getAttribute('data-townid') === id; };
      const fire = el => ['mousedown', 'mouseup', 'click'].forEach(t => el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: window })));
      // same method as HubSend: the row's name box, then the row, then a link inside it; each gets 3.5 s to show as the active row
      let ok = false;
      for (const el of [next.getElementsByTagName('div')[0], next, next.querySelector('a')].filter(Boolean)) {
        fire(el);
        if (await waitFor(isNow, 3500)) { ok = true; break; }
      }
      if (ok) render();   // redraws with the saved destination, which stays selected
      showCity();
      if (ok) toast('Now in ' + rowName(next) + '. Press Load into trade page again to fill its order.');
      else { toast('Could not switch to ' + rowName(next) + '.'); console.log('[PrestigeSend] city row that did not switch:', next.outerHTML.slice(0, 600)); }
    } finally { switching = false; }
  }

  // ---------- send: press the trade page's own Send after a confirmation ----------
  function sendPage(v) {
    const table = document.querySelector('#consignment');
    if (!table || !/^#\/Trade\/Orders/i.test(location.hash)) { toast('Load the order into the trade page first.'); return; }
    const sx = (document.querySelector('input[name="SendX"]') || {}).value, sy = (document.querySelector('input[name="SendY"]') || {}).value;
    if (sx !== v.dest.x || sy !== v.dest.y) { toast('The trade page is aimed at ' + sx + '|' + sy + ', not ' + v.dest.x + '|' + v.dest.y + '. Press Load into trade page first.'); return; }
    const items = [...rows()].map(tr => ({ name: ((tr.querySelector('td.left') || {}).textContent || '').trim(), q: Number(((tr.querySelector('input[name="Quantity"]') || {}).value || '0').replace(/,/g, '')) })).filter(x => x.q > 0);
    if (!items.length) { toast('The consignment has no quantities. Press Load into trade page first.'); return; }
    const city = (document.querySelector('#finderTownName') || {}).value || '(no city name shown)';
    const scope = table.closest('form') || document;
    const btn = [...scope.querySelectorAll('input[type="submit"],input[type="button"],button')]
      .find(b => /send/i.test(b.value || b.textContent || '') && !/remove|all|max/i.test(b.value || b.textContent || '') && !b.closest('#ps-panel'));
    if (!btn) { toast('The Send button of the trade page was not found.'); return; }
    if (!window.confirm('Send ' + items.map(x => x.name + ' ' + fmt(x.q)).join(', ') + ' (' + fmt(items.reduce((a, x) => a + x.q, 0)) + ' in all) to ' + city + ' at ' + sx + '|' + sy + '?')) return;
    btn.click();
  }

  // ---------- IllyMenu entry; no floating button ----------
  (window.__illyMenuQ = window.__illyMenuQ || []).push({
    group: 'Trades', label: 'Prestige Send',
    onClick: () => {
      if (panel.style.display === 'block') { panel.style.display = 'none'; return; }
      render(); panel.style.display = 'block';
      if (!/^#\/Trade\/Orders/i.test(location.hash)) location.assign(location.origin + '/#/Trade/Orders');   // the Orders page of the active city (same as CitySend)
    }
  });
})();
});

// ======================= CityGrid 0.1.8 =======================
__illyLate(function () {

(function () {
  'use strict';

  // <illy-helpers esc sleep>   (from Illy_Helpers.js: edit there, then run Build_Scripts.py helpers)
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // </illy-helpers>

  const AUTO_CLOSE_MS = 5000;    // the menu closes by itself this long after it opened
  const YELLOW = '#ffd633';      // the selected card (the phone bundle's selected-city gold)

  const css = `
  #icg-panel{position:fixed;left:8px;top:100px;z-index:2147483647;box-sizing:border-box !important;width:fit-content !important;max-width:calc(100vw - 16px) !important;max-height:calc(100vh - 110px);overflow:auto;background-color:#060a12;background-image:radial-gradient(600px 300px at 80% -10%,#10223d 0,transparent 60%),linear-gradient(rgba(45,226,230,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(45,226,230,.045) 1px,transparent 1px);background-size:auto,36px 36px,36px 36px;border:1px solid #1c3350;border-radius:10px;padding:6px;font:13px 'Segoe UI',Arial,sans-serif;color:#d6e6f7;scrollbar-width:thin;scrollbar-color:#24456b #060a12;box-shadow:0 0 18px rgba(45,226,230,.18),0 4px 14px rgba(0,0,0,.6)}
  #icg-grid{display:grid;grid-template-columns:repeat(5,166px);gap:8px}
  #icg-x{display:block;width:20px;height:20px;line-height:18px;margin:0 0 4px auto;text-align:center;font-size:15px;font-weight:700;color:#2de2e6;background:linear-gradient(180deg,#12304a,#0b1d31);border:1px solid #1f4a6e;border-radius:6px;cursor:pointer;user-select:none}
  #icg-x:hover{border-color:#2de2e6;color:#fff;box-shadow:0 0 12px rgba(45,226,230,.35)}
  .icg-card{position:relative;box-sizing:border-box;cursor:pointer;background:#0d1626;border:1px solid #1c3350;border-radius:12px;padding:6px 3px 6px 6px;line-height:1.3;transition:border-color .12s,box-shadow .12s,background-color .12s}
  @media (max-width:900px){#icg-panel{width:calc(100vw - 16px) !important}#icg-grid{grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}}
  .icg-card:hover{border-color:#2de2e6;box-shadow:0 0 12px rgba(45,226,230,.35)}
  .icg-card.icg-on{background:#1b1604;border-color:${YELLOW};box-shadow:0 0 12px rgba(255,214,51,.35)}
  .icg-nm{font-weight:700;font-size:13px;color:#eaf3ff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .icg-ln{font-size:11px;color:#7f95ad}
  .icg-card.icg-on .icg-nm{color:${YELLOW} !important}
  .icg-card.icg-on .icg-ln{color:#c9b66a}
  `;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  let panel = null, timer = null, poll = null, pending = null, pendingAt = 0;

  const rows = () => [...document.querySelectorAll('.cityMenu[data-townid]')];

  function cardFor(row) {
    const id = row.getAttribute('data-townid');
    const d = [...row.children].filter(e => e.tagName === 'DIV');
    const t = i => (d[i] ? d[i].textContent.replace(/\s+/g, ' ').trim() : '');
    const card = document.createElement('div');
    card.className = 'icg-card' + (row.classList.contains('selected') ? ' icg-on' : '');
    card.setAttribute('data-icg-id', id);
    card.innerHTML = '<div class="icg-nm">' + esc(t(0)) + '</div><div class="icg-ln">' + esc(t(1)) + '</div><div class="icg-ln">' + esc(t(2)) + '</div>';
    card.title = t(0);
    return card;
  }

  function paintActive() {
    if (!panel) return;
    const sel = document.querySelector('.cityMenu.selected');
    let on = sel ? sel.getAttribute('data-townid') : null;
    if (pending) {   // the clicked card stays yellow until the game shows that city as active (or 3.5 s pass)
      if (on === pending || Date.now() - pendingAt > 3500) pending = null; else on = pending;
    }
    panel.querySelectorAll('.icg-card').forEach(c => c.classList.toggle('icg-on', c.getAttribute('data-icg-id') === on));
  }

  async function pick(id) {
    pending = id; pendingAt = Date.now();
    paintActive();
    const row = document.querySelector('.cityMenu[data-townid="' + id + '"]');
    if (!row || row.classList.contains('selected')) return;
    const fire = el => ['mousedown', 'mouseup', 'click'].forEach(t => el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: window })));
    for (const el of [row.getElementsByTagName('div')[0], row, row.querySelector('a')].filter(Boolean)) {   // the targets CitySend tries, in turn
      fire(el);
      for (let t = 0; t < 1500; t += 250) { if (row.classList.contains('selected')) return; await sleep(250); }
    }
  }

  function closeMenu() {
    if (timer) clearTimeout(timer);
    if (poll) clearInterval(poll);
    timer = poll = null;
    if (panel) panel.remove();
    panel = null;
    pending = null;
    document.documentElement.removeAttribute('data-icg-open');
  }

  function openMenu(anchor) {
    closeMenu();
    const list = rows();
    if (!list.length) return false;
    panel = document.createElement('div');
    panel.id = 'icg-panel';
    const grid = document.createElement('div');
    grid.id = 'icg-grid';
    list.forEach(r => grid.appendChild(cardFor(r)));
    const x = document.createElement('div');
    x.id = 'icg-x'; x.textContent = '×'; x.title = 'Close';
    x.addEventListener('click', closeMenu);
    panel.appendChild(x);
    panel.appendChild(grid);
    grid.addEventListener('click', e => {
      const c = e.target.closest('.icg-card');
      if (c) pick(c.getAttribute('data-icg-id'));
    });
    if (anchor) { const b = anchor.getBoundingClientRect(); panel.style.top = Math.round(b.bottom + 6) + 'px'; }
    document.body.appendChild(panel);
    document.documentElement.setAttribute('data-icg-open', '1');
    timer = setTimeout(closeMenu, AUTO_CLOSE_MS);
    poll = setInterval(paintActive, 400);
    return true;
  }

  // while our menu is open the game's own dropdown stays hidden
  const hide = document.createElement('style');
  hide.textContent = 'html[data-icg-open] #citiesMenu{display:none !important}';
  document.head.appendChild(hide);

  // the dropdown arrow: take the click before the game does; a second click closes the menu
  document.addEventListener('click', e => {
    let a = e.target.closest && e.target.closest('img#cityDropDown');
    if (!a && e.target.closest) {   // the city name box (an unclassed div in div.topBar whose text starts with the city number; 0.1.1: the click lands here, not on the arrow)
      const box = e.target.closest('div.topBar') && e.target.closest('div');
      if (box && box.offsetWidth < 300 && /^\s*\d+\.\s/.test(box.textContent)) a = box;
    }
    if (!a) return;
    if (!rows().length) return;   // no city rows found: leave the game's dropdown alone
    e.preventDefault(); e.stopImmediatePropagation();
    if (panel) closeMenu(); else openMenu(a);
  }, true);
})();
});

// ======================= MapNotes 0.4.1 =======================
__illyLate(function () {

(function () {
  'use strict';

  // <illy-helpers esc cleanName>   (from Illy_Helpers.js: edit there, then run Build_Scripts.py helpers)
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  // "03. Citadel (Capital) - Legendary City" -> "03. Citadel"
  function cleanName(t) {
    t = t.replace(/\s+/g, ' ').trim();
    const m = t.match(/^(\d+\.\s.*?)(?:\s*\(|\s+-\s|$)/);
    return m ? m[1].trim() : t;
  }
  // </illy-helpers>

  const KEY_NOTES = 'illyMapNotes', KEY_RADIUS = 'illyMapRadius', KEY_COLOUR = 'illyMapNoteColour', KEY_CITIES = 'illyMapCities';   // KEY_CITIES: every city seen in the city menu, whichever account was logged in
  const RADIUS_CHOICE = true;   // the My Cities / All Cities choice (click the words Radius Circles), in every bundle
  const PRIVATE = false;   // true only in IIT Private (set at build time): the Check Map Data entry and the cities of both accounts in All Cities from the start
  const KEY_MODE = 'illyMapRadiusMode';   // 'mine' (the cities of both accounts, the default) or 'all' (also other players' cities, once the map's town data can be read)
  const radiusMode = () => { try { return RADIUS_CHOICE && localStorage.getItem(KEY_MODE) === 'all' ? 'all' : 'mine'; } catch (e) { return 'mine'; } };
  // Other players' cities: the game keeps every town of the loaded map in mapData.t (keyed "y|x", each holding t.TownId, TownName, X, Y, Player); the ones that are not in the list of known cities are not the user's
  const otherCities = () => {
    const T = window.mapData && window.mapData.t, out = [];
    if (!T) return out;
    Object.keys(T).forEach(k => {
      const t = T[k] && T[k].t;
      if (!t || (known && known[String(t.TownId)])) return;
      const x = +t.X, y = +t.Y;
      if (isFinite(x) && isFinite(y)) out.push({ name: t.TownName, x, y });
    });
    return out;
  };
  const NOTE_COL = '#3a3a3a';   // the marker colour until another is chosen with the colour button
  const COLOURS = ['#3a3a3a', '#ff2a2a', '#ff8c1a', '#ffd633', '#3dff6a', '#2de2e6', '#ff4fd8', '#ffffff'];   // the marker colours offered in the note pop-up (dark gray, red, orange, yellow, green, cyan, pink, white)
  const RING = [   // drawn in this order, the large one first: radius in squares from the middle of the city square, colour, line width, optional glow colour and blur
    { r: 10, col: '#d4a84b', w: 1.5, glow: 'rgba(240,207,128,.75)', blur: 6 },
    { r: 5, col: 'rgba(255,255,255,.85)', w: 1.8 }
  ];

  const css = `
  .imn-pop{position:fixed;z-index:2147483647;width:280px !important;box-sizing:border-box !important;max-width:calc(100vw - 16px) !important;background-color:#060a12;background-image:radial-gradient(600px 300px at 80% -10%,#10223d 0,transparent 60%),linear-gradient(rgba(45,226,230,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(45,226,230,.045) 1px,transparent 1px);background-size:auto,36px 36px,36px 36px;border:1px solid #1c3350;border-radius:8px;padding:10px;font:13px 'Segoe UI',Arial,sans-serif;color:#d6e6f7;text-align:left;box-shadow:0 0 18px rgba(45,226,230,.18),0 4px 14px rgba(0,0,0,.6)}
  .imn-pop h3{margin:0 0 6px;font-size:14px;color:#2de2e6;letter-spacing:.04em;text-shadow:0 0 14px rgba(45,226,230,.45);display:flex;justify-content:space-between;align-items:center}
  .imn-x{cursor:pointer;color:#2de2e6;font-size:18px;line-height:1;padding:0 2px}
  .imn-x:hover{color:#fff}
  .imn-pop label{display:block;font-size:11px;color:#7f95ad;margin:6px 0 2px}
  .imn-pop input[type=text],.imn-pop select,.imn-pop textarea{display:block !important;width:100% !important;box-sizing:border-box !important;height:auto !important;background:#08111e !important;background-image:none !important;color:#d6e6f7 !important;-webkit-text-fill-color:#d6e6f7 !important;border:1px solid #1c3350 !important;border-radius:4px !important;padding:4px 6px !important;font:13px 'Segoe UI',Arial,sans-serif !important;box-shadow:none !important}
  .imn-pop textarea{height:90px !important;resize:vertical}
  #imn-pal{width:auto !important;padding:8px}
  .imn-sw{display:flex;gap:6px;flex-wrap:wrap;margin:2px 0 0}
  .imn-sw span{display:block;width:20px;height:20px;border-radius:5px;border:1px solid #1f4a6e;cursor:pointer;box-sizing:border-box}
  .imn-sw span:hover{border-color:#fff}
  .imn-sw span.imn-on{border:2px solid #2de2e6;box-shadow:0 0 8px rgba(45,226,230,.6)}
  .imn-pop .imn-bad{border-color:#ff5d73 !important}
  .imn-pop button{margin:8px 8px 0 0 !important;padding:3px 9px !important;min-width:0 !important;width:auto !important;height:auto !important;font-size:12px !important;line-height:1.3 !important;background:linear-gradient(180deg,#12304a,#0b1d31) !important;background-image:linear-gradient(180deg,#12304a,#0b1d31) !important;color:#2de2e6 !important;border:1px solid #1f4a6e !important;border-radius:4px !important;box-shadow:none !important;text-shadow:none !important;font-weight:600 !important;text-align:center !important;cursor:pointer}
  .imn-pop button:hover{border-color:#2de2e6 !important;box-shadow:0 0 12px rgba(45,226,230,.35) !important;color:#fff !important}
  `;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  // ---------- storage ----------
  const loadNotes = () => { try { const a = JSON.parse(localStorage.getItem(KEY_NOTES) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const saveNotes = a => { try { localStorage.setItem(KEY_NOTES, JSON.stringify(a)); } catch (e) { /* storage blocked: the note stays for this page only */ } };
  const radiusOn = () => { try { return localStorage.getItem(KEY_RADIUS) !== '0'; } catch (e) { return true; } };
  const noteColour = () => { try { return localStorage.getItem(KEY_COLOUR) || NOTE_COL; } catch (e) { return NOTE_COL; } };
  let notes = loadNotes(), notesVer = 0;

  const onMap = () => /World\/Map/i.test(location.hash) && !!document.getElementById('mapDiv');

  // ---------- the account's cities, from the game's city menu ----------
  // `cities` is the logged-in account's own list, read from the menu (the circles of My Cities and the Town box of the note pop-up). Every city seen so far, of either account, is also kept in this
  // browser by town id (`known`), for the All Cities circles (IIT Private), so the other account's cities show after an account switch.
  let cities = [], known = null, citySig = '', citiesAt = 0, seeded = false;
  const SEED_CITIES = [];   // [account, town id, name, "x|y"]: filled in at build time in IIT Private only, so both accounts' circles show before the other account has been logged in
  const loadKnown = () => { try { const o = JSON.parse(localStorage.getItem(KEY_CITIES) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } };
  function readCities() {
    if (!known) known = loadKnown();
    cities = [];
    let changed = false;
    if (!seeded) { seeded = true; SEED_CITIES.forEach(a => { const m = /(-?\d+)\s*\|\s*(-?\d+)/.exec(a[3]); if (m && !known[a[1]]) { known[a[1]] = { name: cleanName(a[2]), x: +m[1], y: +m[2] }; changed = true; } }); }
    document.querySelectorAll('.cityMenu[data-townid]').forEach(r => {
      const d = [...r.children].filter(e => e.tagName === 'DIV');
      const m = (d[1] ? d[1].textContent : '').match(/(-?\d+)\s*\|\s*(-?\d+)/);
      if (!m) return;
      const c = { name: cleanName(d[0] ? d[0].textContent : ''), x: +m[1], y: +m[2] }, id = r.getAttribute('data-townid');
      cities.push(c);
      const k = known[id];
      if (id && (!k || k.x !== c.x || k.y !== c.y || k.name !== c.name)) { known[id] = c; changed = true; }
    });
    if (changed) { try { localStorage.setItem(KEY_CITIES, JSON.stringify(known)); } catch (e) { /* storage blocked: the list lasts for this page only */ } }
    citySig = cities.map(c => c.x + ',' + c.y).join(';') + '|' + Object.keys(known).length;
    citiesAt = Date.now();
  }

  // ---------- the drawing layer: the game's geometry is 2 x zoom + 1 squares across 500 px, centre curMapX|curMapY ----------
  let cv = null, sig = '';
  function ensureCanvas() {
    const md = document.getElementById('mapDiv');
    if (!md) return null;
    if (cv && cv.isConnected && cv.parentNode === md) return cv;
    const grid = document.getElementById('mapGrid');
    cv = document.createElement('canvas');
    cv.id = 'illy-mn-cv';
    cv.style.cssText = 'position:absolute;pointer-events:none;width:500px;height:500px;top:' + ((grid && grid.style.top) || '11px') + ';left:' + ((grid && grid.style.left) || '15px');
    md.insertBefore(cv, document.getElementById('mapCoords') || null);   // under the game's top layer, which keeps the clicks
    sig = '';
    return cv;
  }

  function draw() {
    const c = ensureCanvas();
    if (!c) return;
    const Z = window.curMapZoom, X = window.curMapX, Y = window.curMapY;
    if (typeof Z !== 'number' || typeof X !== 'number' || typeof Y !== 'number') return;
    if (Date.now() - citiesAt > 2000) readCities();
    const on = radiusOn();
    const s2 = [Z, X, Y, on, notesVer, citySig, noteColour(), radiusMode(), radiusMode() === 'all' && window.mapData && window.mapData.t ? Object.keys(window.mapData.t).length : 0].join();
    if (s2 === sig) return;
    sig = s2;
    const dpr = window.devicePixelRatio || 1, W = Math.round(500 * dpr);
    if (c.width !== W) c.width = c.height = W;
    const g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, W);
    g.scale(dpr, dpr);
    const s = 500 / (2 * Z + 1);
    const at = (x, y) => [(x - X + Z) * s, (Y + Z - y) * s];   // top left corner of a square
    if (on) {
      (radiusMode() === 'all' ? Object.keys(known || {}).map(id => known[id]).concat(otherCities()) : cities).forEach(ct => {   // My Cities: the logged-in account's; All Cities: both accounts' and every other town
        const p = at(ct.x, ct.y), cx = p[0] + s / 2, cy = p[1] + s / 2, m = 11 * s;
        if (cx < -m || cx > 500 + m || cy < -m || cy > 500 + m) return;
        RING.forEach(R => { g.beginPath(); g.arc(cx, cy, R.r * s, 0, Math.PI * 2); g.strokeStyle = R.col; g.lineWidth = R.w; g.shadowColor = R.glow || 'transparent'; g.shadowBlur = R.blur || 0; g.stroke(); g.shadowBlur = 0; g.shadowColor = 'transparent'; });
      });
    }
    notes.forEach(n => {
      const p = at(n.x, n.y);
      if (p[0] < -s || p[0] > 500 || p[1] < -s || p[1] > 500) return;
      const col = noteColour();
      g.strokeStyle = col; g.lineWidth = 2.5; g.strokeRect(p[0] + 1, p[1] + 1, s - 2, s - 2);
      g.fillStyle = col; g.beginPath(); g.moveTo(p[0] + s, p[1]); g.lineTo(p[0] + s - 6, p[1]); g.lineTo(p[0] + s, p[1] + 6); g.fill();
    });
  }

  // ---------- the Radius Circles checkbox, in the same row as Grid Lines ----------
  function ensureCheckbox() {
    if (document.getElementById('illy-mn-rc')) return;
    const form = document.getElementById('mapOptions');
    if (!form) return;
    const gl = [...form.querySelectorAll('td')].find(td => td.textContent.trim() === 'Grid Lines');
    const srcBox = gl && gl.previousElementSibling && gl.previousElementSibling.querySelector('input[type=checkbox]');
    let cb;
    if (gl && srcBox) {   // copies of the Grid Lines cells, so the box and its word look exactly like the others (the game's own markup and the UI theme's colours)
      const t1 = gl.previousElementSibling.cloneNode(true), t2 = gl.cloneNode(false);
      t1.querySelectorAll('input[type=hidden]').forEach(h => h.remove());
      cb = t1.querySelector('input[type=checkbox]');
      cb.removeAttribute('name'); cb.removeAttribute('value');
      t2.textContent = 'Radius Circles';
      if (RADIUS_CHOICE) { t2.style.cursor = 'pointer'; t2.title = 'My Cities or All Cities'; t2.addEventListener('click', toggleMode); }
      cb.id = 'illy-mn-rc'; cb.checked = radiusOn();
      gl.parentNode.appendChild(t1); gl.parentNode.appendChild(t2);
    } else {   // the Borders row was not found: the box and its word go at the end of the form
      cb = document.createElement('input'); cb.type = 'checkbox'; cb.id = 'illy-mn-rc'; cb.checked = radiusOn(); cb.style.margin = '0 2px 0 0';
      const l = document.createElement('label'); l.style.cssText = 'font-size:10px;margin-left:6px'; l.appendChild(cb); l.appendChild(document.createTextNode('Radius Circles'));
      form.appendChild(l);
    }
    cb.onchange = () => { try { localStorage.setItem(KEY_RADIUS, cb.checked ? '1' : '0'); } catch (e) { /* ignore */ } sig = ''; draw(); };
  }

  // ---------- the marker colour: a fourth item in the Borders row (colour square and the words Note Color) opens a row of colours for every note square ----------
  function ensureColourButton() {
    const rc = document.getElementById('illy-mn-rc');
    const row = rc && rc.closest('tr');
    if (!row) return;   // the Borders row is needed (the plain fallback checkbox has no colour item)
    let sw = document.getElementById('illy-mn-col');
    if (!sw) {
      const t1 = document.createElement('td'); t1.style.width = '15px';   // a cell like the checkbox cells
      sw = document.createElement('span');
      sw.id = 'illy-mn-col'; sw.title = 'Note marker colour';
      sw.style.cssText = 'display:inline-block;width:13px;height:13px;box-sizing:border-box;border:1px solid #ded7d7;border-radius:2px;cursor:pointer;vertical-align:middle;margin:0 2px 0 0';
      sw.addEventListener('click', togglePalette);
      t1.appendChild(sw);
      const t2 = document.createElement('td'); t2.textContent = 'Note Color'; t2.style.cursor = 'pointer';
      t2.addEventListener('click', togglePalette);
      const lab = rc.closest('td').nextElementSibling;   // after the Radius Circles word
      row.insertBefore(t1, lab ? lab.nextSibling : null);
      row.insertBefore(t2, t1.nextSibling);
      const tb = row.closest('table');
      if (tb) { tb.style.tableLayout = 'fixed'; tb.style.width = '100%'; }   // the four items share the width evenly (the checkbox cells keep their 15 px)
    }
    sw.style.background = noteColour();
    // even spacing (cells read with a probe, 1 Dec): the row also holds a Share item (the game's screenshot button, div#MapScreenshot, hidden by the game) whose two cells still take
    // width between Grid Lines and our items; they are hidden for as long as the game keeps the button hidden, then the four word cells get the same pixel width
    const shot = row.querySelector('#MapScreenshot'), shotTd = shot && shot.closest('td');
    if (shotTd) {
      const gone = getComputedStyle(shot).display === 'none', hidden = shotTd.style.display === 'none';
      if (gone !== hidden) [shotTd, shotTd.previousElementSibling].forEach(c => { if (c) { if (gone) c.style.setProperty('display', 'none', 'important'); else c.style.removeProperty('display'); } });
    }
    // no widths are set here: with the Share cells hidden, the table's fixed layout at full width gives the four word cells equal shares by itself (measured pixel widths made the row drift right)
  }

  function togglePalette() {
    const old = popOf('imn-pal');
    if (old) { old.remove(); return; }
    const b = document.getElementById('illy-mn-col');
    if (!b) return;
    const p = document.createElement('div');
    p.id = 'imn-pal'; p.className = 'imn-pop';
    p.innerHTML = '<div class="imn-sw">' + COLOURS.map(c => '<span data-c="' + c + '" style="background:' + c + '"></span>').join('') + '</div>';
    document.body.appendChild(p);
    const r = b.getBoundingClientRect();
    p.style.left = Math.max(8, Math.min(r.left, innerWidth - p.offsetWidth - 8)) + 'px';
    p.style.top = (r.bottom + 6) + 'px';
    const cur = noteColour();
    p.querySelectorAll('.imn-sw span').forEach(sp => {
      if (sp.getAttribute('data-c') === cur) sp.classList.add('imn-on');
      sp.onclick = () => { try { localStorage.setItem(KEY_COLOUR, sp.getAttribute('data-c')); } catch (e) { /* ignore */ } p.remove(); ensureColourButton(); sig = ''; draw(); };
    });
  }

  // ---------- IIT Private only: the Radius Circles choice (click the words) and the Check Map Data report ----------
  function toggleMode() {
    const old = popOf('imn-mode');
    if (old) { old.remove(); return; }
    const b = document.getElementById('illy-mn-rc');
    if (!b) return;
    const p = document.createElement('div');
    p.id = 'imn-mode'; p.className = 'imn-pop';
    const cur = radiusMode();
    const OPT = [['mine', 'My Cities', '#ffffff', '#d6e6f7'], ['all', 'All Cities', '#d4a84b', '#d4a84b']];   // value, words, bullet colour, font colour
    p.innerHTML = '<div style="display:flex;gap:14px;white-space:nowrap">' + OPT.map(o => '<span data-m="' + o[0] + '" style="cursor:pointer;color:' + o[3] + ';font-weight:' + (cur === o[0] ? '700' : '400') + '"><span style="color:' + o[2] + '">' + (cur === o[0] ? '&#9679;' : '&#9675;') + '</span> ' + o[1] + '</span>').join('') + '</div>';
    document.body.appendChild(p);
    const r = b.getBoundingClientRect();
    p.style.setProperty('width', 'auto', 'important');
    p.style.left = Math.max(8, Math.min(r.left, innerWidth - p.offsetWidth - 8)) + 'px';
    p.style.top = (r.bottom + 6) + 'px';
    setTimeout(() => p.remove(), 5000);   // closes by itself after 5 s
    p.querySelectorAll('span[data-m]').forEach(d => { d.onclick = () => { try { localStorage.setItem(KEY_MODE, d.getAttribute('data-m')); } catch (e) { /* ignore */ } p.remove(); sig = ''; draw(); }; });
  }
  // Saves what the map page holds about towns, so a reader for other players' cities can be written: the map's canvases, the globals the page defines (kept apart from the browser's own by
  // comparing with a blank frame), the source of the functions that look map-related, and the recent requests whose address names the map or towns.
  function checkMapData() {
    const NL = String.fromCharCode(10), out = [];
    out.push('hash ' + location.hash + '   curMapX|Y|Zoom ' + window.curMapX + '|' + window.curMapY + '|' + window.curMapZoom);
    const md = document.getElementById('mapDiv');
    out.push(NL + '== canvases and images in #mapDiv ==');
    if (md) md.querySelectorAll('canvas,img').forEach(e => out.push(e.tagName + ' id=' + e.id + ' ' + (e.width || '') + 'x' + (e.height || '') + (e.src ? ' ' + e.src.slice(0, 120) : '')));
    const md2 = window.mapData;   // the game's own town data of the squares on the map (mapData.m, keyed "y|x"), with a sample of each part, to learn which field is the owner
    out.push(NL + '== mapData parts (the map keeps towns in mapData.m, keyed y|x) ==');
    if (md2) ['t', 'm', 'd', 's', 'h'].forEach(k => {
      const o = md2[k];
      if (!o || typeof o !== 'object') { out.push(k + ' = ' + typeof o + ' ' + String(o).slice(0, 80)); return; }
      const ks = Object.keys(o);
      out.push(k + ' : ' + ks.length + ' entries');
      ks.slice(0, 6).forEach(q => out.push('  ' + q + ' => ' + JSON.stringify(o[q]).slice(0, 500)));
      const grp = {};   // the entries grouped by the set of fields they carry: a town square should carry fields the plain squares do not
      ks.forEach(q => { const v = o[q]; const sg = v && typeof v === 'object' ? Object.keys(v).sort().join(',') : typeof v; (grp[sg] = grp[sg] || { n: 0, q: q }).n++; });
      Object.keys(grp).slice(0, 14).forEach(sg => out.push('  [' + grp[sg].n + ' with fields ' + sg + '] e.g. ' + grp[sg].q + ' => ' + JSON.stringify(o[grp[sg].q]).slice(0, 400)));
      const mid = o[Math.round(window.curMapY) + '|' + Math.round(window.curMapX)];
      if (mid) out.push('  at the centre ' + Math.round(window.curMapY) + '|' + Math.round(window.curMapX) + ' => ' + JSON.stringify(mid).slice(0, 500));
    });
    let base = new Set();
    try { const f = document.createElement('iframe'); f.style.display = 'none'; document.body.appendChild(f); base = new Set(Object.getOwnPropertyNames(f.contentWindow)); f.remove(); } catch (e) { /* keep an empty set */ }
    const keys = Object.getOwnPropertyNames(window).filter(k => !base.has(k) && !/^(webpack|__|jQuery|\$|ga$|google|dataLayer)/.test(k));
    out.push(NL + '== globals defined by the page (' + keys.length + ') ==');
    keys.forEach(k => {
      let v; try { v = window[k]; } catch (e) { return; }
      const t = typeof v;
      if (t === 'function') out.push(k + ' = function' + (/map|town|square|tile|world|draw|zoom|coord/i.test(k) ? NL + String(v).slice(0, /^(DrawCities|drawMap)$/.test(k) ? 5000 : 700) : ''));
      else if (v && t === 'object') { let n = ''; try { n = Array.isArray(v) ? 'array(' + v.length + ')' : 'object keys ' + Object.keys(v).slice(0, 12).join(','); } catch (e) { n = 'object'; } out.push(k + ' = ' + n + (/map|town|square|tile|world/i.test(k) ? NL + JSON.stringify(v, (kk, x) => (typeof x === 'function' ? 'fn' : x)).slice(0, 700) : '')); }
      else out.push(k + ' = ' + t + ' ' + String(v).slice(0, 80));
    });
    out.push(NL + '== recent requests naming the map or towns ==');
    try { performance.getEntriesByType('resource').map(e => e.name).filter(n => /map|town|world|tile|square/i.test(n) && !/\.(png|jpg|gif|css|woff2?)(\?|$)/i.test(n)).slice(-60).forEach(n => out.push(n)); } catch (e) { out.push('(not available)'); }
    const blob = new Blob([out.join(NL)], { type: 'text/plain' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'Illy_Map_Data_Debug.txt';
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  if (PRIVATE) (window.__illyMenuQ = window.__illyMenuQ || []).push({ group: 'Cities', label: 'Check Map Data', onClick: checkMapData });

  // ---------- the note pop-up ----------
  const popOf = id => document.getElementById(id);
  const closeNote = () => { const p = popOf('imn-note'); if (p) p.remove(); };

  function openNote(x, y, ev) {
    closeNote();
    if (!cities.length) readCities();
    const old = notes.find(n => n.x === x && n.y === y) || null;
    const here = cities.find(c => c.x === x && c.y === y);
    const town = old ? old.town : (here ? here.name : '');
    const p = document.createElement('div');
    p.id = 'imn-note'; p.className = 'imn-pop';
    const opts = '<option value="">Select a town</option>' + cities.map(c => '<option' + (c.name === town ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('');
    p.innerHTML = '<h3><span>' + (old ? 'Edit Note' : 'Add Note') + '</span><span class="imn-x" title="Close">&times;</span></h3>' +
      '<label>Town (optional)</label><select id="imn-town">' + opts + '</select>' +
      '<label>Map Coordinates</label><input type="text" id="imn-xy" value="' + x + '|' + y + '">' +
      '<label>Title</label><input type="text" id="imn-title" value="' + esc(old ? old.title : '') + '">' +
      '<label>Body</label><textarea id="imn-body">' + esc(old ? old.body : '') + '</textarea>' +
      '<label>Tags (comma separated, optional)</label><input type="text" id="imn-tags" value="' + esc(old ? old.tags : '') + '">' +
      '<button id="imn-save">Save</button>' + (old ? '<button id="imn-del">Delete</button>' : '');
    document.body.appendChild(p);
    const w = 280, h = p.offsetHeight || 380;
    const left = ev ? Math.min(ev.clientX + 14, innerWidth - w - 8) : Math.max(8, innerWidth - 420 - w - 16);
    const top = ev ? Math.min(ev.clientY, innerHeight - h - 8) : 80;
    p.style.left = Math.max(8, left) + 'px'; p.style.top = Math.max(8, top) + 'px';
    p.querySelector('.imn-x').onclick = closeNote;
    p.querySelector('#imn-save').onclick = () => {
      const xyBox = p.querySelector('#imn-xy'), m = xyBox.value.match(/^\s*\[?\s*(-?\d+)\s*[|,]\s*(-?\d+)\s*\]?\s*$/);
      if (!m) { xyBox.classList.add('imn-bad'); return; }
      const n = { x: +m[1], y: +m[2], town: p.querySelector('#imn-town').value, title: p.querySelector('#imn-title').value.trim(), body: p.querySelector('#imn-body').value, tags: p.querySelector('#imn-tags').value.trim(), ts: Date.now() };
      notes = notes.filter(k => !(k.x === x && k.y === y) && !(k.x === n.x && k.y === n.y));   // one note per square; a moved note leaves its old square
      notes.push(n);
      saveNotes(notes); notesVer++; sig = ''; closeNote(); draw(); renderPane();
    };
    const del = p.querySelector('#imn-del');
    if (del) del.onclick = () => { notes = notes.filter(k => !(k.x === x && k.y === y)); saveNotes(notes); notesVer++; sig = ''; closeNote(); draw(); renderPane(); };
    p.querySelector('#imn-title').focus();
  }

  // double-click on the map: which square is it? The game draws 2 x zoom + 1 squares across the 500 px grid, centred on curMapX|curMapY (y grows upwards)
  function squareAt(cx, cy) {
    const grid = document.getElementById('mapGrid'), Z = window.curMapZoom, X = window.curMapX, Y = window.curMapY;
    if (!grid || typeof Z !== 'number') return null;
    const r = grid.getBoundingClientRect(), s = r.width / (2 * Z + 1);
    const u = (cx - r.left) / s, t = (cy - r.top) / s;
    if (u < 0 || t < 0 || u >= 2 * Z + 1 || t >= 2 * Z + 1) return null;
    return [Math.floor(X - Z + u), Math.round(Y) + Z - Math.floor(t)];
  }
  document.addEventListener('dblclick', e => {
    if (!onMap() || !e.target.closest || !e.target.closest('#mapDiv')) return;
    const q = squareAt(e.clientX, e.clientY);
    if (!q) return;
    if (!cities.length) readCities();
    openNote(q[0], q[1], e);
  });
  // on a touch screen a long press (about 0.6 s without moving) on a square does the same, because a double tap zooms the page
  let lp = null, lpFired = false;
  const lpCancel = () => { if (lp) { clearTimeout(lp.t); lp = null; } };
  document.addEventListener('touchstart', e => {
    lpCancel(); lpFired = false;
    if (e.touches.length !== 1 || !onMap() || !e.target.closest || !e.target.closest('#mapDiv')) return;
    const t = e.touches[0], x0 = t.clientX, y0 = t.clientY;
    lp = { x: x0, y: y0, t: setTimeout(() => {
      lp = null;
      const q = squareAt(x0, y0);
      if (!q) return;
      lpFired = true;
      if (!cities.length) readCities();
      openNote(q[0], q[1], { clientX: x0, clientY: y0 });
    }, 600) };
  }, { passive: true });
  document.addEventListener('touchmove', e => { const t = e.touches[0]; if (lp && t && Math.hypot(t.clientX - lp.x, t.clientY - lp.y) > 10) lpCancel(); }, { passive: true });
  document.addEventListener('touchend', lpCancel, { passive: true });
  document.addEventListener('touchcancel', lpCancel, { passive: true });
  document.addEventListener('contextmenu', e => { if (lpFired && e.target.closest && e.target.closest('#mapDiv')) { e.preventDefault(); lpFired = false; } });

  function centreOn(x, y) {   // the map's own X and Y boxes and Go button (ids read from the page, 1 Dec)
    const bx = document.getElementById('MapX'), by = document.getElementById('MapY'), go = document.getElementById('MapGo');
    if (!bx || !by || !go) return;
    bx.value = x; by.value = y;
    go.click();
  }

  function goToNote(n) {
    if (onMap()) { centreOn(n.x, n.y); openNote(n.x, n.y, null); return; }
    location.hash = '#/World/Map/' + n.x + '/' + n.y;   // the address form the game uses for a map position
    setTimeout(() => openNote(n.x, n.y, null), 1200);
  }

  // ---------- a Notes tab beside Friends (every page): the Friends box has an empty second tab slot (#CommunitiesBtn, left 129 px), ours sits over it ----------
  let paneVer = -1;
  function renderPane() {
    const pane = document.getElementById('illy-mn-pane');
    if (!pane) return;
    paneVer = notesVer;
    const rows = notes.map((n, i) => '<tr data-i="' + i + '" style="cursor:pointer"><td><b>' + esc(n.title || '(no title)') + '</b>' + (n.town ? '<div style="font-size:10px">' + esc(n.town) + '</div>' : '') + '</td><td style="white-space:nowrap;text-align:right">[' + n.x + '|' + n.y + ']</td></tr>').join('');
    pane.innerHTML = '<table class="generic"><tbody><tr><th class="left">Title</th><th style="width:78px;text-align:right">Coords</th></tr></tbody></table>' +
      '<div style="overflow-y:scroll;height:114px"><table class="generic evenodd middle"><tbody>' +
      (notes.length ? rows : '<tr><td colspan="2">No notes yet. Double-click a square on the World Map to add one.</td></tr>') + '</tbody></table></div>';
    pane.querySelectorAll('tr[data-i]').forEach(tr => tr.onclick = () => { const n = notes[+tr.getAttribute('data-i')]; if (n) goToNote(n); });
  }
  function showNotesTab(on) {
    const fb = document.getElementById('FriendsBtn'), ft = document.getElementById('FriendsTab'), tab = document.getElementById('illy-mn-tab'), pane = document.getElementById('illy-mn-pane');
    if (!fb || !ft || !tab || !pane) return;
    if (on) {
      ft.style.display = 'none'; pane.style.display = 'block';
      fb.classList.remove('selected'); tab.classList.add('selected');
      renderPane();
    } else {
      pane.style.display = 'none'; tab.classList.remove('selected');
      ft.style.display = ''; fb.classList.add('selected');
    }
  }
  function ensureNotesTab() {
    if (document.getElementById('illy-mn-tab')) { if (paneVer !== notesVer) renderPane(); return; }
    const box = document.getElementById('DockedFriends'), strip = box && box.querySelector('.sideTabs'), fb = document.getElementById('FriendsBtn'), ft = document.getElementById('FriendsTab');
    if (!box || !strip || !fb || !ft) return;
    const tab = document.createElement('div');
    tab.id = 'illy-mn-tab'; tab.className = 'sideTab'; tab.textContent = 'Notes';
    tab.style.cssText = 'left:129px;cursor:pointer';
    tab.addEventListener('click', () => showNotesTab(true));
    strip.appendChild(tab);   // after the empty Communities slot, so it sits on top of it
    const pane = document.createElement('div');
    pane.id = 'illy-mn-pane'; pane.style.cssText = 'overflow:hidden;position:absolute;top:22px;width:245px;display:none';
    box.appendChild(pane);
    fb.addEventListener('click', () => { const t = document.getElementById('illy-mn-tab'); if (t && t.classList.contains('selected')) showNotesTab(false); });
    renderPane();
  }
  setInterval(ensureNotesTab, 500);

  // ---------- the World Map page comes and goes (the game is one page): add the parts when it shows, drop the pop-ups when it leaves ----------
  let looping = false;
  function frame() {
    if (!onMap()) { looping = false; return; }
    draw();
    requestAnimationFrame(frame);
  }
  setInterval(() => {
    if (!onMap()) { closeNote(); const l = popOf('imn-pal'); if (l) l.remove(); const m = popOf('imn-mode'); if (m) m.remove(); return; }
    ensureCheckbox();
    ensureColourButton();
    if (!looping) { looping = true; requestAnimationFrame(frame); }
  }, 400);
})();
});

// ======================= CheckDistance 0.1.4 =======================
__illyLate(function () {

(function () {
  'use strict';

  // <illy-helpers esc toast cities>   (from Illy_Helpers.js: edit there, then run Build_Scripts.py helpers)
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  // A short message at the top of the page, in the dark cyan theme. ms = how long it stays (6000 when not given).
  function toast(msg, ms) {
    const t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;left:50%;top:44px;transform:translateX(-50%);z-index:2147483647;background:#0d1626;color:#d6e6f7;border:1px solid #1f4a6e;padding:8px 14px;border-radius:6px;font:13px Segoe UI,Arial,sans-serif;max-width:80vw;box-shadow:0 0 14px rgba(45,226,230,.25),0 2px 10px rgba(0,0,0,.5)';
    document.body.appendChild(t);
    setTimeout(() => t.remove(), ms || 6000);
  }

  // "03. Citadel (Capital) - Legendary City" -> "03. Citadel"
  function cleanName(t) {
    t = t.replace(/\s+/g, ' ').trim();
    const m = t.match(/^(\d+\.\s.*?)(?:\s*\(|\s+-\s|$)/);
    return m ? m[1].trim() : t;
  }

  // The cities of the logged-in account and the active one. Cities come from the game's city menu (.cityMenu[data-townid], first child div = name);
  // the active city is the one city name found in the top 90 px of the page. A script wraps findActiveCity with its own panel, so that its own text is not read:
  //     function activeCity() { return findActiveCity('#my-panel'); }
  function citySelect() {   // fallback only: a <select> of cities near the top of the page
    return [...document.querySelectorAll('select')].find(s => {
      const r = s.getBoundingClientRect();
      return r.top >= 0 && r.top < 140 && r.height > 0 && s.options.length > 0 && /^\d+\.\s/.test(s.options[0].textContent.trim());
    }) || null;
  }
  function accountCities() {
    const els = [...document.querySelectorAll('.cityMenu[data-townid]')];
    if (els.length) {
      const seen = new Set();
      return els.map(el => {
        const d = el.getElementsByTagName('div')[0];
        const m = el.textContent.match(/(-?\d+)\s*[|,]\s*(-?\d+)\s*\]?\s*$/) || el.textContent.match(/(-?\d+)\s*\|\s*(-?\d+)/);
        return { id: el.getAttribute('data-townid'), name: cleanName(d ? d.textContent : el.textContent), selected: false, xy: m ? m[1] + '|' + m[2] : '' };
      }).filter(c => c.id && c.name && !seen.has(c.id) && seen.add(c.id));
    }
    const s = citySelect();
    if (!s) return [];
    return [...s.options].map(o => ({
      id: /^\d+$/.test(o.value) ? o.value : '',
      name: cleanName(o.textContent),
      selected: o.selected
    })).filter(c => c.name);
  }
  function findActiveCity(skip) {
    const cities = accountCities();
    const sel = cities.find(c => c.selected);
    if (sel) return sel;
    const texts = [];
    [...document.querySelectorAll('body *')].filter(el => {
      if (el.closest('.cityMenu') || (skip && el.closest(skip))) return false;
      const r = el.getBoundingClientRect();
      return r.top >= 0 && r.top < 90 && r.height > 0 && r.height < 60;
    }).forEach(el => {
      if (el.tagName === 'SELECT') [...el.selectedOptions].forEach(o => texts.push(o.textContent));
      else if (el.tagName === 'INPUT') texts.push(el.value);
      else if (!el.children.length) texts.push(el.textContent);
    });
    const hits = cities.filter(c => texts.some(t => t && t.includes(c.name)));
    return hits.length === 1 ? hits[0] : null;
  }
  // </illy-helpers>

  const TIP_ID = 'WzTtDiV';           // the game's tooltip box (wz_tooltip): holds the square and army pop-ups
  const WIN_ID = 'illy-checkdist';
  const MARK = 'data-illy-cd';
  const ANCHORS = /^(View Centred In Map|Send Resources|Harvest Resources|Send Diplomats|Send Army)$/;   // the pop-up's own links; ours goes after the last one found

  // distance as the game's Town Dists window shows it: straight line between the squares, rounded (checked on 33 cities)
  const dist = (x1, y1, x2, y2) => Math.round(Math.hypot(x1 - x2, y1 - y2));

  const btnCss = 'cursor:pointer;background:linear-gradient(180deg,#12304a,#0b1d31);color:#2de2e6;border:1px solid #1f4a6e;border-radius:3px;padding:0 4px !important;font-size:10px !important;line-height:14px !important;height:16px !important;width:auto !important;min-width:0 !important;margin:0 !important';

  function showDistances(x, y) {
    const cities = accountCities().map(c => ({ name: c.name, d: null, xy: c.xy })).filter(c => c.xy);
    if (!cities.length) { toast('Check Distance: the city list was not found (open the city dropdown once and try again).'); return; }
    cities.forEach(c => { const p = c.xy.split('|'); c.d = dist(+p[0], +p[1], x, y); });
    cities.sort((a, b) => a.d - b.d);
    let el = document.getElementById(WIN_ID);
    if (!el) {
      el = document.createElement('div');
      el.id = WIN_ID;
      el.style.cssText = 'position:fixed;right:8px;top:80px;z-index:2147483647;width:280px;max-height:80vh;overflow:auto;background-color:#060a12;background-image:linear-gradient(rgba(45,226,230,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(45,226,230,.045) 1px,transparent 1px);background-size:36px 36px;border:1px solid #1c3350;border-radius:6px;padding:10px;box-shadow:0 0 18px rgba(45,226,230,.18),0 4px 14px rgba(0,0,0,.6);font:13px Segoe UI,Arial,sans-serif;color:#d6e6f7;scrollbar-width:thin';
      document.body.appendChild(el);
    }
    const td = 'border-bottom:1px solid #1c3350;padding:2px 6px;background:transparent;';
    el.innerHTML =
      '<div id="illy-cd-h" style="display:flex;justify-content:space-between;align-items:center;cursor:move"><b style="color:#2de2e6;letter-spacing:.04em;white-space:nowrap">Town Dists [' + x + '|' + y + ']</b>' +
      '<button id="illy-cd-x" style="' + btnCss + '">Close</button></div>' +
      '<table style="border-collapse:collapse;width:100%;margin-top:6px"><tr><td style="' + td + 'color:#2de2e6;font-weight:bold;text-align:left">Name</td><td style="' + td + 'color:#2de2e6;font-weight:bold;text-align:right">Dist</td></tr>' +
      cities.map((c, i) => '<tr><td style="' + td + 'color:' + (i ? '#d6e6f7' : '#2de2e6') + ';text-align:left">' + esc(c.name) + '</td><td style="' + td + 'color:' + (i ? '#d6e6f7' : '#2de2e6') + ';text-align:right">' + c.d + '</td></tr>').join('') +
      '</table>';
    el.querySelector('#illy-cd-x').onclick = () => el.remove();
    // drag by the title
    el.querySelector('#illy-cd-h').onmousedown = e => {
      if (e.target.tagName === 'BUTTON') return;
      drag = { sx: e.clientX, sy: e.clientY, ox: el.getBoundingClientRect().left, oy: el.getBoundingClientRect().top };
      e.preventDefault();
    };
  }
  let drag = null;   // set while the title is held; the two listeners are added once
  document.addEventListener('mousemove', e => {
    const el = drag && document.getElementById(WIN_ID);
    if (el) { el.style.left = (drag.ox + e.clientX - drag.sx) + 'px'; el.style.top = (drag.oy + e.clientY - drag.sy) + 'px'; el.style.right = 'auto'; }
  });
  document.addEventListener('mouseup', () => { drag = null; });

  // Put the option into the open pop-up. The pop-up is rebuilt by the game each time a square is clicked, so this runs after every page change; it returns at once when there is nothing to do.
  function addOption() {
    const tip = document.getElementById(TIP_ID);
    if (!tip || tip.querySelector('[' + MARK + ']')) return;
    const m = tip.textContent.match(/Location:\s*\[\s*(-?\d+)\s*\|\s*(-?\d+)\s*\]/);
    if (!m) return;   // not a square pop-up (for example the player menu of the chat)
    const x = +m[1], y = +m[2];
    const leaves = [...tip.querySelectorAll('*')].filter(e => !e.children.length && ANCHORS.test(e.textContent.trim()));
    const last = leaves[leaves.length - 1];
    const ref = last ? (last.closest('a') || last) : null;
    // a new element of the same tag, class and inline style as the pop-up's own link, so it looks like the others; no href, no onclick (the game's own link actions are not copied)
    const el = document.createElement(ref ? ref.tagName : 'a');
    if (ref) { el.className = ref.className; el.style.cssText = ref.style.cssText; }
    el.textContent = 'Check Distance';
    el.setAttribute(MARK, '1');
    el.style.cursor = 'pointer';
    ['color', '-webkit-text-fill-color'].forEach(n => el.style.setProperty(n, '#f0cf80', 'important'));   // the theme's gold text (THEME.goldText); inline !important beats the pop-up's text rule
    el.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); showDistances(x, y); });
    if (!ref) { tip.appendChild(el); return; }
    let at = ref;
    const par = ref.parentElement;
    if (par && par !== tip && par.children.length === 1 && par.id !== 'WzBoDy') {   // each link in its own row box: copy the box
      const row = par.cloneNode(false);
      row.appendChild(el);
      par.after(row);
      return;
    }
    const br = ref.nextElementSibling && ref.nextElementSibling.tagName === 'BR' ? ref.nextElementSibling : null;
    if (br) { at = br; br.after(el); el.after(document.createElement('br')); }
    else at.after(el);
  }

  new MutationObserver(addOption).observe(document.body, { childList: true, subtree: true, characterData: true });
  addOption();
  console.info('[CheckDistance] 0.1.4 running');
})();
});

// ======================= UI 0.13.141 =======================

(function () {
  'use strict';

  // =====================================================================================
  // THEME: every colour and size used by the modules (change a look here)
  // =====================================================================================
  const THEME = {
    gold: '#d4a84b',                                        // bar and edge
    fullText: '#e5444f',                                    // maroon red: resource numbers in the top bar and resource panel whose store is full (the game's class resFull)
    goldText: '#f0cf80',                                    // names and button text
    goldDark: '#b98a2e',                                    // end of the bar gradient
    goldGlow: 'rgba(212,168,75,.55)',
    rowBg: 'rgba(0,0,0,.62)',                               // row tint of a living commander
    black: '#000',                                          // bar track
    pageTheme: true,                                        // black and gold colours for the whole page (the game's parchment look replaced); false = the game's own look
    // the user's own palette from the Illy Tool Suite's dark theme (colour form of 26 Nov); a colour the form left unset uses the value measured from the suite's screen
    pageBg: '#1a1a1a', panelBg: '#202021', panelBg2: '#202021', rowAlt: '#202021', rowBase: '#151516',   // Background, Alternating Background (unset in the form: measured)
    pageText: '#ded7d7',        // Text Colour
    pageTitle: '#b79f62',       // Header Colour: the big page headings, a toned-down gold (the suite's own gold was #e9cf81, too bright)
    pageHead: '#ccc8c8',        // Active Header Colour
    pageLink: '#ccc8c8',        // Link Colour
    pageRowLink: '#ccc8c8',     // Link Colour
    pageName: '#b5b4b1',        // Name Colour
    friendName: '#ded08a',      // Friends Name Colour
    selfName: '#ccc8c8',        // Self Name Colour
    systemName: '#f2a2a2',      // System Name Colour
    chatHighlight: '#0c2f69',   // Chat Highlight Colour
    allianceMember: '#939cbf',  // Alliance Member Label Colour
    allianceWar: '#f2a2a2',     // Alliance War Label Colour
    cityDropBg: '#171616',      // City Dropdown Background Colour
    iconGray: false,            // true = the round banner icons (img.icon) in gray; false = their own colours
    activeCityBox: false,        // the active city's row in the city dropdown (div.cityMenu.selected): near black, gold text, gold border, gold left bar and glow, as a style sheet rule (moved here from CityList, 28 Nov); false = off. Desktop only: the phone bundle is spliced with false
    iconDisc: 0.5,              // the parchment disc of each round banner icon is repainted dark: 0 = black, 1 = the game's own, false = off (the symbols keep their colours)
    iconRingStyle: 'solid',      // outline style of that ring: ridge (brass bevel, lit from the top left), groove, inset, outset or solid
    iconRing: '',               // gold ring (was obsidian #0b0b0d) drawn over the brown wood rim of each round banner icon ('' = leave the brown rim)
    iconEdge: '',              // thin light brass line at the very edge of the round banner icons ('' = none)
    iconEdgePx: 1,              // its width in px (taken from inside the 64 px picture, so the size stays; the obsidian ring sits just inside it)
    iconRingPx: 4,              // width of that ring in px (the picture's rim is about 7 px of its 64)
    frameEdge: '#0a0a0b',       // frames and table borders of the page body (Military and other pages): near black
    buttonFontExtraPt: 1,       // game buttons (input submit or button): text this many pt larger than the game's own (0 = unchanged); the army and commander buttons have their own size settings
    scrollThumb: '#3a3a3a', scrollTrack: '#0b0b0b',   // scrollbars: dark gray thumb on a near-black track
    barEdge: '#6b5a30',         // border of the two resource bars at the top: a muted neutral gold
    pageEdge: '#1c1c1c',        // borders: dark gray close to black (the game's brown wood edges are replaced)
    btnBg: '#14110a', btnHoverBg: '#2a2210', btnHoverText: '#fff3c8',
    chartLighten: 0.35,                                      // 0 to 1: how far each graph colour moves toward white
    tradeImports: '#d4a84b', tradeExports: '#b8b8b8',        // the Town Trade radar chart (#TradeChart): the Imports (Gold spent) area gold, the Exports (Gold Received) area gray (user, 30 Nov)
    tradeFillOpacity: 0.3, tradeGrid: 'rgba(230,230,230,0.28)',   // its fill opacity (0 to 1, so neither area hides the other) and the colour of its rings and spokes
    chartFillOpacity: 0.16,                                  // 0 to 1: opacity of the filled areas (the game uses about 0.4 and darker colours)
    // Rankings charts (Player > Rankings): black, gray and gold with one cyan accent; thin bright edges
    barAbove: '#303030',                                    // bars: players above (the short segment at the top, 0 down to the rank): dark gray
    barBelow: '#f0cf80',                                    // players below (the large bodies): light gold (THEME.goldText)
    barRank: '#e6e6e6',                                     // the player's own rank: light gray, drawn as an outline only
    barFillAbove: 0.9,                                      // fill of each series (0 = outline only)
    barFillBelow: 0.9,
    barFillRank: 0,                                         // outline only
    barFillOpacity: 0.6,                                    // fill of any other bar series; the outline stays at the full colour
    barLineWidth: 1,                                        // outline of a bar (px; the game's is 2)
    barGlow: 'drop-shadow(0 0 2px rgba(212,168,75,.45))',   // soft gold glow over the bar chart picture ('none' = off)
    chartMuted: '#b0b0b0',                                  // axis labels and legend text of the two Rankings charts (quiet, small, letter-spaced)
    mapBoxEdge: '#b98a2e',                                  // frame of the World Map option boxes (Graphics, Labels, Borders): gold dark, the end of the gold gradient; '' = the page's own frame colour
    zoomSignGold: '#f0cf80',                                // the - and + of the World Map's zoom magnifier (img#zoomButton, dark tan in the game's picture) become this gold; '' = the game's colour
    pieMinLabel: 0.01,                                      // a pie slice smaller than this share (0.01 = 1%) has no % printed on it (the labels of the tiny slices overlapped; the legend lists every value); 0 = all labels
    pieFillOpacity: 1,                                      // fill of the pie slices (1 = the same shade as the legend swatches)
    pieColors: ['#e0e0e0', '#b89b4a', '#9a9a9a', '#6a6a6a', '#8b7fb5', '#2de2e6', '#2f8a4a', '#a01f33'],   // pie slices in order: Build, Trade, Technology, Diplomacy, Attack, Defence (the cyan accent), Quests, Magic
    legendBg: '#2a2a2b',                                    // the dark gray box of the Rankings chart legends (the tooltip pop-up gray)
    legendOpacity: 0.7,                                     // 0 to 1: how solid the box of the Rankings chart legends is (1 = solid)
    legendEdge: '#8a7a4a',                                  // the thin edge of the Rankings chart legends: a muted, neutral gold
    pieCanvasOpacity: 0.9,                                  // 0 to 1: opacity of the two Rankings charts (#chart_div and #chart_bar), whose text is drawn into the picture, so they are not dimmed to the graphs' value
    chartCanvasOpacity: 0.5,                                // 0 to 1: opacity of the whole graph picture (works even if the draw hook below does not)
    growthBrightness: 1.9,                                   // the Growth graphs (those listed in graphColors): 1 = unchanged, higher = lighter
    graphLabelColor: '#cfcfcf',                              // light gray of the graph names (the graphs are gray, so gold clashed)
    graphLabelSize: 17,                                      // px
    graphLabelLeft: 42,                                      // px from the left edge of the graph (the old legend sat at about 66)
    graphLabelTop: { townsGraph: 14, sovGraph: 14 },         // px from the top of the graph per graph id, for names that need to sit lower (the default is 4)
    armySmallFontPx: 2,                                      // px added to the text of a division's Rename, Delete and Remove buttons (the buttons keep their size)
    armyRenameRight: 6,                                      // px a division's Rename button is moved to the right (its Delete follows, keeping armyButtonGap)
    armyButtonUp: 2,                                         // px Assign, Remove and Create are lifted
    armyButtonGap: 2,                                        // px between a division's Rename and Delete buttons
    armyButtonHeight: 24,                                    // px visible height of an army page button when no text field is found beside it (normally it matches the field)
    armyButtonInset: 2,                                      // px the army page buttons are pulled in on every side (the game's own picture had transparent margins)
    chatButtonScale: 0.85,                                   // size of the chat bar's Send button as a share of the game's own (1 = same size)
    chatButtonFontPx: 1.5,                                   // px added to the game's font size for the chat bar's Send button
    chatButtonTextDown: 4,                                   // px of top padding on the chat bar's Send button; the word moves down by half of this
    chatButtonShift: 8,                                      // px the chat bar's Send button is moved to the left
    contentBg: '#1c1c1c',                                    // fill of the content column td#contentTD on every page (it was panelBg #202021, a lighter box behind the page text: user, 30 Nov, Player Profile and every page); the table rows keep rowBase and rowAlt; set it to the panelBg value (#202021) to bring the lighter box back
    playerSearchBg: '#1c1c1c',                               // fill of the Search For Player block under the Rankings list (heading and the row of input#finderPlayerName), so that it matches the page around it instead of the lighter content column (#202021); '' = leave it lighter (user, 30 Nov)
    matchInputHeight: true,                                  // a game button on the same row as a text box is made no taller than that box (user, 30 Nov: the Go button of the World Map was twice as high as the X and Y boxes); false = off
    findButtonHeight: 19,                                    // px height of the Find button of Player Search (input#findPlayerSubmit; the game made it 30 px high, the user found it too tall; 19 px = the height of its text box, input#finderPlayerName, 30 Nov); 0 = the game's height
    sendButtonTop: 7,                                        // px margin above the floated Send button so that its top meets the top of the chat text box (box 16 px high at 813, container .globalChatSubmit 23 px high at 806, overflow hidden: the button must stay inside it)
    sendButtonHeight: 16,                                    // px height of the plain Send button that floats right (input.short[value="Send"] with inline float: right; margin-right: 1px; user's markup, 30 Nov); 0 = the game's height
    orderButtonExtraPx: 3,                                   // px added to the game's font size for the SEND button on the order page
    graphLabels: {},                                         // optional own text per graph id, for example { popGraph: 'Population' }; a graph not listed keeps the name its legend had
    growthOpacity: 0.85,                                     // their opacity, 0 to 1 (higher = less see-through, so the colour is not lost against the dark page)
    chartBrightness: 1.3,                                    // 1 = unchanged; lighter above 1
    growthUniform: '#b8b8b8',                                // one colour for every graph listed in graphColors below (a gray gives the same gray on all); set to null to use each graph's own colour
    uniformBrightness: 2.0,                                  // brightness used instead of growthBrightness while growthUniform is set (lower = darker gray)
    graphColors: {                                           // colour of one graph, by the id of its div; delete a line to keep the game's own colour
      popGraph: '#4fdc8a',          // PlayerName Growth: Pop (emerald, close to its green legend swatch)
      townsGraph: '#b8b8b8',        // Towns (gray: a gray entry removes the colour instead of turning it)
      sovGraph: '#f0cf80',          // Land
      tradeScoreGraph: '#b48cff',   // Score Growth: Trade
      techScoreGraph: '#3ddc97',    // Tech
      diploScoreGraph: '#ff7b8c',   // Diplo
      atkScoreGraph: '#7fd4ff',     // Attack (light blue)
      defScoreGraph: '#d4a84b',     // Defence (gold)
      questScoreGraph: '#ffb86b',   // Quest
      magicScoreGraph: '#8c9bff',   // Magic
      popScoreGraph: '#7fe3c4'      // Population score
    },
    chartText: '#e6e6e6',                                   // axis labels and titles of the Flotr graphs
    nextBarHeight: 11                                       // px; height of the Next Events bars
  };
  const BAR_FILL = 'linear-gradient(90deg, ' + THEME.gold + ', ' + THEME.goldDark + ')';
  const BAR_GLOW = '0 0 8px ' + THEME.goldGlow;

  // =====================================================================================
  // CORE: settings, module registry, one tick loop, menu entries
  // =====================================================================================
  // The script starts at document-start, before the page has a head or a body, so a style sheet goes into the head when there is one and into the root element
  // when not (the browser keeps it either way); the game's own look then never gets a first paint.
  const addStyle = el => (document.head || document.documentElement).appendChild(el);
  console.log('[UI] 0.12.0 start: readyState ' + document.readyState + ', head ' + (document.head ? 'yes' : 'no') + ', body ' + (document.body ? 'yes' : 'no') + ', ' + Math.round(performance.now()) + ' ms after navigation start');
  const SETTINGS_KEY = 'illyUI';                            // localStorage { <module id>: true|false }
  const MODULES = [];                                       // filled by module() below

  function readSettings() { try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'); } catch (e) { return {}; } }
  function writeSettings(d) { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(d)); } catch (e) { /* storage blocked: defaults stay */ } }
  function isOn(m) { if (m.always) return true; const d = readSettings(); return d[m.id] === undefined ? m.legacyOn() : d[m.id]; }
  function setOn(m, v) { const d = readSettings(); d[m.id] = v; writeSettings(d); }

  // module({ id, label, always, fast, legacyOn, run(on) }): run is called every second with the switch state and must be able to undo itself when on is false;
  // always: true = no menu switch, the module is always on
  // fast: true = also run straight after the page changes (see the observer in START), so a restyled element never shows in the game's own look; only for cheap
  // modules that restyle page elements, never for the graph modules that read canvases (graphLabels reads none, so it is fast)
  function module(m) { m.legacyOn = m.legacyOn || (() => true); MODULES.push(m); }

  function tick() { MODULES.forEach(m => { try { m.run(isOn(m)); } catch (e) { console.error('[UI] ' + m.id, e); } }); }

  const onCommandersPage = () => /Military\/Commanders/i.test(location.hash);

  // =====================================================================================
  // MODULES
  // =====================================================================================

  // ---------- Coloured Progress Bars ----------
  // (1) the game's bars (div.progBar.ui-progressbar, data="startMs|endMs") in Next Events and similar boxes, driven by their own times;
  // (2) the Progress column of a table that also has a Built column (Production page), driven by the done/total count.
  module({
    id: 'progressBars', label: 'Coloured Progress Bars', always: true,
    run(on) { gameBars(on); tableBars(on); }
  });

  // The same work again, straight after the page changes (the game rebuilds the Next Events bars and the Production page whenever they update or the city
  // changes, and until the next tick they showed the game's own bar). The tables are only read on the Production page, to keep this cheap.
  module({
    id: 'progressBarsFast', label: 'Coloured Progress Bars (fast)', always: true, fast: true,
    run() {
      gameBars(true);
      if (/Production/i.test(location.hash)) tableBars(true);
    }
  });

  const FILL_CLASS = 'illy-pb-fill';

  // Draw or update an overlay fill inside box; pct null removes it.
  function overlay(box, pct, label) {
    let fill = box.querySelector(':scope > .' + FILL_CLASS);
    if (pct === null) { if (fill) fill.remove(); return null; }
    if (!fill) {
      if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
      fill = document.createElement('div');
      fill.className = FILL_CLASS;
      fill.style.cssText = 'position:absolute !important;left:0;top:0;bottom:0;z-index:1;pointer-events:none;background:' + BAR_FILL + ' !important;box-shadow:' + BAR_GLOW;
      box.appendChild(fill);
    }
    fill.style.width = pct.toFixed(2) + '%';
    fill.title = (label || '') + pct.toFixed(1) + '% complete';
    return fill;
  }

  function pctOfTimes(el) {   // el carries data="startMs|endMs"
    const m = /^(\d+)\|(\d+)$/.exec(el.getAttribute('data') || '');
    if (!m || !(+m[2] > +m[1])) return null;
    return Math.max(0, Math.min(100, (Date.now() - m[1]) / (m[2] - m[1]) * 100));
  }

  function styleTimerText(span) {
    span.style.zIndex = '2';
    span.style.textShadow = '0 0 3px #000, 0 0 3px #000';
    span.style.color = '#fff';
  }

  const isProductionTable = tb => !!tb && /built/i.test(tb.textContent) && /progress/i.test(tb.textContent);

  function gameBars(on) {
    const handled = new Set();
    if (on) document.querySelectorAll('.ui-progressbar-value').forEach(val => {
      if (isProductionTable(val.closest('table'))) return;               // filled by tableBars from the built count
      const bar = val.parentElement;
      let anc = bar, span = null;                                         // the timer text next to the bar (up to 5 levels up)
      for (let i = 0; i < 5 && anc && !span; i++, anc = anc.parentElement) span = anc.querySelector('span.progTime[data]');
      const pct = pctOfTimes(bar && bar.hasAttribute('data') ? bar : (span || document.body));
      if (pct === null) return;
      if (span) handled.add(span);
      bar.style.setProperty('height', THEME.nextBarHeight + 'px', 'important');   // taller bar so the timer text fits
      bar.style.setProperty('background', THEME.black, 'important');
      val.style.setProperty('width', pct.toFixed(2) + '%', 'important');
      val.style.setProperty('min-width', '0', 'important');
      val.style.setProperty('height', '100%', 'important');
      val.style.setProperty('background', BAR_FILL, 'important');
      val.style.setProperty('box-shadow', BAR_GLOW, 'important');
      val.style.setProperty('border', '0', 'important');
      val.title = pct.toFixed(1) + '% complete';
      if (span) styleTimerText(span);
    });
    // a timer with no bar of the game's own: draw a fill in the strip behind its text (timers in table cells are plain text)
    document.querySelectorAll('span.progTime[data]').forEach(span => {
      if (handled.has(span) || !span.parentElement) return;
      const box = span.parentElement, pct = pctOfTimes(span);
      if (!on || pct === null || span.closest('td')) { overlay(box, null); return; }
      const f = overlay(box, pct);
      f.style.top = (span.offsetTop - 1) + 'px';
      f.style.height = (span.offsetHeight + 2) + 'px';
      f.style.bottom = 'auto';
      box.style.background = THEME.black;
      styleTimerText(span);
    });
  }

  function tableBars(on) {
    document.querySelectorAll('table').forEach(tb => {
      const rows = Array.from(tb.rows);
      let hdr = -1, pIdx = -1, bIdx = -1;
      for (let r = 0; r < rows.length && hdr < 0; r++) {
        const cells = Array.from(rows[r].cells).map(c => c.textContent.trim().toLowerCase());
        const p = cells.indexOf('progress'), b = cells.indexOf('built');
        if (p >= 0 && b >= 0) { hdr = r; pIdx = p; bIdx = b; }
      }
      if (hdr < 0) return;
      for (let r = hdr + 1; r < rows.length; r++) {
        const cells = rows[r].cells;
        if (cells.length <= Math.max(pIdx, bIdx)) continue;
        const cell = cells[pIdx];
        const bar = cell.firstElementChild && !cell.firstElementChild.classList.contains(FILL_CLASS) ? cell.firstElementChild : cell;
        const m = /(\d+)\s*\/\s*(\d+)/.exec(cells[bIdx].textContent);
        if (!on || !m || !Number(m[2])) { overlay(bar, null); continue; }
        overlay(bar, Math.max(0, Math.min(100, Number(m[1]) / Number(m[2]) * 100)), m[1] + '/' + m[2] + ' built, ');
        bar.style.background = THEME.black;
        bar.style.border = '1px solid ' + THEME.goldText;
      }
    });
  }

  // ---------- Highlight Living Commanders (Military > Commanders; the dead ones already carry the skull and red name) ----------
  const rowStyle = document.createElement('style');
  rowStyle.textContent = 'h3.ui-accordion-header.illy-alive{box-shadow:inset 6px 0 0 ' + THEME.gold + ' !important;background-color:' + THEME.rowBg + ' !important;background-image:none !important}' +
    'h3.ui-accordion-header.illy-alive a,h3.ui-accordion-header.illy-alive td{color:' + THEME.goldText + ' !important;text-shadow:0 0 6px rgba(0,0,0,.65)}' +
    'h3.ui-accordion-header.illy-dead{background-image:none !important;background-color:#0b0b0b !important;border:0 !important;box-shadow:none !important;outline:0 !important}' +
    'h3.ui-accordion-header.illy-dead,h3.ui-accordion-header.illy-dead *{color:#8a8a8a !important}';
  addStyle(rowStyle);

  module({
    id: 'commanderRows', label: 'Highlight Living Commanders', always: true, fast: true,
    run(on) {
      if (!onCommandersPage()) return;
      document.querySelectorAll('h3.ui-accordion-header').forEach(h => {
        const isComm = !!(h.nextElementSibling && h.nextElementSibling.querySelector('input[name="CommanderID"]'));
        const alive = isComm && !/Deceased|\u{1F480}/u.test(h.textContent);
        h.classList.toggle('illy-alive', on && alive);
        h.classList.toggle('illy-dead', on && isComm && !alive);
        // the game's stylesheet sets the text colour with a rule stronger than a normal !important one, so the colour is set on each cell
        h.querySelectorAll('td, a').forEach(el => {
          if (on && alive) el.style.setProperty('color', THEME.goldText, 'important');
          else el.style.removeProperty('color');
        });
      });
    }
  });

  // ---------- Sovereignty rows (Sovereignty page: "Sov V ( Balanced ) at x|y", one accordion header each) ----------
  // As on the Commanders page: a row that is complete has no border and dark gray text; only a row in progress keeps the gold border and gold text. In progress means the header
  // (or its panel) holds a progress bar or a time or build wording; the game's own markup for it was not read, so this is a guess to be checked on a real page.
  const sovStyle = document.createElement('style');
  sovStyle.textContent = 'html body .ui-accordion-header.illy-sovdone{background-image:none !important;background-color:#0b0b0b !important;border:0 !important;box-shadow:none !important;outline:0 !important}' +
    'html body .ui-accordion-header.illy-sovdone,html body .ui-accordion-header.illy-sovdone *{color:#8a8a8a !important}';
  addStyle(sovStyle);
  module({
    id: 'sovRows', label: 'Sovereignty Rows', always: true, fast: true,
    run(on) {
      document.querySelectorAll('.ui-accordion-header').forEach(h => {
        if (!/^\s*Sov\s/i.test(h.textContent)) return;
        const panel = h.nextElementSibling;
        const busy = !!h.querySelector('.progBar, .ui-progressbar, [data]') || /(\d+\s*(hr|min|sec)|upgrad|build|construct|progress|remaining)/i.test(h.textContent) ||
          !!(panel && panel.querySelector('.progBar, .ui-progressbar'));
        h.classList.toggle('illy-sovdone', on && !busy);
      });
    }
  });

  // ---------- Gold Commander Buttons (Promote in Create New Commander; Level Up when the commander has the experience) ----------
  const BTN = {
    base: { 'background-image': 'none', 'background-color': THEME.btnBg, color: THEME.goldText, border: '1px solid ' + THEME.gold, 'box-shadow': 'none', 'text-shadow': 'none', 'font-weight': '700' },
    hover: { 'background-color': THEME.btnHoverBg, color: THEME.btnHoverText, border: '1px solid ' + THEME.goldText, 'box-shadow': '0 0 10px ' + THEME.goldGlow }
  };
  function applyStyle(el, st) { Object.keys(st).forEach(k => el.style.setProperty(k, st[k], 'important')); }
  function styleBtn(b) {
    if (!b.dataset.uiFs) b.dataset.uiFs = String(parseFloat(getComputedStyle(b).fontSize) || 11);   // the game's font size, read before changing it
    b.style.setProperty('font-size', (parseFloat(b.dataset.uiFs) + 1) + 'px', 'important');
    applyStyle(b, b.matches(':hover') ? BTN.hover : BTN.base);
    if (!b.dataset.uiBtn) {
      b.dataset.uiBtn = '1';
      b.addEventListener('mouseenter', () => { if (b.dataset.uiBtn === '1') applyStyle(b, BTN.hover); });
      b.addEventListener('mouseleave', () => { if (b.dataset.uiBtn === '1') applyStyle(b, BTN.base); });
    }
  }
  function unstyleBtn(b) {
    if (!b.dataset.uiBtn) return;
    Object.keys(BTN.base).forEach(k => b.style.removeProperty(k));
    b.style.removeProperty('font-size');
    b.dataset.uiBtn = '0';
  }
  // A skill can be levelled when the commander's experience in the header, "current/needed", exceeds the needed amount and the skill is not maxed.
  function canLevel(btn) {
    const content = btn.closest('.ui-accordion-content'), h = content && content.previousElementSibling;
    if (!h || btn.disabled || /Deceased/.test(h.textContent)) return false;
    const cells = [...h.querySelectorAll('td')].map(td => td.textContent.replace(/\s+/g, '').trim());
    const m = (cells[4] || '').replace(/,/g, '').match(/^(\d+)\/(\d+)$/);
    if (!(m && +m[2] < +m[1])) return false;
    const cell = btn.closest('td'), bar = cell && cell.querySelector('.skillBarTxt'), sk = bar && bar.textContent.replace(/\s+/g, '').match(/^(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/);
    return !sk || +sk[1] < +sk[2];
  }
  module({
    id: 'commanderButtons', label: 'Gold Commander Buttons', always: true, fast: true,
    run(on) {
      if (!onCommandersPage()) return;
      // Promote: the button in the row of each unit's name box in Create New Commander (outside the commanders' accordion panels)
      document.querySelectorAll('input[name="CommanderName"]').forEach(input => {
        if (input.closest('.ui-accordion-content')) return;
        const tr = input.closest('tr'), btn = tr && tr.querySelector('.upgradeSubmit, input[type="submit"]');
        if (!btn) return;
        if (on) styleBtn(btn); else unstyleBtn(btn);
      });
      document.querySelectorAll('.ui-accordion-content input.upgradeSubmit').forEach(b => {
        if (!/^\s*Level Up\s*$/i.test(b.value)) return;
        if (on && canLevel(b)) styleBtn(b); else unstyleBtn(b);
      });
    }
  });

  // ---------- Max Quantity Checkbox (trade pages: city Trade Orders and Hub Orders) ----------
  // A white checkbox (tooltip "Max") right after each consignment row's quantity box. Ticked, the box is filled with the city's stock of that item,
  // read from the item tree on the left (<ins title="Name (stock)">); unticked, the quantity is left as it is.
  function stockOf(name) {
    const want = name.trim().toLowerCase();
    // the name must match exactly, and a plain item (an li that is a leaf of the tree) wins over a category of the same name: Chainmail (10303) is the category
    // holding every crafted chainmail, Chainmail (3852) inside it is the plain item (user's rule, 29 Nov)
    const nodes = document.querySelectorAll('#tree [title], #tree a');
    let folder = null;
    for (const n of nodes) {
      const t = (n.getAttribute('title') || n.textContent || '').replace(/\s+/g, ' ').trim();
      const m = /^(.*?)\s*\(([\d,]+)\)$/.exec(t);
      if (!m || m[1].trim().toLowerCase() !== want) continue;
      const v = Number(m[2].replace(/,/g, ''));
      const li = n.closest('li');
      if (li && !li.classList.contains('jstree-leaf') && li.querySelector('ul')) { if (folder === null) folder = v; continue; }
      return v;
    }
    return folder;
  }
  function setQuantity(input, v) {
    if (input.value === String(v)) return;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, String(v));
    ['input', 'change', 'blur'].forEach(ev => input.dispatchEvent(new Event(ev, { bubbles: true })));   // the game's own onblur recounts the caravans
    try { window.dt.trade.getVanTots(); } catch (e) { /* DurcTools not present */ }
  }
  // look of the Max checkbox: thin gold edge, black inside, gold tick
  const maxStyle = document.createElement('style');
  maxStyle.textContent = 'input.illy-max-cb{-webkit-appearance:none !important;appearance:none !important;width:14px !important;height:14px !important;margin:0 !important;padding:0 !important;vertical-align:middle;cursor:pointer;background:#0b0b0b !important;border:1px solid ' + THEME.gold + ' !important;border-radius:2px !important;box-sizing:border-box !important}' +
    'input.illy-max-cb:hover{border-color:' + THEME.goldText + ' !important;box-shadow:0 0 6px ' + THEME.goldGlow + ' !important}' +
    'input.illy-max-cb:checked{background:#0b0b0b url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 14 14%22%3E%3Cpath d=%22M3 7.5l2.6 2.6L11 4.4%22 fill=%22none%22 stroke=%22%23f0cf80%22 stroke-width=%221.8%22/%3E%3C/svg%3E") center/100% 100% no-repeat !important}';
  addStyle(maxStyle);
  // items kept back when Max is ticked: the quantity is the stock minus this many (user's list, 29 Nov: chainmail, saddles, leather armour, horses, spears, books);
  // the name is the consignment row's name in lower case, singular and plural both listed
  const MAX_RESERVE = 1000;
  const MAX_RESERVE_ITEMS = ['chainmail', 'chain mail', 'saddle', 'saddles', 'leather armour', 'leather armours', 'horse', 'horses', 'spear', 'spears', 'book', 'books'];
  module({
    id: 'tradeMax', label: 'Max Quantity Checkbox', always: true, fast: true,
    run() {
      document.querySelectorAll('table#consignment tr[id^="cons"]').forEach(tr => {
        const q = tr.querySelector('input[name="Quantity"]');
        if (!q) return;
        let box = tr.querySelector('.illy-max');
        if (!box) {
          const wrap = document.createElement('label');
          wrap.className = 'illy-max';
          wrap.title = 'Max: fill the quantity with everything this city has';
          wrap.style.cssText = 'display:inline-block;margin-left:6px;vertical-align:middle;cursor:pointer';
          wrap.innerHTML = '<input type="checkbox" class="illy-max-cb">';
          q.parentNode.style.whiteSpace = 'nowrap';                  // keep the box and the checkbox on one line
          q.parentNode.insertBefore(wrap, q.nextSibling);            // right after the quantity box
          box = wrap;
        }
        const cb = box.querySelector('input');
        if (!cb.checked) return;
        const nameCell = tr.querySelector('td.left');
        const stock = nameCell ? stockOf(nameCell.textContent) : null;
        const nm = (nameCell ? nameCell.textContent : '').replace(/\s+/g, ' ').trim().toLowerCase();
        if (stock !== null) setQuantity(q, MAX_RESERVE_ITEMS.includes(nm) ? Math.max(0, stock - MAX_RESERVE) : stock);
      });
    }
  });

  // ---------- Gold Tree Arrows (trade pages: the double arrow beside the items that have no picture of their own) ----------
  // The icon is <ins class="jstree-icon jstree-themeicon">; items with a real picture carry more classes, so only the exact class pair is matched.
  // The brown arrow is replaced by a gold double chevron drawn in SVG.
  const arrowStyle = document.createElement('style');
  arrowStyle.textContent = '#tree ins[class="jstree-icon jstree-themeicon"]{background:url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 16 16%22%3E%3Cpath d=%22M2 3l5 5-5 5M8 3l5 5-5 5%22 fill=%22none%22 stroke=%22%23d4a84b%22 stroke-width=%222.2%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22/%3E%3C/svg%3E") center/14px 14px no-repeat !important}' +
    // selected and hovered items of the trade item list (jstree-clicked and jstree-hovered; the game's pale blue #beebff fill): black with gold text, in the same style sheet so it is right from the first frame
    'html body #tree a.jstree-clicked,html body #tree a.jstree-clicked *,html body #tree a.jstree-hovered,html body #tree a.jstree-hovered *{background:' + THEME.black + ' !important;background-image:none !important;color:' + THEME.goldText + ' !important}' +
    // the To City / To Player suggestion list (ul.ui-autocomplete, added to the body; its rows are li.ui-menu-item > a): the highlighted row black with gold text instead of the game's white fill, from the first frame
    'html body ul.ui-autocomplete li a:hover,html body ul.ui-autocomplete li a.ui-state-hover,html body ul.ui-autocomplete li a.ui-state-focus,html body ul.ui-autocomplete li a.ui-state-active{background:' + THEME.black + ' !important;background-image:none !important;border-color:' + THEME.black + ' !important;color:' + THEME.goldText + ' !important}';
  addStyle(arrowStyle);

  // ---------- Gold Selected Tab (the open tab of any tab bar: a.selected such as Orders on the trade pages, and div.sideTab.selected such as Alliance Chat, Global Chat, Friends, Next Events) ----------
  const tabStyle = document.createElement('style');
  tabStyle.textContent = 'a.selected[href^="#/"],.sideTab.selected{color:' + THEME.goldText + ' !important;font-weight:700 !important;text-shadow:0 0 6px rgba(0,0,0,.8) !important}';
  addStyle(tabStyle);
  // The game's stylesheet sets the link colour with a rule that beats a normal !important one, so the colour is also set on each element (as for the commander names).
  // Buttons beside a text box (user, 30 Nov, general rule: "some of our black buttons are too big in some cases", e.g. Go on the World Map). A game submit or plain button whose row holds a
  // text box (within 250 px, in the button's parent or up to two levels above) is made as high as that box when it is taller; it is never made taller. Skipped: the buttons that
  // the army, commander and order modules size, the Find and floated Send buttons (own rules), the Send of the order page, and our own panels.
  const TEXT_BOX = 'input[type="text"],input[type="number"],input[type="password"],input[type="search"],input:not([type])';
  if (THEME.matchInputHeight) module({
    id: 'matchInputHeight', label: 'Button Height Beside Text Box', always: true, fast: true,
    run() {
      document.querySelectorAll('input[type="submit"],input[type="button"]').forEach(b => {
        if (b.matches(OWN_SIZED) || b.matches('#findPlayerSubmit,[style*="float: right"]') || b.closest('#dsh-panel')) return;
        if (/Military\/Orders/i.test(location.hash) && /^\s*Send\s*$/i.test(b.value)) return;
        const br = b.getBoundingClientRect();
        if (!br.height) return;
        let best = 250, boxH = 0, boxEl = null, c = b.parentElement;
        for (let up = 0; up < 3 && c && !boxH; up++, c = c.parentElement) {
          c.querySelectorAll(TEXT_BOX).forEach(t => {
            const r = t.getBoundingClientRect();
            if (!r.height || r.top > br.bottom || r.bottom < br.top) return;   // not on the button's row
            const d = Math.abs(r.right - br.left);
            if (d < best) { best = d; boxH = Math.round(r.height); boxEl = t; }
          });
        }
        if (boxH < 12 || boxH >= br.height - 1) return;   // no box on the row, or the button is not taller than it
        if (b.dataset.uiMh === String(boxH)) return;
        b.style.setProperty('box-sizing', 'border-box', 'important');
        b.style.setProperty('height', boxH + 'px', 'important');
        b.style.setProperty('padding-top', '0', 'important');
        b.style.setProperty('padding-bottom', '0', 'important');
        b.style.setProperty('line-height', '1', 'important');
        // centre the button on the box: the shift is measured after the new height is in place, and is skipped when it would push the button out of a clipping parent
        const tr = boxEl.getBoundingClientRect(), br2 = b.getBoundingClientRect();
        const dy = Math.round((tr.top + tr.height / 2) - (br2.top + br2.height / 2));
        if (dy && Math.abs(dy) <= 10) {
          const pr = b.parentElement.getBoundingClientRect(), clips = getComputedStyle(b.parentElement).overflow !== 'visible';
          if (!clips || (br2.top + dy >= pr.top && br2.bottom + dy <= pr.bottom)) b.style.setProperty('transform', 'translateY(' + dy + 'px)', 'important');
        }
        b.dataset.uiMh = String(boxH);
      });
    }
  });
  // Red picture buttons (user, 30 Nov: "every red picture button in the game"): the game draws some <button> elements (Top 20 on Player > Rankings, found with a scan of the
  // computed background images) with the picture https://assets.illyriad.net/img/buttons/regular_off_rev.png; any button whose picture is in /img/buttons/regular is marked
  // data-ui-red, and a style rule makes it black with a thin gold edge like the other buttons (the silver bevel is part of the picture, which is switched off).
  module({
    id: 'redButtons', label: 'Black And Gold Picture Buttons', always: true, fast: true,
    run() {
      document.querySelectorAll('button:not([data-ui-red])').forEach(b => {
        if (/\/img\/buttons\/regular/i.test(getComputedStyle(b).backgroundImage)) b.setAttribute('data-ui-red', '1');
      });
    }
  });
  module({
    id: 'selectedTab', label: 'Gold Selected Tab', always: true, fast: true,
    run() {
      document.querySelectorAll('a.selected[href^="#/"], .sideTab.selected').forEach(a => {
        a.dataset.uiTab = '1';
        a.style.setProperty('color', THEME.goldText, 'important');
      });
      document.querySelectorAll('[data-ui-tab="1"]:not(.selected)').forEach(a => { a.style.removeProperty('color'); delete a.dataset.uiTab; });
    }
  });

  // ---------- Gold City Arrows (the round arrows that step to the next and previous city: span.ui-icon.nextTown and span.prevTown) ----------
  // jQuery UI draws these from a sprite, so each is replaced by a gold circled arrow drawn in SVG.
  const townArrow = dir => 'url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 16 16%22%3E%3Ccircle cx=%228%22 cy=%228%22 r=%226.6%22 fill=%22%230b0b0b%22 stroke=%22%23d4a84b%22 stroke-width=%221.3%22/%3E%3Cpath d=%22' + (dir === 'e' ? 'M4.5 8h6M8 5l3 3-3 3' : 'M11.5 8h-6M8 5L5 8l3 3') + '%22 fill=%22none%22 stroke=%22%23f0cf80%22 stroke-width=%221.5%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22/%3E%3C/svg%3E") center/16px 16px no-repeat !important';
  const townStyle = document.createElement('style');
  townStyle.textContent = '.ui-icon.nextTown{background:' + townArrow('e') + '}.ui-icon.prevTown{background:' + townArrow('w') + '}' +
    '.ui-icon.nextTown:hover,.ui-icon.prevTown:hover{filter:drop-shadow(0 0 3px ' + THEME.goldGlow + ') brightness(1.2)}';
  addStyle(townStyle);

  // ---------- Gold City Dropdown Arrow (img#cityDropDown, class "cityArrow Up" or "cityArrow Down") ----------
  // It is an <img>, so its picture is swapped with CSS content: a gold triangle, pointing down when the list is closed (Up) and up when it is open (Down).
  const dropArrow = up => 'url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2214%22 height=%2214%22 viewBox=%220 0 14 14%22%3E%3Cpath d=%22' + (up ? 'M2 4.5h10L7 10z' : 'M2 9.5h10L7 4z') + '%22 fill=%22%23d4a84b%22 stroke=%22%23f0cf80%22 stroke-width=%221%22 stroke-linejoin=%22round%22/%3E%3C/svg%3E")';
  const dropStyle = document.createElement('style');
  dropStyle.textContent = 'img#cityDropDown{content:' + dropArrow(true) + ' !important}img#cityDropDown.Down{content:' + dropArrow(false) + ' !important}' +
    'img#cityDropDown:hover{filter:drop-shadow(0 0 3px ' + THEME.goldGlow + ') brightness(1.2)}';
  addStyle(dropStyle);

  // ---------- Black and Gold Page Theme (style sheet only: it is in place before the first paint, so the game's parchment look never shows) ----------
  // Selectors come from the game's native look (Mail page, 26 Nov): td#contentTD (page body), div.smallBorder and #DockedChat/#DockedFriends (side boxes), div.topBar and
  // div#advRes (resource bars), .ui-widget-content (panels), tr.middle (list rows), div.sideTab (side tabs), inputs. The game paints most of these with picture files
  // (paper2.jpg, header_banner5.jpg), so the picture is set to none and a colour put instead. Text colours use `html body <tag>` so a plain tag rule of the game loses
  // while its class colours (red names, green numbers) still win.
  if (THEME.pageTheme) {
    const T = THEME, panel = T.panelBg, edge = T.pageEdge;
    const bgOf = (sel, col) => sel + '{background-color:' + col + ' !important;background-image:none !important}';
    const css = [
      'html,body{background-color:' + T.pageBg + ' !important}',
      bgOf('td#contentTD', T.contentBg || T.panelBg),
      bgOf('div.smallBorder,div#DockedChat,div#DockedFriends', panel),
      'div.smallBorder,div#DockedChat,div#DockedFriends{border:2px solid ' + edge + ' !important;border-image:none !important}',
      bgOf('div.topBar,div#advRes', T.panelBg2),
      'td#contentTD{border-color:' + edge + ' !important;border-image:none !important}',
      'div.topBar,div#advRes{border:1px solid ' + T.barEdge + ' !important;border-image:none !important;outline:0 !important;box-shadow:none !important}',
      'div.topBar *,div#advRes *{border-color:' + T.barEdge + ' !important;border-image:none !important}',
      bgOf('.ui-widget-content', panel),
      '.ui-widget-content{border-color:' + edge + ' !important;color:' + T.pageText + ' !important}',
      'tr.middle,div.diploNap,div.diploAlliance,tr.online,tr.offline{background-color:' + T.rowBase + ' !important}',
      'tr.middle.odd{background-color:' + T.rowAlt + ' !important}',
      bgOf('div.sideTab,label.ui-button.ui-widget.ui-state-default,div.headLinks', T.panelBg2),
      'label.ui-button.ui-widget.ui-state-default{border-color:' + edge + ' !important}',
      'input[type="text"],input[type="password"],input:not([type]),textarea,select{background-color:' + T.panelBg2 + ' !important;color:' + T.pageText + ' !important;border-color:' + edge + ' !important}',
      // text: a plain tag rule or a dim class colour of the game is replaced; an element whose class or inline style names a colour keeps its own (red, green, good, bad ...)
      ':where(html body :is(td,th,p,li,label,span,div,b,i,strong,em):not([style*="color"]):not([class*="red" i]):not([class*="green" i]):not([class*="neg" i]):not([class*="pos" i]):not([class*="warn" i]):not([class*="error" i]):not([class*="good" i]):not([class*="bad" i]):not([class*="gold" i]):not([class*="progTime"])){color:' + T.pageText + ' !important}',
      // only the big page headings (h1, h2: Unassigned Units, Defensive Summary) are gold; table headers, small headings and accordion headers are the neutral light gray
      ':where(html body :is(th,h3,h4)){color:' + T.pageHead + ' !important}',
      // accordion headers (the army bars) are gold pictures: black bar, gold text
      'html body .ui-accordion-header{background-image:none !important;background-color:#0b0b0b !important;border-color:' + T.gold + ' !important}',
      'html body .ui-accordion-header,html body .ui-accordion-header a,html body .ui-accordion-header *{color:' + T.goldText + ' !important}',
      ':where(html body :is(h1,h2)){color:' + T.pageTitle + ' !important}',
      ':where(html body :is(div.sideTab.selected,div.headLinks b,label.ui-state-active,label.ui-state-active span)){color:' + T.pageHead + ' !important}',
      ':where(html body a,html body a:visited){color:' + T.pageLink + ' !important}',
      ':where(html body :is(td,li,div.chatLine,div#DockedChat,div#DockedFriends) a){color:' + T.pageRowLink + ' !important}',
      bgOf('label.ui-state-active,label.ui-state-hover,label.ui-state-focus', T.rowBase),
      'html body input[type="text"]#superSearch{background-color:' + T.panelBg2 + ' !important;color:' + T.pageText + ' !important}',
      // chat and friends: names by kind (classes read from the page on 26 Nov: span.name, nameYou, nameFriend, nameSystem inside div.diploAlliance, diploNap, diploWar rows)
      'span.name{color:' + T.pageName + ' !important}',
      'div.diploAlliance span.name{color:' + T.allianceMember + ' !important}',
      'div.diploWar span.name{color:' + T.allianceWar + ' !important}',
      'span.name.nameFriend{color:' + T.friendName + ' !important}',
      'span.name.nameYou{color:' + T.selfName + ' !important}',
      'span.name.nameSystem{color:' + T.systemName + ' !important}',
      '#DockedChat [class*="highlight" i]{background-color:' + T.chatHighlight + ' !important;background-image:none !important}',
      // the selected tab (jQuery UI buttonset label) and its inner span were painted white: dark background, gold text
      'label.ui-state-active,label.ui-state-active *,.ui-state-active.ui-button,.ui-tabs-selected,.ui-tabs-active{background-color:' + T.rowBase + ' !important;background-image:none !important;color:' + T.pageHead + ' !important}',
      // chat lines of players with no alliance label were tan (rgba 231,217,168,.5): the same dark gray as the others
      'div.globalChat > div:not(.diploNap):not(.diploAlliance):not(.diploWar):not(.diploConfed){background-color:' + T.rowAlt + ' !important;background-image:none !important}',
      // Notifications box (div#Notifications): its unclassed rows were tan (rgba 231,217,168,.5): the same dark gray as the chat rows
      'div#Notifications > div:not([class]){background-color:' + T.rowAlt + ' !important;background-image:none !important}',
      // the number badges above the icons (div.indBuild, indMilitary, indTrade, indMagic, indCommunication on picture buttons): black text, as their pictures are light
      'div.indBuild,div.indBuild *,div.indMilitary,div.indMilitary *,div.indTrade,div.indTrade *,div.indMagic,div.indMagic *,div.indCommunication,div.indCommunication *{color:#000 !important}',
      // the banner picture (the wood, on the body element) in gray: blended with the dark page colour by luminosity, so the logo stays and the brown goes
      'body{background-blend-mode:luminosity !important}',
      // the city name box in the top bar (an unclassed white div)
      'div.topBar div:not([class]):not([id]){background-color:' + T.cityDropBg + ' !important;border-color:' + edge + ' !important;color:' + T.pageText + ' !important}',
      // the selected tab of the Mail page (a.selected: white paper picture and sand colour) and the round banner icons
      'a.selected{background-color:' + T.rowBase + ' !important;background-image:none !important;color:' + T.pageHead + ' !important}',
      T.iconGray ? 'img.icon{filter:grayscale(1) brightness(1.15) !important}' : '',
      'img.icon{clip-path:circle(50% at 50% 50%) !important}',
      T.iconRing ? 'img.icon:not(.faceIcon){border-radius:50% !important;outline:' + (T.iconRingPx - (T.iconEdge ? T.iconEdgePx : 0)) + 'px ' + T.iconRingStyle + ' ' + T.iconRing + ' !important;outline-offset:-' + T.iconRingPx + 'px !important' + (T.iconEdge ? ';box-sizing:border-box !important;border:' + T.iconEdgePx + 'px solid ' + T.iconEdge + ' !important' : '') + '}' : '',
      // the wood frame of the main panel: div.largeBorder has a 34 px ridge border drawn from a picture (borderclasps3.png, with the clasps); the picture goes and the same
      // width stays a flat dark band, so the page layout does not move
      'div.largeBorder,div.mediumBorder{border-image:none !important;border-style:solid !important;border-color:' + edge + ' !important}',
      // scrollbars (every scrolling box: page, chat, friends, lists)
      '*{scrollbar-color:' + T.scrollThumb + ' ' + T.scrollTrack + ' !important}',
      // Military pages: the group frames are fieldsets with a brown border and a legend in dark brown
      'fieldset{border-style:solid !important;border-color:' + T.frameEdge + ' !important;border-image:none !important;background-color:transparent !important}',
      // the World Map's option boxes (Graphics, Labels, Borders): a gold frame instead of the black one (user, 1 Dec)
      T.mapBoxEdge ? 'html body #mapOptions fieldset{border-color:' + T.mapBoxEdge + ' !important;border-width:1px !important}' : '',
      'td#contentTD table,td#contentTD td,td#contentTD th,td#contentTD tr{border-color:' + T.frameEdge + ' !important}',
      // tables in the page body (Military overview, armies, lists): every row dark, alternating; a cell never carries its own tan or paper colour
      'td#contentTD table tr:nth-child(odd){background-color:' + T.rowBase + ' !important;background-image:none !important}',
      'td#contentTD table tr:nth-child(even){background-color:' + T.rowAlt + ' !important;background-image:none !important}',
      'td#contentTD table td,td#contentTD table th{background-color:transparent !important;background-image:none !important}',
      'fieldset > legend,fieldset > legend *{color:' + T.pageText + ' !important}',
      // every game button (input type submit or button: Compose New, Delete, Disband, Send ...) black with gold text and a thin gold edge, as on the army page; only colours,
      // the picture and an inset edge are set, so no size, font or position changes. The army page buttons and the commander buttons keep their own styles (more specific).
      'input[type="submit"],input[type="button"]{background-image:none !important;background-color:#0b0b0b !important;color:' + T.goldText + ' !important;box-shadow:inset 0 0 0 1px ' + T.gold + ' !important;text-shadow:none !important}',
      'button[data-ui-red]{background-image:none !important;background-color:#0b0b0b !important;color:' + T.goldText + ' !important;border:0 !important;box-shadow:inset 0 0 0 1px ' + T.gold + ' !important;text-shadow:none !important}',
      'button[data-ui-red]:hover{background-color:#241d0c !important;color:' + T.btnHoverText + ' !important}',
      'input[type="submit"]:hover,input[type="button"]:hover{background-color:#241d0c !important;color:' + T.btnHoverText + ' !important}',
      // Player Search: the Find button (input.short#findPlayerSubmit, 30 px high with padding 3px 6px 1px) is shortened to THEME.findButtonHeight
      // Search For Player (Rankings): the content column td#contentTD is #202021 (lighter than the page edge #1c1c1c) and shows through behind the heading and the row div of the search field; those two get THEME.playerSearchBg
      (T.playerSearchBg ? '#MainContentDiv > *:has(+ div > span > #finderPlayerName),#MainContentDiv > div:has(> span > #finderPlayerName){background-color:' + T.playerSearchBg + ' !important}' : ''),
      (T.sendButtonHeight ? 'input.short[value="Send"][style*="float: right"]{box-sizing:border-box !important;height:' + T.sendButtonHeight + 'px !important;padding-top:0 !important;padding-bottom:0 !important;line-height:1 !important;margin-top:' + T.sendButtonTop + 'px !important}' : ''),
      (T.findButtonHeight ? 'input#findPlayerSubmit{box-sizing:border-box !important;height:' + T.findButtonHeight + 'px !important;padding-top:0 !important;padding-bottom:0 !important;line-height:1 !important;vertical-align:top !important}' : ''),
      // Research page (chain read 28 Nov: ul.image-grid > li.nextResearch > div.resPopup > span.ui-widget-header, with classes such as notavailable): the name sits in a coloured bar from the game's pictures (green, gray, olive), recoloured to the theme below;
      // the Research button (input.researchSubmit) is black with white text
      // the three bars (classes read 28 Nov): .available (game picture researchavailhdr.png, green), .notavailable (researchnotavailhdr.png, gray), and the plain bar (header_banner5.jpg, the olive of a completed research)
      'html body ul.image-grid span.ui-widget-header.available{background-image:none !important;background-color:#967d3c !important;color:#d6d6d6 !important;text-shadow:0 1px 2px #000 !important}',
      'html body ul.image-grid span.ui-widget-header.notavailable{background-image:none !important;background-color:#3a3a3a !important;color:#d6d6d6 !important}',
      'html body ul.image-grid span.ui-widget-header:not(.available):not(.notavailable){background-image:none !important;background-color:#5a4f2e !important;color:#f0e6c8 !important}',
      'html body input.researchSubmit{color:#fff !important;transform:translateY(2px) !important}',   // 2 px down: it overlapped the bar above (transform, so the box layout does not move)
      // Banner headers that keep the game's gold picture (read 29 Nov on Prestige > Medallist: an unclassed div with inline background-image header_banner5.jpg inside div.smallBorder, the medal names):
      // set like the completed Research bar, dark olive-gold with a light name; the attribute test also covers other pages that use the same banner
      'html body div[style*="header_banner5"]{background-image:none !important;background-color:#5a4f2e !important;color:#f0e6c8 !important}',
      // Time to Dest on the Orders page (read 28 Nov: td.redB inside tr.middle, text rgb(34,20,2), the game's dark brown): the text rule skips classes with "red" in them, so the brown stayed on the dark row; it is white (user, 28 Nov; first the theme red)
      'html body td.redB,html body td.greenB{color:#fff !important}',   // the game picks the class by the trip (redB on one army, greenB on another; both dark brown); other colour classes of this kind would need adding here
      // Army page, division tabs (chain read 28 Nov: #ArmiesAccordian div.ui-tabs > ul.ui-tabs-nav.ui-widget-header with the game's gold banner picture header_banner5.jpg > li.ui-state-default (.ui-tabs-selected on the open one) > a):
      // a black bar, black tabs with light gray names (white stood out too much), the open tab a little lighter
      'html body #ArmiesAccordian ul.ui-tabs-nav{background-image:none !important;background-color:#000 !important;border-color:#000 !important}',
      'html body #ArmiesAccordian ul.ui-tabs-nav li{background-image:none !important;background-color:#000 !important}',
      'html body #ArmiesAccordian ul.ui-tabs-nav li.ui-tabs-selected{background-color:#2a2a2b !important}',
      'html body #ArmiesAccordian ul.ui-tabs-nav li a{color:#d6d6d6 !important}',
      // the game's tooltip box (wz_tooltip: div#WzTtDiV > div#WzBoDy > div.popup, the parchment scroll of the Map pop-ups and of the player menu on a chat name): the parchment picture is replaced by a dark gray box
      // and the text is light from the first frame, on every page; the boxes inside stay see-through, the number boxes and Send buttons stay black with light text
      '#WzTtDiV,#WzTtDiV *{color:' + T.pageText + ' !important;-webkit-text-fill-color:' + T.pageText + ' !important;text-shadow:none !important;background-image:none !important}',
      '#WzTtDiV *{background-color:transparent !important}',
      '#WzTtDiV{background-color:#2a2a2b !important;border:1px solid #3a3a3a !important;border-radius:8px !important}',
      '#WzTtDiV input,#WzTtDiV button,#WzTtDiV select{background-color:#000 !important}',
      '#WzTtDiV input[type="submit"],#WzTtDiV input[type="button"],#WzTtDiV button{color:' + T.goldText + ' !important;-webkit-text-fill-color:' + T.goldText + ' !important;font-weight:700 !important}',
      // the coordinate numbers along the map's edges are drawn into canvas#mapCoords in a dark colour (no text colour reaches a canvas): the picture is inverted, so dark gray becomes light gray
      'canvas#mapCoords{filter:invert(1) brightness(.85) !important}',
      // dropdown boxes in the page body (the Trade hub list ...): a thin light gray outline, so the box can be told from the page on a phone
      'td#contentTD select{border:1px solid ' + T.pageHead + ' !important;border-radius:3px !important}',
      // city dropdown
      'div.cityMenu{background-color:' + T.cityDropBg + ' !important}',
      // the dropdown (div#citiesMenu, z-index 20) lay under the Research tiles (li.nextResearch, position relative, z-index 30, both in the page's top layer; read 28 Nov), so the tiles drew over the list: raised above them
      'html body div#citiesMenu{z-index:100 !important}',
      'div.cityMenu:not(.selected) > div:first-child{color:' + T.pageText + ' !important}',
      // the active city's row (the game's own div.cityMenu.selected, the same row that gets the gold name): near black, gold text, 2 px gold inset border, thicker gold bar at the left and a soft glow.
      // A style sheet rule, so the box is there with the gold name from the first frame; it was a script module in 0.13.71 and showed a moment after the name (THEME.activeCityBox, desktop only)
      T.activeCityBox ? 'html body div.cityMenu.selected{background-color:#050505 !important;background-image:none !important;box-shadow:inset 0 0 0 2px ' + T.gold + ',inset 8px 0 0 ' + T.gold + ',0 0 8px ' + T.goldGlow + ' !important}html body div.cityMenu.selected *:not(img){color:' + T.goldText + ' !important}' : '',
      // phone only: the font of the selected city in bright gold, bold (no fill on the row)
      'html body div.cityMenu.selected > div:nth-of-type(1),html body div.cityMenu.selected > div:nth-of-type(1) *{color:#ffd633 !important;-webkit-text-fill-color:#ffd633 !important;font-weight:700 !important}'
    ].join(' ');
    const mapFlag = () => document.documentElement.toggleAttribute('data-ui-map', /World\/Map/i.test(location.hash + location.pathname));
    mapFlag(); window.addEventListener('hashchange', mapFlag);
    const pageStyle = document.createElement('style');
    pageStyle.textContent = css;
    addStyle(pageStyle);
  }

  // ---------- Light Resource Numbers (the game colours the gains and losses in the resource bars dark green and dark red, made for its parchment) ----------
  // Only elements whose own colour is dark are changed, to the same hue at a high lightness, so green stays green and red stays red. Scope: the two resource bars.
  function hslLight(rgb) {
    const m = rgb.match(/[\d.]+/g); if (!m || m.length < 3) return null;
    const r = +m[0] / 255, g = +m[1] / 255, b = +m[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if ((mx + mn) / 2 >= 0.5) return null;                       // already light
    let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
    let s = d ? d / (1 - Math.abs(mx + mn - 1)) : 0; if (s > 0.25) s = Math.max(s, 0.9);
    const l = 0.66, c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), k = l - c / 2;
    const [r1, g1, b1] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return 'rgb(' + [r1 + k, g1 + k, b1 + k].map(v => Math.round(v * 255)).join(',') + ')';
  }
  if (THEME.pageTheme) module({
    id: 'resourceText', label: 'Light Resource Numbers', always: true, fast: true,
    run() {
      document.querySelectorAll('.topBar *, #advRes *').forEach(e => {
        if (!e.firstChild || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return;
        if (e.dataset.uiLit) e.style.removeProperty('color');   // read the game's colour again (it may have changed from green to red)
        if (e.closest('td.resFull')) { e.style.setProperty('color', THEME.fullText, 'important'); e.dataset.uiLit = '1'; return; }   // store at its maximum: maroon red (the game marks the cell with resFull)
        const light = hslLight(getComputedStyle(e).color);
        if (light) { e.style.setProperty('color', light, 'important'); e.dataset.uiLit = '1'; } else if (e.dataset.uiLit) delete e.dataset.uiLit;
      });
      // Inventory page (28 Nov, user): the gains under Currency, Stored Resources and the Resources table are the game's dark green on the dark page; same light green as the bars.
      // Only a dark text with a strong green or red tint is changed (black text and parchment text stay), and only on that page.
      if (/Inventory/i.test(location.hash + location.pathname)) {
        // the green of the bar gains, copied from a lit green number of the bars so the two match exactly (the page's own dark green has a slightly different hue)
        let barGreen = null;
        document.querySelectorAll('.topBar [data-ui-lit], #advRes [data-ui-lit]').forEach(x => { if (barGreen) return; const c = x.style.color.match(/[\d.]+/g); if (c && +c[1] > +c[0] + 60 && +c[1] > +c[2] + 60) barGreen = x.style.color; });
        document.querySelectorAll('td#contentTD *').forEach(e => {
        if (!e.firstChild || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return;
        if (e.dataset.uiLit) e.style.removeProperty('color');
        const col = getComputedStyle(e).color, m = col.match(/[\d.]+/g);
        if (!m || m.length < 3) return;
        const r = +m[0], g = +m[1], b = +m[2], mx = Math.max(r, g, b);
        const isGreen = g === mx && g - Math.max(r, b) > 25, tint = isGreen || (r === mx && r - Math.max(g, b) > 40);   // green or red clearly above the other channels
        const light = tint ? (isGreen && barGreen && hslLight(col) ? barGreen : hslLight(col)) : null;
        if (light) { e.style.setProperty('color', light, 'important'); e.dataset.uiLit = '1'; } else if (e.dataset.uiLit) delete e.dataset.uiLit;
        });
      }
    }
  });

  // ---------- Button Text Size (every game button's text a little larger; the box itself is not changed) ----------
  // The game's size differs per kind of button (Arial 10.7 px on the medium ones), so the size is read from the button and raised by THEME.buttonFontExtraPt (1 pt = 1.333 px).
  // A button that the army, commander, order or chat modules size on their own is skipped.
  const OWN_SIZED = 'input.upgradeSubmit,input.renameDivisionSubmit,input.renameArmySubmit,input.deleteArmySubmit,input.appointCommanderSubmit,input.assignUnitsSubmit,input.createDivisionSubmit,input.formArmySubmit,input[name="recallTroops"],input[type="submit"].short[value="Return"],input[data-ui-btn],input[data-ui-size]';
  if (THEME.pageTheme && THEME.buttonFontExtraPt) module({
    id: 'buttonFont', label: 'Button Text Size', always: true, fast: true,
    run() {
      document.querySelectorAll('input[type="submit"],input[type="button"]').forEach(b => {
        if (b.matches(OWN_SIZED)) return;
        const cur = parseFloat(getComputedStyle(b).fontSize);
        if (!cur) return;
        if (!(b.dataset.uiFs && Math.abs(cur - Number(b.dataset.uiFs)) < 0.05)) {   // not raised yet
          const next = cur + THEME.buttonFontExtraPt * 4 / 3;
          b.style.setProperty('font-size', next.toFixed(2) + 'px', 'important');
          b.dataset.uiFs = next.toFixed(2);
        }
        fitButtonText(b);
      });
    }
  });
  // The larger text can be wider than a button whose width the game fixed (the Return To Your Account button was cut to "Return To Your Accoun", user, 30 Nov): once
  // per button, when it is on screen, the text is measured and the button is widened to hold it.
  const FIT_CTX = document.createElement('canvas').getContext('2d');
  function fitButtonText(b) {
    if (b.dataset.uiFit || !b.offsetWidth) return;   // done already, or not on screen yet
    const cs = getComputedStyle(b);
    FIT_CTX.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    const txt = cs.textTransform === 'uppercase' ? String(b.value || '').toUpperCase() : String(b.value || '');
    const need = Math.ceil(FIT_CTX.measureText(txt).width + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + 6);
    if (need > b.offsetWidth) { b.style.setProperty('box-sizing', 'border-box', 'important'); b.style.setProperty('width', need + 'px', 'important'); }
    b.dataset.uiFit = '1';
  }

  // ---------- Clean Graphs (the Flotr graphs, e.g. Occupation Time and Combats: <canvas class="flotr-overlay">) ----------
  // The grid lines are drawn into the graph's own picture, so they cannot be hidden afterwards. Flotr.draw(element, data, options) is wrapped instead:
  // every graph drawn after this script has loaded gets its grid lines and outline switched off. A graph that is already on screen changes the next
  // time the page draws it (open another page and come back, or reload). The axis labels and titles are HTML, so a style lightens them.
  const chartStyle = document.createElement('style');
  chartStyle.textContent = 'div[id$="Graph"] canvas:not(.flotr-overlay),canvas.flotr-canvas{opacity:' + THEME.chartCanvasOpacity + ' !important;filter:brightness(' + THEME.chartBrightness + ') !important}' +
    '.flotr-labels,.flotr-labels div,.flotr-labels span,.flotr-grid-label,.flotr-axis-title{color:' + THEME.chartText + ' !important}';
  addStyle(chartStyle);
  // The pie chart of Player > Rankings (div#chart_div): its percentages are text drawn into the canvas, so a graph's 50% opacity and brightness made them dim. Its own rule (an id beats the class rule above), no filter.
  const pieStyle = document.createElement('style');
  pieStyle.textContent = '#TradeChart canvas.flotr-canvas{opacity:1 !important;filter:none !important}' +
    '#chart_div canvas.flotr-canvas{opacity:' + THEME.pieCanvasOpacity + ' !important;filter:none !important}' +
    '#chart_bar canvas.flotr-canvas{opacity:' + THEME.pieCanvasOpacity + ' !important;filter:' + THEME.barGlow + ' !important}' +
    '#chart_bar .flotr-legend div[style*="opacity"]{opacity:0.9 !important}' +   // the game draws the legend swatches at 40%, which turns light gold into tan

    // quiet instrument-style text: smaller, letter-spaced, muted gray (axis labels of the bars, legend of both charts)
    '#chart_bar .flotr-grid-label,#chart_bar .flotr-axis-title,#chart_div .flotr-legend,#chart_div .flotr-legend *,#chart_bar .flotr-legend,#chart_bar .flotr-legend *{font-size:10px !important;letter-spacing:.05em !important;color:' + THEME.chartMuted + ' !important}' +
    // the legends of both Rankings charts: black box (the game's gray see-through fill is an inline style, so the sheet needs !important) with a thin gold edge (an inset shadow, so the size does not change) and light text
    // read from the page (30 Nov, console list): the legend is div.flotr-legend (inline position, z-index 2) holding a table whose rows take the page theme's row colours (#151516, #202021);
    // there is no .flotr-legend-bg here, so the box is the legend div itself and the rows are made see-through
    '#chart_div .flotr-legend,#chart_bar .flotr-legend{background-color:rgba(' + [1, 3, 5].map(i => parseInt(THEME.legendBg.substr(i, 2), 16)).join(',') + ',' + THEME.legendOpacity + ') !important;box-shadow:inset 0 0 0 1px ' + THEME.legendEdge + ' !important}' +
    '#chart_div .flotr-legend table,#chart_div .flotr-legend tr,#chart_div .flotr-legend td,#chart_bar .flotr-legend table,#chart_bar .flotr-legend tr,#chart_bar .flotr-legend td{background:transparent !important}' +
    '#chart_div .flotr-legend-bg,#chart_bar .flotr-legend-bg{background-color:' + THEME.legendBg + ' !important;opacity:' + THEME.legendOpacity + ' !important}' +
    '';
  addStyle(pieStyle);

  // The Growth graphs (the ids in THEME.graphColors) are turned to gray or to a colour by the graphColors module, which needs the drawn picture and so waited for the
  // next one-second tick: the graph showed in the game's colours first. A stylesheet rule per graph gives the gray (no colour read needed) and the opacity at once,
  // and hides the legend, so nothing shows in the old look. A graph with a colour other than gray is still turned by graphColors, as before.
  const growthRules = Object.keys(THEME.graphColors).map(id => {
    const hex = THEME.growthUniform || THEME.graphColors[id];
    if (hueOfHex(hex) !== null) return '';
    return '#' + id + ' canvas:not(.flotr-overlay){filter:grayscale(1) brightness(' + (THEME.growthUniform ? THEME.uniformBrightness : THEME.growthBrightness) + ') !important;opacity:' + THEME.growthOpacity + ' !important}' +
      '#' + id + ' .flotr-legend,#' + id + ' .flotr-legend-bg{display:none !important}';
  }).join('');
  if (growthRules) { const gs = document.createElement('style'); gs.textContent = growthRules; addStyle(gs); }

  function cleanFlotrOptions(o, el) {
    o = o || {};
    // The Rankings pie (div#chart_div) is drawn with canvas text, so its legend is painted into the picture: a pale box (legend.backgroundColor, default rgb(240,240,240) at .85), an outline in
    // legend.labelBoxBorderColor and the names in the grid colour, which is made transparent above, so the names were invisible. (HtmlText true was tried in 0.13.100: this Flotr stops after the first slice.)
    if ((o.pie && o.pie.show) || (el && el.id === 'chart_div')) {
      o.grid.color = THEME.chartText;
      o.legend = Object.assign({}, o.legend, { backgroundColor: THEME.legendBg, backgroundOpacity: THEME.legendOpacity, labelBoxBorderColor: THEME.legendEdge });
    }
    o.grid = Object.assign({}, o.grid, { verticalLines: false, horizontalLines: false, minorVerticalLines: false, minorHorizontalLines: false, outlineWidth: 0, tickColor: 'transparent' });
    o.fontColor = THEME.chartText;
    return o;
  }
  // Lighter colours: each series colour (and the default colours of the graph) is moved toward white; filled areas are made translucent.
  function lighten(c) {
    if (typeof c !== 'string') return c;
    let r, g, b, a = 1, m;
    if ((m = /^#([0-9a-f]{3})$/i.exec(c))) { r = parseInt(m[1][0] + m[1][0], 16); g = parseInt(m[1][1] + m[1][1], 16); b = parseInt(m[1][2] + m[1][2], 16); }
    else if ((m = /^#([0-9a-f]{6})$/i.exec(c))) { r = parseInt(m[1].slice(0, 2), 16); g = parseInt(m[1].slice(2, 4), 16); b = parseInt(m[1].slice(4, 6), 16); }
    else if ((m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/i.exec(c))) { r = +m[1]; g = +m[2]; b = +m[3]; if (m[4] !== undefined) a = +m[4]; }
    else return c;
    const k = THEME.chartLighten, mix = v => Math.round(v + (255 - v) * k);
    return 'rgba(' + mix(r) + ',' + mix(g) + ',' + mix(b) + ',' + a + ')';
  }
  function softSeries(data) {
    if (!Array.isArray(data)) return data;
    return data.map(sr => {
      if (!sr || Array.isArray(sr) || typeof sr !== 'object') return sr;   // a plain list of points takes its colour from options.colors
      const o = Object.assign({}, sr);
      if (o.color) o.color = lighten(o.color);
      if (o.lines && o.lines.fill) o.lines = Object.assign({}, o.lines, { fillOpacity: THEME.chartFillOpacity, fillColor: o.lines.fillColor ? lighten(o.lines.fillColor) : o.lines.fillColor });
      return o;
    });
  }
  function patchFlotr() {
    const F = window.Flotr;
    // Flotr's default settings apply to every graph however it is drawn: grid lines off and, as a second guard, a fully transparent grid and tick colour
    const dg = F && (F.defaultOptions || F.defaults) && (F.defaultOptions || F.defaults).grid;
    if (dg && !dg.__illyClean) {
      Object.assign(dg, { verticalLines: false, horizontalLines: false, minorVerticalLines: false, minorHorizontalLines: false, outlineWidth: 0, color: 'rgba(0,0,0,0)', tickColor: 'rgba(0,0,0,0)' });
      dg.__illyClean = true;
    }
    if (!F || typeof F.draw !== 'function') return false;
    if (F.draw.__illyClean) return true;
    const orig = F.draw;
    F.draw = function (el, data, options) {
      const o = cleanFlotrOptions(options, el);
      if (Array.isArray(o.colors)) o.colors = o.colors.map(lighten);
      if (o.lines && o.lines.fill) o.lines = Object.assign({}, o.lines, { fillOpacity: THEME.chartFillOpacity });
      const sd = softSeries(data);
      if ((o.pie && o.pie.show) || (el && el.id === 'chart_div')) {   // Rankings pie: the game gives no colours, so Flotr cycles its default five over eight slices (Build and Defence matched); eight set here
        o.colors = THEME.pieColors.slice();
        const pieLabel = (a, b) => { const f = a && typeof a === 'object' ? a.fraction : b / a; return f < THEME.pieMinLabel ? '' : (f * 100).toFixed(2) + '%'; };   // Flotr2's pie.labelFormatter: called with a slice object or with (total, value), both handled
        o.pie = Object.assign({}, o.pie, { fillOpacity: THEME.pieFillOpacity, labelFormatter: pieLabel });
        if (Array.isArray(sd)) sd.forEach((sr, i) => { if (sr && typeof sr === 'object' && !Array.isArray(sr) && sr.color && THEME.pieColors[i]) sr.color = THEME.pieColors[i]; if (sr && typeof sr === 'object' && !Array.isArray(sr)) sr.pie = Object.assign({}, sr.pie, { fillOpacity: THEME.pieFillOpacity, labelFormatter: pieLabel }); });   // a series that carries its own colour; the fill of each slice too
      }
      if (el && el.id === 'chart_bar') {   // Rankings bars: series order is players above, players below, the player's rank (the legend order)
        const base = (Array.isArray(o.colors) && o.colors.length ? o.colors : (F.defaultOptions && F.defaultOptions.colors || []).map(lighten)).slice();
        if (base.length >= 3) { base[0] = THEME.barAbove; base[1] = THEME.barBelow; base[2] = THEME.barRank; o.colors = base; }
        if (Array.isArray(sd)) sd.forEach(sr => {   // a series object is recognised by its label (the legend text); its colour and fill are set whether or not it carries a colour yet
          if (!sr || typeof sr !== 'object' || Array.isArray(sr)) return;
          const k = /above/i.test(sr.label || '') ? 'Above' : /below/i.test(sr.label || '') ? 'Below' : /rank/i.test(sr.label || '') ? 'Rank' : '';
          if (k) { sr.color = THEME['bar' + k]; sr.bars = Object.assign({}, sr.bars, { fillOpacity: THEME['barFill' + k], fill: THEME['barFill' + k] > 0 }); }
        });
        // layering: the game draws the series in list order and "players below" spans the whole bar, so it was painted over "players above"; below goes first, above and the rank outline on top
        if (Array.isArray(sd) && sd.every(sr => sr && typeof sr === 'object' && !Array.isArray(sr))) {
          const z = sr => /below/i.test(sr.label || '') ? 0 : /above/i.test(sr.label || '') ? 1 : 2;
          sd.sort((a, b) => z(a) - z(b));   // stable, so any other series keep their order
        }
        console.info('[UI] chart_bar drawn; series labels:', Array.isArray(sd) ? sd.map(sr => sr && typeof sr === 'object' && !Array.isArray(sr) ? (sr.label || '(no label)') : '(plain list)').join(' | ') : typeof sd);
        o.bars = Object.assign({}, o.bars, { fillOpacity: THEME.barFillOpacity, lineWidth: THEME.barLineWidth });
      }
      if (el && el.id === 'TradeChart') {   // Town Trade > Overview: a radar chart whose two areas were both gray and hid each other, with its rings, spokes and numbers switched off by the clean-up above
        o.colors = [THEME.tradeImports, THEME.tradeExports];
        o.radar = Object.assign({}, o.radar, { fill: true, fillOpacity: THEME.tradeFillOpacity, lineWidth: 2 });
        o.grid = Object.assign({}, o.grid, { color: THEME.chartText, tickColor: THEME.tradeGrid, verticalLines: true, horizontalLines: true, outlineWidth: 1 });
        if (Array.isArray(sd)) sd.forEach(sr => {
          if (!sr || typeof sr !== 'object' || Array.isArray(sr)) return;
          const k = /import/i.test(sr.label || '') ? THEME.tradeImports : /export/i.test(sr.label || '') ? THEME.tradeExports : null;
          if (k) sr.color = k;
        });
        console.info('[UI] TradeChart drawn; series:', Array.isArray(sd) ? sd.map(sr => sr && typeof sr === 'object' && !Array.isArray(sr) ? (sr.label || '(no label)') : '(plain list)').join(' | ') : typeof sd, '| radar options:', JSON.stringify(o.radar), '| grid:', JSON.stringify(o.grid));
      }
      return orig.call(this, el, sd, o);
    };
    F.draw.__illyClean = true;
    return true;
  }
  const flotrTimer = setInterval(() => { try { patchFlotr(); } catch (e) { console.error('[UI] flotr', e); } }, 100);   // keeps checking: the game may load Flotr late or replace it; a short wait so the first graph is already drawn clean

  // ---------- Erase Graph Grid Lines (works on the finished picture, whatever drew it) ----------
  // The grid lines of a Flotr graph are baked into its canvas, and the game (or another script) may draw it with options that bring them back, so they are
  // erased from the picture itself. A column (or row) that is at least 30% grey pixels is a grid line; the data is coloured, so the grey is the grid. In those
  // columns and rows a grey pixel is made transparent when a neighbour beside it (across the line) is transparent, which removes a one or two pixel wide line,
  // including the short pieces left between the data lines, and keeps the pale centre of a point marker (it has data on both sides). Any other grey pixel that is only one or two pixels wide or tall, such as the small tick marks beside the right axis, is erased too. A redrawn graph gets the
  // lines back, so the check is repeated every second.
  function eraseGrid(cv) {
    let ctx, img;
    try { ctx = cv.getContext('2d'); img = ctx.getImageData(0, 0, cv.width, cv.height); } catch (e) { return; }
    const w = img.width, h = img.height, d = img.data, SHARE = 0.3;
    const clear = (x, y) => x < 0 || y < 0 || x >= w || y >= h || d[(y * w + x) * 4 + 3] < 100;   // outside, transparent or only a faint shadow (Flotr draws one around every point marker)
    const grey = (x, y) => { const i = (y * w + x) * 4; if (d[i + 3] < 150) return false;   // a grid line is opaque; a shadow is not
      const r = d[i], g = d[i + 1], b = d[i + 2]; return Math.max(r, g, b) - Math.min(r, g, b) <= 14 && Math.max(r, g, b) >= 40; };
    const col = new Uint16Array(w), row = new Uint16Array(h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (grey(x, y)) { col[x]++; row[y]++; }
    const hit = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!grey(x, y)) continue;
      const thinX = (clear(x - 1, y) && (clear(x + 1, y) || clear(x + 2, y))) || (clear(x + 1, y) && clear(x - 2, y));   // 1 or 2 pixels wide
      const thinY = (clear(x, y - 1) && (clear(x, y + 1) || clear(x, y + 2))) || (clear(x, y + 1) && clear(x, y - 2));   // 1 or 2 pixels tall
      if (thinX || thinY || (col[x] >= SHARE * h && (clear(x - 1, y) || clear(x + 1, y))) || (row[y] >= SHARE * w && (clear(x, y - 1) || clear(x, y + 1)))) hit.push((y * w + x) * 4 + 3);
    }
    if (!hit.length) return;
    for (const k of hit) d[k] = 0;
    ctx.putImageData(img, 0, 0);
  }
  module({
    id: 'eraseGrid', label: 'Erase Graph Grid Lines', always: true,
    run() {
      document.querySelectorAll('canvas.flotr-overlay').forEach(ov => {
        if (ov.parentElement.id === 'chart_div' || ov.parentElement.id === 'chart_bar' || ov.parentElement.id === 'TradeChart') return;   // the Rankings charts have no grid (switched off in the draw hook); the pie's percentages and the gray bars are opaque gray, which this would erase as grid lines
        // the graph's own picture is the canvas next to its overlay (a graph div may hold several graphs, so only direct children are taken)
        ov.parentElement.querySelectorAll(':scope > canvas:not(.flotr-overlay)').forEach(cv => { if (cv.offsetParent !== null) eraseGrid(cv); });
      });
    }
  });

  // ---------- Graph Colours (one colour per graph, chosen by the id of its div) ----------
  // Every graph div that holds a Flotr canvas (div#diploScoreGraph and so on) is listed in the browser console as "[UI] graph <id> hue <degrees>" the first time it is
  // seen; copy the ids from there into THEME.graphColors. The graph's own colour is read from its picture (the most common strong hue), and the canvas is turned
  // to the chosen hue with a CSS hue-rotate, so it works whatever the game used to draw it. Only the hue changes; brightness and see-through stay as above.
  function hueOfHex(h) {
    const m = /^#?([0-9a-f]{6})$/i.exec(h); if (!m) return null;
    const r = parseInt(m[1].slice(0, 2), 16) / 255, g = parseInt(m[1].slice(2, 4), 16) / 255, b = parseInt(m[1].slice(4, 6), 16) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (!d) return null;
    let hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (hh * 60 + 360) % 360;
  }
  function dominantHue(canvas) {   // null when the canvas has no strongly coloured pixels yet
    let img;
    try { img = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data; } catch (e) { return null; }
    const bins = new Array(36).fill(0);
    for (let i = 0; i < img.length; i += 16) {   // every 4th pixel
      const r = img[i], g = img[i + 1], b = img[i + 2], a = img[i + 3];
      if (a < 128) continue;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      if (mx - mn < 40 || mx < 50) continue;   // grey, black or white: not the graph colour
      const hue = hueOfHex('#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join(''));
      if (hue !== null) bins[Math.floor(hue / 10) % 36] += mx - mn;
    }
    let best = 0; for (let k = 1; k < 36; k++) if (bins[k] > bins[best]) best = k;
    return bins[best] ? best * 10 + 5 : null;
  }
  const seenGraphs = new Set();
  console.log('[UI] 0.5.1 running');
  module({
    id: 'graphColors', label: 'Graph Colours', always: true,
    run() {
      document.querySelectorAll('canvas.flotr-overlay').forEach(ov => {
        const div = ov.closest('div[id]');
        const cv = div && Array.from(div.querySelectorAll('canvas')).find(c => !c.classList.contains('flotr-overlay'));
        if (!cv) return;
        if (cv.dataset.uiHue === undefined) {
          const hue = dominantHue(cv);
          if (hue === null) {                             // not drawn yet, or no strong colour: try again next second
            if (!seenGraphs.has(div.id + '?')) { seenGraphs.add(div.id + '?'); console.log('[UI] graph ' + div.id + ' found, no colour read yet'); }
            return;
          }
          cv.dataset.uiHue = String(hue);
          if (!seenGraphs.has(div.id)) { seenGraphs.add(div.id); console.log('[UI] graph ' + div.id + ' hue ' + hue); }
        }
        if (!THEME.graphColors[div.id]) return;           // only the graphs listed in graphColors are changed
        const hex = THEME.growthUniform || THEME.graphColors[div.id];
        const want = hueOfHex(hex);                       // null for a gray: the colour is removed instead of turned
        const turn = want === null ? 'grayscale(1)' : 'hue-rotate(' + Math.round(want - Number(cv.dataset.uiHue)) + 'deg)';
        cv.style.setProperty('filter', turn + ' brightness(' + (THEME.growthUniform ? THEME.uniformBrightness : THEME.growthBrightness) + ')', 'important');
        cv.style.setProperty('opacity', String(THEME.growthOpacity), 'important');
        // the legend swatch (the small coloured box beside the graph's name) is page HTML in the same div: it gets the same turn so it matches the graph
        div.querySelectorAll('.flotr-legend-color-box').forEach(b => b.style.setProperty('filter', turn + ' brightness(1.2)', 'important'));
      });
    }
  });

  // ---------- Graph Labels (the Growth graphs: the legend is hidden and a plain name is written instead) ----------
  // A one-series legend is a coloured box plus a name. For every graph listed in graphColors the legend is hidden and its name (or THEME.graphLabels[id]) is
  // written as text in the top left corner of the graph.
  function labelGraphs() {
    document.querySelectorAll('canvas.flotr-overlay').forEach(ov => {
      const div = ov.parentElement;
      if (!div || !div.id || !THEME.graphColors[div.id]) return;
      const legend = div.querySelectorAll('.flotr-legend, .flotr-legend-bg');
      let name = THEME.graphLabels[div.id];
      if (!name) { const t = div.querySelector('.flotr-legend-label') || div.querySelector('.flotr-legend'); name = t ? t.textContent.replace(/\s+/g, ' ').trim() : div.dataset.uiLabel; }
      legend.forEach(l => l.style.setProperty('display', 'none', 'important'));
      if (!name) return;
      div.dataset.uiLabel = name;
      let lab = div.querySelector(':scope > .illy-graph-label');
      if (!lab) {
        if (getComputedStyle(div).position === 'static') div.style.position = 'relative';
        lab = document.createElement('div');
        lab.className = 'illy-graph-label';
        lab.style.cssText = 'position:absolute;left:' + THEME.graphLabelLeft + 'px;top:4px;z-index:5;pointer-events:none;font:bold ' + THEME.graphLabelSize + 'px Arial,sans-serif;color:' + THEME.graphLabelColor + ';text-shadow:0 0 4px #000,0 0 4px #000';
        div.appendChild(lab);
      }
      if (lab.textContent !== name) lab.textContent = name;
      lab.style.top = (THEME.graphLabelTop[div.id] !== undefined ? THEME.graphLabelTop[div.id] : 4) + 'px';
    });
  }
  module({ id: 'graphLabels', label: 'Graph Labels', always: true, fast: true, run() { labelGraphs(); } });

  // Colours and capitals only, at exactly the size the game gave the button (its width and height are read once and fixed): used for the chat bar's Send button.
  const CHAT_BTN = { base: { 'background-image': 'none', 'background-color': THEME.btnBg, color: THEME.goldText, 'border-color': THEME.gold, 'box-shadow': 'none', 'text-shadow': 'none' },
                     hover: { 'background-color': THEME.btnHoverBg, color: THEME.btnHoverText, 'border-color': THEME.goldText, 'box-shadow': '0 0 8px ' + THEME.goldGlow } };
  function recolourBtn(b) {
    if (!b.dataset.uiRc) {
      const r = b.getBoundingClientRect();
      if (!r.width || !r.height) return;   // not laid out yet: measure on a later tick
      b.dataset.uiRc = '1';
      b.style.setProperty('font-size', ((parseFloat(getComputedStyle(b).fontSize) || 11) + THEME.chatButtonFontPx) + 'px', 'important');   // slightly larger text
      b.style.setProperty('box-sizing', 'border-box', 'important');
      b.style.setProperty('width', Math.round(r.width * THEME.chatButtonScale) + 'px', 'important');
      b.style.setProperty('height', Math.round(r.height * THEME.chatButtonScale) + 'px', 'important');
      b.style.setProperty('padding', THEME.chatButtonTextDown + 'px 0 0 0', 'important');   // top padding pushes the word down (by half of it)
      b.style.setProperty('overflow', 'hidden', 'important');
      b.style.setProperty('transform', 'translateX(-' + THEME.chatButtonShift + 'px)', 'important');   // moved left
      b.addEventListener('mouseenter', () => applyStyle(b, CHAT_BTN.hover));
      b.addEventListener('mouseleave', () => applyStyle(b, CHAT_BTN.base));
    }
    applyStyle(b, b.matches(':hover') ? CHAT_BTN.hover : CHAT_BTN.base);
    b.style.setProperty('text-transform', 'uppercase', 'important');
  }

  // ---------- Gold Order Button (Military > Orders: <input type="submit" class="short" value="Send"> shown as SEND) ----------
  // Same black and gold as the commander buttons, with the text in capitals (shown in capitals only; the button's value stays "Send").
  module({
    id: 'orderButton', label: 'Gold Order Button', always: true, fast: true,
    run() {
      if (!/Military\/Orders/i.test(location.hash)) return;
      document.querySelectorAll('input[type="submit"].short').forEach(b => {
        if (!/^\s*Send\s*$/i.test(b.value)) return;
        // the chat bar has a Send button of the same kind: leave it alone (inside an element whose id holds "chat", or in the right-hand side column)
        if (b.closest('[id*="chat" i]') || b.getBoundingClientRect().left > window.innerWidth * 0.7) { recolourBtn(b); return; }   // chat bar: colours and capitals only, same size
        styleBtn(b);
        b.style.setProperty('font-size', (parseFloat(b.dataset.uiFs) + THEME.orderButtonExtraPx) + 'px', 'important');   // larger than the commander buttons
        b.style.setProperty('text-transform', 'uppercase', 'important');
        b.style.setProperty('letter-spacing', '1px', 'important');
      });
    }
  });

  // ---------- Army Page Buttons (Military > Armies; colours only, the game's size, font and position stay) ----------
  // Assign and Create: black with gold text. Remove and Delete (Delete Army): dark maroon with gold text. Rename: dark navy with white text.
  // The edge is an inset shadow, so no border width is added and the buttons keep their size.
  const ARMY_SCHEMES = {
    black:  { sel: 'input.assignUnitsSubmit, input.createDivisionSubmit, input.formArmySubmit',
              base: { bg: '#0b0b0b', fg: THEME.goldText, edge: THEME.gold }, hover: { bg: '#241d0c', fg: THEME.btnHoverText, edge: THEME.goldText } },
    maroon: { sel: 'input.appointCommanderSubmit, input.deleteArmySubmit',
              base: { bg: '#240810', fg: THEME.goldText, edge: '#411520' }, hover: { bg: '#3a0e1a', fg: THEME.btnHoverText, edge: THEME.gold } },
    navy:   { sel: 'input.renameDivisionSubmit, input.renameArmySubmit',
              base: { bg: '#0b1630', fg: '#fff', edge: '#2a4a8a' }, hover: { bg: '#14295a', fg: '#fff', edge: '#6f9bff' } }
  };
  // A stylesheet carries everything that does not need measuring (colours, edge, transition off, centred word, text size once it is known), so a button the game
  // builds or shows is already in our look the moment it exists; the script then only adds the measured width, height and position. (Without this a button
  // showed the game's look, and its colour transition, for a moment when another army or division was chosen.)
  const armyCss = document.createElement('style');
  addStyle(armyCss);
  const armyFonts = {};   // selector -> font size (px) of that kind of button, filled when the first one is seen
  const RETURN_SEL = 'input[type="submit"].short[value="Return"]';
  const RECALL_SEL = 'input[name="recallTroops"]';
  const SMALL_SELS = ['input.renameDivisionSubmit', 'input.deleteArmySubmit', 'input.appointCommanderSubmit', 'input.assignUnitsSubmit', 'input.createDivisionSubmit', 'input.formArmySubmit', RETURN_SEL];
  function rebuildArmyCss() {
    let t = '';
    Object.keys(ARMY_SCHEMES).forEach(k => {
      const sc = ARMY_SCHEMES[k], sels = sc.sel.split(',').map(x => x.trim());
      if (k === 'black') sels.push(RETURN_SEL);
      t += sels.join(',') + '{background-image:none !important;background-color:' + sc.base.bg + ' !important;color:' + sc.base.fg + ' !important;text-shadow:none !important;box-shadow:inset 0 0 0 1px ' + sc.base.edge + ' !important;transition:none !important;box-sizing:border-box !important;border:' + THEME.armyButtonInset + 'px solid transparent !important;background-clip:padding-box !important;padding-top:0 !important;padding-bottom:0 !important;line-height:1 !important}';
      t += sels.map(x => x + ':hover').join(',') + '{background-color:' + sc.hover.bg + ' !important;color:' + sc.hover.fg + ' !important;box-shadow:inset 0 0 0 1px ' + sc.hover.edge + ' !important}';
    });
    // Recall troops (a movement's button, on any page): the maroon colours only. Its text is a countdown ("Recall for 87 secs") that changes length, so its size,
    // padding and position are left to the game.
    const mr = ARMY_SCHEMES.maroon;
    t += RECALL_SEL + '{background-image:none !important;background-color:' + mr.base.bg + ' !important;color:' + mr.base.fg + ' !important;text-shadow:none !important;box-shadow:inset 0 0 0 1px ' + mr.base.edge + ' !important;transition:none !important}';
    t += RECALL_SEL + ':hover{background-color:' + mr.hover.bg + ' !important;color:' + mr.hover.fg + ' !important;box-shadow:inset 0 0 0 1px ' + mr.hover.edge + ' !important}';
    Object.keys(armyFonts).forEach(sel => { t += sel + '{font-size:' + armyFonts[sel] + 'px !important}'; });
    armyCss.textContent = t;
  }
  rebuildArmyCss();
  // The game's own button picture has transparent margins, so a solid fill looks larger than before. The size is read once and fixed, and a transparent
  // border with the fill clipped to the padding box pulls the visible button in by THEME.armyButtonInset on every side without changing its layout size.
  const isReturnBtn = b => b.matches('input[type="submit"].short') && /^\s*Return\s*$/i.test(b.value || '');   // the Return button of a unit in Current Units in Army
  function fixArmyBtnSize(b) {
    if (b.dataset.uiAbSz) return;
    const r = b.getBoundingClientRect();
    if (!r.width || !r.height) return;
    b.dataset.uiAbSz = '1';
    b.style.setProperty('box-sizing', 'border-box', 'important');
    // the visible height is the height of the text field beside the button (searched up to five levels up; THEME.armyButtonHeight when there is none)
    let n = b.parentElement, field = null;
    for (let i = 0; i < 5 && n && !field; i++, n = n.parentElement) field = n.querySelector('input[type="text"], input:not([type])');
    const fh = field ? Math.round(field.getBoundingClientRect().height) : 0;
    const visible = fh > 8 ? fh : THEME.armyButtonHeight;
    const wholeArmy = /army/i.test(b.value);   // Rename Army and Delete Army (top of an army) keep the size the game gave them
    b.style.setProperty('width', r.width + 'px', 'important');
    b.style.setProperty('height', (wholeArmy ? r.height : visible + 2 * THEME.armyButtonInset) + 'px', 'important');
    // the game's top and bottom padding pushes the word off centre: none, so the word is centred in the button
    b.style.setProperty('padding-top', '0', 'important');
    b.style.setProperty('padding-bottom', '0', 'important');
    b.style.setProperty('line-height', '1', 'important');
    // the small division buttons (Rename, Delete, Remove, Assign, Create, Return) get larger text; their width and height are already fixed, so the size and the alignment do not change
    if (!wholeArmy && (b.matches('input.renameDivisionSubmit, input.deleteArmySubmit, input.appointCommanderSubmit, input.assignUnitsSubmit, input.createDivisionSubmit, input.formArmySubmit') || isReturnBtn(b))) {
      const key = SMALL_SELS.find(q => b.matches(q));
      if (key && armyFonts[key] === undefined) { armyFonts[key] = (parseFloat(getComputedStyle(b).fontSize) || 10) + THEME.armySmallFontPx; rebuildArmyCss(); }   // the game's size plus the extra, read once per kind of button
      if (key) b.style.setProperty('font-size', armyFonts[key] + 'px', 'important');
    }
    b.style.setProperty('border', THEME.armyButtonInset + 'px solid transparent', 'important');
    b.style.setProperty('background-clip', 'padding-box', 'important');
  }
  // Placement with transforms only (the layout and the game's own script are not touched):
  // Assign, Remove and Create are lifted by THEME.armyButtonUp; a division's Delete is pulled left until it is THEME.armyButtonGap from its Rename.
  function placeArmyBtn(b) {
    const v = b.value || '';
    if (b.matches('input.assignUnitsSubmit, input.createDivisionSubmit, input.appointCommanderSubmit, input.formArmySubmit') || isReturnBtn(b)) {
      b.style.setProperty('transform', 'translateY(-' + THEME.armyButtonUp + 'px)', 'important');
    } else if (b.matches('input.renameDivisionSubmit')) {
      b.style.setProperty('transform', 'translateX(' + THEME.armyRenameRight + 'px)', 'important');
    } else if (b.matches('input.deleteArmySubmit') && /^\s*Delete\s*$/i.test(v)) {
      let n = b.parentElement, ren = null;
      for (let i = 0; i < 6 && n && !ren; i++, n = n.parentElement) ren = n.querySelector('input.renameDivisionSubmit');
      if (!ren) return;
      const cur = Number(b.dataset.uiAbShift || 0), br = b.getBoundingClientRect(), rr = ren.getBoundingClientRect();
      if (!br.width || !rr.width) return;
      const shift = Math.round(br.left + cur - rr.right - THEME.armyButtonGap);   // br.left already includes the current shift
      if (Math.abs(shift - cur) > 1) {
        b.dataset.uiAbShift = String(shift);
        b.style.setProperty('transform', 'translateX(' + (-shift) + 'px)', 'important');
      }
    }
  }
  function paintArmyBtn(b, c) {
    b.style.setProperty('background-image', 'none', 'important');
    b.style.setProperty('background-color', c.bg, 'important');
    b.style.setProperty('color', c.fg, 'important');
    b.style.setProperty('text-shadow', 'none', 'important');
    b.style.setProperty('box-shadow', 'inset 0 0 0 1px ' + c.edge, 'important');
  }
  module({
    id: 'armyButtons', label: 'Army Page Buttons', always: true, fast: true,
    run() {
      // the Recall troops button is maroon wherever it appears (movements), colours only
      document.querySelectorAll(RECALL_SEL).forEach(b => {
        if (!b.dataset.uiAb) {
          b.dataset.uiAb = 'recall';
          b.addEventListener('mouseenter', () => paintArmyBtn(b, ARMY_SCHEMES.maroon.hover));
          b.addEventListener('mouseleave', () => paintArmyBtn(b, ARMY_SCHEMES.maroon.base));
        }
        paintArmyBtn(b, b.matches(':hover') ? ARMY_SCHEMES.maroon.hover : ARMY_SCHEMES.maroon.base);
      });
      if (!/Military\/Armies/i.test(location.hash)) return;
      Object.keys(ARMY_SCHEMES).forEach(k => {
        const sc = ARMY_SCHEMES[k];
        const found = Array.from(document.querySelectorAll(sc.sel));
        if (k === 'black') document.querySelectorAll('input[type="submit"].short').forEach(b => { if (isReturnBtn(b) && !found.includes(b)) found.push(b); });   // Return is black and gold like Assign
        found.forEach(b => {
          if (!b.dataset.uiAb) {
            b.dataset.uiAb = k;
            b.addEventListener('mouseenter', () => paintArmyBtn(b, sc.hover));
            b.addEventListener('mouseleave', () => paintArmyBtn(b, sc.base));
          }
          fixArmyBtnSize(b);
          paintArmyBtn(b, b.matches(':hover') ? sc.hover : sc.base);
          placeArmyBtn(b);
        });
      });
    }
  });

  // ---------- Gold Selected Army (Military > Armies: the open army, <a href="#">Army: 7c </a> in its accordion header) ----------
  // The open state is whether the army's panel is showing; the link text of the open army is bold light gold. The colour is set on the element, as for the tabs.
  module({
    id: 'selectedArmy', label: 'Gold Selected Army', always: true, fast: true,
    run() {
      if (!/Military\/Armies/i.test(location.hash)) return;
      document.querySelectorAll('h3.ui-accordion-header').forEach(h => {
        const a = h.querySelector('a');
        if (!a || !/^\s*Army\s*:/i.test(a.textContent)) return;
        // the open state is whether the army's panel (the next element) is showing: the header's class and aria-selected can stay set after the panel is closed
        const panel = h.nextElementSibling;
        const open = panel && panel.classList.contains('ui-accordion-content') ? panel.offsetHeight > 0 : h.classList.contains('ui-state-active');
        if (open) {
          a.style.setProperty('color', THEME.goldText, 'important');
          a.style.setProperty('font-weight', '700', 'important');
        } else {
          a.style.removeProperty('color');
          a.style.removeProperty('font-weight');
        }
      });
    }
  });

  // ---------- Gold Growth Titles (<h2>PlayerName Growth</h2> and <h2>PlayerName Score Growth</h2>; any player's name works) ----------
  // The colour is set on the element, as for the tabs, because the game's stylesheet wins over a normal rule.
  module({
    id: 'growthTitles', label: 'Gold Growth Titles', always: true, fast: true,
    run() {
      document.querySelectorAll('h1,h2').forEach(h => {
        if (!/(Growth|['’]s Ranking|Player Rankings)\s*$/.test(h.textContent)) return;   // the Growth pages and Player > Rankings ("PlayerName's Ranking", an h2, and the h1 "Player Rankings" with its round icon, user, 30 Nov)
        // the game may paint the title with a text gradient (background-clip) or a text fill colour, which a plain colour does not beat
        h.style.setProperty('color', THEME.goldText, 'important');
        h.style.setProperty('-webkit-text-fill-color', THEME.goldText, 'important');
        h.style.setProperty('background-image', 'none', 'important');
        h.style.setProperty('text-shadow', '0 0 8px rgba(212,168,75,.35)', 'important');
        h.querySelectorAll('*').forEach(c => { c.style.setProperty('color', THEME.goldText, 'important'); c.style.setProperty('-webkit-text-fill-color', THEME.goldText, 'important'); });
      });
    }
  });

  // ---------- Readable Herald (home page: the book is parchment, the theme's light text was unreadable on it) ----------
  // Finds the book (the large ancestor of the "Recent Events" text) and sets every light-coloured text element in it to black; the game's fonts, the green title and the dark texts stay.
  const lum = c => { const m = (c || '').match(/[\d.]+/g); if (!m) return 0; const [r, g, b] = m.map(Number); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
  // The city dropdown (div#citiesMenu) must never be treated as a pop-up: a box that is, or sits inside, or holds the menu is skipped, and any black inline colour left on the menu is removed (28 Nov).
  const inMenu = b => { const m = document.getElementById('citiesMenu'); return !!(b.closest('#citiesMenu,div.cityMenu') || (m && b.contains(m))); };
  const healMenu = () => document.querySelectorAll('#citiesMenu,#citiesMenu *').forEach(e => {
    if (e.style.color === 'rgb(0, 0, 0)' || e.style.color === '#000') { e.style.removeProperty('color'); e.style.removeProperty('-webkit-text-fill-color'); e.style.removeProperty('text-shadow'); }
  });
  module({
    id: 'heraldText', label: 'Readable Herald', always: true, fast: true,   // fast: runs right after each page change, before the paint (guide rule 9), so the text never shows light first
    run() {
      const root = document.querySelector('td#contentTD') || document.body;
      if (!root || !/Recent Events/.test(root.textContent)) return;
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let n, hit = null;
      while ((n = w.nextNode())) if (/Recent Events/.test(n.nodeValue)) { hit = n.parentElement; break; }
      let book = hit;
      while (book && book !== root && (book.offsetWidth < 500 || book.offsetHeight < 400)) book = book.parentElement;
      if (!book) return;
      if (book.dataset.uiHeraldDone === book.innerHTML.length + '') return;   // already black: cheap on every page change
      book.querySelectorAll('*').forEach(e => {
        if (e.children.length && ![...e.childNodes].some(c => c.nodeType === 3 && c.nodeValue.trim())) return;
        if (lum(getComputedStyle(e).color) > 0.5) {
          e.style.setProperty('color', '#000', 'important');
          e.style.setProperty('-webkit-text-fill-color', '#000', 'important');
          e.style.setProperty('text-shadow', 'none', 'important');
        }
      });
      book.dataset.uiHeraldDone = book.innerHTML.length + '';
    }
  });

  // Compass picture: pixels farther from the centre than 30% of the width that are dark (the letters) become the theme's light gray, keeping their transparency; the rose stays.
  const compassCache = {};
  function compassPic(url, rose, zoomBtn) {
    const ck = url + (zoomBtn ? '|z' : '');
    if (compassCache[ck]) return compassCache[ck];
    return compassCache[ck] = fetch(url, { mode: 'cors', cache: 'force-cache' }).then(r => r.blob()).then(createImageBitmap).then(bmp => {
      const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
      const x = c.getContext('2d'); x.drawImage(bmp, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
      const cx = c.width / 2, cy = c.height / 2, R = rose ? Math.min(c.width, c.height) * 0.30 : 0;
      const lt = (THEME.pageText.match(/[0-9a-f]{2}/gi) || ['de', 'd7', 'd7']).map(h => parseInt(h, 16));
      const zg = zoomBtn && THEME.zoomSignGold ? (THEME.zoomSignGold.match(/[0-9a-f]{2}/gi) || []).map(h => parseInt(h, 16)) : null;   // the magnifier's - and + signs: dark tan pixels go to this gold
      for (let py = 0; py < c.height; py++) for (let px = 0; px < c.width; px++) {
        const k = (py * c.width + px) * 4;
        if (!a[k + 3] || Math.hypot(px - cx, py - cy) < R) continue;
        const l = 0.3 * a[k] + 0.59 * a[k + 1] + 0.11 * a[k + 2], sat = Math.max(a[k], a[k + 1], a[k + 2]) - Math.min(a[k], a[k + 1], a[k + 2]);
        if (zg && zg.length === 3 && a[k] > a[k + 1] && a[k + 1] > a[k + 2] && a[k] - a[k + 1] <= 55 && sat > 40 && l < 150) {   // dark tan (the signs and the shading), not the red slider marker or the light cream frame
          const q = Math.min(1, (150 - l) / 40);
          for (let m = 0; m < 3; m++) a[k + m] = a[k + m] + (zg[m] - a[k + m]) * q;
          continue;
        }
        if (!rose && sat > 60) continue;   // the zoom slider and magnifiers: only gray and black pixels change, gold and brown ones stay
        const t = Math.min(1, Math.max(0, (170 - l) / 60));
        for (let m = 0; m < 3; m++) a[k + m] = a[k + m] + (lt[m] - a[k + m]) * t;
      }
      x.putImageData(d, 0, 0);
      return c.toDataURL();
    }).catch(() => null);
  }

  // ---------- Black Popup Text (fast part of Readable Map: it runs in the same task as the change, before the next paint, so the pop-up's text never shows gray first) ----------
  // Only the pop-up found by its words (View Centred In Map, Send Army ...) is handled here; the rest of Readable Map keeps the one-second tick.
  module({
    id: 'popupText', label: 'Black Popup Text', always: true, fast: true,
    run() {
      if (!/World\/Map/i.test(location.hash + location.pathname)) return;
      const root = document.querySelector('td#contentTD');
      const wk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let tn;
      while ((tn = wk.nextNode())) {
        if (!/View Centred|Send Army|Send Diplomats|Harvest Resources|Send Resources/.test(tn.nodeValue)) continue;
        // the nearest floating box (position absolute or fixed) around the words, whatever its size now: the scroll picture may not have loaded yet
        let b = tn.parentElement;
        while (b && b !== document.body && !/^(absolute|fixed)$/.test(getComputedStyle(b).position)) b = b.parentElement;
        if (!b || b === document.body || b === root || b.contains(root) || inMenu(b) || b.dataset.uiPopDone === b.innerHTML.length + '') continue;
        b.querySelectorAll('*:not(input[type="submit"]):not(input[type="button"]):not(button):not([data-illy-cd])').forEach(e => {
          e.style.setProperty('color', THEME.pageText, 'important');
          e.style.setProperty('-webkit-text-fill-color', THEME.pageText, 'important');
          e.style.setProperty('text-shadow', 'none', 'important');
        });
        b.style.setProperty('color', THEME.pageText, 'important');
        b.dataset.uiPopDone = b.innerHTML.length + '';
      }
      healMenu();
    }
  });

  // ---------- Readable Map (World Map page: light gray text on the dark screen, black text in the parchment pop-up of an army or square) ----------
  // A pop-up is a floating box (position absolute or fixed, under 600 px wide) with a picture or a light background; its text is set black. Every other dark text in the
  // page body (the labels, the compass letters when they are text, the coordinates) is set to the theme's light gray.
  module({
    id: 'mapText', label: 'Readable Map', always: true,
    run() {
      if (!/World\/Map/i.test(location.hash + location.pathname)) return;
      const root = document.querySelector('td#contentTD') || document.body;
      const pops = [];
      document.querySelectorAll('body *').forEach(e => {
        if (e.closest('#citiesMenu,div.cityMenu,#DockedChat,#DockedFriends,div.topBar,div#advRes')) return;
        const cs = getComputedStyle(e);
        if ((cs.position !== 'absolute' && cs.position !== 'fixed') || e.offsetWidth < 120 || e.offsetWidth > 560 || e.offsetHeight < 40 || !e.textContent.trim() || e.contains(root) || e === root) return;
        // the scroll picture may sit on the box or on a child that covers most of it
        const covers = x => { const c = getComputedStyle(x); return (c.backgroundImage !== 'none' || lum(c.backgroundColor) > 0.5) && x.offsetWidth >= e.offsetWidth * 0.7 && x.offsetHeight >= e.offsetHeight * 0.6; };
        if (covers(e) || [...e.querySelectorAll('*')].some(covers)) pops.push(e);
      });
      // the pop-up also found by its own words (View Centred In Map, Send Army ...): the smallest ancestor of one of them that is a box at least 280 px wide and 100 px high
      const wk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let tn;
      while ((tn = wk.nextNode())) {
        if (!/View Centred|Send Army|Send Diplomats|Harvest Resources|Send Resources/.test(tn.nodeValue)) continue;
        let b = tn.parentElement;
        while (b && b !== document.body && (b.offsetWidth < 280 || b.offsetHeight < 100)) b = b.parentElement;
        if (b && b !== document.body && b !== root && !b.contains(root) && !inMenu(b) && b.offsetWidth < 700 && !pops.includes(b)) pops.push(b);
      }
      root.querySelectorAll('*').forEach(e => {
        if (e.children.length && ![...e.childNodes].some(c => c.nodeType === 3 && c.nodeValue.trim())) return;
        if (e.closest('div.cityMenu,.ui-accordion-header')) return;
        const inPop = pops.some(p => p.contains(e));
        if (inPop) return;
        if (lum(getComputedStyle(e).color) < 0.5) { e.style.setProperty('color', THEME.pageText, 'important'); e.style.setProperty('-webkit-text-fill-color', THEME.pageText, 'important'); }
      });
      pops.forEach(p => p.querySelectorAll('*:not(input[type="submit"]):not(input[type="button"]):not(button):not([data-illy-cd])').forEach(e => {
        e.style.setProperty('color', THEME.pageText, 'important');
        e.style.setProperty('-webkit-text-fill-color', THEME.pageText, 'important');
        e.style.setProperty('text-shadow', 'none', 'important');
      }));
      pops.forEach(p => { p.style.setProperty('color', THEME.pageText, 'important'); });
      healMenu();
      // no tan fill anywhere on the map screen outside the pop-up (for example the Additional Sovereignty Structure Bonus bar): a light or tan background colour becomes the theme's dark row
      // colour, and a thin text bar with a background picture loses the picture. Boxes as large as the map itself and boxes with no text of their own are left alone.
      document.body.querySelectorAll('*').forEach(e => {
        if (e.closest('div.cityMenu,#citiesMenu,.ui-accordion-header,#DockedChat,#DockedFriends,div.topBar,div#advRes') || pops.some(p => p.contains(e))) return;
        if (e.offsetWidth < 2 || e.offsetHeight < 2 || (e.offsetWidth > 400 && e.offsetHeight > 300)) return;
        if (!e.textContent.trim() || e.querySelector('img,canvas')) return;
        const cs = getComputedStyle(e), m = cs.backgroundColor.match(/[\d.]+/g);
        if (m && (m.length < 4 || +m[3] > 0.05) && lum(cs.backgroundColor) > 0.35) { e.style.setProperty('background-color', THEME.rowAlt, 'important'); e.style.setProperty('background-image', 'none', 'important'); }
        else if (cs.backgroundImage !== 'none' && e.offsetHeight < 40 && e.offsetWidth > 120) e.style.setProperty('background-image', 'none', 'important');
      });
      // the compass: its N, NE ... letters are drawn in the picture in dark colours, so the picture is redrawn once on a canvas with the dark pixels outside the rose set to light gray
      root.querySelectorAll('*').forEach(e => {
        if (e.dataset.uiCompass || e.closest('div.cityMenu') || pops.some(p => p.contains(e))) return;
        if (e.id === 'zoomButton' && THEME.zoomSignGold) return;   // handled by the zoomSigns module below, which also redoes it whenever the game swaps the picture
        const cs = getComputedStyle(e);
        const isImg = e.tagName === 'IMG', bg = (cs.backgroundImage.match(/url\(["']?([^"')]+)["']?\)/) || [])[1];
        const url = isImg ? (e.currentSrc || e.src) : bg;
        if (!url || url.startsWith('data:') || e.offsetWidth < 40 || e.offsetWidth > 300) return;
        if (!/compass|rose|direction|zoom|slider|scale|ruler/i.test(url + ' ' + e.id + ' ' + e.className)) return;
        e.dataset.uiCompass = '1';
        compassPic(new URL(url, location.href).href, /compass|rose|direction/i.test(url + ' ' + e.id + ' ' + e.className), e.id === 'zoomButton').then(data => {
          if (!data) return;
          if (isImg) e.setAttribute('src', data); else e.style.setProperty('background-image', 'url("' + data + '")', 'important');
        });
      });
    }
  });

  // ---------- Zoom Signs (World Map: the - and + of img#zoomButton in lighter gold) ----------
  // The game swaps the picture when - or + is clicked (the signs went back to dark tan, user, 1 Dec), so this is a fast module: whenever the picture's address is not one of ours it is
  // set at once from the cache of redrawn pictures (before the next paint), or redrawn first and set when ready. 'src' is watched by the observer for this.
  const zoomDone = {};   // the game's picture address -> the redrawn picture (data address)
  module({
    id: 'zoomSigns', label: 'Zoom Signs', always: true, fast: true,
    run() {
      if (!THEME.zoomSignGold || !/World\/Map/i.test(location.hash + location.pathname)) return;
      const e = document.getElementById('zoomButton');
      if (!e || e.tagName !== 'IMG') return;
      const cur = e.getAttribute('src') || '';
      if (!cur || cur.startsWith('data:')) return;
      const url = new URL(cur, location.href).href;
      if (zoomDone[url]) { e.setAttribute('src', zoomDone[url]); return; }
      if (e.dataset.uiZoomBusy === url) return;
      e.dataset.uiZoomBusy = url;
      compassPic(url, false, true).then(d => {
        delete e.dataset.uiZoomBusy;
        if (!d) return;
        zoomDone[url] = d;
        if ((e.getAttribute('src') || '') === cur) e.setAttribute('src', d);
      });
    }
  });

  // ---------- No Tan Fill (every page except the World Map, which Readable Map handles: the game's tan row colour rgba(231,217,168,.5), e.g. the rows of Recent Combats) ----------
  // Any element in the page body whose background colour is warm and light (red well above blue, light) gets the theme's dark row colour; inputs, buttons, images and the
  // top bars are left alone.
  if (THEME.pageTheme) module({
    id: 'noTan', label: 'No Tan Fill', always: true, fast: true,
    run() {
      if (/World\/Map/i.test(location.hash + location.pathname)) return;
      const root = document.querySelector('td#contentTD');
      if (!root) return;
      root.querySelectorAll('div,td,tr,th,li,p,span,table').forEach(e => {
        if (e.dataset.uiNoTan) return;
        const cs = getComputedStyle(e);
        if (cs.backgroundImage !== 'none' && e.offsetWidth <= 130 && e.offsetHeight <= 130) return;   // a small box with a picture is an icon (the gear slots on the Commanders page are spans with a sprite), never tan paper: keep its picture
        const m = cs.backgroundColor.match(/[\d.]+/g);
        if (!m || (m.length > 3 && +m[3] < 0.05)) return;
        const r = +m[0], g = +m[1], b = +m[2];
        if (lum('rgb(' + r + ',' + g + ',' + b + ')') < 0.5 || r - b < 25 || r - b > 110) return;
        e.dataset.uiNoTan = '1';
        e.style.setProperty('background-color', THEME.rowAlt, 'important');
        e.style.setProperty('background-image', 'none', 'important');
      });
    }
  });
  // The box is the unclassed div in div.topBar (guide, section 11.2). Everything after the name element (the one that starts with the number) is hidden with display:none, not removed,
  // so the text is still there for the scripts that read the active city. fast: true, so the extra text never shows (guide rule 9).
  module({
    id: 'cityNameOnly', label: 'City Name Only', always: true, fast: true,
    run() {
      document.querySelectorAll('div.topBar div:not([class]):not([id])').forEach(box => {
        if (box.offsetWidth < 120 || box.offsetWidth > 320 || !/^\s*\d+\.\s/.test(box.textContent)) return;
        const kids = [...box.childNodes];
        const at = kids.findIndex(n => n.nodeType === 1 && /^\s*\d+\./.test(n.textContent) && !n.dataset.uiHide);
        if (at < 0) return;
        kids.slice(at + 1).forEach(n => {
          if (n.nodeType === 1) { if (n.style.display !== 'none') n.style.setProperty('display', 'none', 'important'); }
          else if (n.nodeType === 3 && n.nodeValue.trim()) { const w = document.createElement('span'); w.dataset.uiHide = '1'; w.style.setProperty('display', 'none', 'important'); n.replaceWith(w); w.appendChild(n); }
        });
      });
    }
  });

  // ---------- Dark Chat Rows (the alliance chat's tan and brown rows, as the global chat's were) ----------
  // Any row in the docked chat with a light background (tan) gets the theme's dark row colour.
  module({
    id: 'chatRows', label: 'Dark Chat Rows', always: true,
    run() {
      document.querySelectorAll('#DockedChat div, #DockedFriends, #DockedFriends *').forEach(d => {
        const m = getComputedStyle(d).backgroundColor.match(/[\d.]+/g);
        if (!m || (m.length > 3 && +m[3] === 0)) return;
        if (lum(getComputedStyle(d).backgroundColor) > 0.3 && d.offsetHeight < 200) {
          d.style.setProperty('background-color', THEME.rowAlt, 'important');
          d.style.setProperty('background-image', 'none', 'important');
        }
      });
    }
  });

  // ---------- Gray Icon Discs, as the Illy Tool Suite draws them (the round banner buttons: each is one 64 px picture with a parchment disc, a brown rim and the symbol baked in) ----------
  // CSS cannot recolour part of a picture, so each picture is redrawn once on a canvas (the game's image host allows it: Access-Control-Allow-Origin *): inside the disc, low-saturation
  // pixels (the parchment) are darkened to THEME.iconDisc of their brightness, saturated ones (the symbol) stay; the result replaces the picture's src. The rim is covered by the ring rule.
  const discCache = {};
  function darkDisc(url) {
    if (discCache[url]) return discCache[url];
    return discCache[url] = fetch(url, { mode: 'cors', cache: 'force-cache' }).then(r => r.blob()).then(createImageBitmap).then(bmp => {
      const c = document.createElement('canvas');
      c.width = bmp.width; c.height = bmp.height;
      const x = c.getContext('2d');
      x.drawImage(bmp, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
      const cx = c.width / 2 - 0.5, cy = c.height / 2 - 0.5, R = c.width * 0.40, lv = THEME.iconDisc;
      for (let py = 0; py < c.height; py++) for (let px = 0; px < c.width; px++) {
        const k = (py * c.width + px) * 4;
        if (!a[k + 3]) continue;
        const dist = Math.hypot(px - cx, py - cy);
        const l = 0.3 * a[k] + 0.59 * a[k + 1] + 0.11 * a[k + 2];
        let t, tone;
        if (dist > R) { t = 1; tone = l; }   // the brown rim: plain gray (silver)
        else {   // inside: low-saturation pixels (the parchment) go dark gray, the symbol's saturated colours stay
          // parchment is warm (red above blue by 8 to 85), light, and red only slightly above green; steel, glass and the symbols' colours do not match
          const warm = a[k] - a[k + 2], rg = a[k] - a[k + 1], cl = v => Math.min(1, Math.max(0, v));
          t = l < 110 ? 0 : cl((warm - 8) / 10) * cl((85 - warm) / 15) * cl((rg + 2) / 4) * cl((40 - rg) / 10);
          if (dist > R - 1.5) { t = Math.max(t, 1 - (R - dist) / 1.5); tone = l; } else tone = l * lv;
        }
        for (let m = 0; m < 3; m++) a[k + m] = a[k + m] + (tone - a[k + m]) * t;
      }
      x.putImageData(d, 0, 0);
      return c.toDataURL();
    }).catch(() => null);
  }
  module({
    id: 'iconDisc', label: 'Dark Icon Discs', always: true, fast: true,
    run() {
      if (THEME.iconDisc === false || THEME.iconDisc === '') return;
      document.querySelectorAll('img.icon').forEach(img => {
        const src = img.getAttribute('src') || '';
        if (!/buttons\/primary\/(\w+_64x64_(off|on)|ring2_off|ring2_on|bg_off|bg_on)\.png/.test(src)) return;
        const url = new URL(src, location.href).href;
        darkDisc(url).then(data => { if (data && img.getAttribute('src') === src) img.setAttribute('src', data); });
      });
    }
  });

  // ---------- add a new module here: module({ id: 'myChange', label: 'My Change', run(on) { ... } }); ----------

  // =====================================================================================
  // START
  // =====================================================================================
  setInterval(tick, 1000);
  tick();

  // The one-second tick alone shows the game's own look for up to a second whenever the game builds or shows elements (choosing another division, opening an
  // army, a new page). A MutationObserver runs the fast modules in the same task as the change, before the browser paints, so nothing flashes. The observer is
  // disconnected while it runs, so our own style changes never trigger it again.
  function runFast() {
    if (observer) observer.disconnect();
    try { MODULES.forEach(m => { if (m.fast) { try { m.run(isOn(m)); } catch (e) { console.error('[UI] ' + m.id, e); } } }); }
    finally { if (observer) observer.observe(document.documentElement, OBSERVE); }
  }
  const OBSERVE = { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden', 'src'] };
  let pending = false;
  const observer = new MutationObserver(() => {
    if (pending) return;
    pending = true;
    Promise.resolve().then(() => { pending = false; runFast(); });   // a microtask: runs before the next paint
  });
  observer.observe(document.documentElement, OBSERVE);
  window.addEventListener('hashchange', runFast);

  MODULES.filter(m => !m.always).forEach(m => {
    (window.__illyMenuQ = window.__illyMenuQ || []).push({
      group: 'UI', keepOpen: true,
      label: () => m.label + ': ' + (isOn(m) ? 'ON' : 'OFF'),
      onClick: () => { setOn(m, !isOn(m)); tick(); }
    });
  });
})();
// ======================= Phone: larger trade text =======================
// Phone: larger text and buttons in the trade panels
(function () {
  const ids = ['#dbs-panel', '#dhs-panel', '#ps-panel'];
  const rule = (sel, css) => ids.map(i => 'html body ' + i + sel).join(',') + '{' + css + '}';
  const st = document.createElement('style');
  st.textContent =
    rule('', 'font-size:18px !important;line-height:1.35 !important') +
    rule(' *', 'font-size:18px !important') +
    rule(' [class]', 'font-size:18px !important') +
    rule(' h3', 'font-size:21px !important') +
    rule(' button', 'font-size:17px !important;padding:7px 12px !important;margin:6px 10px 6px 0 !important') +
    rule(' input[type=text]', 'font-size:18px !important;padding:6px 8px !important') +
    rule(' select', 'font-size:17px !important;padding:5px 6px !important') +
    rule(' .tag', 'font-size:14px !important') +
    rule(' .dbs-tag', 'font-size:14px !important') +
    rule(' .dhs-tag', 'font-size:14px !important');
  (document.head || document.documentElement).appendChild(st);
  // Placement from the visual viewport, like the Illy button: scale 1/zoom keeps the panel the same size on screen whatever the zoom or the page width
  // (in desktop-site mode the page is wider than the screen, so a plain 17 px font was tiny). The panel stays at the bottom left above the button.
  function place() {
    const vv = window.visualViewport;
    if (!vv) return;
    const k = 1 / vv.scale, vis = vv.width * vv.scale;   // visible width in screen pixels
    ids.forEach(id => {
      const el = document.querySelector(id);
      if (!el || el.style.display !== 'block') return;
      const set = (n, v) => el.style.setProperty(n, v, 'important');
      const w = Math.min(vis * 0.96, 480);
      set('width', w + 'px'); set('max-width', w + 'px');
      set('max-height', Math.max(120, (vv.height * 0.96 - 70 * k) / k) + 'px');
      set('right', 'auto'); set('bottom', 'auto');
      set('transform-origin', '0 0'); set('transform', 'scale(' + k + ')');
      set('left', (vv.offsetLeft + 8 * k) + 'px');
      set('top', (vv.offsetTop + vv.height * 0.96 - 56 * k - el.offsetHeight * k) + 'px');
    });
  }
  if (window.visualViewport) { window.visualViewport.addEventListener('resize', place); window.visualViewport.addEventListener('scroll', place); }
  window.addEventListener('resize', place);
  setInterval(place, 400);
})();
