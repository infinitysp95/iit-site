// ==UserScript==
// @name         IIT Public
// @namespace    illy-general
// @version      1.1.18
// @description  IIT (ISP Illy Tools) Public Bundle for Illyriad: Illy menu, CitySend (save and send city trades), HubSend (Trade Hub trades), PrestigeSend (send resources in a chosen split), CityGrid, MapNotes (World Map circles and notes), CheckDistance, Dashboard (the floating City Dashboard) and UI (black and gold page theme). No city lists or account names are included: the scripts read the cities of whichever account is logged in. Install only this one.
// @match        https://elgea.illyriad.co.uk/*
// @exclude      https://elgea.illyriad.co.uk/Account/*
// @grant        none
// @updateURL    https://infinitysp.net/iit/IIT_Public.user.js
// @downloadURL  https://infinitysp.net/iit/IIT_Public.user.js
// @run-at       document-start
// ==/UserScript==

// Sections written for document-idle (CitySend, HubSend, Military) run through this: at once when the page is parsed, otherwise when it is.
function __illyLate(fn) {
  if (document.readyState !== 'loading') fn(); else document.addEventListener('DOMContentLoaded', fn, { once: true });
}

// ======================= IllyMenu 0.5.68 =======================

/*
  REGISTER (put this in any other illy script; works whatever the load order):
    (window.__illyMenuQ = window.__illyMenuQ || []).push({
      group: 'Trades',                       // heading in the menu
      label: 'City Send',                    // text, or a function returning text (re-read each time the menu opens)
      onClick: () => { ... },                // runs when the entry is clicked
      keepOpen: false,                       // true = menu stays open after click (for toggles)
      top: false,                            // true = a line item at the top of the menu, with no group heading to open
      list: () => [{ label, onClick }],      // instead of label and onClick: lines made each time the menu opens (the Trades group lists hubs); an empty list shows the line its 'empty' text
      gear: () => { ... }                    // optional, top items only: a small gear at the right end of the line that runs this
    });
  Scripts should also listen for the 'illymenu-ready' event and, if they show fallback buttons, hide them.
*/

(function () {
  'use strict';
  const W = window;
  if (W.IllyMenu) return;

  // ---------- settings ----------
  const ICON_TOP = '2px';      // distance from the top of the window
  const ICON_RIGHT = '2px';    // distance from the right of the window
  const ICON_SIZE = 28;        // px (was 32)

  // Menu order of the groups (related groups next to each other); a group not listed here goes after these, in the order it was added.
  const GROUP_ORDER = ['Illy Tools', 'Cities', 'Trades', 'Military', 'Population', 'Inventory', 'Battle'];
  // Groups shown under one heading: the City Send and Hub Send scripts keep their own group names, the menu joins them here.
  const GROUP_ALIAS = { 'City Trades': 'Trades', 'Hub Trades': 'Trades' };
  const groupOf = it => GROUP_ALIAS[it.group] || it.group || 'Scripts';

  const items = [];

  // Menu colours (the dark cyan look of the Userscripts Theme Guide; orange stays for a Save mode that is ON) and the Matrix rain behind the open list (user request, 29 Nov):
  // two faint layers of green glyph columns fall slowly behind the entries; the layers are SVG tiles drawn here, animated by background-position, so no script runs while the menu is open.
  // 3 Dec (user): the Retro Blue menu is baby blue (#b8e3fb) where it was cyan (#2de2e6)
  const MX = {
    bright: '#b8e3fb', text: '#d6e6f7', dim: '#7f95ad', hover: '#e4f4ff', edge: '#1f4a6e', panel: '#0d1626', fillTop: '#12304a', fillBot: '#0b1d31',
    glow: 'rgba(184,227,251,.35)', glowSoft: 'rgba(184,227,251,.18)', hoverBg: 'rgba(184,227,251,.12)', font: "'Segoe UI',Arial,sans-serif",
    rainColour: '#ff8a1a', rainOpacity: 0.8   // rain brightness; 0 turns the rain off
  };
  const GLYPHS = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎ0123456789αβγδεζηθικλμνξπρστφχψωΓΔΘΛΞΠΣΦΨΩ';
  function rainTile(w, h, cols, rows, seed, colour, fill, kk) {   // fill and kk (a colour and a brightness factor) are used only by the Black and Gold rain; every other call keeps MX.rainColour   // one tile of falling columns; the tile repeats downward, so the top and bottom fade to nothing
    let n = seed, r = () => (n = (n * 9301 + 49297) % 233280) / 233280, out = '';
    for (let c = 0; c < cols; c++) {
      const x = Math.round((c + 0.5) * w / cols), start = Math.floor(r() * rows * 0.4), len = 4 + Math.floor(r() * (rows - 4 - start));
      for (let k = 0; k < len; k++) {
        const y = Math.round((start + k + 1) * h / (rows + 1)), op = ((0.12 + 0.88 * (k + 1) / len) * (kk || 1)).toFixed(2);
        out += '<text x="' + x + '" y="' + y + '" fill="' + (fill || MX.rainColour) + '" fill-opacity="' + op + '">' + GLYPHS[Math.floor(r() * GLYPHS.length)] + '</text>';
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
  #illy-menu-btn{position:fixed;top:${ICON_TOP};right:${ICON_RIGHT};min-width:0 !important;height:calc(${ICON_SIZE}px*var(--illy-s,1));z-index:2147483647;border-radius:calc(${ICON_SIZE / 2}px*var(--illy-s,1));border:1px solid ${MX.edge};background:linear-gradient(180deg,${MX.fillTop},${MX.fillBot});color:#2de2e6;font:bold calc(17px*var(--illy-s,1)) ${MX.font};line-height:calc(${ICON_SIZE - 2}px*var(--illy-s,1));text-align:center;padding:0 calc(16px*var(--illy-s,1)) !important;width:auto !important;letter-spacing:.02em;cursor:pointer;opacity:.9}
  #illy-menu-btn:hover{opacity:1;border-color:${MX.bright};box-shadow:0 0 12px ${MX.glow}}
  html[data-city-save="1"] #illy-menu-btn,html[data-hub-save="1"] #illy-menu-btn{background:#d97a00;border-color:#7a4300;color:#fff;opacity:1;box-shadow:0 0 0 3px rgba(217,122,0,.45)}
  #illy-menu-list{display:none;position:fixed;top:calc(${ICON_TOP} + ${ICON_SIZE + 4}px*var(--illy-s,1));right:${ICON_RIGHT};z-index:2147483647;min-width:calc(220px*var(--illy-s,1));background:${MX.panel};border:1px solid ${MX.edge};border-radius:6px;padding:4px 0;box-shadow:0 0 18px ${MX.glowSoft},0 4px 14px rgba(0,0,0,.6);font:calc(13px*var(--illy-s,1)) ${MX.font};color:${MX.text};max-height:calc(100vh - ${ICON_SIZE + 12}px*var(--illy-s,1));overflow-y:auto}
  #illy-menu-list .im-head{padding:calc(4px*var(--illy-s,1)) calc(10px*var(--illy-s,1)) calc(2px*var(--illy-s,1));font-size:calc((11px + 2pt)*var(--illy-s,1));font-weight:bold;color:${MX.bright} !important;text-transform:uppercase;letter-spacing:.04em;cursor:pointer;user-select:none}
  #illy-menu-list .im-head:hover{color:${MX.hover} !important;background:${MX.hoverBg};text-shadow:0 0 6px ${MX.bright},0 0 12px ${MX.glow}}
  #illy-menu-list .im-item{display:block;width:100%;text-align:left;background:none;border:0;padding:calc(5px*var(--illy-s,1)) calc(12px*var(--illy-s,1));font:calc((13px + 2pt)*var(--illy-s,1)) ${MX.font};color:${MX.text};cursor:pointer}
  #illy-menu-list .im-row{position:relative}
  #illy-menu-list .im-gear{position:absolute;right:calc(10px*var(--illy-s,1));top:50%;transform:translateY(-50%);cursor:pointer;font-size:calc(34px*var(--illy-s,1));line-height:1;color:${MX.text};padding:calc(2px*var(--illy-s,1)) calc(4px*var(--illy-s,1))}
  #illy-menu-list .im-gear:hover{color:${MX.hover}}
  html[data-illy-theme="gold"] #illy-menu-list .im-gear{color:#e8e0c8}
  html[data-illy-theme="gold"] #illy-menu-list .im-gear:hover{color:#fff3c9}
  html[data-illy-theme="hybrid"] #illy-menu-list .im-gear{color:#fff !important}
  html[data-illy-theme="hybrid"] #illy-menu-list .im-gear:hover{color:#f0cf80 !important}
  #illy-menu-list .im-sel{width:calc(100% - 16px);margin:2px 8px;border-radius:3px;cursor:pointer}
  #illy-menu-list .im-item.im-sel{background:#08111e !important;border:1px solid #1c3350 !important;color:#d6e6f7 !important}   /* the dark dropdown of the Battle Calculator (user, 3 Dec): Retro Blue and Hybrid BG; the other themes below keep their tint */   /* the Select Trade Hub dropdown follows the theme (user, 3 Dec): cyan in Retro Blue and Hybrid BG, gold in Black and Gold, tinted in the colour themes */
  #illy-menu-list .im-sel option{background:#08111e;color:#d6e6f7}
  #illy-menu-list .im-item.im-sub{padding:calc(3px*var(--illy-s,1)) calc(12px*var(--illy-s,1)) calc(3px*var(--illy-s,1)) calc(30px*var(--illy-s,1)) !important;margin:0 !important;height:auto !important;min-height:0 !important;line-height:1.25 !important;font-size:calc((11px + 2pt)*var(--illy-s,1)) !important}
  #illy-menu-list .im-sel.im-sub{width:calc(100% - 30px*var(--illy-s,1) - 8px) !important;box-sizing:border-box !important;margin:calc(2px*var(--illy-s,1)) 8px calc(2px*var(--illy-s,1)) calc(30px*var(--illy-s,1)) !important;padding:calc(2px*var(--illy-s,1)) calc(4px*var(--illy-s,1)) !important;height:auto !important;min-height:0 !important}
  #illy-menu-list .im-item.im-sub{color:#b8e3fb;text-shadow:0 0 6px rgba(150,215,250,.55),0 0 12px rgba(150,215,250,.25)}   /* try (user, 3 Dec): grouped entries are baby blue in Retro Blue and Hybrid BG; Black and Gold and the colour themes keep their own colour */
  #illy-menu-list .im-item.im-sub:hover{color:${MX.hover}}
  #illy-menu-list .im-item:hover{background:${MX.hoverBg};color:${MX.hover}}
  #illy-menu-list .im-close{margin-top:calc(4px*var(--illy-s,1));border-top:1px solid ${MX.dim};color:${MX.dim}}
  #illy-menu-list .im-empty{padding:6px 12px;color:${MX.dim}}
  `;
  // Black and gold theme (user request, 2 Dec): the Dashboard's Settings box sets localStorage illyTheme ('blue' or 'gold') and the attribute data-illy-theme on <html>; this script and the Dashboard both read it at load.
  // Themes (user, 2 Dec): every Black and Gold rule above is copied once for each of Black and Gray, Green, Lavender, Pink and Peach, with the gold and tan colours given the hue of that theme at the same brightness (reds and blues stay), selector data-illy-theme="<key>".
  const THEME_TINTS = { gray: '#c9c9c9', green: '#b8e6b0', lavender: '#dccafd', pink: '#f2b8d0', peach: '#f2cfa6' };
  function themeCss(css) {
    const gy = (r, g, b) => (r >= g && g >= b && r - b >= 24) ? 0.3 * r + 0.59 * g + 0.11 * b : null;
    const lines = css.split('\n').filter(l => l.includes('data-illy-theme="gold"'));
    return '\n' + Object.keys(THEME_TINTS).map(k => {
      const t = [1, 3, 5].map(i => parseInt(THEME_TINTS[k].slice(i, i + 2), 16)), L = 0.3 * t[0] + 0.59 * t[1] + 0.11 * t[2];
      const B = (k === 'lavender') ? 1.6 : 1, tint = y => { if (y > 80) y *= B; return t.map(c => Math.round(y <= L ? c * y / L : c)); };   // Lavender Bliss: light text is lifted (user, 2 Dec: too dark)
      return lines.map(l => l.replace(/data-illy-theme="gold"/g, 'data-illy-theme="' + k + '"')
        .replace(/#([0-9a-f]{6})\b/gi, (m, h) => { const y = gy(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4), 16)); return y == null ? m : '#' + tint(y).map(c => c.toString(16).padStart(2, '0')).join(''); })
        .replace(/rgba\((\d+),\s*(\d+),\s*(\d+),/g, (m, r, g, b) => { const y = gy(+r, +g, +b); return y == null ? m : 'rgba(' + tint(y).join(',') + ','; })).join('\n');
    }).join('\n');
  }
  const getTheme = () => { try { const t = localStorage.getItem('illyTheme'); return ['gold', 'gray', 'green', 'lavender', 'pink', 'peach', 'hybrid'].indexOf(t) >= 0 ? t : 'blue'; } catch (e) { return 'blue'; } };
  document.documentElement.setAttribute('data-illy-theme', getTheme());
  const GOLD_CSS = `
  html[data-illy-theme="gold"] #illy-menu-btn{border-color:#d4a84b;background:#000;color:#fff}
  html[data-illy-theme="gold"] #illy-menu-btn:hover{border-color:#f0cf80;box-shadow:0 0 12px rgba(240,207,128,.4)}
  html[data-illy-theme="gold"] #illy-menu-list{background-color:#0a0a0a;border-color:#8a7a4a;box-shadow:0 0 18px rgba(212,168,75,.18),0 4px 14px rgba(0,0,0,.6);color:#e8e0c8}
  html[data-illy-theme="gold"] #illy-menu-list::before{background:rgba(8,8,8,${(1 - MX.rainOpacity).toFixed(2)})}
  html[data-illy-theme="gold"] #illy-menu-list .im-head{color:#f0cf80 !important}
  html[data-illy-theme="gold"] #illy-menu-list .im-head:hover{color:#fff3c9 !important;background:rgba(240,207,128,.12);text-shadow:0 0 6px #f0cf80,0 0 12px rgba(240,207,128,.35)}
  html[data-illy-theme="gold"] #illy-menu-list .im-item{color:#e8e0c8}
  html[data-illy-theme="gold"] #illy-menu-list .im-item:hover{background:rgba(240,207,128,.12);color:#fff3c9}
  html[data-illy-theme="gold"] #illy-menu-list .im-close{border-top-color:#8a7a4a;color:#9a8a5a}
  html[data-illy-theme="gold"] #illy-menu-list .im-empty{color:#9a8a5a}
  html[data-illy-theme="gold"] #illy-menu-list .im-item.im-sel{background:#08111e !important;border:1px solid #1c3350 !important;color:#f0cf80 !important}
  html[data-illy-theme="gold"] #illy-menu-list .im-sel option{background:#08111e;color:#e8e0c8}`;
  // Rain colour per theme (user, 2 Dec): the colour themes rain in their own tint; the Black and Gold and Retro Blue rain stays yellow-gold. Added after themeCss so that the attribute and the id decide.
  // Matrix colour (user, 3 Dec): faint yellow in every theme, white in Fade to Black (data-illy-theme="gray"); the Dashboard's Settings page (Matrix Color, localStorage illyMatrixColor) overrides it. One style element holds the rain of the current theme and is rebuilt when the theme or the setting changes.
  const RAIN_THEME_CSS = () => '';
  const rainChoice = () => { let c = ''; try { c = localStorage.getItem('illyMatrixColor') || ''; } catch (e) { c = ''; } if (/^#[0-9a-f]{6}$/i.test(c)) return { col: c, k: 0.85 }; return document.documentElement.getAttribute('data-illy-theme') === 'gray' ? { col: '#ffffff', k: 0.6 } : { col: '#ffe27a', k: 0.55 }; };
  function applyRain() {
    let st = document.getElementById('illy-rain-style');
    if (MX.rainOpacity <= 0) { if (st) st.remove(); return; }
    if (!st) { st = document.createElement('style'); st.id = 'illy-rain-style'; document.head.appendChild(st); }
    const R = rainChoice();
    st.textContent = 'html #illy-menu-list{background-image:' + rainTile(96, 190, 6, 14, 7, null, R.col, R.k) + ',' + rainTile(132, 260, 8, 18, 23, null, R.col, R.k) + '}';
  }
  // Hybrid BG (user, 2 Dec): the cyan menu with white group names and entries that turn gold under the cursor (the Font Heading Color, Global rule of the Dashboard is more specific and wins)
  const HYBRID_CSS = `
  html[data-illy-theme="hybrid"] #illy-menu-btn{color:#fff !important}
  html[data-illy-theme="hybrid"] #illy-menu-list .im-head{color:#fff !important}
  html[data-illy-theme="hybrid"] #illy-menu-list .im-item{color:#fff !important}
  #illy-menu-list .im-item[data-im="City Dashboard"]{text-shadow:0 0 8px color-mix(in srgb,currentColor 55%,transparent),0 0 16px color-mix(in srgb,currentColor 25%,transparent)}   /* a subtle glow in the text colour of the theme (user, 3 Dec) */
  html[data-illy-theme="blue"] #illy-menu-list .im-head{color:#fff !important}   /* Retro Blue (user, 3 Dec): the group headings (Illy Tools, Cities, ...) are white too */
  html[data-illy-theme="blue"] #illy-menu-list .im-item:not(.im-sub):not(.im-sel){color:#fff !important}   /* Retro Blue (user, 3 Dec): the entries are white, the entries under a group stay baby blue */
  html[data-illy-theme="hybrid"] #illy-menu-list .im-item.im-sel.im-sel{background:#08111e !important;color:#d6e6f7 !important;border-color:#1c3350 !important}
  html[data-illy-theme="hybrid"] #illy-menu-list .im-item.im-sub{color:#b8e3fb !important;text-shadow:0 0 6px rgba(150,215,250,.55),0 0 12px rgba(150,215,250,.25)}
  html[data-illy-theme="hybrid"] #illy-menu-list .im-item:hover,html[data-illy-theme="hybrid"] #illy-menu-list .im-item:active{background:rgba(240,207,128,.12);color:#f0cf80 !important;text-shadow:0 0 6px #f0cf80,0 0 12px rgba(240,207,128,.35) !important}   /* the hover glow is gold too (user, 4 Dec): the entries under a group kept their baby blue glow under gold text */
  html[data-illy-theme="hybrid"] #illy-menu-list .im-head:hover{color:#f0cf80 !important;background:rgba(240,207,128,.12);text-shadow:0 0 6px #f0cf80,0 0 12px rgba(240,207,128,.35)}`;
  const cssAll = css + RAIN_CSS + GOLD_CSS;

  // The button and the list follow the width of the browser window: full size from 1600 px wide, then smaller as the window narrows (83% at 1300 px,
  // 75% from about 1150 px). The height is not used: a short window already limits the list through its own max-height and scrolling.
  function applyScale() {
    const k = Math.max(0.75, Math.min(1, (W.innerWidth + 200) / 1800));
    document.documentElement.style.setProperty('--illy-s', k.toFixed(3));
  }

  function build() {
    applyScale();
    W.addEventListener('resize', applyScale);
    const style = document.createElement('style');
    style.textContent = cssAll + themeCss(cssAll) + RAIN_THEME_CSS() + HYBRID_CSS;
    document.head.appendChild(style);
    applyRain();
    document.addEventListener('illy-theme-changed', applyRain);
    document.addEventListener('illy-rain-changed', applyRain);
    new MutationObserver(applyRain).observe(document.documentElement, { attributes: true, attributeFilter: ['data-illy-theme'] });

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
        b.setAttribute('data-im', it.label);   // lets a style rule name one line (the City Dashboard glow)
        b.textContent = text(it.label);
        b.addEventListener('click', e => {
          e.stopPropagation();
          try { it.onClick && it.onClick(); } catch (err) { console.error('[IllyMenu] entry failed', err); }
          if (it.keepOpen) render(); else list.style.display = 'none';
        });
        if (it.gear) {   // a gear at the right end of the same line
          const row = document.createElement('div'), g = document.createElement('span');
          row.className = 'im-row'; g.className = 'im-gear'; g.textContent = '⚙'; g.title = 'Settings';
          g.addEventListener('click', e => { e.stopPropagation(); try { it.gear(); } catch (err) { console.error('[IllyMenu] gear failed', err); } list.style.display = 'none'; });
          row.appendChild(b); row.appendChild(g); list.appendChild(row);
        } else list.appendChild(b);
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
        items.filter(it => !it.top && groupOf(it) === g).sort((x, y) => (y.first ? 1 : 0) - (x.first ? 1 : 0)).reduce((a, it) => { if (!it.list) return a.concat([it]); let l = []; try { l = it.list() || []; } catch (err) { console.error('[IllyMenu] list failed', err); } return a.concat(l.length ? l : [{ label: it.empty || 'Nothing to list', onClick: () => {} }]); }, []).forEach(it => {   // an entry with first: true goes to the top of its group
          if (it.select && it.select.hide && it.select.hide()) return;
          if (it.select) {   // a dropdown line (Trades, Select Trade Hub): choosing an option runs onChange(value) and closes the menu
            let ops = []; try { ops = it.select.options() || []; } catch (err) { console.error('[IllyMenu] select failed', err); }
            const sel = document.createElement('select');
            sel.className = 'im-item im-sel im-sub';
            sel.innerHTML = '<option value="">' + text(ops.length ? it.select.placeholder : (it.select.empty || it.select.placeholder)) + '</option>' + ops.map(o => '<option value="' + String(o.value).replace(/"/g, '') + '">' + text(o.label) + '</option>').join('');
            sel.addEventListener('click', e => e.stopPropagation());
            sel.addEventListener('change', e => { e.stopPropagation(); const v = sel.value; if (!v) return; try { it.select.onChange(v); } catch (err) { console.error('[IllyMenu] select failed', err); } list.style.display = 'none'; });
            list.appendChild(sel);
            return;
          }
          const b = document.createElement('button');
          b.className = 'im-item im-sub';
          b.textContent = text(it.label);
          b.addEventListener('click', e => {
            e.stopPropagation();
            try { it.onClick && it.onClick(); } catch (err) { console.error('[IllyMenu] entry failed', err); }
            if (it.keepOpen) render(); else list.style.display = 'none';
          });
          list.appendChild(b);
        });
      });
      // the ✕ Close entry was removed (user, 2 Dec): the menu closes with the Illy button, a click outside it or Escape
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
  }

  // ---------- registration: drain anything queued earlier, then take new entries directly ----------
  function add(item) { if (item && ((item.label && item.onClick) || item.list || item.select)) items.push(item); }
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

// ======================= UI 0.13.270 =======================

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
    activeCityBox: true,        // the active city's row in the city dropdown (div.cityMenu.selected): near black, gold text, gold border, gold left bar and glow, as a style sheet rule (moved here from CityList, 28 Nov); false = off. Desktop only: the phone bundle is spliced with false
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
    sendEdge: '#b9a56a',                                     // edge of the Global Chat Send (the pale gold of the whisper Send and the city cards, user 2 Dec: the game's own edge was brighter); '' = the game's edge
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
  // Apply Theme to Game Pages (Dashboard Settings box, localStorage illyThemePages = '1', user 2 Dec; applied at once, no reload: the Dashboard sends the event illy-theme-changed): with one of the colour themes chosen (illyTheme: Fade to Black,
  // Green, Lavender, Soft Pink, Peach), every gold or tan colour of this script (the THEME values, read through getters, and the colours in its style sheets, rebuilt from their original text) takes the hue of that theme at the same
  // brightness; reds, blues and grays stay. Inline colours that a module wrote once stay until that module draws again (the next tick or the next page).
  const PAGE_TINTS = { blue:'#b8e3fb', gray: '#c9c9c9', green: '#b8e6b0', lavender: '#dccafd', pink: '#f2b8d0', peach: '#f2cfa6' };
  let pageTint = '';   // empty while the script builds its style sheets (so they are kept in their original colours), set by applyPageTheme at the end
  const readPageTint = () => { try { return localStorage.getItem('illyThemePages') === '1' ? PAGE_TINTS[localStorage.getItem('illyTheme') || 'blue'] || '' : ''; } catch (e) { return ''; } };
  const recolour = s => {
    if (!pageTint) return s;
    const t = [1, 3, 5].map(i => parseInt(pageTint.slice(i, i + 2), 16)), L = 0.3 * t[0] + 0.59 * t[1] + 0.11 * t[2];
    const gy = (r, g, b) => (r >= g && g >= b && r - b >= 24 && g - b >= 12) ? 0.3 * r + 0.59 * g + 0.11 * b : null;
    const B = (pageTint === '#dccafd') ? 1.6 : 1, tint = y => { if (y > 80) y *= B; return t.map(c => Math.round(y <= L ? c * y / L : c)); };   // Lavender Bliss: light text is lifted (user, 2 Dec: too dark)
    return s.replace(/(#|%23)([0-9a-f]{6})(?![0-9a-f])/gi, (m, pre, h) => { const y = gy(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4), 16)); return y == null ? m : pre + tint(y).map(c => c.toString(16).padStart(2, '0')).join(''); })
      .replace(/rgba\((\d+),\s*(\d+),\s*(\d+),/g, (m, r, g, b) => { const y = gy(+r, +g, +b); return y == null ? m : 'rgba(' + tint(y).join(',') + ','; });
  };
  Object.keys(THEME).forEach(k => { if (typeof THEME[k] === 'string') { const v = THEME[k]; Object.defineProperty(THEME, k, { get: () => recolour(v), enumerable: true, configurable: true }); } });
  let lite = false;   // light mode, see checkLite
  const pageSheets = [];   // [style element, its original CSS text]
  const setSheet = (el, css) => { const e = pageSheets.find(x => x[0] === el); if (e) e[1] = css; else pageSheets.push([el, css]); el.textContent = recolour(css); };
  const applyPageTheme = () => { pageTint = readPageTint(); pageSheets.forEach(x => { x[0].textContent = recolour(x[1]); }); };
  const BAR_FILL = 'linear-gradient(90deg, ' + THEME.gold + ', ' + THEME.goldDark + ')';
  const BAR_GLOW = '0 0 8px ' + THEME.goldGlow;
  // Progress Bar Color (Dashboard Settings box, localStorage illyBarColor, user 2 Dec): one colour for every bar this module draws; '' = the gold above. The inline !important of the fills beats any style sheet, so it is read here.
  const barColor = () => { try { const c = localStorage.getItem('illyBarColor') || ''; return /^#[0-9a-f]{6}$/i.test(c) ? c : ''; } catch (e) { return ''; } };
  const barFill = () => { const c = barColor(); if (!c) return recolour(BAR_FILL); const d = [1, 3, 5].map(k => Math.round(parseInt(c.slice(k, k + 2), 16) * 0.7)).join(','); return 'linear-gradient(90deg, ' + c + ', rgb(' + d + '))'; };
  const barGlow = () => { const c = barColor(); return c ? '0 0 8px rgba(' + [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16)).join(',') + ',.45)' : recolour(BAR_GLOW); };

  // =====================================================================================
  // CORE: settings, module registry, one tick loop, menu entries
  // =====================================================================================
  // The script starts at document-start, before the page has a head or a body, so a style sheet goes into the head when there is one and into the root element
  // when not (the browser keeps it either way); the game's own look then never gets a first paint.
  const addStyle = el => { pageSheets.push([el, el.textContent]); return (document.head || document.documentElement).appendChild(el); };
  console.log('[UI] 0.12.0 start: readyState ' + document.readyState + ', head ' + (document.head ? 'yes' : 'no') + ', body ' + (document.body ? 'yes' : 'no') + ', ' + Math.round(performance.now()) + ' ms after navigation start');
  // Diagnostic (user, 4 Dec: a tan flash on reload): says whether this script started before or after the browser's first paint
  try { const uiStart = Math.round(performance.now()); new PerformanceObserver(l => l.getEntries().forEach(e => console.log('[UI] ' + e.name + ' at ' + Math.round(e.startTime) + ' ms; this script started at ' + uiStart + ' ms, ' + (uiStart <= e.startTime ? 'BEFORE' : 'AFTER') + ' it'))).observe({ type: 'paint', buffered: true }); } catch (e) { /* no paint timing */ }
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

  // Light mode for the Cast Spell page (user, 4 Dec: Magic > Cast has about 40,000 elements and loaded very slowly, and scanning its elements is slow): decided from the address alone, with no element
  // count. On #/Magic/Cast only the modules in LITE_MODULES run (they look at the right column only), the page theme sheets stay on, so the right column keeps its themed look, and one small sheet
  // makes the content area dark by global rules (black background, light text, dark headers). Any other address: everything runs as usual.
  const LITE_FAST = ['chatRows', 'selectedTab', 'resourceText', 'cityNameOnly', 'progressBarsFast'];   // on a Magic page these also run straight after a page change (before the paint), so the game's own look does not flash (guide rule 9)
  const LITE_ENABLED = true;   // light mode on the Cast Spell page; switched off for a while on 4 Dec at the user's request and the page was very slow again, so it is on; false switches it off
  const LITE_MODULES = ['progressBars', 'progressBarsFast', 'chatRows', 'selectedTab', 'resourceText', 'cityNameOnly', 'iconDisc', 'anchorChat', 'dialogSend'];   // each looks only at the top bar, the images with class icon, the right column or the dialogs
  const LITE_RE = /^#\/Magic\/Cast(\/|$|\?)/i;   // the Cast Spell page only (#/Magic/Cast, user, 4 Dec), not the other Magic tabs and no other address; no word boundary, a backslash b in this file once became a backspace character
  const liteStyle = document.createElement('style');
  liteStyle.id = 'illy-lite';
  liteStyle.textContent = '#contentTD,#contentTD *:not(input):not(select):not(textarea):not(button):not(img):not(canvas){background-color:transparent !important;border-color:#1c1c1c !important}#contentTD{background:#000 !important}#contentTD .ui-accordion-header{background:#161616 !important;background-image:none !important;border:1px solid #333 !important}' +
    // the opened spell panel keeps the game's paper picture: dark, no picture
    '#contentTD .ui-accordion-content{background:#101010 !important;background-image:none !important}' +
    '';   // the gold picture bars between the spells (jQuery accordion headers) are dark (user, 4 Dec)
  // The spell names (the accordion headers) are light gray, not gold, on every Magic page (user, 4 Dec: Cast Spell, Active Spells, Magic Overview); one small sheet, no module and no element scan, so it does not slow the page
  const MAGIC_RE = /^#\/Magic(\/|$|\?)/i;
  const magicStyle = document.createElement('style');
  magicStyle.id = 'illy-magic-text';
  magicStyle.textContent = '#contentTD .ui-accordion-header,#contentTD .ui-accordion-header *{color:#c9c9c9 !important;-webkit-text-fill-color:#c9c9c9 !important}' +
    '#contentTD .ui-accordion-header{border-color:#333 !important;outline:0 !important}';   // the spell bars have a dark border, not the theme's gold one, on every Magic page (user, 4 Dec: the gold outline on Active Spells)
  function checkMagicText() {
    const want = MAGIC_RE.test(location.hash);
    if (want === !!magicStyle.parentNode) return;
    if (want) (document.head || document.documentElement).appendChild(magicStyle); else magicStyle.remove();
  }
  function checkLite() {
    checkMagicText();
    let off = false; try { off = localStorage.getItem('illyLiteOff') === '1'; } catch (e) { /* no storage */ }   // localStorage illyLiteOff = 1: no light mode, for measuring the full UI on a Magic page
    const want = LITE_ENABLED && !off && LITE_RE.test(location.hash);
    if (want === lite) return lite;
    lite = want;
    if (lite) (document.head || document.documentElement).appendChild(liteStyle); else liteStyle.remove();
    console.log('[UI] light mode ' + (lite ? 'on' : 'off') + ' (' + location.hash + ')');
    return lite;
  }
  const slowTold = {};   // a module that takes over 30 ms is named once in the console with its time, so the slow one on the real page is found by measuring (user, 4 Dec)
  const timed = (m, fn) => { const t = performance.now(); fn(); const d = performance.now() - t; if (d > 30 && !slowTold[m.id]) { slowTold[m.id] = 1; console.warn('[UI] slow module ' + m.id + ': ' + Math.round(d) + ' ms on ' + document.getElementsByTagName('*').length + ' elements'); } };
  function tick() { const lt = checkLite(); MODULES.forEach(m => { if (lt && LITE_MODULES.indexOf(m.id) < 0) return; try { timed(m, () => m.run(isOn(m))); } catch (e) { console.error('[UI] ' + m.id, e); } }); }

  const onCommandersPage = () => /Military\/Commanders/i.test(location.hash);

  // ---------- Anchor PC Box (user, 2 Dec) ----------
  // Setting (the Dashboard's Settings box, "Anchor PC Box"): localStorage illyAnchorChat = '1'. On: every whisper window (a jQuery UI dialog whose title id starts ui-dialog-title-whisper) moves into a Chat tab
  // beside Friends and Notes in #DockedFriends, and a < and > arrow switch between several chats; a new whisper is shown at once. Off: the windows float again. The tab strip was not seen when this was written, so the
  // three tabs are given equal widths by a style rule and the pane takes the height of the Friends list; the closed state of a window is its inline display:none (set by the dialog's own close).
  const anchorOn = () => { try { return localStorage.getItem('illyAnchorChat') === '1'; } catch (e) { return false; } };
  const ccOrig = new WeakMap();
  // The game's own pop-out icon of Global Chat and Alliance Chat, copied when it can be found in #DockedChat (an element or picture whose title, class, id or file name says pop out, undock or detach); the drawing is used otherwise. The one found is written to the console once ([UI] chat icon).
  let ccNative, ccNativeTold = false;
  function ccIcon() {
    if (!ccNative || !ccNative.isConnected) {
      const dc = document.getElementById('DockedChat');
      const hit = dc && [...dc.querySelectorAll('*')].find(e => !e.closest('#illy-chat-pane') && e.offsetWidth > 4 && e.offsetWidth < 40 && e.offsetHeight < 40 && /pop.?out|undock|detach|float|new.?window/i.test((e.title || '') + ' ' + (typeof e.className === 'string' ? e.className : '') + ' ' + e.id + ' ' + (e.getAttribute('src') || '') + ' ' + (e.getAttribute('data-original-title') || '')));
      ccNative = hit || null;
      if (hit && !ccNativeTold) { ccNativeTold = true; console.log('[UI] chat icon copied from the game: ' + hit.outerHTML.slice(0, 200)); }
    }
    if (!ccNative) return CC_ICON;
    const c = ccNative.cloneNode(true);
    c.removeAttribute('id'); c.removeAttribute('onclick'); c.style.pointerEvents = 'none'; c.style.display = 'inline-block'; c.style.position = 'static'; c.style.margin = '0';
    return c.outerHTML;
  }
  // The pop-out icon of the game's own chats (two joined squares, orange), drawn as a small picture, used for the Dock mark of a floating chat and the pop-out icon of the Chat tab (complaint 9, 3 Dec).
  const CC_ICON = '<svg viewBox="0 0 12 12" width="13" height="13" style="vertical-align:middle;pointer-events:none"><rect x="1" y="4" width="6.5" height="6.5" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="4.5" y="1" width="6.5" height="6.5" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>';
  const ccSig = new WeakMap(), ccUnread = new WeakSet();   // ccSig: length of each docked chat's message text at the last look; ccUnread: chats with a message not yet seen
  const ccSeen = new WeakSet(),ccFree = new WeakSet();   // ccFree: windows the user has floated again with the pop-out icon; they are not docked again
  const CC_EXTRA = 110;   // px: while the Chat tab is open the box grows by this much, so the messages have room (the Friends box is 170 px high, which left about 80 px for them)
  let ccBoxH = null, ccBoxInline = '';   // the Friends box's own height and its inline height, read once, so the Chat tab can grow it by CC_EXTRA
  let ccIdx = 0, ccSel = false, ccH = 0, ccInit = false;   // ccInit: the Chat tab is the open tab once after the page loads (user, 2 Dec); a later click on Friends or Notes is respected
  const ccStyle = document.createElement('style');
  ccStyle.textContent = [
    'html.icc-open #DockedChat{height:var(--icc-dc) !important}',   // the Chat tab open: Global Chat fills the column (see ccShrinkChat)
    'html.icc-open #DockedChat .icc-k{height:max(40px,calc(var(--icc-dc) - var(--icc-k))) !important;min-height:0 !important}',
    'html[data-illy-chat] #FriendsBtn{left:0 !important;width:81px !important}',
    'html[data-illy-chat] #illy-mn-tab{left:82px !important;width:81px !important}',
    'html[data-illy-chat] #illy-chat-tab{left:164px !important;width:81px !important}',
    '#illy-chat-pane{display:none;flex-direction:column;position:absolute;top:22px;width:245px;overflow:hidden;box-sizing:border-box;background:#1c1c1c}',
    '#illy-chat-pane .icc-bar{flex:none;display:flex;align-items:center;justify-content:space-between;min-height:32px;padding:2px 4px;background:#1c1c1c;color:#e8d9a8;font-weight:700;border-bottom:1px solid #2a2a2a}',
    '#illy-chat-pane .icc-p{cursor:pointer;padding:0 10px;font-size:18px;line-height:1;user-select:none}',
    '#illy-chat-pane .icc-a{cursor:pointer;padding:0 14px;font-size:34px;font-weight:400;line-height:.7;user-select:none}',
    '#illy-chat-pane .icc-a:hover,#illy-chat-pane .icc-p:hover{color:#fff}',
    '#illy-chat-pane .icc-nav{display:flex;align-items:center;gap:8px}',
    // a new message in a docked chat that is not the shown one (tester item 10, v1.1.14): the arrow on that chat's side glows slowly (2.4 s cycle, a colour fade and a soft shadow, never a blink); the Chat tab glows the same way while the tab is closed
    '@keyframes icc-glow{from{color:inherit;text-shadow:0 0 0 transparent}to{color:' + THEME.goldText + ';text-shadow:0 0 8px ' + THEME.gold + ',0 0 14px ' + THEME.goldGlow + '}}',
    '#illy-chat-pane .icc-a.icc-glow,#illy-chat-tab.icc-glow{animation:icc-glow 2.4s ease-in-out infinite alternate}',
    '#illy-chat-pane #icc-body{position:relative;flex:1 1 auto;min-height:0}',
    '#illy-chat-pane .icc-empty{padding:8px;color:#9a8a5a}',
    // the chat fills the space under the bar exactly: the messages above, the text box and Send in a row pinned to the bottom of that space
    '#illy-chat-pane div.ui-dialog{position:absolute !important;left:0 !important;right:0 !important;top:0 !important;bottom:0 !important;width:auto !important;height:auto !important;margin:0 !important;padding:0 !important;box-sizing:border-box;border:0 !important;box-shadow:none !important;display:block !important}',
    '#illy-chat-pane div.ui-dialog > .ui-dialog-titlebar{display:none !important}',   // the name and the close are in the bar above
    '#illy-chat-pane div.ui-dialog .ui-dialog-content{position:absolute !important;left:0 !important;right:0 !important;top:0 !important;bottom:32px !important;width:auto !important;height:auto !important;min-height:0 !important;max-height:none !important;overflow:auto;padding:2px 4px !important;box-sizing:border-box}',
    '#illy-chat-pane div.ui-dialog .icc-foot{position:absolute;left:0;right:0;bottom:0;height:32px;box-sizing:border-box;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;column-gap:6px;padding:0 4px 2px;border-top:1px solid #2a2a2a;background:#1c1c1c}',
    '#illy-chat-pane div.ui-dialog .icc-foot input.whisperSend{grid-column:1;min-width:60px !important;width:100% !important;max-width:100% !important;height:24px !important;padding-top:0 !important;padding-bottom:0 !important;box-sizing:border-box !important;margin:0 !important;top:0 !important;vertical-align:middle !important}',
    // the game's own Send button is hidden here and clicked by our own button, so no rule of the game can lay it over the text box
    '#illy-chat-pane div.ui-dialog .icc-hide{display:none !important}',
    // whatever the game does to its Send button (it rebuilds it, or puts it somewhere else after a pop-out), no button of the game's own can show inside the tab: only the messages and our row do
    '#illy-chat-pane div.ui-dialog button,#illy-chat-pane div.ui-dialog input[type=button],#illy-chat-pane div.ui-dialog input[type=submit],#illy-chat-pane div.ui-dialog a.button{display:none !important}',
    '#illy-chat-pane div.ui-dialog > :not(.ui-dialog-content):not(.icc-foot){display:none !important}',
    '#illy-chat-pane div.ui-dialog .icc-foot > span.icc-send{grid-column:2;width:64px;height:24px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;border:1px solid #b9a56a;border-radius:3px;background:#000;color:#e8d9a8;font:700 12px Arial,sans-serif;cursor:pointer;user-select:none}',
    '#illy-chat-pane div.ui-dialog .icc-foot > span.icc-send:hover{color:#fff;border-color:#e8d9a8}',
    '#illy-chat-pane div.ui-dialog .ui-dialog-buttonpane{display:none !important}',
    '#illy-chat-pane div.ui-dialog .ui-resizable-handle{display:none !important}',
    '#illy-chat-pane div.ui-dialog.icc-off{display:none !important}',
    // a floating chat gets the same layout as a docked one: the messages above with one scroll bar, the text box and Send together in a row at the bottom
    'div.ui-dialog.icc-float{overflow:hidden !important;min-height:150px !important}',   // the messages box is out of the flow, so a one-line chat would collapse to the title bar
    'div.ui-dialog.icc-float .ui-dialog-content{position:absolute !important;left:0 !important;right:0 !important;bottom:34px !important;height:auto !important;max-height:none !important;min-height:0 !important;overflow-y:auto !important;overflow-x:hidden !important;box-sizing:border-box !important}',
    'div.ui-dialog.icc-float .icc-flat{height:auto !important;max-height:none !important;min-height:0 !important;overflow:visible !important}',
    'div.ui-dialog.icc-float .ui-dialog-buttonpane,div.ui-dialog.icc-float .icc-hide{display:none !important}',
    'div.ui-dialog.icc-float .ui-dialog-content button,div.ui-dialog.icc-float .ui-dialog-content input[type=button],div.ui-dialog.icc-float .ui-dialog-content input[type=submit]{display:none !important}',
    'div.ui-dialog.icc-float .icc-foot{position:absolute;left:0;right:0;bottom:0;height:32px;box-sizing:border-box;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;column-gap:6px;padding:0 6px 2px;border-top:1px solid #2a2a2a;background:#1c1c1c}',
    'div.ui-dialog.icc-float .icc-foot input.whisperSend{grid-column:1;min-width:60px !important;width:100% !important;max-width:100% !important;height:24px !important;margin:0 !important;box-sizing:border-box !important;padding-top:0 !important;padding-bottom:0 !important}',
    'div.ui-dialog.icc-float .icc-foot > span.icc-send{grid-column:2;width:64px;height:24px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;border:1px solid #b9a56a;border-radius:3px;background:#000;color:#e8d9a8;font:700 12px Arial,sans-serif;cursor:pointer;user-select:none}',
    'span.icc-dock{position:absolute;right:34px;top:50%;margin-top:-9px;height:18px;line-height:18px;padding:0 5px;box-sizing:border-box;border:0;background:transparent;color:#f09a2a !important;font:700 12px Arial,sans-serif;cursor:pointer;z-index:5}',
    'span.icc-dock:hover{color:#fff !important}'
  ].join('\n');
  addStyle(ccStyle);
  function ccParts() { return { box: document.getElementById('DockedFriends'), fb: document.getElementById('FriendsBtn'), ft: document.getElementById('FriendsTab'), tab: document.getElementById('illy-chat-tab'), pane: document.getElementById('illy-chat-pane') }; }
  // The box (#DockedFriends) is made taller while the Chat tab is open and gets its own height back when Friends or Notes is opened.
  // The Chat tab makes its box CC_EXTRA px taller, which pushes Global Chat down and its text box and Send out of the window: the scrolling lists of Global Chat and Alliance Chat (#DockedChat) are made
  // as much shorter, and get their height back when the Chat tab is closed. A list that is not showing yet is measured the first time it is.
  // Global Chat with the Chat tab open (read from the real page on 2 Dec; the game also resets its inline heights every few seconds, so inline heights set here flickered):
  // #sideBar is a fixed-height column holding Next Events, #DockedFriends and #DockedChat. While the Chat tab is open #DockedChat takes all the room left under the other two, and every tall box
  // inside it keeps the distance to #DockedChat's height it has in the game's own layout (K). All of this is a CSS rule with !important driven by two custom properties, so the game's inline
  // heights cannot win, nothing is measured back (no feedback loop) and closing the Chat tab just removes the class.
  function ccShrinkChat() {
    const dc = document.getElementById('DockedChat'), root = document.documentElement;
    if (!dc) return;
    if (ccSel) {
      const side = dc.parentElement;
      const gameH = parseFloat(dc.style.height) || 0;   // the game's own inline height of #DockedChat (still in the DOM, only overridden)
      let target = 0;
      if (side) {
        let used = 0;
        [...side.children].forEach(e => { if (e !== dc) used += e.offsetHeight; });
        target = side.offsetHeight - used - (dc.offsetHeight - dc.clientHeight);
      }
      if (!(target > 150)) target = Math.max(150, gameH - CC_EXTRA);
      if (gameH) dc.dataset.iccGame = String(gameH);
      const game = parseFloat(dc.dataset.iccGame) || gameH;
      // every tall box inside: its K is taken once, from the game's own heights
      dc.querySelectorAll('*').forEach(el => {
        if (el.dataset.iccK !== undefined) return;
        if (el.offsetHeight <= 120) return;
        const inl = parseFloat(el.style.height), oy = getComputedStyle(el).overflowY;
        if (!(inl > 0) && oy !== 'auto' && oy !== 'scroll') return;
        const own = inl > 0 ? inl : el.offsetHeight;
        el.dataset.iccK = String(Math.round(game - own));
        el.style.setProperty('--icc-k', el.dataset.iccK + 'px');
        el.classList.add('icc-k');
      });
      root.style.setProperty('--icc-dc', Math.round(target) + 'px');
      root.classList.add('icc-open');
    } else {
      root.classList.remove('icc-open');
    }
  }
  function ccBoxApply() {
    ccShrinkChat();
    const { box, pane } = ccParts();
    if (!box || ccBoxH == null) return;
    box.style.height = ccSel ? (ccBoxH + CC_EXTRA) + 'px' : ccBoxInline;
    if (pane) pane.style.height = (ccBoxH - 22 + (ccSel ? CC_EXTRA : 0)) + 'px';
  }
  function ccShow(sel) {
    const { fb, ft, tab, pane } = ccParts();
    if (!tab || !pane) return;
    ccSel = sel;
    pane.style.display = sel ? 'flex' : 'none';
    tab.classList.toggle('selected', sel);
    if (sel) {
      if (ft) ft.style.display = 'none';
      if (fb) fb.classList.remove('selected');
      const np = document.getElementById('illy-mn-pane'), nt = document.getElementById('illy-mn-tab');
      if (np) np.style.display = 'none';
      if (nt) nt.classList.remove('selected');
    }
    ccBoxApply();
  }
  // The text box (input.whisperSend) and the Send button are moved into a row of their own at the bottom of the chat, so the messages scroll above them and the button never lies over the text.
  // Run on every tick: the game may rebuild its buttons when a message arrives, which put a new Send button in the window's own button pane (hidden here), so the foot always takes the Send button that
  // is there now (and drops the old one).
  // Moving a window in the page makes its messages box start again at the top; the game only scrolls it to the end when a new message arrives. So after a dock or a pop-out the box is scrolled to the end,
  // where the text box and Send are, and they are in view at once.
  const ccToEnd = d => setTimeout(() => { const c = d.querySelector('.ui-dialog-content'); if (c) c.scrollTop = c.scrollHeight; }, 60);
  const ccIsSend = b => /^\s*send\s*$/i.test(b.value || b.textContent || '');
  const ccTextBox = d => [...d.querySelectorAll('input.whisperSend')].find(i => !/^(button|submit)$/i.test(i.type) && !i.classList.contains('short'));
  // Our Send copies the look of the Send button of Global Chat (fill, font and size; the text colour, border and shadow stay the paler gold of the style rule, user 2 Dec), so the two are the same button.
  function ccLikeGlobalSend(own) {
    const gc = [...document.querySelectorAll('#DockedChat button, #DockedChat input[type=button], #DockedChat input[type=submit]')].find(b => !b.closest('#illy-chat-pane') && b.offsetWidth > 20 && b.offsetHeight > 10 && ccIsSend(b));
    if (!gc) return;
    const cs = getComputedStyle(gc), r = gc.getBoundingClientRect();
    ['background-color', 'background-image', 'border-radius', 'font-family', 'font-size', 'font-weight', 'letter-spacing', 'text-shadow'].forEach(k => { if (cs.getPropertyValue(k)) own.style.setProperty(k, cs.getPropertyValue(k), 'important'); });
    if (r.width > 20) own.style.setProperty('width', Math.round(r.width) + 'px', 'important');
    if (r.height > 10) own.style.setProperty('height', Math.round(r.height) + 'px', 'important');
    const box = own.parentNode && ccTextBox(own.parentNode);
    if (box) box.style.setProperty('height', (own.style.getPropertyValue('height') || '24px'), 'important');
  }
  function ccFoot(d) {
    // The game's Send button is also an input.whisperSend (class "short whisperSend"), so the text box is the one that is not a button; otherwise the Send was moved into the row as if it were the text box.
    const inp = ccTextBox(d);
    const sends = () => [...d.querySelectorAll('button,input[type=button],input[type=submit],a.button')].filter(b => ccIsSend(b));
    let foot = d.querySelector('.icc-foot');
    if (!foot) {
      if (!inp && !sends().length) return;
      foot = document.createElement('div');
      foot.className = 'icc-foot';
      const own = document.createElement('span');
      own.className = 'icc-send'; own.textContent = 'Send';
      own.addEventListener('click', e => {   // the game's own Send button, whichever one exists now, is clicked
        e.preventDefault();
        const b = sends()[0];
        if (b) b.click();
        else if (inp) inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, which: 13, bubbles: true }));
      });
      foot.appendChild(own);
      d.appendChild(foot);
      d.dataset.iccFixed = '1';
      ccToEnd(d);
    }
    const o = ccOrig.get(d) || {};
    if (inp && !inp.closest('.icc-foot')) { o.inp = inp; o.inpParent = inp.parentNode; o.inpNext = inp.nextSibling; foot.insertBefore(inp, foot.firstChild); }
    sends().forEach(b => b.classList.add('icc-hide'));   // also a Send button the game has just rebuilt
    const ownBtn = foot.querySelector('span.icc-send');
    if (ownBtn) ccLikeGlobalSend(ownBtn);
    ccOrig.set(d, o);
  }
  // A floating chat: the same bottom row as a docked one (ccFoot), the messages box between the title bar and that row, and the game's own inner scroll boxes made flat so there is one scroll bar.
  // The box stays at its end while you are at the end (the game scrolled the inner box, which no longer scrolls).
  function ccFloat(d) {
    const c = d.querySelector('.ui-dialog-content'), tb = d.querySelector('.ui-dialog-titlebar');
    if (!c || !tb) return;
    ccFoot(d);
    d.classList.add('icc-float');
    c.style.setProperty('top', (tb.offsetHeight || 30) + 'px', 'important');
    c.querySelectorAll('*').forEach(e => { if (e.closest('.icc-foot') || e.classList.contains('icc-flat')) return; const oy = getComputedStyle(e).overflowY; if ((oy === 'auto' || oy === 'scroll') && e.offsetHeight > 30) e.classList.add('icc-flat'); });
    if (!d.dataset.iccStick) { d.dataset.iccStick = '1'; c.addEventListener('scroll', () => { d.dataset.iccStick = (c.scrollTop + c.clientHeight >= c.scrollHeight - 40) ? '1' : '0'; }); }
    if (d.dataset.iccStick === '1') c.scrollTop = c.scrollHeight;
  }
  function ccUnfloat(d) {
    d.classList.remove('icc-float');
    const c = d.querySelector('.ui-dialog-content');
    if (c) { c.style.removeProperty('top'); c.querySelectorAll('.icc-flat').forEach(e => e.classList.remove('icc-flat')); }
  }
  // A chat that leaves the tab (the pop-out icon, or Anchor PC Box switched off) gets its text box and Send button back in their own places, so the floating window is whole again.
  function ccUnfoot(d) {
    const o = ccOrig.get(d), foot = d.querySelector('.icc-foot');
    if (o) {
      const back = (el, par, nx) => { if (par && par.isConnected !== false) { if (nx && nx.parentNode === par) par.insertBefore(el, nx); else par.appendChild(el); } };
      back(o.inp, o.inpParent, o.inpNext);
      // the game may have rebuilt the place the text box came from: it is then put at the end of the messages box, so it is never removed together with the bottom row
      if (o.inp && (!d.contains(o.inp) || o.inp.closest('.icc-foot'))) (d.querySelector('.ui-dialog-content') || d).appendChild(o.inp);
      ccOrig.delete(d);
    }
    const left = ccTextBox(foot || d);   // a text box the game made again while the chat was docked
    if (left) (d.querySelector('.ui-dialog-content') || d).appendChild(left);
    if (foot) foot.remove();
    d.querySelectorAll('.icc-hide').forEach(b => b.classList.remove('icc-hide'));
    delete d.dataset.iccFixed;
    ccToEnd(d);
  }
  function ccRender() {
    const { pane } = ccParts();
    if (!pane) return;
    const body = pane.querySelector('#icc-body');
    const mine = [...body.querySelectorAll('div.ui-dialog')].filter(d => d.style.display !== 'none');
    const n = mine.length;
    if (n) ccIdx = ((ccIdx % n) + n) % n;
    mine.forEach((d, i) => d.classList.toggle('icc-off', i !== ccIdx));
    // unread: a chat whose message text changed while it was not the shown one (or the Chat tab was closed) is marked; the mark is cleared when it is shown with the tab open
    mine.forEach((d, i) => {
      const c = d.querySelector('.ui-dialog-content'), sig = c ? c.textContent.length : 0, was = ccSig.get(d);
      ccSig.set(d, sig);
      if (was !== undefined && was !== sig && (i !== ccIdx || !ccSel)) ccUnread.add(d);
      if (i === ccIdx && ccSel) ccUnread.delete(d);
    });
    const unread = mine.map(d => ccUnread.has(d));
    let gPrev = false, gNext = false;
    if (n > 1) unread.forEach((u, j) => { if (!u || j === ccIdx) return; const f = (j - ccIdx + n) % n; if (f <= n - f) gNext = true; else gPrev = true; });
    pane.querySelector('#icc-prev').classList.toggle('icc-glow', gPrev);
    pane.querySelector('#icc-next').classList.toggle('icc-glow', gNext);
    const tabEl = document.getElementById('illy-chat-tab');
    if (tabEl) tabEl.classList.toggle('icc-glow', !ccSel && unread.some(Boolean));
    const nm = n ? (mine[ccIdx].querySelector('span.ui-dialog-title') || { textContent: '' }).textContent.replace(/^Chat with\s*/i, '') + (n > 1 ? '  (' + (ccIdx + 1) + '/' + n + ')' : '') : 'No chats';
    pane.querySelector('#icc-name').textContent = nm;
    pane.querySelectorAll('.icc-a').forEach(a => { a.style.visibility = n > 1 ? 'visible' : 'hidden'; });
    pane.querySelector('#icc-pop').style.visibility = n ? 'visible' : 'hidden';
    pane.querySelector('#icc-x').style.visibility = n ? 'visible' : 'hidden';
    pane.querySelector('.icc-empty').style.display = n ? 'none' : 'block';
  }
  module({
    id: 'anchorChat', label: 'Anchor PC Box', always: true,
    run() {
      const P = ccParts(), box = P.box, strip = box && box.querySelector('.sideTabs');
      const ready = !!(box && strip && P.fb && P.ft);
      const dlgs = [...document.querySelectorAll('div.ui-dialog')].filter(d => d.querySelector('span[id^="ui-dialog-title-whisper"]'));
      const on = anchorOn() && ready;
      document.documentElement.toggleAttribute('data-illy-chat', on);
      if (!on) {   // floating again
        if (P.pane) {
          [...P.pane.querySelectorAll('div.ui-dialog')].forEach(d => { d.classList.remove('icc-off'); ccUnfoot(d); document.body.appendChild(d); });
          if (ccSel) { if (P.ft) P.ft.style.display = ''; if (P.fb) P.fb.classList.add('selected'); ccShow(false); }
          P.pane.style.display = 'none';
        }
        if (P.tab) P.tab.style.display = 'none';
        if (ccBoxH != null && P.box) P.box.style.height = ccBoxInline;
        if (document.documentElement.classList.contains('icc-open')) { ccSel = false; ccShrinkChat(); }
        document.querySelectorAll('span.icc-dock').forEach(e => e.remove());
        dlgs.forEach(d => { if (d.classList.contains('icc-float')) { ccUnfloat(d); ccUnfoot(d); } });
        return;
      }
      if (!P.tab) {
        const t = document.createElement('div');
        t.id = 'illy-chat-tab'; t.className = 'sideTab'; t.textContent = 'Chat'; t.style.cssText = 'cursor:pointer';
        strip.appendChild(t);
        const p = document.createElement('div');
        p.id = 'illy-chat-pane';
        p.innerHTML = '<div class="icc-bar"><span class="icc-p" id="icc-pop" title="Unanchor: float this chat again">' + ccIcon() + '</span><span class="icc-nav"><span class="icc-a" id="icc-prev">&#8249;</span><span id="icc-name"></span><span class="icc-a" id="icc-next">&#8250;</span></span><span class="icc-p" id="icc-x" title="Close this chat">&#10005;</span></div><div class="icc-empty">No chats</div><div id="icc-body"></div>';
        box.appendChild(p);
        t.addEventListener('click', () => { ccShow(true); ccRender(); });
        strip.addEventListener('click', e => {   // Friends or Notes clicked: this pane steps aside (Notes shows its own pane; Friends gets its list back)
          const hit = e.target.closest && e.target.closest('.sideTab');
          if (!hit || hit.id === 'illy-chat-tab' || !ccSel) return;
          if (hit.id === 'FriendsBtn') { const q = ccParts(); if (q.ft) q.ft.style.display = ''; if (q.fb) q.fb.classList.add('selected'); }
          ccShow(false);
        });
        p.querySelector('#icc-pop').onclick = () => {   // float the chat that is shown, as the pop-out icon of Global Chat does
          const mine = [...p.querySelectorAll('#icc-body div.ui-dialog')].filter(d => d.style.display !== 'none'), d = mine[ccIdx];
          if (!d) return;
          ccFree.add(d); d.classList.remove('icc-off'); ccUnfoot(d); document.body.appendChild(d);
          ccIdx = Math.max(0, ccIdx - 1); ccRender();
        };
        p.querySelector('#icc-x').onclick = () => {   // the close link of the shown chat's own title bar
          const mine = [...p.querySelectorAll('#icc-body div.ui-dialog')].filter(d => d.style.display !== 'none'), d = mine[ccIdx];
          const c = d && d.querySelector('.ui-dialog-titlebar-close');
          if (c) c.click();
          setTimeout(ccRender, 200);
        };
        p.querySelector('#icc-prev').onclick = () => { ccIdx--; ccRender(); };
        p.querySelector('#icc-next').onclick = () => { ccIdx++; ccRender(); };
      }
      const Q = ccParts();
      Q.tab.style.display = '';
      if (ccBoxH == null && !ccSel && P.box.offsetHeight > 60) { ccBoxH = P.box.offsetHeight; ccBoxInline = P.box.style.height; }
      if (ccBoxH == null) { Q.pane.style.height = '148px'; } else ccBoxApply();
      if (ccSel) ccShrinkChat();
      if (!ccInit) { ccInit = true; ccShow(true); }
      const body = Q.pane.querySelector('#icc-body');
      let fresh = false;
      dlgs.filter(d => !ccFree.has(d)).forEach(d => { if (d.parentNode !== body) { ccUnfloat(d); body.appendChild(d); } if (!ccSeen.has(d)) { ccSeen.add(d); fresh = true; } });
      if (fresh) { ccIdx = body.querySelectorAll('div.ui-dialog').length - 1; ccShow(true); }
      dlgs.filter(d => !d.closest('#illy-chat-pane')).forEach(ccFloat);
      dlgs.filter(d => !d.closest('#illy-chat-pane')).forEach(d => {   // a floating chat gets a Dock mark in its title bar: clicking it docks the chat in the Chat tab again
        const tb = d.querySelector('.ui-dialog-titlebar');
        if (!tb || tb.querySelector('span.icc-dock')) return;
        const m = document.createElement('span');
        m.className = 'icc-dock'; m.innerHTML = ccIcon(); m.title = 'Dock this chat in the Chat tab';
        m.addEventListener('mousedown', e => e.stopPropagation());
        m.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); ccFree.delete(d); ccSeen.delete(d); m.remove(); });
        tb.appendChild(m);
      });
      body.querySelectorAll('div.ui-dialog').forEach(ccFoot);
      ccRender();
    }
  });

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
      fill.style.cssText = 'position:absolute !important;left:0;top:0;bottom:0;z-index:1;pointer-events:none;background:' + barFill() + ' !important;box-shadow:' + barGlow();
      box.appendChild(fill);
    }
    fill.style.width = pct.toFixed(2) + '%';
    fill.style.setProperty('background', barFill(), 'important'); fill.style.setProperty('box-shadow', barGlow(), 'important');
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
      val.style.setProperty('background', barFill(), 'important');
      val.style.setProperty('box-shadow', barGlow(), 'important');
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
  // Frames the game draws with an inline style (Trade Orders: the item list and the Consignment box, style="border: 2px groove #CFA96B"; Markets and others alike): a style sheet rule with !important overrides the inline colour, and the page theme recolours it like the rest (user, 2 Dec).
  const grooveStyle = document.createElement('style');
  grooveStyle.textContent = 'html body [style*="groove"]{border-color:#cfa96b !important}';
  addStyle(grooveStyle);

  // ---------- Gold Selected Tab (the open tab of any tab bar: a.selected such as Orders on the trade pages, and div.sideTab.selected such as Alliance Chat, Global Chat, Friends, Next Events) ----------
  const tabStyle = document.createElement('style');
  tabStyle.textContent = 'a.selected[href^="#/"],.sideTab.selected{color:var(--illy-ghead,' + THEME.goldText + ') !important;font-weight:700 !important;text-shadow:0 0 6px rgba(0,0,0,.8) !important}' +
    '#contentTD a.selected[href^="#/Magic" i]{color:#c9c9c9 !important;-webkit-text-fill-color:#c9c9c9 !important;text-shadow:none !important}';   // the open tab of the Magic tab row (Magic Overview, Active Spells, Cast Spell) is plain light gray, no gold and no glow (user, 4 Dec); keyed on the link, not on the address, so it does not turn gold again while the next page loads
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
        if (b.dataset.uiChk === b.className) return;   // already checked with this class: getComputedStyle forces a style pass of the whole page, so it is not repeated on every change
        b.dataset.uiChk = b.className;
        if (/\/img\/buttons\/regular/i.test(getComputedStyle(b).backgroundImage)) b.setAttribute('data-ui-red', '1');
      });
    }
  });
  module({
    id: 'selectedTab', label: 'Gold Selected Tab', always: true, fast: true,
    run() {
      document.querySelectorAll('a.selected[href^="#/"], .sideTab.selected').forEach(a => {
        if (/^#\/Magic/i.test(a.getAttribute('href') || '') && a.closest('#contentTD')) return;   // the Magic tab row keeps the light gray of the style sheet
        a.dataset.uiTab = '1';
        a.style.setProperty('color', 'var(--illy-ghead, ' + THEME.goldText + ')', 'important');   // --illy-ghead: Font Heading Color, Global (Dashboard Settings)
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

  // ---------- Undocked Global Chat and Alliance Chat Send (user, 3 Dec, complaint 10) ----------
  // In the floating window the Send is a jQuery UI dialog button (button > span.ui-button-text, in div.ui-dialog-buttonpane), not the input.short of the docked chat, so it was a different size and look. It takes the look and the size of the docked Send, read from the page each time.
  module({
    id: 'dialogSend', label: 'Undocked Chat Send', always: true,   // not fast: it runs on the one-second tick only (the page's constant changes would run it, and its layout reads, far too often)
    run() {
      const btns = document.querySelectorAll('div.ui-dialog .ui-dialog-buttonpane button');
      if (!btns.length) return;
      const docked = document.querySelector('#DockedChat .globalChatSubmit input.short[value="Send"]');
      btns.forEach(b => {
        const d = b.closest('div.ui-dialog');
        if (!d || d.querySelector('[id^="ui-dialog-title-whisper"]') || d.closest('#illy-chat-pane') || !/^\s*send\s*$/i.test(b.textContent)) return;
        const t = b.querySelector('.ui-button-text');
        if (t) { t.style.setProperty('padding', '0', 'important'); t.style.setProperty('line-height', 'inherit', 'important'); t.style.setProperty('color', 'inherit', 'important'); ['font-size', 'font-family', 'font-weight'].forEach(k => t.style.setProperty(k, 'inherit', 'important')); }   // the text takes the button's size (the docked Send's text is 9.33 px, the dialog's was larger)
        if (!docked || !docked.offsetWidth) return;   // no docked Send on screen to copy: the dialog theme's own look stays
        const r = docked.getBoundingClientRect(), key = Math.round(r.width) + 'x' + Math.round(r.height);
        if (b.dataset.uiSend === key) return;   // already copied at this size: nothing is read or written again
        b.dataset.uiSend = key;
        const cs = getComputedStyle(docked);
        ['background-color', 'background-image', 'border-top-color', 'border-top-style', 'border-top-width', 'border-radius', 'font-family', 'font-size', 'font-weight', 'color', 'box-shadow', 'text-shadow', 'letter-spacing'].forEach(k => b.style.setProperty(k, cs.getPropertyValue(k), 'important'));
        ['right', 'bottom', 'left'].forEach(k => b.style.setProperty('border-' + k + '-color', cs.borderTopColor, 'important'));
        ['right', 'bottom', 'left'].forEach(k => { b.style.setProperty('border-' + k + '-style', cs.borderTopStyle, 'important'); b.style.setProperty('border-' + k + '-width', cs.borderTopWidth, 'important'); });
        b.style.setProperty('box-sizing', 'border-box', 'important');
        b.style.setProperty('width', Math.round(r.width) + 'px', 'important');
        b.style.setProperty('height', Math.round(r.height) + 'px', 'important');
        b.style.setProperty('padding', '0', 'important');
        b.style.setProperty('margin', '0 6px 6px 0', 'important');
        b.style.setProperty('line-height', Math.round(r.height - 2) + 'px', 'important');
      });
    }
  });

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
      // Pop-up dialogs of the game (jQuery UI, for example Success! on World > Daily Reward, user 3 Dec): the brown picture frame, the parchment title bar and the red Ok button take the theme: edge-coloured frame, black title bar with a gold title, black button with a gold edge. Whisper windows are left out (they have their own rules).
      'html body div.ui-dialog:not(:has([id^="ui-dialog-title-whisper"])){background-image:none !important;background-color:' + panel + ' !important;border:2px solid ' + edge + ' !important;border-image:none !important;box-shadow:0 0 14px rgba(0,0,0,.6) !important}',
      'html body div.ui-dialog:not(:has([id^="ui-dialog-title-whisper"])) .ui-dialog-titlebar{background-image:none !important;background-color:#0b0b0b !important;border:0 !important;border-bottom:1px solid ' + edge + ' !important}',
      'html body div.ui-dialog:not(:has([id^="ui-dialog-title-whisper"])) .ui-dialog-title{color:' + T.goldText + ' !important;text-shadow:none !important;background:none !important}',
      'html body div.ui-dialog:has([id^="ui-dialog-title-whisper"]) .ui-dialog-title{background:none !important}',   // a whisper window before it is docked in the Chat tab: the cream box behind its title text is cleared, nothing else of the native window is recoloured (user, 4 Dec)
      'html body div.ui-dialog:not(:has([id^="ui-dialog-title-whisper"])) .ui-dialog-content{background-image:none !important;background-color:transparent !important}',   // the undocked Global Chat: its title text had its own cream picture and its body showed the page through (user, 3 Dec, complaint 10)
      'html body div.ui-dialog:not(:has([id^="ui-dialog-title-whisper"])) .ui-dialog-titlebar-close,html body div.ui-dialog:not(:has([id^="ui-dialog-title-whisper"])) .ui-dialog-titlebar-close *{color:' + T.goldText + ' !important;background-image:none !important;border-color:transparent !important}',
      // the text box of the undocked Global and Alliance Chat (a dialog that holds div.globalChat rows) has no edge, focused or not: the game's own focus edge showed as a gold line at its right end while typing (user's screenshot, 3 Dec; the 0.13.220 change did not remove it)
      'html body div.ui-dialog:has(div.globalChat):not(:has([id^="ui-dialog-title-whisper"])) input:not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio]),html body div.ui-dialog:has(div.globalChat):not(:has([id^="ui-dialog-title-whisper"])) input:not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio]):focus{border-color:transparent !important;outline:0 !important;box-shadow:none !important}',
      // the close X is a picture from the game's icon sprite, which the rule above removed, so it is drawn as a gold cross (user, 3 Dec: it was not visible)
      'html body div.ui-dialog:not(:has([id^="ui-dialog-title-whisper"])) .ui-dialog-titlebar-close .ui-icon{background-image:none !important;background-color:transparent !important;text-indent:0 !important;font-size:0 !important;overflow:visible !important}',
      'html body div.ui-dialog:not(:has([id^="ui-dialog-title-whisper"])) .ui-dialog-titlebar-close .ui-icon::before{content:"\\2715";display:block;width:16px;height:16px;line-height:16px;text-align:center;font-size:13px;font-weight:700;color:' + T.goldText + '}',
      'html body div.ui-dialog:not(:has([id^="ui-dialog-title-whisper"])) .ui-dialog-titlebar-close:hover .ui-icon::before{color:#fff}',
      'html body div.ui-dialog:not(:has([id^="ui-dialog-title-whisper"])) .ui-dialog-buttonpane button{background-image:none !important;background-color:#000 !important;color:' + T.goldText + ' !important;border:1px solid ' + T.gold + ' !important;border-radius:3px !important;text-shadow:none !important}',
      'html body div.ui-dialog:not(:has([id^="ui-dialog-title-whisper"])) .ui-dialog-buttonpane button .ui-button-text{color:' + T.goldText + ' !important}',
      // the Send of the undocked chat is as small as the docked one even where the Undocked Chat Send module cannot copy it (no docked Send on screen): 16 px high, no padding, the text inside a 10 px side margin; the buttonpane keeps no extra room
      'html body div.ui-dialog:not(:has([id^="ui-dialog-title-whisper"])) .ui-dialog-buttonpane{padding:2px 4px !important;margin:0 !important;min-height:0 !important;border-width:0 !important;background:transparent !important}',
      'html body div.ui-dialog:not(:has([id^="ui-dialog-title-whisper"])) .ui-dialog-buttonpane button{height:' + (T.sendButtonHeight || 16) + 'px !important;min-height:0 !important;padding:0 !important;margin:0 4px 0 0 !important;width:53px !important;background:#0b0b0b !important;background-image:none !important;border:1px solid ' + (T.sendEdge || '#b9a56a') + ' !important;border-radius:0 !important;color:#e8d9a8 !important;font:700 9.33px Arial,sans-serif !important;text-shadow:none !important;box-shadow:none !important;line-height:' + ((T.sendButtonHeight || 16) - 2) + 'px !important;box-sizing:border-box !important;outline:0 !important}',
      // jQuery UI focuses the first button of a dialog when it opens, so the undocked Send showed the browser's white focus ring until a click elsewhere (user's screenshot, 3 Dec): no ring, the gold edge stays
      'html body div.ui-dialog:not(:has([id^="ui-dialog-title-whisper"])) .ui-dialog-buttonpane button:focus,html body div.ui-dialog:not(:has([id^="ui-dialog-title-whisper"])) .ui-dialog-buttonpane button.ui-state-focus{outline:0 !important;box-shadow:none !important;border-color:' + (T.sendEdge || '#b9a56a') + ' !important}',
      'html body div.ui-dialog:not(:has([id^="ui-dialog-title-whisper"])) .ui-dialog-buttonpane button .ui-button-text{padding:0 10px !important;line-height:inherit !important;font-size:inherit !important;display:block}',
      'html body div.ui-dialog:not(:has([id^="ui-dialog-title-whisper"])) .ui-dialog-buttonpane button:hover{border-color:' + T.goldText + ' !important}',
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
      (T.sendEdge ? '.globalChatSubmit input.short[value="Send"]{border:1px solid ' + T.sendEdge + ' !important;box-shadow:none !important}' +
        'input.whisperSend:not(.short){border-color:' + T.sendEdge + ' !important}' : ''),   // the private chat text box (input.whisperSend, no class short; the Send is input.short.whisperSend) kept the game gold (user, 2 Dec)
      // the Global Chat text box while typing (read 3 Dec: the game gives it a gold edge on three sides and a dark bottom edge, rgb(28, 28, 28), which looked cut off): all four sides take the Send edge colour
      (T.sendEdge ? '#DockedChat .globalChatSubmit input:not(.short):focus{border-color:' + T.sendEdge + ' !important;outline:0 !important}' : ''),
      (T.sendButtonHeight ? 'input.short[value="Send"][style*="float: right"]{box-sizing:border-box !important;height:' + T.sendButtonHeight + 'px !important;padding-top:0 !important;padding-bottom:0 !important;line-height:1 !important;margin-top:' + T.sendButtonTop + 'px !important}' : ''),
      (T.findButtonHeight ? 'input#findPlayerSubmit{box-sizing:border-box !important;height:' + T.findButtonHeight + 'px !important;padding-top:0 !important;padding-bottom:0 !important;line-height:1 !important;vertical-align:top !important}' : ''),
      // Research page (chain read 28 Nov: ul.image-grid > li.nextResearch > div.resPopup > span.ui-widget-header, with classes such as notavailable): the name sits in a coloured bar from the game's pictures (green, gray, olive), recoloured to the theme below;
      // the Research button (input.researchSubmit) is black with white text
      // the three bars (classes read 28 Nov): .available (game picture researchavailhdr.png, green), .notavailable (researchnotavailhdr.png, gray), and the plain bar (header_banner5.jpg, the olive of a completed research)
      'html body ul.image-grid span.ui-widget-header.available{background-image:none !important;background-color:#967d3c !important;color:#d6d6d6 !important;text-shadow:0 1px 2px #000 !important}',
      'html body ul.image-grid span.ui-widget-header.notavailable{background-image:none !important;background-color:#3a3a3a !important;color:#d6d6d6 !important}',
      'html body ul.image-grid span.ui-widget-header:not(.available):not(.notavailable){background-image:none !important;background-color:#5a4f2e !important;color:#f0e6c8 !important}',
      'html body input.researchSubmit{color:#fff !important;transform:translateY(2px) !important}',   // 2 px down: it overlapped the bar above (transform, so the box layout does not move)
      // The numbers of the external Food Sov Profit Display on the World Map (bazoon.town BZNCODE_FSP): the script sets color black inline on each square, so the numbers are dark gold here (user, 3 Dec)
      'html body > div[style*="pointer-events: none"][style*="color: black"]{color:#f0cf80 !important}',
      // the white 1 px border of those squares is removed (user, 3 Dec); the green 2 px border of the best ratio squares stays
      'html body > div[style*="pointer-events: none"][style*="color: black"][style*="solid white"]{border:0 !important}',
      // Banner headers that keep the game's gold picture (read 29 Nov on Prestige > Medallist: an unclassed div with inline background-image header_banner5.jpg inside div.smallBorder, the medal names):
      // set like the completed Research bar, dark olive-gold with a light name; the attribute test also covers other pages that use the same banner
      'html body div[style*="header_banner5"]{background-image:none !important;background-color:#5a4f2e !important;color:#f0e6c8 !important}',
      // Hybrid BG and Black and Gold (user, 3 Dec: the olive-gold looked wrong): the same banner is dark gray with gold letters
      'html[data-illy-theme="hybrid"] body div[style*="header_banner5"],html[data-illy-theme="gold"] body div[style*="header_banner5"]{background-color:#202020 !important;color:#f0cf80 !important}',
      'html[data-illy-theme="hybrid"] body div[style*="header_banner5"] *,html[data-illy-theme="gold"] body div[style*="header_banner5"] *{color:#f0cf80 !important}',
      // Fade to Black: the same dark gray with light gray letters; Retro Blue: the dark blue of the buttons with cyan letters (user, 3 Dec)
      'html[data-illy-theme="gray"] body div[style*="header_banner5"]{background-color:#202020 !important;color:#c9c9c9 !important}',
      'html[data-illy-theme="gray"] body div[style*="header_banner5"] *{color:#c9c9c9 !important}',
      'html[data-illy-theme="blue"] body div[style*="header_banner5"]{background-color:#0d1626 !important;color:#b8e3fb !important}',
      'html[data-illy-theme="blue"] body div[style*="header_banner5"] *{color:#b8e3fb !important}',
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
      '#WzTtDiV,#WzTtDiV *{color:' + T.pageText + ' !important;-webkit-text-fill-color:' + T.pageText + ' !important;text-shadow:none !important}',
      // the pictures are removed everywhere in the box except inside div.extrasPopup (the Remove Sovereignty cost table of a map square, with the icon in front of each cost: the tester saw the numbers without them, 3 Dec); the box itself and the parchment of the popup div are still replaced
      '#WzTtDiV,#WzTtDiV *:not(.extrasPopup *){background-image:none !important}',
      '#WzTtDiV *:not(.extrasPopup *){background-color:transparent !important}',
      '#WzTtDiV .extrasPopup{background-image:none !important;background-color:transparent !important}',
      '#WzTtDiV .extrasPopup tr,#WzTtDiV .extrasPopup td,#WzTtDiV .extrasPopup th{background-image:none !important;background-color:transparent !important}',   // the unit table of Harvest Resources, Send Army and the like (table.generic.oddeven#popupHarvesting inside div.extrasPopup) keeps no tan stripe: the game's oddeven rule gave every other row rgba(231,217,168,.5) (user's chain snippet, 4 Dec)
      '#WzTtDiV .extrasPopup table.oddeven tr:nth-child(odd){background-color:rgba(255,255,255,.05) !important}',
      '#WzTtDiV .extrasPopup table tr:hover{background-color:rgba(240,207,128,.14) !important}',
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
      'html body div.cityMenu.selected > div:nth-of-type(1),html body div.cityMenu.selected > div:nth-of-type(1) *{color:' + T.goldText + ' !important;font-weight:700 !important}',
      // the chat windows (the jQuery UI dialogs opened by a whisper, title "Chat with ...", id ui-dialog-title-whisper<id>; user, 2 Dec): a gold border, and a black title bar with gold text
      'html body div.ui-dialog:has(span[id^="ui-dialog-title-whisper"]){border:2px solid #b9a56a !important;border-image:none !important;box-shadow:0 0 10px rgba(217,197,138,.28) !important}',
      'html body div.ui-dialog:has(span[id^="ui-dialog-title-whisper"]) > div.ui-dialog-titlebar{background:#000 !important;background-image:none !important;border:1px solid #b9a56a !important}',
      'html body div.ui-dialog:has(span[id^="ui-dialog-title-whisper"]) span.ui-dialog-title{color:#e8d9a8 !important;font-weight:700 !important}',
      // Compose Mail (user, 3 Dec): the rich text editor (CKEditor: cke_ classes) is dark gray with white text, toolbar, combo boxes, source box and the bar below it included; the white editing area is an iframe, styled by the script below
      'html body .cke,html body .cke_inner,html body .cke_chrome,html body .cke_contents{background:#262626 !important;background-image:none !important;border-color:' + edge + ' !important;box-shadow:none !important}',
      'html body .cke_top,html body .cke_bottom{background:#303030 !important;background-image:none !important;border-color:' + edge + ' !important;box-shadow:none !important}',
      'html body .cke_toolgroup,html body .cke_combo_button{background:#3a3a3a !important;background-image:none !important;border-color:' + edge + ' !important;box-shadow:none !important}',
      'html body a.cke_button:hover,html body a.cke_button_on,html body a.cke_combo_button:hover{background:#4a4a4a !important}',
      'html body .cke_button_icon,html body .cke_combo_arrow{filter:invert(1) !important}',
      'html body .cke_button_disabled .cke_button_icon{opacity:.35 !important}',
      'html body .cke_combo_label,html body .cke_combo_text,html body .cke_path_item,html body .cke_path,html body .cke_resizer,html body .cke_button_label{color:#fff !important}',
      'html body .cke_resizer{border-right-color:#fff !important}',
      'html body textarea.cke_source,html body #MsgBodyEditor{background:#262626 !important;color:#fff !important}',
      'html body iframe.cke_wysiwyg_frame{background:#262626 !important}',
      'html body #finderPlayerName,html body #MsgSubject{color:#fff !important}',
      // the divider line of the page text (an hr, such as the line under the heading of a Player Profile, whose game style is a fixed gold) takes the theme's gold, so it turns gray, green ... with the colour themes (user, 3 Dec; the editor's own hr, in its iframe, is set below)
      'html body td#contentTD hr{border-color:' + T.gold + ' !important;background-color:' + T.gold + ' !important;color:' + T.gold + ' !important}',
      'html[data-illy-theme="blue"] body td#contentTD hr{border-color:#1f4a6e !important;background-color:#1f4a6e !important;color:#1f4a6e !important}',   // Retro Blue: the dark blue of the buttons' border (user, 3 Dec)
      // the strip with the Send button under the editor (the form's own table, td.right holding input.sendMsgSubmit; outer layout tables are not touched) is the same dark gray as the editor, not the page black
      'html body form > table:has(.sendMsgSubmit),html body form > table:has(.sendMsgSubmit) tr,html body form > table:has(.sendMsgSubmit) td{background:#262626 !important;background-image:none !important;border-color:' + edge + ' !important}'
    ].join(' ');
    const mapFlag = () => document.documentElement.toggleAttribute('data-ui-map', /World\/Map/i.test(location.hash + location.pathname));
    mapFlag(); window.addEventListener('hashchange', mapFlag);
    const pageStyle = document.createElement('style');
    pageStyle.textContent = css;
    addStyle(pageStyle);
    // The editing area of Compose Mail is an iframe of its own (iframe.cke_wysiwyg_frame): a style sheet of the page cannot reach into it, so black and white are put into its document, again whenever the editor
    // makes a new document (switching to Source and back). Looked for twice a second; a page without the editor costs one empty lookup.
    const CKE_DOC_CSS = 'html,body{background:#262626 !important;color:#fff !important}body *{color:inherit}a{color:#8fd3ff !important}blockquote,.mailbox{border-color:#555 !important}hr{border-color:#555}';
    setInterval(() => {
      document.querySelectorAll('iframe.cke_wysiwyg_frame').forEach(f => {
        try {
          const d = f.contentDocument;
          if (!d || !d.head || !d.body || d.getElementById('illy-cke-dark')) return;
          const st = d.createElement('style'); st.id = 'illy-cke-dark'; st.textContent = CKE_DOC_CSS; d.head.appendChild(st);
        } catch (e) { /* a frame of another origin is left alone */ }
      });
    }, 500);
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
    // the charts of the Herald pages (read 3 Dec on #/World/HeraldMilitary: canvas opacity 0.5 and brightness 1.3 from the general graph rule, which dimmed the text drawn into the picture):
    // the pie #pieWorldStrategies like the Rankings pie, the bars #graphDangerousDays like the Rankings bars, the two line charts #TroopMovements and #graphLast7Days at the same opacity without the glow
    '#pieWorldStrategies canvas.flotr-canvas,#TroopMovements canvas.flotr-canvas,#graphLast7Days canvas.flotr-canvas{opacity:' + THEME.pieCanvasOpacity + ' !important;filter:none !important}' +
    '#graphDangerousDays canvas.flotr-canvas{opacity:' + THEME.pieCanvasOpacity + ' !important;filter:' + THEME.barGlow + ' !important}' +
    '#pieWorldStrategies .flotr-legend,#graphDangerousDays .flotr-legend,#graphLast7Days .flotr-legend,#TroopMovements .flotr-legend{font-size:10px !important;letter-spacing:.05em !important;color:' + THEME.chartMuted + ' !important;background-color:rgba(' + [1, 3, 5].map(i => parseInt(THEME.legendBg.substr(i, 2), 16)).join(',') + ',' + THEME.legendOpacity + ') !important;box-shadow:inset 0 0 0 1px ' + THEME.legendEdge + ' !important}' +
    '#pieWorldStrategies .flotr-legend *,#graphDangerousDays .flotr-legend *,#graphLast7Days .flotr-legend *,#TroopMovements .flotr-legend *{color:' + THEME.chartMuted + ' !important;background:transparent !important}' +
    '';
  // Every chart on any Herald page (user, 3 Dec: the diplomacy page's graphs were faded like the military ones): html gets data-illy-herald while the address has World/Herald, and the same full-opacity, muted-legend rules apply to every chart there, whatever its id.
  const heraldPageMark = () => { const on = /World\/Herald/i.test(location.hash); if (on !== document.documentElement.hasAttribute('data-illy-herald')) { if (on) document.documentElement.setAttribute('data-illy-herald', '1'); else document.documentElement.removeAttribute('data-illy-herald'); } };
  heraldPageMark(); setInterval(heraldPageMark, 300); window.addEventListener('hashchange', heraldPageMark);
  const heraldChartStyle = document.createElement('style');
  heraldChartStyle.textContent = 'html[data-illy-herald] canvas.flotr-canvas{opacity:' + THEME.pieCanvasOpacity + ' !important;filter:none !important}' +
    'html[data-illy-herald] .flotr-legend,html[data-illy-herald] .flotr-legend *{font-size:10px !important;letter-spacing:.05em !important;color:' + THEME.chartMuted + ' !important}' +
    'html[data-illy-herald] .flotr-legend{background-color:rgba(' + [1, 3, 5].map(i => parseInt(THEME.legendBg.substr(i, 2), 16)).join(',') + ',' + THEME.legendOpacity + ') !important;box-shadow:inset 0 0 0 1px ' + THEME.legendEdge + ' !important}' +
    'html[data-illy-herald] .flotr-legend table,html[data-illy-herald] .flotr-legend tr,html[data-illy-herald] .flotr-legend td{background:transparent !important}' +
    // the pie legend box under the pie (div#illyPieLegend): compact rows (about 13 px, not 20) so its ten rows fit in the free space of the cell and the table row does not grow and push the page down; the colour boxes are smaller
    '#illyPieLegend{min-height:140px !important}' +
    '#illyPieLegend table{border-collapse:collapse !important;border-spacing:0 !important}' +
    '#illyPieLegend td{padding:0 3px !important;line-height:13px !important;height:13px !important;font-size:10px !important}' +
    '#illyPieLegend td.flotr-legend-color-box > div{padding:0 !important}' +
    '#illyPieLegend td.flotr-legend-color-box > div > div{width:10px !important;height:6px !important}' +
    '#illyPieLegend td.flotr-legend-color-box > div > div > div{width:10px !important;height:6px !important}';
  addStyle(heraldChartStyle);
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
    if ((o.pie && o.pie.show) || (el && (el.id === 'chart_div' || el.id === 'pieWorldStrategies'))) {
      o.grid = Object.assign({}, o.grid, { color: THEME.chartText });   // a chart that gives no grid options (the Herald pie) must not fail here
      o.legend = Object.assign({}, o.legend, { backgroundColor: THEME.legendBg, backgroundOpacity: THEME.legendOpacity, labelBoxBorderColor: THEME.legendEdge });
    }
    o.grid = Object.assign({}, o.grid, { verticalLines: false, horizontalLines: false, minorVerticalLines: false, minorHorizontalLines: false, outlineWidth: 0, tickColor: 'transparent' });
    o.fontColor = THEME.chartText;
    if (o.xaxis && !o.xaxis.color) o.xaxis = Object.assign({}, o.xaxis, { color: THEME.chartText });
    if (o.yaxis && !o.yaxis.color) o.yaxis = Object.assign({}, o.yaxis, { color: THEME.chartText });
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
      if ((o.pie && o.pie.show) || (el && (el.id === 'chart_div' || el.id === 'pieWorldStrategies'))) {   // Rankings pie: the game gives no colours, so Flotr cycles its default five over eight slices (Build and Defence matched); eight set here
        o.colors = THEME.pieColors.slice();
        if (el && el.id === 'pieWorldStrategies' && el.parentNode) {   // the Herald pie's legend (ten rows) is taller than its 150 px box, so the game cut the top row off: it is drawn as page text in a box under the pie, in the empty space (user, 3 Dec)
          let lc = document.getElementById('illyPieLegend');
          if (!lc) { lc = document.createElement('div'); lc.id = 'illyPieLegend'; el.parentNode.insertBefore(lc, el.nextSibling); }
          lc.innerHTML = '';
          lc.style.cssText = 'position:relative;margin-top:8px;display:flex;justify-content:center;width:' + (el.offsetWidth || 188) + 'px;left:0';   // as wide as the pie box and its legend centred in it
          try { lc.style.left = Math.round(el.getBoundingClientRect().left - lc.getBoundingClientRect().left) + 'px'; } catch (e) { /* stays at the cell edge */ }   // level with the pie box, wherever the page puts it
          o.legend = Object.assign({}, o.legend, { container: lc, noColumns: 1 });
        }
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
      if (/World\/Herald/i.test(location.hash)) return;   // the Herald charts have no grid (switched off in the draw hook), and this module wipes thin grey strokes, which includes their light grey text (read 3 Dec: the pie legend and axis text faded and the numbers turned to dots)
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
    setSheet(armyCss, t);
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
      if (/Herald[a-z]/i.test(location.hash)) return;   // the Herald subpages (#/World/HeraldDiplomatic, read 3 Dec) are dark pages with no parchment: their text stays light
      if (!/Herald/i.test(location.hash) && !root.querySelector('.heraldBonus')) return;   // only the Herald page: the Illy Stats page also has Recent Events and was all turned black (user, 3 Dec)
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let n, hit = null;
      while ((n = w.nextNode())) if (/Recent Events/.test(n.nodeValue)) { hit = n.parentElement; break; }
      let book = hit;
      while (book && book !== root && (book.offsetWidth < 500 || book.offsetHeight < 400)) book = book.parentElement;
      if (!book) return;
      if (book.dataset.uiHeraldDone === book.innerHTML.length + '') return;   // already black: cheap on every page change
      // The "Claim your FREE daily bonus here!" bar sits on the dark page above the parchment (user, 3 Dec): it keeps the theme's light text and gets a dark bar so the two prestige icons show; it is never turned black.
      // The claim bar is .heraldBonus (read 3 Dec: a div reading "You can claim your next ..." after a claim, and an anchor, a.heraldBonus, reading "Claim your FREE daily bonus here!" while it can be claimed); both keep the theme's light text, never black. The text match stays as a fallback.
      let claims = [...root.querySelectorAll('.heraldBonus')];
      if (!claims.length) { const cw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let cn; while ((cn = cw.nextNode())) if (/Claim\s+your\s+FREE\s+daily\s+bonus/i.test(cn.nodeValue)) { claims = [cn.parentElement]; break; } }
      claims.forEach(claim => [claim, ...claim.querySelectorAll('*')].forEach(e => { e.style.setProperty('color', THEME.pageText, 'important'); e.style.setProperty('-webkit-text-fill-color', THEME.pageText, 'important'); e.style.setProperty('text-shadow', 'none', 'important'); e.style.setProperty('opacity', '1', 'important'); if (e.tagName === 'IMG') e.style.setProperty('filter', 'none', 'important'); }));
      book.querySelectorAll('*').forEach(e => {
        if (claims.some(c => c === e || c.contains(e) || e.contains(c))) return;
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
  // the squares of the external Food Sov Profit Display (body > div, pointer-events none, colour set black inline) keep their own colours: Readable Map skips them and a CSS rule makes the numbers dark gold (user, 3 Dec)
  const isFspBox = e => e.hasAttribute('data-illy-maprs') || e.id === 'mrs-panel' || e.id === 'mrs-abbr' || e.id === 'hc-panel' || e.closest('#mrs-panel,#mrs-abbr,#hc-panel') || e.parentElement === document.body && e.style.pointerEvents === 'none' && e.style.position === 'absolute' && /^(black|rgb\(0, 0, 0\)|#f0cf80)$/i.test(e.style.color);
  module({
    id: 'mapText', label: 'Readable Map', always: true,
    run() {
      if (!/World\/Map/i.test(location.hash + location.pathname)) return;
      const root = document.querySelector('td#contentTD') || document.body;
      const pops = [];
      document.querySelectorAll('body *').forEach(e => {
        if (e.closest('#citiesMenu,div.cityMenu,#DockedChat,#DockedFriends,div.topBar,div#advRes') || isFspBox(e)) return;   // the Scanner windows (#mrs-panel, #mrs-abbr) have a background picture, so they were taken for a parchment pop-up and all their text was forced light gray; they keep their own colours (user, 4 Dec: Map Scanner and Sov Planner gold in Hybrid BG)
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
        if (e.closest('div.cityMenu,.ui-accordion-header') || isFspBox(e)) return;
        const inPop = pops.some(p => p.contains(e));
        if (inPop) return;
        if (e.matches('#dsh-panel button[id^="dsh-th-"], #lite-set button[data-t]')) return;   // the theme buttons keep their own fixed font colour (user, 3 and 4 Dec: on the World Map this rule had reset it through -webkit-text-fill-color)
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
        if (e.closest('div.cityMenu,#citiesMenu,.ui-accordion-header,#DockedChat,#DockedFriends,div.topBar,div#advRes') || isFspBox(e) || pops.some(p => p.contains(e))) return;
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
  const noTanSeen = new WeakMap();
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
    id: 'noTan', label: 'No Tan Fill', always: true, fast: true,   // noTanSeen: element to its class text when it was last read (large pages only)
    run() {
      if (/World\/Map/i.test(location.hash + location.pathname)) return;
      const root = document.querySelector('td#contentTD');
      if (!root) return;
      const list = root.querySelectorAll('div,td,tr,th,li,p,span,table');
      const big = list.length > 8000;   // on a very large page (Magic pages have 15,000 to 40,000 elements) an element is read once and again only when its class changes: re-reading every element every second took 1.7 s on a Magic page and left the page stale for that long (user, 4 Dec)
      list.forEach(e => {
        if (e.dataset.uiNoTan) return;
        if (big) { const k = e.getAttribute('class') || ''; if (noTanSeen.get(e) === k) return; noTanSeen.set(e, k); }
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
  // No throttle (user, 4 Dec): a pass that waited after a slow one (UI 0.13.242 to 0.13.257) let the game's tan show for a few frames on every reload (measured: 6 of 214 frames, 0 without it).
  // The slow page, Magic > Cast, is handled by its light mode instead, which runs only a few cheap modules.
  function runFast(force) {
    const lt = checkLite();
    if (observer) observer.disconnect();
    try { MODULES.forEach(m => { if (lt ? LITE_FAST.indexOf(m.id) >= 0 : m.fast) { try { timed(m, () => m.run(isOn(m))); } catch (e) { console.error('[UI] ' + m.id, e); } } }); }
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
  window.addEventListener('hashchange', () => runFast(true));

  MODULES.filter(m => !m.always).forEach(m => {
    (window.__illyMenuQ = window.__illyMenuQ || []).push({
      group: 'UI', keepOpen: true,
      label: () => m.label + ': ' + (isOn(m) ? 'ON' : 'OFF'),
      onClick: () => { setOn(m, !isOn(m)); tick(); }
    });
  });
  applyPageTheme();   // the colour theme for the game pages (see Apply Theme to Game Pages); again whenever the Dashboard changes the theme or the tick box
  document.addEventListener('illy-theme-changed', () => { applyPageTheme(); tick(); });
})();

// ======================= CitySend 0.9.26 =======================
__illyLate(function () {

(function () {
  'use strict';

  // Close button (X) at the top right, like the Dashboard's (user, 2 Dec): red in Retro Blue, gold in Black and Gold, the tint of the theme in the colour themes; Hybrid BG keeps the Retro Blue look.
  (() => {
    const T = { gold: '#f0cf80', gray: '#c9c9c9', green: '#b8e6b0', lavender: '#dccafd', pink: '#f2b8d0', peach: '#f2cfa6' };
    const st = document.createElement('style');
    st.textContent = '#dbs-panel button.illy-x{float:right;margin:0 0 0 4px !important;padding:0 8px !important;font-size:16px !important;line-height:1.2 !important;cursor:pointer;color:#ff5d73;background:linear-gradient(180deg,#4a1220,#2e0b14);border:1px solid #8a2a3a;border-radius:4px}#dbs-panel .illy-x:hover{border-color:#ff5d73;box-shadow:0 0 12px rgba(255,93,115,.4);color:#fff}' +
      Object.keys(T).map(k => 'html[data-illy-theme="' + k + '"] #dbs-panel .illy-x{color:' + T[k] + ';background:linear-gradient(180deg,color-mix(in srgb,' + T[k] + ' 24%,#000),color-mix(in srgb,' + T[k] + ' 12%,#000));border-color:color-mix(in srgb,' + T[k] + ' 45%,#000)}html[data-illy-theme="' + k + '"] #dbs-panel .illy-x:hover{border-color:' + T[k] + ';box-shadow:0 0 12px color-mix(in srgb,' + T[k] + ' 35%,transparent);color:#fff}').join('');
    (document.head || document.documentElement).appendChild(st);
  })();

  // <illy-helpers esc sleep cleanName cities themePanel>   (from Illy_Helpers.js: edit there, then run Build_Scripts.py helpers)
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
        return { id: el.getAttribute('data-townid'), name: cleanName(d ? d.textContent : el.textContent), selected: el.classList.contains('selected'), xy: m ? m[1] + '|' + m[2] : '' };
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

  // The blue and cyan of the Retro Blue look, turned into the hue of a chosen theme (Black and Gold, Fade to Black, Sage Mint, Lavender, Soft Pink, Peach) at the same lightness; dark navy becomes near black, reds and neutrals stay. th = the data-illy-theme value.
  function themeColor(str, th) {
    const TINT = { gold: '#d9c58a', hybrid: '#d9c58a', gray: '#c9c9c9', green: '#b8e6b0', lavender: '#dccafd', pink: '#f2b8d0', peach: '#f2cfa6' };
    if (!TINT[th]) return str;
    const hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0, s = 0; if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; };
    const T = [1, 3, 5].map(i => parseInt(TINT[th].slice(i, i + 2), 16)), lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b, LT = lum(T[0], T[1], T[2]);
    const conv = (r, g, b) => { const [h, s, l] = hsl(r, g, b); if (h < 165 || h > 265 || s < 0.15) return [r, g, b]; const y = lum(r, g, b); return l < 0.12 ? [Math.round(y), Math.round(y), Math.round(y)] : T.map(c => Math.round(y <= LT ? c * y / LT : c)); };   // the tint at the same brightness (the method of CityGrid's themes); dark navy becomes neutral
    return String(str)
      .replace(/#([0-9a-f]{6})\b/gi, (m, h) => '#' + conv(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)).map(c => c.toString(16).padStart(2, '0')).join(''))
      .replace(/#([0-9a-f]{3})\b/gi, (m, h) => '#' + conv(parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)).map(c => c.toString(16).padStart(2, '0')).join(''))
      .replace(/rgba\((\d+),\s*(\d+),\s*(\d+),/g, (m, r, g, b) => 'rgba(' + conv(+r, +g, +b).join(',') + ',');
  }

  // Adds, for each theme, a copy of every rule of css whose colours change, with the selectors prefixed by html[data-illy-theme="<key>"], so a panel written in Retro Blue follows the theme chosen in the Dashboard's Settings box (complaint 5, 3 Dec).
  function themePanel(css) {
    const out = [];
    ['gold', 'hybrid', 'gray', 'green', 'lavender', 'pink', 'peach'].forEach(k => {
      String(css).replace(/([^{}]+)\{([^{}]*)\}/g, (all, sel, body) => {
        sel = sel.trim(); if (!sel || sel[0] === '@') return all;
        const nb = themeColor(body, k);
        if (nb !== body) out.push(sel.split(',').map(s => 'html[data-illy-theme="' + k + '"] ' + s.trim()).join(',') + '{' + nb + '}');
        return all;
      });
    });
    const st = document.createElement('style');
    st.textContent = out.join('\n');
    (document.head || document.documentElement).appendChild(st);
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
  #dbs-panel{display:none;position:fixed;right:8px;top:80px;z-index:2147483647;width:390px !important;box-sizing:border-box !important;max-width:calc(100vw - 16px) !important;max-height:80vh;overflow:auto;background-color:#060a12;background-image:radial-gradient(600px 300px at 80% -10%,#10223d 0,transparent 60%),linear-gradient(rgba(45,226,230,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(45,226,230,.045) 1px,transparent 1px);background-size:auto,36px 36px,36px 36px;color:#d6e6f7;border:1px solid #1c3350;border-radius:6px;padding:10px;scrollbar-width:thin;scrollbar-color:#24456b #060a12;box-shadow:0 0 18px rgba(45,226,230,.18),0 4px 14px rgba(0,0,0,.6)}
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
  themePanel(css);   // the panel follows the theme of the Dashboard's Settings box (complaint 5)
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = 'dbs-root';
  root.innerHTML = '<div id="dbs-panel"></div><button id="dbs-btn">City Send</button><button id="dbs-hide" title="Hide or show the City Send button">&#8211;</button>';
  document.body.appendChild(root);
  const toastEl = document.createElement('div');
  toastEl.id = 'dbs-toast';
  document.body.appendChild(toastEl);
  const panel = root.querySelector('#dbs-panel');
  panel.addEventListener('click', e => { if (e.target.closest && e.target.closest('.illy-x')) panel.style.display = 'none'; });   // the X at the top right, in every state of the panel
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
        panel.innerHTML = '<button class="illy-x" id="dbs-x" title="Close">&times;</button><h3>City Send</h3><span class="dbs-warn">Error: ' + esc(err.message) + '</span>';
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
      panel.innerHTML = '<button class="illy-x" id="dbs-x" title="Close">&times;</button><h3>City Send</h3><span class="dbs-warn">Error: ' + esc(err.message) + '</span>';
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
      panel.innerHTML = '<button class="illy-x" id="dbs-x" title="Close">&times;</button><h3>City Send</h3>No cities found. Open a game page with the city dropdown at the top, or save an order in the Save New Order tab first.<br>';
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
      <button id="dbs-go">Send Trade</button><button id="dbs-stop">Stop</button><button id="dbs-del">Delete ticked</button>
      <div id="dbs-log"></div>`;
    }

    panel.innerHTML = `
      <button class="illy-x" id="dbs-x" title="Close">&times;</button><h3>City Send</h3>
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

// ======================= HubSend 0.4.24 =======================
__illyLate(function () {

(function () {
  'use strict';

  // Close button (X) at the top right, like the Dashboard's (user, 2 Dec): red in Retro Blue, gold in Black and Gold, the tint of the theme in the colour themes; Hybrid BG keeps the Retro Blue look.
  (() => {
    const T = { gold: '#f0cf80', gray: '#c9c9c9', green: '#b8e6b0', lavender: '#dccafd', pink: '#f2b8d0', peach: '#f2cfa6' };
    const st = document.createElement('style');
    st.textContent = '#dhs-panel button.illy-x{float:right;margin:0 0 0 4px !important;padding:0 8px !important;font-size:16px !important;line-height:1.2 !important;cursor:pointer;color:#ff5d73;background:linear-gradient(180deg,#4a1220,#2e0b14);border:1px solid #8a2a3a;border-radius:4px}#dhs-panel .illy-x:hover{border-color:#ff5d73;box-shadow:0 0 12px rgba(255,93,115,.4);color:#fff}' +
      Object.keys(T).map(k => 'html[data-illy-theme="' + k + '"] #dhs-panel .illy-x{color:' + T[k] + ';background:linear-gradient(180deg,color-mix(in srgb,' + T[k] + ' 24%,#000),color-mix(in srgb,' + T[k] + ' 12%,#000));border-color:color-mix(in srgb,' + T[k] + ' 45%,#000)}html[data-illy-theme="' + k + '"] #dhs-panel .illy-x:hover{border-color:' + T[k] + ';box-shadow:0 0 12px color-mix(in srgb,' + T[k] + ' 35%,transparent);color:#fff}').join('');
    (document.head || document.documentElement).appendChild(st);
  })();

  // <illy-helpers esc sleep themePanel>   (from Illy_Helpers.js: edit there, then run Build_Scripts.py helpers)
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // The blue and cyan of the Retro Blue look, turned into the hue of a chosen theme (Black and Gold, Fade to Black, Sage Mint, Lavender, Soft Pink, Peach) at the same lightness; dark navy becomes near black, reds and neutrals stay. th = the data-illy-theme value.
  function themeColor(str, th) {
    const TINT = { gold: '#d9c58a', hybrid: '#d9c58a', gray: '#c9c9c9', green: '#b8e6b0', lavender: '#dccafd', pink: '#f2b8d0', peach: '#f2cfa6' };
    if (!TINT[th]) return str;
    const hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0, s = 0; if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; };
    const T = [1, 3, 5].map(i => parseInt(TINT[th].slice(i, i + 2), 16)), lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b, LT = lum(T[0], T[1], T[2]);
    const conv = (r, g, b) => { const [h, s, l] = hsl(r, g, b); if (h < 165 || h > 265 || s < 0.15) return [r, g, b]; const y = lum(r, g, b); return l < 0.12 ? [Math.round(y), Math.round(y), Math.round(y)] : T.map(c => Math.round(y <= LT ? c * y / LT : c)); };   // the tint at the same brightness (the method of CityGrid's themes); dark navy becomes neutral
    return String(str)
      .replace(/#([0-9a-f]{6})\b/gi, (m, h) => '#' + conv(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)).map(c => c.toString(16).padStart(2, '0')).join(''))
      .replace(/#([0-9a-f]{3})\b/gi, (m, h) => '#' + conv(parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)).map(c => c.toString(16).padStart(2, '0')).join(''))
      .replace(/rgba\((\d+),\s*(\d+),\s*(\d+),/g, (m, r, g, b) => 'rgba(' + conv(+r, +g, +b).join(',') + ',');
  }

  // Adds, for each theme, a copy of every rule of css whose colours change, with the selectors prefixed by html[data-illy-theme="<key>"], so a panel written in Retro Blue follows the theme chosen in the Dashboard's Settings box (complaint 5, 3 Dec).
  function themePanel(css) {
    const out = [];
    ['gold', 'hybrid', 'gray', 'green', 'lavender', 'pink', 'peach'].forEach(k => {
      String(css).replace(/([^{}]+)\{([^{}]*)\}/g, (all, sel, body) => {
        sel = sel.trim(); if (!sel || sel[0] === '@') return all;
        const nb = themeColor(body, k);
        if (nb !== body) out.push(sel.split(',').map(s => 'html[data-illy-theme="' + k + '"] ' + s.trim()).join(',') + '{' + nb + '}');
        return all;
      });
    });
    const st = document.createElement('style');
    st.textContent = out.join('\n');
    (document.head || document.documentElement).appendChild(st);
  }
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
  #dhs-panel{display:none;position:fixed;right:8px;top:80px;z-index:2147483647;width:390px !important;box-sizing:border-box !important;max-width:calc(100vw - 16px) !important;max-height:80vh;overflow:auto;background-color:#060a12;background-image:radial-gradient(600px 300px at 80% -10%,#10223d 0,transparent 60%),linear-gradient(rgba(45,226,230,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(45,226,230,.045) 1px,transparent 1px);background-size:auto,36px 36px,36px 36px;color:#d6e6f7;border:1px solid #1c3350;border-radius:6px;padding:10px;scrollbar-width:thin;scrollbar-color:#24456b #060a12;box-shadow:0 0 18px rgba(45,226,230,.18),0 4px 14px rgba(0,0,0,.6)}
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
  themePanel(css);   // the panel follows the theme of the Dashboard's Settings box (complaint 5)
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = 'dhs-root';
  root.innerHTML = '<div id="dhs-panel"></div><button id="dhs-btn">Hub Send</button><button id="dhs-hide" title="Hide or show the Hub buttons">&#8211;</button>';
  document.body.appendChild(root);
  const toastEl = document.createElement('div');
  toastEl.id = 'dhs-toast';
  document.body.appendChild(toastEl);
  const panel = root.querySelector('#dhs-panel');
  panel.addEventListener('click', e => { if (e.target.closest && e.target.closest('.illy-x')) panel.style.display = 'none'; });   // the X at the top right, in every state of the panel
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
      <button class="illy-x" id="dhs-x" title="Close">&times;</button><h3>Hub Send saved trades</h3>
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
      
      <div id="dhs-log"></div>`;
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

// ======================= PrestigeSend 0.2.9 =======================
__illyLate(function () {

(function () {
  'use strict';

  // Close button (X) at the top right, like the Dashboard's (user, 2 Dec): red in Retro Blue, gold in Black and Gold, the tint of the theme in the colour themes; Hybrid BG keeps the Retro Blue look.
  (() => {
    const T = { gold: '#f0cf80', gray: '#c9c9c9', green: '#b8e6b0', lavender: '#dccafd', pink: '#f2b8d0', peach: '#f2cfa6' };
    const st = document.createElement('style');
    st.textContent = '#ps-panel button.illy-x{float:right;margin:0 0 0 4px !important;padding:0 8px !important;font-size:16px !important;line-height:1.2 !important;cursor:pointer;color:#ff5d73;background:linear-gradient(180deg,#4a1220,#2e0b14);border:1px solid #8a2a3a;border-radius:4px}#ps-panel .illy-x:hover{border-color:#ff5d73;box-shadow:0 0 12px rgba(255,93,115,.4);color:#fff}' +
      Object.keys(T).map(k => 'html[data-illy-theme="' + k + '"] #ps-panel .illy-x{color:' + T[k] + ';background:linear-gradient(180deg,color-mix(in srgb,' + T[k] + ' 24%,#000),color-mix(in srgb,' + T[k] + ' 12%,#000));border-color:color-mix(in srgb,' + T[k] + ' 45%,#000)}html[data-illy-theme="' + k + '"] #ps-panel .illy-x:hover{border-color:' + T[k] + ';box-shadow:0 0 12px color-mix(in srgb,' + T[k] + ' 35%,transparent);color:#fff}').join('');
    (document.head || document.documentElement).appendChild(st);
  })();

  // <illy-helpers toast esc sleep themePanel>   (from Illy_Helpers.js: edit there, then run Build_Scripts.py helpers)
  // A short message at the top of the page: dark cyan in Retro Blue, black and gold in Black and Gold (the theme chosen in the Dashboard's Settings box, html[data-illy-theme]). ms = how long it stays (6000 when not given).
  function toast(msg, ms) {
    const t = document.createElement('div');
    t.textContent = msg;
    const gold = document.documentElement.getAttribute('data-illy-theme') === 'gold';
    t.style.cssText = 'position:fixed;left:50%;top:44px;transform:translateX(-50%);z-index:2147483647;padding:8px 14px;border-radius:6px;font:13px Segoe UI,Arial,sans-serif;max-width:80vw;' +
      (gold ? 'background:#050505;color:#f0cf80;border:1px solid #d4a84b;box-shadow:0 0 14px rgba(212,168,75,.3),0 2px 10px rgba(0,0,0,.5)'
            : 'background:#0d1626;color:#d6e6f7;border:1px solid #1f4a6e;box-shadow:0 0 14px rgba(45,226,230,.25),0 2px 10px rgba(0,0,0,.5)');
    document.body.appendChild(t);
    setTimeout(() => t.remove(), ms || 6000);
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // The blue and cyan of the Retro Blue look, turned into the hue of a chosen theme (Black and Gold, Fade to Black, Sage Mint, Lavender, Soft Pink, Peach) at the same lightness; dark navy becomes near black, reds and neutrals stay. th = the data-illy-theme value.
  function themeColor(str, th) {
    const TINT = { gold: '#d9c58a', hybrid: '#d9c58a', gray: '#c9c9c9', green: '#b8e6b0', lavender: '#dccafd', pink: '#f2b8d0', peach: '#f2cfa6' };
    if (!TINT[th]) return str;
    const hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0, s = 0; if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; };
    const T = [1, 3, 5].map(i => parseInt(TINT[th].slice(i, i + 2), 16)), lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b, LT = lum(T[0], T[1], T[2]);
    const conv = (r, g, b) => { const [h, s, l] = hsl(r, g, b); if (h < 165 || h > 265 || s < 0.15) return [r, g, b]; const y = lum(r, g, b); return l < 0.12 ? [Math.round(y), Math.round(y), Math.round(y)] : T.map(c => Math.round(y <= LT ? c * y / LT : c)); };   // the tint at the same brightness (the method of CityGrid's themes); dark navy becomes neutral
    return String(str)
      .replace(/#([0-9a-f]{6})\b/gi, (m, h) => '#' + conv(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)).map(c => c.toString(16).padStart(2, '0')).join(''))
      .replace(/#([0-9a-f]{3})\b/gi, (m, h) => '#' + conv(parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)).map(c => c.toString(16).padStart(2, '0')).join(''))
      .replace(/rgba\((\d+),\s*(\d+),\s*(\d+),/g, (m, r, g, b) => 'rgba(' + conv(+r, +g, +b).join(',') + ',');
  }

  // Adds, for each theme, a copy of every rule of css whose colours change, with the selectors prefixed by html[data-illy-theme="<key>"], so a panel written in Retro Blue follows the theme chosen in the Dashboard's Settings box (complaint 5, 3 Dec).
  function themePanel(css) {
    const out = [];
    ['gold', 'hybrid', 'gray', 'green', 'lavender', 'pink', 'peach'].forEach(k => {
      String(css).replace(/([^{}]+)\{([^{}]*)\}/g, (all, sel, body) => {
        sel = sel.trim(); if (!sel || sel[0] === '@') return all;
        const nb = themeColor(body, k);
        if (nb !== body) out.push(sel.split(',').map(s => 'html[data-illy-theme="' + k + '"] ' + s.trim()).join(',') + '{' + nb + '}');
        return all;
      });
    });
    const st = document.createElement('style');
    st.textContent = out.join('\n');
    (document.head || document.documentElement).appendChild(st);
  }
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
  #ps-panel{display:none;position:fixed;right:8px;top:80px;z-index:2147483647;width:390px !important;box-sizing:border-box !important;max-width:calc(100vw - 16px) !important;max-height:80vh;overflow:auto;background-color:#060a12;background-image:radial-gradient(600px 300px at 80% -10%,#10223d 0,transparent 60%),linear-gradient(rgba(45,226,230,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(45,226,230,.045) 1px,transparent 1px);background-size:auto,36px 36px,36px 36px;color:#d6e6f7;border:1px solid #1c3350;border-radius:6px;padding:10px;font:13px 'Segoe UI',Arial,sans-serif;scrollbar-width:thin;scrollbar-color:#24456b #060a12;box-shadow:0 0 18px rgba(45,226,230,.18),0 4px 14px rgba(0,0,0,.6)}
  #ps-panel h3{margin:0 0 6px;font-size:14px;color:#2de2e6;letter-spacing:.04em;text-shadow:0 0 14px rgba(45,226,230,.45);cursor:move}
  #ps-panel label{display:block;margin:8px 0 2px;color:#eaf3ff;font-weight:600}
  #ps-panel input[type=text]{box-sizing:border-box !important;width:100% !important;background:#08111e !important;color:#d6e6f7 !important;border:1px solid #1c3350 !important;border-radius:4px !important;padding:4px 6px !important;font:13px 'Segoe UI',Arial,sans-serif !important}
  #ps-panel input[type=checkbox]{accent-color:#2de2e6}
  #ps-panel .pct{display:block;margin:0 0 4px;font-weight:400}
  #ps-panel .pct input[type=text].ps-pct{width:44px !important;min-width:0 !important;text-align:left !important;padding:4px 6px !important}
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
  themePanel(css);   // the panel follows the theme of the Dashboard's Settings box (complaint 5)
  document.head.appendChild(style);

  const panel = document.createElement('div');
  panel.id = 'ps-panel';
  document.body.appendChild(panel);
  panel.addEventListener('click', e => { if (e.target.closest && e.target.closest('.illy-x')) panel.style.display = 'none'; });   // the X at the top right, in every state of the panel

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
      <button class="illy-x" id="ps-x" title="Close">&times;</button><h3>Prestige Send</h3>
      <div class="tag" id="ps-from"></div>
      <label for="ps-city">Destination: one of your cities</label>
      <select id="ps-city" style="box-sizing:border-box;width:100%;background:#08111e;color:#d6e6f7;border:1px solid #1c3350;border-radius:4px;padding:4px 6px;font:13px 'Segoe UI',Arial,sans-serif"><option value="">(pick a city, or paste a link below)</option>${ownCities().map(c => `<option value="${esc(c.xy)}"${s.link && parseDest(s.link) && (parseDest(s.link).x + '|' + parseDest(s.link).y) === c.xy ? ' selected' : ''}>${esc(c.name)} (${esc(c.xy)})</option>`).join('')}</select>
      <label for="ps-link">Or destination link</label>
      <input type="text" id="ps-link" placeholder="https://elgea.illyriad.co.uk/#/Trade/Orders/540/-1965" value="${esc(s.link)}">
      <label>Total to send</label>
      <div>${TOTALS.map(n => `<label style="display:inline-block;margin:0 16px 0 0;font-weight:400"><input type="checkbox" class="ps-tot" value="${n}"${n === s.total ? ' checked' : ''}> ${n === MAX_TOTAL ? 'MAX' : fmt(n)}</label>`).join('')}</div>
      <label>Split in percent</label>
      <label style="margin:0 0 4px;font-weight:400"><input type="checkbox" id="ps-def"> Default distribution (25 / 25 / 25 / 25)</label>
      <div>${RES.map((n, i) => `<span class="pct"><input type="text" class="ps-pct" inputmode="decimal" value="${esc((String(s.split).match(/\d+(?:\.\d+)?/g) || [])[i] || 0)}"> % ${n}</span>`).join('')}</div>
      <div class="tag">The four percentages must add up to 100%.</div>
      <div id="ps-out"></div>
      <button id="ps-load">Load into trade page</button><button id="ps-send">Send Trade</button><button id="ps-next">Next City</button><button id="ps-reset">Reset</button>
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

// ======================= CityGrid 0.1.34 =======================
__illyLate(function () {

(function () {
  'use strict';

  // <illy-helpers esc sleep>   (from Illy_Helpers.js: edit there, then run Build_Scripts.py helpers)
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // </illy-helpers>

  const xOn = () => { try { return localStorage.getItem('illyGridX') !== '0'; } catch (e) { return true; } };   // the close × at the top right of the grid: on unless the Dashboard's Settings, City Grid Options, Close Button is unticked (user, 4 Dec)
  const autoCloseMs = () => { try { const n = parseInt(localStorage.getItem('illyGridClose'), 10); return (n >= 1 && n <= 300 ? n : 5) * 1000; } catch (e) { return 5000; } };    // the menu closes by itself this long after it opened (Dashboard Settings, City Grid Options, Autoclose; default 5 s)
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
  .icg-nm{font-weight:700;font-size:13px;color:#eaf3ff !important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .icg-ln{font-size:11px;color:#7f95ad !important}
  .icg-card .icg-cap{font-weight:700;color:#2de2e6 !important}   /* Capital line (0.1.29): bold; the colour of the theme, gold in Hybrid and Black and Gold */
  .icg-cr{display:block;text-align:left;font-size:11px;font-weight:700;letter-spacing:.08em;color:#ff8a99 !important}   /* its own line under the population (0.1.25): it no longer covers the text */
  .icg-cr:empty{display:none}
  .icg-dp{display:block;font-size:11px;font-weight:700;color:#ff8a99 !important}   /* incoming diplomats (0.1.32) */
  .icg-dp:empty{display:none}
  .icg-al{position:absolute;right:4px;top:4px;display:flex;gap:2px}
  .icg-al .cityMenu,.icg-al span{position:static !important;display:inline-block;width:auto;height:auto;margin:0 !important;padding:0 !important;border:0 !important;background-color:transparent !important;box-shadow:none !important}
  .icg-card.icg-on .icg-nm{color:${YELLOW} !important}
  .icg-card.icg-on .icg-ln{color:#c9b66a !important}
  /* Black and gold theme (the Dashboard's Settings box sets data-illy-theme on <html>) */
  html[data-illy-theme="gold"] #icg-panel{background-color:#050505;background-image:none;border-color:#7a7050;scrollbar-color:#7a7050 #050505;box-shadow:0 0 18px rgba(217,197,138,.12),0 4px 14px rgba(0,0,0,.6)}
  html[data-illy-theme="gold"] #icg-x{color:#e8d9a8;background:#000;border-color:#b9a56a}
  html[data-illy-theme="gold"] #icg-x:hover{border-color:#d9c58a;color:#fff;box-shadow:0 0 10px rgba(217,197,138,.3)}
  html[data-illy-theme="gold"] .icg-card{background:#0a0a0a;border-color:#3a3320}
  html[data-illy-theme="gold"] .icg-card:hover{border-color:#c9b77f;box-shadow:0 0 10px rgba(217,197,138,.28)}
  html[data-illy-theme="gold"] .icg-card.icg-on{background:#12100a;border-color:#d9c58a;box-shadow:0 0 10px rgba(217,197,138,.28)}
  html[data-illy-theme="gold"] .icg-card.icg-on .icg-nm{color:#eadcae !important}
  html[data-illy-theme="gold"] .icg-card.icg-on .icg-ln{color:#b9a878 !important}
  html[data-illy-theme="gold"] .icg-nm{color:#efe7d0 !important}
  html[data-illy-theme="gold"] .icg-ln{color:#9a8a5a !important}
  html[data-illy-theme="gold"] .icg-card .icg-cap{color:#f0cf80 !important}
  html[data-illy-theme="hybrid"] .icg-card .icg-cap{color:#f0cf80 !important}
  `;
  const style = document.createElement('style');
  // Themes (user, 2 Dec): every Black and Gold rule above is copied once for each of Black and Gray, Green, Lavender, Pink and Peach, with the gold and tan colours given the hue of that theme at the same brightness (reds and blues stay), selector data-illy-theme="<key>".
  const THEME_TINTS = { gray: '#c9c9c9', green: '#b8e6b0', lavender: '#dccafd', pink: '#f2b8d0', peach: '#f2cfa6' };
  function themeCss(css) {
    const gy = (r, g, b) => (r >= g && g >= b && r - b >= 24) ? 0.3 * r + 0.59 * g + 0.11 * b : null;
    const lines = css.split('\n').filter(l => l.includes('data-illy-theme="gold"'));
    return '\n' + Object.keys(THEME_TINTS).map(k => {
      const t = [1, 3, 5].map(i => parseInt(THEME_TINTS[k].slice(i, i + 2), 16)), L = 0.3 * t[0] + 0.59 * t[1] + 0.11 * t[2];
      const B = (k === 'lavender') ? 1.6 : 1, tint = y => { if (y > 80) y *= B; return t.map(c => Math.round(y <= L ? c * y / L : c)); };   // Lavender Bliss: light text is lifted (user, 2 Dec: too dark)
      return lines.map(l => l.replace(/data-illy-theme="gold"/g, 'data-illy-theme="' + k + '"')
        .replace(/#([0-9a-f]{6})\b/gi, (m, h) => { const y = gy(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4), 16)); return y == null ? m : '#' + tint(y).map(c => c.toString(16).padStart(2, '0')).join(''); })
        .replace(/rgba\((\d+),\s*(\d+),\s*(\d+),/g, (m, r, g, b) => { const y = gy(+r, +g, +b); return y == null ? m : 'rgba(' + tint(y).join(',') + ','; })).join('\n');
    }).join('\n');
  }
  style.textContent = css + themeCss(css);
  document.head.appendChild(style);

  let panel = null, timer = null, poll = null, pending = null, pendingAt = 0;

  const rows = () => [...document.querySelectorAll('.cityMenu[data-townid]')];

  // The game's own alerts of the row (span.cityAlert for an incoming army, span.cityResAlert for a resource alert such as low gold) are copied onto the card with their own classes, so the game's style draws them (complaint 15); the red Code Red letters of the Dashboard (window.illyCodeRed, complaint 13) sit at the bottom right. Both are read again at each poll.
  function syncExtras(card, row) {
    const al = card.querySelector('.icg-al'), cr = card.querySelector('.icg-cr'), q = card.querySelector('.icg-q'), dp = card.querySelector('.icg-dp');
    const id = card.getAttribute('data-icg-id'), now = Date.now();   // 0.1.32: queue numbers and incoming diplomats come from the records the Dashboard keeps in localStorage (read only)
    const rd = k => { try { return JSON.parse(localStorage.getItem(k) || '{}')[id] || null; } catch (e) { return null; } };
    const live = a => (a || []).filter(x => x.end == null || x.end > now).length;
    if (q) { const e = rd('illyEventsSync'), t = e ? 'Build ' + live(e.b) + '  Research ' + live(e.r) : ''; if (q.textContent !== t) q.textContent = t; }
    if (dp) { const m = rd('illyDiploMove'), n = m ? live(m.in) : 0, t = n ? 'Diplo incoming ' + n : ''; if (dp.textContent !== t) dp.textContent = t; }
    if (al && row) { const h = [...row.querySelectorAll('span.cityAlert,span.cityResAlert')].map(e => e.outerHTML).join(''); if (al.dataset.h !== h) { al.dataset.h = h; al.innerHTML = h ? '<div class="cityMenu">' + h + '</div>' : ''; } }
    if (cr) { let t = ''; try { t = typeof window.illyCodeRed === 'function' ? window.illyCodeRed(card.getAttribute('data-icg-id')) : ''; } catch (e) { t = ''; } if (cr.textContent !== t) { cr.textContent = t; cr.title = t ? 'Code Red: R resources losing stock, M mana, T no troop queue, D no diplomat queue, P no production queue, MR no active rune, MG no active geo spell' : ''; } }
  }
  function cardFor(row) {
    const id = row.getAttribute('data-townid');
    const d = [...row.children].filter(e => e.tagName === 'DIV');
    const t = i => (d[i] ? d[i].textContent.replace(/\s+/g, ' ').trim() : '');
    const card = document.createElement('div');
    card.className = 'icg-card' + (row.classList.contains('selected') ? ' icg-on' : '');
    card.setAttribute('data-icg-id', id);
    const cap = /^(.*?)\s+-\s+(Capital.*)$/i.exec(t(0));   // the capital's "- Capital" goes on its own line (0.1.27)
    card.innerHTML = '<div class="icg-nm">' + esc(cap ? cap[1] : t(0)) + '</div>' + (cap ? '<div class="icg-ln icg-cap">' + esc(cap[2]) + '</div>' : '') + '<div class="icg-ln">' + esc(t(1)) + '</div><div class="icg-ln">' + esc(t(2)) + '</div>';
    card.title = t(0);
    const al = document.createElement('div'); al.className = 'icg-al'; card.appendChild(al);
    const q = document.createElement('div'); q.className = 'icg-ln icg-q'; card.appendChild(q);
    const dp = document.createElement('div'); dp.className = 'icg-dp'; card.appendChild(dp);
    const cr = document.createElement('div'); cr.className = 'icg-cr'; card.appendChild(cr);
    syncExtras(card, row);
    return card;
  }

  function paintActive() {
    if (!panel) return;
    const sel = document.querySelector('.cityMenu.selected');
    let on = sel ? sel.getAttribute('data-townid') : null;
    if (pending) {   // the clicked card stays yellow until the game shows that city as active (or 3.5 s pass)
      if (on === pending || Date.now() - pendingAt > 3500) pending = null; else on = pending;
    }
    panel.querySelectorAll('.icg-card').forEach(c => { c.classList.toggle('icg-on', c.getAttribute('data-icg-id') === on); syncExtras(c, document.querySelector('.cityMenu[data-townid="' + c.getAttribute('data-icg-id') + '"]')); });
  }

  async function pick(id) {
    pending = id; pendingAt = Date.now();
    paintActive();
    const row = document.querySelector('.cityMenu[data-townid="' + id + '"]');
    const go = () => { let g = ''; try { g = localStorage.getItem('illyGridGo') || ''; } catch (e) { /* ignore */ } const h = { trade: '#/Trade/Orders', map: '#/Town/Map', mil: '#/Military' }[g]; if (h) { console.log('[CityGrid] opening ' + h + ' (setting ' + g + ')'); setTimeout(() => { location.hash = h; }, 600); setTimeout(() => { if (location.hash !== h) { console.log('[CityGrid] the game went back to ' + location.hash + '; opening ' + h + ' again'); location.hash = h; } }, 2200); } };   // City Grid Opens (Dashboard Settings): set after the game has finished switching city, and again if it sent the page back
    if (!row) return;
    const isSel = () => { const r = document.querySelector('.cityMenu[data-townid="' + id + '"]'); return !!(r && r.classList.contains('selected')); };   // looked up again each time: the game redraws the menu after a switch, so the row clicked can be replaced by a new element that is the one that gets selected (3 Dec: City Grid Opens did nothing)
    if (isSel()) { go(); return; }
    const fire = el => ['mousedown', 'mouseup', 'click'].forEach(t => el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: window })));
    for (const el of [row.getElementsByTagName('div')[0], row, row.querySelector('a')].filter(Boolean)) {   // the targets CitySend tries, in turn
      fire(el);
      for (let t = 0; t < 1500; t += 250) { if (isSel()) { go(); return; } await sleep(250); }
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
    if (xOn()) {
      const x = document.createElement('div');
      x.id = 'icg-x'; x.textContent = '×'; x.title = 'Close';
      x.addEventListener('click', closeMenu);
      panel.appendChild(x);
    }
    panel.appendChild(grid);
    grid.addEventListener('click', e => {
      const c = e.target.closest('.icg-card');
      if (!c) return;
      const id = c.getAttribute('data-icg-id'), sel = document.querySelector('.cityMenu.selected');
      const other = !(sel && sel.getAttribute('data-townid') === id);   // a city other than the active one: the menu closes at once instead of waiting for the timer
      pick(id);
      if (other) closeMenu();
    });
    if (anchor) { const b = anchor.getBoundingClientRect(); panel.style.top = Math.round(b.bottom + 6) + 'px'; }
    document.body.appendChild(panel);
    document.documentElement.setAttribute('data-icg-open', '1');
    timer = setTimeout(closeMenu, autoCloseMs());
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

// ======================= MapNotes 0.4.6 =======================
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
  // The 10 square circle follows the theme (user, 3 Dec; the attribute data-illy-theme on <html>, read at every draw): cyan in Retro Blue, gold in Hybrid BG and Black and Gold, the theme's tint in the colour themes; its glow is the same colour.
  const RING_THEME = { blue: '#2de2e6', hybrid: '#d4a84b', gold: '#d4a84b', gray: '#c9c9c9', green: '#b8e6b0', lavender: '#dccafd', pink: '#f2b8d0', peach: '#f2cfa6' };
  const ringColour = () => RING_THEME[document.documentElement.getAttribute('data-illy-theme')] || RING_THEME.blue;
  const withAlpha = (hex, a) => 'rgba(' + [1, 3, 5].map(k => parseInt(hex.slice(k, k + 2), 16)).join(',') + ',' + a + ')';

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
  // Show Notes (the Dashboard's Settings box, user request 2 Dec): off hides the Notes tab beside Friends, the note marks on the map, the Note Color item, and the double-click / long press that opens a note.
  const notesOn = () => { try { return localStorage.getItem('illyShowNotes') === '1'; } catch (e) { return false; } };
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
    const s2 = [Z, X, Y, on, notesVer, notesOn(), citySig, noteColour(), radiusMode(), radiusMode() === 'all' && window.mapData && window.mapData.t ? Object.keys(window.mapData.t).length : 0].join();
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
        RING.forEach(R => { const tc = R.r === 10 ? ringColour() : null; g.beginPath(); g.arc(cx, cy, R.r * s, 0, Math.PI * 2); g.strokeStyle = tc || R.col; g.lineWidth = R.w; g.shadowColor = tc ? withAlpha(tc, .75) : (R.glow || 'transparent'); g.shadowBlur = R.blur || 0; g.stroke(); g.shadowBlur = 0; g.shadowColor = 'transparent'; });
      });
    }
    (notesOn() ? notes : []).forEach(n => {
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
    [sw.closest('td'), sw.closest('td') && sw.closest('td').nextElementSibling].forEach(c => { if (c) c.style.display = notesOn() ? '' : 'none'; });   // the Note Color item goes with the notes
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

  // ---------- the Radius Circles choice (click the words) ----------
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
    if (!notesOn() || !onMap() || !e.target.closest || !e.target.closest('#mapDiv')) return;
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
    if (!notesOn() || e.touches.length !== 1 || !onMap() || !e.target.closest || !e.target.closest('#mapDiv')) return;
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
    const tb0 = document.getElementById('illy-mn-tab');
    if (!notesOn()) { if (tb0) { if (tb0.classList.contains('selected')) showNotesTab(false); tb0.style.display = 'none'; } return; }
    if (tb0 && tb0.style.display === 'none') tb0.style.display = '';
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

// ======================= CheckDistance 0.1.9 =======================
__illyLate(function () {

(function () {
  'use strict';

  // <illy-helpers esc toast cities themeInline>   (from Illy_Helpers.js: edit there, then run Build_Scripts.py helpers)
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  // A short message at the top of the page: dark cyan in Retro Blue, black and gold in Black and Gold (the theme chosen in the Dashboard's Settings box, html[data-illy-theme]). ms = how long it stays (6000 when not given).
  function toast(msg, ms) {
    const t = document.createElement('div');
    t.textContent = msg;
    const gold = document.documentElement.getAttribute('data-illy-theme') === 'gold';
    t.style.cssText = 'position:fixed;left:50%;top:44px;transform:translateX(-50%);z-index:2147483647;padding:8px 14px;border-radius:6px;font:13px Segoe UI,Arial,sans-serif;max-width:80vw;' +
      (gold ? 'background:#050505;color:#f0cf80;border:1px solid #d4a84b;box-shadow:0 0 14px rgba(212,168,75,.3),0 2px 10px rgba(0,0,0,.5)'
            : 'background:#0d1626;color:#d6e6f7;border:1px solid #1f4a6e;box-shadow:0 0 14px rgba(45,226,230,.25),0 2px 10px rgba(0,0,0,.5)');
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
        return { id: el.getAttribute('data-townid'), name: cleanName(d ? d.textContent : el.textContent), selected: el.classList.contains('selected'), xy: m ? m[1] + '|' + m[2] : '' };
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

  // The blue and cyan of the Retro Blue look, turned into the hue of a chosen theme (Black and Gold, Fade to Black, Sage Mint, Lavender, Soft Pink, Peach) at the same lightness; dark navy becomes near black, reds and neutrals stay. th = the data-illy-theme value.
  function themeColor(str, th) {
    const TINT = { gold: '#d9c58a', hybrid: '#d9c58a', gray: '#c9c9c9', green: '#b8e6b0', lavender: '#dccafd', pink: '#f2b8d0', peach: '#f2cfa6' };
    if (!TINT[th]) return str;
    const hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0, s = 0; if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; };
    const T = [1, 3, 5].map(i => parseInt(TINT[th].slice(i, i + 2), 16)), lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b, LT = lum(T[0], T[1], T[2]);
    const conv = (r, g, b) => { const [h, s, l] = hsl(r, g, b); if (h < 165 || h > 265 || s < 0.15) return [r, g, b]; const y = lum(r, g, b); return l < 0.12 ? [Math.round(y), Math.round(y), Math.round(y)] : T.map(c => Math.round(y <= LT ? c * y / LT : c)); };   // the tint at the same brightness (the method of CityGrid's themes); dark navy becomes neutral
    return String(str)
      .replace(/#([0-9a-f]{6})\b/gi, (m, h) => '#' + conv(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)).map(c => c.toString(16).padStart(2, '0')).join(''))
      .replace(/#([0-9a-f]{3})\b/gi, (m, h) => '#' + conv(parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)).map(c => c.toString(16).padStart(2, '0')).join(''))
      .replace(/rgba\((\d+),\s*(\d+),\s*(\d+),/g, (m, r, g, b) => 'rgba(' + conv(+r, +g, +b).join(',') + ',');
  }

  // For a panel built with inline styles: turns the colours of el and of everything in it into the colours of the theme chosen now (call it each time the panel is built).
  function themeInline(el) {
    const th = document.documentElement.getAttribute('data-illy-theme');
    if (!th) return;
    [el].concat([...el.querySelectorAll('[style]')]).forEach(e => { const s = e.getAttribute('style'); if (s) { const n = themeColor(s, th); if (n !== s) e.setAttribute('style', n); } });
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
      document.body.appendChild(el);
    }
    // the frame is written in Retro Blue again at every open, then turned into the theme chosen now (it was themed once, so a later theme change or a reopen kept the old colours); a dragged position is kept
    const pos = { l: el.style.left, t: el.style.top, r: el.style.right };
    {
      el.style.cssText = 'position:fixed;right:8px;top:80px;z-index:2147483647;width:280px;max-height:80vh;overflow:auto;background-color:#060a12;background-image:linear-gradient(rgba(45,226,230,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(45,226,230,.045) 1px,transparent 1px);background-size:36px 36px;border:1px solid #1c3350;border-radius:6px;padding:10px;box-shadow:0 0 18px rgba(45,226,230,.18),0 4px 14px rgba(0,0,0,.6);font:13px Segoe UI,Arial,sans-serif;color:#d6e6f7;scrollbar-width:thin';
    }
    if (pos.l) { el.style.left = pos.l; el.style.top = pos.t; el.style.right = pos.r; }
    const td = 'border-bottom:1px solid #1c3350;padding:2px 6px;background:transparent;';
    el.innerHTML =
      '<div id="illy-cd-h" style="display:flex;justify-content:space-between;align-items:center;cursor:move"><b style="color:#2de2e6;letter-spacing:.04em;white-space:nowrap">Town Dists [' + x + '|' + y + ']</b>' +
      '<button id="illy-cd-x" style="' + btnCss + '">Close</button></div>' +
      '<table style="border-collapse:collapse;width:100%;margin-top:6px"><tr><td style="' + td + 'color:#2de2e6;font-weight:bold;text-align:left">Name</td><td style="' + td + 'color:#2de2e6;font-weight:bold;text-align:right">Dist</td></tr>' +
      cities.map((c, i) => '<tr><td style="' + td + 'color:' + (i ? '#d6e6f7' : '#2de2e6') + ';text-align:left">' + esc(c.name) + '</td><td style="' + td + 'color:' + (i ? '#d6e6f7' : '#2de2e6') + ';text-align:right">' + c.d + '</td></tr>').join('') +
      '</table>';
    themeInline(el);   // the window follows the theme of the Dashboard's Settings box (complaint 5)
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

// ======================= PopSync 0.5.3 =======================
__illyLate(function () {

(function () {
  'use strict';

  // <illy-helpers toast cleanName cities download themePanel>   (from Illy_Helpers.js: edit there, then run Build_Scripts.py helpers)
  // A short message at the top of the page: dark cyan in Retro Blue, black and gold in Black and Gold (the theme chosen in the Dashboard's Settings box, html[data-illy-theme]). ms = how long it stays (6000 when not given).
  function toast(msg, ms) {
    const t = document.createElement('div');
    t.textContent = msg;
    const gold = document.documentElement.getAttribute('data-illy-theme') === 'gold';
    t.style.cssText = 'position:fixed;left:50%;top:44px;transform:translateX(-50%);z-index:2147483647;padding:8px 14px;border-radius:6px;font:13px Segoe UI,Arial,sans-serif;max-width:80vw;' +
      (gold ? 'background:#050505;color:#f0cf80;border:1px solid #d4a84b;box-shadow:0 0 14px rgba(212,168,75,.3),0 2px 10px rgba(0,0,0,.5)'
            : 'background:#0d1626;color:#d6e6f7;border:1px solid #1f4a6e;box-shadow:0 0 14px rgba(45,226,230,.25),0 2px 10px rgba(0,0,0,.5)');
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
        return { id: el.getAttribute('data-townid'), name: cleanName(d ? d.textContent : el.textContent), selected: el.classList.contains('selected'), xy: m ? m[1] + '|' + m[2] : '' };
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


  // The blue and cyan of the Retro Blue look, turned into the hue of a chosen theme (Black and Gold, Fade to Black, Sage Mint, Lavender, Soft Pink, Peach) at the same lightness; dark navy becomes near black, reds and neutrals stay. th = the data-illy-theme value.
  function themeColor(str, th) {
    const TINT = { gold: '#d9c58a', hybrid: '#d9c58a', gray: '#c9c9c9', green: '#b8e6b0', lavender: '#dccafd', pink: '#f2b8d0', peach: '#f2cfa6' };
    if (!TINT[th]) return str;
    const hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0, s = 0; if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; };
    const T = [1, 3, 5].map(i => parseInt(TINT[th].slice(i, i + 2), 16)), lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b, LT = lum(T[0], T[1], T[2]);
    const conv = (r, g, b) => { const [h, s, l] = hsl(r, g, b); if (h < 165 || h > 265 || s < 0.15) return [r, g, b]; const y = lum(r, g, b); return l < 0.12 ? [Math.round(y), Math.round(y), Math.round(y)] : T.map(c => Math.round(y <= LT ? c * y / LT : c)); };   // the tint at the same brightness (the method of CityGrid's themes); dark navy becomes neutral
    return String(str)
      .replace(/#([0-9a-f]{6})\b/gi, (m, h) => '#' + conv(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)).map(c => c.toString(16).padStart(2, '0')).join(''))
      .replace(/#([0-9a-f]{3})\b/gi, (m, h) => '#' + conv(parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)).map(c => c.toString(16).padStart(2, '0')).join(''))
      .replace(/rgba\((\d+),\s*(\d+),\s*(\d+),/g, (m, r, g, b) => 'rgba(' + conv(+r, +g, +b).join(',') + ',');
  }

  // Adds, for each theme, a copy of every rule of css whose colours change, with the selectors prefixed by html[data-illy-theme="<key>"], so a panel written in Retro Blue follows the theme chosen in the Dashboard's Settings box (complaint 5, 3 Dec).
  function themePanel(css) {
    const out = [];
    ['gold', 'hybrid', 'gray', 'green', 'lavender', 'pink', 'peach'].forEach(k => {
      String(css).replace(/([^{}]+)\{([^{}]*)\}/g, (all, sel, body) => {
        sel = sel.trim(); if (!sel || sel[0] === '@') return all;
        const nb = themeColor(body, k);
        if (nb !== body) out.push(sel.split(',').map(s => 'html[data-illy-theme="' + k + '"] ' + s.trim()).join(',') + '{' + nb + '}');
        return all;
      });
    });
    const st = document.createElement('style');
    st.textContent = out.join('\n');
    (document.head || document.documentElement).appendChild(st);
  }
  // </illy-helpers>

  const KEY = 'illyPopSync';            // localStorage: { "<townId>": { name, pop, date } }
  const fmt = n => Number(n).toLocaleString('en-US');

  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };

  // ---------- styles of the Pop Requirements window ----------
  const css = `
  #dps-panel{display:none;position:fixed;right:8px;top:80px;z-index:2147483647;width:470px !important;box-sizing:border-box !important;max-width:calc(100vw - 16px) !important;max-height:80vh;overflow:auto;background-color:#060a12;background-image:radial-gradient(600px 300px at 80% -10%,#10223d,transparent 60%),linear-gradient(rgba(45,226,230,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(45,226,230,.045) 1px,transparent 1px);background-size:auto,36px 36px,36px 36px;border:1px solid #1c3350;border-radius:6px;padding:10px;box-shadow:0 0 18px rgba(45,226,230,.18),0 4px 14px rgba(0,0,0,.6);color:#d6e6f7;font:13px 'Segoe UI',Arial,sans-serif}
  #dps-panel h3{margin:0 0 6px;font-size:14px;color:#2de2e6;letter-spacing:.04em;text-shadow:0 0 14px rgba(45,226,230,.45);cursor:move}
  #dps-panel button{margin:4px 8px 4px 0 !important;padding:3px 7px !important;min-width:0 !important;width:auto !important;height:auto !important;font-size:12px !important;line-height:1.3 !important;background:linear-gradient(180deg,#12304a,#0b1d31) !important;background-image:linear-gradient(180deg,#12304a,#0b1d31) !important;color:#2de2e6 !important;border:1px solid #1f4a6e !important;border-radius:4px !important;box-shadow:none !important;text-shadow:none !important;font-weight:600 !important;text-align:center !important;cursor:pointer}
  #dps-panel button:hover{border-color:#2de2e6 !important;box-shadow:0 0 12px rgba(45,226,230,.35) !important;color:#fff !important}
  #dps-panel .dps-stat{margin:4px 0;color:#eaf3ff}
  #dps-panel .dps-tag{font-size:11px;color:#7f95ad}
  #dps-panel .dps-bad{font-weight:700;color:#ff5d73}
  #dps-panel label{accent-color:#2de2e6}
  #dps-panel .dps-list{max-height:260px;overflow:auto;background:#08111e;border:1px solid #1c3350;border-radius:4px;margin-top:6px}
  #dps-panel table{width:100%;border-collapse:collapse}
  #dps-panel td{padding:3px 4px;border-bottom:1px solid #1c3350;color:#d6e6f7 !important;background:transparent !important}
  #dps-panel td.n{text-align:right;color:#eaf3ff !important}
  #dps-panel td.dps-tag{color:#7f95ad !important}
  #dps-panel .dps-stat,#dps-panel label,#dps-panel .dps-list{color:#eaf3ff !important}
  #dps-panel .dps-tag{color:#7f95ad !important}
  #dps-panel .dps-bad{color:#ff5d73 !important}
  #dps-panel .dps-ok{margin:2px 0 6px;padding:4px 6px;border:1px solid #1f6e4a;border-radius:4px;background:rgba(40,200,120,.12);color:#6ff0a8 !important;font-weight:700}
  #dps-panel tr.on td{background:rgba(45,226,230,.14) !important}
  `;
  const style = document.createElement('style');
  style.textContent = '';
  document.head.appendChild(style);
  // Redraw without losing the scroll of the city list
  function setBody(body, html) {
    const oldList = body.querySelector('.dps-list'), lt = oldList ? oldList.scrollTop : 0;
    body.innerHTML = html;
    const list = body.querySelector('.dps-list');
    if (list) list.scrollTop = lt;
  }

  // ---------- Pop Requirements (user, 3 Dec; the Pop Req tab of Illy City Planner.xlsx) ----------
  // POP_REQ[n] is the population the account needs for town n (n = 2 to 60); SETTLERS[n] the settlers listed for it (only some towns are listed).
  const POP_REQ = {}; [450,2000,5000,10000,20000,40000,75000,130000,170777,211555,252332,293109,333886,374664,415441,456218,496995,537773,578550,619327,660105,700882,741659,782436,823214,863991,904768,945545,986323,1125000,1174000,1224000,1274000,1325000,1377000,1430000,1484000,1538000,1593000,1649000,1705000,1762000,1820000,1879000,1938000,1998000,2059000,2121000,2183000,2246000,2310000,2375000,2441000,2507000,2574000,2642000,2710000,2779000,2849000].forEach((p, i) => { POP_REQ[i + 2] = p; });
  const SETTLERS = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 6, 8: 7, 9: 8, 10: 9, 11: 10, 12: 11, 13: 12, 14: 13, 15: 14, 16: 15, 17: 16, 18: 17, 19: 18, 20: 19, 21: 20, 22: 21, 23: 22, 24: 23, 25: 24, 26: 25, 27: 26, 28: 27, 29: 28, 30: 29, 31: 30, 32: 31, 33: 32, 53: 37, 60: 45 };
  const reqCss = css.replace(/#dps-panel/g, '#dps-req') + '#dps-req tr.dpr-h td{position:sticky;top:0;background:#0b1d31 !important;color:#2de2e6 !important;font-weight:700}';
  // the window is built when it is first opened from the Illy Tools entry, not at every page load (user, 4 Dec)
  let reqPanel = null;
  function buildReq() {
  if (reqPanel) return;
  style.textContent += reqCss;
  themePanel(reqCss);   // the window follows the theme of the Dashboard's Settings box, Hybrid BG included (tester, v1.1.14: the theme was not applied)
  reqPanel = document.createElement('div');
  reqPanel.id = 'dps-req';
  // The X close button at the top right, the same as the Dashboard's (user, 3 Dec: every menu has one; no Close button at the bottom)
  const XQ = '#dps-req #dpr-x', RED = 'background:linear-gradient(180deg,#4a1220,#2e0b14) !important;background-image:linear-gradient(180deg,#4a1220,#2e0b14) !important;color:#ff5d73 !important;border:1px solid #8a2a3a !important';
  style.textContent += '#dps-req #dpr-head{display:flex;align-items:center;justify-content:space-between;gap:8px}#dps-req #dpr-head h3{margin:0;flex:1 1 auto;cursor:move}' +
    XQ + '{' + RED + ';margin:0 !important;padding:0 8px !important;font-size:16px !important;line-height:1.2 !important;border-radius:4px !important;width:auto !important;min-width:0 !important;height:auto !important;box-shadow:none !important;text-shadow:none !important;font-weight:600 !important;cursor:pointer}' +
    XQ + ':hover{border-color:#ff5d73 !important;box-shadow:0 0 12px rgba(255,93,115,.4) !important;color:#fff !important}' +
    'html[data-illy-theme="gold"] ' + XQ + '{background:linear-gradient(180deg,#3a3016,#241d0c) !important;background-image:linear-gradient(180deg,#3a3016,#241d0c) !important;color:#f0cf80 !important;border-color:#8a7a4a !important}' +
    Object.keys({ gray: '#c9c9c9', green: '#b8e6b0', lavender: '#dccafd', pink: '#f2b8d0', peach: '#f2cfa6' }).map(k => { const c = { gray: '#c9c9c9', green: '#b8e6b0', lavender: '#dccafd', pink: '#f2b8d0', peach: '#f2cfa6' }[k], q = 'html[data-illy-theme="' + k + '"] ' + XQ;
      return q + '{background:linear-gradient(180deg,color-mix(in srgb,' + c + ' 24%,#000),color-mix(in srgb,' + c + ' 12%,#000)) !important;background-image:linear-gradient(180deg,color-mix(in srgb,' + c + ' 24%,#000),color-mix(in srgb,' + c + ' 12%,#000)) !important;color:' + c + ' !important;border-color:color-mix(in srgb,' + c + ' 55%,#000) !important}'; }).join('');
  reqPanel.innerHTML = '<div id="dpr-head"><h3 id="dpr-title">Pop Requirements</h3><button id="dpr-x" title="Close">&times;</button></div><div id="dpr-body"></div>';
  reqPanel.querySelector('#dpr-x').onclick = () => { reqPanel.style.display = 'none'; };
  document.body.appendChild(reqPanel);
  (function () {   // drag by the title
    const h = reqPanel.querySelector('#dpr-title');
    let sx, sy, ox, oy, on = false;
    h.onmousedown = e => { on = true; sx = e.clientX; sy = e.clientY; const r = reqPanel.getBoundingClientRect(); ox = r.left; oy = r.top; e.preventDefault(); };
    document.addEventListener('mousemove', e => { if (!on) return; reqPanel.style.left = (ox + e.clientX - sx) + 'px'; reqPanel.style.top = (oy + e.clientY - sy) + 'px'; reqPanel.style.right = 'auto'; });
    document.addEventListener('mouseup', () => { on = false; });
  })();
  }
  let lastReq = '';
  function drawReq() {   // one row per town number: the population and settlers needed, and the population added since the town before
    const body = reqPanel.querySelector('#dpr-body'), cities = accountCities(), d = load();
    const n = cities.length, next = n + 1;
    const done = cities.filter(c => d[c.id]).length, have = cities.reduce((a, c) => a + (d[c.id] ? d[c.id].pop : 0), 0);
    const need = POP_REQ[next];
    let html = '<div class="dps-stat">Cities <b>' + n + '</b> &middot; next city <b>' + next + '</b> &middot; population now <b>' + fmt(have) + '</b> (' + done + ' of ' + n + ' recorded)' +
      (need ? ' &middot; ' + (have >= need ? '<span class="dps-ok" style="display:inline-block;margin:0">Enough, ' + fmt(have - need) + ' over</span>' : '<span class="dps-bad">Short ' + fmt(need - have) + '</span>') : '') + '</div>';
    html += '<div class="dps-list" style="max-height:60vh"><table><tr class="dpr-h"><td>City #</td><td class="n">Population</td><td class="n">Settlers</td><td class="n">Added Pop</td></tr>';
    for (let t = 2; t <= 60; t++) {
      const add = POP_REQ[t - 1] ? POP_REQ[t] - POP_REQ[t - 1] : POP_REQ[t];
      html += '<tr' + (t === next ? ' class="on" id="dpr-next"' : '') + (t <= n ? ' style="opacity:.55"' : '') + '><td>' + t + (t === next ? ' <span class="dps-tag">next</span>' : '') + '</td><td class="n">' + fmt(POP_REQ[t]) + '</td><td class="n">' + (SETTLERS[t] || '') + '</td><td class="n">' + fmt(add) + '</td></tr>';
    }
    html += '</table></div>';
    if (html === lastReq) return;
    const keep = body.querySelector('.dps-list') ? body.querySelector('.dps-list').scrollTop : null;
    lastReq = html;
    setBody(body, html);
    const l = body.querySelector('.dps-list'), nx = body.querySelector('#dpr-next');
    if (l) l.scrollTop = keep != null ? keep : (nx ? Math.max(0, nx.offsetTop - 60) : 0);
  }
  setInterval(() => { if (reqPanel && reqPanel.style.display === 'block') drawReq(); }, 1500);
  (window.__illyMenuQ = window.__illyMenuQ || []).push({ group: 'Illy Tools', label: 'Pop Requirements', keepOpen: true, onClick: () => { buildReq(); reqPanel.style.display = 'block'; lastReq = ''; drawReq(); } });
})();
});

// ======================= MailSearch 0.2.11 =======================
__illyLate(function () {

(function () {
  'use strict';

  // Same-origin reads of the game's mail pages (as BattleSync): list /Communication/Mail/<category>/1/-1/1/1/<page>, one mail /Communication/ReadMail/<id>.
  const HDR = { 'x-requested-with': 'XMLHttpRequest' };
  const CATEGORIES = [1, 2, 3, 4, 5, 6, 7, 8, 9];   // 1 Player, 5 Diplomacy, 6 Military are known; the others are tried and give an empty list when they do not exist
  const VER = '0.2.11';
  console.log('[MailSearch] ' + VER + ' loaded');
  const GAP_MS = 350, MAX_PAGES = 300, MAX_SHOWN = 200;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const clean = t => String(t || '').replace(/\s+/g, ' ').trim();
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const parse = html => new DOMParser().parseFromString(html, 'text/html');
  async function getHtml(url) {
    const r = await fetch(url, { headers: HDR, credentials: 'same-origin' });
    if (!r.ok) throw new Error(url + ': HTTP ' + r.status);
    return r.text();
  }
  const acct = () => String(window.CurPlayerName || 'account');

  // ---------- the store: one record per mail { key, id, acct, title, from, date, text } ----------
  let dbp = null, mem = [];   // mem: the fallback when IndexedDB does not open (the index then lasts until the page is reloaded)
  function db() {
    if (!dbp) dbp = new Promise(ok => {
      let done = false;
      const end = v => { if (!done) { done = true; ok(v); } };
      setTimeout(() => end(null), 3000);   // a hung or blocked open must not freeze the search
      try {
        const q = indexedDB.open('illyMailSearch', 1);
        q.onupgradeneeded = () => q.result.createObjectStore('mail', { keyPath: 'key' });
        q.onsuccess = () => end(q.result);
        q.onerror = () => end(null);
        q.onblocked = () => end(null);
      } catch (e) { end(null); }
    });
    return dbp;
  }
  const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  async function allMail() { const d = await db(); if (!d) return mem.filter(m => m.acct === acct()); return (await req(d.transaction('mail').objectStore('mail').getAll())).filter(m => m.acct === acct()); }
  async function putMail(m) { const d = await db(); if (!d) { mem.push(m); return; } return req(d.transaction('mail', 'readwrite').objectStore('mail').put(m)); }
  async function clearMail() { const d = await db(); const all = await allMail(); if (!d) { mem = mem.filter(m => m.acct !== acct()); return; } const st = d.transaction('mail', 'readwrite').objectStore('mail'); all.forEach(m => st.delete(m.key)); }

  // ---------- reading ----------
  async function listPage(category, page) {
    const doc = parse(await getHtml('/Communication/Mail/' + category + '/1/-1/1/1/' + page));
    const out = [];
    doc.querySelectorAll('a[href*="ReadMail/"]').forEach(a => {
      const m = a.getAttribute('href').match(/ReadMail\/(\d+)/);
      if (m && !out.some(o => o.id === m[1])) out.push({ id: m[1], title: clean(a.textContent) });
    });
    return out;
  }
  async function readMail(item) {
    const doc = parse(await getHtml('/Communication/ReadMail/' + item.id));
    doc.querySelectorAll('script,style').forEach(e => e.remove());
    const field = re => { const td = [...doc.querySelectorAll('td')].find(t => re.test(clean(t.textContent)) && clean(t.textContent).length < 20); return td && td.nextElementSibling ? clean(td.nextElementSibling.textContent) : ''; };
    const h2 = doc.querySelector('h2');
    const root = doc.querySelector('#MainContentDiv') || doc.body;
    // the subject is the text of the mail's link in the list (as the user sees it); the heading of the mail page is only the fallback
    return { key: acct() + ':' + item.id, id: item.id, acct: acct(), title: item.title || (h2 ? clean(h2.textContent) : ''), lv: !!item.title, from: field(/^(From|Sender):/i), date: field(/^Date:/i), text: clean(root.textContent) };
  }

  // ---------- the window (user, 3 Dec: a floating window opened from the Illy Tools group, dark gray like the page) ----------
  let win = null;   // the window is built when it is first needed (the Illy Tools entry or the quiet update), not at every page load (user, 4 Dec)
  const $ = s => win.querySelector(s);
  function build() {
  if (win) return;
  const style = document.createElement('style');
  style.textContent = `
  #mls-box{position:fixed;right:12px;top:140px;width:546px;max-width:96vw;z-index:2147483000;display:none;flex-direction:column;padding:10px 12px;box-sizing:border-box;font:13px Segoe UI,Arial,sans-serif;color:var(--mls-txt);background:var(--mls-panel);border:1px solid var(--mls-edge);border-radius:6px;box-shadow:0 4px 16px rgba(0,0,0,.6)}
  #mls-box .mls-edge{position:absolute;top:0;bottom:0;width:7px;cursor:ew-resize;z-index:2}
  #mls-box .mls-edge.t,#mls-box .mls-edge.b{left:0;right:0;top:auto;bottom:auto;width:auto;height:7px;cursor:ns-resize}
  #mls-box .mls-edge.t{top:-3px}
  #mls-box .mls-edge.b{bottom:-3px}
  #mls-box.sized #mls-res{flex:1 1 0;min-height:0;max-height:none}
  #mls-box .mls-edge.l{left:-3px}
  #mls-box .mls-edge.r{right:-3px}
  #mls-box #mls-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
  #mls-box #mls-title{margin:0;flex:1 1 auto;cursor:move;font-size:15px;font-weight:600;color:var(--mls-acc) !important}
  #mls-box #mls-x{background:var(--mls-inp) !important;background-image:none !important;color:var(--mls-acc) !important;border:1px solid var(--mls-edge) !important;margin:0 !important;padding:0 8px !important;font-size:16px !important;line-height:1.2 !important;border-radius:4px !important;width:auto !important;min-width:0 !important;height:auto !important;cursor:pointer}
  #mls-box #mls-x:hover{border-color:var(--mls-acc) !important;color:var(--mls-hi) !important}
  #mls-box input[type=text]{display:block;flex:1 1 auto;min-width:0;box-sizing:border-box;height:26px;padding:3px 8px;background:var(--mls-inp) !important;color:var(--mls-hi) !important;border:1px solid var(--mls-edge) !important;border-radius:4px;font:13px Segoe UI,Arial,sans-serif;box-shadow:none !important}
  #mls-box input[type=text]:focus{outline:none;border-color:var(--mls-acc) !important}
  #mls-box input[type=text]::placeholder{color:var(--mls-dim)}
  #mls-box button.mls-b,#mls-go{background:var(--mls-inp) !important;background-image:none !important;color:var(--mls-acc) !important;border:1px solid var(--mls-edge) !important;border-radius:4px !important;margin:0 !important;padding:0 10px !important;height:26px !important;min-width:0 !important;width:auto !important;font:12px Segoe UI,Arial,sans-serif !important;cursor:pointer}
  #mls-box button.mls-b:hover,#mls-go:hover{border-color:var(--mls-acc) !important;color:var(--mls-hi) !important}
  #mls-box .mls-bar button{white-space:nowrap;flex:0 0 auto}
  #mls-box .mls-bar{display:flex;align-items:center;gap:8px;margin:8px 0 4px}
  #mls-box .mls-bar span{flex:1 1 auto;color:var(--mls-dim);font-size:12px}
  @keyframes mls-spin{to{transform:rotate(360deg)}}
  #mls-box .mls-gear{display:inline-block;font-size:18px;line-height:1;color:var(--mls-acc);animation:mls-spin 1.2s linear infinite}
  #mls-box .mls-bar span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #mls-res{max-height:55vh;overflow:auto;margin-top:6px;border:1px solid var(--mls-edge);border-radius:4px;background:var(--mls-ra)}
  #mls-res .mls-row{padding:5px 8px;cursor:pointer;background:var(--mls-ra)}
  #mls-res .mls-row:nth-child(even){background:var(--mls-rb)}
  #mls-res .mls-row:hover{background:var(--mls-hov)}
  #mls-res .mls-row b{color:var(--mls-acc)}
  #mls-res .mls-tag{font-size:11px;color:var(--mls-dim)}
  #mls-res mark{background:var(--mls-acc);color:var(--mls-ra);border-radius:2px;padding:0 1px}
  #mls-box{--mls-acc:#b8e3fb;--mls-panel:#0d1626;--mls-ra:#08111e;--mls-rb:#0b1d31;--mls-inp:#08111e;--mls-edge:#1f4a6e;--mls-txt:#d6e6f7;--mls-dim:#7f95ad;--mls-hov:#12304a;--mls-hi:#fff}
  html[data-illy-theme="hybrid"] #mls-box{--mls-acc:#f0cf80}
  html[data-illy-theme="gold"] #mls-box{--mls-acc:#f0cf80;--mls-panel:#050505;--mls-ra:#0a0a0a;--mls-rb:#111111;--mls-inp:#0d0d0d;--mls-edge:#8a7a4a;--mls-txt:#e8d9a8;--mls-dim:#a89a6a;--mls-hov:#241d0c}
  html[data-illy-theme="gray"] #mls-box{--mls-acc:#c9c9c9;--mls-panel:#202021;--mls-ra:#151516;--mls-rb:#202021;--mls-inp:#262626;--mls-edge:#3a3a3b;--mls-txt:#ddd7d7;--mls-dim:#a09a9a;--mls-hov:#2e2e30}
  html[data-illy-theme="green"] #mls-box{--mls-acc:#b8e6b0;--mls-panel:color-mix(in srgb,#b8e6b0 7%,#0b0b0b);--mls-ra:color-mix(in srgb,#b8e6b0 4%,#080808);--mls-rb:color-mix(in srgb,#b8e6b0 8%,#0c0c0c);--mls-inp:color-mix(in srgb,#b8e6b0 6%,#101010);--mls-edge:color-mix(in srgb,#b8e6b0 30%,#000);--mls-txt:color-mix(in srgb,#b8e6b0 22%,#eeeeee);--mls-dim:color-mix(in srgb,#b8e6b0 40%,#8a8a8a);--mls-hov:color-mix(in srgb,#b8e6b0 14%,#0b0b0b);--mls-hi:#fff}
  html[data-illy-theme="lavender"] #mls-box{--mls-acc:#dccafd;--mls-panel:color-mix(in srgb,#dccafd 7%,#0b0b0b);--mls-ra:color-mix(in srgb,#dccafd 4%,#080808);--mls-rb:color-mix(in srgb,#dccafd 8%,#0c0c0c);--mls-inp:color-mix(in srgb,#dccafd 6%,#101010);--mls-edge:color-mix(in srgb,#dccafd 30%,#000);--mls-txt:color-mix(in srgb,#dccafd 22%,#eeeeee);--mls-dim:color-mix(in srgb,#dccafd 40%,#8a8a8a);--mls-hov:color-mix(in srgb,#dccafd 14%,#0b0b0b);--mls-hi:#fff}
  html[data-illy-theme="pink"] #mls-box{--mls-acc:#f2b8d0;--mls-panel:color-mix(in srgb,#f2b8d0 7%,#0b0b0b);--mls-ra:color-mix(in srgb,#f2b8d0 4%,#080808);--mls-rb:color-mix(in srgb,#f2b8d0 8%,#0c0c0c);--mls-inp:color-mix(in srgb,#f2b8d0 6%,#101010);--mls-edge:color-mix(in srgb,#f2b8d0 30%,#000);--mls-txt:color-mix(in srgb,#f2b8d0 22%,#eeeeee);--mls-dim:color-mix(in srgb,#f2b8d0 40%,#8a8a8a);--mls-hov:color-mix(in srgb,#f2b8d0 14%,#0b0b0b);--mls-hi:#fff}
  html[data-illy-theme="peach"] #mls-box{--mls-acc:#f2cfa6;--mls-panel:color-mix(in srgb,#f2cfa6 7%,#0b0b0b);--mls-ra:color-mix(in srgb,#f2cfa6 4%,#080808);--mls-rb:color-mix(in srgb,#f2cfa6 8%,#0c0c0c);--mls-inp:color-mix(in srgb,#f2cfa6 6%,#101010);--mls-edge:color-mix(in srgb,#f2cfa6 30%,#000);--mls-txt:color-mix(in srgb,#f2cfa6 22%,#eeeeee);--mls-dim:color-mix(in srgb,#f2cfa6 40%,#8a8a8a);--mls-hov:color-mix(in srgb,#f2cfa6 14%,#0b0b0b);--mls-hi:#fff}`;
  document.head.appendChild(style);
  win = document.createElement('div');
  win.id = 'mls-box';
  win.innerHTML = '<div class="mls-edge l"></div><div class="mls-edge r"></div><div class="mls-edge t"></div><div class="mls-edge b"></div><div id="mls-head"><h3 id="mls-title">Mail Search</h3><button id="mls-x" title="Close">&times;</button></div>' +
    '<div style="display:flex;gap:6px;margin-top:8px"><input type="text" id="mls-q" placeholder="Search Subject, Sender and Mail Text" autocomplete="off"><button id="mls-go" title="Search">Search</button></div>' +
    '<div class="mls-bar"><span id="mls-stat"></span><button class="mls-b" id="mls-upd">Update Index</button><button class="mls-b" id="mls-stop" style="display:none" title="Stop updating the index (the mails read so far are kept)">Stop Updating</button><button class="mls-b" id="mls-clr">Clear Index</button></div>' +
    '<div id="mls-res"></div>';
  document.body.appendChild(win);
  // the width and the height are changed by dragging an edge (left or right, top or bottom; like the Dashboard and the Battle Calculator, minimum 420 px wide and 150 px high) and are kept in this browser
  const MIN_W = 420, MIN_H = 150;
  try {
    const w = parseInt(localStorage.getItem('illyMailSearchW'), 10), h = parseInt(localStorage.getItem('illyMailSearchH'), 10);
    if (w >= MIN_W) win.style.width = w + 'px';
    if (h >= MIN_H) { win.style.height = h + 'px'; win.classList.add('sized'); }
  } catch (e) { /* no storage: the default size */ }
  (function () {
    let on = null, sx, sy, ow, oh, ol, ot;
    win.querySelectorAll('.mls-edge').forEach(h => { h.onmousedown = e => { win.dataset.moved = '1'; on = h.className.replace('mls-edge', '').trim(); sx = e.clientX; sy = e.clientY; const r = win.getBoundingClientRect(); ow = r.width; oh = r.height; ol = r.left; ot = r.top; win.style.right = 'auto'; win.style.left = ol + 'px'; win.style.top = ot + 'px'; win.style.height = oh + 'px'; win.classList.add('sized'); e.preventDefault(); e.stopPropagation(); }; });
    document.addEventListener('mousemove', e => {
      if (!on) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (on === 'l' || on === 'r') {
        const w = Math.max(MIN_W, Math.min(window.innerWidth * 0.96, on === 'r' ? ow + dx : ow - dx));
        win.style.width = w + 'px';
        if (on === 'l') win.style.left = (ol + ow - w) + 'px';
      } else {
        const h = Math.max(MIN_H, Math.min(window.innerHeight * 0.96, on === 'b' ? oh + dy : oh - dy));
        win.style.height = h + 'px';
        if (on === 't') win.style.top = (ot + oh - h) + 'px';
      }
    });
    document.addEventListener('mouseup', () => {
      if (on) { try { const r = win.getBoundingClientRect(); localStorage.setItem('illyMailSearchW', String(Math.round(r.width))); localStorage.setItem('illyMailSearchH', String(Math.round(r.height))); } catch (e) { /* ignore */ } }
      on = null;
    });
  })();
  $('#mls-x').onclick = closePop;
  (function () {   // drag by the title
    const h = $('#mls-title');
    let sx, sy, ox, oy, on = false;
    h.onmousedown = e => { win.dataset.moved = '1'; on = true; sx = e.clientX; sy = e.clientY; const r = win.getBoundingClientRect(); ox = r.left; oy = r.top; e.preventDefault(); };
    document.addEventListener('mousemove', e => { if (!on) return; win.style.right = 'auto'; win.style.left = (ox + e.clientX - sx) + 'px'; win.style.top = (oy + e.clientY - sy) + 'px'; });
    document.addEventListener('mouseup', () => { on = false; });
  })();
  $('#mls-q').addEventListener('input', () => go(true));   // a first search with no index starts the indexing by itself, and the results fill in while it reads
  $('#mls-q').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(true); } });
  $('#mls-go').onclick = () => go(true);
  $('#mls-upd').onclick = () => update(false);
  $('#mls-stop').onclick = () => { stopIt = true; };
  $('#mls-clr').onclick = async () => { if (busy || !confirm('Clear the mail index of this account? The mails stay in the game.')) return; await clearMail(); cache = []; draw(); };
  }
  const BELOW_ILLY = 110;   // px between the Illy button and the top of the window
  // opens at the right of the screen below the Illy button (its right edge, BELOW_ILLY px under it) until the window has been dragged or resized
  function openPop() {
    build();
    win.style.display = 'flex';
    if (win.dataset.moved) return;
    const ib = document.querySelector('#illy-menu-btn');
    if (ib) { const r = ib.getBoundingClientRect(); if (r.width) { win.style.left = 'auto'; win.style.right = Math.max(4, window.innerWidth - r.right) + 'px'; win.style.top = Math.round(r.bottom + BELOW_ILLY) + 'px'; } }
  }
  function closePop() { if (win) win.style.display = 'none'; }

  // ---------- searching: every word must appear in the subject, sender or text ----------
  let cache = [], busy = false, stopIt = false;
  const hl = (s, words) => { let h = esc(s); words.forEach(w => { h = h.replace(new RegExp('(' + esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi'), '<mark>$1</mark>'); }); return h; };
  function snippet(m, words) {
    const low = m.text.toLowerCase(), at = words.map(w => low.indexOf(w)).filter(i => i >= 0).sort((a, b) => a - b)[0];
    if (at == null) return '';
    const from = Math.max(0, at - 50);
    return (from ? '...' : '') + m.text.slice(from, from + 170) + '...';
  }
  function draw() {
    const words = clean($('#mls-q').value).toLowerCase().split(' ').filter(Boolean), box = $('#mls-res');
    if (!busy) $('#mls-stat').textContent = 'MailSearch ' + VER + ': ' + cache.length + ' mails in the index' + (busy ? '' : cache.length ? '' : '; press Update Index');
    if (!words.length) { box.innerHTML = '<div class="mls-tag" style="padding:8px">' + (cache.length ? 'Type a word; the search runs as you type.' : 'The index is empty. Press Enter or Update Index to read your mail once (a few minutes), then search.') + '</div>'; return; }
    const hits = cache.filter(m => { const t = (m.title + ' ' + m.from + ' ' + m.text).toLowerCase(); return words.every(w => t.includes(w)); })
      .sort((a, b) => Number(b.id) - Number(a.id));
    box.innerHTML = (hits.length ? '' : '<div class="mls-tag" style="padding:6px">No mail matches.</div>') +
      hits.slice(0, MAX_SHOWN).map(m => '<div class="mls-row" data-id="' + m.id + '"><b>' + hl(m.title, words) + '</b> <span class="mls-tag">' + esc(m.from) + (m.date ? ' &middot; ' + esc(m.date) : '') + '</span><div class="mls-tag">' + hl(snippet(m, words), words) + '</div></div>').join('') +
      (hits.length > MAX_SHOWN ? '<div class="mls-tag" style="padding:6px">First ' + MAX_SHOWN + ' of ' + hits.length + ' mails; add a word.</div>' : '');
    if (!busy) $('#mls-stat').textContent = 'MailSearch ' + VER + ': ' + cache.length + ' mails in the index; ' + hits.length + ' match';
    box.querySelectorAll('.mls-row').forEach(r => { r.onclick = () => { location.hash = '#/Communication/ReadMail/' + r.getAttribute('data-id'); }; });
  }
  let loaded = false;
  async function load() { if (loaded) return; loaded = true; try { cache = await allMail(); } catch (e) { console.warn('[MailSearch]', e); cache = []; } }
  // typing searches at once; Enter does the same and also starts the first index when none exists yet (user, 3 Dec: pressing Enter did nothing)
  async function go(first) {
    draw();
    try { await load(); draw(); if (first && !cache.length && !busy) update(false); }
    catch (e) { console.warn('[MailSearch]', e); $('#mls-stat').textContent = 'Error: ' + e.message; }
  }

  // ---------- updating the index: list every category page by page, read the mails not yet kept ----------
  function note() { $('#mls-stat').innerHTML = '<span class="mls-gear">&#9881;</span> Updating indexes'; }   // a turning gear with the words Updating indexes (tester, v1.1.14: the gear alone was unclear)
  async function update(quick) {   // quick (the automatic run): a category stops at the first page with nothing new, as the newest mail comes first
    if (busy) return;
    busy = true; stopIt = false; note();
    $('#mls-upd').style.display = 'none'; $('#mls-stop').style.display = ''; $('#mls-clr').style.display = 'none';
    const have = new Set(cache.map(m => m.id)), seen = new Set();
    let added = 0, failed = 0;
    try {
      for (const cat of CATEGORIES) {
        for (let page = 1; page <= MAX_PAGES && !stopIt; page++) {
          let items;
          try { items = await listPage(cat, page); } catch (e) { console.warn('[MailSearch]', e); break; }
          const fresh = items.filter(i => !seen.has(i.id));
          if (!fresh.length) break;   // an empty page or a page already seen: the category is finished
          fresh.forEach(i => seen.add(i.id));
          const rec = id => cache.find(m => m.id === id);
          if (quick && fresh.every(i => have.has(i.id) && rec(i.id) && rec(i.id).lv)) break;
          for (const it of fresh) {
            if (stopIt) break;
            if (have.has(it.id)) {   // already kept: only the subject is set from the list when the record has none from it (mails kept by 0.2.1 and earlier)
              const m = rec(it.id);
              if (m && it.title && !m.lv) { m.title = it.title; m.lv = true; try { await putMail(m); } catch (e) { console.warn('[MailSearch]', e); } }
              continue;
            }
            if (!$('#mls-stat .mls-gear')) note();
            try { const m = await readMail(it); await putMail(m); cache.push(m); have.add(it.id); added++; if (added % 5 === 0) { draw(); note(); } } catch (e) { console.warn('[MailSearch]', e); failed++; }
            await sleep(GAP_MS);
          }
          await sleep(GAP_MS);
        }
        if (stopIt) break;
      }
    } finally {
      busy = false;
      $('#mls-upd').style.display = ''; $('#mls-stop').style.display = 'none'; $('#mls-clr').style.display = '';
      draw();
      $('#mls-stat').textContent += '; ' + added + ' new' + (failed ? ', ' + failed + ' failed' : '') + (stopIt ? ' (stopped)' : '');
    }
  }
  (window.__illyMenuQ = window.__illyMenuQ || []).push({ group: 'Illy Tools', label: 'Mail Search', keepOpen: true, onClick: async () => { openPop(); await load(); draw(); $('#mls-q').focus(); } });
  if (!window.IllyMenu) { const b = document.createElement('button'); b.textContent = 'Mail Search'; b.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:2147482000;background:#262626;color:#e9cf81;border:1px solid #3a3a3b;border-radius:4px;padding:3px 8px;font:12px Segoe UI,Arial,sans-serif;cursor:pointer'; b.onclick = async () => { openPop(); await load(); draw(); }; document.body.appendChild(b); }   // no Illy menu on this page: a small button instead
  // Automatic update (user, 4 Dec): no longer on every page load (the Magic > Cast page froze the browser); the Dashboard's Update All Cities calls window.illyMailUpdate when it finishes, quietly, with the window closed; the quick run reads only the newest pages
  window.illyMailUpdate = async () => {
    try {
      if (!window.CurPlayerName) return;
      build();
      await load();
      if (!busy) await update(true);
    } catch (e) { console.warn('[MailSearch] auto update', e); }
  };
})();
});

// ======================= Scanner 0.1.75 =======================
__illyLate(function () {

(function () {
  'use strict';

  // <illy-helpers themeColor>   (from Illy_Helpers.js: edit there, then run Build_Scripts.py helpers)
  // The blue and cyan of the Retro Blue look, turned into the hue of a chosen theme (Black and Gold, Fade to Black, Sage Mint, Lavender, Soft Pink, Peach) at the same lightness; dark navy becomes near black, reds and neutrals stay. th = the data-illy-theme value.
  function themeColor(str, th) {
    const TINT = { gold: '#d9c58a', hybrid: '#d9c58a', gray: '#c9c9c9', green: '#b8e6b0', lavender: '#dccafd', pink: '#f2b8d0', peach: '#f2cfa6' };
    if (!TINT[th]) return str;
    const hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0, s = 0; if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; };
    const T = [1, 3, 5].map(i => parseInt(TINT[th].slice(i, i + 2), 16)), lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b, LT = lum(T[0], T[1], T[2]);
    const conv = (r, g, b) => { const [h, s, l] = hsl(r, g, b); if (h < 165 || h > 265 || s < 0.15) return [r, g, b]; const y = lum(r, g, b); return l < 0.12 ? [Math.round(y), Math.round(y), Math.round(y)] : T.map(c => Math.round(y <= LT ? c * y / LT : c)); };   // the tint at the same brightness (the method of CityGrid's themes); dark navy becomes neutral
    return String(str)
      .replace(/#([0-9a-f]{6})\b/gi, (m, h) => '#' + conv(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)).map(c => c.toString(16).padStart(2, '0')).join(''))
      .replace(/#([0-9a-f]{3})\b/gi, (m, h) => '#' + conv(parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)).map(c => c.toString(16).padStart(2, '0')).join(''))
      .replace(/rgba\((\d+),\s*(\d+),\s*(\d+),/g, (m, r, g, b) => 'rgba(' + conv(+r, +g, +b).join(',') + ',');
  }
  // </illy-helpers>

  // The game's map data (the same source the Food Sov Profit Display reads): mapData.data is keyed "y|x"; each square holds rs (the resources, pipe-delimited) and i (the terrain index);
  // mapData.zoom is the radius of the window in squares and mapData.x, mapData.y its centre.
  // RES_ORDER is the order of the numbers in rs (index 4 is Food, as in the Food Sov Profit Display); change it here if a label is found to be in the wrong place.
  const RES_ORDER = ['Wood', 'Clay', 'Iron', 'Stone', 'Food'];   // confirmed 4 Dec from the game's own PerformUpdateMapSqData: tileWood = rs[0], tileClay = rs[1], tileIron = rs[2], tileStone = rs[3], tileFood = rs[4]
  // Where the squares are drawn (the same fixed layout the Food Sov Profit Display uses, in px from the top left of the page): the centre of the map (x, y) and its width
  const MAP_LEFT = 270, MAP_TOP = 492, MAP_SIZE = 500;
  const KEY = 'illyMapRes';
  const LIGHT = [['#f2f2f2', 'Snow White'], ['#c9c9c9', 'Light Gray'], ['#b8e6b0', 'Sage Mint'], ['#a8e6e0', 'Light Aqua'], ['#b8e3fb', 'Baby Blue'], ['#dccafd', 'Lavender Bliss'], ['#f2b8d0', 'Cherry Blossom'], ['#f2cfa6', 'Sunset Glow'], ['#efe3a0', 'Pale Yellow'], ['#f0cf80', 'Gold']];
  const DARK = [['#000000', 'Onyx Black'], ['#101010', 'Near Black'], ['#3a3a3a', 'Charcoal Gray'], ['#0b2a5a', 'Midnight Navy'], ['#0a4a4e', 'Deep Teal'], ['#0c3a1c', 'Forest Green'], ['#3a1450', 'Plum Night'], ['#5a0f1a', 'Burgundy Wine'], ['#3a2406', 'Espresso Brown']];
  const FONT_COLORS = DARK.concat(LIGHT);   // the dark swatches first (the default is Near Black), then the light ones (user, 4 Dec)
  const GRAD_COLORS = [['#dc323c', 'Red'], ['#f08c28', 'Orange'], ['#f0d23c', 'Yellow'], ['#46dc3c', 'Green'], ['#28c8c8', 'Teal'], ['#3c78f0', 'Blue'], ['#9650dc', 'Purple'], ['#f078b4', 'Pink'], ['#ffffff', 'White'], ['#3a3a3a', 'Charcoal Gray'], ['#000000', 'Onyx Black'], ['#800000', 'Maroon'], ['#5a0f1a', 'Burgundy Wine'], ['#9b2d20', 'Brick Red'], ['#a85a10', 'Burnt Orange'], ['#8a7a10', 'Dark Gold'], ['#228b22', 'Forest Green'], ['#355e3b', 'Hunter Green'], ['#6b8e23', 'Olive Green'], ['#0a4a4e', 'Deep Teal'], ['#14307a', 'Navy Blue'], ['#0b2a5a', 'Midnight Navy'], ['#4b0082', 'Indigo'], ['#3a1450', 'Plum Night'], ['#5c3317', 'Chocolate Brown'], ['#3a2406', 'Espresso Brown']];   // the colours offered for the two ends of the gradient: bright, then dark (user, 4 Dec)
  const BG_COLORS = [['', 'Gradient from Min to Max']].concat(DARK, LIGHT);   // the square background: the red to green scale by value, or one colour
  const DEF = { show: true, res: 'Food', min: '', max: '', top: '', alpha: 40, fc: '#101010', gmin: '#dc323c', gmax: '#46dc3c', bcc: '#f0cf80', bfc: '#f0cf80', bgl: true, bcl: true, rf: {}, tot: ['Food', 'Wood', 'Stone', 'ST', 'IT', 'BT'], scan: '', bg: '', ab: { w: 380, h: '', left: null, top: null }, bonus: [], pick: [], plv: {}, lv: 5, from: '', w: 400, h: '', left: null, topPx: null };
  const load = () => { try { return Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return Object.assign({}, DEF); } };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage blocked: the menu still works for this page */ } };
  const S = load();
  const onMap = () => /#\/World\/Map/i.test(location.hash) || /World\/Map/i.test(location.pathname);

  let panel = null, lastSig = '', lastScan = 0;
  const boxes = [];

  // ---------- data ----------
  function squares() {
    const md = window.mapData;
    if (!md || !md.data || md.zoom == null) return null;
    const out = [];
    Object.keys(md.data).forEach(k => {
      const [y, x] = k.split('|').map(Number), rs = md.data[k] && md.data[k].rs;
      if (!rs || isNaN(x) || isNaN(y)) return;
      const v = String(rs).split('|').map(n => parseFloat(n));
      if (v.length < RES_ORDER.length) return;
      out.push({ x, y, v, i: md.data[k].i, total: v.slice(0, RES_ORDER.length).reduce((a, b) => a + (isNaN(b) ? 0 : b), 0) });
    });
    return out;
  }
  const selRes = () => { const r = S.res; const a = Array.isArray(r) ? r : (r === 'Total' ? RES_ORDER.slice() : [r]); const k = RES_ORDER.filter(n => a.indexOf(n) >= 0); return k.length ? k : ['Food']; };   // the ticked resources (an older saved choice is one name or Total); at least one stays ticked
  // the Sov bonus of a square is fixed by its terrain: the game writes tileSovBonus from the terrain table dGVycmFpbg[i].sb, translated by trans() (read from PerformUpdateMapSqData, 4 Dec)
  const bonusOf = i => { try { const e = window.dGVycmFpbg && window.dGVycmFpbg[i]; if (!e || !e.sb) return ''; return String(typeof window.trans === 'function' ? window.trans(e.sb) : e.sb).trim(); } catch (err) { return ''; } };
  // short labels (user, 4 Dec): the percent and a code, with a T for the troops (+3ST spear troops, +3S spears, the item); the game's texts read "+3% Spear unit production p/h per level of Training Ground" and "+3% Spears production p/h per level of Pole Turner"
  const BONUS_UNIT = { 'spear unit': 'ST', 'cavalry': 'CT', 'cavalry unit': 'CT', 'infantry unit': 'IT', 'ranged unit': 'BT', 'diplomatic unit': 'DT', 'siege unit': 'SgT' };
  const BONUS_ITEM = { 'spears': 'S', 'swords': 'Sw', 'bows': 'Bw', 'books': 'Bk', 'beer': 'Be', 'chainmail': 'Ch', 'horses': 'H', 'leather armour': 'La', 'livestock': 'Lv', 'platesteel': 'Pl', 'saddles': 'Sa', 'siege block': 'SBl' };
  const bonusLabel = t => {
    const m = /^\+(\d+)%\s+(.+?)\s+production p\/h/i.exec(t || ''); if (!m) return '';
    const n = m[2].toLowerCase(), c = BONUS_UNIT[n] || BONUS_ITEM[n] || n.split(/\s+/).map(w => w[0].toUpperCase()).join('');
    return '+' + m[1] + c;
  };
  let bonusSig = '';
  const MAX_BONUS = 5;
  const bonusSlots = () => { const a = Array.isArray(S.bonus) ? S.bonus.slice() : (S.bonus ? [S.bonus] : []); while (a.length < MAX_BONUS) a.push(''); return a.slice(0, MAX_BONUS); };   // five drop-downs, each holding one bonus text or ''
  const bonusSel = () => bonusSlots().filter(Boolean);   // the chosen bonuses (an older saved choice is a list of texts or one text)
  function renderBonus() {   // five drop-downs, each lists the bonuses of the squares in view and shows how many squares in view have the chosen one
    const box = $('#mrs-bonus'), md = window.mapData; if (!box || !md || !md.data || md.zoom == null) return;
    const set = {}; Object.keys(md.data).forEach(k => { const [y, x] = k.split('|').map(Number); if (md.data[k] && Math.abs(x - md.x) <= md.zoom && Math.abs(y - md.y) <= md.zoom) { const b = bonusOf(md.data[k].i); if (b) set[b] = (set[b] || 0) + 1; } });
    const slots = bonusSlots(); slots.forEach(n => { if (n && !set[n]) set[n] = 0; });
    const names = Object.keys(set).sort(), sig = names.map(n => n + set[n]).join('|') + '#' + slots.join('|');
    if (sig === bonusSig) return; bonusSig = sig;
    const opts = n => '<option value="' + n.replace(/"/g, '&quot;') + '">' + bonusLabel(n) + ' ' + n.replace(/[<>&]/g, '') + '</option>';
    box.innerHTML = slots.map((v, i) => '<div class="mrs-bs"><select class="mrs-bsel" data-i="' + i + '"><option value="">No Bonus</option>' + names.map(opts).join('') + '</select><input type="text" class="mrs-bn" readonly value="' + (v ? set[v] : '') + '" title="Squares in view with this bonus"><span class="mrs-bc">Sqs</span></div>').join('');
    box.querySelectorAll('select').forEach(sl => { sl.value = slots[+sl.getAttribute('data-i')] || ''; });
  }
  const valueOf = (sq, res) => res.reduce((t, n) => t + (sq.v[RES_ORDER.indexOf(n)] || 0), 0);   // the sum of the ticked resources

  // ---------- picked squares and Research Points (user, 4 Dec) ----------
  // Ctrl + click on a square picks it (up to MAX_PICK); RP per hour = 10 x Sov level x distance to the city (the game's Sov cost box: 10 x 5 x 3.61 = 180).
  const MAX_PICK = 20, RP_BASE = 10, GOLD_BASE = 100;   // the game's Sov upkeep: Base Research 10 x Level x Distance (Gold: base 100)
  const ownCities = () => {   // the logged-in account's cities from the game's menu, else every city the Map Notes script has seen
    const out = [];
    document.querySelectorAll('.cityMenu[data-townid]').forEach(r => {
      const d = [...r.children].filter(e => e.tagName === 'DIV'), m = (d[1] ? d[1].textContent : '').match(/(-?\d+)\s*\|\s*(-?\d+)/);
      if (m) out.push({ name: (d[0] ? d[0].textContent : '').replace(/\s+/g, ' ').trim(), x: +m[1], y: +m[2] });
    });
    if (out.length) return out;
    try { const o = JSON.parse(localStorage.getItem('illyMapCities') || '{}'); Object.keys(o).forEach(k => { if (o[k] && typeof o[k].x === 'number') out.push({ name: o[k].name || k, x: o[k].x, y: o[k].y }); }); } catch (e) { /* none */ }
    return out;
  };
  function squareAt(cx, cy) {   // the map square under a screen point (the game draws 2 x zoom + 1 squares across #mapGrid, centred on curMapX|curMapY, y growing upwards)
    const grid = document.getElementById('mapGrid'), Z = window.curMapZoom, X = window.curMapX, Y = window.curMapY;
    if (!grid || typeof Z !== 'number') return null;
    const r = grid.getBoundingClientRect(), sz = r.width / (2 * Z + 1), u = (cx - r.left) / sz, t = (cy - r.top) / sz;
    if (u < 0 || t < 0 || u >= 2 * Z + 1 || t >= 2 * Z + 1) return null;
    return [Math.floor(X - Z + u), Math.round(Y) + Z - Math.floor(t)];
  }
  document.addEventListener('click', e => {
    if (!panel || !e.ctrlKey || !onMap() || !e.target.closest || !e.target.closest('#mapDiv')) return;
    const q = squareAt(e.clientX, e.clientY); if (!q) return;
    e.preventDefault(); e.stopPropagation();
    const k = q[0] + '|' + q[1], i = S.pick.indexOf(k);
    if (i >= 0) S.pick.splice(i, 1);
    else if (S.pick.length < MAX_PICK) S.pick.push(k);
    else { note('Up to ' + MAX_PICK + ' squares: Ctrl + click a picked square to remove it.'); return; }
    save(); lastSig = ''; tick();
  }, true);
  let rpCitySig = '';
  function renderRp() {
    const box = $('#mrs-rp'); if (!box) return;
    const cs = ownCities(), sig = cs.map(c => c.name + c.x + c.y).join(';');
    const sel = $('#mrs-from');
    if (sel && sig !== rpCitySig) { rpCitySig = sig; sel.innerHTML = '<option value="">Nearest City</option>' + cs.map(c => '<option value="' + c.x + '|' + c.y + '"' + (S.from === c.x + '|' + c.y ? ' selected' : '') + '>' + c.name.replace(/[<>&]/g, '') + '</option>').join(''); }
    const lv = Math.max(1, Math.min(10, Math.round(+S.lv) || 5)), ref = S.from && /^-?\d+\|-?\d+$/.test(S.from) ? S.from.split('|').map(Number) : null;
    if (!S.pick.length) { box.innerHTML = ''; return; }
    if (!cs.length && !ref) { box.innerHTML = '<div class="mrs-rn2">No city coordinates yet: open the city list once.</div>'; return; }
    const tbl = (title, base) => {   // cost per hour = base x level x distance (the distance to 2 decimals as the game shows it, the fraction dropped: 10 x 5 x 3.61 = 180)
      const tot = new Array(lv).fill(0);
      let rows = S.pick.map(k => {
        const [x, y] = k.split('|').map(Number), c = ref ? { x: ref[0], y: ref[1] } : cs.reduce((m, q) => !m || Math.hypot(q.x - x, q.y - y) < Math.hypot(m.x - x, m.y - y) ? q : m, null);
        const dc = Math.round(Math.hypot(c.x - x, c.y - y) * 100); let tds = '';
        for (let L = 1; L <= lv; L++) { const v = Math.floor(dc * L * base / 100); tds += '<td>' + v + '</td>'; tot[L - 1] += v; }
        return '<tr><td>' + k.replace('|', ' | ') + '</td><td>' + (dc / 100).toFixed(2) + '</td>' + tds + '</tr>';
      }).join('');
      let head = '<tr><th>Square</th><th>Dist</th>'; for (let L = 1; L <= lv; L++) head += '<th>L' + L + '</th>'; head += '</tr>';
      rows += '<tr><th>Total</th><th></th>' + tot.map(v => '<th>' + v + '</th>').join('') + '</tr>';
      return '<div class="mrs-rn2"><b>' + title + '</b></div><table class="mrs-t">' + head + rows + '</table>';
    };
    // the level of each picked square set by hand (S.plv, default 1): its Research and Gold per hour, with a total
    const md0 = window.mapData || { data: {} };
    const prow = S.pick.map(k => {
      const [x, y] = k.split('|').map(Number), c = ref ? { x: ref[0], y: ref[1] } : cs.reduce((m, q) => !m || Math.hypot(q.x - x, q.y - y) < Math.hypot(m.x - x, m.y - y) ? q : m, null), dc = Math.round(Math.hypot(c.x - x, c.y - y) * 100);
      return '<tr data-dc="' + dc + '"><td title="' + (bonusOf((md0.data[y + '|' + x] || {}).i) || 'no Sov bonus').replace(/"/g, '') + '">' + k.replace('|', ' | ') + '</td><td>' + (dc / 100).toFixed(2) + '</td><td class="mrs-lc"><input type="number" class="mrs-pl" data-k="' + k + '" min="1" max="99" value="' + ((S.plv || {})[k] || 1) + '"></td><td class="mrs-pr"></td><td class="mrs-pg"></td></tr>';
    }).join('');
    box.innerHTML = tbl('Research per Hour', RP_BASE) + tbl('Gold per Hour', GOLD_BASE) +
      '<div class="mrs-rn2"><b>Level of Each Square</b></div><table class="mrs-t"><tr><th>Square</th><th>Dist</th><th class="mrs-lc">Level</th><th>Research</th><th>Gold</th></tr>' + prow + '<tr><th>Total</th><th></th><th></th><th id="mrs-ptr"></th><th id="mrs-ptg"></th></tr></table>';
    updatePl();
  }
  function updatePl() {   // recomputes the cells of the Level of each square table in place, so that typing a level keeps the focus
    const box = $('#mrs-rp'); if (!box) return;
    let tr = 0, tg = 0;
    box.querySelectorAll('tr[data-dc]').forEach(r => {
      const i = r.querySelector('input.mrs-pl'), L = Math.max(1, Math.min(99, Math.round(+i.value) || 1)), dc = +r.getAttribute('data-dc');
      const a = Math.floor(dc * L * RP_BASE / 100), g = Math.floor(dc * L * GOLD_BASE / 100);
      r.querySelector('.mrs-pr').textContent = a; r.querySelector('.mrs-pg').textContent = g; tr += a; tg += g;
    });
    const a = $('#mrs-ptr'), g = $('#mrs-ptg'); if (a) a.textContent = tr; if (g) g.textContent = tg;
  }

  // ---------- totals of the picked squares (user, 4 Dec): what to add up is set on the Settings page of the menu (the gear) ----------
  const TOT_GROUPS = [['Resources', RES_ORDER.map(r => [r, r])], ['Troop Bonuses (%)', Object.keys(BONUS_UNIT).filter((k, i, a) => a.findIndex(q => BONUS_UNIT[q] === BONUS_UNIT[k]) === i).map(k => [BONUS_UNIT[k], BONUS_UNIT[k]])], ['Item Bonuses (%)', Object.keys(BONUS_ITEM).map(k => [BONUS_ITEM[k], BONUS_ITEM[k] + ' ' + k.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')])]];
  function renderTot() {
    const box = $('#mrs-tot'), md = window.mapData; if (!box) return;
    const keys = (S.tot || []).filter(k => TOT_GROUPS.some(g => g[1].some(q => q[0] === k)));
    if (!S.pick.length || !keys.length || !md || !md.data) { box.innerHTML = ''; return; }
    const sum = {}, cnt = {}; keys.forEach(k => { sum[k] = 0; cnt[k] = 0; });
    S.pick.forEach(pk => {
      const [x, y] = pk.split('|').map(Number), d = md.data[y + '|' + x]; if (!d) return;
      const rs = String(d.rs || '').split('|').map(parseFloat), m = /^\+(\d+)(.+)$/.exec(bonusLabel(bonusOf(d.i)));
      keys.forEach(k => { const ri = RES_ORDER.indexOf(k); if (ri >= 0) { sum[k] += rs[ri] || 0; if (rs[ri] > 0) cnt[k]++; } else if (m && m[2] === k) { sum[k] += +m[1]; cnt[k]++; } });
    });
    box.innerHTML = '<div class="mrs-rn2"><b>Totals of the ' + S.pick.length + ' Picked Squares</b></div><table class="mrs-t"><tr><th>Total</th><th>Bonus</th><th># of Sqs</th></tr>' + keys.map(k => { const ri = RES_ORDER.indexOf(k); return '<tr><td>' + k + (ri >= 0 ? '' : ' sov') + '</td><td>' + (ri >= 0 ? sum[k] : '+' + sum[k] + '%') + '</td><td>' + cnt[k] + '</td></tr>'; }).join('') + '</table>';
  }

  // ---------- overlay ----------
  function clearBoxes() { while (boxes.length) boxes.pop().remove(); }
  function mix(t) {   // 0 = the Min colour (red by default), 1 = the Max colour (green by default)
    t = Math.max(0, Math.min(1, t));
    if (/^#[0-9a-f]{6}$/i.test(S.bg || '')) return 'rgba(' + parseInt(S.bg.slice(1, 3), 16) + ',' + parseInt(S.bg.slice(3, 5), 16) + ',' + parseInt(S.bg.slice(5, 7), 16) + ',' + (S.alpha / 100) + ')';
    const hx = (c, d) => /^#[0-9a-f]{6}$/i.test(c || '') ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) : d, a = hx(S.gmin, [220, 50, 60]), b = hx(S.gmax, [70, 220, 60]);   // the colour of the lowest value (Min) and of the highest (Max), mixed in between
    return 'rgba(' + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',') + ',' + (S.alpha / 100) + ')';
  }
  function pickBoxes() {   // a gold frame round each picked square
    const md = window.mapData; if (!panel || !onMap() || !md || md.zoom == null || !S.pick.length) return;
    const z = md.zoom, cell = MAP_SIZE / (z * 2 + 1);
    S.pick.forEach(k => {
      const [x, y] = k.split('|').map(Number); if (Math.abs(x - md.x) > z || Math.abs(y - md.y) > z) return;
      const gx = x - (md.x - z), gy = (md.y + z) - y, d = document.createElement('div');
      d.setAttribute('data-illy-maprs', '1');
      d.style.cssText = 'position:absolute;pointer-events:none;z-index:51;box-sizing:border-box;border:2px solid #f0cf80;box-shadow:0 0 0 1px #000;width:' + Math.round(cell) + 'px;height:' + Math.round(cell) + 'px;left:' + Math.round(MAP_LEFT + (gx - z) * cell - cell / 2 + cell / 2) + 'px;top:' + Math.round(MAP_TOP + (gy - z) * cell) + 'px';
      document.body.appendChild(d); boxes.push(d);
    });
  }
  function draw() {
    clearBoxes(); pickBoxes();
    if (!S.show || !panel || !onMap()) return;
    const md = window.mapData, all = squares();
    if (!all) { note('The map data is not loaded yet. Open the World Map.'); return; }
    note('');
    const z = md.zoom, lo = -Infinity, hi = Infinity;   // the combined Min, Max and Top row is gone (user, 4 Dec): only the limits of each resource row apply
    const sel = selRes(), rf = S.rf || {}, num = v => v === '' || v == null || isNaN(+v) ? null : +v;
    let list = all.filter(s => Math.abs(s.x - md.x) <= z && Math.abs(s.y - md.y) <= z);
    // the count of each category: the squares in view that pass that row's own Min, Max and Top, ticked or not (user, 4 Dec); # Sqs Shown is the total of the five rows
    const view = list, rcs = {}, passing = {};
    RES_ORDER.forEach((n, i) => {
      const f = rf[n] || {}, a = num(f.min), b = num(f.max), t = num(f.top);
      let l = view.filter(q => { const v = q.v[i]; return !isNaN(v) && v > 0 && (a == null || v >= a) && (b == null || v <= b); });
      if (t != null && t > 0) l = l.slice().sort((p, q) => q.v[i] - p.v[i]).slice(0, t);
      rcs[n] = l.length; passing[n] = l;
    });
    { let l = view.map(q => ({ q, v: valueOf(q, RES_ORDER) })).filter(o => !isNaN(o.v) && o.v > 0 && o.v >= lo && o.v <= hi); rcs.Total = l.length; }
    const spec = n => { const f = rf[n] || {}; return num(f.min) != null || num(f.max) != null || num(f.top) != null; };   // a row has parameters when a Min, Max or Top is typed in; the others show nothing (user, 4 Dec)
    panel.querySelectorAll('[data-rc]').forEach(e => { const n = e.getAttribute('data-rc'); e.value = (n === 'Total' ? sel.length === RES_ORDER.length : spec(n)) ? rcs[n] : ''; });
    // the ticked rows do not depend on each other (user, 4 Dec): a square is shown when it passes the Min, Max and Top of ANY ticked row, and its number is the sum of the ticked resources it passes
    const hit = new Map();
    sel.forEach(n => { passing[n].forEach(q => { if (!hit.has(q)) hit.set(q, []); hit.get(q).push(n); }); });
    list = Array.from(hit.keys()).map(s => ({ s, val: valueOf(s, hit.get(s)) })).filter(o => !isNaN(o.val) && o.val >= lo && o.val <= hi);
    // the chosen bonuses are independent of the resource filters above (user, 4 Dec): every square in view with a chosen bonus is shown as well, whatever its resources
    const bn = bonusSel();
    const bonusSq = bn.length ? all.filter(q => Math.abs(q.x - md.x) <= z && Math.abs(q.y - md.y) <= z && bn.indexOf(bonusOf(q.i)) >= 0) : [];   // every square in view with a chosen bonus gets an open circle with the bonus abbreviation (user, 4 Dec)
    const vals = list.map(o => o.val), mn = Math.min(...vals), mxv = Math.max(...vals), cell = MAP_SIZE / (z * 2 + 1), fs = Math.max(10, Math.min(30, Math.round(cell * 0.55)));   // the number is about half the height of its square (user, 4 Dec: larger)
    list.forEach(o => {
      const gx = o.s.x - (md.x - z), gy = (md.y + z) - o.s.y;   // column from the left, row from the top (y grows upwards on the map)
      const d = document.createElement('div');
      d.setAttribute('data-illy-maprs', '1');
      const num = String(Math.round(o.val * 10) / 10), lab = cell >= 30 ? bonusLabel(bonusOf(o.s.i)).replace(/^\+/, '') : '';   // the bonus label goes under the number when the square is large enough
      if (lab) { const a = document.createElement('div'), b = document.createElement('div'); a.textContent = num; b.textContent = lab; a.style.cssText = 'line-height:1;font-size:' + fs + 'px'; b.style.cssText = 'line-height:1;font-size:' + Math.max(8, Math.round(fs * 0.55)) + 'px'; d.appendChild(a); d.appendChild(b); } else d.textContent = num;
      const w = Math.max(cell - 2, num.length * fs * 0.6, lab.length * fs * 0.35);
      d.style.cssText = 'position:absolute;pointer-events:none;z-index:50;text-align:center;font-weight:700;line-height:' + Math.round(cell) + 'px;' + (lab ? 'display:flex;flex-direction:column;align-items:center;justify-content:center;' : '') + 'font-size:' + fs + 'px;color:' + (S.fc || '#101010') + ';text-shadow:none;border:0;' +
        'background:' + mix(mxv === mn ? 1 : (o.val - mn) / (mxv - mn)) + ';width:' + Math.round(w) + 'px;height:' + Math.round(cell - 2) + 'px;' +
        'left:' + Math.round(MAP_LEFT + (gx - z) * cell + (cell - w) / 2) + 'px;top:' + Math.round(MAP_TOP + (gy - z) * cell) + 'px';
      document.body.appendChild(d);
      boxes.push(d);
    });
    const hex = c => /^#[0-9a-f]{6}$/i.test(c || ''), bcc = hex(S.bcc) ? S.bcc : '#f0cf80', bfc = hex(S.bfc) ? S.bfc : '#f0cf80', lum = [1, 3, 5].reduce((t, i, k) => t + parseInt(bfc.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0), halo = lum > 110 ? '0 0 2px #000,0 0 4px #000,0 0 7px #000' : '0 0 2px #fff,0 0 4px #fff,0 0 7px #fff,0 0 10px #fff', rl = [1, 3, 5].reduce((t, i, k) => t + parseInt(bcc.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0), rc = rl > 110 ? '#000' : '#fff';   // a light font gets a strong dark glow, a dark font a strong light one; a dark ring gets a light outline
    const numbered = new Set(list.map(o => o.s)), dia = Math.round(cell - 2), bfs = Math.max(8, Math.min(14, Math.round(cell * 0.38)));
    bonusSq.forEach(q => {
      const gx = q.x - (md.x - z), gy = (md.y + z) - q.y, e = document.createElement('div');
      e.setAttribute('data-illy-maprs', '1');
      e.textContent = numbered.has(q) ? '' : bonusLabel(bonusOf(q.i)).replace(/^\+/, '');   // a square that also has a number keeps its label under the number (large squares); the circle surrounds both
      e.style.cssText = 'position:absolute;pointer-events:none;z-index:51;box-sizing:border-box;display:flex;align-items:center;justify-content:center;border-radius:50%;border:2px solid ' + bcc + ';box-shadow:' + (S.bcl === false ? 'none' : '0 0 0 1px ' + rc + ',inset 0 0 0 1px ' + rc) + ';background:transparent;color:' + bfc + ';font-weight:700;line-height:1;font-size:' + bfs + 'px;text-shadow:' + (S.bgl === false ? 'none' : halo) + ';' +
        'width:' + dia + 'px;height:' + dia + 'px;left:' + Math.round(MAP_LEFT + (gx - z) * cell + (cell - dia) / 2) + 'px;top:' + Math.round(MAP_TOP + (gy - z) * cell) + 'px';
      document.body.appendChild(e);
      boxes.push(e);
    });
    const c = $('#mrs-cnt'); if (c) c.value = RES_ORDER.some(spec) ? RES_ORDER.reduce((t, n) => t + (spec(n) ? rcs[n] : 0), 0) : '';   // the total of the rows that have a Min, Max or Top typed in (user, 4 Dec: Wood 1 and Food 15 give 16, not 601)
  }
  const $ = sel => panel && panel.querySelector(sel);
  function note(t) { const n = $('#mrs-note'); if (n) n.textContent = t; }

  // ---------- the floating menu (top right x, no bottom Close) ----------
  function build() {
    const st = document.getElementById('mrs-style') || Object.assign(document.createElement('style'), { id: 'mrs-style' });
    // the Dashboard's look in Retro Blue (panel, heading, buttons, fonts); themePanel adds a copy of every coloured rule for each theme, and the Hybrid BG copy is the Black and Gold one
    const css =
      '#mrs-panel{position:fixed;z-index:2147483000;box-sizing:border-box !important;overflow:auto;min-width:200px;max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);padding:10px;border-radius:6px;font:13px "Segoe UI",Arial,sans-serif;background-color:#060a12;background-image:radial-gradient(600px 300px at 80% -10%,#10223d,transparent 60%);border:1px solid #1c3350;box-shadow:0 0 18px rgba(45,226,230,.18),0 4px 14px rgba(0,0,0,.6);color:#d6e6f7}' +
      '#mrs-panel #mrs-head{display:flex;justify-content:space-between;align-items:flex-start}' +
      '#mrs-panel h3{margin:0 0 6px;font-size:14px;color:#2de2e6 !important;letter-spacing:.04em;text-shadow:0 0 14px rgba(45,226,230,.45);cursor:move;background:none !important}' +
      '#mrs-panel button{margin:4px 8px 4px 0 !important;padding:3px 7px !important;min-width:0 !important;width:auto !important;height:auto !important;font-size:12px !important;line-height:1.3 !important;background:linear-gradient(180deg,#12304a,#0b1d31) !important;background-image:linear-gradient(180deg,#12304a,#0b1d31) !important;color:#2de2e6 !important;border:1px solid #1f4a6e !important;border-radius:4px !important;box-shadow:none !important;text-shadow:none !important;font-weight:600 !important;text-align:center !important;cursor:pointer}' +
      '#mrs-panel button:hover{border-color:#2de2e6 !important;box-shadow:0 0 12px rgba(45,226,230,.35) !important;color:#fff !important}' +
      '#mrs-panel #mrs-x{margin:0 0 0 4px !important;padding:0 8px !important;font-size:16px !important;line-height:1.2 !important;background:linear-gradient(180deg,#4a1220,#2e0b14) !important;background-image:linear-gradient(180deg,#4a1220,#2e0b14) !important;color:#ff5d73 !important;border-color:#8a2a3a !important}' +
      '#mrs-panel #mrs-head>span{display:flex;align-items:center;gap:2px}' +
      '#mrs-panel #mrs-gear,html[data-illy-theme] #mrs-panel #mrs-gear{background:none !important;background-image:none !important;border:0 !important;box-shadow:none !important;padding:0 4px !important;margin:0 !important;font-size:24px !important;line-height:1 !important;display:flex;align-items:center;height:22px;cursor:pointer}' +   // the settings gear is the symbol alone, not a button (user, 4 Dec)
      '#mrs-panel #mrs-gear:hover,html[data-illy-theme] #mrs-panel #mrs-gear:hover{background:none !important;box-shadow:none !important;color:#fff !important}' +
      '#mrs-panel #mrs-x:hover{border-color:#ff5d73 !important;box-shadow:0 0 12px rgba(255,93,115,.4) !important;color:#fff !important}' +
      '#mrs-panel label,#mrs-panel .mrs-row{display:block;margin:2px 0;color:#d6e6f7 !important}' +
      '#mrs-panel .mrs-row{margin:6px 0}' +
      '#mrs-panel .mrs-bs{margin:3px 0}#mrs-panel .mrs-bs{display:flex;align-items:center;gap:4px}#mrs-panel select.mrs-bsel{flex:1 1 auto;min-width:0;max-width:150px;box-sizing:border-box}#mrs-panel input.mrs-bn{width:38px;box-sizing:border-box;text-align:right;font-size:12px;background:#0b1626 !important;color:#d6e6f7 !important;border:1px solid #1f4a6e !important;border-radius:3px;padding:1px 3px}#mrs-panel .mrs-bc{font-size:11px;color:#7f95ad !important}' +
      '#mrs-panel #mrs-bonus{margin-top:2px}#mrs-panel #mrs-bonus label{font-size:11px;white-space:normal;margin:1px 0}' +
      '#mrs-panel #mrs-tot table.mrs-t{width:100%}#mrs-panel #mrs-tot table.mrs-t td:first-child{text-align:left;white-space:nowrap}#mrs-panel #mrs-tot table.mrs-t td,#mrs-panel #mrs-tot table.mrs-t th{white-space:nowrap;padding-left:12px}#mrs-panel #mrs-tot table.mrs-t td:first-child,#mrs-panel #mrs-tot table.mrs-t th:first-child{text-align:left;padding-left:4px}' +
      '#mrs-panel table.mrs-t .mrs-lc{text-align:left}' +
      '#mrs-panel h3,#mrs-panel .mrs-h2,#mrs-abbr h3,#mrs-abbr .mrs-h2{font-size:14px !important;font-weight:700 !important;font-family:"Segoe UI",Arial,sans-serif !important;line-height:1.3 !important;letter-spacing:.04em !important}' +   // Map Scanner and Sov Planner headings are the same size whatever heading rule the game page has (user, 4 Dec: same size, asked several times)
      '#mrs-panel .mrs-h2{font-size:14px;font-weight:700;letter-spacing:.04em;color:#2de2e6 !important;text-shadow:0 0 14px rgba(45,226,230,.45)}' +
      '#mrs-panel .mrs-d{font-size:11px;margin-top:2px;color:#7f95ad !important}' +
      '#mrs-panel select{font-size:12px;max-width:130px;background:#0b1626 !important;color:#d6e6f7 !important;border:1px solid #1f4a6e !important;border-radius:3px}' +
      '#mrs-panel table.mrs-t{border-collapse:collapse;font-size:13px;margin-top:2px}#mrs-panel table.mrs-t td,#mrs-panel table.mrs-t th{padding:1px 4px;border-bottom:1px solid #1c3350;text-align:right;color:#d6e6f7 !important;background:none !important;font-weight:400}#mrs-panel table.mrs-t th{color:#2de2e6 !important;font-weight:600}' +
      '#mrs-panel .mrs-res{margin:3px 0;white-space:nowrap;font-size:12px}#mrs-panel .mrs-rn{display:inline-block;width:62px;margin:0}#mrs-panel input.mrs-pl{width:40px !important;font-size:12px}#mrs-panel input.mrs-f{width:36px !important;margin:0 3px 0 1px;font-size:12px}' +
      '#mrs-panel .mrs-sw{display:inline-block;width:18px;height:18px;box-sizing:border-box;border:1px solid #777;border-radius:3px;cursor:pointer;margin:4px 6px 4px 1px;vertical-align:middle}' +
      '#mrs-panel .mrs-sw.on{outline:2px solid #fff;outline-offset:1px}' +
      '#mrs-panel .mrs-sw[data-bcc],#mrs-panel .mrs-sw[data-bfc]{width:16px;height:16px;margin:4px 3px 4px 1px}' +   // the ten light swatches of the bonus circle and font share a line with the Glow tick box
      '#mrs-panel input[type=number]{width:60px;font-size:12px;background:#0b1626 !important;color:#d6e6f7 !important;border:1px solid #1f4a6e !important;border-radius:3px;padding:1px 3px}' +
      '#mrs-panel #mrs-note,#mrs-panel #mrs-count{font-size:11px;color:#7f95ad !important}';
    const css2 = css.replace(/#mrs-panel/g, '#mrs-abbr').replace(/#mrs-x/g, '#mrs-ax').replace(/#mrs-head/g, '#mrs-ahead') +   // the abbreviation window has the same look (and the same theme copies) as the menu
      '#mrs-abbr table.mrs-t td,#mrs-abbr table.mrs-t th{text-align:left;vertical-align:top}#mrs-abbr table.mrs-t td:first-child{font-weight:700;white-space:nowrap}' +
      '#mrs-panel a.mrs-l,#mrs-abbr a.mrs-l{color:#2de2e6 !important;text-decoration:underline;cursor:pointer;font-size:11px;margin-left:6px}' +
      '#mrs-panel input.mrs-sm{width:36px}' +
      // no up and down arrows on the number boxes (Min, Max, Top, Sqs, Rescan, Level, Levels): plain boxes look cleaner (user, 4 Dec); the numbers are typed, and the arrow keys still step them
      '#mrs-panel input[type=number],#mrs-abbr input[type=number]{-moz-appearance:textfield;appearance:textfield}#mrs-panel input[type=number]::-webkit-inner-spin-button,#mrs-panel input[type=number]::-webkit-outer-spin-button,#mrs-abbr input[type=number]::-webkit-inner-spin-button,#mrs-abbr input[type=number]::-webkit-outer-spin-button{-webkit-appearance:none;appearance:none;margin:0}';
    // Hybrid BG keeps the dark blue panel: the two headings of the menu, Map Scanner and Sov Planner, are Gold, everything else is Baby Blue, the x stays red (user, 4 Dec)
    const G = '#f0cf80', BB = '#b8e3fb', hy = w => ['#mrs-panel', '#mrs-abbr'].map(id => 'html[data-illy-theme="hybrid"] ' + id + w).join(',');
    const fc = c => '{color:' + c + ' !important;-webkit-text-fill-color:' + c + ' !important;text-shadow:none !important}';
    const hybrid = [' h3', ' label', ' .mrs-row', ' table.mrs-t td', ' table.mrs-t th', ' button', ' a.mrs-l', ' select', ' input[type=number]', ' input.mrs-bn', ' .mrs-d', ' #mrs-note', ' #mrs-count', ' .mrs-bc', ' .mrs-rn2'].map(hy).join(',') + fc(BB) +
      ['#mrs-panel h3', '#mrs-panel .mrs-h2'].map(x => 'html[data-illy-theme="hybrid"] ' + x).join(',') + fc(G) +
      [' #mrs-x', ' #mrs-ax'].map(hy).join(',') + fc('#ff5d73');
    // the other themes use their own theme colour for all the text of both windows (the colours of the theme buttons: Black and Gold, Fade to Black, Sage Mint, Lavender Bliss, Cherry Blossom, Sunset Glow); the x stays red (user, 4 Dec)
    const TC = { gold: '#f0cf80', gray: '#c9c9c9', green: '#b8e6b0', lavender: '#dccafd', pink: '#f2b8d0', peach: '#f2cfa6' };
    const themeText = Object.keys(TC).map(k => { const hk = w => ['#mrs-panel', '#mrs-abbr'].map(id => 'html[data-illy-theme="' + k + '"] ' + id + w).join(','); return [' h3', ' .mrs-h2', ' label', ' .mrs-row', ' table.mrs-t td', ' table.mrs-t th', ' button', ' a.mrs-l', ' select', ' input[type=number]', ' input.mrs-bn', ' .mrs-d', ' #mrs-note', ' #mrs-count', ' .mrs-bc', ' .mrs-rn2'].map(hk).join(',') + fc(TC[k]) + [' #mrs-x', ' #mrs-ax'].map(hk).join(',') + fc('#ff5d73'); }).join(String.fromCharCode(10));
    const allcss = css + '\n' + css2;
    const themed = ['gold', 'gray', 'green', 'lavender', 'pink', 'peach'].map(k => allcss.replace(/([^{}]+)\{([^{}]*)\}/g, (all, sel, body) => { const nb = themeColor(body, k); return nb === body ? '' : sel.split(',').map(x => 'html[data-illy-theme="' + k + '"] ' + x.trim()).join(',') + '{' + nb + '}'; })).join('\n');
    // Hybrid BG keeps the dark blue panel of the Retro Blue look, like the Illy menu (user, 4 Dec); no gold copy
    st.textContent = allcss + '\n' + themed + String.fromCharCode(10) + themeText + String.fromCharCode(10) + hybrid + String.fromCharCode(10) + '#mrs-panel #mrs-count,html[data-illy-theme] #mrs-panel #mrs-count{font-style:italic;color:#c9c9c9 !important;-webkit-text-fill-color:#c9c9c9 !important}';   // the count line is italic light gray in every theme (user, 4 Dec)
    if (!st.parentNode) document.head.appendChild(st);
    panel = document.createElement('div');
    panel.id = 'mrs-panel';
    panel.style.width = (+S.w || 380) + 'px'; if (S.h !== '' && +S.h > 0) panel.style.height = +S.h + 'px';
    panel.style.left = (S.left != null ? S.left : Math.max(4, window.innerWidth - 250)) + 'px';
    panel.style.top = (S.topPx != null ? S.topPx : 120) + 'px';
    const cur = selRes(), radios = RES_ORDER.map(r => '<div class="mrs-res"><label class="mrs-rn"><input type="checkbox" name="mrs-res" value="' + r + '"' + (cur.indexOf(r) >= 0 ? ' checked' : '') + '> ' + r + '</label>' + ['min', 'max', 'top'].map(k => ' ' + k[0].toUpperCase() + k.slice(1) + ' <input type="number" class="mrs-f" data-r="' + r + '" data-k="' + k + '" value="' + (((S.rf || {})[r] || {})[k] != null ? (S.rf[r][k]) : '') + '">').join('') + ' <input type="number" class="mrs-sm mrs-rc" data-rc="' + r + '" readonly tabindex="-1" style="width:30px" title="Squares in view that pass the Min, Max and Top of this row"> Sqs</div>').join('') + '<div class="mrs-res"><label class="mrs-rn" style="width:auto;margin-right:6px"><input type="checkbox" name="mrs-res" value="Total"' + (cur.length === RES_ORDER.length ? ' checked' : '') + '> Total (All Five)</label> <input type="number" class="mrs-sm mrs-rc" data-rc="Total" readonly tabindex="-1" style="width:30px" title="Squares in view with any of the five resources"> Sqs</div>';
    panel.innerHTML = '<div id="mrs-head"><h3 id="mrs-title">Map Scanner</h3><span><button id="mrs-gear" title="Settings">⚙</button><button id="mrs-x" title="Close">×</button></span></div>' +
      '<div id="mrs-set" style="display:none"><div class="mrs-row"><b>Look of the Numbers</b></div><div class="mrs-row">Background <input type="range" id="mrs-alpha" min="0" max="100" step="5" value="' + S.alpha + '" style="width:90px;vertical-align:middle"> <span id="mrs-alpha-v">' + S.alpha + '%</span></div><div class="mrs-row">Font Color ' + FONT_COLORS.map(c => '<span class="mrs-sw' + ((S.fc || '#101010') === c[0] ? ' on' : '') + '" data-fc="' + c[0] + '" title="' + c[1] + '" style="background:' + (c[0] || 'linear-gradient(135deg,#dc3250 50%,#46dc3c 50%)') + '"></span>').join('') + '</div><div class="mrs-row">Background Color ' + BG_COLORS.map(c => '<span class="mrs-sw' + ((S.bg || '') === c[0] ? ' on' : '') + '" data-bg="' + c[0] + '" title="' + c[1] + '" style="background:' + (c[0] || 'linear-gradient(135deg,#dc3250 50%,#46dc3c 50%)') + '"></span>').join('') + '</div><div class="mrs-row">Gradient Min Color ' + GRAD_COLORS.map(c => '<span class="mrs-sw' + ((S.gmin || '') === c[0] ? ' on' : '') + '" data-gmin="' + c[0] + '" title="' + c[1] + '" style="background:' + c[0] + '"></span>').join('') + '</div><div class="mrs-row">Gradient Max Color ' + GRAD_COLORS.map(c => '<span class="mrs-sw' + ((S.gmax || '') === c[0] ? ' on' : '') + '" data-gmax="' + c[0] + '" title="' + c[1] + '" style="background:' + c[0] + '"></span>').join('') + '<span id="mrs-gprev" style="display:block;height:8px;border-radius:3px;margin-top:2px;background:linear-gradient(90deg,' + (S.gmin || '#dc323c') + ',' + (S.gmax || '#46dc3c') + ')"></span></div><div class="mrs-d">The gradient colors the numbers from the lowest value (Min) to the highest (Max) when Background Color is the first swatch.</div><div class="mrs-row">Bonus Circle Color ' + LIGHT.map(c => '<span class="mrs-sw' + ((S.bcc || '') === c[0] ? ' on' : '') + '" data-bcc="' + c[0] + '" title="' + c[1] + '" style="background:' + c[0] + '"></span>').join('') + ' <label style="display:inline-block;white-space:nowrap;margin-left:4px"><input type="checkbox" id="mrs-bcl"' + (S.bcl !== false ? ' checked' : '') + '> Glow</label></div><div class="mrs-row">Bonus Font Color ' + LIGHT.map(c => '<span class="mrs-sw' + ((S.bfc || '') === c[0] ? ' on' : '') + '" data-bfc="' + c[0] + '" title="' + c[1] + '" style="background:' + c[0] + '"></span>').join('') + ' <label style="display:inline-block;white-space:nowrap;margin-left:4px"><input type="checkbox" id="mrs-bgl"' + (S.bgl !== false ? ' checked' : '') + '> Glow</label></div><div class="mrs-row"><b>Settings: Totals of the Picked Squares</b></div><div class="mrs-d">Tick what to add up over the squares picked with Ctrl + click. A bonus total adds the % of each picked square with that code.</div>' + TOT_GROUPS.map(g => '<div class="mrs-row"><b>' + g[0] + '</b></div>' + g[1].map(q => '<label><input type="checkbox" name="mrs-tt" value="' + q[0] + '"' + ((S.tot || []).indexOf(q[0]) >= 0 ? ' checked' : '') + '> ' + q[1] + '</label>').join('')).join('') + '</div><div id="mrs-main">' +
      '<div class="mrs-row"><label style="display:inline-block"><input type="checkbox" id="mrs-show"' + (S.show ? ' checked' : '') + '> Show on the Map</label> <span style="white-space:nowrap;margin-left:10px"># Sqs Shown <input type="number" id="mrs-cnt" class="mrs-sm" readonly tabindex="-1" style="width:30px"></span></div>' +
      '<div id="mrs-note"></div>' +   // the number of squares in view sits in a box beside Show on the map (user, 4 Dec)
      '<div class="mrs-row">' + radios + '</div>' +
      '<div class="mrs-row"><b>Bonus (Choose Up to ' + MAX_BONUS + ')</b><div id="mrs-bonus"></div><div class="mrs-d">Lists bonuses within map field of view. <a class="mrs-l" id="mrs-abl">Abbreviations</a></div></div>' +
      '<div class="mrs-row">Rescan Every <input type="number" id="mrs-scan" min="0" step="1" placeholder="0" value="' + S.scan + '"> Seconds <button id="mrs-rescan" type="button">Rescan</button></div>' +
      '<div class="mrs-row" style="margin-bottom:0"><span class="mrs-h2">Sov Planner</span></div>' +
      '<div class="mrs-row">Ctrl + Click Up to ' + MAX_PICK + ' Squares <button id="mrs-clear" type="button">Clear</button></div>' +
      '<div class="mrs-row">From <select id="mrs-from"></select> Levels 1 to <input type="number" id="mrs-lv" min="1" max="10" value="' + S.lv + '"></div>' +
      '<div id="mrs-tot"></div><div id="mrs-rp"></div>' +
      '</div>';
    document.body.appendChild(panel);
    $('#mrs-x').onclick = closePanel;
    panel.addEventListener('input', e => {
      const t = e.target;
      if (t.classList && t.classList.contains('mrs-pl')) { S.plv = S.plv || {}; S.plv[t.getAttribute('data-k')] = Math.max(1, Math.min(99, Math.round(+t.value) || 1)); save(); updatePl(); return; }
      if (t.classList && t.classList.contains('mrs-f')) { S.rf = S.rf || {}; (S.rf[t.getAttribute('data-r')] = S.rf[t.getAttribute('data-r')] || {})[t.getAttribute('data-k')] = t.value; }
      else if (t.name === 'mrs-res') {
        if (t.value === 'Total') S.res = t.checked ? RES_ORDER.slice() : ['Food'];
        else { const set = selRes().filter(n => n !== t.value); if (t.checked) set.push(t.value); S.res = set.length ? set : [t.value]; }
        panel.querySelectorAll('input[name=mrs-res]').forEach(i => { const c = selRes(); i.checked = i.value === 'Total' ? c.length === RES_ORDER.length : c.indexOf(i.value) >= 0; });
      }
      else if (t.id === 'mrs-show') S.show = t.checked;
      else if (t.id === 'mrs-bgl') S.bgl = t.checked;
      else if (t.id === 'mrs-bcl') S.bcl = t.checked;
      else if (t.id === 'mrs-min') S.min = t.value;
      else if (t.id === 'mrs-max') S.max = t.value;
      else if (t.id === 'mrs-top') S.top = t.value;
      else if (t.name === 'mrs-tt') { const a = (S.tot || []).filter(k => k !== t.value); if (t.checked) a.push(t.value); S.tot = a; }
      else if (t.id === 'mrs-scan') S.scan = t.value;
      else if (t.id === 'mrs-from') S.from = t.value;
      else if (t.classList && t.classList.contains('mrs-bsel')) { const a = bonusSlots(); a[+t.getAttribute('data-i')] = t.value; S.bonus = a; }
      else if (t.id === 'mrs-lv') S.lv = t.value;
      else if (t.id === 'mrs-alpha') { S.alpha = +t.value; $('#mrs-alpha-v').textContent = t.value + '%'; }
      save(); placeHandles(); lastSig = ''; tick();
    });
    panel.querySelectorAll('.mrs-sw').forEach(el => { el.onclick = () => { const k = ['bg', 'gmin', 'gmax', 'bcc', 'bfc'].filter(q => el.hasAttribute('data-' + q))[0] || 'fc'; S[k] = el.getAttribute('data-' + k); panel.querySelectorAll('.mrs-sw[data-' + k + ']').forEach(o => o.classList.toggle('on', o === el)); save(); { const g = $('#mrs-gprev'); if (g) g.style.background = 'linear-gradient(90deg,' + (S.gmin || '#dc323c') + ',' + (S.gmax || '#46dc3c') + ')'; } lastSig = ''; tick(); }; });
    $('#mrs-abl').onclick = e => { e.preventDefault(); openAbbr(); };
    $('#mrs-gear').onclick = () => { const on = $('#mrs-set').style.display === 'none'; $('#mrs-set').style.display = on ? '' : 'none'; $('#mrs-main').style.display = on ? 'none' : ''; $('#mrs-title').textContent = on ? 'Map Scanner Settings' : 'Map Scanner'; placeHandles(); };
    $('#mrs-rescan').onclick = () => { lastSig = ''; bonusSig = ''; tick(); };   // a rescan at once, whatever the interval
    $('#mrs-clear').onclick = () => { S.pick = []; save(); lastSig = ''; tick(); };
    const h = $('h3');   // drag by the heading
    h.addEventListener('mousedown', e => {
      const dx = e.clientX - panel.offsetLeft, dy = e.clientY - panel.offsetTop;
      const mv = ev => { panel.style.left = Math.max(0, ev.clientX - dx) + 'px'; panel.style.top = Math.max(0, ev.clientY - dy) + 'px'; placeHandles(); };
      const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); S.left = panel.offsetLeft; S.topPx = panel.offsetTop; save(); placeHandles(); };
      document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up); e.preventDefault();
    });
    makeHandles();
  }
  // Resize from any edge or corner, as the Dashboard: eight thin strips on the panel's border (fixed, outside the scrolling panel)
  const handles = {};
  function placeHandles() {
    if (!panel) return;
    const r = panel.getBoundingClientRect(), T = 8, o = 5;
    const set = (d, l, t, w, h) => { const q = handles[d].style; q.left = l + 'px'; q.top = t + 'px'; q.width = w + 'px'; q.height = h + 'px'; };
    set('n', r.left + T, r.top - o, r.width - 2 * T, T); set('s', r.left + T, r.bottom - T + o, r.width - 2 * T, T);
    set('w', r.left - o, r.top + T, T, r.height - 2 * T); set('e', r.right - T + o, r.top + T, T, r.height - 2 * T);
    set('nw', r.left - o, r.top - o, T + o, T + o); set('ne', r.right - T, r.top - o, T + o, T + o);
    set('sw', r.left - o, r.bottom - T, T + o, T + o); set('se', r.right - T, r.bottom - T, T + o, T + o);
  }
  function makeHandles() {
    const MINW = 200, MINH = 100;
    [['n', 'ns-resize'], ['s', 'ns-resize'], ['e', 'ew-resize'], ['w', 'ew-resize'], ['ne', 'nesw-resize'], ['nw', 'nwse-resize'], ['se', 'nwse-resize'], ['sw', 'nesw-resize']].forEach(([d, cur]) => {
      const h = document.createElement('div');
      h.setAttribute('data-illy-maprs', '1');
      h.style.cssText = 'position:fixed;z-index:2147483001;cursor:' + cur;
      document.body.appendChild(h);
      handles[d] = h;
      h.onmousedown = e => {
        e.preventDefault(); e.stopPropagation();
        const r0 = panel.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY;
        const move = ev => {
          let l = r0.left, t = r0.top, w = r0.width, hh = r0.height;
          const dx = ev.clientX - x0, dy = ev.clientY - y0;
          if (d.indexOf('e') >= 0) w = Math.max(MINW, Math.min(r0.width + dx, innerWidth - r0.left));
          if (d.indexOf('s') >= 0) hh = Math.max(MINH, Math.min(r0.height + dy, innerHeight - r0.top));
          if (d.indexOf('w') >= 0) { w = Math.max(MINW, Math.min(r0.width - dx, r0.right)); l = r0.right - w; }
          if (d.indexOf('n') >= 0) { hh = Math.max(MINH, Math.min(r0.height - dy, r0.bottom)); t = r0.bottom - hh; }
          panel.style.left = l + 'px'; panel.style.top = t + 'px';
          panel.style.width = w + 'px';
          if (d.length > 1 || d === 'n' || d === 's') panel.style.height = hh + 'px';
          placeHandles();
        };
        const up = () => {
          document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up);
          const r = panel.getBoundingClientRect();
          S.w = Math.round(r.width); S.h = panel.style.height ? Math.round(r.height) : ''; S.left = Math.round(r.left); S.topPx = Math.round(r.top);
          save(); placeHandles();
        };
        document.addEventListener('mousemove', move); document.addEventListener('mouseup', up);
      };
    });
    placeHandles();
  }
  // ---------- the abbreviation table: a second floating menu (the same look and theme copies, a red x at the top right, Width and Height boxes with Reset, dragged by its heading, resized by any edge) ----------
  const ABBR = [
    ['Troops (a bonus on unit production)', null],
    ['ST', 'Spear troops (Training Ground)'], ['IT', 'Infantry troops (Military Academy)'], ['BT', 'Bow troops, the ranged unit (Target Range)'], ['CT', 'Cavalry troops (Jousting Yard)'], ['DT', 'Diplomatic units (Finishing School)'], ['SgT', 'Siege units (Assembly Yard)'],
    ['Items (a bonus on the goods)', null],
    ['S', 'Spears (Pole Turner)'], ['Sw', 'Swords (Bladesmith)'], ['Bw', 'Bows (Bowyer)'], ['Bk', 'Books (Papermill)'], ['Be', "Beer (Brewer's Yard)"], ['Ch', 'Chainmail (Armourer)'], ['H', 'Horses (Farrier)'], ['La', 'Leather Armour (Renderer)'], ['Lv', 'Livestock (Cattle Rancher)'], ['Pl', 'Platesteel (Plate Forger)'], ['Sa', 'Saddles (Bridlemaker)'], ['SBl', 'Siege Block (Engineering Yard)']
  ];
  let abbr = null; const ahs = {};
  const AB = () => { if (!S.ab || typeof S.ab !== 'object') S.ab = { w: 380, h: '', left: null, top: null }; return S.ab; };
  function placeAh() {
    if (!abbr) return;
    const r = abbr.getBoundingClientRect(), T = 8, o = 5;
    const set = (d, l, t, w, h) => { const q = ahs[d].style; q.left = l + 'px'; q.top = t + 'px'; q.width = w + 'px'; q.height = h + 'px'; };
    set('n', r.left + T, r.top - o, r.width - 2 * T, T); set('s', r.left + T, r.bottom - T + o, r.width - 2 * T, T);
    set('w', r.left - o, r.top + T, T, r.height - 2 * T); set('e', r.right - T + o, r.top + T, T, r.height - 2 * T);
    set('nw', r.left - o, r.top - o, T + o, T + o); set('ne', r.right - T, r.top - o, T + o, T + o);
    set('sw', r.left - o, r.bottom - T, T + o, T + o); set('se', r.right - T, r.bottom - T, T + o, T + o);
  }
  function saveAb() { const a = AB(), r = abbr.getBoundingClientRect(); a.w = Math.round(r.width); a.h = abbr.style.height ? Math.round(r.height) : ''; a.left = Math.round(r.left); a.top = Math.round(r.top); save(); placeAh(); }
  function openAbbr() {
    if (abbr) { closeAbbr(); return; }
    const a = AB();
    abbr = document.createElement('div'); abbr.id = 'mrs-abbr';
    abbr.style.width = (+a.w || 380) + 'px'; if (a.h !== '' && +a.h > 0) abbr.style.height = +a.h + 'px';
    abbr.style.left = (a.left != null ? a.left : Math.max(4, (panel ? panel.getBoundingClientRect().left : window.innerWidth - 250) - (+a.w || 380) - 10)) + 'px';
    abbr.style.top = (a.top != null ? a.top : 120) + 'px';
    abbr.innerHTML = '<div id="mrs-ahead"><h3 id="mrs-at">Bonus Abbreviations</h3><span><button id="mrs-ax" type="button" title="Close">×</button></span></div>' +
      '<div class="mrs-d">A label on a square is the % and a code: 3ST is 3% to spear troop production, 3S is 3% to spear (item) production, for each level of the building named. T means troops.</div>' +
      '<table class="mrs-t"><tr><th>Code</th><th>Bonus on</th></tr>' + ABBR.map(r => r[1] === null ? '<tr><th colspan="2">' + r[0] + '</th></tr>' : '<tr><td>' + r[0] + '</td><td>' + r[1].replace(/[<>&]/g, '') + '</td></tr>').join('') + '</table>';
    document.body.appendChild(abbr);
    abbr.querySelector('#mrs-ax').onclick = closeAbbr;
    abbr.querySelector('h3').addEventListener('mousedown', e => {
      const dx = e.clientX - abbr.offsetLeft, dy = e.clientY - abbr.offsetTop;
      const mv = ev => { abbr.style.left = Math.max(0, ev.clientX - dx) + 'px'; abbr.style.top = Math.max(0, ev.clientY - dy) + 'px'; placeAh(); };
      const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); saveAb(); };
      document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up); e.preventDefault();
    });
    [['n', 'ns-resize'], ['s', 'ns-resize'], ['e', 'ew-resize'], ['w', 'ew-resize'], ['ne', 'nesw-resize'], ['nw', 'nwse-resize'], ['se', 'nwse-resize'], ['sw', 'nesw-resize']].forEach(([d, cur]) => {
      const h = document.createElement('div'); h.setAttribute('data-illy-maprs', '1'); h.style.cssText = 'position:fixed;z-index:2147483001;cursor:' + cur; document.body.appendChild(h); ahs[d] = h;
      h.onmousedown = e => {
        e.preventDefault(); e.stopPropagation();
        const r0 = abbr.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY;
        const move = ev => {
          let l = r0.left, t = r0.top, w = r0.width, hh = r0.height; const dx = ev.clientX - x0, dy = ev.clientY - y0;
          if (d.indexOf('e') >= 0) w = Math.max(200, Math.min(r0.width + dx, innerWidth - r0.left));
          if (d.indexOf('s') >= 0) hh = Math.max(100, Math.min(r0.height + dy, innerHeight - r0.top));
          if (d.indexOf('w') >= 0) { w = Math.max(200, Math.min(r0.width - dx, r0.right)); l = r0.right - w; }
          if (d.indexOf('n') >= 0) { hh = Math.max(100, Math.min(r0.height - dy, r0.bottom)); t = r0.bottom - hh; }
          abbr.style.left = l + 'px'; abbr.style.top = t + 'px'; abbr.style.width = w + 'px'; if (d.length > 1 || d === 'n' || d === 's') abbr.style.height = hh + 'px'; placeAh();
        };
        const up = () => { document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up); saveAb(); };
        document.addEventListener('mousemove', move); document.addEventListener('mouseup', up);
      };
    });
    placeAh();
  }
  function closeAbbr() { Object.keys(ahs).forEach(k => { ahs[k].remove(); delete ahs[k]; }); if (abbr) { abbr.remove(); abbr = null; } }
  function openPanel() { if (panel) { closePanel(); return; } build(); lastSig = ''; tick(); }   // the menu entry toggles it
  function closePanel() { closeAbbr(); clearBoxes(); Object.keys(handles).forEach(k => { handles[k].remove(); delete handles[k]; }); if (panel) { panel.remove(); panel = null; } }

  // redraw when the map moves or zooms, a setting changes, or the page leaves the World Map
  function tick() {
    if (!panel) return;
    if (!onMap()) { clearBoxes(); lastSig = ''; note('Open the World Map.'); return; }
    const md = window.mapData || {};
    const sig = [md.zoom, md.x, md.y, md.data ? Object.keys(md.data).length : 0, S.show, selRes().join('+'), JSON.stringify(S.rf), S.min, S.max, S.top, S.alpha, S.fc, S.bg, S.gmin, S.gmax, S.bcc, S.bfc, S.bgl, S.bcl, (S.tot || []).join(','), bonusSel().join('|'), S.pick.join(';'), S.lv, S.from].join() + '|' + ownCities().length;
    if (sig === lastSig) return;
    const sec = +S.scan;   // Rescan every N seconds (blank or 0 = at once): a move or zoom of the map waits for the next scan; a change of a setting (lastSig reset) redraws at once
    if (sec > 0 && lastSig && Date.now() - lastScan < sec * 1000) return;
    lastScan = Date.now(); lastSig = sig;
    [draw, renderRp, renderTot, renderBonus].forEach(fn => { try { fn(); } catch (e) { console.error('[Map Scanner] ' + fn.name, e); } });   // each part on its own, so a fault in one does not blank the others
  }
  setInterval(tick, 400);

  (window.__illyMenuQ = window.__illyMenuQ || []).push({ group: 'Illy Tools', label: 'Map Scanner', keepOpen: true, onClick: openPanel });
  console.log('[Map Scanner] 0.1.48 loaded');
})();
});

// ======================= Dashboard 0.14.211 =======================
__illyLate(function () {

(function () {
  'use strict';
  if (window.__illyDashboardLoaded) return;   // a second copy (the bundle and the separate script both installed) must not add a second panel and menu entry
  window.__illyDashboardLoaded = true;

  // <illy-helpers toast cleanName cities download>   (from Illy_Helpers.js: edit there, then run Build_Scripts.py helpers)
  // A short message at the top of the page: dark cyan in Retro Blue, black and gold in Black and Gold (the theme chosen in the Dashboard's Settings box, html[data-illy-theme]). ms = how long it stays (6000 when not given).
  function toast(msg, ms) {
    const t = document.createElement('div');
    t.textContent = msg;
    const gold = document.documentElement.getAttribute('data-illy-theme') === 'gold';
    t.style.cssText = 'position:fixed;left:50%;top:44px;transform:translateX(-50%);z-index:2147483647;padding:8px 14px;border-radius:6px;font:13px Segoe UI,Arial,sans-serif;max-width:80vw;' +
      (gold ? 'background:#050505;color:#f0cf80;border:1px solid #d4a84b;box-shadow:0 0 14px rgba(212,168,75,.3),0 2px 10px rgba(0,0,0,.5)'
            : 'background:#0d1626;color:#d6e6f7;border:1px solid #1f4a6e;box-shadow:0 0 14px rgba(45,226,230,.25),0 2px 10px rgba(0,0,0,.5)');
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
        return { id: el.getAttribute('data-townid'), name: cleanName(d ? d.textContent : el.textContent), selected: el.classList.contains('selected'), xy: m ? m[1] + '|' + m[2] : '' };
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
  // Excluded Accounts (user, 3 Dec): the account of another player used in this browser can be left out of the Dashboard and of every update (Update All Cities, Update Current, Prev and Next City, the passive record and the hubs).
  // localStorage illyAcctOff = ["<player id>", ...]; while the logged-in account is in it, the Dashboard has no cities and nothing is read or recorded. The recorded data of the account is kept.
  const acctOffSet = () => { try { return new Set(JSON.parse(localStorage.getItem('illyAcctOff') || '[]')); } catch (e) { return new Set(); } };
  const thisOff = () => acctOffSet().has(String(window.PlayerId || 'unknown'));
  const dshCities = () => thisOff() ? [] : accountCities();
  const offToast = () => { toast('This account is excluded from the Dashboard (Settings, Excluded Accounts).', 7000); };
  function activeCity() { return findActiveCity('#dsh-panel'); }

  // Shares PopSync's records (same keys), so the City Planner export and PopSync keep working; stock is new.
  const KEY = 'illyPopSync';        // { "<townId>": { name, pop, date } }
  const KEY2 = 'illyResSync';       // { "<townId>": { name, date, res: { Wood: {...}, ... } } }
  const KEY3 = 'illyStockSync';     // { "<townId>": { name, t (ms), res: { Wood: { stock, inc, full }, ... } } }
  const KEY4 = 'illyInvSync';       // { "<townId>": { name, t (ms), items: { "<item>": { c: tab id, n: count } } } }
  const KEY5 = 'illyProdSync';      // { "<townId>": { name, t (ms), items: [ { name, built, total, end (ms or null), tx (time text) } ] } }
  const KEY6 = 'illyUnitSync';      // { "<townId>": { name, t (ms), items: [ { name, built, total, end (ms or null), tx } ] } }  troops in production
  const KEY7 = 'illyMilSync';       // { "<townId>": { name, t (ms), total, pool: [ { n, p (present), b (building) } ], armies: [ { name, divs: [ { name, cmdr, units: [ { n, c, cmd } ] } ] } ] } }  military overview
  const KEY9 = 'illyMoveSync';      // { "<townId>": { name, t (ms), out, in, host, friend, own: [ { n (count), army, act, sq ("x|y"), place, st (start ms or null), end (ms or null), tx, car } ] } }  army movements and encampments
  const KEY10 = 'illyHarvestSync';  // { "<townId>": { name, t (ms), in, out, harv: [ { place (From, To or Location text), sq ("x|y" or ""), g (what is gathered, from the icon), st, end (ms or null), tx, items: [ { n (count), c (item name) } ] } ] } }  trade movements and harvesting, per city
  const SETKEY = 'illyDashSettings';   // { warnDays }: the settings of the gear box (Production Warning: Depletion Time turns red under this many days)
  const POS = 'illyDashPos';
  const SIZE = 'illyDashSize';      // { w, h } the size the user dragged the panel to
  const today = () => new Date().toISOString().slice(0, 10);
  const fmt = n => Number(n).toLocaleString('en-US');
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const rd = k => { try { return JSON.parse(localStorage.getItem(k) || '{}'); } catch (e) { return {}; } };
  const wr = (k, d) => { try { localStorage.setItem(k, JSON.stringify(d)); } catch (e) { toast('Could not save (browser storage blocked).'); } };

  // ---------- parsers (same as PopSync) ----------
  function parseCastle(text) {
    text = text.replace(/\s+/g, ' ');
    const p = text.match(/City Population\s*([\d,]+)/);
    const n = text.match(/Castle at (\d+\.\s.*?)\s+Rename City/);
    return p ? { pop: parseInt(p[1].replace(/,/g, ''), 10), name: n ? n[1].trim() : null } : null;
  }
  const RES = ['Wood', 'Clay', 'Iron', 'Stone', 'Mana', 'Research', 'Other', 'Food'];
  const num = s => { s = String(s == null ? '' : s).replace(/[,\s+]/g, '').replace(/^−|^–/, '-'); return /^-?\d+(\.\d+)?$/.test(s) ? parseFloat(s) : null; };
  const pct = s => { const m = String(s || '').trim().match(/^(-?\d+(?:\.\d+)?)\s*%$/); return m ? parseFloat(m[1]) : null; };
  function parseResources(text) {
    const out = {}; let sec = null, phase = 'prod';
    text.split(/\r?\n/).forEach(raw => {
      const line = raw.replace(/ /g, ' ').trim();
      if (!line) return;
      if (RES.indexOf(line) >= 0) { sec = line; phase = 'prod'; out[sec] = { rows: [], totalProd: null, sovUpkeep: null, spellUpkeep: null, balance: null, consumed: null }; return; }
      if (!sec || /^Type\b/.test(line) || /^Consumed$/.test(line)) return;
      let cells = raw.indexOf('\t') >= 0 ? raw.split('\t').map(c => c.trim()) : line.split(/\s{2,}/).map(c => c.trim());
      const name = cells[0], rest = cells.slice(1);
      let m;
      const s = out[sec];
      if ((m = name.match(/^Total (\w+) Production$/))) { s.totalProd = num(rest.filter(Boolean)[0]); phase = 'up'; return; }
      if ((m = name.match(/^Total (\w+) Balance$/))) { s.balance = num(rest.filter(Boolean)[0]); sec = null; return; }
      if (/^Total Food Consumed$/.test(name)) { s.consumed = num(rest.filter(Boolean)[0]); return; }
      if (name === 'Sovereignty Upkeep') { s.sovUpkeep = num(rest.filter(Boolean)[0]); phase = 'up'; return; }
      if (name === 'Spell Upkeep') { s.spellUpkeep = num(rest.filter(Boolean)[0]); phase = 'up'; return; }
      let prod = null, bonus = null, food = null;
      if (cells.length >= 4 && raw.indexOf('\t') >= 0) {
        prod = num(cells[1]); bonus = pct(cells[2]); food = num(cells[3]);
      } else {
        const toks = rest.filter(Boolean);
        toks.forEach(t => { const p = pct(t); if (p != null) bonus = p; });
        const ns = toks.filter(t => pct(t) == null).map(num).filter(v => v != null);
        if (sec === 'Other' || bonus != null) { if (ns.length) food = ns[ns.length - 1]; }
        else if (ns.length >= 2) { prod = ns[0]; food = ns[1]; }
        else if (ns.length === 1) prod = ns[0];
      }
      const lv = name.match(/^(.*?) \(Level (\d+)\)$/);
      s.rows.push({ n: lv ? lv[1] : name, lv: lv ? +lv[2] : null, p: prod, b: bonus, f: food, up: phase === 'up' });
    });
    return Object.keys(out).length ? out : null;
  }

  // ---------- stock from the resource bars (div.topBar and div#advRes; cells td.resTxt = stock, td.resInc = rate, td.resFull = store full) ----------
  // Read in document order: an icon span (span.resIcon, class ico-wood and so on) names the resource, the next resTxt is its stock and the next resInc its rate.
  const STOCKS = ['Wood', 'Clay', 'Iron', 'Stone', 'Food'];
  // the advanced resources bar (div#advRes) holds the plain goods of the city: its icon class (ico-horses ...) and the item name used in the hubs' lists
  const ICON_ITEMS = { horses: 'Horse', livestock: 'Livestock', beer: 'Beer', books: 'Book', spears: 'Spear', swords: 'Sword', bows: 'Bow', saddles: 'Saddle', leather: 'Leather Armour', chainmail: 'Chainmail', plate: 'Plate Armour', siege: 'Siege Block' };
  // Each bar is read on its own. When every icon is followed by its own stock cell (icon, stock, rate, icon, ...), the cells belong to the icon before them;
  // when the icons stand together and the cells together (all icons, then all numbers), the n-th icon takes the n-th stock cell and the n-th rate cell.
  function readBar() {
    const out = {};
    const nameOf = el => { const m = String(el.className || '').match(/ico-([a-z]+)/i); if (!m) return null; const k = m[1].toLowerCase(); if (ICON_ITEMS[k]) return ICON_ITEMS[k]; const n = k[0].toUpperCase() + k.slice(1); return (RES.indexOf(n) >= 0 || n === 'Gold') ? n : null; };
    const put = (n, kind, el) => {
      const txt = el.textContent.replace(/\u00a0/g, ' ').trim();
      let v = num(txt);
      if (v == null && kind === 'stock') {   // a rounded display such as 1.48M: the exact stock is in the cell's data attribute (data="1481441.15"), else the K or M of the text
        const d = parseFloat(el.getAttribute('data')), m = /^(-?[\d.,]+)\s*([KM])$/i.exec(txt);
        v = isFinite(d) ? Math.floor(d) : m ? Math.round(parseFloat(m[1].replace(/,/g, '')) * (m[2].toUpperCase() === 'M' ? 1e6 : 1e3)) : null;
      }
      if (v == null || !n) return;
      const e = out[n] || (out[n] = {});
      if (kind === 'stock') { if (e.stock == null) { e.stock = v; e.full = el.classList.contains('resFull'); } } else if (e.inc == null) e.inc = v;
    };
    document.querySelectorAll('div.topBar, div#advRes').forEach(root => {
      const els = [...root.querySelectorAll('span.resIcon, td.resTxt, td.resInc')];
      const icons = els.filter(e => e.matches('span.resIcon'));
      const interleaved = icons.length > 0 && icons.every((ic, i) => {
        const from = els.indexOf(ic) + 1, to = i + 1 < icons.length ? els.indexOf(icons[i + 1]) : els.length;
        return els.slice(from, to).some(e => e.matches('td.resTxt'));
      });
      if (interleaved) {
        let cur = null;
        els.forEach(el => { if (el.matches('span.resIcon')) cur = nameOf(el); else put(cur, el.matches('td.resTxt') ? 'stock' : 'inc', el); });
      } else {
        const txt = els.filter(e => e.matches('td.resTxt')), inc = els.filter(e => e.matches('td.resInc'));
        icons.forEach((ic, i) => { const n = nameOf(ic); if (txt[i]) put(n, 'stock', txt[i]); if (inc[i]) put(n, 'inc', inc[i]); });
      }
    });
    return STOCKS.every(k => out[k] && out[k].stock != null) ? out : null;
  }
  const barSig = b => STOCKS.map(k => b[k].stock).join(',');

  // ---------- recording ----------
  const same = (a, b) => { a = a.toLowerCase(); b = b.toLowerCase(); return a === b || a.startsWith(b) || b.startsWith(a); };
  function recCastle(city) {
    if (!/#\/Town\/Castle/i.test(location.hash)) return false;
    const got = parseCastle(document.body.innerText || '');
    if (!city || !got || (got.name && !same(got.name, city.name))) return false;
    const d = rd(KEY);
    d[city.id] = { name: city.name, pop: got.pop, date: today() };
    wr(KEY, d);
    return true;
  }
  let rSeen = '';
  const sig = r => RES.map(k => r[k] ? [r[k].totalProd, r[k].balance, r[k].consumed].join(',') : '-').join('|');
  function recRes(city) {
    if (!/#\/Town\/Resources/i.test(location.hash)) return false;
    const got = parseResources(document.body.innerText || '');
    if (!city || !got || RES.some(k => !got[k] || (k !== 'Other' && got[k].balance == null))) { rSeen = ''; return false; }
    const key = city.id + '#' + sig(got);
    if (rSeen !== key) { rSeen = key; return false; }                 // the same table on two reads in a row
    const d = rd(KEY2), other = Object.keys(d).find(id => id !== city.id && sig(d[id].res) === sig(got));
    if (other) return false;                                          // the old city's table may still be showing
    d[city.id] = { name: city.name, date: today(), res: got };
    wr(KEY2, d);
    return true;
  }
  let bSeen = '';
  function recStock(city) {
    const bar = readBar();
    if (!city || !bar) { bSeen = ''; return false; }
    const key = city.id + '#' + barSig(bar);
    if (bSeen !== key) { bSeen = key; return false; }                 // two equal reads in a row, so the bar has caught up with the city
    const d = rd(KEY3), res = {};
    STOCKS.concat('Gold', 'Mana', 'Research', Object.keys(ICON_ITEMS).map(k => ICON_ITEMS[k])).filter(k => bar[k] && bar[k].stock != null).forEach(k => { res[k] = { stock: bar[k].stock, inc: bar[k].inc == null ? null : bar[k].inc, full: !!bar[k].full }; });
    d[city.id] = { name: city.name, t: Date.now(), res };
    wr(KEY3, d);
    return true;
  }

  // ---------- items in production (#/Town/Production) ----------
  // The page has a table whose header row holds Built and Progress (the same table UI.user.js draws its bars on): the Built cell reads done/total,
  // the timer is a span.progTime[data] holding "startMs|endMs" (or plain text in a cell headed Time).
  // "13d 6hr 11m 35s" -> milliseconds (null when no unit is found)
  function parseDur(t) {
    t = String(t || '');
    const g = re => { const m = re.exec(t); return m ? +m[1] : 0; };
    const ms = ((g(/(\d+)\s*d/i) * 24 + g(/(\d+)\s*h/i)) * 60 + g(/(\d+)\s*m(?!s)/i)) * 60000 + g(/(\d+)\s*s\b/i) * 1000;
    return /\d\s*[dhms]/i.test(t) ? ms : null;
  }
  // Each building's table sits under a heading such as "Blacksmith - Level 20": the last such heading before the table names it.
  function buildingHeads(root) {
    return [...(root || document).querySelectorAll(root ? '*' : 'body *')].filter(e => {
      if (e.closest('#dsh-panel')) return false;
      const t = e.textContent.replace(/\s+/g, ' ').trim();
      return t.length < 60 && /^.{2,40}?\s*-\s*Level\s*\d+$/i.test(t) && ![...e.children].some(c => /-\s*Level\s*\d+/i.test(c.textContent));
    }).map(e => { const m = /^(.{2,40}?)\s*-\s*Level\s*(\d+)$/i.exec(e.textContent.replace(/\s+/g, ' ').trim()); return { e, name: m[1].trim(), lv: +m[2] }; });
  }
  function parseProduction(root) {
    const out = [], heads = buildingHeads(root);
    (root || document).querySelectorAll('table').forEach(tb => {
      const head = heads.filter(h => { const p = h.e.compareDocumentPosition(tb); return (p & 4) || (p & 8); }).pop();
      const rows = [...tb.rows];
      let hdr = -1, h = null;
      for (let r = 0; r < rows.length && hdr < 0; r++) {
        const cells = [...rows[r].cells].map(c => c.textContent.replace(/\s+/g, ' ').trim().toLowerCase());
        if (cells.indexOf('built') >= 0 && cells.indexOf('progress') >= 0) { hdr = r; h = cells; }
      }
      if (hdr < 0) return;
      const bI = h.indexOf('built'), pI = h.indexOf('progress'), tI = h.findIndex(x => /time/.test(x));
      for (let r = hdr + 1; r < rows.length; r++) {
        const cells = [...rows[r].cells];
        if (cells.length <= bI) continue;
        const m = /([\d,]+)\s*\/\s*([\d,]+)/.exec(cells[bI].textContent);
        if (!m) continue;
        let name = '';
        for (let i = 0; i < cells.length && !name; i++) {
          if (i === bI || i === pI || i === tI) continue;
          const t = cells[i].textContent.replace(/\s+/g, ' ').trim();
          if (/[A-Za-z]{3}/.test(t)) name = t;
        }
        const span = rows[r].querySelector('span.progTime[data]');
        let end = null, tx = '';
        if (span) { const d = /(\d+)\s*\|\s*(\d+)/.exec(span.getAttribute('data') || ''); if (d) end = +d[2]; tx = span.textContent.replace(/\s+/g, ' ').trim(); }
        else if (tI >= 0 && cells[tI]) tx = cells[tI].textContent.replace(/\s+/g, ' ').trim();
        end = end && end > 1e11 ? end : null;
        if (!end) { const ms = parseDur(tx); if (ms != null) end = Date.now() + ms; }   // no timer span: count from the Time Remaining text
        out.push({ name, b: head ? head.name : 'Production', lv: head ? head.lv : null, built: +m[1].replace(/,/g, ''), total: +m[2].replace(/,/g, ''), end, tx });
      }
    });
    return out.length ? out : null;
  }
  let pSeen = '', curCityId = null, cityAt = 0, lastHash = '';
  const prodSig = it => it.map(x => (x.b || '') + ':' + x.name + ':' + x.built + '/' + x.total).join('|');
  // An empty queue is recorded too (items: []), but only when the Production page is clearly loaded for this city: 3.5 s after the city or the page changed,
  // with page text that mentions Production, and the same empty reading on two reads in a row.
  function recProd(city) {
    if (city && city.id !== curCityId) { curCityId = city.id; cityAt = Date.now(); }
    if (location.hash !== lastHash) { lastHash = location.hash; cityAt = Date.now(); }
    if (!/#\/Town\/Production/i.test(location.hash)) return false;
    if (!city) { pSeen = ''; return false; }
    let items = parseProduction();
    const empty = !items;
    if (empty) {
      const txt = (document.querySelector('td#contentTD') || document.body).innerText || '';
      if (Date.now() - cityAt < 3500 || txt.length < 40 || !/production/i.test(txt)) { pSeen = ''; return false; }
      items = [];
    }
    const key = city.id + '#' + prodSig(items);
    if (pSeen !== key) { pSeen = key; return false; }                 // the same reading on two reads in a row
    const d = rd(KEY5);
    if (!empty && Object.keys(d).some(id => id !== city.id && d[id].items.length && prodSig(d[id].items) === prodSig(items))) return false;   // the old city's table may still be showing
    d[city.id] = { name: city.name, t: Date.now(), items };
    wr(KEY5, d);
    return true;
  }

  // ---------- troops in production (#/Town/UnitProduction/8) ----------
  // The markup of this page was not known when this was written, so the reader is generic: every table row that holds a time remaining (a span.progTime[data],
  // or a cell reading like 13d 6hr 11m 35s) is one line; the name is the first cell with letters that is not a date, the amount an "n/m" cell or the first plain number.
  function parseUnits(rt) {
    const out = [], root = rt || document.querySelector('td#contentTD') || document.body;
    const durRe = /^\s*(\d+\s*d\s*)?(\d+\s*hr?s?\s*)?(\d+\s*m\s*)?(\d+\s*s\s*)?$/i;
    root.querySelectorAll('tr').forEach(tr => {
      if (tr.closest('#dsh-panel') || tr.querySelector('table')) return;
      const cells = [...tr.cells];
      if (cells.length < 2) return;
      const span = tr.querySelector('span.progTime[data]');
      let end = null, tx = '', tCell = -1;
      if (span) { const d = /(\d+)\s*\|\s*(\d+)/.exec(span.getAttribute('data') || ''); if (d && +d[2] > 1e11) end = +d[2]; tx = span.textContent.replace(/\s+/g, ' ').trim(); }
      cells.forEach((c, i) => { const t = c.textContent.replace(/\s+/g, ' ').trim(); if (t && /\d\s*[dhms]/i.test(t) && durRe.test(t)) { tCell = i; if (!tx) tx = t; } });
      if (end == null && tx) { const ms = parseDur(tx); if (ms != null) end = Date.now() + ms; }
      if (end == null) return;
      let name = '', built = 0, total = 0, haveNum = false;
      cells.forEach((c, i) => {
        const t = c.textContent.replace(/\s+/g, ' ').trim();
        if (!t || i === tCell) return;
        const m = /^([\d,]+)\s*\/\s*([\d,]+)$/.exec(t);
        if (m) { built = +m[1].replace(/,/g, ''); total = +m[2].replace(/,/g, ''); haveNum = true; return; }
        if (/^[\d,]+$/.test(t)) { if (!haveNum) { total = +t.replace(/,/g, ''); haveNum = true; } return; }
        if (!name && /[A-Za-z]{3}/.test(t) && !/^\d{1,2}\s+[A-Za-z]{3}\b/.test(t) && !/^(Remove|Cancel|Delete)$/i.test(t)) name = t;
      });
      if (name) out.push({ name, built, total, end, tx });
    });
    return out.length ? out : null;
  }
  let uSeen = '', uAt = 0, uHash = '', uCity = null;
  const unitSig = it => it.map(x => x.name + ':' + x.built + '/' + x.total).join('|');
  function recUnits(city) {
    if (city && city.id !== uCity) { uCity = city.id; uAt = Date.now(); }
    if (location.hash !== uHash) { uHash = location.hash; uAt = Date.now(); }
    if (!/#\/Town\/UnitProduction/i.test(location.hash)) return false;
    const KD = /#\/Town\/UnitProduction\/12\b/i.test(location.hash) ? KEY11 : KEY6;   // the Consulate (/12) holds the diplomats, which belong to Diplos Prod and never to the troop queue (an Outriders line showed in Troops Prod, 2 Dec)
    if (!city) { uSeen = ''; return false; }
    // Sov Bonus from the live page (user, 2 Dec: the background request did not bring it): while the military page (/8) or the Consulate page (/12) is open, its Sov Bonus column is kept for the active city, once the page has settled after a city or page change.
    if (Date.now() - uAt >= 3500) {
      try {
        const sv = parseSov((document.querySelector('td#contentTD') || document.body).innerText || '');
        if (sv) { const KSV = KD === KEY11 ? KEY17 : KEY16, e = rd(KSV); if (JSON.stringify((e[city.id] || {}).u) !== JSON.stringify(sv)) { e[city.id] = { name: city.name, t: Date.now(), u: sv }; wr(KSV, e); toast('Sov bonus recorded for ' + shortName(city.name) + ': ' + Object.keys(sv).filter(k => sv[k] > 0).map(k => k + ' ' + sv[k] + '%').join(', ') + (Object.keys(sv).some(k => sv[k] > 0) ? '' : 'none above 0%') + ' (' + Object.keys(sv).length + ' units read).', 6000); } }
      } catch (er) { /* not read */ }
    }
    let items = parseUnits();
    const empty = !items;
    if (empty) {
      const txt = (document.querySelector('td#contentTD') || document.body).innerText || '';
      if (Date.now() - uAt < 3500 || txt.length < 40 || !/production|unit|troop/i.test(txt)) { uSeen = ''; return false; }
      items = [];
    }
    const key = city.id + '#' + unitSig(items);
    if (uSeen !== key) { uSeen = key; return false; }                 // the same reading on two reads in a row
    const d = rd(KD);
    if (!empty && Object.keys(d).some(id => id !== city.id && d[id].items.length && unitSig(d[id].items) === unitSig(items))) return false;   // the old city's table may still be showing
    d[city.id] = { name: city.name, t: Date.now(), items };
    wr(KD, d);
    return true;
  }

  // ---------- military overview (/Military: the Unit Pool table of unassigned troops with its Building column, and the armies of the Defensive Summary) ----------
  // Pool: the table headed Type, Present, Gold p/h, Building. Armies: each fieldset whose legend reads "Army: <name>" has rows of ten cells (division, commander, icon, type, #, ...);
  // the commander's own unit has no # (the game counts it as 1 in its TOTALS), so it is kept as cmd with c = 1. The page's TOTALS # is kept as the city's total troops.
  // Only the traditional troops of the four races are recorded (user, 30 Nov: Scrawny Wolves and White Wyrms are not). The names are the MILITARY STATS tables of the two
  // Unit_Stats files in the guides folder; a unit counts when its name starts with one of them (plural forms such as Kobold Cohorts too).
  const TRAD_UNITS = ['Protector', 'Phalanx', 'Warden', 'Wardancer', 'Sentinel', 'Elven Trueshot', 'Swiftsteed', 'Marshal', 'Siege Hook', 'Mangonel',
    'Kobold Cohort', 'Clan Guardsman', 'Fang', 'Fist', 'Clanguard', 'Death Dealer', 'Wolfrider', 'Death Pack', 'Tortoise', 'Trebuchet',
    'Militiaman', 'Pikeman', 'Swordsman', 'Man-at-Arms', 'Archer', 'Longbowman', 'Charioteer', 'Knight', 'Battering ram', 'Catapult', 'Praetorian Guardsman', 'Elite Praetorian Guardsman',
    'Yeoman', 'Halbardier', 'Axman', 'Stalwart', 'Slinger', 'Crossbowman', 'Packsman', 'Runerider', 'Battery-tower', 'Ballista'];
  const skipUnit = n => { n = n.toLowerCase(); return !TRAD_UNITS.some(t => n.indexOf(t.toLowerCase()) === 0); };
  function parseMilitary(root) {
    const txt = e => e.textContent.replace(/\s+/g, ' ').trim();
    const strip = s => s.replace(/^\[@[^\]]*\]\s*/, '').trim();
    let found = false;
    const pool = [], armies = [];
    root.querySelectorAll('table').forEach(tb => {
      if (found || tb.closest('#dsh-panel') || !tb.rows.length) return;
      const h = [...tb.rows[0].cells].map(c => txt(c).toLowerCase());
      if (h.indexOf('present') < 0 || h.indexOf('building') < 0) return;
      found = true;
      for (let r = 1; r < tb.rows.length; r++) {
        const c = tb.rows[r].cells;
        if (c.length < 4) continue;
        const n = strip(txt(c[0])), p = num(txt(c[1])), b = num(txt(c[3]));
        if (n && p != null && !skipUnit(n)) pool.push({ n, p, b: b || 0 });
      }
    });
    if (!found && !/Military Overview/i.test(root.textContent)) return null;
    let total = null;
    root.querySelectorAll('fieldset').forEach(fs => {
      const lg = fs.querySelector(':scope > legend');
      if (!lg) return;
      const lt = txt(lg), m = /Army:\s*(.+)$/.exec(lt);
      if (/^TOTALS$/i.test(lt)) { const tr = [...fs.querySelectorAll('tr')].find(r => !r.querySelector('th') && r.cells.length >= 4); if (tr) total = num(txt(tr.cells[3])); return; }
      if (!m) return;
      const army = { name: m[1].trim(), divs: [] }, by = {};
      fs.querySelectorAll('tr').forEach(tr => {
        const c = tr.cells;
        if (c.length < 10 || tr.querySelector('th')) return;
        const dn = txt(c[0]);
        if (!dn) return;
        const d = by[dn] || (by[dn] = { name: dn, cmdr: '', units: [] });
        if (d.units.length === 0 && army.divs.indexOf(d) < 0) army.divs.push(d);
        if (txt(c[1])) d.cmdr = txt(c[1]);
        const un = txt(c[3]), n = num(txt(c[4]));
        if (un && !skipUnit(un)) d.units.push({ n: un, c: n == null ? 1 : n, cmd: n == null });
      });
      armies.push(army);
    });
    const inArmies = armies.reduce((a, x) => a + x.divs.reduce((b, d) => b + d.units.reduce((s, u) => s + u.c, 0), 0), 0);
    total = pool.reduce((a, x) => a + x.p, 0) + inArmies;   // recomputed from the kept units, so it leaves out the non-traditional units (the page's TOTALS counts them)
    return { total, pool, armies };
  }
  // A city's reading is refused when another city already holds the same non-empty reading (the old city's page may still have been answering).
  function saveMil(city, got) {
    if (!city || !got) return false;
    const d = rd(KEY7), s = JSON.stringify([got.total, got.pool, got.armies]);
    if ((got.pool.length || got.armies.length) && Object.keys(d).some(id => id !== city.id && JSON.stringify([d[id].total, d[id].pool, d[id].armies]) === s)) return false;
    d[city.id] = { name: city.name, t: Date.now(), total: got.total, pool: got.pool, armies: got.armies };
    wr(KEY7, d);
    return true;
  }
  const readMil = city => readPage('/Military', b => saveMil(city, parseMilitary(b)));

  // ---------- army movements and encampments (/Military/Movements, per city) ----------
  // Five boxes, each a fieldset-like block headed "Your outbound military movements", "Your inbound military movements", "Hostile army encampments",
  // "Friendly reinforcement encampments" and "Your army encampments"; a block with rows holds a table headed (icon), Count, Army, Activity, From or At, Timing, Carrying, View.
  // The markup was read from screenshots only (1 Dec), so the reader is generic: the block is found by its heading words, the columns by their header words,
  // and the time left from the timer's data="startMs|endMs" (or, failing that, from the time text).
  const MOVE_SECTIONS = [['out', /outbound/i, 'Outbound Movements'], ['in', /inbound/i, 'Inbound Movements'], ['host', /hostile/i, 'Hostile Encampments'], ['friend', /friendly/i, 'Friendly Reinforcement Encampments'], ['own', /your army encampments/i, 'Your Army Encampments']];
  function parseMoves(root) {
    const txt = e => e.textContent.replace(/\s+/g, ' ').trim();
    const out = { out: [], in: [], host: [], friend: [], own: [] };
    let found = 0;
    const blocks = [];
    root.querySelectorAll('fieldset').forEach(fs => { const lg = fs.querySelector(':scope > legend'); if (lg) blocks.push({ head: txt(lg), el: fs }); });
    if (!blocks.length) root.querySelectorAll('h1,h2,h3,h4,b,strong,legend,div').forEach(h => {   // no fieldsets: a short heading element followed by its table
      if (h.closest('#dsh-panel') || h.children.length > 1 || txt(h).length > 60 || !MOVE_SECTIONS.some(s => s[1].test(txt(h)))) return;
      const nx = h.nextElementSibling; if (nx) blocks.push({ head: txt(h), el: nx });
    });
    blocks.forEach(bl => {
      const sec = MOVE_SECTIONS.find(s => s[1].test(bl.head));
      if (!sec || bl.el.closest('#dsh-panel')) return;
      found++;
      bl.el.querySelectorAll('table').forEach(tb => {
        let hi = -1;
        for (let r = 0; r < tb.rows.length && hi < 0; r++) if (tb.rows[r].querySelector('th')) hi = r;
        const hd = hi < 0 ? [] : [...tb.rows[hi].cells].map(c => txt(c).toLowerCase());
        const col = re => hd.findIndex(h => re.test(h));
        const ci = { n: col(/^count/), a: col(/^army/), act: col(/^activity/), pl: col(/^(from|at|to|destination)/), t: col(/^timing/), car: col(/^carrying/) };
        for (let r = hi + 1; r < tb.rows.length; r++) {
          const tr = tb.rows[r], c = [...tr.cells];
          if (c.length < 4 || tr.querySelector('th')) continue;
          const at = i => (i >= 0 && c[i] ? txt(c[i]) : '');
          const el = tr.querySelector('[data]');
          let end = null, st = null, tx = ci.t >= 0 && c[ci.t] ? txt(c[ci.t]) : '';
          const d = el ? /(\d{11,})\s*\|\s*(\d{11,})/.exec(el.getAttribute('data') || '') : null;
          if (d) { st = +d[1]; end = +d[2]; }
          if (end == null && tx) { const ms = parseDur(tx); if (ms != null) end = Date.now() + ms; }
          const place = at(ci.pl), sq = /(-?\d+)\s*\|\s*(-?\d+)/.exec(place);
          out[sec[0]].push({ n: num(at(ci.n)), army: at(ci.a), act: at(ci.act), sq: sq ? sq[1] + '|' + sq[2] : '', place, st, end, tx, car: at(ci.car) });
        }
      });
    });
    return found || /military movements|army encampments/i.test(root.textContent) ? out : null;
  }
  function saveMove(city, got) {
    if (!city || !got) return false;
    const d = rd(KEY9), s = JSON.stringify(got), any = Object.keys(got).some(k => got[k].length);
    if (any && Object.keys(d).some(id => id !== city.id && JSON.stringify({ out: d[id].out, in: d[id].in, host: d[id].host, friend: d[id].friend, own: d[id].own }) === s)) return false;   // the old city's page may still have been answering
    d[city.id] = Object.assign({ name: city.name, t: Date.now() }, got);
    wr(KEY9, d);
    return true;
  }
  const readMove = city => readPage('/Military/Movements', b => saveMove(city, parseMoves(b)));

  // ---------- harvests (the Trade Movements page, per city): Your town's inbound trade, outbound trade and harvesting ----------
  // Three blocks, each headed by its title: inbound (columns From, Carrying), outbound (To, Carrying, Pick Up) and harvesting (Location, Gathering, Inventory). The items are pictures with a count,
  // so this page is read from a parsed copy that keeps its pictures (never shown): the item name is the picture's title or alt text. The markup was read from a screenshot only (2 Dec),
  // so the reader is generic: blocks are found by their title words, columns by their header words, the time left from the timer's data="startMs|endMs" or the time text.
  const HARV_SECTIONS = [['in', /inbound trade/i, 'Inbound Trade'], ['out', /outbound trade/i, 'Outbound Trade'], ['harv', /harvesting/i, 'Harvesting']];
  const HARV_URL = '/Trade/Movements';
  async function readDoc(url, fn) { return fn(new DOMParser().parseFromString(await getPage(url), 'text/html').body); }
  // The page text holds the game's placeholders, [@t=Name|townId|X|Y|pop|playerId|race|?|RegionId|...] for a town, [@p=...] and [@ps=...] for a player, [@i=type|sub] for an item (the game's own script turns them
  // into names and pictures only on the live page). tokens() reads them from the raw text and from the live page's span.name[data]; the region name comes from the game's own Regions list.
  const tokens = el => {
    const t = [...el.querySelectorAll('[data]')].filter(x => /^[a-z]+=/.test(x.getAttribute('data'))).map(x => x.getAttribute('data'));
    const re = /\[@([a-z]+=[^\]]*)\]/g; let m; while ((m = re.exec(el.textContent))) t.push(m[1]);
    return t;
  };
  const ITEMS = 'illyItemNames';   // { "i<type>|<sub>" or "c<id>": name } learned from the live pages (span.name[data="i=type|sub"] has the name as its title); Gold and Caravans are known
  const SEED_ITEMS = { 'i4|1': 'Gold', 'i1|1': 'Wood', 'i1|2': 'Clay', 'i1|3': 'Iron', 'i1|4': 'Stone', 'i1|5': 'Food', 'i1|6': 'Mana', 'i5|1': 'Caravans', 'i5|679': 'Cotters', 'c35': 'Nimble Warhorse', 'c125': "Forester's Armour", 'c139': "Vanguard's Armour", 'c145': 'Extra Light Chainmail', 'c159': "Woodsman's Chainmail" };
  const itemName = k => SEED_ITEMS[k] || rd(ITEMS)[k] || ('Item ' + k.replace(/^i/, ''));
  function learnItems() {
    let d = null;
    document.querySelectorAll('span.name[data][title]').forEach(x => { const dt = x.getAttribute('data'); if (!/^[ic]=/.test(dt) || x.closest('#dsh-panel')) return; const k = dt[0] === 'c' ? 'c' + dt.slice(2) : 'i' + dt.slice(2), v = x.getAttribute('title'); if (v && k && (d || (d = rd(ITEMS)))[k] !== v) d[k] = v; });
    if (d) wr(ITEMS, d);
  }
  // Records made before 0.8.1 hold the page's raw text in `place` (e.g. "[@ps=Player|id|...]Town: [@t=Name|id|X|Y|pop|player|race|wall|region|...]"): they are cleaned when drawn, so no new update is needed.
  function cleanHarv(x) {
    const p = String(x.place || '');
    if (p.indexOf('[@') < 0) return /\s+at\s*$/i.test(p) ? Object.assign({}, x, { place: p.replace(/\s+at\s*$/i, '') }) : x;   // a hub is written "Hub: Name at" (its square follows as a link)
    const m = /\[@t=([^\]]*)\]/.exec(p), f = m ? m[1].split('|') : null, pm = /\[@ps?=([^\]|]*)/.exec(p);
    return Object.assign({}, x, { pn: pm ? pm[1] : x.pn || '', place: f ? f[0] : p.replace(/\[@[^\]]*\]/g, '').replace(/^\s*Town:\s*/i, '').trim(), sq: f ? f[2] + '|' + f[3] : '', rg: f && f[8] != null ? +f[8] : x.rg });
  }
  // The Movements page also writes squares and goods as the game's link codes: [@l=x|y|region|...] is a square, [@i=type|sub] and [@c=id] are items. They are turned into the square or the item name.
  const tidyCodes = t => String(t == null ? '' : t)
    .replace(/\[@l=(-?\d+)\|(-?\d+)[^\]]*\]/g, '$1|$2')
    .replace(/\[@i=(\d+)\|(\d+)\]/g, (m, a, b) => itemName('i' + a + '|' + b))
    .replace(/\[@c=(\d+)\]/g, (m, a) => itemName('c' + a))
    .replace(/\[@[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
  const regionName = id => { try { return (window.Regions && window.Regions[+id]) || ('Region ' + id); } catch (e) { return 'Region ' + id; } };
  function parseHarvests(root) {
    const txt = e => e.textContent.replace(/\s+/g, ' ').trim();
    const out = { in: [], out: [], harv: [] };
    const blocks = [];
    root.querySelectorAll('fieldset').forEach(fs => { const lg = fs.querySelector(':scope > legend'); if (lg) blocks.push({ head: txt(lg), el: fs }); });
    let found = 0;
    blocks.forEach(bl => {
      const sec = HARV_SECTIONS.find(x => x[1].test(bl.head));
      if (!sec || bl.el.closest('#dsh-panel')) return;
      found++;
      bl.el.querySelectorAll('table').forEach(tb => {
        let hi = -1;
        for (let r = 0; r < tb.rows.length && hi < 0; r++) if (tb.rows[r].querySelector('th')) hi = r;
        const hd = hi < 0 ? [] : [...tb.rows[hi].cells].map(c => txt(c).toLowerCase());
        const col = re => hd.findIndex(h => re.test(h));
        const ci = { pl: col(/^(from|to|location)/), tm: col(/^(pick up|gathering)/), it: col(/^(carrying|inventory)/) };
        for (let r = hi + 1; r < tb.rows.length; r++) {
          const tr = tb.rows[r], c = [...tr.cells];
          if (c.length < 3 || tr.querySelector('th')) continue;
          const cellOf = i => (i >= 0 && c[i] ? c[i] : null);
          const pc = cellOf(ci.pl), tc = cellOf(ci.tm), ic = cellOf(ci.it);
          const tk = pc ? tokens(pc) : [], town = tk.find(x => x.startsWith('t=')), tf = town ? town.slice(2).split('|') : null;
          const link = /Map\/(-?\d+)\/(-?\d+)/.exec((tr.querySelector('a[href*="World/Map"]') || { getAttribute: () => '' }).getAttribute('href'));
          const el = tr.querySelector('[data*="|"][class*="prog"]') || tr.querySelector('.progTime[data]');
          const d = el ? /(\d{11,})\s*\|\s*(\d{11,})/.exec(el.getAttribute('data') || '') : null;
          let st = null, end = null; const tx = el ? txt(el) : '';
          if (d) { st = +d[1]; end = +d[2]; }
          if (end == null && tx) { const ms = parseDur(tx); if (ms != null) end = Date.now() + ms; }
          const items = [];
          if (ic) { const re = /([\d.,E+]+)\s*\[@([ic])=([\d|]+)\]/g; let m; while ((m = re.exec(ic.textContent))) items.push({ n: num(m[1]), k: m[2] + m[3] });
            ic.querySelectorAll('span.name[data]').forEach(x => { const dt = x.getAttribute('data'); if (!/^[ic]=/.test(dt)) return; const k = dt[0] + dt.slice(2); if (!items.some(i => i.k === k)) items.push({ n: num((x.previousSibling && x.previousSibling.textContent) || ''), k }); }); }
          const pt = pc ? tokens(pc).find(x => /^ps?=/.test(x)) : null;   // the player who sends or receives the trade ([@ps=Name|id|...] or [@p=Name|id|...])
          const lt = pc ? tokens(pc).find(x => x.startsWith('l=')) : null, lf = lt ? lt.slice(2).split('|') : null;
          const gt = tc ? tokens(tc).find(x => /^[ic]=/.test(x)) : null;
          const sqv = tf ? tf[2] + '|' + tf[3] : lf ? lf[0] + '|' + lf[1] : link ? link[1] + '|' + link[2] : '';
          out[sec[0]].push({ pn: pt ? pt.slice(pt.indexOf('=') + 1).split('|')[0] : '', place: tf ? tf[0] : (pc ? txt(pc).replace(/\[@[^\]]*\]/g, '').replace(/\[-?\d+\|-?\d+\] in .*$/, '').replace(/\s+at\s*$/i, '').trim() : ''), sq: sqv, rg: tf && tf[8] != null ? +tf[8] : lf && lf[2] != null ? +lf[2] : null, gk: gt ? gt[0] + gt.slice(2) : '', st, end, tx, items });
        }
      });
    });
    return found ? out : null;
  }
  function saveHarv(city, got) {
    if (!city || !got) return false;
    const d = rd(KEY10), s = JSON.stringify(got), any = Object.keys(got).some(k => got[k].length);
    if (any && Object.keys(d).some(id => id !== city.id && JSON.stringify({ in: d[id].in, out: d[id].out, harv: d[id].harv }) === s)) return false;   // the old city's page may still have been answering
    d[city.id] = Object.assign({ name: city.name, t: Date.now(), ver: 2 }, got);   // ver 2: records of the placeholder reader (0.8.1); older ones show as not recorded
    wr(KEY10, d);
    return true;
  }
  const readHarv = city => readDoc(HARV_URL, b => saveHarv(city, parseHarvests(b)));

  // ---------- inventory (same requests as InventorySync: /Town/InventoryItems?id=N for the active city) ----------
  const TABS = [1, 2, 3, 4, 5, 6, 7];
  const CAT = { 1: 'Weapons', 2: 'Armours', 3: 'Anatomies', 4: 'Minerals', 5: 'Herbs', 6: 'Other', 7: 'Mounts' };
  const GEAR = [1, 2, 7];
  async function readTab(id) {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 15000);   // a request that never answers must not hold the cycle
    let text;
    try {
      const r = await fetch('/Town/InventoryItems?id=' + id, { headers: { 'x-requested-with': 'XMLHttpRequest' }, credentials: 'same-origin', signal: ctl.signal });
      if (!r.ok) throw new Error('tab ' + id + ': HTTP ' + r.status);
      text = await r.text();
    } finally { clearTimeout(timer); }
    const doc = new DOMParser().parseFromString(text, 'text/html');
    const out = [];
    doc.querySelectorAll('tr').forEach(tr => {
      const c = tr.children;
      if (c.length < 3) return;
      const name = c[1].textContent.replace(/\s+/g, ' ').trim();
      const count = c[2].textContent.replace(/\s+/g, '').trim();
      if (!name || !/^[\d,]+$/.test(count)) return;
      const n = parseInt(count.replace(/,/g, ''), 10);
      if (n > 0) out.push([name, n]);
    });
    return out;
  }
  let invBusy = false;
  async function recInv(city) {
    if (!city || invBusy) return 0;
    invBusy = true;
    try {
      const items = {};
      for (const id of TABS) {
        (await readTab(id)).forEach(([n, q]) => { if (!items[n]) items[n] = { c: id, n: q }; });
        await sleep(400);
      }
      const a = activeCity();
      if (a && a.id !== city.id) return 0;               // the active city changed while reading: discard
      const d = rd(KEY4);
      d[city.id] = { name: city.name, t: Date.now(), items, acct: String(window.PlayerId || 'unknown') };   // acct: the account that was logged in, so the Inventory Accounts setting can leave an account out
      wr(KEY4, d);
      return Object.keys(items).length;
    } catch (e) { console.error('[Dashboard]', e); return 0; } finally { invBusy = false; }
  }

  // ---------- auto-cycle through the cities ----------
  let busy = false, stop = false, status = '', cDone = 0, cFails = 0, cStart = 0;
  // What the cycle records: ticked boxes in the panel, kept in the browser. Inventory is a separate fetch (no page to open).
  const PASSES = [['Castle', 'Population'], ['Resources', 'Basics'], ['Inventory', 'Inventory'], ['Hubs', 'Trade Hubs'], ['Production', 'Production'], ['UnitProduction/8', 'Troops'], ['Diplo', 'Diplos'], ['Taxation', 'Tax'], ['Magic', 'Magic']];   // Troops records both the troop queue (UnitProduction/8) and the Military overview
  const passOn = { Castle: true, Resources: true, Production: true, 'UnitProduction/8': true, Inventory: true, Hubs: true, Diplo: true, Taxation: true, Magic: true };
  try { Object.assign(passOn, JSON.parse(localStorage.getItem('illyDashPasses') || '{}')); } catch (e) { /* defaults */ }
  // Trade Hubs (user, 3 Dec): a tick of its own under Update. Update All Cities reads the hubs once after the cities; Update Current, Next City and the passive record on a city change read them after the city when the last hub update is over 10 minutes old (the caller already holds the busy flag).
  const hubPass = async () => { if (passOn.Hubs && Date.now() - (hubData().t || 0) > 600000) { const d0 = cDone, f0 = cFails; try { await updateHubs(true, true); } catch (e) { console.error('[Dashboard] hubs', e); cFails++; } cDone = d0 + Object.keys(hubData().hubs || {}).length; cFails = f0 + (cFails > f0 ? 1 : 0); } };
  const setStatus = s => { status = s; draw(true); };
  async function waitFor(fn, ms, step) {
    const end = Date.now() + ms;
    while (Date.now() < end) { if (stop) return false; if (fn()) return true; await sleep(step || 500); }
    return false;
  }
  async function switchTo(c) {
    const here = () => { const a = activeCity(); return a && a.id === c.id; };
    if (here()) return true;
    const el = document.querySelector('.cityMenu[data-townid="' + c.id + '"]');
    if (!el) return false;
    el.click();
    return waitFor(here, 9000, 400);
  }
  // Next City: make the city after the active one in the city menu the active city (the last one goes back to the first) and record the ticked things for it.
  let single = false;   // true while Next City records one city: no Stop button then
  // Previous City is the same step backwards (the first city goes back to the last one).
  const nextCity = () => stepCity(1), prevCity = () => stepCity(-1);
  // Update Curr (user, 2 Dec): records every ticked item for the city that is open now, with no city switch.
  async function updateCurrent() {
    if (busy) return;
    if (thisOff()) { offToast(); return; }
    const a = activeCity();
    if (!a) { toast('The active city was not detected.'); return; }
    if (!PASSES.some(p => passOn[p[0]])) { toast('Tick at least one thing to update.'); return; }
    busy = true; single = true; stop = false; cDone = 0; cFails = 0; cStart = Date.now();
    try {
      setStatus('');
      await recordCity({ id: a.id, name: a.name });
      await hubPass();
      toast(shortName(a.name) + ': ' + cDone + ' records' + (cFails ? ', ' + cFails + ' not recorded' : '') + '.');
    } catch (e) { console.error('[Dashboard] update current', e); } finally { busy = false; single = false; status = ''; draw(true); }
  }
  async function stepCity(dir) {
    if (thisOff()) { offToast(); return; }
    if (busy) return;
    const cities = dshCities(), act = activeCity();
    if (!cities.length) { toast('No cities found in the city menu.'); return; }
    const c = cities[act ? (cities.findIndex(x => x.id === act.id) + dir + cities.length) % cities.length : 0];
    busy = true; single = true; stop = false; cDone = 0; cFails = 0; cStart = Date.now();
    try {
      setStatus('');
      if (!(await switchTo(c))) { toast('Could not switch to ' + c.name + '.'); return; }
      if (PASSES.some(p => passOn[p[0]])) { await recordCity(c); await hubPass(); toast(shortName(c.name) + ': ' + cDone + ' records' + (cFails ? ', ' + cFails + ' not recorded' : '') + '.'); }
    } finally { busy = false; single = false; status = ''; draw(true); }
  }

  // ---------- fast cycle: switch to each city once and fetch its pages in the background (no page is opened) ----------
  // The Castle, Resources, Production and Unit Production pages answer a plain request for the ACTIVE city (checked by the user, 30 Nov: all four gave status 200 with the page's text).
  // Each reply is put into a hidden box so that the same readers as for the live page can use it (innerText, tables), then the box is removed.
  async function getPage(url) {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 15000);
    try {
      const r = await fetch(url, { headers: { 'x-requested-with': 'XMLHttpRequest' }, credentials: 'same-origin', cache: 'no-store', signal: ctl.signal });   // never a cached copy: the same address answers for whichever city is active
      if (!r.ok) throw new Error(url + ': HTTP ' + r.status);
      return await r.text();
    } finally { clearTimeout(timer); }
  }
  // Upkeep discounts (user, 2 Dec, item 8): the Taxation page (Hourly Accounts Breakdown) lists "Infantry discount (30.0%) approx" and so on for each troop and diplomat type; they are the upkeep reduction of the city.
  const KEY15 = 'illyTaxSync';   // { "<townId>": { name, t (ms), d: { Spear, Ranged, Infantry, Cavalry, Scout, Spy, Thief, Saboteur, Assassin, Trader: percent } } }
  function parseTax(text) {
    const d = {}; let m; const re = /(Spear|Ranged|Infantry|Cavalry|Scout|Spy|Thief|Saboteur|Assassin|Trader)\s+discount\s*\(\s*(\d+(?:\.\d+)?)\s*%\s*\)/gi;
    while ((m = re.exec(String(text || '')))) d[m[1][0].toUpperCase() + m[1].slice(1).toLowerCase()] = parseFloat(m[2]);
    return ['Spear', 'Ranged', 'Infantry', 'Cavalry'].every(k => k in d) ? d : null;
  }
  // Sov bonus (user, 2 Dec, item 8): the military production page (/Town/UnitProduction/8) lists every unit with Base Time, Sov Bonus (percent) and Production Time; the bonus of each unit is kept per city.
  const KEY17 = 'illyDiploSovSync';   // same shape as KEY16, for the diplomat units of the Consulate page (/Town/UnitProduction/12)
  const KEY16 = 'illySovSync';   // { "<townId>": { name, t (ms), u: { "<unit, plural as on the page>": sov percent } } }
  function parseSov(text) {
    const blocks = []; let cur = null;
    String(text || '').split(/\r?\n/).forEach(raw => {
      // the request text writes each unit as "[@i=5|52]<tab>Kobold Cohorts<tab>[@i=4|1]": the game's item codes are dropped and tabs read as spaces, so the unit name stands alone as on the live page
      const line = raw.replace(/\[@[^\]]*\]/g, ' ').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim(), nm = /^([A-Z][A-Za-z'\u2019 -]{2,}?)(?:\s+\1)?$/.exec(line);
      if (nm && !/^(Production Orders|Product|Max)$/i.test(nm[1])) { cur = { n: nm[1].trim(), t: '' }; blocks.push(cur); return; }
      if (cur) cur.t += ' ' + line;
    });
    const u = {};
    blocks.forEach(b => { const m = /p\/h\)\s*(\d+(?:\.\d+)?)\s*%/.exec(b.t); if (m && !(b.n in u)) u[b.n] = parseFloat(m[1]); });   // a block is one unit: its lines are joined, so the bonus is found whether the page text puts it on its own line or not
    return Object.keys(u).length ? u : null;
  }
  async function readPage(url, fn) {
    const doc = new DOMParser().parseFromString(await getPage(url), 'text/html');
    doc.querySelectorAll('script,img,link,iframe,style').forEach(e => e.remove());
    const box = document.createElement('div');
    box.id = 'dsh-tmp';
    box.style.cssText = 'position:fixed;left:-99999px;top:0;width:1200px;opacity:0;pointer-events:none';
    box.innerHTML = doc.body.innerHTML;
    document.body.appendChild(box);
    try { return fn(box, box.innerText || ''); } finally { box.remove(); }
  }
  // Magic (user, 3 Dec, complaint 14): the Active Spells page (#/Magic/Active, read as /Magic/Active for the active city) lists "Name (School)" lines under Hostile and Friendly headings; the Rune column is the spells of the school Runes and the Geo column those of Geomancy, from the Friendly lists only (cast by you or by others). Saved per city.
  const KEY18 = 'illyMagicSync';   // { "<townId>": { name, t (ms), runes: [ { n, c } ], geo: [ { n, c } ] } }   n = spell name, c = how many are listed
  // The fetched page holds the game's placeholders ([@t=Name|id|...] for a town, [@p=...] for a player, see Harvests): keep only the name
  const magName = s => String(s || '').replace(/\[@\w+=([^|\]]*)[^\]]*\]?/g, '$1').replace(/\s+/g, ' ').trim();
  function parseMagic(text, box) {
    const t = String(text || '');
    if (!/Active Spells|Spells Cast By/i.test(t)) return null;
    const out = { runes: [], geo: [] }; let friendly = false;
    // 3 Dec: each spell is an accordion; its panel table lists Cast By Player, Cast By Town, Cast On Player and Target Town, and its text gives the Geomancers Retreat bonus
    const fs = box ? [...box.querySelectorAll('fieldset')].filter(f => { const l = f.querySelector(':scope > legend'); return l && /Friendly Spells Cast By/i.test(l.textContent); }) : [];
    if (fs.length && box.querySelector('.spellAccordion')) {
      fs.forEach(f => {
        const by = /Others/i.test(f.querySelector(':scope > legend').textContent) ? 'Others' : 'You';
        f.querySelectorAll('.spellAccordion > h3').forEach(h => {
          const m = /^([^()]+?)\s*\((Runes|Geomancy)\)/i.exec((h.textContent || '').replace(/\s+/g, ' ').trim());
          if (!m) return;
          const n = m[1].trim(), panel = h.nextElementSibling;
          if (/runes/i.test(m[2])) { const cm = /(\d[\d,]*)\s*Charges left vs\s*(.+?)(?:\s+-\s|$)/i.exec((h.textContent || '').replace(/\s+/g, ' ')), r = out.runes.find(x => x.n === n); if (r) r.c++; else out.runes.push({ n, c: 1, base: cm ? cm[1] + ' vs ' + cm[2].trim() : '' }); return; }   // base = the charges left and what the rune guards against, e.g. "400 vs Thieves"
          const bm = panel && panel.querySelector('b'), base = bm ? (bm.textContent || '').replace(/\s+/g, ' ').replace(/ in another city/i, '').replace(/ Production/i, '').trim() : '';   // e.g. "+5% Food"
          const tds = panel ? [...panel.querySelectorAll('tr.center td')].slice(0, 4).map(x => (x.textContent || '').replace(/\s+/g, ' ').trim()) : [];
          const pt = panel ? (panel.textContent || '').replace(/\s+/g, ' ') : '';
          const rb = /Retreat adds \+([\d.]+)%/i.exec(pt), tot = /total resource bonus from this spell to \+([\d.]+)%/i.exec(pt);
          const e = { n, by, base, from: magName(tds[1]), to: magName(tds[3]), rb: rb ? parseFloat(rb[1]) : null, tot: tot ? parseFloat(tot[1]) : null, c: 1 };
          const dup = out.geo.find(x => x.n === e.n && x.by === e.by && x.from === e.from && x.to === e.to);
          if (dup) dup.c++; else out.geo.push(e);
        });
      });
      return out;
    }
    t.split(/\r?\n/).forEach(raw => {
      const line = raw.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
      const h = /^(Hostile|Friendly) Spells Cast By (You|Others)/i.exec(line);
      if (h) { friendly = /friendly/i.test(h[1]); return; }
      const m = friendly && /^([^()]+?)\s*\((Runes|Geomancy)\)/i.exec(line);
      if (!m) return;
      const list = /runes/i.test(m[2]) ? out.runes : out.geo, n = m[1].trim(), e = list.find(x => x.n === n);
      if (e) e.c++; else list.push({ n, c: 1 });
    });
    return out;
  }
  // Record every ticked thing for the city that is now active (the server has just switched to it): the same steps for Update All Cities and Next City.
  async function recordCity(c) {
    const city = { id: c.id, name: c.name };
    await sleep(700);
    // the Castle page names the city, so it proves the server has switched; it is read even when Population is not ticked
    let castle = null;
    for (let k = 0; k < 4 && !castle; k++) {
      const got = await readPage('/Town/Castle', (b, t) => parseCastle(t));
      if (got && (!got.name || same(got.name, c.name))) castle = got; else await sleep(800);
    }
    if (!castle) { cFails++; return false; }
    const step = async (label, fn) => { try { if (await fn()) cDone++; else cFails++; } catch (e) { console.error('[Dashboard] ' + label + ' ' + c.name, e); cFails++; } };
    if (passOn.Castle) await step('Population', () => { const d = rd(KEY); d[c.id] = { name: c.name, pop: castle.pop, date: today() }; wr(KEY, d); return true; });
    if (passOn.Resources) await step('Resources', () => readPage('/Town/Resources', (b, t) => {
      const got = parseResources(t);
      if (!got || RES.some(k => !got[k] || (k !== 'Other' && got[k].balance == null))) return false;
      const d = rd(KEY2); d[c.id] = { name: c.name, date: today(), res: got }; wr(KEY2, d); return true;
    }));
    if (passOn.Production) await step('Production', () => readPage('/Town/Production', (b, t) => {
      if (t.length < 40 || !/production/i.test(t)) return false;
      const d = rd(KEY5); d[c.id] = { name: c.name, t: Date.now(), items: parseProduction(b) || [] }; wr(KEY5, d); return true;
    }));
    if (passOn['UnitProduction/8']) await step('Troops', () => readPage('/Town/UnitProduction/8', (b, t) => {
      if (t.length < 40) return false;
      const d = rd(KEY6); d[c.id] = { name: c.name, t: Date.now(), items: parseUnits(b) || [] }; wr(KEY6, d);
      const sv = parseSov(t); if (sv) { const e = rd(KEY16); e[c.id] = { name: c.name, t: Date.now(), u: sv }; wr(KEY16, e); }   // the same page also gives each unit's sov bonus
      return true;
    }));
    if (passOn.Taxation) await step('Tax', () => readPage('/Town/Taxation', (b, t) => {
      const got = parseTax(t);
      if (!got) return false;
      const d = rd(KEY15); d[c.id] = { name: c.name, t: Date.now(), d: got }; wr(KEY15, d); return true;
    }));
    if (passOn.Hubs && (!trCities().length || trCities().indexOf(String(c.id)) >= 0)) await step('Hub Traders', async () => {   // only a trader city is read: its hub pages give the traders This Town (user, 3 Dec)
      const doc0 = new DOMParser().parseFromString(await getPage('/Trade/HubInventory?HubId=0&Subtype=0'), 'text/html');
      const opts = [...doc0.querySelectorAll('select#HubId option')].filter(o => o.value !== '0');
      if (!opts.length) return false;
      const all = rd(KEYTC), mine = all[acctId()] || (all[acctId()] = {});
      for (const o of opts) {
        const doc = new DOMParser().parseFromString(await getPage('/Trade/HubInventory?HubId=' + o.value + '&Subtype=0'), 'text/html'), n = hubTradersOf(doc, 0);
        if (n != null) (mine[o.value] || (mine[o.value] = {}))[c.id] = { name: c.name, n };
        await sleep(300);
      }
      wr(KEYTC, all); return true;
    });
    if (passOn.Magic) await step('Magic', () => readPage('/Magic/Active', (b, t) => {
      const got = parseMagic(t, b);
      if (!got) return false;
      const d = rd(KEY18); d[c.id] = { name: c.name, t: Date.now(), runes: got.runes, geo: got.geo }; wr(KEY18, d); return true;
    }));
    if (passOn['UnitProduction/8']) await step('Military', () => readMil(city));
    if (passOn['UnitProduction/8']) await step('Movements', () => readMove(city));
    if (passOn['UnitProduction/8']) await step('Harvests', () => readHarv(city));
    if (passOn.Diplo) { await step('Diplo Prod', () => readDiploProd(city)); await step('Diplo Units', () => readDiploUnits(city)); await step('Diplo Moves', () => readDiploMove(city)); }
    if (passOn.Resources) await step('Stock', async () => { bSeen = ''; return waitFor(() => recStock(city), 8000, 600); });
    if (passOn.Castle) await step('Events', async () => { await sleep(500); return recEvents(city); });   // R/B is recorded with Population (user, 2 Dec): no box of its own
    if (passOn.Inventory && !stop) await step('Inventory', () => recInv(city));
    return true;
  }
  async function cycleFast() {
    if (busy) return;
    if (thisOff()) { offToast(); return; }
    const cities = dshCities();
    if (!cities.length) { toast('No cities found in the city menu.'); return; }
    if (!PASSES.some(p => passOn[p[0]])) { toast('Tick at least one thing to cycle.'); return; }
    busy = true; stop = false;
    const start = activeCity(), startHash = location.hash;
    cDone = 0; cFails = 0; cStart = Date.now();
    try {
      for (const c of cities) {
        if (stop) break;
        const city = { id: c.id, name: c.name };
        try {
          console.log('[Dashboard] fast: ' + c.name);
          setStatus((cities.indexOf(c) + 1) + ' of ' + cities.length);
          if (!(await switchTo(c))) { cFails++; if (cFails >= 3 && cDone === 0) { toast('Cities cannot be switched by this script; stopped. Open each city yourself instead.', 9000); stop = true; } continue; }
          if (!(await recordCity(c))) continue;
        } catch (e) { console.error('[Dashboard] fast ' + c.name, e); cFails++; }   // one city that goes wrong must not stop the others
      }
      if (passOn.Hubs && !stop) {   // the Trade Hubs item: the hubs' inventories are read once, after the cities (no city switch needed)
        const d0 = cDone, f0 = cFails;
        try { await updateHubs(true, true); } catch (e) { console.error('[Dashboard] hubs', e); cFails++; }
        cDone = d0 + Object.keys(hubData().hubs || {}).length; cFails = f0 + (cFails > f0 ? 1 : 0);   // one record per hub, not per page
      }
      if (!stop) {   // put the game back where it was
        if (start) await switchTo(start);
        if (startHash && location.hash !== startHash) location.hash = startHash;
      }
      toast((stop ? 'Update stopped: ' : 'Update finished: ') + cDone + ' records' + (cFails ? ', ' + cFails + ' not recorded' : '') + '.');
      if (!stop && typeof window.illyMailUpdate === 'function') window.illyMailUpdate();   // the Mail Search index is brought up to date here only (user, 4 Dec), in the background
    } finally { busy = false; status = ''; draw(true); }
  }

  // ---------- panel ----------
  const KS = ['Wood', 'Clay', 'Iron', 'Stone', 'Food', 'Mana', 'Research'];
  const VIEWS = { cr: 'Code Red', net: 'Net Balance /h', stock: 'Overview', out: 'Depletion Time', queue: 'T2 Gears', troops: 'Troops Prod', comm: 'Comm', mil: 'Troops Units', move: 'Troops Movements', harvest: 'H/T', rb: 'R/B', magic: 'Magic', dprod: 'Diplos Prod', dunits: 'Diplo Units', dmove: 'Diplo Movements', inv: 'Inventory' };
  let qTab = 'city';   // T2 Gears: 'city' (by city and building) or 'total' (each item added up)
  let qQ = '', qCity = 'all', qSort = 'time', qDir = 1;   // a building with less time remaining than the Production Warning (days) is listed under Running low
  // ================= INVENTORY RULES (user, 30 Nov): how the Inventory lists are typed and ordered. Add a rule here; nothing else needs to change. =================
  // The lists (City, Hub and Total tabs) show the rules from top to bottom; an item belongs to the first rule that names it. A rule has:
  //   type      the label shown in the Type column and used by the type filter
  //   items     exact item names, kept in the order written (plain goods are written alphabetical inside a group)
  //   crafted   names of the groups of the crafted list below (a whole group, such as 'Spears'); the groups are kept in the order written, each one alphabetical
  //   families  an item whose family (its last word, or the words before ' of ': Air Salt is a salt, Essence of Alacrity an essence; a final s is dropped) is listed here
  //   tabs      an item recorded in one of these tabs (0 Resources of a hub, 1 Weapons, 2 Armour, 3 Anatomies, 4 Minerals, 5 Herbs, 6 Other, 7 Mounts) that no rule names
  //   byFamily  true = the items of the rule are kept together by family (all salts, then all shards ...), then alphabetical
  // An item that no rule names comes last, typed by its tab (Anatomies, Minerals, Herbs ...), kept together by family.
  const INVENTORY_RULES = [
    { type: 'Basics', items: ['Gold', 'Wood', 'Clay', 'Iron', 'Stone', 'Food'] },
    { type: 'Weapons', items: ['Bow', 'Spear', 'Sword'] },
    { type: 'Armours', items: ['Chainmail', 'Leather Armour', 'Plate Armour'] },
    { type: 'Mounts', items: ['Horse', 'Saddle'] },
    { type: 'Other T2', items: ['Beer', 'Book', 'Livestock', 'Siege Block', 'Wine'], tabs: [0] },
    { type: 'Other', crafted: ['Magical'], families: ['salt', 'crystal', 'shard', 'essence'], tabs: [6], byFamily: true },
    { type: 'Weapons', crafted: ['Bows', 'Spears', 'Swords'] },
    { type: 'Armours', crafted: ['Chainmail', 'Leather Armour', 'Plate Armour'] },
    { type: 'Mounts', crafted: ['Mounts'] }
  ];
  // the crafted gear: the 313 names of the Category and Item columns of Crafting/Data/Illyriad_Crafted_Equipment.csv (a new crafted item needs a line here)
  const CRAFTED = {
    "Spears": ["Angon of the Aegis", "Arctic Spear", "Battle Spear", "Becs De Corbin", "Boar Spear", "Boreal Billhook", "Death's-Head Lance", "Defender's Spear", "Desert Pike", "Desert Spear", "Divine Verdict", "Dragon Spear", "Duelling Spear", "Ebony Spear", "Fang-Barbed Spear", "Fang-Tipped Spear", "Fiendish Lance", "Forester's Spear", "Glowing Brandistock", "Grim Spontoon", "Harpoon-Spear", "Helios Halberd", "Hill-Tribe Spear", "Iron-Banded Spear", "Jeweled Labrys", "Jungle Hunter's Spear", "Jungle Spear", "Light Spear", "Mancleaver", "Moonbeam Poleaxe", "Mooncrusher Poleaxe", "Moonshatter Brandistock", "Mountain Spear", "Naginata", "Obsidian-Tipped Spear", "Opulent Glaive", "Pike", "Plainsman's Spear", "Planson", "Radiant Bardiche", "Razor-Edged Spear", "Silversteel Spear", "Skyfall Brandistock", "Spear of the Asp", "Sunburst Halberd", "Torment of Kerberos", "Trident", "Venomstrike Spear", "War Scythe", "War Spear", "Wastelander Angon", "Winged Spear"],
    "Swords": ["Adventurer's Sword", "Bane of Kerberos", "Barbarian Sword", "Battle Sword", "Bone Handled Sword", "Bulwark Battle Edge", "Chitin-Crafted Shortsword", "Consecrated Scepter", "Dawnbreaker Greatsword", "Deathspike Rapier", "Deathwish Flail", "Decimation Mallet", "Dwarven Battle Axe", "Ebony-Hilt Sword", "Elven Sword", "Fang-Barbed Sword", "Flanged Mace", "Glowing Khopesh", "Goldstone Warhammer", "Greatsword of Dawn", "Greatsword of Dusk", "Jeweled Lightblade", "Light Sword", "Longsword", "Machete", "Moonshatter Khopesh", "Morningstar", "Mountain-Tribe's Sword", "Obsidian Blade", "Orc Marauder's Sword", "Orcish Sword", "Penumbral Falchion", "Possessed Falchion", "Razor-Edged Sword", "Reinforced Sword", "Resplendent Scepter", "Ridersbane Pick", "Sabre", "Scimitar", "Seaxe", "Serpent's Kiss", "Short Sword", "Silversteel Sword", "Skyfall Khopesh", "Soul-Forged Blade", "Spiked Flail", "Spiked Sword", "Titan Hammer", "Traditional Sword", "Twilight Greatsword", "Viper Estoc", "War Axe", "Yura Warmace"],
    "Bows": ["Arctic Bow", "Aurora Greatbow", "Blackout Greatbow", "Celestial Bow", "Chitin-Cored Bow", "Citadel Bow", "Cobrastrike Shortbow", "Composite Bow", "Dawnhunter Greatbow", "Death's Reach", "Desert Bow", "Ebony Bow", "Elven Spirit Bow", "Flatbow", "Gilded Longbow", "Glowing Marksman's Bow", "Hailstorm Bow", "Hand of the Heavens", "Heartpiercer", "Hellfire Recurve", "Hero's Bow", "High-Power Bow", "Hillsman's Bow", "Hunter of Kerberos", "Hunter's Bow", "Jungle Bow", "Leopard Gut Bow", "Light Bow", "Long-Draw Bow", "Mammoth Tusk Bow", "Marksman's Bow", "Moonshatter Marksman's Bow", "Mountain Bow", "Nightstalker Greatbow", "Ornate Shortbow", "Plains Bow", "Poacher's Bow", "Rapid-Draw Bow", "Reaper Longbow", "Rockpiercer Recurve Bow", "Siege Bow", "Skyfall Marksman's Bow", "Slayer's Shortbow", "Sniper's Bow", "Three-Wood Bow", "Viper Shortbow", "War Bow", "Wicked Bow", "Woodsman's Bow"],
    "Leather Armour": ["Animal-Scale Armour", "Astral Leather", "Cloth-Backed Leather", "Cobra's Hood", "Deathstalker Garb", "Desert Armour", "Extra Heavy Armour", "Extra Light Armour", "Forester's Armour", "Fur-Lined Armour", "Glowing Leather", "Hardened Leather", "Heavy Leather", "Hellborn Tunic", "Hide of Kerberos", "Highland Armour", "Light Leather", "Lionsmane Armour", "Midnight Armour", "Moonshatter Leather", "Ornamented Leather", "Ornate Tunic", "Over-Padded Armour", "Peerless Leather", "Plainsman's Armour", "Redoubt Leather", "Reinforced Leather", "Reinforced Tunic", "Righteous Embrace", "Sadist's Surcoat", "Skyfall Leather", "Snakeskin Tunic", "Splintmail", "Sun-Burnished Armour", "Tunic of Radiance", "Tunic of the Shrouded", "Upland Armour", "Ursine Leather", "Vanguard's Armour", "Warding Leather"],
    "Chainmail": ["Chainmail of Nightfall", "Chainmail of Warding", "Cloth-Backed Chainmail", "Darkheart Ringmail", "Daystrider Chainmail", "Deathgiver's Caress", "Demonscale Mail", "Desert Chainmail", "Double-Weave Chainmail", "Exalted Ringmail", "Extra Heavy Chainmail", "Extra Light Chainmail", "Fur-Lined Chainmail", "Glowing Chainmail", "Heavy Chain Armour", "Heirloom Brigadine", "Highland Chainmail", "Hillsman's Chainmail", "Jewel Encrusted Doublet", "Jungle Chainmail", "Light Chain Armour", "Mail of Impunity", "Master-Crafted Chainmail", "Moonrise Chainmail", "Moonshatter Chainmail", "Ouroboros Doublet", "Over-Padded Chainmail", "Peerless Lamellar", "Plainsman's Chainmail", "Reinforced Chainmail", "Sanctified Ringmail", "Scale of Kerberos", "Scintillating Chainmail", "Serpentscale Doublet", "Siege Brigandine", "Silversteel Chainmail", "Skyfall Chainmail", "Thick-Ring Chainmail", "Vanguard's Chainmail", "Woodsman's Chainmail"],
    "Plate Armour": ["Adorned Platemail", "Aegis of Virtue", "Ancient Pattern Armour", "Basilisk's Gaze", "Breastplate of Bedlam", "Brightwalker Full Plate", "Chain-Edged Platemail", "Deathadder Platemail", "Desert Platemail", "Dwarven Champion's", "Elysian Platemail", "Forester's Platemail", "Fur-Lined Platemail", "Gloom Ward Full Plate", "Glowing Platemail", "Heavy Platemail", "Highland Platemail", "Impenetrable Platemail", "Jungle Platemail", "Light Platemail", "Lunar Platemail", "Moonshatter Platemail", "Obsidian Platemail", "Pandemonium Plate", "Peerless Platemail", "Plainsman's Platemail", "Plate of Kerberos", "Platemail of the Void", "Reinforced Platemail", "Silversteel Platemail", "Skyfall Platemail", "Solar Platemail", "Spiked Platemail", "Thickened Platemail", "Titansbane Platemail", "Trophy Platemail", "Under-Padded Platemail", "Upland Platemail", "Vanguard's Platemail", "Warding Platemail"],
    "Mounts": ["Armored Charger", "Battlebred", "Demonheart Battle Mule", "Demonheart Battlebred", "Demonheart Thoroughbred", "Demonheart War Wolf", "Draught Horse", "Dwarven Battle Mule", "Elven Thoroughbred", "Heavy Warhorse", "Nimble Warhorse", "Riding Horse", "Steady Warhorse", "War Wolf"],
    "Magical": ["Essence of Alacrity", "Essence of Anima", "Essence of Brutality", "Essence of Daybreak", "Essence of Necrosis", "Essence of Protection", "Essence of Twilight", "Greater Mana Crystal", "Lesser Mana Crystal", "Mana Crystal", "Prestige Book", "Prestige Codex", "Prestige Page", "Prestige Parchment", "Prestige Scrap", "Prestige Scroll", "Prestige Tome", "Shard of Dawn", "Shard of Ferocity", "Shard of Fortitude", "Shard of Haste", "Shard of Life", "Shard of Nightfall", "Shard of Putrescence", "Skysplinter"]
  };
  const family = n => { const m = /^(.+?) of /i.exec(n), w = (m ? m[1] : n).trim().split(/\s+/); return w[w.length - 1].toLowerCase().replace(/s$/, ''); };
  const RULE_BY_NAME = {};   // lower-case item name -> { i: rule number, sub: place inside the rule }
  INVENTORY_RULES.forEach((r, i) => {
    (r.items || []).forEach((n, k) => { if (!(n.toLowerCase() in RULE_BY_NAME)) RULE_BY_NAME[n.toLowerCase()] = { i, sub: k }; });
    (r.crafted || []).forEach((g, k) => (CRAFTED[g] || []).forEach(n => { if (!(n.toLowerCase() in RULE_BY_NAME)) RULE_BY_NAME[n.toLowerCase()] = { i, sub: r.byFamily ? 500 : 100 + k }; }));
  });
  function ruleOf(n, c) {   // the rule of an item: { i, sub, r }
    const h = RULE_BY_NAME[n.toLowerCase()];
    if (h) return { i: h.i, sub: h.sub, r: INVENTORY_RULES[h.i] };
    const fam = family(n);
    let i = INVENTORY_RULES.findIndex(r => r.families && r.families.indexOf(fam) >= 0);
    if (i < 0) i = INVENTORY_RULES.findIndex(r => r.tabs && r.tabs.indexOf(c) >= 0);
    if (i >= 0) return { i, sub: 500, r: INVENTORY_RULES[i] };
    return { i: INVENTORY_RULES.length, sub: 500, r: { type: CAT[c] || 'Other', byFamily: true } };
  }
  // order of two items { n, c }: by rule, then by place in the rule, then (byFamily) by family, then by name
  function itemCmp(a, b) {
    const x = ruleOf(a.n, a.c), y = ruleOf(b.n, b.c);
    if (x.i !== y.i) return x.i - y.i;
    if (x.sub !== y.sub) return x.sub - y.sub;
    if (x.r.byFamily) { const fa = family(a.n), fb = family(b.n); if (fa !== fb) return fa.localeCompare(fb); }
    return a.n.localeCompare(b.n);
  }
  const itemType = (n, c) => ruleOf(n, c).r.type;
  const TYPE_LIST = INVENTORY_RULES.map(r => r.type).concat(['Anatomies', 'Minerals', 'Herbs']).filter((t, i, a) => a.indexOf(t) === i);
  const typeOk = (cat, n, c) => cat === 'all' || (cat === 'gear' ? ['Weapons', 'Armours', 'Mounts'].indexOf(itemType(n, c)) >= 0 : itemType(n, c) === cat);
  let invTab = 'city';   // Inventory view: 'city' (every city's items), 'hub' (the Trade Hubs' items) or 'total' (both added up)
  const invTabs = () => '<div><button data-it="city"' + (invTab === 'city' ? ' class="on"' : '') + '>City</button><button data-it="hub"' + (invTab === 'hub' ? ' class="on"' : '') + '>Hub</button><button data-it="total"' + (invTab === 'total' ? ' class="on"' : '') + '>Total</button>' + (invTab === 'hub' && !busy || typeof exportInventory === 'function' ? '<span style="float:right">' + (invTab === 'hub' && !busy ? '<button id="dsh-hubupd" class="on" title="Read every hub again">Update Hubs</button>' : '') + (typeof exportInventory === 'function' ? '<button id="dsh-expinv" title="Saves one Illy_Inventory_<city>.txt per city from the recorded inventories (the cities of the Inventory Accounts setting; the browser may ask to allow several downloads)">Export Inventory</button>' : '') + '</span>' : '') + '</div>';
  const wireInvTabs = body => body.querySelectorAll('button[data-it]').forEach(b => { b.onclick = () => { invTab = b.getAttribute('data-it'); draw(true); }; });
  // Export Inventory (user, 3 Dec): at the right of the City, Hub and Total line, green like the By City and Total buttons of Troops Units; its function exists in IIT Private and the standalone Dashboard only
  const wireExpInv = body => { const ei = body.querySelector('#dsh-expinv'); if (ei) ei.onclick = exportInventory; };
  let invCurOn = true, invOthOn = true;   // Inventory, Both Accounts: the two account tick boxes next to the search (user, 3 Dec, item 6)
  let invQ = '', invCat = 'all', invCity = 'all', invSort = 'cat', invDir = 1;
  const invOpen = new Set();
  let view = 'net', sortKey = 'name', sortDir = 1, minimised = false, lastHtml = '', lastFresh = 0;
  const dash = new Set();
  const css = `
  #dsh-panel{display:none;position:fixed;right:8px;top:80px;z-index:2147483646;width:430px;min-width:280px;min-height:120px;box-sizing:border-box !important;max-width:calc(100vw - 16px) !important;max-height:calc(100vh - 16px);overflow:auto;background-color:#060a12;background-image:radial-gradient(600px 300px at 80% -10%,#10223d,transparent 60%),linear-gradient(rgba(45,226,230,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(45,226,230,.045) 1px,transparent 1px);background-size:auto,36px 36px,36px 36px;border:1px solid #1c3350;border-radius:6px;padding:10px;box-shadow:0 0 18px rgba(45,226,230,.18),0 4px 14px rgba(0,0,0,.6);color:#d6e6f7;font:13px 'Segoe UI',Arial,sans-serif}
  #dsh-panel #dsh-head{display:flex;justify-content:space-between;align-items:flex-start}
  #dsh-panel #dsh-head button{margin:0 0 0 4px !important;padding:0 8px !important;font-size:16px !important;line-height:1.2 !important}
  #dsh-panel h3{margin:0 0 6px;font-size:14px;color:#2de2e6 !important;letter-spacing:.04em;text-shadow:0 0 14px rgba(45,226,230,.45);cursor:move}
  #dsh-panel button{margin:4px 8px 4px 0 !important;padding:3px 7px !important;min-width:0 !important;width:auto !important;height:auto !important;font-size:12px !important;line-height:1.3 !important;background:linear-gradient(180deg,#12304a,#0b1d31) !important;background-image:linear-gradient(180deg,#12304a,#0b1d31) !important;color:#2de2e6 !important;border:1px solid #1f4a6e !important;border-radius:4px !important;box-shadow:none !important;text-shadow:none !important;font-weight:600 !important;text-align:center !important;cursor:pointer}
  #dsh-panel button:hover{border-color:#2de2e6 !important;box-shadow:0 0 12px rgba(45,226,230,.35) !important;color:#fff !important}
  #dsh-panel button.on{border-color:#2de2e6 !important}
  #dsh-panel button.dsh-sub{color:#a6f4f6 !important;border-color:#2a6a8e !important}   /* the sub-tabs of Troops and Diplos: lighter, so the opened group shows */
  #dsh-panel button.dsh-sub.on{color:#fff !important;border-color:#2de2e6 !important}
  html body #dsh-panel #dsh-expinv{background:linear-gradient(180deg,#1f3a24,#12241a) !important;background-image:linear-gradient(180deg,#1f3a24,#12241a) !important;color:#b8e6b0 !important;border-color:#5f8f5a !important}   /* Export Inventory is green (Sage Mint) in every theme (user, 3 Dec) */
  html body #dsh-panel #dsh-expinv:hover{border-color:#b8e6b0 !important;box-shadow:0 0 10px rgba(184,230,176,.35) !important;color:#e4f7e0 !important}
  html body #dsh-panel #dsh-exppop{background:linear-gradient(180deg,#2b2b2b,#171717) !important;background-image:linear-gradient(180deg,#2b2b2b,#171717) !important;color:#c9c9c9 !important;border-color:#9a9a9a !important}   /* Export Pop is light gray in every theme (user, 3 Dec) */
  html body #dsh-panel #dsh-exppop:hover{border-color:#d0d0d0 !important;box-shadow:0 0 10px rgba(208,208,208,.3) !important;color:#e6e6e6 !important}
  #dsh-panel button.gold{background:linear-gradient(180deg,#3a3016,#241d0c) !important;background-image:linear-gradient(180deg,#3a3016,#241d0c) !important;color:#f0cf80 !important;border-color:#8a7a4a !important}
  #dsh-panel button.gold:hover{border-color:#f0cf80 !important;box-shadow:0 0 12px rgba(240,207,128,.4) !important;color:#fff !important}
  #dsh-panel button.gray{background:linear-gradient(180deg,#3a3a3b,#242425) !important;background-image:linear-gradient(180deg,#3a3a3b,#242425) !important;color:#b8b8b8 !important;border-color:#6a6a6a !important}
  #dsh-panel button.gray:hover{border-color:#d6d6d6 !important;box-shadow:0 0 10px rgba(214,214,214,.3) !important;color:#fff !important}
  #dsh-panel button.red{background:linear-gradient(180deg,#4a1220,#2e0b14) !important;background-image:linear-gradient(180deg,#4a1220,#2e0b14) !important;color:#ff5d73 !important;border-color:#8a2a3a !important}
  #dsh-panel button.red:hover{border-color:#ff5d73 !important;box-shadow:0 0 12px rgba(255,93,115,.4) !important;color:#fff !important}
  #dsh-panel button.red.on{border-color:#ff5d73 !important}
  #dsh-panel label{display:inline-flex;align-items:baseline;gap:4px;white-space:nowrap}
  #dsh-panel label input{flex:none;margin:0}
  #dsh-panel input[type=checkbox]{-webkit-appearance:none;appearance:none;width:13px;height:13px;margin:0;border:1px solid #2de2e6;border-radius:2px;background:#08111e;cursor:pointer;vertical-align:middle}
  #dsh-panel input[type=checkbox]:checked{background:#08111e url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M2 6.3l2.7 2.7L10 3.2' fill='none' stroke='%232de2e6' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/10px 10px no-repeat}
  #dsh-panel .dsh-stat{margin:4px 0;color:#eaf3ff !important}
  #dsh-panel .dsh-tag{font-size:11px;color:#7f95ad !important}
  #dsh-panel .dsh-go{cursor:pointer;text-decoration:underline dotted}
  #dsh-panel .dsh-go:hover{text-decoration:underline;filter:brightness(1.3)}
  #dsh-panel .dsh-act{font-size:15px;margin:2px 0 4px;color:#d6e6f7 !important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #dsh-panel .dsh-act b{font-weight:700;color:#fff !important}
  #dsh-panel .dsh-bad{font-weight:700;color:#ff5d73 !important}
  html[data-illy-theme="blue"] body #dsh-panel .dsh-set,html[data-illy-theme="blue"] body #dsh-panel .dsh-set label,html[data-illy-theme="blue"] body #dsh-panel .dsh-set div:not(.dsh-sw){color:#b8e3fb !important}   /* the text of the Settings page is baby blue in Retro Blue, not white (user, 3 Dec) */
  html body #dsh-panel .dsh-set .dsh-bad{color:#ff5d73 !important}   /* Warning Alerts is red in every theme and whatever the heading colour (user, 2 Dec) */
  #dsh-panel .dsh-full{color:#e5444f !important}
  #dsh-panel .dsh-old{opacity:.55}
  #dsh-panel .dsh-set{margin:4px 0 8px;padding:6px 8px;border:1px solid #2a4a6a;border-radius:4px;background:rgba(40,80,120,.18)}
  #dsh-panel .dsh-set b{display:block;margin-bottom:4px}
  #dsh-panel .dsh-set b{color:#2de2e6 !important;font-size:16px}
  #dsh-panel .dsh-set b.sub{font-size:14px;margin-bottom:2px}   /* Global and Dashboard: headings of a group of rows, smaller than Settings and UI, same colours */
  #dsh-panel .dsh-sw{display:inline-block;width:18px;height:18px;box-sizing:border-box;border:1px solid #777;border-radius:3px;cursor:pointer;margin:4px 6px 4px 1px;vertical-align:middle}
  #dsh-panel .dsh-sw.on{outline:2px solid #fff;outline-offset:1px}
  html body #dsh-panel[data-btnoff] button:not(.on):not(.gold):not(.gray):not(.red){color:var(--dsh-btnoff) !important;border-color:var(--dsh-btnoff) !important;background:linear-gradient(180deg,color-mix(in srgb,var(--dsh-btnoff) 16%,#000),color-mix(in srgb,var(--dsh-btnoff) 8%,#000)) !important;background-image:linear-gradient(180deg,color-mix(in srgb,var(--dsh-btnoff) 16%,#000),color-mix(in srgb,var(--dsh-btnoff) 8%,#000)) !important}
  html body #dsh-panel[data-btnoff] button.opt:not(.on){color:var(--dsh-btnoff) !important;border-color:var(--dsh-btnoff) !important;background:linear-gradient(180deg,color-mix(in srgb,var(--dsh-btnoff) 16%,#000),color-mix(in srgb,var(--dsh-btnoff) 8%,#000)) !important;background-image:linear-gradient(180deg,color-mix(in srgb,var(--dsh-btnoff) 16%,#000),color-mix(in srgb,var(--dsh-btnoff) 8%,#000)) !important}
  html body #dsh-panel[data-btn] button.opt.on{color:var(--dsh-btn) !important;border-color:var(--dsh-btn) !important;background:color-mix(in srgb, var(--dsh-btn) 22%, #000) !important;background-image:none !important;box-shadow:0 0 8px var(--dsh-btn) !important}
  html body #dsh-panel[data-btn] button.on:not(.gold):not(.gray):not(.red){border-color:var(--dsh-btn) !important}
  html body #dsh-panel[data-btn] button.on:not(.gold):not(.gray):not(.red){color:var(--dsh-btn) !important;background:color-mix(in srgb, var(--dsh-btn) 22%, #000) !important;background-image:none !important;box-shadow:0 0 8px var(--dsh-btn) !important}
  html body #dsh-panel[data-btnoff] button.dsh-sub:not(.on):not(.gold):not(.gray):not(.red){color:color-mix(in srgb, var(--dsh-btnoff) 70%, #fff) !important}
  html body #dsh-panel[data-btn] #dsh-curr{color:var(--dsh-btn) !important;border-color:var(--dsh-btn) !important;background:color-mix(in srgb, var(--dsh-btn) 18%, #000) !important;background-image:none !important}
  html body #dsh-panel[data-btn] #dsh-curr:hover{box-shadow:0 0 8px var(--dsh-btn) !important}
  html[data-illy-notes="off"] #dsh-panel .dsh-note{display:none !important}
  #dsh-panel .dsh-run{margin-left:10px;font-size:13px;color:#2de2e6 !important;font-weight:700;white-space:nowrap}
  html[data-illy-theme="gold"] #dsh-panel .dsh-run{color:#f0cf80 !important}
  html[data-illy-theme="hybrid"] #dsh-panel .dsh-run{color:#c9c9c9 !important}
  #dsh-panel .dsh-spin{display:inline-block;width:11px;height:11px;margin-right:6px;vertical-align:-1px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:dshspin .8s linear infinite}
  @keyframes dshspin{to{transform:rotate(360deg)}}
  #dsh-panel .dsh-list{scroll-snap-type:y proximity;scroll-padding-top:23px;max-height:62vh;overflow:auto;background:#08111e;border:1px solid #1c3350;border-radius:4px;margin-top:6px}
  #dsh-panel .dsh-bar{position:relative;height:16px;min-width:84px;background:#000;border-radius:2px}
  #dsh-panel .dsh-barf{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(#d4a84b,#b98a2e);box-shadow:0 0 6px rgba(212,168,75,.55);border-radius:2px}
  #dsh-panel .dsh-bar span{position:relative;display:block;line-height:16px;font-size:11px;color:#fff !important;text-shadow:0 0 3px #000,0 0 3px #000;text-align:center}
  #dsh-panel table{width:100%;border-collapse:collapse}
  #dsh-panel table.dsh-wrap td,#dsh-panel table.dsh-wrap th{white-space:normal;font-size:12px}   /* the diplo views: text wraps, so the panel can be narrow */
  #dsh-panel table.dsh-wrap .dsh-bar{min-width:64px}
  #dsh-panel td,#dsh-panel th{padding:3px 3px;border-bottom:1px solid #1c3350;color:#d6e6f7 !important;background:transparent !important;white-space:nowrap}
  #dsh-panel th{position:sticky;top:0;background:#0b1626 !important;color:#fff !important;font-size:12px;font-weight:700;cursor:pointer;text-align:center}
  #dsh-panel .dsh-list tr:not(:first-child):not(.h2){scroll-snap-align:start}   /* the list stops on a whole row under the sticky heading, so the heading never cuts the first line (user, 2 Dec) */
  #dsh-panel #dsh-maglist{scroll-snap-type:none;scroll-padding-top:0}   /* the Magic heading is two lines tall (Spell Type), so snapping to rows hid the first city (user, 3 Dec) */
  #dsh-panel th:first-child,#dsh-panel td:first-child{text-align:left}
  #dsh-panel th.l,#dsh-panel th[data-s="cat"]{text-align:left}
  #dsh-panel td.l{text-align:left !important}   /* the Queued columns and the text columns of the production views are left aligned (user, 2 Dec) */
  #dsh-panel td.dsh-city1{width:1%}
  #dsh-panel td.n.dsh-bad{color:#ff5d73 !important;font-weight:700}
  #dsh-panel td.n.dsh-full{color:#e5444f !important}
  #dsh-panel td.n{text-align:center;color:#eaf3ff !important}
  #dsh-panel tr.on td{background:transparent !important;color:#f0cf80 !important;font-weight:600}
  #dsh-panel tr.tot td{border-top:2px solid #1f4a6e;font-weight:700}
  #dsh-panel tr.dsh-city td{background:rgba(45,226,230,.22) !important;color:#fff !important}
  #dsh-panel tr.dsh-city td.dsh-bad{color:#ff8a99 !important}
  #dsh-panel tr.dsh-cityB td{background:transparent !important;color:#f0cf80 !important;font-weight:600}
  #dsh-panel tr.dsh-cityB td.dsh-bad{color:#ff8a99 !important}
  html[data-illy-theme="gold"] #dsh-panel{background-color:#050505;background-image:none;border-color:#8a7a4a;box-shadow:0 0 18px rgba(212,168,75,.18),0 4px 14px rgba(0,0,0,.6)}
  html[data-illy-theme="gold"] #dsh-panel h3{color:#f0cf80 !important;text-shadow:0 0 14px rgba(240,207,128,.45)}
  /* Hybrid BG (user, 2 Dec): cyan Dashboard with the gold headings of Black and Gold; the Dashboard Font Heading Color rule (illy-edge-style) comes later and wins */
  html[data-illy-theme="hybrid"] body #dsh-panel h3,html[data-illy-theme="hybrid"] body #dsh-panel .dsh-set b{color:#f0cf80 !important}
  html[data-illy-theme="hybrid"] body #dsh-panel h3{text-shadow:0 0 14px rgba(240,207,128,.45)}
  html[data-illy-theme="hybrid"] body #dsh-panel .dsh-act{color:#f0cf80 !important}
  html[data-illy-theme="hybrid"] body #dsh-panel .dsh-act b{color:#f0cf80 !important}
  html[data-illy-theme="gold"] #dsh-panel button{background:linear-gradient(180deg,#2b2b2b,#171717) !important;background-image:linear-gradient(180deg,#2b2b2b,#171717) !important;color:#c9c9c9 !important;border-color:#9a9a9a !important}
  html[data-illy-theme="gold"] #dsh-panel button.gold{background:linear-gradient(180deg,#3a3016,#241d0c) !important;background-image:linear-gradient(180deg,#3a3016,#241d0c) !important;color:#f0cf80 !important;border-color:#8a7a4a !important}
  html[data-illy-theme="gold"] #dsh-panel button:hover{border-color:#d0d0d0 !important;box-shadow:0 0 10px rgba(208,208,208,.3) !important;color:#e6e6e6 !important}
  html[data-illy-theme="gold"] #dsh-panel button.gold:hover{border-color:#f0cf80 !important;box-shadow:0 0 12px rgba(240,207,128,.4) !important;color:#fff !important}
  html[data-illy-theme="gold"] #dsh-panel button.on{border-color:#f0cf80 !important;box-shadow:0 0 8px rgba(240,207,128,.35) !important;color:#f0cf80 !important}
  html[data-illy-theme="gold"] #dsh-panel button.dsh-sub{color:#e8d9a8 !important;border-color:#b9a56a !important}
  html[data-illy-theme="gold"] #dsh-panel button.dsh-sub.on{color:#f6e7b8 !important;border-color:#f0cf80 !important;box-shadow:0 0 8px rgba(240,207,128,.35) !important}
  html[data-illy-theme="gold"] #dsh-panel #dsh-th-blue{background:linear-gradient(180deg,#12304a,#0b1d31) !important;background-image:linear-gradient(180deg,#12304a,#0b1d31) !important;color:#2de2e6 !important;border-color:#1f4a6e !important}
  html[data-illy-theme="gold"] #dsh-panel #dsh-th-blue:hover{border-color:#2de2e6 !important;box-shadow:0 0 12px rgba(45,226,230,.35) !important;color:#fff !important}
  html[data-illy-theme="gold"] #dsh-panel #dsh-th-hybrid{background:linear-gradient(180deg,#12304a,#0b1d31) !important;background-image:linear-gradient(180deg,#12304a,#0b1d31) !important;color:#2de2e6 !important;border-color:#1f4a6e !important}
  html[data-illy-theme="gold"] #dsh-panel #dsh-th-hybrid:hover{border-color:#2de2e6 !important;box-shadow:0 0 12px rgba(45,226,230,.35) !important;color:#fff !important}
  /* Hybrid BG (user, 2 Dec): cyan button, gold font, in every theme */
  html[data-illy-theme] body #dsh-panel #dsh-th-hybrid,html[data-illy-theme] body #dsh-panel #dsh-th-hybrid:hover,html[data-illy-theme] body #dsh-panel #dsh-th-hybrid.on{color:#f0cf80 !important}
  html[data-illy-theme="gold"] #dsh-panel button.gray{background:linear-gradient(180deg,#3a3a3b,#242425) !important;background-image:linear-gradient(180deg,#3a3a3b,#242425) !important;color:#b8b8b8 !important;border-color:#6a6a6a !important}
  html[data-illy-theme="gold"] #dsh-panel button.red{background:linear-gradient(180deg,#4a1220,#2e0b14) !important;background-image:linear-gradient(180deg,#4a1220,#2e0b14) !important;color:#ff5d73 !important;border-color:#8a2a3a !important}
  /* Hybrid BG buttons are light gray like Black and Gold, not cyan (user, 2 Dec) */
  html[data-illy-theme="hybrid"] #dsh-panel button{background:linear-gradient(180deg,#2b2b2b,#171717) !important;background-image:linear-gradient(180deg,#2b2b2b,#171717) !important;color:#c9c9c9 !important;border-color:#9a9a9a !important}
  html[data-illy-theme="hybrid"] #dsh-panel button.gold{background:linear-gradient(180deg,#3a3016,#241d0c) !important;background-image:linear-gradient(180deg,#3a3016,#241d0c) !important;color:#f0cf80 !important;border-color:#8a7a4a !important}
  html[data-illy-theme="hybrid"] #dsh-panel button:hover{border-color:#d0d0d0 !important;box-shadow:0 0 10px rgba(208,208,208,.3) !important;color:#e6e6e6 !important}
  html[data-illy-theme="hybrid"] #dsh-panel button.gold:hover{border-color:#f0cf80 !important;box-shadow:0 0 12px rgba(240,207,128,.4) !important;color:#fff !important}
  html[data-illy-theme="hybrid"] #dsh-panel button.on{border-color:#f0cf80 !important;box-shadow:0 0 8px rgba(240,207,128,.35) !important;color:#f0cf80 !important}
  html[data-illy-theme="hybrid"] #dsh-panel button.dsh-sub{color:#e8d9a8 !important;border-color:#b9a56a !important}
  html[data-illy-theme="hybrid"] #dsh-panel button.dsh-sub.on{color:#f6e7b8 !important;border-color:#f0cf80 !important;box-shadow:0 0 8px rgba(240,207,128,.35) !important}
  html[data-illy-theme="hybrid"] #dsh-panel button.gray{background:linear-gradient(180deg,#3a3a3b,#242425) !important;background-image:linear-gradient(180deg,#3a3a3b,#242425) !important;color:#b8b8b8 !important;border-color:#6a6a6a !important}
  html[data-illy-theme="hybrid"] #dsh-panel button.red{background:linear-gradient(180deg,#4a1220,#2e0b14) !important;background-image:linear-gradient(180deg,#4a1220,#2e0b14) !important;color:#ff5d73 !important;border-color:#8a2a3a !important}
  /* Hybrid BG: the Magic table text is white, the city heading rows keep the theme gold like the Military page, None stays red (user, 3 Dec) */
  html[data-illy-theme="hybrid"] #dsh-panel #dsh-maglist tr:not(.dsh-cityB) td{color:#fff !important}
  html[data-illy-theme="hybrid"] #dsh-panel #dsh-maglist td .dsh-bad{color:#ff8a99 !important}
  /* Hybrid BG: the By City and Total buttons of Troops Units are green (Sage Mint, #b8e6b0) (user, 2 Dec) */
  html[data-illy-theme="hybrid"] #dsh-panel button[data-mt]{background:linear-gradient(180deg,#1f3a24,#12241a) !important;background-image:linear-gradient(180deg,#1f3a24,#12241a) !important;color:#b8e6b0 !important;border-color:#5f8f5a !important}
  html[data-illy-theme="hybrid"] #dsh-panel button[data-mt]:hover{border-color:#b8e6b0 !important;box-shadow:0 0 10px rgba(184,230,176,.35) !important;color:#e4f7e0 !important}
  html[data-illy-theme="hybrid"] #dsh-panel button[data-mt].on{border-color:#b8e6b0 !important;box-shadow:0 0 8px rgba(184,230,176,.4) !important;color:#e4f7e0 !important}
  /* Hybrid BG: the Update check boxes and their label text are light gray (user, 2 Dec) */
  html[data-illy-theme="hybrid"] #dsh-panel .dsh-upd{color:#c9c9c9 !important}
  html[data-illy-theme="hybrid"] #dsh-panel input[type=checkbox]{border-color:#c9c9c9;background:#0a0a0a}
  html[data-illy-theme="hybrid"] #dsh-panel input[type=checkbox]:checked{background:#0a0a0a url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M2 6.3l2.7 2.7L10 3.2' fill='none' stroke='%23c9c9c9' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/10px 10px no-repeat}
  html[data-illy-theme="gold"] #dsh-panel #dsh-close{background:linear-gradient(180deg,#3a3016,#241d0c) !important;background-image:linear-gradient(180deg,#3a3016,#241d0c) !important;color:#f0cf80 !important;border-color:#8a7a4a !important}
  html[data-illy-theme="gold"] #dsh-panel #dsh-close:hover{border-color:#f0cf80 !important;box-shadow:0 0 12px rgba(240,207,128,.4) !important;color:#fff !important}
  html[data-illy-theme="gold"] #dsh-panel .dsh-stat{color:#efe7d0 !important}
  html[data-illy-theme="gold"] #dsh-panel .dsh-tag{color:#9a8a5a !important}
  html[data-illy-theme="gold"] #dsh-panel .dsh-act{color:#e8e0c8 !important}
  html[data-illy-theme="gold"] #dsh-panel .dsh-act b{color:#f0cf80 !important}
  html[data-illy-theme="gold"] #dsh-panel .dsh-set{border-color:#8a7a4a;background:rgba(212,168,75,.10)}
  html[data-illy-theme="gold"] #dsh-panel .dsh-set{color:#e8e0c8}
  html[data-illy-theme="gold"] #dsh-panel .dsh-set b{color:#f0cf80 !important}
  html[data-illy-theme="gold"] #dsh-panel .dsh-list{background:#0a0a0a;border-color:#3a3320}
  html[data-illy-theme="gold"] #dsh-panel td,html[data-illy-theme="gold"] #dsh-panel th{border-bottom-color:#3a3320;color:#e8e0c8 !important}
  html[data-illy-theme="gold"] #dsh-panel th{background:#141209 !important;color:#f0cf80 !important}
  html[data-illy-theme="gold"] #dsh-panel td.n{color:#efe7d0 !important}
  html[data-illy-theme="gold"] #dsh-panel tr.tot td{border-top-color:#8a7a4a}
  html[data-illy-theme="gold"] #dsh-panel tr.dsh-city td{background:rgba(212,168,75,.22) !important}
  html[data-illy-theme="gold"] #dsh-panel input:not([type=checkbox]),html[data-illy-theme="gold"] #dsh-panel select{background:#0a0a0a !important;border-color:#8a7a4a !important;color:#f0cf80 !important}
  html[data-illy-theme="gold"] #dsh-panel input[type=checkbox]{-webkit-appearance:none;appearance:none;width:13px;height:13px;margin:0;border:1px solid #d4a84b;border-radius:2px;background:#000;cursor:pointer;vertical-align:middle}
  html[data-illy-theme="gold"] #dsh-panel input[type=checkbox]:checked{background:#000 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M2 6.3l2.7 2.7L10 3.2' fill='none' stroke='%23f0cf80' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/10px 10px no-repeat}
  html[data-illy-theme="gold"] #dsh-panel td.dsh-bad,html[data-illy-theme="gold"] #dsh-panel span.dsh-bad,html[data-illy-theme="gold"] #dsh-panel .dsh-stat .dsh-bad{color:#ff5d73 !important;font-weight:700}   /* every red mark (an empty queue, a count, a negative number) stays red in Black and Gold */
  html[data-illy-theme="gold"] #dsh-panel td.n.dsh-bad{color:#ff5d73 !important;font-weight:700}   /* negative numbers stay red in Black and Gold (the cream cell colour of the theme was overriding them) */
  html[data-illy-theme="gold"] #dsh-panel td.n.dsh-full{color:#e5444f !important}
  #dsh-panel td.n.dsh-cr,html[data-illy-theme="gold"] #dsh-panel td.n.dsh-cr{color:#ff4d5e !important;font-weight:700}   /* the Code Red letters are red in every theme */
  `;
  const style = document.createElement('style');
  // Themes (user, 2 Dec): every Black and Gold rule above is copied once for each of Black and Gray, Green, Lavender, Pink and Peach, with the gold and tan colours given the hue of that theme at the same brightness (reds and blues stay), selector data-illy-theme="<key>".
  const THEME_TINTS = { gray: '#c9c9c9', green: '#b8e6b0', lavender: '#dccafd', pink: '#f2b8d0', peach: '#f2cfa6' };
  function themeCss(css) {
    const gy = (r, g, b) => (r >= g && g >= b && r - b >= 24) ? 0.3 * r + 0.59 * g + 0.11 * b : null;
    const lines = css.split('\n').filter(l => l.includes('data-illy-theme="gold"'));
    return '\n' + Object.keys(THEME_TINTS).map(k => {
      const t = [1, 3, 5].map(i => parseInt(THEME_TINTS[k].slice(i, i + 2), 16)), L = 0.3 * t[0] + 0.59 * t[1] + 0.11 * t[2];
      const B = (k === 'lavender') ? 1.6 : 1, tint = y => { if (y > 80) y *= B; return t.map(c => Math.round(y <= L ? c * y / L : c)); };   // Lavender Bliss: light text is lifted (user, 2 Dec: too dark)
      return lines.map(l => l.replace(/data-illy-theme="gold"/g, 'data-illy-theme="' + k + '"')
        .replace(/(#|%23)([0-9a-f]{6})(?![0-9a-f])/gi, (m, pre, h) => { const y = gy(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4), 16)); return y == null ? m : pre + tint(y).map(c => c.toString(16).padStart(2, '0')).join(''); })
        .replace(/rgba\((\d+),\s*(\d+),\s*(\d+),/g, (m, r, g, b) => { const y = gy(+r, +g, +b); return y == null ? m : 'rgba(' + tint(y).join(',') + ','; })).join('\n');
    }).join('\n');
  }
  // Each theme button of the Settings box shows its own colour in every theme, as Black and Gold shows gold and Retro Blue blue (user, 2 Dec): green, lavender, pink, peach and gray.
  const themeBtnCss = () => Object.keys(THEME_TINTS).map(k => { const c = THEME_TINTS[k], q = 'html body #dsh-panel #dsh-th-' + k;
    return q + '{background:linear-gradient(180deg,color-mix(in srgb,' + c + ' 24%,#000),color-mix(in srgb,' + c + ' 12%,#000)) !important;background-image:linear-gradient(180deg,color-mix(in srgb,' + c + ' 24%,#000),color-mix(in srgb,' + c + ' 12%,#000)) !important;color:' + c + ' !important;border-color:color-mix(in srgb,' + c + ' 55%,#000) !important}' +
      q + ':hover,' + q + '.on{border-color:' + c + ' !important;box-shadow:0 0 10px color-mix(in srgb,' + c + ' 35%,transparent) !important;color:' + c + ' !important}'; }).join('\n');
  // Retro Blue (user, 3 Dec): baby blue instead of cyan on the Dashboard, copied from the cyan rules of the base style sheet and scoped to the theme; only the Net Balance /h button stays cyan (text and edge, in every state).
  // The theme buttons keep their own rules (their selectors are more specific), so they are not changed (see the Themes row rule).
  // The prefix sits inside :where(), so the copies keep the specificity of the originals and the colour classes of the buttons (red, gold, gray, green) still win over them.
  const BQ = ':where(html[data-illy-theme="blue"]) ', NQ = 'html[data-illy-theme="blue"] body #dsh-panel button[data-v="net"]:not(.gold):not(.gray):not(.red):not(.dsh-x)';   // the four :not() lift it above the Inactive Button Color rule
  const blueCss = css.split('\n').filter(l => /^\s*#dsh-panel[^,]*\{/.test(l) && /2de2e6|45,226,230/i.test(l))
    .map(l => BQ + l.trim().replace(/#2de2e6/gi, '#b8e3fb').replace(/rgba\(45,226,230,/g, 'rgba(184,227,251,')).join('\n') +
    '\n' + NQ + '{color:#2de2e6 !important}' +
    '\n' + NQ + '.on,' + NQ + ':hover{border-color:#2de2e6 !important}' +
    '\n' + NQ + ':hover{box-shadow:0 0 12px rgba(45,226,230,.35) !important}\n';
  style.textContent = css + themeCss(css) + blueCss + Object.keys(THEME_TINTS).map(k => 'html[data-illy-theme="' + k + '"] #dsh-panel #dsh-th-gold{background:linear-gradient(180deg,#3a3016,#241d0c) !important;background-image:linear-gradient(180deg,#3a3016,#241d0c) !important;color:#f0cf80 !important;border-color:#8a7a4a !important}html[data-illy-theme="' + k + '"] #dsh-panel #dsh-th-gold:hover{border-color:#f0cf80 !important;box-shadow:0 0 12px rgba(240,207,128,.4) !important;color:#fff !important}').join('\n') + '\n' + themeBtnCss() + '\n' + ['blue', 'hybrid'].map(k => { const q = 'html body #dsh-panel #dsh-th-' + k, f = k === 'hybrid' ? '#f0cf80' : '#b8e3fb';
    return q + '{background:linear-gradient(180deg,#12304a,#0b1d31) !important;background-image:linear-gradient(180deg,#12304a,#0b1d31) !important;color:' + f + ' !important;border-color:#1f4a6e !important}' +
      q + ':hover,' + q + '.on{border-color:#2de2e6 !important;box-shadow:0 0 10px rgba(45,226,230,.35) !important;color:' + f + ' !important}'; }).join('\n');   // Retro Blue: cyan edge, baby blue font (user, 3 Dec; it was cyan); Hybrid BG: cyan button, gold font; in every theme (user, 2 Dec)
  document.head.appendChild(style);
  const panel = document.createElement('div');
  panel.id = 'dsh-panel';
  panel.innerHTML = '<div id="dsh-head"><h3 id="dsh-title">City Dashboard</h3><span><button id="dsh-gear" class="gold" title="Settings">&#9881;</button><button id="dsh-min" class="gray" title="Minimise or maximise">−</button><button id="dsh-close" class="red" title="Close">×</button></span></div><div id="dsh-body"></div>';
  document.body.appendChild(panel);
  function applyBtnColor() { const c = btnColor(), o = btnOff(); if (c) { panel.setAttribute('data-btn', '1'); panel.style.setProperty('--dsh-btn', c); } else { panel.removeAttribute('data-btn'); panel.style.removeProperty('--dsh-btn'); }
    if (o) { panel.setAttribute('data-btnoff', '1'); panel.style.setProperty('--dsh-btnoff', o); } else { panel.removeAttribute('data-btnoff'); panel.style.removeProperty('--dsh-btnoff'); } }
  // The panel can be resized by any edge or corner; the size is kept in the browser and put back when the panel is opened again after Minimise.
  let savedSize = null;
  try { savedSize = JSON.parse(localStorage.getItem(SIZE) || 'null'); } catch (e) { /* default size */ }
  const applySize = () => { if (savedSize && savedSize.w) { panel.style.width = savedSize.w + 'px'; if (savedSize.h) panel.style.height = savedSize.h + 'px'; } };
  applySize();
  // Resize from any edge or corner: eight thin strips sit on the panel's border (fixed position, outside the scrolling panel so that its scroll bar is not covered).
  const MINW = 280, MINH = 120;
  const hs = {};
  [['n', 'ns-resize'], ['s', 'ns-resize'], ['e', 'ew-resize'], ['w', 'ew-resize'], ['ne', 'nesw-resize'], ['nw', 'nwse-resize'], ['se', 'nwse-resize'], ['sw', 'nesw-resize']].forEach(([d, cur]) => {
    const h = document.createElement('div');
    h.style.cssText = 'position:fixed;z-index:2147483647;display:none;cursor:' + cur;
    document.body.appendChild(h);
    hs[d] = h;
    h.onmousedown = e => {
      e.preventDefault(); e.stopPropagation();
      const r0 = panel.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY;
      const move = ev => {
        let l = r0.left, t = r0.top, w = r0.width, hh = r0.height;
        const dx = ev.clientX - x0, dy = ev.clientY - y0;
        if (d.indexOf('e') >= 0) w = Math.max(MINW, Math.min(r0.width + dx, innerWidth - r0.left));
        if (d.indexOf('s') >= 0) hh = Math.max(MINH, Math.min(r0.height + dy, innerHeight - r0.top));
        if (d.indexOf('w') >= 0) { w = Math.max(MINW, Math.min(r0.width - dx, r0.right)); l = r0.right - w; }
        if (d.indexOf('n') >= 0) { hh = Math.max(MINH, Math.min(r0.height - dy, r0.bottom)); t = r0.bottom - hh; }
        panel.style.left = l + 'px'; panel.style.top = t + 'px'; panel.style.right = 'auto';
        panel.style.width = w + 'px';
        if (d.length > 1 || d === 'n' || d === 's') panel.style.height = hh + 'px';
        placeHandles();
      };
      const up = () => {
        document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up);
        const r = panel.getBoundingClientRect();
        savedSize = { w: Math.round(r.width), h: panel.style.height ? Math.round(r.height) : 0 };
        try { localStorage.setItem(SIZE, JSON.stringify(savedSize)); localStorage.setItem(POS, JSON.stringify({ x: r.left, y: r.top })); } catch (er) { /* not remembered */ }
      };
      document.addEventListener('mousemove', move); document.addEventListener('mouseup', up);
    };
  });
  function placeHandles() {
    const show = panel.style.display === 'block' && !minimised, r = panel.getBoundingClientRect(), T = 8, o = 5;
    const set = (d, l, t, w, h) => { const s = hs[d].style; s.display = show ? 'block' : 'none'; s.left = l + 'px'; s.top = t + 'px'; s.width = w + 'px'; s.height = h + 'px'; };
    set('n', r.left + T, r.top - o, r.width - 2 * T, T); set('s', r.left + T, r.bottom - T + o, r.width - 2 * T, T);
    set('w', r.left - o, r.top + T, T, r.height - 2 * T); set('e', r.right - T + o, r.top + T, T, r.height - 2 * T);
    set('nw', r.left - o, r.top - o, 2 * T, 2 * T); set('ne', r.right - 2 * T + o, r.top - o, 2 * T, 2 * T);
    set('sw', r.left - o, r.bottom - 2 * T + o, 2 * T, 2 * T); set('se', r.right - 2 * T + o, r.bottom - 2 * T + o, 2 * T, 2 * T);
  }
  setInterval(learnItems, 5000);
  setInterval(placeHandles, 250);   // follows the panel when it opens, closes, moves or changes height
  try { const p = JSON.parse(localStorage.getItem(POS) || 'null'); if (p) { panel.style.left = Math.max(0, Math.min(p.x, innerWidth - 120)) + 'px'; panel.style.top = Math.max(0, Math.min(p.y, innerHeight - 60)) + 'px'; panel.style.right = 'auto'; } } catch (e) { /* position not remembered */ }

  (function () {
    const h = panel.querySelector('#dsh-title');
    let sx, sy, ox, oy, on = false;
    h.onmousedown = e => { on = true; sx = e.clientX; sy = e.clientY; const r = panel.getBoundingClientRect(); ox = r.left; oy = r.top; e.preventDefault(); };
    document.addEventListener('mousemove', e => { if (!on) return; panel.style.left = (ox + e.clientX - sx) + 'px'; panel.style.top = (oy + e.clientY - sy) + 'px'; panel.style.right = 'auto'; });
    document.addEventListener('mouseup', () => { if (!on) return; on = false; const r = panel.getBoundingClientRect(); try { localStorage.setItem(POS, JSON.stringify({ x: r.left, y: r.top })); } catch (e) { /* ignore */ } });
  })();

  // Gold is shown in millions (23,912,879 reads 23.9M); the gold of the hubs is the Gold row of their Resources tab, the gold of the cities the stock bar of each city
  const hubGold = () => { const H = hubData().hubs || {}; return Object.keys(H).reduce((a, id) => a + ((H[id].items.Gold || {}).n || 0), 0); };
  const goldM = v => (v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : fmt(Math.round(v)));
  const SET = { warnDays: 1 };
  try { Object.assign(SET, JSON.parse(localStorage.getItem(SETKEY) || '{}')); } catch (e) { /* defaults */ }
  const warnDays = () => (SET.warnDays > 0 ? SET.warnDays : SET.warnHours > 0 ? SET.warnHours / 24 : 1);   // warnHours: a value saved by 0.9.0
  const warnHours = () => warnDays() * 24;
  // Overview red rule (user, 2 Dec): a basic (Food, Wood, Iron, Clay, Stone) is red in the Overview when its stock is under variable 1 (amount, default 100,000) AND it runs out in under variable 2 (days, default 2).
  const lowAmt = () => (SET.lowAmt >= 0 && SET.lowAmt != null ? SET.lowAmt : 100000);
  const lowDays = () => (SET.lowDays > 0 ? SET.lowDays : 2);
  let lowDraft = null;   // { a, d } while typing in the Settings box
  // Production Warning is one setting: it drives the red of Depletion Time, the Running Low list of T2 Gears and the red of Troops Prod.
  const saveWarn = v => { SET.warnDays = v; delete SET.warnHours; try { localStorage.setItem(SETKEY, JSON.stringify(SET)); } catch (e) { toast('Could not save (browser storage blocked).'); } };
  let settingsOpen = false, warnDraft = null;
  // Theme (user request, 2 Dec): 'blue' (default) or 'gold' (black and gold), shared with the Illy menu through localStorage illyTheme and the attribute data-illy-theme on <html>.
  const getTheme = () => { try { const t = localStorage.getItem('illyTheme'); return ['gold', 'gray', 'green', 'lavender', 'pink', 'peach', 'hybrid'].indexOf(t) >= 0 ? t : 'blue'; } catch (e) { return 'blue'; } };
  const applyTheme = () => document.documentElement.setAttribute('data-illy-theme', getTheme());
  // Choosing a theme also sets Button Color, Menu Border Color, PC Border Color and Progress Bar Color to that theme's colour (Retro Blue and Black and Gold: back to Theme, their own look); each can be changed afterwards (user, 2 Dec).
  const pageThemeOn = () => { try { return localStorage.getItem('illyThemePages') === '1'; } catch (e) { return false; } };   // the colour themes also recolour the game's own pages (read by UI.user.js at load)
  const setTheme = t => {
    const c = THEME_TINTS[t] || '';
    try { localStorage.setItem('illyTheme', t); ['illyBtnColor', 'illyEdgeColor', 'illyChatEdgeColor', 'illyBarColor'].forEach(k => localStorage.setItem(k, c)); localStorage.setItem('illyHeadColor', ''); localStorage.setItem('illyGHeadColor', ''); } catch (e) { toast('Could not save (browser storage blocked).'); }
    applyTheme(); applyBtnColor(); applyEdge(); applyBar(); applyHead(); applyGHead(); applyMItem(); document.dispatchEvent(new CustomEvent('illy-theme-changed'));
  };
  applyTheme();
  // Show Notes (user request, 2 Dec; off by default since 0.14.2, user 2 Dec): off hides the explanatory notes under each view here and, through localStorage illyShowNotes and the attribute data-illy-notes on <html>, the Notes tab, the map notes and the Note Color item of MapNotes.
  const notesOn = () => { try { return localStorage.getItem('illyShowNotes') === '1'; } catch (e) { return false; } };
  const anchorChatOn = () => { try { return localStorage.getItem('illyAnchorChat') === '1'; } catch (e) { return false; } };   // Anchor PC Box (read by UI.user.js: every whisper window goes into a Chat tab beside Friends)
  const applyNotes = () => { if (notesOn()) document.documentElement.removeAttribute('data-illy-notes'); else document.documentElement.setAttribute('data-illy-notes', 'off'); };
  // Button Color (user, 2 Dec): the plain buttons can take another light colour than the theme's (gold or cyan); '' = the theme's own. Kept as localStorage illyBtnColor.
  // City Grid Opens (user, 2 Dec): the page the game shows after a city is picked on the city grid (CityGrid reads illyGridGo): '' stays on the current page, trade = #/Trade/Orders, map = #/Town/Map, mil = #/Military.
  const hubDefault = () => { try { return localStorage.getItem('illyHubDefault') || ''; } catch (e) { return ''; } };   // Default Trade Hub (user, 2 Dec): #/Trade/HubOrders?HubId=<id>, used by the Illy menu line Trades, Default Hub (not by CityGrid since 3 Dec: City Grid Opens Trade is the city's own #/Trade/Orders)
  // The option buttons (City Grid Opens, Default Trade Hub) take the colour of the theme: the gold button style, which every colour theme tints; Retro Blue and Hybrid BG keep the plain cyan button.
  // Hybrid BG buttons follow Black and Gold: light gray, with the option buttons gold-tinted (user, 2 Dec)
  const optCls = () => { const t = getTheme(); return t === 'blue' ? '' : 'gold opt'; };
  const gridClose = () => { try { const n = parseInt(localStorage.getItem('illyGridClose'), 10); return n >= 1 && n <= 300 ? n : 5; } catch (e) { return 5; } };   // City Grid Autoclose: seconds before the city cards menu closes by itself (CityGrid reads illyGridClose; default 5)
  // Code Red letters on the City Grid cards (user, 3 Dec): Exclude Code Red hides them all; Exclude Categories hides the ticked letters (R, T, D, P, MR, MG)
  const crOff = () => { try { return localStorage.getItem('illyGridCROff') === '1'; } catch (e) { return false; } };
  const crRx = () => { try { return new Set(JSON.parse(localStorage.getItem('illyCRResEx') || '[]')); } catch (e) { return new Set(); } };   // resources left out of the R column of Code Red (user, 3 Dec), e.g. RP
  const crEx = () => { try { return new Set(JSON.parse(localStorage.getItem('illyGridCREx') || '[]')); } catch (e) { return new Set(); } };
  const gridXOn = () => { try { return localStorage.getItem('illyGridX') !== '0'; } catch (e) { return true; } };   // City Grid Close Button (user, 4 Dec): the × at the top right of the city cards menu, on by default (CityGrid reads illyGridX)
  const gridGo = () => { try { return localStorage.getItem('illyGridGo') || ''; } catch (e) { return ''; } };
  const BTN_COLORS = [['', 'Theme'], ['#c9c9c9', 'Light Gray'], ['#f2f2f2', 'White'], ['#b8e6b0', 'Sage Mint'], ['#a8e6e0', 'Light Aqua'], ['#dccafd', 'Lavender Bliss'], ['#f2b8d0', 'Cherry Blossom'], ['#f2cfa6', 'Sunset Glow'], ['#efe3a0', 'Pale Yellow']];
  // Gradient Color (user, 2 Dec): the high end of the Overview gradient and of the Gold column of Net Balance /h (low end stays near white); Theme = the theme's own colour; Red is offered too.
  const GRAD_COLORS = [['', 'Theme'], ['#ff5d73', 'Red'], ['#f0cf80', 'Gold'], ['#c9c9c9', 'Light Gray'], ['#f2f2f2', 'White'], ['#2de2e6', 'Cyan'], ['#b8e6b0', 'Sage Mint'], ['#dccafd', 'Lavender Bliss'], ['#f2b8d0', 'Cherry Blossom'], ['#f2cfa6', 'Sunset Glow']];
  const gradColor = () => { try { return localStorage.getItem('illyGradColor') || ''; } catch (e) { return ''; } };
  const setGradColor = c => { try { localStorage.setItem('illyGradColor', c); } catch (e) { toast('Could not save (browser storage blocked).'); } };
  const gradRGB = () => { const c = gradColor(); return /^#[0-9a-f]{6}$/i.test(c) ? [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16)) : null; };
  const btnColor = () => { try { return localStorage.getItem('illyBtnColor') || ''; } catch (e) { return ''; } };
  const setBtnColor = c => { try { localStorage.setItem('illyBtnColor', c); } catch (e) { toast('Could not save (browser storage blocked).'); } applyBtnColor(); };
  // Button Color Inactive (user, 2 Dec): the colour of buttons that are not selected; Light Gray until chosen ('' = Theme). illyBtnColor is the Active colour (selected buttons).
  const btnOff = () => { try { const v = localStorage.getItem('illyBtnOff'); return v === null ? '#c9c9c9' : v; } catch (e) { return '#c9c9c9'; } };
  const setBtnOff = c => { try { localStorage.setItem('illyBtnOff', c); } catch (e) { toast('Could not save (browser storage blocked).'); } applyBtnColor(); };
  // Tab Sub-Level colours (user, 2 Dec): one colour per level of tab, so a later level of tabs only needs its number added here and data-lvl="<n>" on its buttons.
  // Level 1 = Prod, Units, Movements (the sub-tabs of Troops and Diplos); Level 2 = By City and Total. Saved as illySub<n>Color; empty = Theme (the theme's own look).
  const SUB_LEVELS = [1, 2];
  const subLevelCss = () => SUB_LEVELS.map(n => { const q = 'html body #dsh-panel[data-sub' + n + '] button[data-lvl="' + n + '"].dsh-sub', v = 'var(--dsh-sub' + n + ')';
    return q + '{color:' + v + ' !important;border-color:color-mix(in srgb, ' + v + ' 55%, #000) !important}\n' + q + '.on{color:' + v + ' !important;border-color:' + v + ' !important;background:color-mix(in srgb, ' + v + ' 22%, #000) !important;background-image:none !important;box-shadow:0 0 8px ' + v + ' !important}'; }).join('\n');
  const subStyle = document.createElement('style'); subStyle.id = 'dsh-sublevels'; subStyle.textContent = subLevelCss(); document.head.appendChild(subStyle);
  const subColor = n => { try { return localStorage.getItem('illySub' + n + 'Color') || ''; } catch (e) { return ''; } };
  function applySubColors() { SUB_LEVELS.forEach(n => { const c = subColor(n); if (/^#[0-9a-f]{6}$/i.test(c)) { panel.setAttribute('data-sub' + n, '1'); panel.style.setProperty('--dsh-sub' + n, c); } else { panel.removeAttribute('data-sub' + n); panel.style.removeProperty('--dsh-sub' + n); } }); }
  const setSubColor = (n, c) => { try { localStorage.setItem('illySub' + n + 'Color', c); } catch (e) { toast('Could not save (browser storage blocked).'); } applySubColors(); };
  applySubColors();
  applyBtnColor();   // after btnColor exists (it is a const defined here, so calling it earlier stopped the whole script)
  // Border Color (user, 2 Dec): the frame of the Illy menu and its button, this Dashboard, the city cards (CityGrid), the Send panels (City Send, Hub Send), the map note pop-up (MapNotes) and the Check Distance window
  // takes one colour, and its glow the same colour at low strength; '' = each menu's own border. Kept as localStorage illyEdgeColor. One style sheet here names every frame by id, so the other scripts need no change.
  const EDGE_COLORS = [['', 'Theme'], ['#f0cf80', 'Gold'], ['#b9a56a', 'Pale Gold'], ['#8a7a4a', 'Dark Gold'], ['#c9c9c9', 'Light Gray'], ['#f2f2f2', 'White'], ['#2de2e6', 'Cyan'], ['#b8e6b0', 'Sage Mint'], ['#dccafd', 'Lavender Bliss'], ['#f2b8d0', 'Cherry Blossom'], ['#f2cfa6', 'Sunset Glow'], ['#b8e3fb', 'Baby Blue']];
  const edgeColor = () => { try { return localStorage.getItem('illyEdgeColor') || ''; } catch (e) { return ''; } };
  const chatEdgeColor = () => { try { return localStorage.getItem('illyChatEdgeColor') || ''; } catch (e) { return ''; } };   // whispers (user, 2 Dec): their own choice, kept as illyChatEdgeColor
  const glowOf = c => 'rgba(' + [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16)).join(',') + ',.3)';
  const applyEdge = () => {
    const root = document.documentElement;
    [[edgeColor(), 'data-illy-edge', '--illy-edge'], [chatEdgeColor(), 'data-illy-chat-edge', '--illy-chat-edge']].forEach(([c, at, v]) => {
      if (!/^#[0-9a-f]{6}$/i.test(c)) { root.removeAttribute(at); root.style.removeProperty(v); root.style.removeProperty(v + '-glow'); return; }
      root.setAttribute(at, '1'); root.style.setProperty(v, c); root.style.setProperty(v + '-glow', glowOf(c));
    });
  };
  const setEdgeColor = c => { try { localStorage.setItem('illyEdgeColor', c); } catch (e) { toast('Could not save (browser storage blocked).'); } applyEdge(); };
  const setChatEdgeColor = c => { try { localStorage.setItem('illyChatEdgeColor', c); } catch (e) { toast('Could not save (browser storage blocked).'); } applyEdge(); };
  (() => {
    if (document.getElementById('illy-edge-style')) return;
    const st = document.createElement('style'); st.id = 'illy-edge-style';
    const sel = ['#illy-menu-btn', '#illy-menu-list', '#dsh-panel', '#icg-panel', '#dbs-panel', '#dhs-panel', '.imn-pop', '#illy-checkdist'].map(x => 'html[data-illy-edge] ' + x).join(',');
    const wh = 'html[data-illy-chat-edge] body div.ui-dialog:has(span[id^="ui-dialog-title-whisper"])';
    st.textContent = sel + '{border-color:var(--illy-edge) !important;box-shadow:0 0 14px var(--illy-edge-glow),0 4px 14px rgba(0,0,0,.6) !important}\n' +
      wh + '{border-color:var(--illy-chat-edge) !important;box-shadow:0 0 10px var(--illy-chat-edge-glow) !important}\n' +
      'html[data-illy-bar] #dsh-panel .dsh-barf{background:linear-gradient(var(--illy-bar-hi),var(--illy-bar)) !important;box-shadow:0 0 6px var(--illy-bar-glow) !important}' + String.fromCharCode(10) +
      'html[data-illy-head] body #dsh-panel h3,html[data-illy-head] body #dsh-panel .dsh-set b{color:var(--illy-head) !important}' + String.fromCharCode(10) +
      'html[data-illy-head] body #dsh-panel h3{text-shadow:0 0 14px var(--illy-head-glow) !important}' + String.fromCharCode(10) +
      'html[data-illy-ghead] body :is(h1,h2,h3,h4):not(#dsh-panel *):not(.ui-accordion-header),html[data-illy-ghead] body :is(h1,h2,h3,h4):not(#dsh-panel *):not(.ui-accordion-header) a,html[data-illy-ghead][data-illy-theme] body #illy-menu-list .im-head,html[data-illy-ghead] body div.sideTab,html[data-illy-ghead] body div.headLinks b{color:var(--illy-ghead) !important}' + String.fromCharCode(10) +
      'html[data-illy-mitem] body #illy-menu-list .im-item.im-sub:not(.im-sel){color:var(--illy-mitem) !important;text-shadow:0 0 6px var(--illy-mitem-glow) !important}' + String.fromCharCode(10) +
      wh + ' > div.ui-dialog-titlebar,' + wh + ' span.icc-send,html[data-illy-chat-edge] #illy-chat-pane .icc-bar,html[data-illy-chat-edge] input.whisperSend:not(.short){border-color:var(--illy-chat-edge) !important}';
    (document.head || document.documentElement).appendChild(st);
  })();
  // Progress Bar Color (user, 2 Dec): the bars of the game (Next Events, Production, drawn by UI.user.js, which reads localStorage illyBarColor itself) and the Dashboard's own bars; '' = the gold.
  const barColor = () => { try { return localStorage.getItem('illyBarColor') || ''; } catch (e) { return ''; } };
  const applyBar = () => {
    const root = document.documentElement, c = barColor();
    if (!/^#[0-9a-f]{6}$/i.test(c)) { root.removeAttribute('data-illy-bar'); ['--illy-bar', '--illy-bar-hi', '--illy-bar-glow'].forEach(v => root.style.removeProperty(v)); return; }
    const rgb = [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16));
    root.setAttribute('data-illy-bar', '1'); root.style.setProperty('--illy-bar-hi', c);
    root.style.setProperty('--illy-bar', 'rgb(' + rgb.map(x => Math.round(x * 0.7)).join(',') + ')'); root.style.setProperty('--illy-bar-glow', 'rgba(' + rgb.join(',') + ',.55)');
  };
  const setBarColor = c => { try { localStorage.setItem('illyBarColor', c); } catch (e) { toast('Could not save (browser storage blocked).'); } applyBar(); };
  // Heading Color (user, 2 Dec): the City Dashboard title and the Settings and UI headings; '' = the theme colour. Rule in #illy-edge-style, with body in the selector so that it beats the theme rules.
  const headColor = () => { try { return localStorage.getItem('illyHeadColor') || ''; } catch (e) { return ''; } };
  const applyHead = () => {
    const root = document.documentElement, c = headColor();
    if (!/^#[0-9a-f]{6}$/i.test(c)) { root.removeAttribute('data-illy-head'); ['--illy-head', '--illy-head-glow'].forEach(v => root.style.removeProperty(v)); return; }
    root.setAttribute('data-illy-head', '1'); root.style.setProperty('--illy-head', c); root.style.setProperty('--illy-head-glow', glowOf(c));
  };
  const setHeadColor = c => { try { localStorage.setItem('illyHeadColor', c); } catch (e) { toast('Could not save (browser storage blocked).'); } applyHead(); };
  applyHead();
  // Font Heading Color, Global (user, 2 Dec): the headings of the game pages (h1 to h4 outside the Dashboard) and the group names of the Illy menu; '' = the theme.
  const gheadColor = () => { try { return localStorage.getItem('illyGHeadColor') || ''; } catch (e) { return ''; } };
  const applyGHead = () => {
    const root = document.documentElement, c = gheadColor();
    if (!/^#[0-9a-f]{6}$/i.test(c)) { root.removeAttribute('data-illy-ghead'); ['--illy-ghead', '--illy-ghead-glow'].forEach(v => root.style.removeProperty(v)); return; }
    root.setAttribute('data-illy-ghead', '1'); root.style.setProperty('--illy-ghead', c); root.style.setProperty('--illy-ghead-glow', glowOf(c));
  };
  const setGHeadColor = c => { try { localStorage.setItem('illyGHeadColor', c); } catch (e) { toast('Could not save (browser storage blocked).'); } applyGHead(); };
  applyGHead();
  // Menu Group Items Font Color (user, 3 Dec): the font colour of the entries under a group heading of the Illy menu (Default Hub, Population Recorder and so on; not the Select Trade Hub box); '' = the theme's own colour.
  const mitemColor = () => { try { return localStorage.getItem('illyMenuItemColor') || ''; } catch (e) { return ''; } };
  const applyMItem = () => {
    const root = document.documentElement, c = mitemColor();
    if (!/^#[0-9a-f]{6}$/i.test(c)) { root.removeAttribute('data-illy-mitem'); ['--illy-mitem', '--illy-mitem-glow'].forEach(v => root.style.removeProperty(v)); return; }
    root.setAttribute('data-illy-mitem', '1'); root.style.setProperty('--illy-mitem', c); root.style.setProperty('--illy-mitem-glow', glowOf(c));
  };
  // Matrix Color (user, 3 Dec): the colour of the Matrix rain behind the open Illy menu; '' = the theme's own (faint yellow, white in Fade to Black). IllyMenu reads localStorage illyMatrixColor and redraws on the event illy-rain-changed.
  const matrixColor = () => { try { return localStorage.getItem('illyMatrixColor') || ''; } catch (e) { return ''; } };
  const setMatrixColor = c => { try { localStorage.setItem('illyMatrixColor', c); } catch (e) { toast('Could not save (browser storage blocked).'); } document.dispatchEvent(new CustomEvent('illy-rain-changed')); };
  const setMItemColor = c => { try { localStorage.setItem('illyMenuItemColor', c); } catch (e) { toast('Could not save (browser storage blocked).'); } applyMItem(); };
  applyMItem();
  applyBar();
  applyEdge();
  const setNotes = on => { try { localStorage.setItem('illyShowNotes', on ? '1' : '0'); } catch (e) { toast('Could not save (browser storage blocked).'); } applyNotes(); };
  applyNotes();
  const hrs = h => { if (!isFinite(h)) return '∞'; if (h < 1) return '<1h'; if (h < 48) return Math.floor(h) + 'h'; return Math.floor(h / 24) + 'd ' + Math.floor(h % 24) + 'h'; };
  // value of one cell: { v: number|null, txt, cls }
  function cellOf(c, k, P, R, S) {
    const r = R[c.id] && R[c.id].res[k], s = S[c.id] && S[c.id].res[k];
    if (view === 'prod') return { v: r ? r.totalProd : null };
    if (view === 'net') return k === 'Gold' ? { v: s && s.inc != null ? s.inc : null, bad: s && s.inc != null && s.inc < 0 } : { v: r ? r.balance : null, bad: r && r.balance < 0 };   // Gold: the income under it in the top bar (user, 2 Dec)
    const stock = s ? s.stock : null;
    if (view === 'stock') {
      if (k === 'Gold') return { v: stock, txt: stock == null ? undefined : goldM(stock) };
      let low = false;
      if (['Food', 'Wood', 'Iron', 'Clay', 'Stone'].indexOf(k) >= 0 && stock != null && stock < lowAmt() && r && r.balance != null && r.balance < 0 && s) {
        const est = Math.max(0, stock + r.balance * (Date.now() - S[c.id].t) / 3600000);
        low = est / -r.balance < lowDays() * 24;
      }
      return { v: stock, bad: low };
    }
    // runs out: only a negative balance, estimated from the recorded stock and the hours since it was read. Gold has no line in the Resources page: its balance is the income shown under it in the top bar.
    const bal = k === 'Gold' ? (s && s.inc != null ? s.inc : null) : (r ? r.balance : null);
    if (!s || (k !== 'Gold' && !r) || stock == null || bal == null) return { v: null };
    if (bal >= 0) return { v: Infinity, txt: '∞' };
    const est = Math.max(0, stock + bal * (Date.now() - S[c.id].t) / 3600000);
    const h = est / -bal;
    return { v: h, txt: hrs(h), bad: h < warnHours() };
  }
  const settingsHtml = () => !settingsOpen ? '' : '<div class="dsh-set"><b>Settings</b>' + updateBoxes() +
    '<div style="margin-top:6px"><span class="dsh-bad">Warning Alerts:</span></div><div style="margin-top:4px">Basics Under <input type="number" id="dsh-lowamt" min="0" step="1000" value="' + (lowDraft ? esc(lowDraft.a) : lowAmt()) + '" style="width:84px;background:#08111e;color:#d6e6f7;border:1px solid #1f4a6e;border-radius:3px;padding:2px 4px"></div><div style="margin-top:4px">Depletion Time: <input type="number" id="dsh-lowdays" min="0.5" max="30" step="0.5" value="' + (lowDraft ? esc(lowDraft.d) : lowDays()) + '" style="width:54px;background:#08111e;color:#d6e6f7;border:1px solid #1f4a6e;border-radius:3px;padding:2px 4px"> Days <button id="dsh-lowsave">Save</button><button id="dsh-lowdef">Default</button></div>' +
    '<div style="margin-top:8px"><label>Production Warning (days) <input type="number" id="dsh-warn" min="1" max="30" step="1" value="' + (warnDraft != null ? esc(warnDraft) : Math.round(warnDays() * 100) / 100) + '" style="width:64px;background:#08111e;color:#d6e6f7;border:1px solid #1f4a6e;border-radius:3px;padding:2px 4px"></label> <button id="dsh-warnsave">Save</button><button id="dsh-warndef">Default (1)</button></div>' +
    '<div class="dsh-tag">In Depletion Time a resource turns red when it will run out in less than this many days. Now: ' + Math.round(warnDays() * 100) / 100 + '.</div>' +
    '<div style="margin-top:8px"><b>UI</b></div>' +
    '<div style="margin-top:10px"><b class="sub">Global</b></div>' +
    '<div style="margin-top:6px">Themes: <button id="dsh-th-blue" class="' + (getTheme() === 'blue' ? 'on' : '') + '">Retro Blue</button><button id="dsh-th-hybrid" class="' + (getTheme() === 'hybrid' ? 'on' : '') + '">Hybrid BG</button>' + [['gold', 'Black and Gold'], ['gray', 'Fade to Black'], ['green', 'Sage Mint'], ['lavender', 'Lavender Bliss'], ['pink', 'Cherry Blossom'], ['peach', 'Sunset Glow']].map(x => '<button id="dsh-th-' + x[0] + '" class="' + (x[0] === 'gold' ? 'gold' : 'gray') + (getTheme() === x[0] ? ' on' : '') + '">' + x[1] + '</button>').join('') + '</div>' +
    '<div style="margin-top:4px"><label><input type="checkbox" id="dsh-pagetheme"' + (pageThemeOn() ? ' checked' : '') + '> Apply Theme Everywhere</label></div>' +
    '<div style="margin-top:6px">Menu Border Color: ' + EDGE_COLORS.map(c => '<span class="dsh-sw' + (edgeColor() === c[0] ? ' on' : '') + '" data-ec="' + c[0] + '" title="' + c[1] + '" style="background:' + (c[0] || 'linear-gradient(135deg,#d4a84b 50%,#2de2e6 50%)') + '"></span>').join('') + '</div>' +
    '<div style="margin-top:6px">PC Border Color: ' + EDGE_COLORS.map(c => '<span class="dsh-sw' + (chatEdgeColor() === c[0] ? ' on' : '') + '" data-cc="' + c[0] + '" title="' + c[1] + '" style="background:' + (c[0] || 'linear-gradient(135deg,#d4a84b 50%,#2de2e6 50%)') + '"></span>').join('') + '</div>' +
    '<div style="margin-top:6px">Progress Bar Color: ' + EDGE_COLORS.map(c => '<span class="dsh-sw' + (barColor() === c[0] ? ' on' : '') + '" data-pb="' + c[0] + '" title="' + c[1] + '" style="background:' + (c[0] || 'linear-gradient(135deg,#d4a84b 50%,#2de2e6 50%)') + '"></span>').join('') + '</div>' +
    '<div style="margin-top:6px">Font Heading Color: ' + EDGE_COLORS.map(c => '<span class="dsh-sw' + (gheadColor() === c[0] ? ' on' : '') + '" data-gh="' + c[0] + '" title="' + c[1] + '" style="background:' + (c[0] || 'linear-gradient(135deg,#d4a84b 50%,#2de2e6 50%)') + '"></span>').join('') + '</div>' +
    '<div style="margin-top:6px">Menu Group Items Font Color: ' + EDGE_COLORS.map(c => '<span class="dsh-sw' + (mitemColor() === c[0] ? ' on' : '') + '" data-mi="' + c[0] + '" title="' + c[1] + '" style="background:' + (c[0] || 'linear-gradient(135deg,#d4a84b 50%,#2de2e6 50%)') + '"></span>').join('') + '</div>' +
    '<div style="margin-top:6px">Matrix Color: ' + EDGE_COLORS.concat([['#ffe27a', 'Pale Yellow'], ['#ff8a1a', 'Orange']]).map(c => '<span class="dsh-sw' + (matrixColor() === c[0] ? ' on' : '') + '" data-mx="' + c[0] + '" title="' + c[1] + '" style="background:' + (c[0] || 'linear-gradient(135deg,#d4a84b 50%,#2de2e6 50%)') + '"></span>').join('') + '</div>' +
    '<div style="margin-top:6px"><label><input type="checkbox" id="dsh-shownotes"' + (notesOn() ? ' checked' : '') + '> Show Notes</label></div>' +
    '<div style="margin-top:4px"><label><input type="checkbox" id="dsh-anchor"' + (anchorChatOn() ? ' checked' : '') + '> Anchor PC Box</label></div>' +
    '<div style="margin-top:6px">Default Trade Hub: ' + (Object.keys(hubData().hubs || {}).length ? [['', 'None']].concat(hubChoices().map(id => [id, hubLabel(hubData().hubs[id].name)]))   /* Default Trade Hub lists this account's hubs where it has at least 1 trader (user, 3 Dec); a hub recorded before the count was read stays listed until the next hub update */.map(x => '<button class="' + optCls() + (hubDefault() === x[0] ? ' on' : '') + '" data-hub="' + esc(x[0]) + '">' + esc(x[1]) + '</button>').join('') : '<span class="dsh-tag">Use Next City with Inventory ticked to list your hubs.</span>') + '</div>' +
    '<div style="margin-top:6px"><label><input type="checkbox" id="dsh-hubmenu"' + (hubMenuOff() ? ' checked' : '') + '> Do not show Select Trade Hub in the Illy menu</label></div>' +
    '<div style="margin-top:6px">City Grid Options</div>' +
    '<div style="margin-top:4px">Default Page: ' + [['', 'None'], ['trade', 'Trade'], ['map', 'City'], ['mil', 'Military']].map(x => '<button class="' + optCls() + (gridGo() === x[0] ? ' on' : '') + '" data-go="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>' +
    '<div style="margin-top:6px">Autoclose: <input type="number" id="dsh-gridclose" min="1" max="300" step="1" value="' + gridClose() + '" style="width:60px;background:#08111e;color:#eaf3ff;border:1px solid #1f4a6e;border-radius:4px;padding:3px"> seconds</div>' +
    '<div style="margin-top:6px"><label><input type="checkbox" id="dsh-gridx"' + (gridXOn() ? ' checked' : '') + '> Close Button</label></div>' +
    '<div class="dsh-tag dsh-upd" style="margin-top:6px;padding:8px 10px"><label><input type="checkbox" id="dsh-cro"' + (crOff() ? ' checked' : '') + '> Exclude <span class="dsh-bad" style="font-size:inherit">Code Red</span></label><div style="margin-top:8px">Exclude <span class="dsh-bad" style="font-size:inherit">Code Red</span> Categories:</div><div style="display:grid;grid-template-columns:repeat(2,auto);justify-content:start;gap:6px 22px;margin:6px 0 4px">' + CR_COLS.map(x => '<label title="' + x[1] + '"><input type="checkbox" data-crx="' + x[0] + '"' + (crEx().has(x[0]) ? ' checked' : '') + '> ' + ({ MR: 'Active Rune', MG: 'Active Geo' }[x[0]] || x[1]) + ' (' + x[0] + ')</label>').join('') + '</div><div style="margin-top:8px">Exclude <span class="dsh-bad" style="font-size:inherit">Code Red</span> Resources:</div><div style="display:grid;grid-template-columns:repeat(2,auto);justify-content:start;gap:6px 22px;margin:6px 0 4px">' + Object.keys(CR_RES).map(L => '<label><input type="checkbox" data-crr="' + L + '"' + (crRx().has(L) ? ' checked' : '') + '> ' + CR_RES[L] + ' (' + L + ')</label>').join('') + '</div></div>' +
    '<div style="margin-top:6px">Inventory Accounts: ' + [['this', 'This Account'], ['both', 'Both Accounts']].map(x => '<button class="' + optCls() + ((x[0] === 'both') === invBoth() ? ' on' : '') + '" data-is="' + x[0] + '" title="Both Accounts adds the cities and hub goods of every account recorded in this browser to the Inventory views">' + x[1] + '</button>').join('') + '</div>' +
    (invBoth() ? '<div class="dsh-tag" style="margin-top:4px">Note: an account is listed once you have logged into it and opened the City Dashboard. Do this for each account.</div>' : '') +
    (invBoth() && invAccts().length ? '<div class="dsh-tag dsh-upd" style="margin-top:4px;font-size:13px">Include these accounts:' + invAccts().map(a => '<div><label><input type="checkbox" style="margin-right:8px" data-ia="' + esc(a.id) + '"' + (invExcl().has(a.id) ? '' : ' checked') + '> ' + esc(a.label) + '</label></div>').join('') + '</div>' : '') +
    '<div class="dsh-tag dsh-upd" style="margin-top:4px;font-size:13px">Exclude these accounts:' + (acctList().map(a => '<div><label><input type="checkbox" style="margin-right:8px" data-ao="' + esc(a.id) + '"' + (acctOffSet().has(a.id) ? ' checked' : '') + '> ' + esc(a.label) + '</label></div>').join('') || '<div class="dsh-tag">No account is known yet.</div>') + '</div>' +
    '<div style="margin-top:10px"><b class="sub">Dashboard</b></div>' +
    '<div style="margin-top:6px">Menu Size: Width <input type="number" id="dsh-pw" min="' + MINW + '" max="4000" step="10" value="' + Math.round(panel.getBoundingClientRect().width) + '" style="width:64px;background:#08111e;color:#eaf3ff;border:1px solid #1f4a6e;border-radius:4px;padding:3px"> px Height <input type="number" id="dsh-ph" min="' + MINH + '" max="4000" step="10" value="' + Math.round(panel.getBoundingClientRect().height) + '" style="width:64px;background:#08111e;color:#eaf3ff;border:1px solid #1f4a6e;border-radius:4px;padding:3px"> px <button class="' + optCls() + '" id="dsh-psz" title="Back to the automatic size">Reset</button></div>' +

    '<div style="margin-top:6px">Font Heading Color: ' + EDGE_COLORS.map(c => '<span class="dsh-sw' + (headColor() === c[0] ? ' on' : '') + '" data-hc="' + c[0] + '" title="' + c[1] + '" style="background:' + (c[0] || 'linear-gradient(135deg,#d4a84b 50%,#2de2e6 50%)') + '"></span>').join('') + '</div>' +
    '<div style="margin-top:6px">Button Color (Inactive): ' + BTN_COLORS.map(c => '<span class="dsh-sw' + (btnOff() === c[0] ? ' on' : '') + '" data-bo="' + c[0] + '" title="' + c[1] + '" style="background:' + (c[0] || 'linear-gradient(135deg,#d4a84b 50%,#2de2e6 50%)') + '"></span>').join('') + '</div>' +
    '<div style="margin-top:6px">Button Color (Active): ' + BTN_COLORS.map(c => '<span class="dsh-sw' + (btnColor() === c[0] ? ' on' : '') + '" data-bc="' + c[0] + '" title="' + c[1] + '" style="background:' + (c[0] || 'linear-gradient(135deg,#d4a84b 50%,#2de2e6 50%)') + '"></span>').join('') + '</div>' +
    SUB_LEVELS.map(n => '<div style="margin-top:6px">Tab Sub-Level ' + n + ': ' + EDGE_COLORS.map(c => '<span class="dsh-sw' + (subColor(n) === c[0] ? ' on' : '') + '" data-s' + n + '="' + c[0] + '" title="' + c[1] + '" style="background:' + (c[0] || 'linear-gradient(135deg,#d4a84b 50%,#2de2e6 50%)') + '"></span>').join('') + '</div>').join('') +
    '<div style="margin-top:6px">Gradient Color: ' + GRAD_COLORS.map(c => '<span class="dsh-sw' + (gradColor() === c[0] ? ' on' : '') + '" data-gr="' + c[0] + '" title="' + c[1] + '" style="background:' + (c[0] || 'linear-gradient(135deg,#d4a84b 50%,#2de2e6 50%)') + '"></span>').join('') + '</div>' +
    '</div>';
  // Troops and Diplos are one button each on line 3 (user, 2 Dec), with the sub-tabs Prod, Units and Movements on a line of their own under them; each button opens the sub-tab last used.
  const SUB = { T: ['troops', 'mil', 'move'], D: ['dprod', 'dunits', 'dmove'] }, SUBLAB = ['Prod', 'Units', 'Movements'];
  let subT = 'troops', subD = 'dprod';
  const subGroup = () => SUB.T.indexOf(view) >= 0 ? 'T' : SUB.D.indexOf(view) >= 0 ? 'D' : null;
  const grpBtns = () => { if (SUB.T.indexOf(view) >= 0) subT = view; if (SUB.D.indexOf(view) >= 0) subD = view; const g = subGroup(); return '<button data-v="' + subT + '" class="' + (g === 'T' ? 'on' : '') + '">Troops</button><button data-v="' + subD + '" class="' + (g === 'D' ? 'on' : '') + '">Diplos</button>'; };
  // In Troops Units the By City and Total buttons sit on the same row as Prod, Units and Movements, at its right end (user, 2 Dec: they were read as a separate group on a line of their own).
  const milTabs = () => view === 'mil' ? '<span style="float:right"><button data-mt="city" data-lvl="2" class="dsh-sub' + (milTab === 'city' ? ' on' : '') + '">By City</button><button data-mt="total" data-lvl="2" class="dsh-sub' + (milTab === 'total' ? ' on' : '') + '">Total</button></span>' : '';
  const subRow = () => { const g = subGroup(); return g ? milTabs() + SUB[g].map((k, i) => '<button data-v="' + k + '" data-lvl="1" class="dsh-sub' + (view === k ? ' on' : '') + '">' + SUBLAB[i] + '</button>').join('') : ''; };
  // The city name line also carries the update progress (user, 2 Dec, item 3): a turning wheel and a short count on the same line, so nothing above the tables moves when an update starts or ends.
  const actLine = () => { const a = activeCity(); return '<div class="dsh-act">' + (busy ? '' : '<button id="dsh-curr" class="' + optCls() + '" style="float:right;margin:0 0 0 6px" title="Records the ticked items for the open city, with no switch">Update Records</button>') + 'Active City: <b>' + (a ? esc(a.name) : 'not detected') + '</b>' + (busy ? ' <span class="dsh-run"><span class="dsh-spin"></span>' + (status ? esc(status) + ' &middot; ' : '') + cDone + ' ok' + (cFails ? ', ' + cFails + ' failed' : '') + ' &middot; ' + Math.floor((Date.now() - cStart) / 60000) + ':' + String(Math.floor((Date.now() - cStart) / 1000) % 60).padStart(2, '0') + '</span>' : '') + '</div>'; };
  // The Update tick boxes are on the Settings page again (user, 3 Dec; complaint 4 of v1.1.12); the buttons that run an update stay on the City Dashboard.
  const updateBoxes = () => '<div class="dsh-tag dsh-upd" style="margin-top:6px"><b style="font-size:14px">Update:</b><div style="display:grid;grid-template-columns:repeat(4,auto);justify-content:start;gap:2px 14px;margin:2px 0 4px"><label title="Tick or untick every item"><input type="checkbox" id="dsh-p-all"' + (PASSES.every(p => passOn[p[0]]) ? ' checked' : '') + '> All</label>' + PASSES.map(p => '<label><input type="checkbox" id="dsh-p-' + p[0].replace(/\W/g, '') + '" data-p="' + p[0] + '"' + (passOn[p[0]] ? ' checked' : '') + '> ' + p[1] + '</label>').join('') + '</div><button id="dsh-p-none" title="Untick every item">Unselect All</button></div>';
  const toolbar = (extra) => (thisOff() ? '<div class="dsh-tag dsh-bad" style="margin:4px 0">This account is excluded: no cities are shown or updated (Settings, Excluded Accounts).</div>' : '') + actLine() +
    (b => '<div style="margin-top:4px">' + b(['stock', 'net', 'out', 'cr']) + '</div><div>' + b(['harvest', 'inv', 'queue']) + (typeof exportPop === 'function' ? '<span style="float:right"><button id="dsh-exppop" title="Saves Illy_Populations.txt: each recorded city with its population and date, and the total (the same file as the Population Recorder)">Export Pop</button></span>' : '') + '</div><div>' + grpBtns() + b(['rb', 'magic'].concat(window.illyComm ? ['comm'] : [])) + (subRow() ? '</div><div>' + subRow() : '') + '</div>' + (extra || '') + '<div>')(ks => ks.map(k => '<button data-v="' + k + '" class="' + (k === 'out' || k === 'cr' ? 'red' : '') + (view === k ? ' on' : '') + '">' + VIEWS[k] + '</button>').join('')) +
    '' + (busy ? (single ? '' : '<button id="dsh-stop">Stop</button>') : '') +
    '<button id="dsh-prev" class="gold">← Prev City</button><button id="dsh-next" class="gold">Next City →</button>' +
    '</div>';
  // Settings page (user, 2 Dec, item 7): the gear and the Illy menu gear replace the panel's content with the settings, so the tab menu and the tables never move; Back returns to the view. The Update tick boxes stay on the City Dashboard itself (user, 2 Dec).
  const redrawAll = () => { lastHtml = ''; draw(true); };
  function drawSettingsPage(force) {
    const body = panel.querySelector('#dsh-body');
    const html = '<div class="dsh-act"><button id="dsh-setback" class="gold">← Back</button> <b>Dashboard Settings</b></div>' + settingsHtml();
    if (html === lastHtml && !force) return;
    lastHtml = html;
    const pt = panel.scrollTop;
    body.innerHTML = html;
    panel.scrollTop = pt;
    const bk = body.querySelector('#dsh-setback'); if (bk) bk.onclick = () => { settingsOpen = false; warnDraft = null; lowDraft = null; redrawAll(); };
    wireBar(body);
  }
  function wireBar(body) {
    body.querySelectorAll('button[data-v]').forEach(b => { b.onclick = () => { view = b.getAttribute('data-v'); if (sortKey !== 'name' && sortKey !== 'pop' && (view === 'stock' || view === 'out') && sortKey === 'Mana' || (view === 'stock' && sortKey === 'Research')) sortKey = 'name'; if (view === 'stock') { sortKey = 'Food'; sortDir = 1; } if (view === 'out') { sortKey = 'Research'; sortDir = 1; } draw(true); }; });
    const cy = body.querySelector('#dsh-cycle'); if (cy) cy.onclick = () => { cycleFast(); };
    const ep = body.querySelector('#dsh-exppop'); if (ep) ep.onclick = exportPop;   // Export Pop, at the right of the H/T, Inventory and T2 Gears line of the tab menu
    const wi = body.querySelector('#dsh-warn'); if (wi) wi.oninput = () => { warnDraft = wi.value; };
    const setWarn = v => { saveWarn(v); warnDraft = null; lastHtml = ''; draw(true); };
    const ws = body.querySelector('#dsh-warnsave'); if (ws) ws.onclick = () => { const v = Math.round(+(wi && wi.value)); if (!(v >= 1 && v <= 30)) { toast('Enter a whole number of days from 1 to 30.'); return; } setWarn(v); };
    const wd = body.querySelector('#dsh-warndef'); if (wd) wd.onclick = () => setWarn(1);
    const la = body.querySelector('#dsh-lowamt'), ld = body.querySelector('#dsh-lowdays');
    const draftLow = () => { lowDraft = { a: la ? la.value : '', d: ld ? ld.value : '' }; };
    if (la) la.oninput = draftLow; if (ld) ld.oninput = draftLow;
    const setLow = (a, d) => { SET.lowAmt = a; SET.lowDays = d; lowDraft = null; try { localStorage.setItem(SETKEY, JSON.stringify(SET)); } catch (e) { toast('Could not save (browser storage blocked).'); } lastHtml = ''; draw(true); };
    const ls = body.querySelector('#dsh-lowsave'); if (ls) ls.onclick = () => { const a = Math.round(+(la && la.value)), d = +(ld && ld.value); if (!(a >= 0 && a <= 1e9) || !(d > 0 && d <= 30)) { toast('Enter an amount from 0 and a number of days above 0 up to 30.'); return; } setLow(a, d); };
    body.querySelectorAll('button[data-hub]').forEach(el => { el.onclick = () => { try { localStorage.setItem('illyHubDefault', el.getAttribute('data-hub')); } catch (e) { toast('Could not save (browser storage blocked).'); } lastHtml = ''; draw(true); }; });
    body.querySelectorAll('input[data-crr]').forEach(el => { el.onchange = () => { const ex = crRx(); if (el.checked) ex.add(el.getAttribute('data-crr')); else ex.delete(el.getAttribute('data-crr')); try { localStorage.setItem('illyCRResEx', JSON.stringify([...ex])); } catch (e) { toast('Could not save (browser storage blocked).'); } }; });
    const hbm = body.querySelector('#dsh-hubmenu'); if (hbm) hbm.onchange = () => { try { localStorage.setItem('illyHubMenuOff', hbm.checked ? '1' : '0'); } catch (e) { toast('Could not save (browser storage blocked).'); } };
    const cro = body.querySelector('#dsh-cro'); if (cro) cro.onchange = () => { try { localStorage.setItem('illyGridCROff', cro.checked ? '1' : '0'); } catch (e) { toast('Could not save (browser storage blocked).'); } };
    body.querySelectorAll('input[data-crx]').forEach(el => { el.onchange = () => { const ex = crEx(); if (el.checked) ex.add(el.getAttribute('data-crx')); else ex.delete(el.getAttribute('data-crx')); try { localStorage.setItem('illyGridCREx', JSON.stringify([...ex])); } catch (e) { toast('Could not save (browser storage blocked).'); } }; });
    body.querySelectorAll('input[data-ao]').forEach(el => { el.onchange = () => { const ex = acctOffSet(); if (el.checked) ex.add(el.getAttribute('data-ao')); else ex.delete(el.getAttribute('data-ao')); try { localStorage.setItem('illyAcctOff', JSON.stringify([...ex])); } catch (e) { toast('Could not save (browser storage blocked).'); } lastHtml = ''; draw(true); }; });
    body.querySelectorAll('input[data-ia]').forEach(el => { el.onchange = () => { const ex = invExcl(); if (el.checked) ex.delete(el.getAttribute('data-ia')); else ex.add(el.getAttribute('data-ia')); try { localStorage.setItem('illyInvExclude', JSON.stringify([...ex])); } catch (e) { toast('Could not save (browser storage blocked).'); } lastHtml = ''; draw(true); }; });
    const pw = body.querySelector('#dsh-pw'), ph = body.querySelector('#dsh-ph');   // Menu Size (user, 3 Dec): the width and height of the panel in pixels, the same size that dragging an edge sets
    const setPanelSize = () => {
      const w = Math.max(MINW, Math.min(Math.round(+pw.value) || MINW, innerWidth)), hh = Math.max(MINH, Math.min(Math.round(+ph.value) || MINH, innerHeight));
      const r = panel.getBoundingClientRect();
      panel.style.width = w + 'px'; panel.style.height = hh + 'px';
      if (r.left + w > innerWidth) panel.style.left = Math.max(0, innerWidth - w) + 'px';
      if (r.top + hh > innerHeight) panel.style.top = Math.max(0, innerHeight - hh) + 'px';
      pw.value = w; ph.value = hh;
      savedSize = { w, h: hh };
      try { localStorage.setItem(SIZE, JSON.stringify(savedSize)); } catch (er) { toast('Could not save (browser storage blocked).'); }
      placeHandles();
    };
    if (pw) pw.onchange = setPanelSize; if (ph) ph.onchange = setPanelSize;
    const psz = body.querySelector('#dsh-psz'); if (psz) psz.onclick = () => { savedSize = null; try { localStorage.removeItem(SIZE); } catch (er) { /* ignore */ } panel.style.width = ''; panel.style.height = ''; placeHandles(); lastHtml = ''; draw(true); };
    const gx = body.querySelector('#dsh-gridx'); if (gx) gx.onchange = () => { try { localStorage.setItem('illyGridX', gx.checked ? '1' : '0'); } catch (e) { toast('Could not save (browser storage blocked).'); } };
    const gc = body.querySelector('#dsh-gridclose'); if (gc) gc.onchange = () => { const n = parseInt(gc.value, 10); try { localStorage.setItem('illyGridClose', String(n >= 1 && n <= 300 ? n : 5)); } catch (e) { toast('Could not save (browser storage blocked).'); } gc.value = gridClose(); };


    body.querySelectorAll('button[data-is]').forEach(el => { el.onclick = () => { try { localStorage.setItem('illyInvScope', el.getAttribute('data-is')); } catch (e) { toast('Could not save (browser storage blocked).'); } lastHtml = ''; draw(true); }; });
    body.querySelectorAll('button[data-go]').forEach(el => { el.onclick = () => { try { localStorage.setItem('illyGridGo', el.getAttribute('data-go')); } catch (e) { toast('Could not save (browser storage blocked).'); } lastHtml = ''; draw(true); }; });
    SUB_LEVELS.forEach(n => body.querySelectorAll('.dsh-sw[data-s' + n + ']').forEach(el => { el.onclick = () => { setSubColor(n, el.getAttribute('data-s' + n)); lastHtml = ''; draw(true); }; }));
    body.querySelectorAll('.dsh-sw[data-bo]').forEach(el => { el.onclick = () => { setBtnOff(el.getAttribute('data-bo')); lastHtml = ''; draw(true); }; });
    body.querySelectorAll('.dsh-sw[data-bc]').forEach(el => { el.onclick = () => { setBtnColor(el.getAttribute('data-bc')); lastHtml = ''; draw(true); }; });
    const pgt = body.querySelector('#dsh-pagetheme'); if (pgt) pgt.onchange = () => { try { localStorage.setItem('illyThemePages', pgt.checked ? '1' : '0'); } catch (e) { toast('Could not save (browser storage blocked).'); return; } document.dispatchEvent(new CustomEvent('illy-theme-changed')); };
    body.querySelectorAll('.dsh-sw[data-gr]').forEach(el => { el.onclick = () => { setGradColor(el.getAttribute('data-gr')); lastHtml = ''; draw(true); }; });
    body.querySelectorAll('.dsh-sw[data-pb]').forEach(el => { el.onclick = () => { setBarColor(el.getAttribute('data-pb')); lastHtml = ''; draw(true); }; });
    body.querySelectorAll('.dsh-sw[data-hc]').forEach(el => { el.onclick = () => { setHeadColor(el.getAttribute('data-hc')); lastHtml = ''; draw(true); }; });
    body.querySelectorAll('.dsh-sw[data-gh]').forEach(el => { el.onclick = () => { setGHeadColor(el.getAttribute('data-gh')); lastHtml = ''; draw(true); }; });
    body.querySelectorAll('.dsh-sw[data-mi]').forEach(el => { el.onclick = () => { setMItemColor(el.getAttribute('data-mi')); lastHtml = ''; draw(true); }; });
    body.querySelectorAll('.dsh-sw[data-mx]').forEach(el => { el.onclick = () => { setMatrixColor(el.getAttribute('data-mx')); lastHtml = ''; draw(true); }; });
    body.querySelectorAll('.dsh-sw[data-cc]').forEach(el => { el.onclick = () => { setChatEdgeColor(el.getAttribute('data-cc')); lastHtml = ''; draw(true); }; });
    body.querySelectorAll('.dsh-sw[data-ec]').forEach(el => { el.onclick = () => { setEdgeColor(el.getAttribute('data-ec')); lastHtml = ''; draw(true); }; });
    const ldf = body.querySelector('#dsh-lowdef'); if (ldf) ldf.onclick = () => setLow(100000, 2);
    const ac = body.querySelector('#dsh-anchor'); if (ac) ac.onchange = () => { try { localStorage.setItem('illyAnchorChat', ac.checked ? '1' : '0'); } catch (e) { toast('Could not save (browser storage blocked).'); } };
    const sn = body.querySelector('#dsh-shownotes'); if (sn) sn.onchange = () => { setNotes(sn.checked); lastHtml = ''; draw(true); };
    // The font of each theme button is its theme's colour whatever theme is active, whether or not the button is on or hovered (user, 3 Dec): set on the button itself with !important, which no style sheet rule of the page can override.
    const THEME_FONT = { blue: '#b8e3fb', hybrid: '#f0cf80', gold: '#f0cf80', gray: '#c9c9c9', green: '#b8e6b0', lavender: '#dccafd', pink: '#f2b8d0', peach: '#f2cfa6' };
    ['blue', 'hybrid', 'gold', 'gray', 'green', 'lavender', 'pink', 'peach'].forEach(t => { const tb = body.querySelector('#dsh-th-' + t); if (tb) { tb.style.setProperty('color', THEME_FONT[t], 'important'); tb.style.setProperty('-webkit-text-fill-color', THEME_FONT[t], 'important'); tb.onclick = () => { setTheme(t); lastHtml = ''; draw(true); }; } });
    const nx = body.querySelector('#dsh-next'); if (nx) nx.onclick = nextCity;
    const pv = body.querySelector('#dsh-prev'); if (pv) pv.onclick = prevCity;
    const uc = body.querySelector('#dsh-curr'); if (uc) uc.onclick = updateCurrent;
    const st = body.querySelector('#dsh-stop'); if (st) st.onclick = () => { stop = true; };
    const savePasses = () => { try { localStorage.setItem('illyDashPasses', JSON.stringify(passOn)); } catch (e) { /* not remembered */ } };
    body.querySelectorAll('input[data-p]').forEach(i => { i.onchange = () => { passOn[i.getAttribute('data-p')] = i.checked; savePasses(); const al = body.querySelector('#dsh-p-all'); if (al) al.checked = PASSES.every(p => passOn[p[0]]); }; });
    const allBox = body.querySelector('#dsh-p-all');   // select all (user, 2 Dec): ticks or unticks every Update item at once
    const noneBtn = body.querySelector('#dsh-p-none'); if (noneBtn) noneBtn.onclick = () => { PASSES.forEach(p => { passOn[p[0]] = false; }); savePasses(); body.querySelectorAll('input[data-p]').forEach(i => { i.checked = false; }); const al = body.querySelector('#dsh-p-all'); if (al) al.checked = false; };
    if (allBox) allBox.onchange = () => { PASSES.forEach(p => { passOn[p[0]] = allBox.checked; }); savePasses(); body.querySelectorAll('input[data-p]').forEach(i => { i.checked = allBox.checked; }); };
  }

  // ---------- inventory view ----------
  const shortName = n => n;   // the full city name, number included (complaint 2, 3 Dec: the number part was dropped)
  const stripNo = n => n.replace(/^\d+\w?\.\s*/, '');   // for tables that show the city number in a column of its own
  const esc = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  function renderInvList() {
    const box = panel.querySelector('#dsh-invlist');
    if (!box) return;
    const I = rd(KEY4), cities = invCities(), q = invQ.trim().toLowerCase();
    const agg = {};
    cities.filter(c => I[c.id] && (invCity === 'all' || invCity === c.id) && (!invBoth() || ((I[c.id].acct || acctId()) === acctId() ? invCurOn : invOthOn))).forEach(c => {
      Object.keys(I[c.id].items).forEach(n => {
        const it = I[c.id].items[n];
        if (!typeOk(invCat, n, it.c)) return;
        if (q && n.toLowerCase().indexOf(q) < 0) return;
        const a = agg[n] || (agg[n] = { n, c: it.c, total: 0, by: [] });
        a.total += it.n; a.by.push({ city: shortName(c.name), n: it.n });
      });
    });
    const rows = Object.values(agg);
    rows.sort((a, b) => {
      const r = invSort === 'total' ? a.total - b.total : invSort === 'name' ? a.n.localeCompare(b.n) : itemCmp(a, b);
      return invDir * (r || a.n.localeCompare(b.n));
    });
    const arrow = k => invSort === k ? (invDir > 0 ? ' \u25b2' : ' \u25bc') : '';
    const shown = rows.slice(0, 600);
    box.innerHTML = '<table><tr><th data-s="name">Item' + arrow('name') + '</th><th data-s="cat">Type' + arrow('cat') + '</th><th data-s="total">Total' + arrow('total') + '</th><th class="l">Where</th></tr>' +
      shown.map(r => {
        r.by.sort((a, b) => b.n - a.n);
        const open = invOpen.has(r.n), list = (open ? r.by : r.by.slice(0, 3)).map(x => esc(x.city) + ' ' + fmt(x.n)).join(', ') + (!open && r.by.length > 3 ? ' +' + (r.by.length - 3) + ' more' : '');
        return '<tr data-i="' + esc(r.n) + '" style="cursor:pointer"><td>' + esc(r.n) + '</td><td class="dsh-tag">' + itemType(r.n, r.c) + '</td><td class="n">' + fmt(r.total) + '</td><td class="dsh-tag" style="white-space:normal">' + list + '</td></tr>';
      }).join('') + '</table>' + (rows.length > shown.length ? '<div class="dsh-tag">First 600 of ' + rows.length + ' items; narrow the search.</div>' : '') + (rows.length ? '' : '<div class="dsh-tag" style="padding:6px">No items. Use Next City to record the inventory.</div>');
    box.querySelectorAll('th[data-s]').forEach(h => { h.onclick = () => { const k = h.getAttribute('data-s'); if (invSort === k) invDir = -invDir; else { invSort = k; invDir = k === 'total' ? -1 : 1; } renderInvList(); }; });
    box.querySelectorAll('tr[data-i]').forEach(r => { r.onclick = () => { const n = r.getAttribute('data-i'); if (invOpen.has(n)) invOpen.delete(n); else invOpen.add(n); renderInvList(); }; });
  }
  function drawInv(force) {
    const body = panel.querySelector('#dsh-body'), I = rd(KEY4), cities = invCities();
    const nI = cities.filter(c => I[c.id]).length, nItems = cities.reduce((a, c) => a + (I[c.id] ? Object.keys(I[c.id].items).length : 0), 0);
    const ae = document.activeElement;
    if (!force && ae && panel.contains(ae) && /^(INPUT|SELECT)$/.test(ae.tagName) && !/^dsh-p-/.test(ae.id)) return;   // do not redraw under the cursor while typing
    const old = cities.filter(c => I[c.id]).map(c => I[c.id].t).sort()[0];
    const sty = 'background:#08111e;color:#eaf3ff;border:1px solid #1f4a6e;border-radius:4px;padding:3px';
    const html = toolbar(invTabs()) +
      '<div class="dsh-stat">Inventory recorded for <b>' + nI + '</b> of ' + cities.length + ' cities &middot; ' + fmt(nItems) + ' item lines' + (old ? ' &middot; oldest ' + new Date(old).toISOString().slice(0, 10) : '') + '</div>' +
      '<div><input id="dsh-q" placeholder="Search Items" value="' + esc(invQ) + '" style="' + sty + ';width:170px"> ' +
      (invBoth() ? '<label class="dsh-tag" style="margin-right:6px"><input type="checkbox" id="dsh-ia-cur"' + (invCurOn ? ' checked' : '') + '> Current Account</label><label class="dsh-tag" style="margin-right:6px"><input type="checkbox" id="dsh-ia-oth"' + (invOthOn ? ' checked' : '') + '> Other Account</label>' : '') +
      '<select id="dsh-cat" style="' + sty + '">' +
      [['all', 'All Types'], ['gear', 'Gear (Weapons, Armours, Mounts)']].concat(TYPE_LIST.map(t => [t, t])).map(o => '<option value="' + o[0] + '"' + (invCat === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select> ' +
      '<select id="dsh-city" style="' + sty + '"><option value="all">All Cities</option>' +
      cities.map(c => '<option value="' + c.id + '"' + (invCity === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') + '</select></div>' +
      '<div class="dsh-list" id="dsh-invlist"></div><div class="dsh-tag dsh-note">Counts come from each city\u2019s Inventory page when it was recorded. Click a row to list every city; click a heading to sort.</div>';
    if (html === lastHtml && !force) return;
    lastHtml = html;
    const pt = panel.scrollTop;
    body.innerHTML = html;
    panel.scrollTop = pt;
    wireBar(body);
    wireInvTabs(body); wireExpInv(body);
    body.querySelector('#dsh-q').oninput = e => { invQ = e.target.value; renderInvList(); };
    const iac = body.querySelector('#dsh-ia-cur'), iao = body.querySelector('#dsh-ia-oth');
    if (iac) iac.onchange = e => { invCurOn = e.target.checked; renderInvList(); };
    if (iao) iao.onchange = e => { invOthOn = e.target.checked; renderInvList(); };
    body.querySelector('#dsh-cat').onchange = e => { invCat = e.target.value; renderInvList(); };
    body.querySelector('#dsh-city').onchange = e => { invCity = e.target.value; renderInvList(); };
    renderInvList();
  }

  // ---------- production queue view ----------
  // Overview per city: each building's queue totalled per item (a line item holds at most 10,000, a long queue is split over several lines),
  // with the time until the last line of the building (or of the city) finishes.
  const CAP = 10000;
  const durTxt = ms => {
    if (ms == null) return '-';
    if (ms <= 0) return 'done';
    const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60;
    return (d ? d + 'd ' : '') + (d || h ? h + 'hr ' : '') + m + 'm ' + ss + 's';
  };
  const lastEnd = xs => xs.reduce((a, x) => (x.end == null || a === undefined ? undefined : (a === null || x.end > a ? x.end : a)), null);
  function renderQueueList() {
    const box = panel.querySelector('#dsh-qlist');
    if (!box) return;
    const Q = rd(KEY5), cities = dshCities(), q = qQ.trim().toLowerCase();
    const inScope = cities.filter(c => qCity === 'all' || qCity === c.id);
    if (qTab === 'total') {   // every item in production added up over the cities in scope
      const by = {};
      inScope.filter(c => Q[c.id]).forEach(c => Q[c.id].items.forEach(x => {
        if (q && x.name.toLowerCase().indexOf(q) < 0) return;
        const u = by[x.name] || (by[x.name] = { queued: 0, left: 0, cities: new Set() });
        u.queued += x.total; u.left += x.total - x.built; u.cities.add(c.id);
      }));
      const names = Object.keys(by).sort((a, b) => by[b].left - by[a].left || a.localeCompare(b));
      box.innerHTML = '<table><tr><th>Item</th><th class="l">Queued</th><th>Left</th><th>Cities</th></tr>' +
        names.map(n => '<tr><td>' + esc(n) + '</td><td class="n l">' + fmt(by[n].queued) + '</td><td class="n">' + fmt(by[n].left) + '</td><td class="n">' + by[n].cities.size + '</td></tr>').join('') + '</table>' +
        (names.length ? '' : '<div class="dsh-tag" style="padding:6px">Nothing recorded. Use Next City with Production ticked.</div>');
      return;
    }
    const idle = q ? [] : inScope.filter(c => Q[c.id] && !Q[c.id].items.length), unrec = q ? [] : inScope.filter(c => !Q[c.id]);
    let html = '', n = 0;
    const low = [], lowMs = warnDays() * 86400000;
    inScope.filter(c => Q[c.id] && Q[c.id].items.length).forEach(c => {
      const bs = {};
      Q[c.id].items.forEach(x => { (bs[x.b || 'Production'] = bs[x.b || 'Production'] || []).push(x); });
      let chtml = '';
      Object.keys(bs).forEach(bn => {
        const lines = bs[bn], items = {};
        lines.forEach(x => { (items[x.name] = items[x.name] || []).push(x); });
        const names = Object.keys(items).filter(nm => !q || nm.toLowerCase().indexOf(q) >= 0 || bn.toLowerCase().indexOf(q) >= 0);
        if (!names.length) return;
        const lv = lines[0].lv;
        const bms = remain(lastEnd(lines)), isLow = bms != null && bms < lowMs;
        if (isLow) low.push({ c, bn: bn + (lv ? ' (L' + lv + ')' : ''), ms: bms });
        chtml += '<tr><td style="padding-left:14px;color:#fff !important">' + esc(bn) + (lv ? ' (L' + lv + ')' : '') + '</td><td></td><td></td><td class="n' + (isLow ? ' dsh-bad' : '') + '">' + esc(durTxt(bms)) + '</td></tr>';
        names.forEach(nm => {
          const ls = items[nm], queued = ls.reduce((a, x) => a + x.total, 0), left = ls.reduce((a, x) => a + (x.total - x.built), 0);
          chtml += '<tr><td style="padding-left:28px">' + esc(nm) + '</td><td class="n l' + (queued >= CAP ? ' dsh-tag' : '') + '">' + fmt(queued) + '</td><td class="n">' + fmt(left) + '</td><td class="n">' + esc(durTxt(remain(lastEnd(ls)))) + '</td></tr>';
        });
        n++;
      });
      if (chtml) html += '<tr class="tot dsh-cityB"><td>' + esc(shortName(c.name)) + '</td><td></td><td></td><td class="n">' + esc(durTxt(remain(lastEnd(Q[c.id].items)))) + '</td></tr>' + chtml;
    });
    low.sort((a, b) => a.ms - b.ms);
    const lowHtml = true ? '<div class="dsh-stat" style="padding:4px 6px"><span class="' + (low.length ? 'dsh-bad' : '') + '">Running Low (under ' + Math.round(warnDays() * 100) / 100 + 'd): ' + low.length + '</span></div>' +
      (low.length ? '<table>' + low.map(l => '<tr><td>' + esc(shortName(l.c.name)) + '</td><td>' + esc(l.bn) + '</td><td class="n dsh-bad">' + esc(durTxt(l.ms)) + '</td></tr>').join('') + '</table>' : '') : '';
    box.innerHTML = lowHtml + '<table><tr><th>City / Building / Item</th><th class="l">Queued</th><th>Left</th><th>Time Left</th></tr>' +
      idle.map(c => '<tr><td>' + esc(shortName(c.name)) + '</td><td colspan="3" class="dsh-bad" style="text-align:left">Empty</td></tr>').join('') + html + '</table>' +
      (unrec.length ? '<div class="dsh-tag" style="padding:4px 6px">Not recorded yet: ' + unrec.map(c => esc(shortName(c.name))).join(', ') + '</div>' : '') +
      (n || idle.length ? '' : '<div class="dsh-tag" style="padding:6px">Nothing recorded. Open Town, Production in a city, or use Next City.</div>');
  }
  const remain = end => (end == null ? null : end - Date.now());
  function drawQueue(force) {
    const body = panel.querySelector('#dsh-body'), Q = rd(KEY5), cities = dshCities();
    const nQ = cities.filter(c => Q[c.id]).length, nItems = cities.reduce((a, c) => a + (Q[c.id] ? Q[c.id].items.length : 0), 0);
    const ae = document.activeElement;
    if (!force && ae && panel.contains(ae) && /^(INPUT|SELECT)$/.test(ae.tagName) && !/^dsh-p-/.test(ae.id)) { renderQueueList(); return; }
    const sty = 'background:#08111e;color:#eaf3ff;border:1px solid #1f4a6e;border-radius:4px;padding:3px';
    const html = toolbar() +
      '<div><button data-qt="city"' + (qTab === 'city' ? ' class="on"' : '') + '>By City</button><button data-qt="total"' + (qTab === 'total' ? ' class="on"' : '') + '>Total</button></div>' +
      '<div class="dsh-stat">Production recorded for <b>' + nQ + '</b> of ' + cities.length + ' cities &middot; ' + nItems + ' items in production &middot; <span class="dsh-bad">' + cities.filter(c => Q[c.id] && !Q[c.id].items.length).length + ' with an empty queue</span></div>' +
      '<div><input id="dsh-q" placeholder="Search Items" value="' + esc(qQ) + '" style="' + sty + ';width:150px"> ' +
      '<select id="dsh-qcity" style="' + sty + '"><option value="all">All Cities</option>' + cities.map(c => '<option value="' + c.id + '"' + (qCity === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') + '</select> ' +
      '<label class="dsh-tag" title="The same setting as Production Warning in the gear box">Running Low under <input id="dsh-low" type="number" min="1" max="30" value="' + Math.round(warnDays() * 100) / 100 + '" style="' + sty + ';width:48px"> days</label></div>' +
      '<div class="dsh-list" id="dsh-qlist"></div><div class="dsh-tag dsh-note">Built and time left come from each city\u2019s Production page when it was recorded; the time left counts down live. Click a heading to sort.</div>';
    if (html !== lastHtml || force) {
      lastHtml = html;
      const pt = panel.scrollTop;
      body.innerHTML = html;
      panel.scrollTop = pt;
      wireBar(body);
      body.querySelectorAll('button[data-qt]').forEach(b => { b.onclick = () => { qTab = b.getAttribute('data-qt'); draw(true); }; });
      body.querySelector('#dsh-q').oninput = e => { qQ = e.target.value; renderQueueList(); };
      body.querySelector('#dsh-low').oninput = e => { const v = Math.round(+e.target.value); if (v >= 1 && v <= 30) { saveWarn(v); renderQueueList(); } };
      body.querySelector('#dsh-qcity').onchange = e => { qCity = e.target.value; renderQueueList(); };
    }
    renderQueueList();
  }

  // ---------- troops view: cities ranked by the time until their troop queue finishes (soonest first) ----------
  // Level of a building of a city (user, 2 Dec, item 8): read from the recorded Resources page, where every building that eats food or pays upkeep is listed with its level (Barracks, Consulate ...); the highest level is kept, '-' when the city has not been recorded.
  // Upkeep reduction (user, 2 Dec, item 8): shown per unit type, for the types the town is producing. A troop is matched to its class by its name (table of Commander_Naming_Rules.md); a diplomat by the words scout, spy, thief, saboteur or assassin in its name.
  const TROOP_CLASS = { Spear: ['Protector', 'Kobold', 'Kobold Cohort', 'Militiaman', 'Yeoman', 'Phalanx', 'Clan Guardsman', 'Pikeman', 'Halbardier'], Infantry: ['Warden', 'Fang', 'Swordsman', 'Axman', 'Wardancer', 'Fist', 'Man-at-Arms', 'Stalwart'], Ranged: ['Sentinel', 'Clanguard', 'Archer', 'Slinger', 'Elven Trueshot', 'Death Dealer', 'Longbowman', 'Crossbowman'], Cavalry: ['Swiftsteed', 'Wolfrider', 'Charioteer', 'Packsman', 'Marshal', 'Death Pack', 'Knight', 'Runerider'] };
  const troopClass = n => { const k = unitKey(n); return Object.keys(TROOP_CLASS).find(c => TROOP_CLASS[c].some(u => k.indexOf(unitKey(u)) === 0)) || null; };   // by the singular key, so Swordsmen, Men-at-Arms, Kobolds and Wolfriders find their class like the singular names, for every race
  const diploClass = n => { const m = /(scout|spy|thief|saboteur|assassin)/i.exec(String(n || '')); return m ? m[1][0].toUpperCase() + m[1].slice(1).toLowerCase() : null; };
  // A diplomat's class: the kind recorded for it in Diplo Units (the Defensive Summary table names the kind of each unit, whatever the race calls it), else a keyword in its name.
  const diploClassFor = id => { const ty = (rd(KEY12)[id] || {}).types || {}; return n => { const f = Object.keys(ty).find(k => unitKey(k) === unitKey(n)), k = f ? String(ty[f] || '') : '', c = k ? k[0].toUpperCase() + k.slice(1).toLowerCase() : ''; return c in DISC_CODE ? c : diploClass(n); }; };
  const DISC_CODE = { Spear: 'Spr', Ranged: 'Rng', Infantry: 'Inf', Cavalry: 'Cav', Scout: 'Sct', Spy: 'Spy', Thief: 'Thf', Saboteur: 'Sab', Assassin: 'Asn' };
  const pc1 = v => Math.round(v * 10) / 10;
  // the cell of a unit row: the reduction for that unit's type; '-' when the type is unknown or the city is not recorded
  // the cell of a city row: the reduction of each type in its queue
  // Troops Prod (user, 2 Dec): the upkeep reduction is four columns, one per category (Spr spear, Inf infantry, Rng ranged, Cav cavalry), a number only, filled for the categories the town is producing.
  const TROOP_COLS = [['Spear', 'S'], ['Infantry', 'I'], ['Ranged', 'B'], ['Cavalry', 'C']];   // S spear, I infantry, B bows (ranged), C cavalry (user, 2 Dec); the same letters in the Sov cell
  const CODE1 = { Spear: 'S', Infantry: 'I', Ranged: 'B', Cavalry: 'C', Scout: 'Sc', Spy: 'Sp', Thief: 'T', Saboteur: 'Sb', Assassin: 'A' };
  const DIPLO_COLS = [['Scout', 'Sc'], ['Spy', 'Sp'], ['Thief', 'T'], ['Saboteur', 'Sb'], ['Assassin', 'A']];   // the diplomats, as the Tax page names them: Sc scout, Sp spy, T thieves, Sb saboteur, A assassin (user, 2 Dec)
  const discCols = (T, id, names, clsFn, cols) => { const r = T[id] && T[id].d, cs = new Set(names.map(clsFn).filter(Boolean)); return (cols || TROOP_COLS).map(c => '<td class="n" title="' + c[0] + (r && c[0] in r ? ' ' + r[c[0]] + '%' : '') + '">' + (cs.has(c[0]) ? (r && c[0] in r ? pc1(r[c[0]]) : '-') : '') + '</td>').join(''); };
  // Sov bonus of a unit: the page names units in the plural (Swiftsteeds), the queue in either form, so both are reduced to a singular lower-case key.
  const unitKey = n => String(n || '').toLowerCase().replace(/men\b/g, 'man').replace(/(x|ch|sh)es$/, '$1').replace(/s$/, '').trim();   // Swordsmen and Men-at-Arms are the plurals of Swordsman and Man-at-Arms
  const sovOf = (S, id, name) => { const u = S[id] && S[id].u; if (!u) return null; const k = unitKey(name), f = Object.keys(u).find(x => unitKey(x) === k); return f == null ? null : u[f]; };
  const sovUnit = (S, id, name) => { const v = sovOf(S, id, name); return '<td class="n">' + (v == null ? '-' : v > 0 ? pc1(v) : '') + '</td>'; };   // a bonus of 0 is left blank (user, 2 Dec); - means not recorded
  // city row: the bonus of each troop class in the queue (the best of its units there)
  const sovCity = (S, id, names, clsFn) => { const best = {}; names.forEach(n => { const c = (clsFn || troopClass)(n), v = sovOf(S, id, n); if (c && v != null && (!(c in best) || v > best[c])) best[c] = v; }); const cs = Object.keys(best), up = cs.filter(c => best[c] > 0); return '<td class="n" style="white-space:nowrap">' + (up.length ? up.map(c => (CODE1[c] || DISC_CODE[c]) + ' ' + pc1(best[c])).join(' ') : cs.length ? '' : '-') + '</td>'; };   // only the categories with a bonus above 0 are listed; blank when every one is 0, - when not recorded
  // The # column is the number of the city (03. Name is 3, 11b stays 11b), not its place in the list; a city without a number in its name keeps its place (user, 2 Dec).
  const cityNo = (name, fallback) => { const m = /^\s*(\d+[a-z]?)\./i.exec(String(name || '')); return m ? m[1].replace(/^0+(?=\d)/, '') : fallback; };
  // Two heading rows stay fixed one under the other: the second row sits at the height of the first, and the list snaps under both.
  const fixHeadRows = box => { const g1 = box.querySelector('tr.h1 th[colspan]'), gh = box.querySelector('th[rowspan]'); if (g1 && gh) { box.querySelectorAll('tr.h2 th').forEach(t => { t.style.top = g1.offsetHeight + 'px'; }); box.style.scrollPaddingTop = gh.offsetHeight + 'px'; } };
  const bldLevel = (R, id, name) => { const res = R[id] && R[id].res; if (!res) return '-'; let m = null; Object.keys(res).forEach(k => ((res[k] && res[k].rows) || []).forEach(r => { if (r.n === name && r.lv != null && (m == null || r.lv > m)) m = r.lv; })); return m == null ? '-' : m; };
  function renderTroopList() {
    const box = panel.querySelector('#dsh-tlist');
    if (!box) return;
    const U = rd(KEY6), R = rd(KEY2), T = rd(KEY15), S = rd(KEY16), cities = dshCities();
    const rec = cities.filter(c => U[c.id]).map(c => {
      const items = U[c.id].items, e = items.length ? lastEnd(items) : null;
      return { c, items, ms: items.length ? remain(e) : -Infinity, units: items.reduce((a, x) => a + (x.total || 0), 0) };
    });
    rec.sort((a, b) => (a.ms === b.ms ? a.c.name.localeCompare(b.c.name, undefined, { numeric: true }) : a.ms == null ? 1 : b.ms == null ? -1 : a.ms - b.ms));
    const unrec = cities.filter(c => !U[c.id]);
    box.innerHTML = '<table><tr class="h1"><th rowspan="2">#</th><th rowspan="2" style="text-align:left">City / Unit</th><th rowspan="2" title="Barracks level">B</th><th colspan="4" style="white-space:nowrap" title="Upkeep reduction (%) per category of the troops the town produces">Up ↓ (%)</th><th rowspan="2" style="white-space:normal" title="Sov bonus (%) on the production time of the troop types in the queue">Sov Bon<br>(%)</th><th rowspan="2" class="l">Queued</th><th rowspan="2">Time Left</th></tr><tr class="h2">' + TROOP_COLS.map(c => '<th style="text-align:center" title="Upkeep reduction (%) of the ' + c[0].toLowerCase() + ' troops the town produces">' + c[1] + '</th>').join('') + '</tr>' +
      rec.map((r, i) => {
        if (!r.items.length) return '<tr class="tot dsh-cityB"><td>' + cityNo(r.c.name, i + 1) + '</td><td>' + esc(shortName(r.c.name)) + '</td><td class="n">' + bldLevel(R, r.c.id, 'Barracks') + '</td><td></td><td></td><td></td><td></td><td class="n">-</td><td colspan="2" class="dsh-bad" style="text-align:left">Empty</td></tr>';
        const by = {};
        r.items.forEach(x => { (by[x.name] = by[x.name] || []).push(x); });
        return '<tr class="tot dsh-cityB"><td>' + cityNo(r.c.name, i + 1) + '</td><td>' + esc(shortName(r.c.name)) + '</td><td class="n">' + bldLevel(R, r.c.id, 'Barracks') + '</td>' + discCols(T, r.c.id, r.items.map(x => x.name), troopClass) + sovCity(S, r.c.id, r.items.map(x => x.name)) + '<td class="n l">' + fmt(r.units) + '</td><td class="n' + (r.ms != null && r.ms < warnDays() * 86400000 ? ' dsh-bad' : '') + '">' + esc(durTxt(r.ms)) + '</td></tr>' +
          Object.keys(by).map(nm => '<tr><td></td><td style="padding-left:14px">' + esc(nm) + '</td><td></td>' + discCols(T, r.c.id, [nm], troopClass) + sovUnit(S, r.c.id, nm) + '<td class="n l">' + fmt(by[nm].reduce((a, x) => a + (x.total || 0), 0)) + '</td><td class="n">' + esc(durTxt(remain(lastEnd(by[nm])))) + '</td></tr>').join('');
      }).join('') + '</table>' +
      (unrec.length ? '<div class="dsh-tag" style="padding:4px 6px">Not recorded yet: ' + unrec.map(c => esc(shortName(c.name))).join(', ') + '</div>' : '') +
      (rec.length ? '' : '<div class="dsh-tag" style="padding:6px">Nothing recorded. Open Town, Unit Production in a city, or use Next City.</div>');
    fixHeadRows(box);
  }
  function drawTroops(force) {
    const body = panel.querySelector('#dsh-body'), U = rd(KEY6), cities = dshCities();
    const ae = document.activeElement;
    if (!force && ae && panel.contains(ae) && /^(INPUT|SELECT)$/.test(ae.tagName) && !/^dsh-p-/.test(ae.id)) { renderTroopList(); return; }
    const nU = cities.filter(c => U[c.id]).length, nE = cities.filter(c => U[c.id] && !U[c.id].items.length).length;
    const html = toolbar() +
      '<div class="dsh-stat">Troop production recorded for <b>' + nU + '</b> of ' + cities.length + ' cities &middot; <span class="dsh-bad">' + nE + ' with an empty queue</span></div>' +
      '<div class="dsh-tag">' + TROOP_COLS.map(c => '<b>' + c[1] + '</b> ' + (c[0] === 'Ranged' ? 'Bows' : c[0])).join(' &middot; ') + ' (Up ↓ %); B before them is the Barracks level</div>' +
      '<div class="dsh-list" id="dsh-tlist"></div><div class="dsh-tag dsh-note">Cities ranked by the time until the last troop in their queue is done, soonest first (empty queues on top); red = under the Running low days of the T2 Gears view. Counts down live.</div>';
    if (html !== lastHtml || force) {
      lastHtml = html;
      const pt = panel.scrollTop;
      body.innerHTML = html;
      panel.scrollTop = pt;
      wireBar(body);
    }
    renderTroopList();
  }

  // ---------- military view: per city the troops in the Unit Pool, in armies (by army and division) and in production (the pool's Building column) ----------
  let milTab = 'city';   // 'city' (per city) or 'total' (every recorded city added up by unit)
  function renderMilList() {
    const box = panel.querySelector('#dsh-mlist');
    if (!box) return;
    const M = rd(KEY7), cities = dshCities();
    const sum = (xs, f) => xs.reduce((a, x) => a + f(x), 0);
    // One row per unit, whatever the spelling: the Pool table says Marshals and a division says Marshal (user, 2 Dec), so units are keyed by their singular lower-case name and keep the first spelling seen.
    const slot = (by, n) => { const k = unitKey(n); return by[k] || (by[k] = { n, p: 0, a: 0, b: 0 }); };
    if (milTab === 'total') {
      const by = {}, rec = cities.filter(c => M[c.id]);
      rec.forEach(c => {
        M[c.id].pool.forEach(x => { const u = slot(by, x.n); u.p += x.p; u.b += x.b; });
        M[c.id].armies.forEach(a => a.divs.forEach(d => d.units.forEach(x => { const u = slot(by, x.n); u.a += x.c; })));
      });
      const names = Object.keys(by).sort((a, b) => (by[b].p + by[b].a) - (by[a].p + by[a].a) || by[a].n.localeCompare(by[b].n));
      const T = { p: 0, a: 0, b: 0 };
      names.forEach(n => { T.p += by[n].p; T.a += by[n].a; T.b += by[n].b; });
      box.innerHTML = '<table><tr><th>Unit</th><th>Pool</th><th>Armies</th><th>Total Units</th><th>Building</th></tr>' +
        names.map(n => '<tr><td>' + esc(by[n].n) + '</td><td class="n">' + fmt(by[n].p) + '</td><td class="n">' + fmt(by[n].a) + '</td><td class="n">' + fmt(by[n].p + by[n].a) + '</td><td class="n">' + fmt(by[n].b) + '</td></tr>').join('') +
        (names.length ? '<tr class="tot"><td>Total</td><td class="n">' + fmt(T.p) + '</td><td class="n">' + fmt(T.a) + '</td><td class="n">' + fmt(T.p + T.a) + '</td><td class="n">' + fmt(T.b) + '</td></tr>' : '') + '</table>' +
        (rec.length < cities.length ? '<div class="dsh-tag" style="padding:4px 6px">Not recorded yet: ' + cities.filter(c => !M[c.id]).map(c => esc(shortName(c.name))).join(', ') + '</div>' : '') +
        (rec.length ? '' : '<div class="dsh-tag" style="padding:6px">Nothing recorded. Use Next City with Troops ticked.</div>');
      return;
    }
    const armyN = a => sum(a.divs, d => sum(d.units, u => u.c));
    const tot = { pool: 0, army: 0, all: 0, build: 0 };
    const rec = cities.filter(c => M[c.id]);
    let html = '';
    if (rec.length) {   // All Cities on top, one row per unit, like Diplo Units (complaint 3)
      const all = {};
      rec.forEach(c => { M[c.id].pool.forEach(x => { const u = slot(all, x.n); u.p += x.p; u.b += x.b; }); M[c.id].armies.forEach(a => a.divs.forEach(d => d.units.forEach(x => { const u = slot(all, x.n); u.a += x.c; }))); });
      const an = Object.keys(all).sort((a, b) => (all[b].p + all[b].a) - (all[a].p + all[a].a) || all[a].n.localeCompare(all[b].n)), A = { p: 0, a: 0, b: 0 };
      an.forEach(n => { A.p += all[n].p; A.a += all[n].a; A.b += all[n].b; });
      html += '<tr class="tot dsh-cityB"><td>All Cities</td><td class="n">' + fmt(A.p) + '</td><td class="n">' + fmt(A.a) + '</td><td class="n">' + fmt(A.p + A.a) + '</td><td class="n">' + fmt(A.b) + '</td></tr>' +
        an.map(n => '<tr><td style="padding-left:14px">' + esc(all[n].n) + '</td><td class="n">' + fmt(all[n].p) + '</td><td class="n">' + fmt(all[n].a) + '</td><td class="n">' + fmt(all[n].p + all[n].a) + '</td><td class="n">' + fmt(all[n].b) + '</td></tr>').join('');
    }
    rec.forEach(c => {
      const m = M[c.id], pool = sum(m.pool, x => x.p), army = sum(m.armies, armyN), build = sum(m.pool, x => x.b);
      tot.pool += pool; tot.army += army; tot.all += m.total; tot.build += build;
      const by = {};
      m.pool.forEach(x => { const u = slot(by, x.n); u.p += x.p; u.b += x.b; });
      m.armies.forEach(a => a.divs.forEach(d => d.units.forEach(x => { const u = slot(by, x.n); u.a += x.c; })));
      html += '<tr class="tot dsh-cityB"><td>' + esc(shortName(c.name)) + '</td><td class="n">' + fmt(pool) + '</td><td class="n">' + fmt(army) + '</td><td class="n">' + fmt(m.total) + '</td><td class="n">' + fmt(build) + '</td></tr>' +
        Object.keys(by).sort((a, b) => (by[b].p + by[b].a) - (by[a].p + by[a].a)).map(n => '<tr><td style="padding-left:14px">' + esc(by[n].n) + '</td><td class="n">' + fmt(by[n].p) + '</td><td class="n">' + fmt(by[n].a) + '</td><td class="n">' + fmt(by[n].p + by[n].a) + '</td><td class="n">' + fmt(by[n].b) + '</td></tr>').join('');
    });
    const unrec = cities.filter(c => !M[c.id]);
    box.innerHTML = '<table><tr><th>City / Unit</th><th>Pool</th><th>Armies</th><th>Total</th><th>Building</th></tr>' + html +
      (rec.length ? '<tr class="tot"><td>Total</td><td class="n">' + fmt(tot.pool) + '</td><td class="n">' + fmt(tot.army) + '</td><td class="n">' + fmt(tot.all) + '</td><td class="n">' + fmt(tot.build) + '</td></tr>' : '') + '</table>' +
      (unrec.length ? '<div class="dsh-tag" style="padding:4px 6px">Not recorded yet: ' + unrec.map(c => esc(shortName(c.name))).join(', ') + '</div>' : '') +
      (rec.length ? '' : '<div class="dsh-tag" style="padding:6px">Nothing recorded. Use Next City with Troops ticked.</div>');
  }
  function drawMil(force) {
    const body = panel.querySelector('#dsh-body'), M = rd(KEY7), cities = dshCities();
    const ae = document.activeElement;
    if (!force && ae && panel.contains(ae) && /^(INPUT|SELECT)$/.test(ae.tagName) && !/^dsh-p-/.test(ae.id)) { renderMilList(); return; }
    const html = toolbar() +
      '<div class="dsh-stat">Military recorded for <b>' + cities.filter(c => M[c.id]).length + '</b> of ' + cities.length + ' cities</div>' +
      '<div class="dsh-list" id="dsh-mlist"></div><div class="dsh-tag dsh-note">From each city’s Military overview when it was recorded. Pool = troops in the Unit Pool, Armies = troops in divisions (a commander’s own unit counts 1), Total = Pool plus Armies, Building = troops still in production.</div>';
    if (html !== lastHtml || force) {
      lastHtml = html;
      const pt = panel.scrollTop;
      body.innerHTML = html;
      panel.scrollTop = pt;
      wireBar(body);
      body.querySelectorAll('button[data-mt]').forEach(b => { b.onclick = () => { milTab = b.getAttribute('data-mt'); draw(true); }; });
    }
    renderMilList();
  }

  // ---------- troops movements view: every city's outbound and inbound movements and army encampments, soonest first inside each group ----------
  // Time Left as the game's gold bar (the fill is the share of the time already gone, from the timer's start and end); a row with no start time shows the text only.
  function moveBar(x) {
    if (x.end == null) return esc(x.tx || '-');
    const left = remain(x.end), t = esc(durTxt(left));
    if (x.st == null || x.end <= x.st) return t;
    const p = Math.max(0, Math.min(100, (Date.now() - x.st) / (x.end - x.st) * 100));
    return '<div class="dsh-bar"><div class="dsh-barf" style="width:' + p.toFixed(1) + '%"></div><span>' + t + '</span></div>';
  }
  function renderMoveList() {
    const box = panel.querySelector('#dsh-vlist');
    if (!box) return;
    const D = rd(KEY9), cities = dshCities(), rec = cities.filter(c => D[c.id]);
    let html = '<table class="dsh-wrap"><tr><th style="text-align:left">City</th><th style="text-align:left">Army</th><th>Count</th><th style="text-align:left">Activity</th><th>Square</th><th>Time Left</th><th style="text-align:left">Carrying</th></tr>';
    MOVE_SECTIONS.forEach(s => {
      const rows = [];
      rec.forEach(c => (D[c.id][s[0]] || []).forEach(x => { if (x.end == null || x.end > Date.now()) rows.push({ c, x }); }));   // one whose time has run out is done and is not listed
      rows.sort((a, b) => (a.x.end == null ? 1 : b.x.end == null ? -1 : a.x.end - b.x.end));
      html += '<tr class="tot dsh-cityB"><td colspan="7" style="text-align:left">' + s[2] + ' (' + rows.length + ')</td></tr>' +
        (rows.length ? rows.map(r => '<tr><td>' + esc(shortName(r.c.name)) + '</td><td>' + esc(r.x.army) + '</td><td class="n">' + (r.x.n == null ? '-' : fmt(r.x.n)) + '</td><td>' + esc(r.x.act) + '</td><td class="n">' + esc(r.x.sq || tidyCodes(r.x.place)) + '</td><td class="n">' + moveBar(r.x) + '</td><td>' + esc(tidyCodes(r.x.car || '')) + '</td></tr>').join('')
          : '<tr><td colspan="7" style="text-align:left;padding-left:14px" class="dsh-tag">None currently</td></tr>');
    });
    const unrec = cities.filter(c => !D[c.id]);
    box.innerHTML = html + '</table>' +
      (unrec.length ? '<div class="dsh-tag" style="padding:4px 6px">Not recorded yet: ' + unrec.map(c => esc(shortName(c.name))).join(', ') + '</div>' : '') +
      (rec.length ? '' : '<div class="dsh-tag" style="padding:6px">Nothing recorded. Use Next City with Troops ticked.</div>');
  }
  function drawMove(force) {
    const body = panel.querySelector('#dsh-body'), D = rd(KEY9), cities = dshCities();
    const ae = document.activeElement;
    if (!force && ae && panel.contains(ae) && /^(INPUT|SELECT)$/.test(ae.tagName) && !/^dsh-p-/.test(ae.id)) { renderMoveList(); return; }
    const html = toolbar() +
      '<div class="dsh-stat">Movements recorded for <b>' + cities.filter(c => D[c.id]).length + '</b> of ' + cities.length + ' cities</div>' +
      '<div class="dsh-list" id="dsh-vlist"></div><div class="dsh-tag dsh-note">From each city’s Military, Movements page when it was recorded. Square = where the army or encampment is (From for an inbound army, At for an encampment); Time Left counts down live.</div>';
    if (html !== lastHtml || force) {
      lastHtml = html;
      const pt = panel.scrollTop;
      body.innerHTML = html;
      panel.scrollTop = pt;
      wireBar(body);
    }
    renderMoveList();
  }

  // ---------- harvests view: every city's inbound trade, outbound trade and harvesting, soonest first inside each group ----------
  function renderHarvList() {
    const box = panel.querySelector('#dsh-vlist');
    if (!box) return;
    const D = rd(KEY10), cities = dshCities(), rec = cities.filter(c => D[c.id] && D[c.id].ver === 2);
    learnItems();
    const things = r => r.items.length ? r.items.map(i => (i.n == null ? '' : fmt(i.n) + ' ') + esc(i.c || itemName(i.k))).join(', ') : '-';
    let html = '<table class="dsh-wrap"><tr><th style="text-align:left">City</th><th style="text-align:left">Player</th><th style="text-align:left">Town</th><th>X|Y</th><th style="text-align:left">Region</th><th>Time Left</th><th style="text-align:left">Gathering</th><th style="text-align:left">Items</th></tr>';
    HARV_SECTIONS.forEach(s => {
      const rows = [];
      const seen = new Set();   // the same movement recorded under several cities (the page may answer for the account, or a slow switch) is listed once (user, 2 Dec, item 12): same player, town, square, start, end, gathering and items
      rec.forEach(c => (D[c.id][s[0]] || []).forEach(x => { if (x.end == null || x.end > Date.now()) { const y = cleanHarv(x), k = [y.pn, y.place, y.sq, y.st, y.end, y.gk, JSON.stringify(y.items)].join('~'); if (seen.has(k)) return; seen.add(k); rows.push({ c, x: y }); } }));   // a trade or harvest whose time has run out is done and is not listed
      rows.sort((a, b) => (a.x.end == null ? 1 : b.x.end == null ? -1 : a.x.end - b.x.end));
      html += '<tr class="tot dsh-cityB"><td colspan="8" style="text-align:left">' + s[2] + (s[0] === 'in' ? ' (from)' : s[0] === 'out' ? ' (to)' : '') + ' (' + rows.length + ')</td></tr>' +
        (rows.length ? rows.map(r => '<tr><td>' + esc(shortName(r.c.name)) + '</td><td>' + esc(r.x.pn || '') + '</td><td>' + esc(r.x.place) + '' + '</td><td class="n">' + esc(r.x.sq) + '</td><td>' + (r.x.rg == null ? '' : esc(regionName(r.x.rg))) + '</td><td class="n">' + moveBar(r.x) + '</td><td>' + (r.x.gk ? esc(itemName(r.x.gk)) : '') + '</td><td>' + things(r.x) + '</td></tr>').join('')
          : '<tr><td colspan="8" style="text-align:left;padding-left:14px" class="dsh-tag">None currently</td></tr>');
    });
    const unrec = cities.filter(c => !rec.includes(c));
    box.innerHTML = html + '</table>' +
      (unrec.length ? '<div class="dsh-tag" style="padding:4px 6px">Not recorded yet: ' + unrec.map(c => esc(shortName(c.name))).join(', ') + '</div>' : '') +
      (rec.length ? '' : '<div class="dsh-tag" style="padding:6px">Nothing recorded. Use Next City with Troops ticked.</div>');
  }
  function drawHarvest(force) {
    const body = panel.querySelector('#dsh-body'), D = rd(KEY10), cities = dshCities();
    const ae = document.activeElement;
    if (!force && ae && panel.contains(ae) && /^(INPUT|SELECT)$/.test(ae.tagName) && !/^dsh-p-/.test(ae.id)) { renderHarvList(); return; }
    const html = toolbar() +
      '<div class="dsh-stat">Harvests recorded for <b>' + cities.filter(c => D[c.id] && D[c.id].ver === 2).length + '</b> of ' + cities.length + ' cities</div>' +
      '<div class="dsh-list" id="dsh-vlist"></div><div class="dsh-tag dsh-note">From each city’s Trade, Movements page when it was recorded. Town and X|Y are the town the caravans come from (inbound) or go to (outbound), or the harvest square; Gathering is the item being gathered, Items what is already in the inventory. Item names are learned when the live Trade Movements page has been open once. Time Left counts down live.</div>';
    if (html !== lastHtml || force) {
      lastHtml = html;
      const pt = panel.scrollTop;
      body.innerHTML = html;
      panel.scrollTop = pt;
      wireBar(body);
    }
    renderHarvList();
  }

  // ---------- diplomats: Diplos Prod (/Town/UnitProduction/12, the Consulate), Diplo Units (/Diplomatic, the Overview page) and Diplo Movements (/Diplomatic/Movements) ----------
  // The diplomatic units are named differently by race (an elf has Trackers, Outriders, Waysmen, Farseers, Rogues ...; the other races have their own), so no unit name is written in this script:
  // every name is read from the page. The pages were seen as screenshots only (2 Dec, an elf city of the ISP account), so the readers are generic (the standalone Dashboard has a button in the Diplo Units view that saves the raw requests).
  const KEY11 = 'illyDiploProd';    // { "<townId>": { name, t (ms), items: [ { name, built, total, end (ms), tx } ] } }  the Consulate's production schedule
  const KEY12 = 'illyDiploUnits';   // { "<townId>": { name, t (ms), pool: [ { n (unit), p (present), g (gold p/h), b (building) } ], types: { "<unit>": "Scout" }, missions: { n (in progress), max } } }
  const KEY13 = 'illyDiploMove';    // { "<townId>": { name, t (ms), out, in: [ { n (count), unit, place, sq ("x|y"), st, end (ms or null), tx } ] } }
  const DIPLO_PROD_URL = '/Town/UnitProduction/12', DIPLO_URL = '/Diplomatic', DIPLO_MOVE_URL = '/Diplomatic/Movements';
  // A unit's cell holds the game's item code ([@i=5|13]) before the name, which tidyCodes turns into 'Item 5|13': only the name is wanted (records saved before this fix are cleaned when drawn).
  const plain = t => String(t == null ? '' : t).replace(/\[@[^\]]*\]/g, '').replace(/^Item \d+\|\d+\s*/, '').replace(/\s+/g, ' ').trim();
  const DM_SECTIONS = [['out', /outbound diplomatic/i, 'Outbound Diplomatic Movements'], ['in', /inbound diplomatic/i, 'Inbound Diplomatic Movements']];
  const readDiploProd = city => readPage(DIPLO_PROD_URL, (b, t) => {
    if (t.length < 40) return false;
    const d = rd(KEY11); d[city.id] = { name: city.name, t: Date.now(), items: parseUnits(b) || [] }; wr(KEY11, d);
    const sv = parseSov(t); if (sv) { const e = rd(KEY17); e[city.id] = { name: city.name, t: Date.now(), u: sv }; wr(KEY17, e); }   // the Consulate page lists the sov bonus of each diplomat unit like the military page does
    return true;
  });
  // The Unit Pool table (header cells Present and Building), the Defensive Summary (Type and Unit) for the kind of each unit, and the Mission Count (In Progress, Max Supported).
  function parseDiploUnits(root) {
    const txt = e => e.textContent.replace(/\s+/g, ' ').trim();
    const pool = [], types = {};
    let missions = null, found = false;
    root.querySelectorAll('table').forEach(tb => {
      if (tb.closest('#dsh-panel')) return;
      for (let r = 0; r < tb.rows.length; r++) {
        const hd = [...tb.rows[r].cells].map(c => txt(c).toLowerCase());
        const iP = hd.findIndex(h => /^present/.test(h)), iB = hd.findIndex(h => /^building/.test(h)), iG = hd.findIndex(h => /^gold/.test(h));
        if (iP >= 0 && iB >= 0) {
          found = true;
          for (let k = r + 1; k < tb.rows.length; k++) {
            const c = [...tb.rows[k].cells];
            if (c.length <= iB) continue;
            const name = plain(txt(c[0])), pr = num(txt(c[iP]));
            if (name && pr != null) pool.push({ n: name, p: pr, g: iG >= 0 ? num(txt(c[iG])) || 0 : 0, b: num(txt(c[iB])) || 0 });
          }
          return;
        }
        const iT = hd.findIndex(h => /^type/.test(h)), iU = hd.findIndex(h => /^unit/.test(h));
        if (iT >= 0 && iU >= 0) {
          for (let k = r + 1; k < tb.rows.length; k++) { const c = [...tb.rows[k].cells]; if (c.length > Math.max(iT, iU)) { const u = plain(txt(c[iU])), t = txt(c[iT]); if (u && t) types[u] = t; } }
          return;
        }
        const iI = hd.findIndex(h => /in progress/.test(h)), iM = hd.findIndex(h => /max supported/.test(h));
        if (iI >= 0 && iM >= 0) {
          for (let k = r + 1; k < tb.rows.length; k++) { const c = [...tb.rows[k].cells]; if (c.length > iM && /mission/i.test(txt(c[0]))) { missions = { n: num(txt(c[iI])) || 0, max: num(txt(c[iM])) || 0 }; break; } }
          return;
        }
      }
    });
    return found ? { pool, types, missions } : null;
  }
  const readDiploUnits = city => readPage(DIPLO_URL, (b, t) => {
    const got = parseDiploUnits(b) || (/diplomatic/i.test(t) && t.length > 60 ? { pool: [], types: {}, missions: null } : null);
    if (!got) return false;
    const d = rd(KEY12); d[city.id] = Object.assign({ name: city.name, t: Date.now() }, got); wr(KEY12, d); return true;
  });
  // The two blocks "Your outbound diplomatic movements" and "Your inbound diplomatic movements": columns Count, Unit, To (or From), Timing, Carrying, View.
  function parseDiploMoves(root) {
    const txt = e => e.textContent.replace(/\s+/g, ' ').trim();
    const out = { out: [], in: [] };
    const blocks = [];
    root.querySelectorAll('fieldset').forEach(fs => { const lg = fs.querySelector(':scope > legend'); if (lg) blocks.push({ head: txt(lg), el: fs }); });
    if (!blocks.length) root.querySelectorAll('h1,h2,h3,h4,b,strong,legend,div,span').forEach(h => {
      if (h.closest('#dsh-panel') || h.children.length > 1 || txt(h).length > 60 || !DM_SECTIONS.some(x => x[1].test(txt(h)))) return;
      const nx = h.nextElementSibling; if (nx) blocks.push({ head: txt(h), el: nx });
    });
    let found = 0;
    blocks.forEach(bl => {
      const sec = DM_SECTIONS.find(x => x[1].test(bl.head));
      if (!sec || bl.el.closest('#dsh-panel')) return;
      found++;
      bl.el.querySelectorAll('table').forEach(tb => {
        let hi = -1;
        for (let r = 0; r < tb.rows.length && hi < 0; r++) if (tb.rows[r].querySelector('th')) hi = r;
        const hd = hi < 0 ? [] : [...tb.rows[hi].cells].map(c => txt(c).toLowerCase());
        const col = re => hd.findIndex(h => re.test(h));
        const ci = { n: col(/^count/), u: col(/^unit/), pl: col(/^(to|from)/), tm: col(/^timing/) };
        for (let r = hi + 1; r < tb.rows.length; r++) {
          const tr = tb.rows[r], c = [...tr.cells];
          if (c.length < 4 || tr.querySelector('th')) continue;
          const at = i => (i >= 0 && c[i] ? txt(c[i]) : '');
          const el = tr.querySelector('[data]');
          let st = null, end = null; const tx = at(ci.tm);
          const d = el ? /(\d{11,})\s*\|\s*(\d{11,})/.exec(el.getAttribute('data') || '') : null;
          if (d) { st = +d[1]; end = +d[2]; }
          if (end == null && tx) { const ms = parseDur(tx); if (ms != null) end = Date.now() + ms; }
          const place = tidyCodes(at(ci.pl)), q = /(-?\d+)\s*\|\s*(-?\d+)/.exec(place);
          out[sec[0]].push({ n: num(at(ci.n)), unit: plain(at(ci.u)), place: place.replace(/^\[?-?\d+\|-?\d+\]?\s*/, ''), sq: q ? q[1] + '|' + q[2] : '', st, end, tx });
        }
      });
    });
    return found ? out : null;
  }
  const readDiploMove = city => readPage(DIPLO_MOVE_URL, b => {
    const got = parseDiploMoves(b);
    if (!got) return false;
    const d = rd(KEY13); d[city.id] = Object.assign({ name: city.name, t: Date.now() }, got); wr(KEY13, d); return true;
  });

  // Diplos Prod: the cities ranked by the time until their diplomatic queue is finished, as the Troops Prod view does.
  function renderDiploProd() {
    const box = panel.querySelector('#dsh-dplist');
    if (!box) return;
    const U = rd(KEY11), R = rd(KEY2), T = rd(KEY15), S = rd(KEY17), cities = dshCities();
    const rec = cities.filter(c => U[c.id]).map(c => {
      const items = U[c.id].items.filter(x => x.end == null || x.end > Date.now()), e = items.length ? lastEnd(items) : null;
      return { c, items, ms: items.length ? remain(e) : -Infinity, units: items.reduce((a, x) => a + (x.total || 0), 0) };
    });
    rec.sort((a, b) => (a.ms === b.ms ? a.c.name.localeCompare(b.c.name, undefined, { numeric: true }) : a.ms == null ? 1 : b.ms == null ? -1 : a.ms - b.ms));
    const unrec = cities.filter(c => !U[c.id]);
    box.innerHTML = '<table class="dsh-wrap"><tr class="h1"><th rowspan="2">#</th><th rowspan="2" style="text-align:left">City</th><th rowspan="2" title="Consulate level">C</th><th colspan="5" style="white-space:nowrap" title="Upkeep reduction (%) per type of the diplomats the town produces">Up ↓ (%)</th><th rowspan="2" style="white-space:normal" title="Sov bonus (%) on the production time of the diplomat types in the queue">Sov Bon<br>(%)</th><th rowspan="2" class="l">Queued</th><th rowspan="2">Time Left</th></tr><tr class="h2">' + DIPLO_COLS.map(c => '<th style="text-align:center" title="Upkeep reduction (%) of the ' + c[0].toLowerCase() + ' the town produces">' + c[1] + '</th>').join('') + '</tr>' +
      rec.map((r, i) => {
        if (!r.items.length) return '<tr class="tot dsh-cityB"><td>' + cityNo(r.c.name, i + 1) + '</td><td>' + esc(shortName(r.c.name)) + '</td><td class="n">' + bldLevel(R, r.c.id, 'Consulate') + '</td><td></td><td></td><td></td><td></td><td></td><td class="n">-</td><td colspan="2" class="dsh-bad" style="text-align:left">Empty</td></tr>';
        const by = {};
        r.items.forEach(x => { const k = plain(x.name); (by[k] = by[k] || []).push(x); });
        return '<tr class="tot dsh-cityB"><td>' + cityNo(r.c.name, i + 1) + '</td><td>' + esc(shortName(r.c.name)) + '</td><td class="n">' + bldLevel(R, r.c.id, 'Consulate') + '</td>' + discCols(T, r.c.id, r.items.map(x => plain(x.name)), diploClassFor(r.c.id), DIPLO_COLS) + sovCity(S, r.c.id, r.items.map(x => plain(x.name)), diploClassFor(r.c.id)) + '<td class="n l">' + fmt(r.units) + '</td><td class="n' + (r.ms != null && r.ms < warnDays() * 86400000 ? ' dsh-bad' : '') + '">' + esc(durTxt(r.ms)) + '</td></tr>' +
          Object.keys(by).map(nm => '<tr><td></td><td style="padding-left:8px;max-width:74px">' + esc(nm) + '</td><td></td>' + discCols(T, r.c.id, [nm], diploClassFor(r.c.id), DIPLO_COLS) + sovUnit(S, r.c.id, nm) + '<td class="n l">' + fmt(by[nm].reduce((a, x) => a + (x.total || 0), 0)) + '</td><td class="n">' + esc(durTxt(remain(lastEnd(by[nm])))) + '</td></tr>').join('');
      }).join('') + '</table>' +
      (unrec.length ? '<div class="dsh-tag" style="padding:4px 6px">Not recorded yet: ' + unrec.map(c => esc(shortName(c.name))).join(', ') + '</div>' : '') +
      (rec.length ? '' : '<div class="dsh-tag" style="padding:6px">Nothing recorded. Use Next City, or open Town, Unit Production (the Consulate) in a city.</div>');
    fixHeadRows(box);
  }
  function drawDiploProd(force) {
    const body = panel.querySelector('#dsh-body'), U = rd(KEY11), cities = dshCities();
    const ae = document.activeElement;
    if (!force && ae && panel.contains(ae) && /^(INPUT|SELECT)$/.test(ae.tagName) && !/^dsh-p-/.test(ae.id)) { renderDiploProd(); return; }
    const nU = cities.filter(c => U[c.id]).length, nE = cities.filter(c => U[c.id] && !U[c.id].items.filter(x => x.end == null || x.end > Date.now()).length).length;
    const html = toolbar() +
      '<div class="dsh-stat">Diplomat production recorded for <b>' + nU + '</b> of ' + cities.length + ' cities &middot; <span class="dsh-bad">' + nE + ' with an empty queue</span></div>' +
      '<div class="dsh-tag">' + DIPLO_COLS.map(c => '<b>' + c[1] + '</b> ' + (c[0] === 'Thief' ? 'Thieves' : c[0])).join(' &middot; ') + ' (Up ↓ %); C before them is the Consulate level</div>' +
      '<div class="dsh-list" id="dsh-dplist"></div><div class="dsh-tag dsh-note">From each city\u2019s Consulate Production page (Town, Unit Production) when it was recorded; soonest first, empty queues on top. Counts down live.</div>';
    if (html !== lastHtml || force) {
      lastHtml = html;
      const pt = panel.scrollTop;
      body.innerHTML = html;
      panel.scrollTop = pt;
      wireBar(body);
    }
    renderDiploProd();
  }

  // Diplo Units: the Unit Pool of every city (present, in production and the gold per hour), the kind of each unit and the missions in progress; a total over the cities on top.
  let duQ = '';   // the search box of Diplo Units: part of a unit name, for example messengers
  function renderDiploUnits() {
    const box = panel.querySelector('#dsh-dulist');
    if (!box) return;
    const D = rd(KEY12), cities = dshCities(), q = duQ.trim().toLowerCase(), hit = u => !q || plain(u.n).toLowerCase().indexOf(q) >= 0;
    const rec = cities.filter(c => D[c.id] && (!q || D[c.id].pool.some(hit)));   // with a search, only the cities that have a matching unit
    const tot = {};
    rec.forEach(c => D[c.id].pool.filter(hit).forEach(u => { const n = plain(u.n), t = tot[n] || (tot[n] = { p: 0, b: 0, g: 0 }); t.p += u.p; t.b += u.b; t.g += u.g; }));
    const names = Object.keys(tot).sort();
    let html = '<table class="dsh-wrap"><tr><th style="text-align:left;max-width:74px">City</th><th>Present</th><th>Building</th><th>Gold p/h</th></tr>';
    html += '<tr class="tot dsh-cityB"><td colspan="4" style="text-align:left">All Cities</td></tr>' +
      (names.length ? names.map(n => '<tr><td style="padding-left:8px;max-width:74px">' + esc(n) + '</td><td class="n">' + fmt(tot[n].p) + '</td><td class="n">' + fmt(tot[n].b) + '</td><td class="n">' + fmt(tot[n].g) + '</td></tr>').join('') : '<tr><td colspan="4" style="text-align:left;padding-left:14px" class="dsh-tag">None</td></tr>');
    rec.forEach(c => {
      const r = D[c.id], ms = r.missions;
      html += '<tr class="tot dsh-cityB"><td colspan="4" style="text-align:left;max-width:74px">' + esc(shortName(c.name)) + (ms ? ' <span class="dsh-tag">&middot; Missions ' + ms.n + ' of ' + ms.max + '</span>' : '') + '</td></tr>' +
        (r.pool.filter(hit).length ? r.pool.filter(hit).map(u => '<tr><td style="padding-left:8px;max-width:74px">' + esc(plain(u.n)) + '</td><td class="n">' + fmt(u.p) + '</td><td class="n">' + fmt(u.b) + '</td><td class="n">' + fmt(u.g) + '</td></tr>').join('')
          : '<tr><td colspan="4" style="text-align:left;padding-left:14px" class="dsh-tag">No diplomatic units</td></tr>');
    });
    const unrec = q ? [] : cities.filter(c => !D[c.id]);
    box.innerHTML = html + '</table>' +
      (unrec.length ? '<div class="dsh-tag" style="padding:4px 6px">Not recorded yet: ' + unrec.map(c => esc(shortName(c.name))).join(', ') + '</div>' : '') +
      (rec.length ? '' : '<div class="dsh-tag" style="padding:6px">' + (q ? 'No city has a unit matching “' + esc(duQ.trim()) + '”.' : 'Nothing recorded. Use Next City, or open Diplomatic, Overview in a city.') + '</div>');
  }
  function drawDiploUnits(force) {
    const body = panel.querySelector('#dsh-body'), D = rd(KEY12), cities = dshCities();
    const ae = document.activeElement;
    if (!force && ae && panel.contains(ae) && /^(INPUT|SELECT)$/.test(ae.tagName) && !/^dsh-p-/.test(ae.id)) { renderDiploUnits(); return; }
    const html = toolbar() +
      '<div class="dsh-stat">Diplomatic units recorded for <b>' + cities.filter(c => D[c.id]).length + '</b> of ' + cities.length + ' cities</div>' +
      '<div><input id="dsh-duq" placeholder="Search Units (for example messengers)" value="' + esc(duQ) + '" style="background:#08111e;color:#eaf3ff;border:1px solid #1f4a6e;border-radius:4px;padding:3px;width:230px"></div>' +
      '<div class="dsh-list" id="dsh-dulist"></div><div class="dsh-tag dsh-note">From each city\u2019s Diplomatic Overview page (Unit Pool and Defensive Summary) when it was recorded. Building = in production; Gold p/h as shown on the page.</div>';
    if (html !== lastHtml || force) {
      lastHtml = html;
      const pt = panel.scrollTop;
      body.innerHTML = html;
      panel.scrollTop = pt;
      wireBar(body);
      const qb = body.querySelector('#dsh-duq'); if (qb) qb.oninput = () => { duQ = qb.value; renderDiploUnits(); };
    }
    renderDiploUnits();
  }

  // Diplo Movements: every city's outbound and inbound diplomatic movements, soonest first; a finished one is not listed.
  function renderDiploMove() {
    const box = panel.querySelector('#dsh-dmlist');
    if (!box) return;
    const D = rd(KEY13), cities = dshCities(), rec = cities.filter(c => D[c.id]);
    let html = '<table class="dsh-wrap"><tr><th style="text-align:left">City</th><th style="text-align:left">Unit</th><th>Count</th><th style="text-align:left">Place</th><th>Square</th><th>Time Left</th></tr>';
    DM_SECTIONS.forEach(sc => {
      const rows = [];
      rec.forEach(c => (D[c.id][sc[0]] || []).forEach(x => { if (x.end == null || x.end > Date.now()) rows.push({ c, x }); }));
      rows.sort((a, b) => (a.x.end == null ? 1 : b.x.end == null ? -1 : a.x.end - b.x.end));
      html += '<tr class="tot dsh-cityB"><td colspan="6" style="text-align:left">' + sc[2] + ' (' + rows.length + ')</td></tr>' +
        (rows.length ? rows.map(r => '<tr><td>' + esc(shortName(r.c.name)) + '</td><td>' + esc(plain(r.x.unit)) + '</td><td class="n">' + (r.x.n == null ? '-' : fmt(r.x.n)) + '</td><td>' + esc(r.x.place) + '</td><td class="n">' + esc(r.x.sq) + '</td><td class="n">' + moveBar(r.x) + '</td></tr>').join('')
          : '<tr><td colspan="6" style="text-align:left;padding-left:14px" class="dsh-tag">None currently</td></tr>');
    });
    const unrec = cities.filter(c => !D[c.id]);
    box.innerHTML = html + '</table>' +
      (unrec.length ? '<div class="dsh-tag" style="padding:4px 6px">Not recorded yet: ' + unrec.map(c => esc(shortName(c.name))).join(', ') + '</div>' : '') +
      (rec.length ? '' : '<div class="dsh-tag" style="padding:6px">Nothing recorded. Use Next City, or open Diplomatic, Movements in a city.</div>');
  }
  function drawDiploMove(force) {
    const body = panel.querySelector('#dsh-body'), D = rd(KEY13), cities = dshCities();
    const ae = document.activeElement;
    if (!force && ae && panel.contains(ae) && /^(INPUT|SELECT)$/.test(ae.tagName) && !/^dsh-p-/.test(ae.id)) { renderDiploMove(); return; }
    const html = toolbar() +
      '<div class="dsh-stat">Diplomatic movements recorded for <b>' + cities.filter(c => D[c.id]).length + '</b> of ' + cities.length + ' cities</div>' +
      '<div class="dsh-list" id="dsh-dmlist"></div><div class="dsh-tag dsh-note">From each city\u2019s Diplomatic, Movements page when it was recorded. Time Left counts down live; a finished movement is not listed.</div>';
    if (html !== lastHtml || force) {
      lastHtml = html;
      const pt = panel.scrollTop;
      body.innerHTML = html;
      panel.scrollTop = pt;
      wireBar(body);
    }
    renderDiploMove();
  }

  // ---------- Code Red (the compact view; a tester's suggestion, 2 Dec): one row per city that needs attention, a red letter for each thing wrong, nothing when it is fine ----------
  // RP, W, C, I, S and F = Research, Wood, Clay, Iron, Stone or Food is losing stock every hour (a negative Net Balance /h), T = no troop queue, D = no diplomat queue, P = no production queue.
  // It reads the records the other views keep; a city that has not been recorded for a letter shows a gray ? there.
  const CR_RES = { RP: 'Research', W: 'Wood', C: 'Clay', I: 'Iron', S: 'Stone', F: 'Food' };
  // The letters carry the class dsh-bad so that the page theme (UI.user.js, which colours every span that is not red, bad, gold ...) leaves their red alone.
  const CR_GO = { R: 'net', T: 'troops', D: 'dprod', P: 'queue', M: 'net', MR: 'magic', MG: 'magic' };   // where a red letter leads
  const CR_COLS = [['R', 'Resources'], ['M', 'Mana'], ['T', 'Troops'], ['D', 'Diplos'], ['P', 'Production'], ['MR', 'No active rune'], ['MG', 'No active geo spell']];   // the R column shows the letters of the resources that are negative
  function codeRed(c) {   // one entry per letter: a text (red: what is wrong), null (fine) or undefined (not recorded)
    const Rr = rd(KEY2), q5 = rd(KEY5), q6 = rd(KEY6), q11 = rd(KEY11), now = Date.now();
    const live = it => (it || []).filter(x => x.end == null || x.end > now).length;
    const res = Rr[c.id] && Rr[c.id].res, out = {};
    if (res) {
      const neg = Object.keys(CR_RES).filter(L => !crRx().has(L) && res[CR_RES[L]] && res[CR_RES[L]].balance < 0);
      out.R = neg.length ? neg.map(L => CR_RES[L] + ' ' + fmt(Math.round(res[CR_RES[L]].balance)) + ' per hour').join(', ') : null;
      out.Rshow = neg.join(' ');
      out.M = res.Mana && res.Mana.balance != null ? (res.Mana.balance < 0 ? 'Mana ' + fmt(Math.round(res.Mana.balance)) + ' per hour' : null) : undefined;   // its own column (user, 3 Dec)
    } else { out.R = undefined; out.M = undefined; }
    out.T = q6[c.id] ? (live(q6[c.id].items) ? null : 'No troop queue') : undefined;
    out.D = q11[c.id] ? (live(q11[c.id].items) ? null : 'No diplomat queue') : undefined;
    out.P = q5[c.id] ? (live(q5[c.id].items) ? null : 'No production queue') : undefined;
    const q18 = rd(KEY18)[c.id];   // Magic (complaint 14): MR = no rune is active in the city, MG = no geomancy spell is active
    out.MR = q18 ? (q18.runes.length ? null : 'No active rune') : undefined;
    out.MG = q18 ? (q18.geo.length ? null : 'No active geo spell') : undefined;
    return out;
  }
  // For CityGrid (complaint 13, 3 Dec): the red Code Red letters of a city by its town id, as one string such as "R T D P" (R = a resource is losing stock, T, D, P = no troop, diplomat or production queue); '' when the city is fine or not recorded.
  window.illyCodeRed = id => { try { const c = dshCities().find(x => x.id === String(id)); if (!c) return ''; if (crOff()) return ''; const ex = crEx(), k = codeRed(c); return CR_COLS.filter(x => !ex.has(x[0]) && typeof k[x[0]] === 'string').map(x => x[0]).join(' '); } catch (e) { return ''; } };
  function renderCodeRed() {
    const box = panel.querySelector('#dsh-crlist');
    if (!box) return;
    const cities = dshCities(), crW = k => { const w = k === 'R' ? 48 : 34; return 'width:' + w + 'px;min-width:' + w + 'px;max-width:' + w + 'px;padding-left:2px;padding-right:2px'; };   // narrow columns (user, 3 Dec); R is wider for 'RP F'
    const rows = cities.map(c => ({ c, k: codeRed(c) })).map(r => Object.assign(r, { n: CR_COLS.filter(x => typeof r.k[x[0]] === 'string').length }));
    const flagged = rows.filter(r => r.n > 0).sort((a, b) => a.c.name.localeCompare(b.c.name, undefined, { numeric: true }));
    const unrec = rows.filter(r => r.n === 0 && CR_COLS.some(x => r.k[x[0]] === undefined));
    box.innerHTML = (flagged.length
      ? '<table class="dsh-wrap" style="width:auto"><tr><th style="text-align:left">City</th>' + CR_COLS.map(x => '<th title="' + x[1] + '" style="' + crW(x[0]) + '">' + x[0] + '</th>').join('') + '</tr>' +
        flagged.map(r => '<tr><td><div style="max-width:84px">' + esc(shortName(r.c.name)) + '</div></td>' + CR_COLS.map(x => {
          const v = r.k[x[0]];
          return '<td class="n' + (typeof v === 'string' ? ' dsh-cr' : '') + '" style="' + crW(x[0]) + '"' + (typeof v === 'string' ? ' title="' + esc(v) + '"' : '') + '>' + (typeof v === 'string' ? (x[0] === 'R' ? r.k.Rshow.split(' ').map(l => '<span class="dsh-go dsh-bad" data-go="net" data-k="' + CR_RES[l] + '">' + l + '</span>').join(' ') : '<span class="dsh-go dsh-bad" data-go="' + CR_GO[x[0]] + '">' + x[0] + '</span>') : v === undefined ? '<span class="dsh-tag">?</span>' : '') + '</td>';
        }).join('') + '</tr>').join('') + '</table>'
      : '<div class="dsh-tag" style="padding:8px">' + (rows.some(r => CR_COLS.some(x => r.k[x[0]] !== undefined)) ? 'All clear: no recorded city needs attention.' : 'Nothing recorded yet. Use Next City.') + '</div>') +
      (unrec.length ? '<div class="dsh-tag" style="padding:4px 6px">Not fully recorded yet: ' + unrec.map(r => esc(shortName(r.c.name))).join(', ') + '</div>' : '');
    // A red letter opens the view where that thing is seen: a resource letter opens Net Balance /h sorted on that resource (the most negative first), T opens Troops Prod, D Diplos Prod and P T2 Gears.
    box.querySelectorAll('[data-go]').forEach(el => { el.onclick = () => { view = el.getAttribute('data-go'); const k = el.getAttribute('data-k'); if (k) { sortKey = k; sortDir = 1; } lastHtml = ''; draw(true); }; });
  }
  function drawCodeRed(force) {
    const body = panel.querySelector('#dsh-body'), cities = dshCities();
    const n = cities.map(c => codeRed(c)).filter(k => CR_COLS.some(x => typeof k[x[0]] === 'string')).length;
    const html = toolbar() +
      '<div class="dsh-stat"><span class="' + (n ? 'dsh-bad' : '') + '">' + n + ' of ' + cities.length + ' cities need attention</span></div>' +
      '<div class="dsh-tag" style="margin:2px 0 4px"><b>R</b> = <b>RP</b> Research, <b>W</b> Wood, <b>C</b> Clay, <b>I</b> Iron, <b>S</b> Stone, <b>F</b> Food &middot; <b>M</b> Mana &middot; <b>T</b> Troops &middot; <b>D</b> Diplos &middot; <b>P</b> Production</div>' +
      '<div class="dsh-list" id="dsh-crlist"></div>';
    if (html !== lastHtml || force) {
      lastHtml = html;
      const pt = panel.scrollTop;
      body.innerHTML = html;
      panel.scrollTop = pt;
      wireBar(body);
    }
    renderCodeRed();
  }

  // ---------- R/B: the buildings being upgraded and the research in progress of every city (the Next Events box) ----------
  // The box (div#NextEvents, a table; read from a saved copy, 2 Dec) holds one row per queue: a building row has a link to #/Town/Map and the text "Upgrading <building> to Level <n>", a research row a link to
  // #/Research and "None" when idle; a running one has a span.progTime[data="startMs|endMs"] beside its name. It belongs to the active city only, so it is read from the page after the city has been switched.
  const KEY14 = 'illyEventsSync';   // { "<townId>": { name, t (ms), b: [ { name, st, end, tx } ] (buildings), r: [ same ] (research) } }
  function parseEvents() {
    const root = document.getElementById('NextEvents');
    if (!root) return null;
    const out = { b: [], r: [] };
    root.querySelectorAll('tr').forEach(tr => {
      const ab = tr.querySelector('a[href*="Town/Map"]'), ar = tr.querySelector('a[href*="#/Research"]'), kind = ab ? 'b' : ar ? 'r' : null;
      if (!kind) return;
      const cell = tr.querySelector('td[colspan]') || tr.cells[tr.cells.length - 1];
      if (!cell) return;
      const pt = cell.querySelector('.progTime[data]');
      const sp = [...cell.querySelectorAll('span')].filter(x => !x.classList.contains('progTime'));
      let name = (sp[0] ? sp[0].textContent : cell.textContent).replace(/\s+/g, ' ').trim();
      if (!pt || /^none$/i.test(name)) return;   // an idle slot
      if (!name) name = ((ab || ar).getAttribute('title') || '').trim();
      const d = /(\d{11,})\s*\|\s*(\d{11,})/.exec(pt.getAttribute('data') || '');
      out[kind].push({ name, st: d ? +d[1] : null, end: d ? +d[2] : null, tx: pt.textContent.replace(/\s+/g, ' ').trim() });
    });
    return out;
  }
  function recEvents(city) {
    if (!city) return false;
    const got = parseEvents();
    if (!got) return false;
    const d = rd(KEY14), sig = JSON.stringify([got.b, got.r]);
    if ((got.b.length || got.r.length) && Object.keys(d).some(id => id !== city.id && JSON.stringify([d[id].b, d[id].r]) === sig)) return false;   // the old city's box may still be showing right after a switch
    d[city.id] = { name: city.name, t: Date.now(), b: got.b, r: got.r };
    wr(KEY14, d);
    return true;
  }
  const rbName = t => String(t || '').replace(/^Upgrading\s+/i, '').replace(/^Researching\s+/i, '').trim();
  let rbFold = {};   // which blocks are minimised with the - (kept in this browser)
  try { rbFold = JSON.parse(localStorage.getItem('illyRBFold') || '{}') || {}; } catch (e) { rbFold = {}; }
  function renderRB() {
    const box = panel.querySelector('#dsh-rblist');
    if (!box) return;
    const D = rd(KEY14), cities = dshCities(), rec = cities.filter(c => D[c.id]), now = Date.now();
    let html = '<table class="dsh-wrap"><tr><th style="text-align:left">City</th><th style="text-align:left">Slot 1</th><th style="text-align:left">Slot 2</th></tr>';
    const idle = [];
    [['b', 'Buildings'], ['r', 'Research']].forEach(sc => {
      const rows = [], none = [];
      rec.forEach(c => { const live = (D[c.id][sc[0]] || []).filter(x => x.end == null || x.end > now); if (live.length) live.forEach(x => rows.push({ c, x })); else none.push(c); });
      // A town's queues stay together, two slots side by side on its line (user, 2 Dec, item 9): towns in the game's order, a town's items soonest first, a third item goes on a line of its own.
      const slotCell = x => x ? '<td style="text-align:left"><div>' + esc(rbName(x.name)) + '</div>' + moveBar(x) + '</td>' : '<td></td>';
      const lines = [];
      rec.forEach(c => { const live = (D[c.id][sc[0]] || []).filter(x => x.end == null || x.end > now).sort((a, b) => (a.end == null ? 1 : b.end == null ? -1 : a.end - b.end)); for (let i = 0; i < live.length; i += 2) lines.push('<tr><td>' + (i ? '' : '<div style="max-width:84px">' + esc(shortName(c.name)) + '</div>') + '</td>' + slotCell(live[i]) + slotCell(live[i + 1]) + '</tr>'); });
      const folded = !!rbFold[sc[0]];
      html += '<tr class="tot dsh-cityB"><td colspan="3" style="text-align:left"><span class="dsh-go" data-fold="' + sc[0] + '" title="' + (folded ? 'Show' : 'Minimise') + '" style="display:inline-block;width:16px;text-align:center;font-weight:700">' + (folded ? '+' : '−') + '</span> ' + sc[1] + ' (' + rows.length + ')</td></tr>' +
        (folded ? '' : rows.length ? lines.join('')
          : '<tr><td colspan="3" style="text-align:left;padding-left:14px" class="dsh-tag">None currently</td></tr>');
      idle.push([sc[1], folded ? [] : none]);
    });
    const unrec = cities.filter(c => !D[c.id]);
    box.innerHTML = html + '</table>' +
      idle.filter(x => x[1].length).map(x => '<div class="dsh-tag" style="padding:4px 6px"><span class="dsh-bad">No ' + x[0].toLowerCase() + ' running:</span> ' + x[1].map(c => esc(shortName(c.name))).join(', ') + '</div>').join('') +
      (unrec.length ? '<div class="dsh-tag" style="padding:4px 6px">Not recorded yet: ' + unrec.map(c => esc(shortName(c.name))).join(', ') + '</div>' : '') +
      (rec.length ? '' : '<div class="dsh-tag" style="padding:6px">Nothing recorded. Use Next City.</div>');
    box.querySelectorAll('[data-fold]').forEach(el => { el.onclick = () => { const k = el.getAttribute('data-fold'); rbFold[k] = !rbFold[k]; try { localStorage.setItem('illyRBFold', JSON.stringify(rbFold)); } catch (e) { /* not remembered */ } renderRB(); }; });
  }
  // Magic view (complaint 14): one row per city with the active rune and the active geo spells, from the Active Spells page; a city without one shows a red None (the same cities get MR or MG in Code Red).
  function renderMagic() {
    const box = panel.querySelector('#dsh-maglist');
    if (!box) return;
    const D = rd(KEY18), cities = dshCities(), rec = cities.filter(c => D[c.id]);
    const nm = s => esc(shortName(magName(s)));
    // Total (user, 3 Dec): coloured on a gradient from near white (the lowest) to the theme colour (the highest), as in the Overview: gold in Hybrid BG and Black and Gold, the theme's own colour in the others
    const th = getTheme(), lo = [242, 242, 242], hi = gradRGB() ? gradRGB() : (th === 'gold' || th === 'hybrid') ? [212, 168, 75] : THEME_TINTS[th] ? [1, 3, 5].map(k => Math.round(parseInt(THEME_TINTS[th].slice(k, k + 2), 16) * 0.85)) : [45, 226, 230];
    const tv = rec.reduce((a, c) => a.concat(D[c.id].geo.map(x => x.tot).filter(v => v != null)), []), tmn = Math.min.apply(null, tv), tmx = Math.max.apply(null, tv);
    const totStyle = v => 'text-align:left' + (v != null && tmx > tmn ? ';color:rgb(' + lo.map((c, k) => Math.round(c + (hi[k] - c) * (v - tmn) / (tmx - tmn))).join(',') + ') !important' : '');
    const geoBase = b => String(b || '').replace(/\s+in (any|another) (city|town)/i, '').replace(/^\+/, '').replace(/\b(Food|Wood|Clay|Iron|Stone)\b/g, m => m[0]).trim();   // "+8% Food in any city" is shown as "8% F"
    const none = t => '<tr><td colspan="6" style="text-align:left"><span class="dsh-bad">' + t + '</span></td></tr>';
    const city = c => { const d = D[c.id];
      return '<tr class="tot dsh-cityB"><td colspan="6" style="text-align:left">' + esc(shortName(c.name)) + '</td></tr>' +
        (d.runes.length ? d.runes.map(x => '<tr><td style="text-align:left">' + esc(x.n) + (x.c > 1 ? ' &times;' + x.c : '') + '</td><td style="text-align:left">Rune</td><td style="text-align:left">' + esc(shortName(c.name)) + '</td><td style="text-align:left">' + esc((x.base || '').replace(/^(\d[\d,]*) vs (\w).*$/, '$1$2')) + '</td><td></td><td></td></tr>').join('') : none('No active rune')) +
        (d.geo.length ? d.geo.map(x => '<tr><td style="text-align:left">' + esc(x.n) + (x.c > 1 ? ' &times;' + x.c : '') + '</td><td style="text-align:left">' + 'Def' + '</td><td style="text-align:left">' + (x.to ? nm(x.to) : '-') + (x.by === 'Others' ? ' (from ' + nm(x.from) + ')' : '') + '</td><td style="text-align:left">' + esc(geoBase(x.base)) + '</td><td style="text-align:left">' + (x.rb != null ? x.rb + '%' : 'None') + '</td><td style="' + totStyle(x.tot) + '">' + (x.tot != null ? x.tot + '%' : '') + '</td></tr>').join('') : none('No Geo')); };
    box.innerHTML = '<table class="dsh-wrap"><tr><th style="text-align:left">Spell</th><th style="text-align:left">Spell Type</th><th style="text-align:left">Target City</th><th style="text-align:left">Base</th><th style="text-align:left">Bonus</th><th style="text-align:left">Total</th></tr>' +
      rec.map(city).join('') + '</table>' +
      (cities.length > rec.length ? '<div class="dsh-tag" style="padding:4px 6px">Not recorded yet: ' + cities.filter(c => !D[c.id]).map(c => esc(shortName(c.name))).join(', ') + '</div>' : '') +
      (rec.length ? '' : '<div class="dsh-tag" style="padding:6px">Nothing recorded. Use Next City with Magic ticked.</div>');
  }
  function drawMagic(force) {
    const body = panel.querySelector('#dsh-body'), D = rd(KEY18), cities = dshCities();
    const ae = document.activeElement;
    if (!force && ae && panel.contains(ae) && /^(INPUT|SELECT)$/.test(ae.tagName) && !/^dsh-p-/.test(ae.id)) { renderMagic(); return; }
    const html = toolbar() +
      '<div class="dsh-stat">Magic recorded for <b>' + cities.filter(c => D[c.id]).length + '</b> of ' + cities.length + ' cities</div>' +
      '<div class="dsh-list" id="dsh-maglist"></div><div class="dsh-tag dsh-note">From each city\u2019s Active Spells page (Magic, Active Spells) when it was recorded: the spells of the Runes and Geomancy schools under Friendly Spells.</div>';
    if (html !== lastHtml || force) {
      lastHtml = html;
      const pt = panel.scrollTop;
      body.innerHTML = html;
      panel.scrollTop = pt;
      wireBar(body);
    }
    renderMagic();
  }
  function drawRB(force) {
    const body = panel.querySelector('#dsh-body'), D = rd(KEY14), cities = dshCities();
    const ae = document.activeElement;
    if (!force && ae && panel.contains(ae) && /^(INPUT|SELECT)$/.test(ae.tagName) && !/^dsh-p-/.test(ae.id)) { renderRB(); return; }
    const html = toolbar() +
      '<div class="dsh-stat">Buildings and research recorded for <b>' + cities.filter(c => D[c.id]).length + '</b> of ' + cities.length + ' cities</div>' +
      '<div class="dsh-list" id="dsh-rblist"></div><div class="dsh-tag dsh-note">From each city\u2019s Next Events box when it was recorded. Time Left counts down live; a finished one is not listed.</div>';
    if (html !== lastHtml || force) {
      lastHtml = html;
      const pt = panel.scrollTop;
      body.innerHTML = html;
      panel.scrollTop = pt;
      wireBar(body);
    }
    renderRB();
  }

  // ---------- hub inventory view (/Trade/HubInventory?HubId=N&Subtype=K: the goods held in each Trade Hub, one request per hub and tab) ----------
  // The page answers a plain request (user-checked 30 Nov; HubId=0 is All Hubs); the hub list is its select#HubId. A table whose header row holds Quantity lists one item per row (cells: icon, name, Quantity, ...).
  const KEY8 = 'illyHubSync';        // { byAcct: { "<player id>": { t (ms), hubs: { "<hubId>": { name, items: { "<item>": { c: tab id, n: quantity } } } } } } }  the hub goods of each account apart
  // The hub goods belong to the account that was logged in when they were read (the game's own PlayerId), so another account in the same browser never sees them. A record from before 0.9.1 (no owner) is not used; the hubs are read again.
  const acctId = () => String(window.PlayerId || 'unknown');
  const hubData = () => { const a = rd(KEY8); return (a.byAcct && a.byAcct[acctId()]) || {}; };
  // Inventory Accounts (user, 3 Dec): 'this' (default) shows the logged-in account only; 'both' adds every other account recorded in this browser: the cities of the other account that have an inventory record (the cities are recorded by townId, whoever was logged in) and its hub goods, added up per hub (the same hub holds goods for each account). Saved as localStorage illyInvScope.
  const invBoth = () => { try { return localStorage.getItem('illyInvScope') === 'both'; } catch (e) { return false; } };
  // Default Trade Hub choices (user, 3 Dec): the hubs where this account has at least 1 trader; when it has none anywhere (read 3 Dec on a second account: every hub reads Traders: 0) all of its hubs are listed, so the row is never just None.
  // Traders per hub from the trader cities (user, 3 Dec): while a city is active, the Hub Inventory dropdown shows "Traders: N" for that city only, so every city's count is recorded as it is visited (Next City) and a hub's traders are the sum over the cities. A hub that has no city record yet falls back to the count saved with the hub.
  const KEYTC = 'illyHubTraders';   // { "<player id>": { "<hubId>": { "<townId>": { name, n } } } }
  const hubTC = () => (rd(KEYTC)[acctId()]) || {};
  const trCities = () => [];   // the Trader Cities setting was removed (user, 3 Dec): every city is read
  const hubTraders = id => { const tc = hubTC()[id], H = hubData().hubs || {}, tr = trCities(); if (tc) return Object.keys(tc).filter(k => !tr.length || tr.indexOf(k) >= 0).reduce((a, k) => a + (tc[k].n || 0), 0); return H[id] ? H[id].traders : null; };
  const hubMenuOff = () => { try { return localStorage.getItem('illyHubMenuOff') === '1'; } catch (e) { return false; } };   // Settings: leave Select Trade Hub out of the Illy menu (user, 3 Dec)
  const hubChoices = () => { const H = hubData().hubs || {}, ids = Object.keys(H), t = ids.filter(id => { const n = hubTraders(id); return n == null || n >= 1; }); return t.length ? t : ids; };
  const invExcl = () => { try { return new Set(JSON.parse(localStorage.getItem('illyInvExclude') || '[]')); } catch (e) { return new Set(); } };   // accounts left out of Both Accounts (user, 3 Dec: another player's account in the same browser)
  // The name of each account (user, 3 Dec): the game's window.CurPlayerName next to window.PlayerId, saved every time so the account list can show names. localStorage illyAcctNames { "<player id>": "<name>" }.
  const noteAcctName = () => { try { const n = window.CurPlayerName || String(window.YourPlayerLink || '').split('|')[0], id = window.PlayerId; /* YourPlayerLink reads Name|Id|Alliance|... */ if (n && id) { const a = rd('illyAcctNames'); if (a[id] !== n) { a[id] = n; wr('illyAcctNames', a); } } } catch (e) { /* no name yet */ } };
  const invCities = () => {
    noteAcctName();
    const cs = dshCities(), I = rd(KEY4), me = acctId(), have = new Set(cs.map(c => c.id)); let ch = false;
    cs.forEach(c => { if (I[c.id] && !I[c.id].acct) { I[c.id].acct = me; ch = true; } });   // an older record of a city of this account gets this account's id
    if (ch) wr(KEY4, I);
    if (!invBoth()) return cs;
    const ex = invExcl();
    return cs.concat(Object.keys(I).filter(id => !have.has(id) && I[id] && I[id].items && I[id].acct && !ex.has(I[id].acct)).map(id => ({ id, name: I[id].name || id, selected: false, xy: '' })));
  };
  const acctList = () => {   // every account this browser has seen, this one included, for the Excluded Accounts tick boxes
    invCities();   // names this account first
    const me = acctId(), N = rd('illyAcctNames'), by = rd(KEY8).byAcct || {}, I = rd(KEY4), A = {};
    Object.keys(N).forEach(k => { A[k] = 1; }); Object.keys(by).forEach(k => { A[k] = 1; }); Object.keys(I).forEach(k => { if (I[k] && I[k].acct) A[I[k].acct] = 1; }); acctOffSet().forEach(k => { A[k] = 1; });
    A[me] = 1; delete A.unknown;
    return Object.keys(A).map(id => ({ id, label: (N[id] || 'Player ' + id) + (id === me ? ' (logged in now)' : '') }));
  };
  const invAccts = () => {   // the other accounts this browser has seen (a name is saved when the Dashboard draws on an account), each with its recorded city count
    invCities();   // names this account and tags the older records of its own cities first
    const me = acctId(), I = rd(KEY4), by = rd(KEY8).byAcct || {}, N = rd('illyAcctNames'), A = {};
    Object.keys(N).forEach(k => { A[k] = []; });
    Object.keys(by).forEach(k => { A[k] = A[k] || []; });
    Object.keys(I).forEach(cid => { const r = I[cid]; if (r && r.items && r.acct) (A[r.acct] = A[r.acct] || []).push(r.name || cid); });
    delete A[me]; delete A.unknown;
    return Object.keys(A).map(id => { const n = A[id].length; return { id, label: (N[id] || 'Player ' + id) + (n ? ' (' + n + (n > 1 ? ' cities' : ' city') + ')' : ' (no inventory recorded yet)') }; });
  };
  const hubDataV = () => { const D = hubData(); if (!invBoth()) return D; const by = rd(KEY8).byAcct || {}, ex = invExcl(), out = { t: D.t || 0, hubs: {} }; Object.keys(by).forEach(k => { if (k !== acctId() && ex.has(k)) return; const h = by[k].hubs || {}; out.t = Math.max(out.t, by[k].t || 0); Object.keys(h).forEach(id => { const o = out.hubs[id] || (out.hubs[id] = { name: h[id].name, items: {} }); Object.keys(h[id].items || {}).forEach(n => { const it = h[id].items[n]; o.items[n] = o.items[n] ? { c: it.c, n: o.items[n].n + it.n } : { c: it.c, n: it.n }; }); }); }); return out; };
  const saveHubData = data => { const a = rd(KEY8), all = a.byAcct ? a : { byAcct: {} }; all.byAcct[acctId()] = data; wr(KEY8, all); };
  const HUBTABS = [0, 7, 1, 2, 3, 4, 5, 6];
  const HUBCAT = { 0: 'Resources', 7: 'Mounts', 1: 'Weapons', 2: 'Armour', 3: 'Anatomies', 4: 'Minerals', 5: 'Herbs', 6: 'Exotic/Elemental' };
  let hubQ = '', hubCat = 'all', hubSel = 'all', hubSort = 'cat', hubDir = 1;
  const hubOpen = new Set();
  // The traders of a hub (user, 3 Dec): the dropdown's "Traders: N" counts only the active city (0 in a city without traders), so the number is read from the small table of the hub's own page instead: header This Town | All Towns, then Traders and Caravans twice, then one row of four numbers; the third is the traders in all of the account's towns.
  const hubTradersOf = (doc, idx) => { const t = [...doc.querySelectorAll('table')].find(x => !x.querySelector('table') && /All Towns/i.test(x.textContent) && /Traders/i.test(x.textContent) && x.textContent.length < 400); if (!t) return null; const r = [...t.rows].reverse().find(x => x.cells.length === 4 && [...x.cells].every(c => /^[\d,]+$/.test(c.textContent.trim()))); return r ? +r.cells[idx == null ? 2 : idx].textContent.replace(/,/g, '') : null; };
  async function updateHubs(quiet, inline) {   // quiet: no message when it succeeds; inline: called by Update All Cities, which already holds the busy flag
    if (busy && !inline) return;
    if (thisOff()) return;
    if (!inline) { busy = true; single = false; stop = false; cDone = 0; cFails = 0; cStart = Date.now(); }
    try {
      setStatus('Hubs: list');
      const doc0 = new DOMParser().parseFromString(await getPage('/Trade/HubInventory?HubId=0&Subtype=0'), 'text/html');
      const list = [...doc0.querySelectorAll('select#HubId option')].filter(o => o.value !== '0').map(o => ({ id: o.value, name: o.textContent.replace(/\s+/g, ' ').replace(/\s*\[in .*$/, '').trim(), traders: +((o.textContent.match(/Traders:\s*(\d+)/) || [])[1] || 0) }));   // the option reads "Name [in Region] Traders: 1 Goods: ... Caravans: 0" (read 3 Dec)
      if (!list.length) { toast('No hubs found on the Hub Inventory page.'); return; }
      const data = { t: Date.now(), hubs: {} };
      for (const h of list) {
        if (stop) break;
        const items = {};
        for (const sub of HUBTABS) {
          if (stop) break;
          setStatus('Hubs ' + (list.indexOf(h) + 1) + ' of ' + list.length);
          try {
            const doc = new DOMParser().parseFromString(await getPage('/Trade/HubInventory?HubId=' + h.id + '&Subtype=' + sub), 'text/html');
            if (h.tAll == null) { const tt = hubTradersOf(doc); if (tt != null) h.tAll = tt; }
            const tb = [...doc.querySelectorAll('table')].find(t => t.rows[0] && /quantity/i.test(t.rows[0].textContent));
            if (!tb) { cFails++; continue; }
            [...tb.rows].slice(1).forEach(tr => {
              const c = tr.cells;
              if (c.length < 3) return;
              const name = c[1].textContent.replace(/\s+/g, ' ').trim(), q = num(c[2].textContent);
              if (!name || /^total$/i.test(name) || q == null || q <= 0) return;
              if (!items[name]) items[name] = { c: sub, n: q };
            });
            cDone++;
          } catch (e) { console.error('[Dashboard] hub ' + h.name + ' tab ' + sub, e); cFails++; }
          await sleep(400);
        }
        data.hubs[h.id] = { name: h.name, traders: h.tAll != null ? h.tAll : h.traders, items };   // traders: all towns when the hub page gave it, else the dropdown's count for the active city
      }
      if (stop) { if (!quiet) toast('Hub update stopped; nothing was saved.'); return; }
      saveHubData(data);
      if (!quiet) toast('Hubs updated: ' + list.length + ' hubs, ' + cDone + ' pages' + (cFails ? ', ' + cFails + ' not read' : '') + '.');
    } catch (e) { console.error('[Dashboard] hubs', e); toast('Hub update failed: ' + e.message); }
    finally { if (!inline) { busy = false; status = ''; draw(true); } }
  }
  function renderHubList() {
    const box = panel.querySelector('#dsh-hlist');
    if (!box) return;
    const D = hubDataV(), hubs = D.hubs || {}, q = hubQ.trim().toLowerCase();
    const agg = {};
    Object.keys(hubs).filter(id => hubSel === 'all' || hubSel === id).forEach(id => {
      Object.keys(hubs[id].items).forEach(n => {
        const it = hubs[id].items[n];
        if (!typeOk(hubCat, n, it.c)) return;
        if (q && n.toLowerCase().indexOf(q) < 0) return;
        const a = agg[n] || (agg[n] = { n, c: it.c, total: 0, by: [] });
        a.total += it.n; a.by.push({ hub: hubs[id].name, n: it.n });
      });
    });
    const rows = Object.values(agg);
    rows.sort((a, b) => {
      const r = hubSort === 'total' ? a.total - b.total : hubSort === 'name' ? a.n.localeCompare(b.n) : itemCmp(a, b);
      return hubDir * (r || a.n.localeCompare(b.n));
    });
    const arrow = k => hubSort === k ? (hubDir > 0 ? ' ▲' : ' ▼') : '';
    box.innerHTML = '<table><tr><th data-s="name">Item' + arrow('name') + '</th><th data-s="cat">Type' + arrow('cat') + '</th><th data-s="total">Total' + arrow('total') + '</th><th class="l">Where</th></tr>' +
      rows.map(r => {
        r.by.sort((a, b) => b.n - a.n);
        const open = hubOpen.has(r.n), list = (open ? r.by : r.by.slice(0, 3)).map(x => esc(x.hub) + ' ' + fmt(x.n)).join(', ') + (!open && r.by.length > 3 ? ' +' + (r.by.length - 3) + ' more' : '');
        return '<tr data-i="' + esc(r.n) + '" style="cursor:pointer"><td>' + esc(r.n) + '</td><td class="dsh-tag">' + itemType(r.n, r.c) + '</td><td class="n">' + fmt(r.total) + '</td><td class="dsh-tag" style="white-space:normal">' + list + '</td></tr>';
      }).join('') + '</table>' +
      (rows.length ? '' : '<div class="dsh-tag" style="padding:6px">' + (Object.keys(hubs).length ? 'No items match.' : 'Nothing recorded. Press Update Hubs.') + '</div>');
    box.querySelectorAll('th[data-s]').forEach(h => { h.onclick = () => { const k = h.getAttribute('data-s'); if (hubSort === k) hubDir = -hubDir; else { hubSort = k; hubDir = k === 'total' ? -1 : 1; } renderHubList(); }; });
    box.querySelectorAll('tr[data-i]').forEach(r => { r.onclick = () => { const n = r.getAttribute('data-i'); if (hubOpen.has(n)) hubOpen.delete(n); else hubOpen.add(n); renderHubList(); }; });
  }
  function drawHub(force) {
    const body = panel.querySelector('#dsh-body'), D = hubDataV(), hubs = D.hubs || {};
    const ae = document.activeElement;
    if (!force && ae && panel.contains(ae) && /^(INPUT|SELECT)$/.test(ae.tagName) && !/^dsh-p-/.test(ae.id)) return;   // do not redraw under the cursor while typing
    const sty = 'background:#08111e;color:#eaf3ff;border:1px solid #1f4a6e;border-radius:4px;padding:3px';
    const html = toolbar(invTabs()) +
      '<div class="dsh-stat">Hubs recorded: <b>' + Object.keys(hubs).length + '</b>' + (D.t ? ' &middot; ' + new Date(D.t).toISOString().slice(0, 16).replace('T', ' ') : '') + '</div>' +
      '<div><input id="dsh-hq" placeholder="Search Items" value="' + esc(hubQ) + '" style="' + sty + ';width:140px"> ' +
      '<select id="dsh-hcat" style="' + sty + '"><option value="all">All Types</option>' + [['gear', 'Gear (Weapons, Armours, Mounts)']].concat(TYPE_LIST.map(t => [t, t])).map(o => '<option value="' + o[0] + '"' + (hubCat === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select> ' +
      '<select id="dsh-hsel" style="' + sty + '"><option value="all">All Hubs</option>' + Object.keys(hubs).map(id => '<option value="' + id + '"' + (hubSel === id ? ' selected' : '') + '>' + esc(hubs[id].name) + '</option>').join('') + '</select></div>' +
      '<div class="dsh-list" id="dsh-hlist"></div><div class="dsh-tag dsh-note">The goods held in each Trade Hub, read from its Inventory page when Update Hubs was pressed (every hub, all eight tabs, about 20 seconds). Total adds the hubs in the filter; click a row to list every hub, a heading to sort.</div>';
    if (html !== lastHtml || force) {
      lastHtml = html;
      const pt = panel.scrollTop;
      body.innerHTML = html;
      panel.scrollTop = pt;
      wireBar(body);
      wireInvTabs(body); wireExpInv(body);
      const hu = body.querySelector('#dsh-hubupd'); if (hu) hu.onclick = () => updateHubs();
      body.querySelector('#dsh-hq').oninput = e => { hubQ = e.target.value; renderHubList(); };
      body.querySelector('#dsh-hcat').onchange = e => { hubCat = e.target.value; renderHubList(); };
      body.querySelector('#dsh-hsel').onchange = e => { hubSel = e.target.value; renderHubList(); };
    }
    renderHubList();
  }

  // ---------- inventory, Total tab: every item of the cities and the hubs added up ----------
  let totQ = '', totCat = 'all', totSort = 'cat', totDir = 1;
  function renderTotList() {
    const box = panel.querySelector('#dsh-tlist2');
    if (!box) return;
    const I = rd(KEY4), H = hubDataV().hubs || {}, cities = invCities(), q = totQ.trim().toLowerCase();
    const agg = {};
    const add = (items, kind) => Object.keys(items).forEach(n => {
      const it = items[n];
      if (!typeOk(totCat, n, it.c)) return;
      if (q && n.toLowerCase().indexOf(q) < 0) return;
      const a = agg[n] || (agg[n] = { n, c: it.c, city: 0, hub: 0 });
      a[kind] += it.n;
    });
    cities.filter(c => I[c.id]).forEach(c => add(I[c.id].items, 'city'));
    // the cities' Basics (Gold, Wood, Clay, Iron, Stone, Food) and plain goods are not in the inventory tabs: they are the stock bars recorded for each city
    const SS = rd(KEY3);
    ['Gold', 'Wood', 'Clay', 'Iron', 'Stone', 'Food'].concat(Object.keys(ICON_ITEMS).map(k => ICON_ITEMS[k])).forEach(nm => {
      const cg = cities.reduce((a, c) => a + ((SS[c.id] && SS[c.id].res && SS[c.id].res[nm]) ? SS[c.id].res[nm].stock : 0), 0);
      if (cg > 0 && typeOk(totCat, nm, 0) && (!q || nm.toLowerCase().indexOf(q) >= 0)) { const g = agg[nm] || (agg[nm] = { n: nm, c: 0, city: 0, hub: 0 }); g.city += cg; }
    });
    Object.keys(H).forEach(id => add(H[id].items, 'hub'));
    const rows = Object.values(agg);
    const tot = r => r.city + r.hub;
    rows.sort((a, b) => {
      const r = totSort === 'total' ? tot(a) - tot(b) : totSort === 'name' ? a.n.localeCompare(b.n) : itemCmp(a, b);
      return totDir * (r || a.n.localeCompare(b.n));
    });
    const arrow = k => totSort === k ? (totDir > 0 ? ' ▲' : ' ▼') : '';
    const shown = rows.slice(0, 600);
    box.innerHTML = '<table><tr><th data-s="name">Item' + arrow('name') + '</th><th data-s="cat">Type' + arrow('cat') + '</th><th>Cities</th><th>Hubs</th><th data-s="total">Total' + arrow('total') + '</th></tr>' +
      shown.map(r => '<tr><td>' + esc(r.n) + '</td><td class="dsh-tag">' + itemType(r.n, r.c) + '</td><td class="n">' + fmt(r.city) + '</td><td class="n">' + fmt(r.hub) + '</td><td class="n">' + fmt(tot(r)) + '</td></tr>').join('') + '</table>' +
      (rows.length > shown.length ? '<div class="dsh-tag">First 600 of ' + rows.length + ' items; narrow the search.</div>' : '') +
      (rows.length ? '' : '<div class="dsh-tag" style="padding:6px">Nothing recorded. Use Next City (Inventory ticked) and Update Hubs.</div>');
    box.querySelectorAll('th[data-s]').forEach(h => { h.onclick = () => { const k = h.getAttribute('data-s'); if (totSort === k) totDir = -totDir; else { totSort = k; totDir = k === 'total' ? -1 : 1; } renderTotList(); }; });
  }
  function drawTot(force) {
    const body = panel.querySelector('#dsh-body'), I = rd(KEY4), HD = hubDataV(), cities = invCities();
    const ae = document.activeElement;
    if (!force && ae && panel.contains(ae) && /^(INPUT|SELECT)$/.test(ae.tagName) && !/^dsh-p-/.test(ae.id)) return;
    const sty = 'background:#08111e;color:#eaf3ff;border:1px solid #1f4a6e;border-radius:4px;padding:3px';
    const html = toolbar(invTabs()) +
      '<div class="dsh-stat">Cities recorded: <b>' + cities.filter(c => I[c.id]).length + '</b> of ' + cities.length + ' &middot; hubs recorded: <b>' + Object.keys(HD.hubs || {}).length + '</b></div>' +
      '<div><input id="dsh-tq" placeholder="Search Items" value="' + esc(totQ) + '" style="' + sty + ';width:170px"> ' +
      '<select id="dsh-tcat" style="' + sty + '">' + [['all', 'All Types'], ['gear', 'Gear (Weapons, Armours, Mounts)']].concat(TYPE_LIST.map(t => [t, t])).map(o => '<option value="' + o[0] + '"' + (totCat === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></div>' +
      '<div class="dsh-list" id="dsh-tlist2"></div><div class="dsh-tag dsh-note">Every item held in the cities (City tab) plus the Trade Hubs (Hub tab), as last recorded. Click a heading to sort.</div>';
    if (html !== lastHtml || force) {
      lastHtml = html;
      const pt = panel.scrollTop;
      body.innerHTML = html;
      panel.scrollTop = pt;
      wireBar(body);
      wireInvTabs(body); wireExpInv(body);
      body.querySelector('#dsh-tq').oninput = e => { totQ = e.target.value; renderTotList(); };
      body.querySelector('#dsh-tcat').onchange = e => { totCat = e.target.value; renderTotList(); };
    }
    renderTotList();
  }

  function draw(force) {
    const body = panel.querySelector('#dsh-body');
    invCities();   // names this account and tags the older records of its own cities (Inventory Accounts)
    if (minimised) { body.style.display = 'none'; return; }
    body.style.display = '';
    window.illyCommOpen = view === 'comm' && !settingsOpen && window.illyComm && panel.style.display === 'block';   // lets Military record the commanders of the city on the Commanders page while the Comm tab is open
    if (settingsOpen) { drawSettingsPage(force); return; }
    if (view === 'inv') { if (invTab === 'hub') drawHub(force); else if (invTab === 'total') drawTot(force); else drawInv(force); return; }
    if (view === 'queue') { drawQueue(force); return; }
    if (view === 'troops') { drawTroops(force); return; }
    if (view === 'mil') { drawMil(force); return; }
    if (view === 'move') { drawMove(force); return; }
    if (view === 'harvest') { drawHarvest(force); return; }
    if (view === 'cr') { drawCodeRed(force); return; }
    if (view === 'rb') { drawRB(force); return; }
    if (view === 'magic') { drawMagic(force); return; }
    if (view === 'comm' && typeof drawComm === 'function') { drawComm(force); return; }
    if (view === 'dprod') { drawDiploProd(force); return; }
    if (view === 'dunits') { drawDiploUnits(force); return; }
    if (view === 'dmove') { drawDiploMove(force); return; }
    const cities = dshCities(), P = rd(KEY), R = rd(KEY2), S = rd(KEY3), act = activeCity();
    const SP = ['Food', 'Wood', 'Iron', 'Clay', 'Stone'];   // Stock view: lowest first, in this order of priority
    const SPO = ['Research', 'Gold'].concat(SP);   // Depletion Time view: soonest to run out first, RP (Research) on top, then Gold (user, 2 Dec: it matters with many troops), then the order of the Stock view
    const GAME = ['Gold', 'Wood', 'Clay', 'Iron', 'Stone', 'Food', 'Mana', 'Research'];   // the game's own order (user, 2 Dec, item 5); Overview and Net Balance /h both follow it (Overview: Pop first; Mana and RP added, items 4 and 5)
    const cols = view === 'stock' || view === 'net' || view === 'out' ? GAME : KS;   // Depletion Time follows the game's order too (complaint 6): Gold, Wood, Clay, Iron, Stone, Food, Mana, RP
    const slim = view === 'net' || view === 'out';   // Net Balance and Depletion Time have no Pop column; no table has a Rec. column
    const pop = cities.reduce((a, c) => a + (P[c.id] ? P[c.id].pop : 0), 0);
    const nP = cities.filter(c => P[c.id]).length, nR = cities.filter(c => R[c.id]).length, nS = cities.filter(c => S[c.id]).length;
    const cell = (c, k) => cellOf(c, k, P, R, S);
    const rows = cities.map(c => ({ c, pop: P[c.id] ? P[c.id].pop : null, cells: cols.map(k => cell(c, k)) }));
    // Overview (user, 2 Dec): every column is coloured on a gradient that compares its values, from near white (the lowest) to the theme colour (the highest): gold in Black and Gold, cyan in Retro Blue.
    if (view === 'stock') {
      const lo = [242, 242, 242], hi = gradRGB() ? gradRGB() : (getTheme() === 'gold' || getTheme() === 'hybrid') ? [212, 168, 75] : THEME_TINTS[getTheme()] ? [1, 3, 5].map(k => Math.round(parseInt(THEME_TINTS[getTheme()].slice(k, k + 2), 16) * 0.85)) : [45, 226, 230];
      const mix = t => 'rgb(' + lo.map((c, k) => Math.round(c + (hi[k] - c) * t)).join(',') + ')';
      const grad = (items, get, set) => { const vs = items.map(get).filter(v => v != null && isFinite(v) && v >= 0), mn = Math.min(...vs), mx = Math.max(...vs); if (!vs.length || mx <= mn) return; items.forEach(it => { const v = get(it); if (v != null && isFinite(v) && v >= 0) set(it, mix((v - mn) / (mx - mn))); }); };
      cols.forEach((k, i) => grad(rows.map(r => r.cells[i]).filter(x => !x.full && !x.bad), x => x.v, (x, c) => { x.color = c; }));
      grad(rows, r => r.pop, (r, c) => { r.popColor = c; });
    }
    // Net Balance, Gold column (user, 2 Dec): a positive income is coloured on a gradient from white (little) to gold (the highest of the cities; the colour of the theme in Gray, Green, Lavender, Soft Pink and Peach); a negative one stays red.
    if (view === 'net') { const gi = cols.indexOf('Gold'), th = getTheme(), hiG = gradRGB() ? gradRGB() : THEME_TINTS[th] ? [1, 3, 5].map(k => Math.round(parseInt(THEME_TINTS[th].slice(k, k + 2), 16) * 0.85)) : [212, 168, 75]; if (gi >= 0) { const mx = Math.max(0, ...rows.map(r => r.cells[gi].v || 0)); rows.forEach(r => { const x = r.cells[gi]; if (x.v > 0 && mx > 0) { const t = x.v / mx; x.color = 'rgb(' + hiG.map(h => Math.round(255 + (h - 255) * t)).join(',') + ')'; } }); } }
    rows.sort((a, b) => {
      let x, y;
      if (sortKey === 'name') { x = a.c.name; y = b.c.name; return sortDir * x.localeCompare(y, undefined, { numeric: true }); }
      if (sortKey === 'pop') { x = a.pop; y = b.pop; } else { const i = cols.indexOf(sortKey); x = i < 0 ? null : a.cells[i].v; y = i < 0 ? null : b.cells[i].v; }
      if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1;
      if (x === y && (view === 'stock' || view === 'out')) { for (const k of (view === 'out' ? SPO : SP)) { const i = cols.indexOf(k), u = a.cells[i].v, w = b.cells[i].v; if (u == null || w == null || u === w) continue; return u < w ? -1 : 1; } }
      return sortDir * (x === y ? 0 : x < y ? -1 : 1);
    });
    const tot = cols.map((k, i) => view === 'out' ? null : rows.reduce((a, r) => a + (r.cells[i].v || 0), 0));
    const th = (key, label) => '<th data-k="' + key + '">' + label + (sortKey === key ? (sortDir > 0 ? ' ▲' : ' ▼') : '') + '</th>';
    const td = x => x.v == null ? '<td class="n dsh-tag">-</td>' : '<td class="n' + (x.bad || x.v < 0 ? ' dsh-bad' : '') + (x.full ? ' dsh-full' : '') + '"' + (x.color ? ' style="color:' + x.color + ' !important"' : '') + '>' + (x.txt || fmt(Math.round(x.v))) + '</td>';
    const goldCities = cities.reduce((a, c) => a + ((S[c.id] && S[c.id].res && S[c.id].res.Gold) ? S[c.id].res.Gold.stock : 0), 0), goldHubs = hubGold();
    const html = toolbar() +
      '<div class="dsh-list"><table><tr>' + th('name', 'City') + (slim ? '' : th('pop', 'Pop')) + cols.map(k => th(k, k === 'Research' ? 'RP' : k)).join('') + '</tr>' +
      rows.map(r => '<tr' + (act && act.id === r.c.id ? ' class="on"' : '') + '><td class="dsh-city1">' + r.c.name + '</td>' + (slim ? '' : td({ v: r.pop, color: r.popColor })) + r.cells.map(td).join('') + '</tr>').join('') +
      '<tr class="tot"><td class="dsh-city1">Total</td>' + (slim ? '' : td({ v: pop })) + tot.map((v, i) => td(view === 'stock' && cols[i] === 'Gold' ? { v, txt: goldM(v) } : { v })).join('') + '</tr></table></div>' +
      '<div class="dsh-tag dsh-note">' + (view === 'out' ? 'Depletion Time: recorded stock less the net loss since it was read; ∞ = no deficit.' : view === 'stock' ? 'Stock as read from the top bar when the city was last recorded.' : 'Per hour, from each city’s Resources page.') + ' Click a heading to sort. Recorded: pop ' + nP + ', production ' + nR + ', stock ' + nS + ' of ' + cities.length + ' cities.</div>';
    if (html === lastHtml && !force) return;
    lastHtml = html;
    const list = body.querySelector('.dsh-list'), lt = list ? list.scrollTop : 0, pt = panel.scrollTop;
    body.innerHTML = html;
    panel.scrollTop = pt;
    const nl = body.querySelector('.dsh-list'); if (nl) nl.scrollTop = lt;
    body.querySelectorAll('th[data-k]').forEach(h => { h.onclick = () => { const k = h.getAttribute('data-k'); if (sortKey === k) sortDir = -sortDir; else { sortKey = k; sortDir = k === 'name' || view === 'stock' || view === 'out' ? 1 : -1; } draw(true); }; });
    wireBar(body);
  }
  panel.querySelector('#dsh-min').onclick = () => { if (minimised) { minimised = false; panel.style.minHeight = ''; applySize(); panel.querySelector('#dsh-title').textContent = 'City Dashboard'; draw(true); return; } minimised = true; panel.style.height = ''; panel.style.minHeight = '0'; panel.querySelector('#dsh-body').style.display = 'none'; panel.querySelector('#dsh-title').textContent = 'City Dashboard (click to open)'; };
  panel.querySelector('#dsh-gear').onclick = () => { if (minimised) { minimised = false; panel.style.minHeight = ''; applySize(); panel.querySelector('#dsh-title').textContent = 'City Dashboard'; settingsOpen = true; } else settingsOpen = !settingsOpen; warnDraft = null; lastHtml = ''; draw(true); };
  panel.querySelector('#dsh-close').onclick = () => { panel.style.display = 'none'; };
  panel.querySelector('#dsh-title').addEventListener('click', () => { if (!minimised) return; minimised = false; panel.style.minHeight = ''; applySize(); panel.querySelector('#dsh-title').textContent = 'City Dashboard'; draw(true); });

  // While the panel is open and no cycle is running, keep recording whatever page is showing (the same Auto record as PopSync).
  setInterval(() => {
    if (panel.style.display !== 'block') return;
    if (busy) { draw(); return; }
    const city = activeCity();
    if (city) { recCastle(city); recRes(city); recStock(city); recProd(city); recUnits(city); recEvents(city); }
    draw();
  }, 1500);

  // Regular refresh (user, 2 Dec): while the Troops Movements or Harvests view is showing, the active city's movements and trades are read again every minute, in the background, without
  // switching city (the other cities are read when they are active). The city is confirmed by the Castle page first, as in recordCity, so a lagging page never lands on the wrong city.
  let autoAt = 0, autoBusy = false;
  setInterval(async () => {
    if (panel.style.display !== 'block' || minimised || busy || autoBusy || !/^(move|harvest|dprod|dunits|dmove)$/.test(view)) return;
    if (Date.now() - autoAt < 60000) return;
    const a = activeCity();
    if (!a) return;
    autoBusy = true; autoAt = Date.now();
    try {
      const castle = await readPage('/Town/Castle', (b, t) => parseCastle(t));
      if (castle && (!castle.name || same(castle.name, a.name))) { const c = { id: a.id, name: a.name }; if (view === 'dprod') await readDiploProd(c); else if (view === 'dunits') await readDiploUnits(c); else if (view === 'dmove') await readDiploMove(c); else { await readMove(c); await readHarv(c); } }
    } catch (e) { console.error('[Dashboard] auto refresh', e); } finally { autoBusy = false; if (panel.style.display === 'block' && !minimised) draw(); }
  }, 5000);

  // Passive recording: when the active city changes in the game itself (not through Update All Cities or Next City), record the ticked items for the new city.
  // It runs whether or not the panel is open, makes no toast and shows no Stop button; the first city seen after the page loads is not recorded.
  let lastAct = null, passive = false;
  setInterval(async () => {
    const a = activeCity();
    if (thisOff()) return;   // an excluded account is neither recorded nor read
    if (busy) { if (!passive && a) lastAct = a.id; return; }   // Update All Cities and Next City switch cities themselves
    if (!a) return;
    if (lastAct === null) { lastAct = a.id; return; }
    if (a.id === lastAct) return;
    lastAct = a.id;
    if (!PASSES.some(p => passOn[p[0]])) return;
    busy = true; single = true; passive = true; stop = false; cDone = 0; cFails = 0; cStart = Date.now(); status = '';
    try { await recordCity({ id: a.id, name: a.name }); await hubPass(); } catch (e) { console.error('[Dashboard] passive ' + a.name, e); } finally { busy = false; single = false; passive = false; status = ''; if (panel.style.display === 'block') draw(true); }
  }, 1500);

  // Passive hub update: opening the Trade Hubs page (#/Trade/HubInventory) in the game refreshes every hub's inventory in the background when the last update is over 10 minutes old.
  let hubSeen = false;
  setInterval(() => {
    const on = /#\/Trade\/Hub/i.test(location.hash);
    if (!on) { hubSeen = false; return; }
    if (hubSeen || busy) return;
    hubSeen = true;
    const t = hubData().t || 0;
    if (Date.now() - t > 600000) updateHubs(true);
  }, 2000);

  // Illy menu, Trades > Default Hub (user, 2 Dec): opens the Orders page of the hub chosen as Default Trade Hub in the Settings box (illyHubDefault)
  // Opening a hub from the menu (user, 3 Dec): first make a city that holds a trader at that hub the active city (the active city itself when it has one), then open the hub's Orders page. A hub with no recorded trader city, or an update in progress, opens the page without a switch.
  // 3 Dec (items 14a, 14b): a hub name is shown without a ", local" tail (hubLabel), so the same hub reads the same wherever it is listed; the switch no longer skips silently: it waits up to 10 s for a passive record or update in progress to end, finds the city by id as text, and says so when no city with a trader is recorded or the switch fails.
  const hubLabel = n => String(n || '').replace(/\s*,\s*local\s*$/i, '').trim();
  const openHub = async id => { try { if (busy) await waitFor(() => !busy, 10000, 300); const tc = hubTC()[id] || {}, tr = trCities(), ks = Object.keys(tc).filter(k => tc[k].n >= 1 && (!tr.length || tr.indexOf(k) >= 0)), a = activeCity(); if (busy) toast('An update is running: the hub opens without a city switch.'); else if (!ks.length) toast('No city with a trader at this hub is recorded: tick Trade Hubs and update.'); else if (!(a && ks.indexOf(String(a.id)) >= 0)) { const c = dshCities().find(x => ks.indexOf(String(x.id)) >= 0); if (!c) toast('The city with a trader at this hub is not in this account’s city list.'); else if (!(await switchTo(c))) toast('Could not switch to ' + c.name + '.'); } } catch (e) { console.error('[Dashboard] hub city', e); } location.hash = '#/Trade/HubOrders?HubId=' + id; };
  (window.__illyMenuQ = window.__illyMenuQ || []).push({ group: 'Trades', first: true, label: 'Default Hub', onClick: () => { const h = hubDefault(); if (h) openHub(h); else toast('No Default Trade Hub chosen. Pick one in the Settings box of the City Dashboard.'); } });
  // Illy menu, Trades > Select Trade Hub (complaint 12, 3 Dec): a dropdown of each hub where this account has at least 1 trader, as recorded by Update Trade Hubs; a line opens that hub's Orders page, like Default Hub. Made each time the menu opens, so it follows the last hub update.
  (window.__illyMenuQ = window.__illyMenuQ || []).push({ group: 'Trades', first: true, select: { hide: hubMenuOff, placeholder: 'Select Trade Hub', empty: 'Select Trade Hub: none with traders (Update with Trade Hubs ticked)', options: () => { const H = hubData().hubs || {}; return Object.keys(H).filter(id => hubTraders(id) >= 1).sort((a, b) => String(H[a].name).localeCompare(String(H[b].name))).map(id => ({ value: id, label: hubLabel(H[id].name) + ' (' + hubTraders(id) + ')' })); }, onChange: id => { openHub(id); } } });
  (window.__illyMenuQ = window.__illyMenuQ || []).push({ top: true, group: 'Population', label: 'City Dashboard', onClick: () => { panel.style.display = 'block'; settingsOpen = false; lastHtml = ''; draw(true); }, gear: () => { panel.style.display = 'block'; if (minimised) { minimised = false; panel.style.minHeight = ''; applySize(); panel.querySelector('#dsh-title').textContent = 'City Dashboard'; } settingsOpen = true; warnDraft = null; lastHtml = ''; draw(true); } });
})();
});

// ======================= Marauder 0.1.18 =======================
__illyLate(function () {

(function () {
  'use strict';

  // <illy-helpers themeColor>   (from Illy_Helpers.js: edit there, then run Build_Scripts.py helpers)
  // The blue and cyan of the Retro Blue look, turned into the hue of a chosen theme (Black and Gold, Fade to Black, Sage Mint, Lavender, Soft Pink, Peach) at the same lightness; dark navy becomes near black, reds and neutrals stay. th = the data-illy-theme value.
  function themeColor(str, th) {
    const TINT = { gold: '#d9c58a', hybrid: '#d9c58a', gray: '#c9c9c9', green: '#b8e6b0', lavender: '#dccafd', pink: '#f2b8d0', peach: '#f2cfa6' };
    if (!TINT[th]) return str;
    const hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0, s = 0; if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; };
    const T = [1, 3, 5].map(i => parseInt(TINT[th].slice(i, i + 2), 16)), lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b, LT = lum(T[0], T[1], T[2]);
    const conv = (r, g, b) => { const [h, s, l] = hsl(r, g, b); if (h < 165 || h > 265 || s < 0.15) return [r, g, b]; const y = lum(r, g, b); return l < 0.12 ? [Math.round(y), Math.round(y), Math.round(y)] : T.map(c => Math.round(y <= LT ? c * y / LT : c)); };   // the tint at the same brightness (the method of CityGrid's themes); dark navy becomes neutral
    return String(str)
      .replace(/#([0-9a-f]{6})\b/gi, (m, h) => '#' + conv(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)).map(c => c.toString(16).padStart(2, '0')).join(''))
      .replace(/#([0-9a-f]{3})\b/gi, (m, h) => '#' + conv(parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)).map(c => c.toString(16).padStart(2, '0')).join(''))
      .replace(/rgba\((\d+),\s*(\d+),\s*(\d+),/g, (m, r, g, b) => 'rgba(' + conv(+r, +g, +b).join(',') + ',');
  }
  // </illy-helpers>

  // The calculator is Bolism's Hunting Calculator v3 Beta (BolismHuntingCalc_v3.html): its data tables and its code are used as they were.
  // What changed: the page's boxes are looked up inside this menu (ids start with hc-), the saved choices go to one key (illyHuntCalc), and the onchange attributes became listeners.
        // spear,infantry,range,cavalry
        const IllyEliteNumbers = [200,150,100,60];

        const IllyNPCFamilies = ["Alligators","Anacondas","Arctic Wolves","Baboons","Black Bears","Black Panthers","Brown Bears","Cyclopes","Cobras","Coral Snakes","Elephants","Fire Salamanders","Gharials","Giant Beetles","Giant Rats","Giant Scorpions","Giant Scuttlers","Giant Spiders","Giant Snakes","Golden Monkeys","Ice Salamanders","Jaguars","Leopards","Lions","Mammoths","Massive Scarabs","Poisonous Crawlers","Polar Bears","Pumas","Rhinoceros","Salamanders","Saurians","Scaled Chargers","Scritchers","Simien Wolves","Snow Leopards","Tigers","White Tigers","Wild Dogs","Wolves","Escaped Air Elementals","Escaped Earth Elementals","Escaped Fire Elementals","Escaped Water Elementals","Underworld","Dwarves","Elves","Humans","Orcs"]

        // race,name,type,tier,atk,defCavalry,defInfantry,defRanged,defSpear,speed,carrying,xp,upkeep,Build time s (barrack lvl0),Minimum Barrack lvl,Bow,Spear,Sword,Leather,Chain,Plate
        const IllyPlayerUnits = [
            ["Dwarves","Packman","Cavalry","T1",32,23,10,15,15,21,95,3,3,1400,11,0,1,0,1,0,0],
            ["Dwarves","Runerider","Cavalry","T2",57,29,26,20,21,14,75,4,4,1600,15,0,1,0,0,1,1],
            ["Dwarves","Axman","Infantry","T1",29,14,17,11,14,12,70,2,2,780,5,0,0,1,0,1,0],
            ["Dwarves","Stalwart","Infantry","T2",45,17,21,18,20,8,44,3,3,960,13,0,0,1,0,1,1],
            ["Dwarves","Slinger","Range","T1",15,13,20,22,21,14,35,2,2,780,3,1,0,0,1,0,0],
            ["Dwarves","Crossbowman","Range","T2",26,21,30,31,32,11,30,3,3,1200,9,1,0,0,1,0,0],
            ["Dwarves","Yeoman","Spear","T1",7,13,13,4,12,14,22,1,1,680,1,0,1,0,1,0,0],
            ["Dwarves","Halbardier","Spear","T2",16,29,17,13,17,10,16,2,2,880,7,0,1,0,0,1,1],
            ["Elves","Swiftsteed","Cavalry","T1",36,21,20,13,13,28,130,3,3,1400,11,0,1,0,1,0,0],
            ["Elves","Marshal","Cavalry","T2",59,28,27,18,19,22,92,4,4,1600,15,0,1,0,0,1,0],
            ["Elves","Warden","Infantry","T1",21,14,14,12,14,9,55,2,2,790,5,0,0,1,0,1,0],
            ["Elves","Wardancer","Infantry","T2",33,20,20,19,19,13,65,3,3,900,13,0,0,1,0,1,0],
            ["Elves","Sentinel","Range","T1",20,16,23,24,23,16,25,2,2,750,3,1,0,0,1,0,0],
            ["Elves","Elven Trueshot","Range","T2",32,25,34,36,36,12,30,3,3,1200,9,1,0,0,1,0,0],
            ["Elves","Protector","Spear","T1",6,13,10,4,11,15,18,1,1,620,1,0,1,0,1,0,0],
            ["Elves","Phalanx","Spear","T2",15,30,15,10,15,11,10,2,2,920,7,0,1,0,1,1,0],
            ["Humans","Charioteer","Cavalry","T1",37,21,20,16,15,24,150,3,3,1400,11,0,1,0,1,0,0],
            ["Humans","Knight","Cavalry","T2",65,28,28,19,20,15,100,4,4,1600,15,0,1,0,0,1,1],
            ["Humans","Swordsman","Infantry","T1",22,14,15,10,13,10,48,2,2,770,5,0,0,1,0,1,0],
            ["Humans","Man-at-arm","Infantry","T2",35,19,21,18,20,7,55,3,3,900,13,0,0,1,0,1,1],
            ["Humans","Archer","Range","T1",16,13,20,22,21,11,20,2,2,750,3,1,0,0,1,0,0],
            ["Humans","Longbowman","Range","T2",24,20,32,32,33,13,27,3,3,1200,9,1,0,0,1,0,0],
            ["Humans","Militiaman","Spear","T1",7,13,11,4,11,12,20,1,1,600,1,0,1,0,1,0,0],
            ["Humans","Pikeman","Spear","T2",16,29,17,11,17,8,12,2,2,900,7,0,1,0,1,1,0],
            ["Orcs","Wolfrider","Cavalry","T1",34,24,20,14,14,20,115,3,3,1400,11,0,1,0,1,0,0],
            ["Orcs","Death Pack","Cavalry","T2",59,29,28,19,21,13,85,4,4,1600,15,0,1,0,0,1,1],
            ["Orcs","Fang","Infantry","T1",22,14,15,11,14,8,40,2,2,510,5,0,0,1,0,1,0],
            ["Orcs","Fist","Infantry","T2",36,19,18,17,18,6,60,3,3,840,13,0,0,1,0,1,1],
            ["Orcs","Clanguard","Range","T1",17,12,20,21,19,12,32,2,2,760,3,0,1,0,1,0,0],
            ["Orcs","Death Dealer","Range","T2",26,20,30,30,31,9,27,3,3,1200,9,1,1,0,1,0,0],
            ["Orcs","Kobold Cohort","Spear","T1",9,13,12,6,12,10,25,1,1,370,1,0,1,0,1,0,0],
            ["Orcs","Clan Guardsman","Spear","T2",19,33,18,11,18,8,18,2,2,890,7,0,1,0,1,1,0]
        ]

        //Plains,Large Hills,Small Hills,Large Forests,Small Forests,Large Mountains,Small Mountains,Buildings
        const IllyAttackBonuses = [
            ["Spear",-0.15,0,0,0.05,0.1,0,0,0.2],
            ["Range",0,0.1,0,-0.2,-0.1,0.15,0.1,0.05],
            ["Infantry",0,0.1,0,0.3,0.3,0.15,0.05,0.4],
            ["Cavalry",0.2,-0.15,0,-0.15,-0.1,-0.3,-0.2,-0.5]
        ]

        // Plains,Large Hills,Small Hills,Large Forests,Small Forests,Large Mountains,Small Mountains,Buildings
        const IllyDefenseBonuses = [
            ["Spear",0,0.1,0.05,0.05,0.1,0.2,0.15,0.25],
            ["Range",0,0.15,0.05,-0.2,-0.1,0.3,0.15,0.15],
            ["Infantry",0,0.05,0.05,0.25,0.3,0.05,0.05,0.3],
            ["Cavalry",0.15,-0.1,0,-0.15,-0.1,-0.3,-0.15,-0.45]
        ]

        // Family,Name,Type,Attack,defSpear,defBow,defSword,defCav,xp,Class(animal,monstrous,undead,mythic)
        const IllyNPCUnits = [
            ["Alligators","Small Alligators","Spear",9,11,10,11,14,1,"Animal"],
            ["Alligators","Swamp Gators","Infantry",19,18,17,14,21,2,"Animal"],
            ["Alligators","Razor-toothed Alligators","Infantry",28,28,26,29,30,3,"Animal"],
            ["Alligators","Bone Crushers","Infantry",38,39,35,40,42,5,"Animal"],
            ["Anacondas","Green Anacondas","Spear",8,9,11,9,12,1,"Animal"],
            ["Anacondas","Yellow Anacodas","Infantry",16,16,14,17,19,2,"Animal"], // Anacoda ... ???
            ["Anacondas","Dark-spotted Anacondas","Infantry",27,28,36,29,30,3,"Animal"], // spotted no capital... ????
            ["Anacondas","Giant Anacondas","Infantry",46,39,40,40,37,5,"Animal"],
            ["Arctic Wolves","Arctic Wolfpups","Spear",7,7,8,7,8,1,"Animal"],
            ["Arctic Wolves","Adolescent Polar Wolves","Spear",16,14,14,13,13,2,"Animal"],
            ["Arctic Wolves","Frost Wolves","Infantry",23,23,23,22,21,3,"Animal"],
            ["Arctic Wolves","Permafrost Alpha Wolves","Infantry",45,42,42,37,39,5,"Animal"],
            ["Baboons","Young Baboons","Spear",9,9,11,9,10,1,"Animal"],
            ["Baboons","Adult Baboons","Spear",19,19,20,19,20,2,"Animal"],
            ["Baboons","Aggressive Baboons","Spear",22,33,15,32,32,3,"Animal"],
            ["Baboons","Sacred Baboons","Spear",25,38,26,34,40,5,"Animal"],
            ["Black Bears","Black Bear Cubs","Spear",8,8,8,7,8,1,"Animal"],
            ["Black Bears","Adolescent Short-Faced Bears","Spear",15,13,14,15,14,2,"Animal"],
            ["Black Bears","Adult Black Bears","Infantry",24,25,24,21,22,3,"Animal"],
            ["Black Bears","Moon Bears","Infantry",33,32,33,33,32,5,"Animal"],
            ["Black Panthers","Ferocious Black Panthers","Spear",17,16,16,14,15,1,"Animal"],
            ["Black Panthers","Snarling Panthers","Infantry",24,20,21,18,21,2,"Animal"],
            ["Black Panthers","Territorial Panthers","Infantry",33,32,36,36,29,3,"Animal"],
            ["Black Panthers","Massive Black Panthers","Cavalry",45,42,42,42,43,5,"Animal"],
            ["Brown Bears","Bear Cubs","Spear",7,7,7,7,8,1,"Animal"],
            ["Brown Bears","Adolescent Grizzlies","Infantry",14,12,12,12,13,1,"Animal"],
            ["Brown Bears","Enraged Kodiaks","Infantry",21,20,20,20,21,2,"Animal"],
            ["Brown Bears","Adult Grizzlies","Infantry",34,32,32,25,33,3,"Animal"],
            ["Cyclopes","Argeian Cyclopes","Spear",25,22,16,20,18,1,"Animal"],
            ["Cyclopes","Brontian Cyclopes","Spear",35,38,28,26,29,2,"Animal"],
            ["Cyclopes","Steropean Cyclopes","Infantry",45,35,32,34,35,3,"Animal"],
            ["Cyclopes","Polyphemian Cyclopes","Infantry",55,48,40,52,50,5,"Animal"],
            ["Cobras","Small Cobras","Spear",8,9,11,8,9,1,"Animal"],
            ["Cobras","Large Cobra","Infantry",18,16,26,17,20,2,"Animal"],
            ["Cobras","Spitting Cobras","Range",26,28,35,30,31,3,"Animal"],
            ["Cobras","Najas","Cavalry",46,39,42,41,37,5,"Animal"],
            ["Coral Snakes","Small Cobras","Spear",9,11,11,9,12,1,"Animal"],
            ["Coral Snakes","Banded Coral Snakes","Infantry",18,17,26,16,21,2,"Animal"],
            ["Coral Snakes","Yellow Coral Snakes","Infantry",27,29,34,30,30,3,"Animal"],
            ["Coral Snakes","Thornscrub Coral Snake","Infantry",35,37,40,38,39,5,"Animal"],
            ["Elephants","Young Elephants","Cavalry",86,54,55,54,66,1,"Animal"],
            ["Elephants","Adult Elephants","Cavalry",102,70,72,72,81,2,"Animal"],
            ["Elephants","Bull Elephants","Cavalry",138,83,86,84,100,3,"Animal"],
            ["Elephants","Elder Elephants","Cavalry",186,95,136,140,142,5,"Animal"],
            ["Fire Salamanders","Small Fire Salamanders","Spear",19,17,16,12,16,1,"Animal"],
            ["Fire Salamanders","Large Fire Salamanders","Infantry",25,22,21,20,20,2,"Animal"],
            ["Fire Salamanders","Spitting Fire Salamanders","Range",31,31,30,31,30,3,"Animal"],
            ["Fire Salamanders","Greater Fire Salamander","Cavalry",45,44,44,43,45,5,"Animal"],
            ["Gharials","Snapteeth","Spear",10,13,13,12,13,1,"Animal"],
            ["Gharials","Spindly Gharials","Spear",17,22,20,18,21,2,"Animal"],
            ["Gharials","Vicious Gharials","Infantry",26,30,32,31,28,3,"Animal"],
            ["Gharials","Brooding Gharials","Infantry",35,39,39,39,38,5,"Animal"],
            ["Giant Beetles","Swarming Greenback","Spear",6,4,4,4,6,1,"Animal"],
            ["Giant Beetles","Teeming Beetles","Spear",12,9,10,8,10,2,"Animal"],
            ["Giant Beetles","Venomous Beetles","Spear",17,16,10,16,16,3,"Animal"],
            ["Giant Beetles","Giant Beetle","Spear",22,20,18,17,21,5,"Animal"],
            ["Giant Rats","Ratlings","Spear",6,4,4,4,6,1,"Animal"],
            ["Giant Rats","Rats","Spear",12,9,8,8,8,2,"Animal"],
            ["Giant Rats","Diseased Rats","Spear",14,11,11,10,12,3,"Animal"],
            ["Giant Rats","Elder Bucks","Spear",16,14,14,14,16,5,"Animal"],
            ["Giant Scorpions","Baby Giant Scorpions","Spear",12,15,13,5,5,1,"Animal"],
            ["Giant Scorpions","Adult Giant Scorpions","Spear",22,27,24,15,14,2,"Animal"],
            ["Giant Scorpions","Barbed Giant Scorpions","Infantry",35,41,30,20,19,3,"Animal"],
            ["Giant Scorpions","Predatory Giant Scorpions","Cavalry",52,58,56,40,21,5,"Animal"],
            ["Giant Scuttlers","Scuttlers","Spear",11,13,11,9,10,1,"Animal"],
            ["Giant Scuttlers","Adult Scuttlers","Cavalry",21,25,21,22,19,2,"Animal"],
            ["Giant Scuttlers","Ravenous Scuttlers","Cavalry",36,25,33,30,34,3,"Animal"],
            ["Giant Scuttlers","Elder Scuttlers","Cavalry",62,52,50,48,52,5,"Animal"],
            ["Giant Snakes","Adolescent Serpents","Spear",14,11,4,12,12,1,"Animal"],
            ["Giant Snakes","Adult Serpents","Infantry",24,19,20,21,18,2,"Animal"],
            ["Giant Snakes","Spitters","Range",32,27,28,28,28,3,"Animal"],
            ["Giant Snakes","Deathbites","Range",39,45,48,45,45,5,"Animal"],
            ["Giant Snakes","Elder Serpents","Cavalry",46,45,41,42,46,5,"Animal"],
            ["Giant Spiders","Adolescent Giant Spiders","Spear",15,16,16,12,17,1,"Animal"],
            ["Giant Spiders","Giant Spidesr","Infantry",25,21,20,19,20,2,"Animal"],
            ["Giant Spiders","Spitting Spiders","Range",31,31,30,33,32,3,"Animal"],
            ["Giant Spiders","Elder Giant Spiders","Cavalry",42,45,47,25,46,5,"Animal"],
            ["Giant Spiders","Greater Spinners","Range",22,56,10,54,35,6,"Animal"],
            ["Golden Monkeys","Young Golden Monkeys","Spear",6,4,5,4,6,1,"Animal"],
            ["Golden Monkeys","Adult Golden Monkeys","Spear",11,9,10,9,9,2,"Animal"],
            ["Golden Monkeys","Cunning Golden Monkeys","Spear",15,14,10,16,16,3,"Animal"],
            ["Golden Monkeys","Golden Monkey Elders","Spear",20,20,18,17,20,5,"Animal"],
            ["Ice Salamanders","Small Ice Salamanders","Spear",16,13,15,12,16,1,"Animal"],
            ["Ice Salamanders","Large Ice Salamanders","Infantry",21,20,18,19,21,2,"Animal"],
            ["Ice Salamanders","Spitting Ice Salamanders","Range",29,21,29,27,28,3,"Animal"],
            ["Ice Salamanders","Greater Ice Salamander","Cavalry",37,31,34,32,30,5,"Animal"],
            ["Jaguars","Jaguar Cubs","Spear",9,8,9,10,9,1,"Animal"],
            ["Jaguars","Adolescent Jaguars","Spear",16,16,16,15,16,2,"Animal"],
            ["Jaguars","Adult Jaguars","Infantry",28,27,28,24,25,3,"Animal"],
            ["Jaguars","Elder Jaguars","Infantry",35,36,38,36,36,5,"Animal"],
            ["Leopards","Leopard Cubs","Spear",14,11,12,12,12,1,"Animal"],
            ["Leopards","Young Leopards","Spear",20,19,21,19,19,2,"Animal"],
            ["Leopards","Fully Grown Leopards","Infantry",31,11,38,32,31,3,"Animal"],
            ["Leopards","Elder Leopards","Infantry",38,38,38,36,36,5,"Animal"],
            ["Lions","Lion Cubs","Spear",16,15,13,15,15,1,"Animal"],
            ["Lions","Adolescent Lions","Spear",21,21,19,19,20,2,"Animal"],
            ["Lions","Adult Lions","Infantry",35,32,31,33,34,3,"Animal"],
            ["Lions","Long-maned Lions","Infantry",41,46,40,41,44,5,"Animal"],
            ["Mammoths","Young Mammoth","Cavalry",102,80,86,86,82,1,"Animal"],
            ["Mammoths","Adult Mammoths","Cavalry",158,112,70,119,130,2,"Animal"],
            ["Mammoths","Enraged Tuskers","Cavalry",196,165,168,110,105,3,"Animal"],
            ["Mammoths","Elder Tuskers","Cavalry",268,238,245,105,100,5,"Animal"],
            ["Massive Scarabs","Small Scarabs","Spear",11,9,10,8,10,1,"Animal"],
            ["Massive Scarabs","Agressive Scarabs","Spear",19,16,10,16,16,1,"Animal"],
            ["Massive Scarabs","Adult Scarabs","Spear",22,20,18,17,21,1,"Animal"],
            ["Massive Scarabs","Elder Scarabs","Spear",30,34,36,34,32,1,"Animal"],
            ["Poisonous Crawlers","Small Poisonous Crawlers","Spear",12,14,15,12,16,1,"Animal"],
            ["Poisonous Crawlers","Adult Crawler","Infantry",20,17,20,21,21,2,"Animal"],
            ["Poisonous Crawlers","Spitting Crawlers","Range",32,31,30,29,32,3,"Animal"],
            ["Poisonous Crawlers","Crawler Queens","Cavalry",51,40,37,50,42,5,"Animal"],
            ["Polar Bears","Polar Bear Cubs","Spear",9,8,7,9,10,1,"Animal"],
            ["Polar Bears","Adolescent Polar Bears","Infantry",18,25,18,23,17,2,"Animal"],
            ["Polar Bears","Nannut","Infantry",25,45,32,40,35,4,"Animal"],
            ["Polar Bears","Isbjørnen","Infantry",50,72,39,70,58,6,"Animal"],
            ["Pumas","Adolescent Pumas","Spear",13,11,8,9,11,1,"Animal"],
            ["Pumas","Wiry Pumas","Spear",19,19,20,19,18,2,"Animal"],
            ["Pumas","Muscular Pumas","Infantry",29,26,36,32,28,3,"Animal"],
            ["Pumas","Puma Leaders","Infantry",36,36,33,31,34,5,"Animal"],
            ["Rhinoceros","Rhino Calves","Cavalry",48,30,32,30,32,1,"Animal"],
            ["Rhinoceros","Enraged Rhinos","Cavalry",62,49,52,50,51,2,"Animal"],
            ["Rhinoceros","Adult Black Rhinos","Cavalry",89,68,70,71,72,3,"Animal"],
            ["Rhinoceros","Adult White Rhinos","Cavalry",92,71,73,74,75,5,"Animal"],
            ["Roaming Trolls","Young Troll","Spear",18,21,13,17,17,1,"Animal"],
            ["Roaming Trolls","Troll Wanderer","Spear",29,22,24,23,24,2,"Animal"],
            ["Roaming Trolls","Troll Devourer","Infantry",38,35,35,34,35,3,"Animal"],
            ["Roaming Trolls","Hunting Troll","Infantry",47,42,44,42,43,5,"Animal"],
            ["Salamanders","Small Salamanders","Spear",17,16,16,12,17,1,"Animal"],
            ["Salamanders","Large Salamanders","Infantry",24,21,21,19,21,2,"Animal"],
            ["Salamanders","Spitting Salamandesr","Range",32,32,30,33,32,3,"Animal"],
            ["Salamanders","Greater Salamander","Cavalry",40,41,41,41,43,5,"Animal"],
            ["Saurians","Spike-Backed Saurians","Spear",83,70,82,72,80,1,"Animal"],
            ["Saurians","Long-Necked Saurians","Infantry",142,136,138,124,121,2,"Animal"],
            ["Saurians","Saurian Raptors","Infantry",244,196,160,184,201,3,"Animal"],
            ["Saurians","Saurian Lords","Cavalry",301,272,284,286,280,5,"Animal"],
            ["Scaled Chargers","Scaled Chargers","Infantry",22,10,28,24,15,1,"Animal"],
            ["Scaled Chargers","Armoured Chargers","Infantry",25,28,36,26,17,2,"Animal"],
            ["Scaled Chargers","Heavy Chargers","Infantry",35,34,34,32,21,3,"Animal"],
            ["Scaled Chargers","Lightning Chargers","Cavalry",47,37,32,30,23,5,"Animal"],
            ["Scritchers","Small Scritchers","Spear",10,7,8,9,9,1,"Animal"],
            ["Scritchers","Adult Scritchers","Spear",18,16,16,17,17,2,"Animal"],
            ["Scritchers","Taloned Scritcher","Infantry",37,26,34,24,21,3,"Animal"],
            ["Scritchers","Elder Scritchers","Infantry",36,38,41,26,32,5,"Animal"],
            ["Simien Wolves","Adolescent Simien Wolves","Spear",8,10,12,10,8,1,"Animal"],
            ["Simien Wolves","Adult Simien Wolves","Spear",16,17,20,16,14,2,"Animal"],
            ["Simien Wolves","Snarling Simien Wolves","Infantry",25,27,29,20,22,3,"Animal"],
            ["Simien Wolves","Simien Wolfpack Leaders","Cavalry",34,32,35,33,32,5,"Animal"],
            ["Snow Leopards","Snow Leopard Cubs","Spear",9,9,9,10,10,1,"Animal"],
            ["Snow Leopards","Adolescent Snow Leopards","Spear",17,15,16,12,16,2,"Animal"],
            ["Snow Leopards","Adult Snow Leopards","Infantry",26,28,26,24,25,3,"Animal"],
            ["Snow Leopards","Elder Snow Leopards","Infantry",38,33,39,33,37,5,"Animal"],
            ["Tigers","Tiger Cubs","Spear",18,15,13,17,17,1,"Animal"],
            ["Tigers","Adolescent Tigers","Spear",25,20,19,19,21,2,"Animal"],
            ["Tigers","Adult Tigers","Infantry",37,32,31,33,33,3,"Animal"],
            ["Tigers","Elder Amur Tigers","Infantry",52,46,42,41,44,5,"Animal"],
            ["White Tigers","White Tiger Cubs","Spear",19,15,13,17,17,1,"Animal"],
            ["White Tigers","Adolescent White Tigers","Spear",26,20,19,19,21,2,"Animal"],
            ["White Tigers","Adult White Tigers","Infantry",38,32,31,33,44,3,"Animal"],
            ["White Tigers","Elder White Tigers ","Infantry",60,46,42,41,60,5,"Animal"],
            ["Wild Dogs","Pups","Spear",3,3,4,3,3,1,"Animal"],
            ["Wild Dogs","Wild Dogs","Spear",5,5,6,5,5,1,"Animal"],
            ["Wild Dogs","Rabid Hounds","Infantry",9,7,8,7,7,2,"Animal"],
            ["Wild Dogs","Pack Leaders","Infantry",11,10,11,10,10,3,"Animal"],
            ["Wolves","Wolfpups","Spear",5,5,6,5,5,1,"Animal"],
            ["Wolves","Grey Wolves","Infantry",8,8,9,8,8,1,"Animal"],
            ["Wolves","White Wolves","Infantry",14,14,15,14,14,2,"Animal"],
            ["Wolves","Alpha Wolves","Cavalry",20,20,21,20,20,3,"Animal"],
            ["Wolves","Wolfpack Leaders","Cavalry",30,30,31,30,35,5,"Animal"],
            ["Escaped Air Elementals","Escaped Air Elementals","Spear",150,250,500,250,250,15,"Monstrous"],
            ["Escaped Earth Elementals","Escaped Earth Elementals","Spear",500,250,250,250,250,15,"Monstrous"],
            ["Escaped Fire Elementals","Escaped Fire Elementals","Spear",250,250,250,250,500,15,"Monstrous"],
            ["Escaped Water Elementals","Escaped Water Elementals","Spear",150,250,250,500,250,15,"Monstrous"],
            ["Underworld","Hellmaws","Infantry",23,15,11,15,15,4,"Undead"],
            ["Underworld","Behemoths","Infantry",34,22,17,22,22,6,"Undead"],
            ["Underworld","Hunters","Cavalry",34,15,20,20,20,6,"Undead"],
            ["Underworld","Deatherunners","Cavalry",60,20,25,25,25,8,"Undead"], // deatherunner .... ???
            ["Underworld","Firesingers","Range",17,23,23,23,14,4,"Undead"],
            ["Underworld","Demons","Range",23,36,36,36,18,6,"Undead"],
            ["Underworld","Imps","Spear",9,13,6,13,20,2,"Undead"],
            ["Underworld","Impalers","Spear",17,20,10,20,34,4,"Undead"],
            ["Dwarves","Packmen","Cavalry",32,15,15,10,23,3,"Human"],
            ["Dwarves","Runeriders","Cavalry",57,21,20,26,29,4,"Human"],
            ["Dwarves","Axmen","Infantry",29,14,11,17,14,2,"Human"],
            ["Dwarves","Stalwarts","Infantry",45,20,18,21,17,3,"Human"],
            ["Dwarves","Slingers","Range",15,21,22,20,13,2,"Human"],
            ["Dwarves","Crossbowmen","Range",26,32,31,30,21,3,"Human"],
            ["Dwarves","Yeomen","Spear",7,12,4,13,13,1,"Human"],
            ["Dwarves","Halbardiers","Spear",16,17,13,17,29,2,"Human"],
            ["Elves","Swiftsteeds","Cavalry",36,13,13,20,21,3,"Human"],
            ["Elves","Marshals","Cavalry",59,19,18,27,28,4,"Human"],
            ["Elves","Wardens","Infantry",21,14,12,14,14,2,"Human"],
            ["Elves","Wardancers","Infantry",33,19,19,20,20,3,"Human"],
            ["Elves","Sentinels","Range",20,23,24,23,16,2,"Human"],
            ["Elves","Elven Trueshots","Range",32,36,36,34,25,3,"Human"],
            ["Elves","Protectors","Spear",6,11,4,10,13,1,"Human"],
            ["Elves","Phalanxes","Spear",15,15,10,15,30,2,"Human"],
            ["Humans","Charioteers","Cavalry",37,15,16,20,21,3,"Human"],
            ["Humans","Knights","Cavalry",65,20,19,28,28,4,"Human"],
            ["Humans","Swordsmen","Infantry",22,13,10,15,14,2,"Human"],
            ["Humans","Men-at-arm","Infantry",35,20,18,21,19,3,"Human"],
            ["Humans","Archers","Range",16,21,22,20,13,2,"Human"],
            ["Humans","Longbowmen","Range",24,33,32,32,20,3,"Human"],
            ["Humans","Militiamen","Spear",7,11,4,11,13,1,"Human"],
            ["Humans","Pikemen","Spear",16,17,11,17,29,2,"Human"],
            ["Orcs","Wolfriders","Cavalry",34,14,14,20,24,3,"Human"],
            ["Orcs","Death Packs","Cavalry",59,21,19,28,29,4,"Human"],
            ["Orcs","Fangs","Infantry",22,14,11,15,14,2,"Human"],
            ["Orcs","Fists","Infantry",36,18,17,18,19,3,"Human"],
            ["Orcs","Clanguards","Range",17,19,21,20,12,2,"Human"],
            ["Orcs","Death Dealers","Range",26,31,30,30,20,3,"Human"],
            ["Orcs","Kobold Cohorts","Spear",9,12,6,12,13,1,"Human"],
            ["Orcs","Clan Guardsmen","Spear",19,18,11,18,33,2,"Human"]
        ]

        // Name,Type,Arctic,Desert,Jungle,Small Forests,Large Forests,Small Hills,Large Hills,Small Mountains,Large Mountains,Plains,Day,Night,Dwarves,Elves,Humans,Orcs,Ranged,Cavalry,Spear,Infantry,Attack,Move,Carry,Magic Resist,Animals,Monstrous,Undead
        const IllyMounts = [
            ["Draught Horse","Siege",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,25,0,0,0,0,0],
            ["Heavy Warhorse","Cavalry",-5,-5,-5,-5,-5,-5,-5,-5,-5,0,0,0,0,0,0,0,0,0,0,0,5,-5,10,0,0,0,0],
            ["Nimble Warhorse","Cavalry",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,24,24,24,24,-8,0,0,0,0,0,0],
            ["Riding Horse","Infantry Range Spear",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,25,0,0,0,0,0],
            ["Steady Warhorse","Cavalry",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5,0,0,0],
            ["Elven Thoroughbred","Cavalry",0,0,0,0,0,0,0,0,0,0,0,0,-20,0,-20,-20,0,0,0,0,0,15,0,0,0,0,0],
            ["Battlebred","Cavalry",-5,-5,-5,-10,-10,-5,-5,-15,-15,0,0,0,-20,-20,0,-20,20,20,20,20,0,0,0,0,0,0,0],
            ["Dwarven Battle Mule","Cavalry",0,0,0,0,0,20,20,20,20,0,0,0,0,-20,-20,-20,0,0,0,0,-5,-10,0,0,0,0,0],
            ["War Wolf","Cavalry",0,0,0,0,0,20,20,0,0,0,0,0,-20,-20,-20,0,0,0,0,0,0,10,20,0,0,0,0],
            ["Armored Charger","Cavalry",0,-10,-10,0,0,-5,-5,-5,-5,0,0,0,0,0,0,0,10,10,10,10,5,5,-30,-5,0,0,0],
            ["Demonheart Thoroughbred","Cavalry",0,0,0,0,0,0,0,0,0,0,0,0,-40,10,-40,-40,5,5,5,5,10,25,0,0,0,0,0],
            ["Demonheart Battlebred","Cavalry",0,0,0,0,0,0,0,-5,-5,0,0,0,-40,-40,10,-40,30,30,30,30,10,10,0,0,0,0,0],
            ["Demonheart Battle Mule","Cavalry",20,20,20,20,20,30,30,30,30,20,0,0,10,-40,-40,-40,5,5,5,5,5,0,0,0,0,0,0],
            ["Demonheart War Wolf","Cavalry",0,0,0,0,0,30,30,0,0,0,0,0,-40,-40,-40,10,5,5,5,5,10,20,30,0,0,0,0]
        ]

        // Name,Type,Arctic,Desert,Jungle,Small Forests,Large Forests,Small Hills,Large Hills,Small Mountains,Large Mountains,Plains,Day,Night,Dwarves,Elves,Humans,Orcs,Ranged,Cavalry,Spear,Infantry,Attack,Move,Carry,Magic Resist,Animals,Monstrous,Undead
        const IllyGear = [
            ["Adventurer's Sword","Sword",0,0,0,-24,-24,60,60,-24,-24,20,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Barbarian Sword","Sword",0,0,0,-24,-24,-24,-24,20,20,60,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Battle Sword","Sword",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,80,-16,-16,-16,0,0,0,0,0,0,0],
            ["Bone Handled Sword","Sword",30,-8,-8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Chitin-Crafted Shortsword","Sword",0,0,0,50,50,0,0,40,40,0,0,0,-8,0,0,10,-14,-14,-14,-14,-12,15,0,0,0,0,0],
            ["Dwarven Battle Axe","Sword",0,0,0,-4,-4,-4,-4,0,0,-2,0,0,6,0,0,0,-4,-4,-4,-4,0,0,0,0,0,0,0],
            ["Ebony-Hilt Sword","Sword",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-4,-4,-4,-4,0,0,0,0,0,0,120],
            ["Elven Sword","Sword",0,0,0,0,0,-4,-4,-2,-2,-2,0,0,0,6,0,0,0,0,0,0,-2,0,0,0,0,0,0],
            ["Fang-Barbed Sword","Sword",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-12,-12,90,-48,20,0,0,0,0,0,0],
            ["War Axe","Sword",0,0,0,0,0,0,0,0,0,0,0,0,30,-8,-4,10,-8,-8,-8,-8,30,-10,0,0,0,0,0],
            ["Light Sword","Sword",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-16,10,0,0,0,0,0],
            ["Longsword","Sword",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-16,-16,-16,80,0,0,0,0,0,0,0],
            ["Machete","Sword",-8,-8,30,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Mountain-Tribe's Sword","Sword",0,0,0,20,20,-24,-24,60,60,-24,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Obsidian Blade","Sword",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-8,-8,-8,0,0,0,125,0,0,50],
            ["Orc Marauder's Sword","Sword",0,0,0,0,0,0,0,0,0,0,0,0,-24,-32,-24,60,-28,-40,-24,-8,80,-10,0,0,0,0,0],
            ["Orcish Sword","Sword",0,0,0,-2,-2,0,0,-2,-2,-4,0,0,0,0,0,6,-2,-2,-2,-2,0,0,0,0,0,0,0],
            ["Razor-Edged Sword","Sword",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,10,10,10,10,10,0,0,0,0,0,0],
            ["Reinforced Sword","Sword",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-8,-8,-8,-8,10,0,0,0,0,140,0],
            ["Sabre","Sword",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-16,80,-16,-16,0,0,0,0,0,0,0],
            ["Scimitar","Sword",-8,30,-8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Seaxe","Sword",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-16,-16,80,-16,0,0,0,0,0,0,0],
            ["Short Sword","Sword",0,0,0,60,60,20,20,-24,-24,-24,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Silversteel Sword","Sword",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,50,25,75,150,0,0,0,0,0,0],
            ["Spiked Sword","Sword",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-16,-16,-16,-16,40,0,0,0,0,0,0],
            ["Traditional Sword","Sword",0,0,0,-2,-2,-2,-2,-4,-4,0,0,0,0,0,6,0,0,0,0,0,-2,0,0,0,0,0,0],
            ["Arctic Bow","Bow",30,-8,-8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Chitin-Cored Bow","Bow",-32,-32,-32,0,0,0,0,0,0,0,0,0,0,0,0,0,40,40,40,40,0,0,0,0,0,0,0],
            ["Desert Bow","Bow",-8,30,-8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Ebony Bow","Bow",0,0,0,0,0,0,0,0,0,0,-16,30,0,0,0,0,-4,-4,-4,-4,-8,0,0,0,0,-12,90],
            ["Elven Spirit Bow","Bow",-36,-36,-36,0,0,0,0,0,0,0,30,0,0,120,0,0,-12,-12,-12,-12,-24,5,0,0,0,0,0],
            ["Hero's Bow","Bow",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-4,-4,-4,-4,-4,-10,0,0,0,135,0],
            ["High-Power Bow","Bow",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-16,-16,-16,80,0,0,0,0,0,0,0],
            ["Hillsman's Bow","Bow",0,0,0,-24,-24,60,60,-24,-24,20,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Hunter's Bow","Bow",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-4,-4,-4,-4,-4,0,0,0,120,0,0],
            ["Composite Bow","Bow",-32,-32,-32,0,0,0,0,0,0,0,0,0,0,0,0,0,-10,-10,-10,-10,75,-20,0,0,0,0,0],
            ["Jungle Bow","Bow",-8,-8,30,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Leopard Gut Bow","Bow",-8,-8,30,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-8,5,0,0,0,0,0],
            ["Light Bow","Bow",0,0,0,0,0,0,0,0,0,0,0,0,0,3,0,0,0,0,0,0,-8,10,0,0,0,0,0],
            ["Long-Draw Bow","Bow",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-16,80,-16,-16,0,0,0,0,0,0,0],
            ["Mammoth Tusk Bow","Bow",30,-8,-8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,30,-10,0,0,0,0,0],
            ["Marksman's Bow","Bow",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,80,-16,-16,-16,0,0,0,0,0,0,0],
            ["Mountain Bow","Bow",0,0,0,20,20,-24,-24,60,60,-24,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Plains Bow","Bow",0,0,0,-24,-24,-24,-24,20,20,60,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Poacher's Bow","Bow",0,0,0,20,20,20,20,0,0,-12,0,0,0,0,0,0,-8,-8,-8,-8,0,5,0,0,100,-36,0],
            ["Rapid-Draw Bow","Bow",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-16,-16,80,-16,0,0,0,0,0,0,0],
            ["Three-Wood Bow","Bow",-32,-32,-32,0,0,0,0,0,0,0,0,0,0,15,0,0,25,25,25,25,0,0,0,0,0,0,0],
            ["War Bow","Bow",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,6,-15,0,0,0,0,0],
            ["Woodsman's Bow","Bow",0,0,0,60,60,20,20,-24,-24,-24,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Arctic Spear","Spear",30,-8,-8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Battle Spear","Spear",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-16,-16,-16,80,0,0,0,0,0,0,0],
            ["Boar Spear","Spear",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-4,0,-4,-4,-16,0,0,0,120,0,0],
            ["Defender's Spear","Spear",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,80,-16,-16,-16,0,0,0,0,0,0,0],
            ["Desert Pike","Spear",0,40,-16,0,0,0,0,0,0,0,0,0,0,0,0,0,-16,20,-16,-16,0,0,0,0,0,0,0],
            ["Desert Spear","Spear",-8,30,-8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Dragon Spear","Spear",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-8,0,-8,-8,-16,-10,0,0,0,150,0],
            ["Duelling Spear","Spear",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-16,-16,80,-16,0,0,0,0,0,0,0],
            ["Ebony Spear","Spear",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-4,-4,-4,-4,0,0,0,0,0,0,60],
            ["Fang-Barbed Spear","Spear",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-8,-8,60,-32,10,0,0,0,0,0,0],
            ["Fang-Tipped Spear","Spear",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,20,-24,40,-24,0,5,0,0,40,0,0],
            ["Forester's Spear","Spear",0,0,0,60,60,20,20,-24,-24,-24,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Harpoon-Spear","Spear",20,-4,-4,0,0,0,0,0,0,0,0,0,0,0,0,0,-16,-16,-16,-16,-8,5,0,0,100,0,0],
            ["Hill-Tribe Spear","Spear",0,0,0,-24,-24,60,60,-24,-24,20,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Iron-Banded Spear","Spear",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,10,0,40,0,40,-4,-10,0,0,0,60,0],
            ["Jungle Hunter's Spear","Spear",-4,-4,20,0,0,0,0,0,0,0,0,0,0,0,0,0,-12,-12,-12,-12,-4,10,0,0,90,0,0],
            ["Jungle Spear","Spear",-8,-8,30,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Light Spear","Spear",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-16,10,0,0,0,0,0],
            ["Mountain Spear","Spear",0,0,0,20,20,-24,-24,60,60,-24,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Obsidian-Tipped Spear","Spear",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-8,0,0,0,50,0,-8,20],
            ["Pike","Spear",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-16,80,-16,-16,0,0,0,0,0,0,0],
            ["Plainsman's Spear","Spear",0,0,0,-24,-24,-24,-24,20,20,60,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Razor-Edged Spear","Spear",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,10,10,10,10,10,0,0,0,0,0,0],
            ["Silversteel Spear","Spear",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,25,0,25,50,0,0,0,0,0,0],
            ["Trident","Spear",-2,-2,10,0,0,0,0,0,0,0,0,0,0,0,0,0,-4,0,-4,60,-4,0,0,0,0,0,0],
            ["War Spear","Spear",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,6,-15,0,0,0,0,0],
            ["Animal-Scale Armour","Leather",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,15,-4,-4,-4,-4,0,10,0,0,120,120,120],
            ["Cloth-Backed Leather","Leather",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,120,-12,-12,-12,0,0,0,0,0,0,0],
            ["Desert Armour","Leather",-8,40,-8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Extra Heavy Armour","Leather",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,100,100,100,100,-8,-40,0,0,0,0,0],
            ["Extra Light Armour","Leather",0,0,0,0,0,0,0,0,0,0,0,0,0,5,0,15,-10,-10,-10,-10,-10,15,0,0,0,0,0],
            ["Forester's Armour","Leather",0,0,0,60,60,20,20,-24,-24,-24,0,0,0,40,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Fur-Lined Armour","Leather",40,-24,-24,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Hardened Leather","Leather",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-12,-12,120,-12,0,0,0,0,0,0,0],
            ["Heavy Leather","Leather",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,10,10,10,10,-2,-10,0,0,0,0,0],
            ["Highland Armour","Leather",0,0,0,20,20,-24,-24,60,60,-24,0,0,0,0,0,40,0,0,0,0,0,0,0,0,0,0,0],
            ["Jungle Armour","Leather",-8,-8,40,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Light Leather","Leather",0,0,0,0,0,0,0,0,0,0,0,0,0,10,0,30,-4,-4,-4,-4,-4,10,0,0,0,0,0],
            ["Midnight Armour","Leather",0,0,0,0,0,0,0,0,0,0,-12,90,0,0,0,0,-4,-4,-4,-4,10,0,0,0,0,0,0],
            ["Over-Padded Armour","Leather",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-16,-16,-16,-16,0,-10,0,0,140,0,0],
            ["Plainsman's Armour","Leather",0,0,0,-24,-24,-24,-24,20,20,60,0,0,0,0,40,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Reinforced Leather","Leather",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-6,24,-6,-6,0,0,0,0,0,0,0],
            ["Splintmail","Leather",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-12,-12,-12,120,0,0,0,0,0,0,0],
            ["Sun-Burnished Armour","Leather",0,0,0,0,0,0,0,0,0,0,90,-12,0,0,0,0,-4,-4,-4,-4,10,0,0,0,0,0,0],
            ["Upland Armour","Leather",0,0,0,-24,-24,60,60,-24,-24,20,0,0,40,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Vanguard's Armour","Leather",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-12,-12,-12,-12,100,-10,0,0,0,0,0],
            ["Cloth-Backed Chainmail","Chain",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,80,-8,-8,-8,0,0,0,0,0,0,0],
            ["Desert Chainmail","Chain",-8,30,-8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Double-Weave Chainmail","Chain",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-4,-4,16,-4,0,0,0,0,0,0,0],
            ["Extra Heavy Chainmail","Chain",-8,-8,-8,0,0,0,0,0,0,0,0,0,0,0,0,0,30,30,30,30,-4,-40,0,0,0,0,0],
            ["Extra Light Chainmail","Chain",0,25,25,0,0,0,0,0,0,0,0,0,0,0,0,0,-10,-10,-10,-10,-10,15,0,0,0,0,0],
            ["Fur-Lined Chainmail","Chain",30,-24,-24,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Heavy Chain Armour","Chain",-4,-4,-4,0,0,0,0,0,0,0,0,0,0,0,0,0,4,4,4,4,-2,-10,0,0,0,0,0],
            ["Highland Chainmail","Chain",0,0,0,20,20,-24,-24,60,60,-24,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Hillsman's Chainmail","Chain",0,0,0,-24,-24,60,60,-24,-24,20,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Jungle Chainmail","Chain",-8,-8,30,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Light Chain Armour","Chain",0,5,5,0,0,0,0,0,0,0,0,0,0,0,0,0,-4,-4,-4,-4,-4,10,0,0,0,0,0],
            ["Master-Crafted Chainmail","Chain",0,0,0,0,0,0,0,0,0,0,0,0,0,0,50,0,25,25,25,25,-10,-10,0,0,0,0,0],
            ["Over-Padded Chainmail","Chain",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-10,0,0,50,0,0],
            ["Plainsman's Chainmail","Chain",0,0,0,-24,-24,-24,-24,20,20,60,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Reinforced Chainmail","Chain",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-8,80,-8,-8,0,0,0,0,0,0,0],
            ["Silversteel Chainmail","Chain",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,75,75,75,75,40,0,0,0,0,0,0],
            ["Thick-Ring Chainmail","Chain",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-8,-8,-8,80,0,0,0,0,0,0,0],
            ["Vanguard's Chainmail","Chain",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-4,-4,-4,-4,5,0,0,0,0,0,0],
            ["Woodsman's Chainmail","Chain",0,0,0,60,60,20,20,-24,-24,-24,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Ancient Pattern Armour","Plate",-16,-16,-16,0,0,0,0,0,0,0,0,0,0,0,0,0,50,50,50,25,0,5,0,0,0,0,0],
            ["Chain-Edged Platemail","Plate",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,16,-4,-4,-4,0,0,0,0,0,0,0],
            ["Desert Platemail","Plate",-12,30,-12,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Dwarven Champion's","Plate",-20,-20,-20,0,0,30,30,10,10,0,0,0,40,-24,-24,-24,70,50,70,50,20,-50,0,0,0,0,0],
            ["Forester's Platemail","Plate",0,0,0,60,60,20,20,-24,-24,-24,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Fur-Lined Platemail","Plate",30,-36,-36,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Heavy Platemail","Plate",-5,-5,-5,0,0,0,0,0,0,0,0,0,0,0,0,0,4,4,4,4,-2,-20,0,0,0,0,0],
            ["Highland Platemail","Plate",0,0,0,20,20,-24,-24,60,60,-24,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Jungle Platemail","Plate",-12,-12,30,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Light Platemail","Plate",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-4,-4,-4,-4,-4,10,0,0,0,0,0],
            ["Obsidian Platemail","Plate",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-4,-4,-4,-6,-4,-10,0,200,0,0,35],
            ["Plainsman's Platemail","Plate",0,0,0,-24,-24,-24,-24,20,20,60,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Reinforced Platemail","Plate",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-8,80,-8,-8,0,0,0,0,0,0,0],
            ["Silversteel Platemail","Plate",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,75,75,75,75,40,0,0,0,0,0,0],
            ["Spiked Platemail","Plate",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-4,-4,-4,-4,10,0,0,0,50,90,0],
            ["Thickened Platemail","Plate",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-4,-4,16,-4,0,0,0,0,0,0,0],
            ["Under-Padded Platemail","Plate",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-8,-8,-8,80,0,0,0,0,0,0,0],
            ["Upland Platemail","Plate",0,0,0,-24,-24,60,60,-24,-24,20,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Vanguard's Platemail","Plate",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-4,-4,-4,-4,5,0,0,0,0,0,0],
            ["Soul-Forged Blade","Sword",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            ["Flanged Mace","Sword",0,0,-10,-10,-10,5,5,5,5,0,0,0,0,0,0,0,0,-5,-10,0,10,0,0,0,0,0,0],
            ["Goldstone Warhammer","Sword",0,0,0,-5,-5,10,10,10,10,-5,0,0,5,-5,-5,5,0,0,0,0,-5,10,10,0,10,0,0],
            ["Morningstar","Sword",0,0,-5,-5,-5,5,5,5,5,0,0,0,0,0,0,0,15,15,-10,-10,8,0,0,0,0,0,0],
            ["Spiked Flail","Sword",10,10,-15,-15,-15,0,0,-15,-15,10,0,0,0,0,0,0,-10,-10,-10,5,35,0,0,0,0,0,0],
            ["Titan Hammer","Sword",0,-5,0,-5,-5,0,0,0,0,0,0,0,0,0,0,0,10,10,-10,-10,20,-5,-10,0,0,0,0],
            ["Yura Warmace","Sword",0,-5,0,-5,-5,0,0,0,0,0,0,0,0,0,0,0,-10,-10,10,10,20,-5,-10,0,0,0,0],
            ["Decimation Mallet","Sword",-5,0,-5,-5,-5,0,0,0,0,0,0,0,0,0,0,0,5,5,5,5,19,-5,0,0,0,0,0],
            ["Ridersbane Pick","Sword",0,0,0,0,0,10,10,0,0,10,0,0,0,0,0,0,-10,32,0,0,3,0,0,0,0,0,0],
            ["Possessed Falchion","Sword",0,0,0,0,0,0,0,0,0,0,-10,30,0,0,0,0,0,0,0,0,5,0,0,0,0,30,45],
            ["Consecrated Scepter","Sword",0,0,0,0,0,0,0,0,0,0,30,-10,0,0,0,0,0,0,0,0,5,0,0,0,0,30,45],
            ["Jeweled Lightblade","Sword",0,0,0,10,10,-5,-5,-5,-5,10,0,0,-5,5,5,-5,0,0,0,0,-5,10,10,0,10,0,0],
            ["Twilight Greatsword","Sword",0,0,0,0,0,0,0,0,0,0,-25,65,0,0,0,0,0,0,0,0,0,-10,0,25,0,0,0],
            ["Dawnbreaker Greatsword","Sword",0,0,0,0,0,0,0,0,0,0,65,-25,0,0,0,0,0,0,0,0,0,-10,0,25,0,0,0],
            ["Viper Estoc","Sword",0,0,25,0,0,0,0,0,0,0,0,0,0,0,0,0,-4,-4,-4,6,-4,15,10,0,30,0,0],
            ["Deathspike Rapier","Sword",0,10,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-10,-10,-10,-10,10,20,0,0,0,0,0],
            ["Penumbral Falchion","Sword",5,5,5,5,5,5,5,5,5,5,-5,50,0,0,0,0,5,5,5,5,25,2,0,15,0,130,145],
            ["Resplendent Scepter","Sword",5,5,5,5,5,5,5,5,5,5,50,-5,0,0,0,0,5,5,5,5,25,2,0,15,0,130,145],
            ["Greatsword of Dusk","Sword",5,5,5,5,5,5,5,5,5,5,0,150,0,0,0,0,5,5,5,5,10,5,0,70,0,5,5],
            ["Greatsword of Dawn","Sword",5,5,5,5,5,5,5,5,5,5,150,0,0,0,0,0,5,5,5,5,10,2,0,70,0,5,5],
            ["Serpent's Kiss","Sword",10,10,10,10,10,10,10,10,10,10,0,0,0,0,0,0,10,10,10,10,5,60,30,10,100,0,0],
            ["Deathwish Flail","Sword",50,50,0,0,0,0,0,0,0,50,0,0,0,0,0,0,5,5,5,5,170,0,0,10,0,0,0],
            ["Bulwark Battle Edge","Sword",60,60,60,60,60,60,60,60,60,60,0,0,0,0,0,0,80,80,80,80,5,0,0,10,0,0,0],
            ["Bane of Kerberos","Sword",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,50,100,75,125,200,0,0,0,0,0,50],
            ["Hailstorm Bow","Bow",5,5,-5,-5,-5,0,0,5,5,5,0,0,0,0,0,0,15,15,-10,-10,4,2,0,0,0,0,10],
            ["Rockpiercer Recurve Bow","Bow",-5,5,5,5,5,0,0,-5,-5,5,0,0,0,0,0,0,-10,-10,15,15,4,2,0,0,0,0,10],
            ["Siege Bow","Bow",10,10,-15,-15,-15,0,0,-15,-15,10,0,-5,0,0,0,0,5,-5,-5,-5,35,-10,-5,0,0,0,0],
            ["Gilded Longbow","Bow",0,0,0,10,10,-5,-5,-5,-5,10,0,0,-5,5,5,-5,0,0,0,0,-5,10,10,0,50,0,0],
            ["Ornate Shortbow","Bow",0,0,0,-5,-5,10,10,10,10,-5,0,0,5,-5,-5,5,0,0,0,0,-5,10,10,0,50,0,0],
            ["Flatbow","Bow",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,10,10,10,10,0,0,0,0,-20,-20,-20],
            ["Nightstalker Greatbow","Bow",0,0,0,0,0,0,0,0,0,0,-25,65,0,0,0,0,0,0,0,0,0,-10,0,25,0,0,0],
            ["Dawnhunter Greatbow","Bow",0,0,0,0,0,0,0,0,0,0,65,-25,0,0,0,0,0,0,0,0,0,-10,0,25,0,0,0],
            ["Wicked Bow","Bow",0,0,0,0,0,0,0,0,0,0,-10,30,0,0,0,0,0,0,0,0,5,0,0,0,0,30,45],
            ["Celestial Bow","Bow",0,0,0,0,0,0,0,0,0,0,30,-10,0,0,0,0,0,0,0,0,5,0,0,0,0,30,45],
            ["Sniper's Bow","Bow",-10,5,-10,-10,-10,5,5,-10,-10,5,0,-10,0,0,0,0,85,-30,-30,-30,5,0,0,0,0,0,0],
            ["Reaper Longbow","Bow",0,-5,0,-5,-5,0,0,0,0,35,0,0,0,0,0,0,10,10,-10,-10,20,-5,-10,0,0,0,0],
            ["Hellfire Recurve","Bow",0,35,0,-5,-5,0,0,0,0,-5,0,0,0,0,0,0,-10,-10,10,10,20,-5,-10,0,0,0,0],
            ["Slayer's Shortbow","Bow",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-10,-10,-10,-10,10,20,0,0,0,0,0],
            ["Viper Shortbow","Bow",0,0,25,0,0,0,0,0,0,0,0,0,0,0,0,0,-6,-6,-6,-6,-4,15,5,0,30,0,0],
            ["Death's Reach","Bow",5,5,5,5,5,5,5,5,5,5,0,50,0,0,0,0,5,5,5,5,25,2,0,15,0,130,145],
            ["Hand of the Heavens","Bow",5,5,5,5,5,5,5,5,5,5,50,0,0,0,0,0,5,5,5,5,25,2,0,15,0,130,145],
            ["Blackout Greatbow","Bow",5,5,5,5,5,5,5,5,5,5,-5,150,0,0,0,0,5,5,5,5,10,2,0,70,0,5,5],
            ["Aurora Greatbow","Bow",5,5,5,5,5,5,5,5,5,5,150,-5,0,0,0,0,5,5,5,5,10,2,0,70,0,5,5],
            ["Cobrastrike Shortbow","Bow",10,10,45,10,10,10,10,10,10,10,0,0,0,0,0,0,10,10,10,10,5,60,30,10,100,0,0],
            ["Heartpiercer","Bow",50,50,0,0,0,0,0,0,0,50,0,0,0,0,0,0,5,5,5,5,170,0,0,10,0,0,0],
            ["Citadel Bow","Bow",60,60,60,60,60,60,60,60,60,60,0,0,0,0,0,0,80,80,80,80,5,0,0,10,0,0,0],
            ["Hunter of Kerberos","Bow",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,75,50,100,125,200,0,0,0,0,0,50],
            ["Becs De Corbin","Spear",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-12,8,-12,12,8,0,0,0,0,0,0],
            ["Planson","Spear",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-12,-12,8,12,8,0,0,0,0,0,0],
            ["Winged Spear","Spear",0,0,-12,-12,-12,8,8,2,2,8,0,0,0,0,0,0,5,-5,30,-20,5,0,0,0,0,0,0],
            ["Grim Spontoon","Spear",0,0,15,15,15,0,0,0,0,0,0,0,0,0,0,0,6,-6,-6,6,-6,8,0,0,0,0,0],
            ["Naginata","Spear",5,5,-6,-6,-6,16,16,16,16,-6,0,0,0,0,0,0,0,0,0,0,20,-5,-5,0,0,0,0],
            ["Spear of the Asp","Spear",0,0,25,0,0,0,0,0,0,0,0,0,0,0,0,0,15,-5,-5,0,-10,15,0,0,30,0,0],
            ["Wastelander Angon","Spear",-5,0,2,2,2,10,10,-5,-5,10,0,0,0,0,0,0,5,5,5,5,0,6,-5,0,5,0,0],
            ["Jeweled Labrys","Spear",0,0,0,10,10,-5,-5,-5,-5,10,0,0,-5,5,5,-5,0,0,0,0,-5,10,10,0,10,0,0],
            ["Opulent Glaive","Spear",0,0,0,-5,-5,10,10,10,10,-5,0,0,5,-5,-5,5,0,0,0,0,-5,10,10,0,10,0,0],
            ["Moonbeam Poleaxe","Spear",0,0,0,0,0,0,0,0,0,0,-25,65,0,0,0,0,0,0,0,0,0,-10,0,25,0,0,0],
            ["Sunburst Halberd","Spear",0,0,0,0,0,0,0,0,0,0,65,-25,0,0,0,0,0,0,0,0,0,-10,0,25,0,0,0],
            ["Fiendish Lance","Spear",0,0,0,0,0,0,0,0,0,0,-10,30,0,0,0,0,0,0,0,0,5,0,0,0,0,30,45],
            ["Radiant Bardiche","Spear",0,0,0,0,0,0,0,0,0,0,30,-10,0,0,0,0,0,0,0,0,5,0,0,0,0,30,45],
            ["Boreal Billhook","Spear",45,0,-5,-5,-5,0,0,0,0,0,0,-5,0,0,0,0,10,10,-10,-10,25,-5,-10,0,0,0,0],
            ["War Scythe","Spear",0,45,-5,-5,-5,0,0,0,0,0,0,-5,0,0,0,0,-10,-10,10,10,25,-5,-10,0,0,0,0],
            ["Death's-Head Lance","Spear",5,5,5,5,5,5,5,5,5,5,-5,50,0,0,0,0,5,5,5,5,25,2,0,15,0,130,145],
            ["Divine Verdict","Spear",5,5,5,5,5,5,5,5,5,5,50,-5,0,0,0,0,5,5,5,5,25,2,0,15,0,130,145],
            ["Mooncrusher Poleaxe","Spear",5,5,5,5,5,5,5,5,5,5,0,150,0,0,0,0,5,5,5,5,10,2,0,70,0,5,5],
            ["Helios Halberd","Spear",5,5,5,5,5,5,5,5,5,5,150,0,0,0,0,0,5,5,5,5,10,2,0,70,0,5,5],
            ["Venomstrike Spear","Spear",10,10,10,10,10,10,10,10,10,10,0,0,0,0,0,0,10,10,10,10,5,60,30,10,100,0,0],
            ["Mancleaver","Spear",50,50,0,0,0,0,0,0,0,50,0,0,0,0,0,0,5,5,5,5,170,0,0,10,0,0,0],
            ["Angon of the Aegis","Spear",60,60,60,60,60,60,60,60,60,60,0,0,0,0,0,0,80,80,80,80,5,0,0,10,0,0,0],
            ["Torment of Kerberos","Spear",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,50,125,100,75,200,0,0,0,0,0,50],
            ["Lionsmane Armour","Leather",0,10,0,0,0,0,0,0,0,0,10,0,0,0,0,0,-10,-10,10,10,5,0,0,0,50,0,0],
            ["Reinforced Tunic","Leather",5,-5,-5,-5,-5,5,5,-5,-5,5,0,0,0,0,0,0,30,30,30,30,-15,0,-10,0,0,0,0],
            ["Warding Leather","Leather",0,0,0,0,0,0,0,0,0,0,0,5,0,0,0,0,0,0,0,-6,0,0,0,45,0,0,45],
            ["Ornate Tunic","Leather",0,0,0,10,10,-5,-5,-5,-5,10,0,0,-5,5,5,-5,0,0,0,0,-5,10,10,0,30,0,0],
            ["Snakeskin Tunic","Leather",0,0,25,0,0,0,0,0,0,0,0,0,0,0,0,0,15,-5,-5,0,-10,15,5,0,15,0,0],
            ["Ursine Leather","Leather",35,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-10,-10,-10,-10,10,20,0,0,0,0,0],
            ["Peerless Leather","Leather",-10,-10,-10,10,10,5,5,5,5,5,0,0,0,0,0,0,5,5,5,5,0,0,0,0,5,5,5],
            ["Hellborn Tunic","Leather",0,0,0,0,0,0,0,0,0,0,-10,30,0,0,0,0,0,0,0,0,5,0,0,0,0,10,15],
            ["Astral Leather","Leather",0,0,0,0,0,0,0,0,0,0,30,-10,0,0,0,0,0,0,0,0,5,0,0,0,0,10,15],
            ["Ornamented Leather","Leather",0,0,0,-5,-5,10,10,10,10,-5,0,0,5,-5,-5,5,0,0,0,0,-5,10,10,0,30,0,0],
            ["Deathstalker Garb","Leather",5,5,5,5,5,5,5,5,5,5,-5,50,0,0,0,0,5,5,5,5,25,2,0,15,0,130,145],
            ["Righteous Embrace","Leather",5,5,5,5,5,5,5,5,5,5,50,-5,0,0,0,0,5,5,5,5,25,2,0,15,0,130,145],
            ["Tunic of the Shrouded","Leather",5,5,5,5,5,5,5,5,5,5,0,150,0,0,0,0,5,5,5,5,10,2,0,70,0,5,5],
            ["Tunic of Radiance","Leather",5,5,5,5,5,5,5,5,5,5,150,0,0,0,0,0,5,5,5,5,10,2,0,70,0,5,5],
            ["Cobra's Hood","Leather",10,10,10,10,10,10,10,10,10,10,0,0,0,0,0,0,10,10,10,10,5,60,30,10,100,0,0],
            ["Sadist's Surcoat","Leather",50,50,0,0,0,0,0,0,0,50,0,0,0,0,0,0,5,5,5,5,170,0,0,10,0,0,0],
            ["Redoubt Leather","Leather",60,60,60,60,60,60,60,60,60,60,0,0,0,0,0,0,80,80,80,80,5,0,0,10,0,0,0],
            ["Hide of Kerberos","Leather",20,20,20,20,20,20,20,20,20,20,0,0,0,0,0,0,125,125,125,125,30,0,0,0,0,0,50],
            ["Heirloom Brigadine","Chain",0,0,0,-5,-5,10,10,10,10,-5,0,0,5,-5,-5,5,0,0,0,0,-5,10,10,0,30,0,0],
            ["Jewel Encrusted Doublet","Chain",0,0,0,10,10,-5,-5,-5,-5,10,0,0,-5,5,5,-5,0,0,0,0,-5,10,10,0,30,0,0],
            ["Peerless Lamellar","Chain",-10,-10,-10,10,10,5,5,5,5,5,0,0,0,0,0,0,5,5,5,5,0,0,0,0,5,5,5],
            ["Serpentscale Doublet","Chain",0,0,25,0,0,0,0,0,0,0,0,0,0,0,0,0,15,-5,-5,0,-10,15,5,0,15,0,0],
            ["Darkheart Ringmail","Chain",0,0,0,0,0,0,0,0,0,0,-10,30,0,0,0,0,0,0,0,0,5,0,0,0,0,10,15],
            ["Exalted Ringmail","Chain",0,0,0,0,0,0,0,0,0,0,30,-10,0,0,0,0,0,0,0,0,5,0,0,0,0,10,15],
            ["Chainmail of Warding","Chain",0,0,0,0,0,0,0,0,0,0,0,5,0,0,0,0,-6,0,0,0,0,0,0,45,0,0,45],
            ["Siege Brigandine","Chain",10,10,-15,-15,-15,0,0,-15,-15,10,0,0,0,0,0,0,25,-5,-5,-5,20,-5,-5,0,0,0,0],
            ["Daystrider Chainmail","Chain",0,0,0,0,0,0,0,0,0,0,65,-25,0,0,0,0,0,0,0,0,0,-10,0,25,0,0,0],
            ["Moonrise Chainmail","Chain",0,0,0,0,0,0,0,0,0,0,-25,65,0,0,0,0,0,0,0,0,0,-10,0,25,0,0,0],
            ["Demonscale Mail","Chain",5,5,5,5,5,5,5,5,5,5,-5,50,0,0,0,0,5,5,5,5,25,2,0,15,0,130,145],
            ["Sanctified Ringmail","Chain",5,5,5,5,5,5,5,5,5,5,50,-5,0,0,0,0,5,5,5,5,25,0,0,15,0,130,145],
            ["Chainmail of Nightfall","Chain",5,5,5,5,5,5,5,5,5,5,0,150,0,0,0,0,5,5,5,5,10,2,0,70,0,5,5],
            ["Scintillating Chainmail","Chain",5,5,5,5,5,5,5,5,5,5,150,0,0,0,0,0,5,5,5,5,10,2,0,70,0,5,5],
            ["Ouroboros Doublet","Chain",10,10,0,10,10,10,10,10,10,10,0,0,0,0,0,0,10,10,10,10,5,60,30,10,100,0,0],
            ["Deathgiver's Caress","Chain",50,50,0,0,0,0,0,0,0,50,0,0,0,0,0,0,5,5,5,5,170,0,0,10,0,0,0],
            ["Mail of Impunity","Chain",60,60,60,60,60,60,60,60,60,60,0,0,0,0,0,0,80,80,80,80,5,0,0,10,0,0,0],
            ["Scale of Kerberos","Chain",10,10,10,10,10,10,10,10,10,10,0,0,0,0,0,0,150,150,150,150,30,0,0,10,0,0,50],
            ["Adorned Platemail","Plate",0,0,0,-5,-5,10,10,10,10,-5,0,0,5,-5,-5,5,0,0,0,0,-5,10,10,0,30,0,0],
            ["Trophy Platemail","Plate",0,0,0,10,10,-5,-5,-5,-5,10,0,0,-5,5,5,-5,0,0,0,0,-5,10,10,0,30,0,0],
            ["Peerless Platemail","Plate",-10,-10,-10,10,10,5,5,5,5,5,0,0,0,0,0,0,5,5,5,5,0,0,0,0,5,5,5],
            ["Deathadder Platemail","Plate",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,15,-5,-5,0,-10,15,5,0,15,0,0],
            ["Platemail of the Void","Plate",0,0,0,0,0,0,0,0,0,0,-10,30,0,0,0,0,0,0,0,0,5,0,0,0,0,10,15],
            ["Elysian Platemail","Plate",0,0,0,0,0,0,0,0,0,0,30,-10,0,0,0,0,0,0,0,0,5,0,0,0,0,10,15],
            ["Lunar Platemail","Plate",0,0,0,0,0,0,0,0,0,0,-25,65,0,0,0,0,0,0,0,0,0,-10,0,25,0,0,0],
            ["Solar Platemail","Plate",0,0,0,0,0,0,0,0,0,0,65,-25,0,0,0,0,0,0,0,0,0,-10,0,25,0,0,0],
            ["Warding Platemail","Plate",0,0,0,0,0,0,0,0,0,0,0,5,0,0,0,0,0,0,-6,0,0,0,0,45,0,0,45],
            ["Titansbane Platemail","Plate",30,5,-10,-5,-5,0,0,5,5,-5,0,0,0,0,0,0,-10,-10,-10,-10,50,-10,-5,0,0,65,-5],
            ["Pandemonium Plate","Plate",5,5,5,5,5,5,5,5,5,5,-5,50,0,0,0,0,5,5,5,5,25,2,0,15,0,130,145],
            ["Aegis of Virtue","Plate",5,5,5,5,5,5,5,5,5,5,50,-5,0,0,0,0,5,5,5,5,25,0,0,15,0,130,145],
            ["Gloom Ward Full Plate","Plate",5,5,5,5,5,5,5,5,5,5,0,150,0,0,0,0,5,5,5,5,10,0,0,70,0,5,5],
            ["Brightwalker Full Plate","Plate",5,5,5,5,5,5,5,5,5,5,150,0,0,0,0,0,5,5,5,5,10,0,0,70,0,5,5],
            ["Basilisk's Gaze","Plate",10,10,10,10,10,10,10,10,10,10,0,0,0,0,0,0,10,10,10,10,5,60,30,10,100,0,0],
            ["Breastplate of Bedlam","Plate",50,50,0,0,0,0,0,0,0,50,0,0,0,0,0,0,5,5,5,5,170,0,0,10,0,0,0],
            ["Impenetrable Platemail","Plate",60,60,60,60,60,60,60,60,60,60,0,0,0,0,0,0,80,80,80,80,5,0,0,10,0,0,0],
            ["Plate of Kerberos","Plate",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,175,175,175,175,150,0,0,0,0,0,50],
            ["Moonshatter Marksman's Bow","Bow",8,8,-4,-4,-4,11,11,16,16,11,0,25,0,0,0,0,95,0,70,50,70,0,0,0,40,0,40],
            ["Moonshatter Khopesh","Sword",8,8,-4,-4,-4,11,11,16,16,11,0,25,0,0,0,0,0,70,50,95,190,0,0,0,40,0,40],
            ["Moonshatter Brandistock","Spear",8,8,-4,-4,-4,11,11,16,16,11,0,25,0,0,0,0,0,95,70,50,90,0,0,0,40,0,40],
            ["Moonshatter Leather","Leather",8,8,-4,-4,-4,11,11,16,16,11,0,25,0,0,0,0,13,13,155,13,140,0,0,0,40,0,40],
            ["Moonshatter Chainmail","Chain",8,8,-4,-4,-4,11,11,16,16,11,0,25,0,0,0,0,100,100,100,100,75,0,0,0,40,0,40],
            ["Moonshatter Platemail","Plate",8,8,-4,-4,-4,11,11,16,16,11,0,25,0,0,0,0,110,115,115,115,75,0,0,0,40,0,40]
        ]

        // others data structures to populate select inputs
        const optionsTerrains = ["Plains","Small Forests","Large Forests","Small Hills","Large Hills","Small Mountains","Large Mountains","Buildings"];
        const optionsBiomes = ["-","Arctic","Desert","Jungle"];

        const optionsTimes = ["07:00-18:59","19:00-06:59"];
        const optionsTimesValues = ["Day","Night"];

        const optionsRaces = ["Dwarves","Elves","Humans","Orcs"];
        const optionsUnitTypes = ["Cavalry","Infantry","Range","Spear"];
        const optionsUnitTiers = ["T2","T1"];

        const optionsPrestigeBonuses = ["0%","10%"];
        const optionsPrestigeBonusesValues = [0,0.1];

        const optionsComNumbers = [5,4,3,2,1];

        const optionsComHeroism = [10,9,8,7,6,5,4,3,2,1,0];

        const optionsComDivT1 = ["10%","9%","8%","7%","6%","5%","4%","3%","2%","1%","0%"];
        const optionsComDivT1Values = [0.1,0.09,0.08,.07,0.06,0.05,0.04,0.03,0.02,0.01,0];
        
        const optionsComDivT2 = ["15%","14%","13%","12%","11%","10%","9%","8%","7%","6%","5%","4%","3%","2%","1%","0%"];
        const optionsComDivT2Values = [0.15,0.14,0.13,0.12,0.11,0.1,0.09,0.08,.07,0.06,0.05,0.04,0.03,0.02,0.01,0];

        const optionsYesNo = ["Yes","No"];
        const optionsNoYes = ["No","Yes"];

        const optionsGearRankingNumbers = [10,20,15,5,0];

  // ---------- the floating menu (Dashboard look, themes, red x at the top right, no bottom Close) ----------
  const KEY = 'illyHuntCalc';
  const DEF = { w: 600, h: '', left: null, topPx: null, v: {} };   // v holds the choices the calculator itself remembers (race, type, tiers, gear, details, gear ranked)
  const load = () => { try { return Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return Object.assign({}, DEF); } };
  const S = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage blocked: the calculator still works for this page */ } };
  const lsGet = k => Object.prototype.hasOwnProperty.call(S.v, k) ? S.v[k] : null;   // the calculator's own getItem and setItem, kept in the one key above
  const lsSet = (k, v) => { S.v[k] = String(v); save(); };

  let panel = null;
  const handles = {};
  const $ = id => panel ? panel.querySelector('#hc-' + id) : null;   // every id of the menu starts with hc-
    let selectDetails, selectGearRanked, selectTime, selectTerrain, selectBiome, selectAtkRace, selectAtkType, selectAtkComTier, selectAtkTroopsTier, inputBiomeBonus, selectPrestigeBonus, selectComNum, selectComWeapon, selectComArmor, selectComHorse, selectComHeroism, selectComDivisionBonus, selectNPC, textToParse, inputDefBonus, tableDefender, tableSuggestion, tableGearRanking;

  // ---------- the calculator (Bolism's Hunting Calculator v3 Beta, the code unchanged except where it reads the page) ----------
        const gFormatNum = new Intl.NumberFormat("en-US");

        var gRankGearNumber;
        var gDetails;

        var gDayNight;
        var gTerrain;
        var gBiome;
        var gNPCFamily;

        var gAtkRace,gAtkType,gAtkComTier,gAtkTroopTier;
        var gBonusPrestige;
        var gBonusBiome;

        var gAtkComNumber;
        var gAtkComWeapon,gAtkComArmor,gAtkComHorse;
        var gAtkComHeroism;
        var gAtkComDivBonus;
        
        var gNPCs;
        var gNPCsNumbers;
        var gNPCsDefBonus;
        
        var gAtkCom;
        var gAtkTroops;
        var gAtkComGearBonus;
        var gAtkTroopsGearBonus;

        var gAtkTerrainBonus;

        var gAtkDivEliteNum;
        var gAtkHeroicEliteNum;
        var gAtkFullEliteNum;

        var gTotalDef,gTotalDefUnits,gTotalXP,gTotalAtk;

        var gPreviousNPCsLength;

        var gSavedWeapon,gSavedArmor,gSavedHorse;

        // dynamic arrays for select inputs
        var optionsComWeapons = [];
        var optionsComWeaponsValues = [];
        var optionsComArmors = [];
        var optionsComArmorsValues = [];
        var optionsComHorses = [];
        var optionsComHorsesValues = [];
        // HELPERS
        function setUIVal(uiElement,value) {
            $(uiElement).innerHTML = value;
        }

        function populateSelect(select,options) {
            let sel = $(select);
            for(let i = 0; i < options.length; i++) {
                let opt = options[i];
                let el = document.createElement("option");
                el.textContent = opt;
                el.value = opt;
                sel.appendChild(el);
            }   
        }        
        function populateSelectWithValues(select,options,values) {
            let sel = $(select);
            for(let i = 0; i < options.length; i++) {
                let opt = options[i];
                let val = values[i];
                let el = document.createElement("option");
                el.textContent = opt;
                el.value = val;
                sel.appendChild(el);
            }   
        }
        function emptySelect(select){
            let sel = $(select);
            while(sel.length > 0) {
                sel.remove(0);
            }
        }

        function showRows(rows) {
            rows.forEach(row => {
                $("tr_d"+row+"_1").style.display = '';
                $("tr_d"+row+"_2").style.display = '';
            });
        }
        function hideRows(rows) {
            rows.forEach(row => {
                $("tr_d"+row+"_1").style.display = 'none';
                $("tr_d"+row+"_2").style.display = 'none';
            });
        }

        function findDuplicateWords(str) {
            let strParts = str.trim().split(" ");
            let res = [];

            for (let i =0; i < strParts.length; i++){
                if (strParts.indexOf[strParts[i]] !== strParts.lastIndexOf(strParts[i])) {
                    if (!res.includes(strParts[i])) {
                        res.push(strParts[i]);
                    }
                }
            }

            return res.join(" ");   
        }

        // UI EVENTS
        // - Combat parameters change events
        function parametersBattle_changed() {
            gDayNight = selectTime.value;
            gTerrain = selectTerrain.value;
            gBiome = selectBiome.value;

            updateAtkTerrainBonus();

            updatePossibleGear();

            // gAtkComWeapon
            selectComWeapon.selectedIndex = optionsComWeapons.findIndex(name => name === gSavedWeapon);
            gAtkComWeapon = selectComWeapon.value;

            // gSavedArmor
            selectComArmor.selectedIndex = optionsComArmors.findIndex(name => name === gSavedArmor);
            gAtkComArmor = selectComArmor.value;

            // gAtkComHorse
            selectComHorse.selectedIndex = optionsComHorses.findIndex(name => name === gSavedHorse);
            gAtkComHorse = selectComHorse.value;

            updateComGear();
            updateDefTable();
            updateCombat(); 
        }
        function parametersBonus_changed() {
            if (inputBiomeBonus.value === "" || !Number.isInteger(Number.parseInt(inputBiomeBonus.value,10))) { inputBiomeBonus.value = "0"; }
            gBonusBiome = Number.parseInt(inputBiomeBonus.value,10);
            gBonusPrestige = selectPrestigeBonus.value;

            updateCombat();
        }
        function parametersArmy_changed(){
            // get values selected
            gAtkRace = selectAtkRace.value;
            gAtkType = selectAtkType.value; 
            gAtkComTier = selectAtkComTier.value;
            gAtkTroopTier = selectAtkTroopsTier.value;

            // update browser local storage values
            lsSet('gAtkRace',gAtkRace);
            lsSet('gAtkType',gAtkType);
            lsSet('gAtkComTier',gAtkComTier);
            lsSet('gAtkTroopTier',gAtkTroopTier);

            // get values for commanders and troops
            gAtkCom = IllyPlayerUnits.filter((unit) => unit[0] === gAtkRace && unit[2] === gAtkType && unit[3] === gAtkComTier)[0];
            gAtkTroops = IllyPlayerUnits.filter((unit) => unit[0] === gAtkRace && unit[2] === gAtkType && unit[3] === gAtkTroopTier)[0];

            // update possible value for division atk bonus (bloodlust, charge ...)
            emptySelect("selectComDivisionBonus");
            gAtkComTier === "T2" ? populateSelectWithValues("selectComDivisionBonus",optionsComDivT2,optionsComDivT2Values) : populateSelectWithValues("selectComDivisionBonus",optionsComDivT1,optionsComDivT1Values);
  
            // update combat info
            updateAtkTerrainBonus();
            updatePossibleGear();
            updateComGear();
            updateAtkCombatParameters();
            updateDefTable();
            updateCombat(); 
        }
        function parametersCom_changed(){
            // get values selected
            gAtkComNumber = selectComNum.value;
            gAtkComWeapon = selectComWeapon.value;
            gAtkComArmor = selectComArmor.value;
            gAtkComHorse = selectComHorse.value;

            gAtkComHeroism = selectComHeroism.value;
            gAtkComDivBonus = selectComDivisionBonus.value;
            
            // update browser local storage values
            lsSet('gSavedComNum',selectComNum.value);
            lsSet('gSavedWeapon',selectComWeapon.options[selectComWeapon.selectedIndex].text);
            lsSet('gSavedArmor',selectComArmor.options[selectComArmor.selectedIndex].text);
            lsSet('gSavedHorse',selectComHorse.options[selectComHorse.selectedIndex].text);

            // update combat info
            updateComGear();
            updateAtkCombatParameters();
            updateDefTable();
            updateCombat(); 
        }

        function paramNPCFamily_changed(value) { 
            gNPCFamily = value; 
            gNPCs = IllyNPCUnits.filter((unit) => unit[0] === gNPCFamily);

            updatePossibleGear();
            
            populateDefTable();
            updateCombat();
        }
        function paramDefNumbers_changed(index,value){ 
            gNPCsNumbers[index-1] = isNaN(parseInt(value)) ? 0 : parseInt(value); 

            updateDefTable();
            updateCombat();
        }
        function paramDefBonus_changed(value) { 
            if (inputDefBonus.value === "" || !Number.isInteger(Number.parseInt(inputDefBonus.value,10))) { inputDefBonus.value = "0"; }
            gNPCsDefBonus = inputDefBonus.value; 

            updateDefTable();
            updateCombat();
        }

        // - General parameters change events
        function paramDetails_changed(value) {
            lsSet('gDetails',value);
            value === "Yes" ? $("rowCalculationDetails").style.display = "" : $("rowCalculationDetails").style.display = "none";
        }
        function paramGearRanked_changed(value) {
            gRankGearNumber = value;
            lsSet('gRankGearNumber',value);

            parseInt(value) === 0 ? $("divTabGearRanking").style.display = 'none' : $("divTabGearRanking").style.display = '';

            updateGearRanking();
        }

        // init/update page elements
        function initialization (){
            // Populate Parameters Selects
            populateSelect("selectDetails",optionsNoYes);
            populateSelect("selectGearRanked",optionsGearRankingNumbers);

            populateSelectWithValues("selectTime",optionsTimes,optionsTimesValues);
            populateSelect("selectTerrain",optionsTerrains);
            populateSelect("selectBiome",optionsBiomes);
            populateSelect("selectAtkRace",optionsRaces);
            populateSelect("selectAtkType",optionsUnitTypes);
            populateSelect("selectAtkComTier",optionsUnitTiers);
            populateSelect("selectAtkTroopsTier",optionsUnitTiers);
            populateSelectWithValues("selectPrestigeBonus",optionsPrestigeBonuses,optionsPrestigeBonusesValues);
            
            populateSelect("selectComNum",optionsComNumbers);
            populateSelect("selectComHeroism",optionsComHeroism);
            populateSelectWithValues("selectComDivisionBonus",optionsComDivT2,optionsComDivT2Values);

            populateSelect("selectNPC",IllyNPCFamilies);
            
            // gRankGearNumber
            lsGet('gRankGearNumber') !== null ? gRankGearNumber = lsGet('gRankGearNumber') : gRankGearNumber = selectGearRanked.value;
            selectGearRanked.value = gRankGearNumber;
            // gDetails
            lsGet('gDetails') !== null ? gDetails = lsGet('gDetails') : gDetails = selectDetails.value;
            gDetails === "Yes" ? $("rowCalculationDetails").style.display = "" : $("rowCalculationDetails").style.display = "none";
            selectDetails.value = gDetails;

            // gAtkRace
            lsGet('gAtkRace') !== null ? gAtkRace = lsGet('gAtkRace') : gAtkRace = selectAtkRace.value;
            selectAtkRace.value = gAtkRace;
            // gAtkType
            lsGet('gAtkType') !== null ? gAtkType = lsGet('gAtkType') : gAtkType = selectAtkType.value;
            selectAtkType.value = gAtkType;
            // gAtkComTier
            lsGet('gAtkComTier') !== null ? gAtkComTier = lsGet('gAtkComTier') : gAtkComTier = selectAtkComTier.value;
            selectAtkComTier.value = gAtkComTier;
            // gAtkTroopTier
            lsGet('gAtkTroopTier') !== null ? gAtkTroopTier = lsGet('gAtkTroopTier') : gAtkTroopTier = selectAtkTroopsTier.value;
            selectAtkTroopsTier.value = gAtkTroopTier;
            
            lsGet('gRankGearNumber') !== null ? gRankGearNumber = lsGet('gRankGearNumber') : gRankGearNumber = selectGearRanked.value;
            parseInt(gRankGearNumber) === 0 ? $("divTabGearRanking").style.display = 'none' : $("divTabGearRanking").style.display = '';

            // todo: save those in localstorage?
            gAtkComNumber = selectComNum.value;
            gAtkComHeroism = selectComHeroism.value;
            gAtkComDivBonus = selectComDivisionBonus.value;

            gDayNight = selectTime.value;
            gTerrain = selectTerrain.value;
            gBiome = selectBiome.value;
            gNPCFamily = selectNPC.value;

            gBonusBiome = inputBiomeBonus.value;
            gBonusPrestige = selectPrestigeBonus.value;
            gNPCsNumbers = [1000,100,10,1];
            gNPCsDefBonus = inputDefBonus.value;

            gNPCs = IllyNPCUnits.filter((unit) => unit[0] === gNPCFamily);
            gAtkCom = IllyPlayerUnits.filter((unit) => unit[0] === gAtkRace && unit[2] === gAtkType && unit[3] === gAtkComTier)[0];
            gAtkTroops = IllyPlayerUnits.filter((unit) => unit[0] === gAtkRace && unit[2] === gAtkType && unit[3] === gAtkTroopTier)[0];

            // enough info to 
            updatePossibleGear();

            // gAtkComWeapon
            lsGet('gSavedWeapon') !== null ? gSavedWeapon = lsGet('gSavedWeapon') : gSavedWeapon = selectComWeapon.options[selectComWeapon.selectedIndex].text;
            selectComWeapon.selectedIndex = optionsComWeapons.findIndex(name => name === gSavedWeapon);
            gAtkComWeapon = selectComWeapon.value;

            // gSavedArmor
            lsGet('gSavedArmor') !== null ? gSavedArmor = lsGet('gSavedArmor') : gSavedArmor = selectComArmor.options[selectComArmor.selectedIndex].text;
            selectComArmor.selectedIndex = optionsComArmors.findIndex(name => name === gSavedArmor);
            gAtkComArmor = selectComArmor.value;

            // gAtkComHorse
            lsGet('gSavedHorse') !== null ? gSavedHorse = lsGet('gSavedHorse') : gSavedHorse = selectComHorse.options[selectComHorse.selectedIndex].text;
            selectComHorse.selectedIndex = optionsComHorses.findIndex(name => name === gSavedHorse);
            gAtkComHorse = selectComHorse.value;

            updateComGear();
            updateTroopsGear();
            updateAtkTerrainBonus();
        }

        function populateDefTable(){
            // Clear Previous data rows
            while (tableDefender.rows.length > 6)  { $("tableDefender").deleteRow(6); }

            for (let i = 0;  i < gPreviousNPCsLength; i++) { $("tableCalcDef").deleteRow(2); }
            
            // Get the table           
            let index = 6;
            let table = $("tableDefender");
            let tableCalcDef = $("tableCalcDef");
            
            // Save quantities
            let quantities = [];
            for(let i = 0; i < gNPCs.length; i++) { gNPCsNumbers[i] ? quantities.push(gNPCsNumbers[i]) : quantities.push(0); }
            gNPCsNumbers = quantities;

            let totalDef = 0;
            let totalXP = 0;
            let totalUnitsCount = 0;

            // Populate table
            gNPCs.forEach(unit => {
                let localUnitsCount = gNPCsNumbers[index-6];
                let localDef;

                let row = table.insertRow(index);

                row.insertCell(0).innerHTML = "<div id='hc-defDiv_"+(index-6)+"'>"+unit[1]+"</div>"; // Name
                row.insertCell(1).innerHTML = "<input id='hc-inputDef_"+(index-6)+"' type='text' class='al-right' data-i='"+(index-5)+"' value='"+localUnitsCount+"' />"; // Quantity

                // DefValue
                let defValue = "";
                if(gAtkType === "Cavalry") { defValue = unit[7]; }
                if(gAtkType === "Infantry") { defValue = unit[6]; }
                if(gAtkType === "Range") { defValue = unit[5]; }
                if(gAtkType === "Spear") { defValue = unit[4]; }

                // terrainDefBonus
                let terrainDefBonus = "";
                let defBonusesForType = IllyDefenseBonuses.filter((bonuses) => bonuses[0] === unit[2])[0];
                if(gTerrain === "Plains") { terrainDefBonus = defBonusesForType[1]; } // Terrain Def Bonus
                if(gTerrain === "Large Hills") { terrainDefBonus = defBonusesForType[2]; }
                if(gTerrain === "Small Hills") { terrainDefBonus = defBonusesForType[3]; }
                if(gTerrain === "Large Forests") { terrainDefBonus = defBonusesForType[4]; }
                if(gTerrain === "Small Forests") { terrainDefBonus = defBonusesForType[5]; }
                if(gTerrain === "Large Mountains") { terrainDefBonus = defBonusesForType[6]; }
                if(gTerrain === "Small Mountains") { terrainDefBonus = defBonusesForType[7]; }
                if(gTerrain === "Buildings") { terrainDefBonus = defBonusesForType[8]; }

                localDef = localUnitsCount * defValue * (1 + terrainDefBonus);

                // Update values
                totalDef += localDef;
                totalXP += localUnitsCount * unit[8];
                totalUnitsCount += localUnitsCount;

                // Update details calculation table
                let rowDetails = tableCalcDef.insertRow(index-4);

                rowDetails.insertCell(0).innerHTML = "";
                rowDetails.insertCell(1).innerHTML = unit[1];          // name
                rowDetails.insertCell(2).innerHTML = unit[2];          // type
                rowDetails.insertCell(3).innerHTML = localUnitsCount;  // count entered
                rowDetails.insertCell(4).innerHTML = defValue;         // defense against attacking troop
                rowDetails.insertCell(5).innerHTML = terrainDefBonus;  
                rowDetails.insertCell(6).innerHTML = unit[8];          // XP
                rowDetails.insertCell(7).innerHTML = localDef;
            

                index++;
            });

            // Totals
            gTotalDefUnits = totalUnitsCount;
            gTotalXP = totalXP;
            gTotalDef = totalDef; 

            gPreviousNPCsLength = gNPCs.length;

            let row1 = table.insertRow(index);
            row1.insertCell(0).innerHTML = "<div class='al-right'><b>Total #</b></div>";
            row1.insertCell(1).innerHTML = "<div id='hc-tb_totalDefUnits' class='al-right'>"+gFormatNum.format(gTotalDefUnits)+"</div>";

            let row2 = table.insertRow(index+1);
            row2.insertCell(0).innerHTML = "<div class='al-right'><b>Total XP</b></div>";
            row2.insertCell(1).innerHTML = "<div id='hc-tb_totalDefXp' class='al-right'>"+gFormatNum.format(gTotalXP)+"</div>";

            let row3 = table.insertRow(index+2);
            row3.insertCell(0).innerHTML = "<div class='al-right'><b>Total Def</b></div>";
            row3.insertCell(1).innerHTML = "<div id='hc-tb_totalDefArmy' class='al-right'>"+gFormatNum.format(gTotalDef)+"</div>";
        }
        function updateDefTable() {
            let index = tableDefender.rows.length - 3; // remove row with totals
            let debut = 6;
            
            let totalDef = 0;
            let totalXP = 0;
            let totalCount = 0;

            let tableCalcDef = $("tableCalcDef");

            // Clear Previous data rows     
            for (let i = 0;  i < gPreviousNPCsLength; i++) { $("tableCalcDef").deleteRow(2); }
            
            for (let i = debut; i < index; i++) {
                let j = i-debut;

                let localDef;

                // defValue
                let defValue = "";
                if(gAtkType === "Cavalry") { defValue = gNPCs[j][7]; }
                if(gAtkType === "Infantry") { defValue = gNPCs[j][6]; }
                if(gAtkType === "Range") { defValue = gNPCs[j][5]; }
                if(gAtkType === "Spear") { defValue = gNPCs[j][4]; }

                // terrainDefBonus
                let terrainDefBonus = "";
                let defBonusesForType = IllyDefenseBonuses.filter((bonuses) => bonuses[0] === gNPCs[j][2])[0];
                if(gTerrain === "Plains") { terrainDefBonus = defBonusesForType[1]; }
                if(gTerrain === "Large Hills") { terrainDefBonus = defBonusesForType[2]; }
                if(gTerrain === "Small Hills") { terrainDefBonus = defBonusesForType[3]; }
                if(gTerrain === "Large Forests") { terrainDefBonus = defBonusesForType[4]; }
                if(gTerrain === "Small Forests") { terrainDefBonus = defBonusesForType[5]; }
                if(gTerrain === "Large Mountains") { terrainDefBonus = defBonusesForType[6]; }
                if(gTerrain === "Small Mountains") { terrainDefBonus = defBonusesForType[7]; }
                if(gTerrain === "Buildings") { terrainDefBonus = defBonusesForType[8]; }

                localDef = gNPCsNumbers[j] * defValue * (1 + terrainDefBonus) * (1 + parseInt(gNPCsDefBonus)/100);

                totalDef += localDef;
                totalCount += gNPCsNumbers[j];
                totalXP += gNPCsNumbers[j] * gNPCs[j][8];

                // update details table
                let rowDetails = tableCalcDef.insertRow(i-4);

                rowDetails.insertCell(0).innerHTML = "";
                rowDetails.insertCell(1).innerHTML = gNPCs[j][1];      // name
                rowDetails.insertCell(2).innerHTML = gNPCs[j][2];      // type
                rowDetails.insertCell(3).innerHTML = gNPCsNumbers[j];  // count entered
                rowDetails.insertCell(4).innerHTML = defValue;         // defense against attacking troop
                rowDetails.insertCell(5).innerHTML = terrainDefBonus;  
                rowDetails.insertCell(6).innerHTML = gNPCs[j][8];      // XP
                rowDetails.insertCell(7).innerHTML = localDef;
            }

            // Totals
            gTotalDef = totalDef; 
            gTotalDefUnits = totalCount;
            gTotalXP = totalXP;

            setUIVal("tb_totalDefArmy",gFormatNum.format(gTotalDef));
            setUIVal("tb_totalDefXp",gFormatNum.format(gTotalXP));
            setUIVal("tb_totalDefUnits",gFormatNum.format(gTotalDefUnits));
        }

        function updateComGear(){
            optionsComWeapons.includes(gSavedWeapon) ? gSavedWeapon = selectComWeapon.options[selectComWeapon.selectedIndex].text : gSavedWeapon = selectComWeapon.options[0].text;
            selectComWeapon.selectedIndex = optionsComWeapons.findIndex(name => name === gSavedWeapon);
            gAtkComWeapon = selectComWeapon.value;

            optionsComArmors.includes(gSavedArmor) ? gSavedArmor = selectComArmor.options[selectComArmor.selectedIndex].text : gSavedArmor = selectComArmor.options[0].text;
            selectComArmor.selectedIndex = optionsComArmors.findIndex(name => name === gSavedArmor);
            gAtkComArmor = selectComArmor.value;

            optionsComHorses.includes(gSavedHorse) ? gSavedHorse = selectComHorse.options[selectComHorse.selectedIndex].text : gSavedHorse = selectComHorse.options[0].text;
            selectComHorse.selectedIndex = optionsComHorses.findIndex(name => name === gSavedHorse);
            gAtkComHorse = selectComHorse.value;

            // evaluate com total gear bonus (gAtkComWeapon,gAtkComArmor,gAtkComHorse)
            gAtkComGearBonus = parseFloat(gAtkComWeapon) + parseFloat(gAtkComArmor) + parseFloat(gAtkComHorse);

            updateGearRanking();
        }
        function updateTroopsGear(){
            // gAtkComWeapon
            // gAtkComArmor
            // gAtkComHorse

            gAtkTroopsGearBonus = 0;
        }
        function updateAtkTerrainBonus(){
            let terrainAtkBonus;
            let atkBonusesForType = IllyAttackBonuses.filter((bonuses) => bonuses[0] === gAtkCom[2]);
            if(gTerrain === "Plains") {terrainAtkBonus = atkBonusesForType[0][1]; }
            if(gTerrain === "Large Hills") {terrainAtkBonus = atkBonusesForType[0][2]; }
            if(gTerrain === "Small Hills") {terrainAtkBonus = atkBonusesForType[0][3]; }
            if(gTerrain === "Large Forests") {terrainAtkBonus = atkBonusesForType[0][4]; }
            if(gTerrain === "Small Forests") {terrainAtkBonus = atkBonusesForType[0][5]; }
            if(gTerrain === "Large Mountains") {terrainAtkBonus = atkBonusesForType[0][6]; }
            if(gTerrain === "Small Mountains") {terrainAtkBonus = atkBonusesForType[0][7]; }
            if(gTerrain === "Buildings") {terrainAtkBonus = atkBonusesForType[0][8]; }

            gAtkTerrainBonus = terrainAtkBonus;
        }
        function updateAtkCombatParameters(){
            if(gAtkCom[2] === "Spear") { gAtkDivEliteNum = IllyEliteNumbers[0]; }
            if(gAtkCom[2] === "Infantry") {gAtkDivEliteNum = IllyEliteNumbers[1]; }
            if(gAtkCom[2] === "Range") {gAtkDivEliteNum = IllyEliteNumbers[2]; }
            if(gAtkCom[2] === "Cavalry") {gAtkDivEliteNum = IllyEliteNumbers[3]; }

            gAtkHeroicEliteNum = Math.ceil(gAtkCom[4] * (1 + 6 * gAtkComHeroism) / gAtkTroops[4]);
            gAtkFullEliteNum = gAtkComNumber * gAtkDivEliteNum;
        }

        function calculateGearAtkBonus(gearItem) {
            let atkBonus = 0;

            // 2,3,4 (arctic,desert,jungle)
            if(gBiome === "Arctic") { atkBonus += parseInt(gearItem[2]); }
            if(gBiome === "Desert") { atkBonus += parseInt(gearItem[3]); }
            if(gBiome === "Jungle") { atkBonus += parseInt(gearItem[4]); }

            // 5...11 (Small Forests,Large Forests,Small Hills,Large Hills,Small Mountains,Large Mountains,Plains)
            if(gTerrain === "Small Forests") { atkBonus += parseInt(gearItem[5]); }
            if(gTerrain === "Large Forests") { atkBonus += parseInt(gearItem[6]); }
            if(gTerrain === "Small Hills") { atkBonus += parseInt(gearItem[7]); }
            if(gTerrain === "Large Hills") { atkBonus += parseInt(gearItem[8]); }
            if(gTerrain === "Small Mountains") { atkBonus += parseInt(gearItem[9]); }
            if(gTerrain === "Large Mountains") { atkBonus += parseInt(gearItem[10]); }
            if(gTerrain === "Plains") { atkBonus += parseInt(gearItem[11]); }

            // 12,13 (Day,Night)
            if(gDayNight === "Day") { atkBonus += parseInt(gearItem[12]); }
            if(gDayNight === "Night") { atkBonus += parseInt(gearItem[13]); }

            // 14,15,16,17 Dwarves,Elves,Humans,Orcs
            if(gAtkRace === "Dwarves") { atkBonus += parseInt(gearItem[14]); }
            if(gAtkRace === "Elvess") { atkBonus += parseInt(gearItem[15]); }
            if(gAtkRace === "Humans") { atkBonus += parseInt(gearItem[16]); }
            if(gAtkRace === "Orcs") { atkBonus += parseInt(gearItem[17]); }
            
            // 18,19,20,21 defenses (Ranged,Cavalry,Spear,Infantry)

            // 22 Atk
            atkBonus += parseInt(gearItem[22]);

            // 23,24,25 (move,carry,magic resistance)

            // 26,27,28 (animals,monstrous,undead)
            if(gNPCs[0][9] === "Animal") { atkBonus += parseInt(gearItem[26]); }
            if(gNPCs[0][9] === "Monstrous") { atkBonus += parseInt(gearItem[27]); }
            if(gNPCs[0][9] === "Undead") { atkBonus += parseInt(gearItem[28]); }

            // return percentage value as float
            return atkBonus/100;
        }

        function updatePossibleGear() {
            // commander
            let tempOptionsComWeapons = ["-"];
            let tempOptionsComArmors = ["-"];
            let tempOptionsComHorses = ["-"];
            let tempOptionsComWeaponsValues = [0];
            let tempOptionsComArmorsValues = [0];
            let tempOptionsComHorsesValues = [0];

            let weaponTypeOK = [];
            let armorTypeOK = [];

            // 15,16,17: weapons type the commander can use (Bow,Spear,Sword)
            if(parseInt(gAtkCom[15]) === 1) { weaponTypeOK.push("Bow"); }
            if(parseInt(gAtkCom[16]) === 1) { weaponTypeOK.push("Spear"); }
            if(parseInt(gAtkCom[17]) === 1) { weaponTypeOK.push("Sword"); }
            
            // 18,19,20: armors type the commander can use (Leather,Chain,Plate)
            if(parseInt(gAtkCom[18]) === 1) { armorTypeOK.push("Leather"); }
            if(parseInt(gAtkCom[19]) === 1) { armorTypeOK.push("Chain"); }
            if(parseInt(gAtkCom[20]) === 1) { armorTypeOK.push("Plate"); }

            // weapons, armors
            IllyGear.forEach(gear => {
                if(weaponTypeOK.includes(gear[1])) { 
                    tempOptionsComWeapons.push(gear[0]); 
                    tempOptionsComWeaponsValues.push(calculateGearAtkBonus(gear));
                }
                if(armorTypeOK.includes(gear[1])) { 
                    tempOptionsComArmors.push(gear[0]); 
                    tempOptionsComArmorsValues.push(calculateGearAtkBonus(gear)); 
                }
            });

            // horses
            IllyMounts.forEach(mount => {
                if(mount[1].includes(gAtkCom[2])) {
                    tempOptionsComHorses.push(mount[0]);
                    tempOptionsComHorsesValues.push(calculateGearAtkBonus(mount));
                }
            });

            optionsComWeapons = tempOptionsComWeapons;
            optionsComWeaponsValues = tempOptionsComWeaponsValues;

            optionsComArmors = tempOptionsComArmors;
            optionsComArmorsValues = tempOptionsComArmorsValues;
            
            optionsComHorses = tempOptionsComHorses;
            optionsComHorsesValues = tempOptionsComHorsesValues;

            // update UI
            emptySelect("selectComWeapon"); populateSelectWithValues("selectComWeapon",optionsComWeapons,optionsComWeaponsValues);
            emptySelect("selectComArmor"); populateSelectWithValues("selectComArmor",optionsComArmors,optionsComArmorsValues);
            emptySelect("selectComHorse"); populateSelectWithValues("selectComHorse",optionsComHorses,optionsComHorsesValues);          
            
            // init gloabal values
            gAtkComWeapon = selectComWeapon.value;
            gAtkComArmor = selectComArmor.value;
            gAtkComHorse = selectComHorse.value;

            if(optionsComWeapons.includes(gSavedWeapon)) { selectComWeapon.selectedIndex = optionsComWeapons.findIndex(name => name === gSavedWeapon); }
            if(optionsComArmors.includes(gSavedArmor)) { selectComArmor.selectedIndex = optionsComArmors.findIndex(name => name === gSavedArmor); }
            if(optionsComHorses.includes(gSavedHorse)) { selectComHorse.selectedIndex = optionsComHorses.findIndex(name => name === gSavedHorse); }

            // update gear suggestions
            updateGearRanking();
        }    
        function updateGearRanking() {
            let rankedWeapons = [];
            for(let i = 0; i < optionsComWeapons.length; i++) { rankedWeapons.push({ name: optionsComWeapons[i], bonus: optionsComWeaponsValues[i] }); }
            rankedWeapons.sort(function(a,b) { return b.bonus - a.bonus; }); //Sorted bonus desc
            
            let rankedArmors = [];
            for(let i = 0; i < optionsComArmors.length; i++) { rankedArmors.push({ name: optionsComArmors[i], bonus: optionsComArmorsValues[i] }); }
            rankedArmors.sort(function(a,b) { return b.bonus - a.bonus; }); //Sorted bonus desc
            
            // Clear Previous data rows
            while (tableGearRanking.rows.length > 2)  { $("tableGearRanking").deleteRow(2); }
       
            // Get the table           
            let index = 2;
            let table = $("tableGearRanking");


            let equippedWeapon = optionsComWeapons[$("selectComWeapon").selectedIndex];
            let equippedArmor = optionsComArmors[$("selectComArmor").selectedIndex];

            for (let i=0 ; i < gRankGearNumber ; i++) {
                let row = table.insertRow(index);

                row.insertCell(0).innerHTML = i+1;
                if(rankedWeapons[i].name === equippedWeapon) { 
                    row.insertCell(1).innerHTML = "<div class='highlight'>" + rankedWeapons[i].name + "</div>";
                    row.insertCell(2).innerHTML = "<div class='highlight al-right'>" + Math.round(rankedWeapons[i].bonus * 100) + "%</div>";
                } else {
                    row.insertCell(1).innerHTML = rankedWeapons[i].name;
                    row.insertCell(2).innerHTML = "<div class='al-right'>" + Math.round(rankedWeapons[i].bonus * 100) + "%</div>";
                }

                if(rankedArmors[i].name === equippedArmor) {
                    row.insertCell(3).innerHTML = "<div class='highlight'>" + rankedArmors[i].name + "</div>";
                    row.insertCell(4).innerHTML = "<div class='highlight al-right'>" + Math.round(rankedArmors[i].bonus * 100) + "%<div>";
                } else {
                    row.insertCell(3).innerHTML = rankedArmors[i].name;
                    row.insertCell(4).innerHTML = "<div class='al-right'>" + Math.round(rankedArmors[i].bonus * 100) + "%</div>";
                }

                index++;
            }
        }

        // copy&paste parsing function of defending army
        function tryParse() {
            var lines = $("textToParse").value.split("\n");
            //console.log(lines);

            var armySize;
            var armyFamily;

            var armySetup = [];
            
            lines.forEach(line => {
                //console.log(line);
                if(line.startsWith("Army:")) {
                    if(line.includes(" of ")) {
                        let parts = line.split(" of ");
                        armySize = parts[0].split("A ")[1];
                        armyFamily = parts[1].split(" \t\t")[0];
                    } else if(line.includes("Underworld")){
                        armySize = "unknown";
                        armyFamily = "Underworld";
                    } else if(line.includes("A ")){
                        let parts = line.split(" \t\t")[0].split(" ");
                        armySize = parts[2];
                        armyFamily = parts[3];
                        for(let i = 4 ; i < parts.length;i++) { armyFamily +=  " " + parts[i]; }
                    } else {
                        let parts = line.split(" \t\t")[0].split(" ");
                        armySize = parts[1];
                        armyFamily = parts[2];
                        for(let i = 3 ; i < parts.length;i++) { armyFamily +=  " " + parts[i]; }
                    }
                }
                if(line.startsWith("Troops:")) {
                    
                    let l1 = line.replace("Troops:","");
                    let l2 = l1.replace("[","");
                    let l3 = l2.replace("]","");
                    let l4 = l3.replace("\t","");
                    line = l4.trim();

                    let parts = line.split("\t");

                    let part2noDuplicate = findDuplicateWords(parts[0]);

                    if (part2noDuplicate !== "") { parts[0] = part2noDuplicate; }

                    armySetup.push([parts[0],parts[1]]);
                }                
            });
            // console.log(armySetup);

            // limit the mess with testing if those exists
            if(IllyNPCFamilies.includes(armyFamily)) {
                selectNPC.value = armyFamily;
                paramNPCFamily_changed(armyFamily);

                // set the values of quantities to 0
                for(let i = 0; i < gPreviousNPCsLength; i++) { 
                    $("inputDef_"+i).value = 0; 
                    paramDefNumbers_changed(i+1,0);
                }

                // update numbers values
                for(let i = 0; i < armySetup.length; i++) {
                    for(let j = 0; j < gPreviousNPCsLength; j++) {
                        if(armySetup[i][0] === $("defDiv_"+j).innerHTML) {
                            $("inputDef_"+j).value = armySetup[i][1];
                            paramDefNumbers_changed(j+1,armySetup[i][1]);
                        }
                    }
                }
            }            
        }

        // actual calculations
        function updateCombat() {
            // calculate atk
            // 1] calculate commander atk
            let comAtkElite = gAtkCom[4] * (1 + 6 * gAtkComHeroism) * (1 + 2 * gAtkComGearBonus) * (1 + parseFloat(gAtkTerrainBonus) + parseFloat(gAtkComDivBonus) + parseInt(gBonusBiome)/100 + parseFloat(gBonusPrestige));
            let comAtkNoneElite = gAtkCom[4] * (1 + 6 * gAtkComHeroism) * (1 + gAtkComGearBonus) * (1 + parseFloat(gAtkTerrainBonus) + parseFloat(gAtkComDivBonus) + parseInt(gBonusBiome)/100 + parseFloat(gBonusPrestige));

            // 2] calculate troop atk
            let troopAtkElite = gAtkTroops[4] * (1 + 2 * gAtkTroopsGearBonus) * (1 + parseFloat(gAtkTerrainBonus) + parseFloat(gAtkComDivBonus) + parseInt(gBonusBiome)/100 + parseFloat(gBonusPrestige));
            let troopAtkNoneElite = gAtkTroops[4] * (1 + gAtkTroopsGearBonus) * (1 + parseFloat(gAtkTerrainBonus) + parseFloat(gAtkComDivBonus) + parseInt(gBonusBiome)/100 + parseFloat(gBonusPrestige));

            // 3] evaluate different armies setup:  heoric elite / full elite / broken elite
            let atkHeroicElite = 0;
            let atkFullElite = 0;

            let atkTotalTroops = 0;
            let atkFromCom = 0;
            let atkFromTroops = 0;

            let armySetup = [];

            if (parseInt(gAtkComNumber) === 1) { // most of the difficulties in calculations or when commander = 1
                let atk1DivElite = comAtkElite + gAtkHeroicEliteNum * troopAtkElite;
                let atk1DivFullElite = comAtkElite + gAtkDivEliteNum * troopAtkElite;
                
                atkHeroicElite = atk1DivElite;
                atkFullElite = atk1DivFullElite;   
                
                if (atk1DivElite > atk1DivFullElite) { // we got a problem ! 
                    if (atk1DivFullElite > gTotalDef) { // need to scale com atk with troops value
                        atkTotalTroops = gAtkDivEliteNum;
                        atkFromTroops = gAtkDivEliteNum * troopAtkElite;
                        atkFromCom = gAtkDivEliteNum * gAtkTroops[4] * (1 + 2 * gAtkComGearBonus) * (1 + parseFloat(gAtkTerrainBonus) + parseFloat(gAtkComDivBonus) + parseInt(gBonusBiome)/100 + parseFloat(gBonusPrestige));
                    } else { // break elite
                        let nbTroopRequired = (gTotalDef - comAtkNoneElite) / troopAtkNoneElite;

                        atkTotalTroops = Math.ceil(nbTroopRequired);
                        atkFromCom = comAtkNoneElite;
                        atkFromTroops = atkTotalTroops * troopAtkNoneElite;
                    }
                } else { // all good we can have elite heroic fully activated
                    if (atk1DivElite > gTotalDef) {
                        atkTotalTroops = gAtkHeroicEliteNum;

                        atkFromCom = comAtkElite;
                        atkFromTroops = atkTotalTroops * troopAtkElite;
                    } else if (atk1DivFullElite > gTotalDef) {
                        atkTotalTroops = gAtkFullEliteNum;

                        atkFromCom = comAtkElite;
                        atkFromTroops = atkTotalTroops * troopAtkElite;
                    } else {
                        let nbTroopRequired = (gTotalDef - comAtkNoneElite) / troopAtkNoneElite;

                        atkTotalTroops = Math.ceil(nbTroopRequired);
                        atkFromCom = comAtkNoneElite;
                        atkFromTroops = atkTotalTroops * troopAtkNoneElite;
                    }
                }
                armySetup.push([gAtkCom[1],gAtkTroops[1],atkTotalTroops]);
            } else { // several commanders (much easier cases)
                atkHeroicElite = gAtkComNumber * comAtkElite + gAtkHeroicEliteNum * troopAtkElite;
                atkFullElite = gAtkComNumber * comAtkElite + gAtkFullEliteNum * troopAtkElite;
                
                if(atkHeroicElite > parseInt(gTotalDef)) {
                    // Heroic Elite
                    if( (gAtkHeroicEliteNum - gAtkComNumber + 1) > gAtkDivEliteNum) {
                        // Heroic Elite Bast*rd /// WRONG work for cav not infantry ...
                        armySetup.push([gAtkCom[1],gAtkTroops[1],gAtkDivEliteNum]);
                        armySetup.push([gAtkCom[1],gAtkTroops[1],gAtkHeroicEliteNum - gAtkDivEliteNum - gAtkComNumber + 2]);
                        for(let i = 0; i < (gAtkComNumber - 2); i++) { armySetup.push([gAtkCom[1],gAtkTroops[1],1]); }
                    } else {
                        // Heroic Elite Pure
                        armySetup.push([gAtkCom[1],gAtkTroops[1],gAtkHeroicEliteNum - gAtkComNumber + 1]);
                        for(let i = 0; i < (gAtkComNumber - 1); i++) { armySetup.push([gAtkCom[1],gAtkTroops[1],1]); }
                    }

                    atkTotalTroops = gAtkHeroicEliteNum;
                    atkFromCom = gAtkComNumber * comAtkElite;
                    atkFromTroops = gAtkHeroicEliteNum * troopAtkElite;
                } else if(atkFullElite > parseInt(gTotalDef)) {
                    // Full Elite
                    let troopNum = Math.ceil((gTotalDef - (gAtkComNumber * comAtkElite))/troopAtkElite);
                    
                    atkFromCom = gAtkComNumber * comAtkElite;
                    atkFromTroops = troopNum * troopAtkElite;
                    atkTotalTroops = troopNum;


                    for(let i = 0 ; i < gAtkComNumber; i++) {
                        let troopForTheDiv = 0;

                        if((troopNum - gAtkComNumber + i) > gAtkDivEliteNum) { troopForTheDiv = gAtkDivEliteNum; } 
                        else if(troopNum > (gAtkComNumber - i - 1)) { troopForTheDiv = troopNum - gAtkComNumber + i + 1; } 
                        else { troopForTheDiv= 1; }
                        armySetup.push([gAtkCom[1],gAtkTroops[1],troopForTheDiv]);

                        troopNum -= troopForTheDiv;
                    }
                } else {
                    // Broken Elite
                    let troopNum = Math.ceil((gTotalDef - ((gAtkComNumber-1) * comAtkElite) - 1 * comAtkNoneElite)/troopAtkElite);
                    
                    atkFromCom = (gAtkComNumber-1) * comAtkElite + 1 * comAtkNoneElite;
                    atkFromTroops = troopNum * troopAtkElite; // simplified: should split between elite / none elite but since no gear yet on troops ...
                    atkTotalTroops = troopNum;

                    armySetup.push([gAtkCom[1],gAtkTroops[1],troopNum - gAtkComNumber + 1]);                    
                    for(let i = 0; i < (gAtkComNumber - 1); i++) { armySetup.push([gAtkCom[1],gAtkTroops[1],1]); }
                }

            }

            // 4] Display
            let table = $("tableSuggestion");
            
            let index = 1;
            let total = 0;
            armySetup.forEach(division => {
                setUIVal("td_d"+index+"_comName",division[0]);

                setUIVal("td_d"+index+"_troopName",division[1]);
                setUIVal("td_d"+index+"_troopNum",gFormatNum.format(division[2]));

                total += parseInt(division[2]);

                index++;
            });
            setUIVal("td_tabSug_total",gFormatNum.format(total));

            let lossPercent = gTotalDef / (atkFromCom + atkFromTroops);
            let lossCount = Math.ceil(lossPercent * atkTotalTroops);
            let ratio = gTotalDefUnits / lossCount;

            setUIVal("td_tabSug_totalAtk",gFormatNum.format(atkFromCom + 1 * atkFromTroops));
            setUIVal("td_tabSug_lossPercent",gFormatNum.format(lossPercent*100) + "%");
            setUIVal("td_tabSug_lossCount",Math.ceil(lossCount));
            setUIVal("td_tabSug_ratio",gFormatNum.format(ratio)+":1");

            // hide/show rows
            showRows([1,2,3,4,5]);
            if (parseInt(index) === 2) { hideRows([2,3,4,5]); } // index++
            if (parseInt(index) === 3) { hideRows([3,4,5]); }
            if (parseInt(index) === 4) { hideRows([4,5]); }
            if (parseInt(index) === 5) { hideRows([5]); }

            // ugly details :P
            let tableCalc = $("tableCalcAtk");
            let indicator = 2;
            
            // Clear Previous data rows
            while (tableCalc.rows.length > indicator)  { tableCalc.deleteRow(indicator); }
            
            let rowCom = tableCalc.insertRow(indicator);
            let rowTroop = tableCalc.insertRow(indicator+1);

            let rowDetails0 = tableCalc.insertRow(indicator+2);
            let rowDetails1 = tableCalc.insertRow(indicator+3);
            let rowDetails2 = tableCalc.insertRow(indicator+4);
            let rowDetails3 = tableCalc.insertRow(indicator+5);
            let rowDetails4 = tableCalc.insertRow(indicator+6);
            let rowDetails5 = tableCalc.insertRow(indicator+7);
            let rowDetails6 = tableCalc.insertRow(indicator+8);

            rowCom.insertCell(0).innerHTML = "Com";
            rowCom.insertCell(1).innerHTML = gAtkCom[1];
            rowCom.insertCell(2).innerHTML = gAtkCom[4];
            rowCom.insertCell(3).innerHTML = gAtkComGearBonus;
            rowCom.insertCell(4).innerHTML = gAtkComDivBonus;
            rowCom.insertCell(5).innerHTML = gAtkTerrainBonus;
            rowCom.insertCell(6).innerHTML = gFormatNum.format(comAtkElite);
            rowCom.insertCell(7).innerHTML = gFormatNum.format(comAtkNoneElite);
            
            rowTroop.insertCell(0).innerHTML = "Troop";
            rowTroop.insertCell(1).innerHTML = gAtkTroops[1];
            rowTroop.insertCell(2).innerHTML = gAtkTroops[4];
            rowTroop.insertCell(3).innerHTML = 0;
            rowTroop.insertCell(4).innerHTML = gAtkComDivBonus;
            rowTroop.insertCell(5).innerHTML = gAtkTerrainBonus;
            rowTroop.insertCell(6).innerHTML = gFormatNum.format(troopAtkElite);
            rowTroop.insertCell(7).innerHTML = gFormatNum.format(troopAtkNoneElite);

            rowDetails0.insertCell(0).innerHTML = "<b>Condition evaluations</b>";
            rowDetails0.insertCell(1).innerHTML = "";
            rowDetails0.insertCell(2).innerHTML = "";
            rowDetails0.insertCell(3).innerHTML = "<b>Atk</b>";
            rowDetails0.insertCell(4).innerHTML = "<b>Enough?</b>";
            rowDetails0.insertCell(5).innerHTML = "";
            rowDetails0.insertCell(6).innerHTML = "<b>Atk</b>";
            rowDetails0.insertCell(7).innerHTML = "<b>%</b>";

            rowDetails1.insertCell(0).innerHTML = "Hero activ #";
            rowDetails1.insertCell(1).innerHTML = gAtkHeroicEliteNum;
            rowDetails1.insertCell(2).innerHTML = "Heroic Elite";
            rowDetails1.insertCell(3).innerHTML = gFormatNum.format(atkHeroicElite);
            rowDetails1.insertCell(4).innerHTML = atkHeroicElite > gTotalDef ? "Yes" : "No";
            rowDetails1.insertCell(5).innerHTML = "Com";
            rowDetails1.insertCell(6).innerHTML = gFormatNum.format(atkFromCom);
            rowDetails1.insertCell(7).innerHTML = gFormatNum.format(100 * atkFromCom / (atkFromCom+atkFromTroops)) + "%";

            rowDetails2.insertCell(0).innerHTML = "Elite max #";
            rowDetails2.insertCell(1).innerHTML = gAtkDivEliteNum;
            rowDetails2.insertCell(2).innerHTML = "Full Elite";
            rowDetails2.insertCell(3).innerHTML = gFormatNum.format(atkFullElite);
            rowDetails2.insertCell(4).innerHTML = atkFullElite > gTotalDef ? "Yes" : "No";
            rowDetails2.insertCell(5).innerHTML = "Troop";
            rowDetails2.insertCell(6).innerHTML = gFormatNum.format(atkFromTroops);
            rowDetails2.insertCell(7).innerHTML = gFormatNum.format(100 * atkFromTroops / (atkFromCom+atkFromTroops)) + "%";
            
            rowDetails3.insertCell(0).innerHTML = "Full Elite #";
            rowDetails3.insertCell(1).innerHTML = gAtkFullEliteNum;
            rowDetails3.insertCell(2).innerHTML = "Troops required";
            rowDetails3.insertCell(3).innerHTML = atkTotalTroops;
            rowDetails3.insertCell(4).innerHTML = "";
            rowDetails3.insertCell(5).innerHTML = "<b>Army</b>";
            rowDetails3.insertCell(6).innerHTML = "<b>" + gFormatNum.format(atkFromCom + 1 * atkFromTroops) + "</b>";
            rowDetails3.insertCell(7).innerHTML = "";

            rowDetails4.insertCell(0).innerHTML = "";
            rowDetails4.insertCell(1).innerHTML = "";
            rowDetails4.insertCell(2).innerHTML = "kill/loss ratio";
            rowDetails4.insertCell(3).innerHTML = gFormatNum.format(ratio);
            rowDetails4.insertCell(4).innerHTML = "";
            rowDetails4.insertCell(5).innerHTML = "";
            rowDetails4.insertCell(6).innerHTML = "";
            rowDetails4.insertCell(7).innerHTML = "";

            rowDetails5.insertCell(0).innerHTML = "";
            rowDetails5.insertCell(1).innerHTML = "";
            rowDetails5.insertCell(2).innerHTML = "loss %";
            rowDetails5.insertCell(3).innerHTML = gFormatNum.format(lossPercent*100) + "%";
            rowDetails5.insertCell(4).innerHTML = "";
            rowDetails5.insertCell(5).innerHTML = "";
            rowDetails5.insertCell(6).innerHTML = "";
            rowDetails5.insertCell(7).innerHTML = "";

            rowDetails6.insertCell(0).innerHTML = "";
            rowDetails6.insertCell(1).innerHTML = "";
            rowDetails6.insertCell(2).innerHTML = "loss #";
            rowDetails6.insertCell(3).innerHTML = Math.ceil(lossCount);
            rowDetails6.insertCell(4).innerHTML = "";
            rowDetails6.insertCell(5).innerHTML = "";
            rowDetails6.insertCell(6).innerHTML = "";
            rowDetails6.insertCell(7).innerHTML = "";
        }

  // ---------- the menu ----------
  const MINW = 240, MINH = 100;
  function build() {
    const st = document.getElementById('hc-style') || Object.assign(document.createElement('style'), { id: 'hc-style' });
    // the Dashboard's look in Retro Blue (panel, heading, buttons, fonts); a copy of every coloured rule is made for each theme, and Hybrid BG keeps the dark blue panel
    const css = [
      '#hc-panel{position:fixed;z-index:2147483000;box-sizing:border-box !important;overflow:auto;min-width:240px;max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);padding:10px;border-radius:6px;font:13px "Segoe UI",Arial,sans-serif;background-color:#060a12;background-image:radial-gradient(600px 300px at 80% -10%,#10223d,transparent 60%);border:1px solid #1c3350;box-shadow:0 0 18px rgba(45,226,230,.18),0 4px 14px rgba(0,0,0,.6);color:#d6e6f7}',
      '#hc-panel #hc-head{display:flex;justify-content:space-between;align-items:flex-start}',
      '#hc-panel h3{margin:0 0 6px;font-size:18px !important;font-weight:700 !important;font-family:"Segoe UI",Arial,sans-serif !important;line-height:1.3 !important;letter-spacing:.04em !important;color:#2de2e6 !important;text-shadow:0 0 14px rgba(45,226,230,.45);cursor:move;background:none !important}',
      '#hc-panel button{margin:4px 8px 4px 0 !important;padding:3px 7px !important;min-width:0 !important;width:auto !important;height:auto !important;font-size:12px !important;line-height:1.3 !important;background:linear-gradient(180deg,#12304a,#0b1d31) !important;background-image:linear-gradient(180deg,#12304a,#0b1d31) !important;color:#2de2e6 !important;border:1px solid #1f4a6e !important;border-radius:4px !important;box-shadow:none !important;text-shadow:none !important;font-weight:600 !important;text-align:center !important;cursor:pointer}',
      '#hc-panel button:hover{border-color:#2de2e6 !important;box-shadow:0 0 12px rgba(45,226,230,.35) !important;color:#fff !important}',
      '#hc-panel #hc-x{margin:0 0 0 4px !important;padding:0 8px !important;font-size:16px !important;line-height:1.2 !important;background:linear-gradient(180deg,#4a1220,#2e0b14) !important;background-image:linear-gradient(180deg,#4a1220,#2e0b14) !important;color:#ff5d73 !important;border-color:#8a2a3a !important}',
      '#hc-panel #hc-x:hover{border-color:#ff5d73 !important;box-shadow:0 0 12px rgba(255,93,115,.4) !important;color:#fff !important}',
      '#hc-panel #hc-head>span{display:flex;align-items:center;gap:2px}',
      '#hc-panel .hc-row{display:block;margin:6px 0;color:#d6e6f7 !important}',
      '#hc-panel .hc-d{font-size:11px;margin-top:2px;color:#7f95ad !important}',
      '#hc-panel #hc-body{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-start;margin-top:6px}',
      '#hc-panel .hc-sec{flex:1 1 250px;min-width:0;overflow-x:auto}',
      '#hc-panel table.hc-t{width:100%;border-collapse:collapse;font-size:13px;margin:0 0 4px}',
      '#hc-panel table.hc-t td,#hc-panel table.hc-t th{padding:2px 4px;border:0;border-bottom:1px solid #1c3350;text-align:left;vertical-align:middle;color:#d6e6f7 !important;background:none !important;font-weight:400}',
      '#hc-panel table.hc-t th{color:#2de2e6 !important;font-weight:600}',
      '#hc-panel table.hc-t .al-right{text-align:right}',
      '#hc-panel #hc-tableSuggestion .col1{width:50px}#hc-panel #hc-tableSuggestion .rightCol{min-width:30px}',
      '#hc-panel #hc-tableGlobParameters{width:auto;min-width:240px}',
      '#hc-panel #hc-rowCalculationDetails table.hc-t{font-size:12px}#hc-panel #hc-rowCalculationDetails table.hc-t td,#hc-panel #hc-rowCalculationDetails table.hc-t th{white-space:nowrap}',
      '#hc-panel select,#hc-panel input[type=text],#hc-panel input[type=number],#hc-panel textarea{width:100%;box-sizing:border-box;font:12px "Segoe UI",Arial,sans-serif;background:#0b1626 !important;color:#d6e6f7 !important;border:1px solid #1f4a6e !important;border-radius:3px;padding:1px 3px}',
      '#hc-panel select{width:100px;max-width:100%}',
      '#hc-panel input[type=text],#hc-panel input[type=number]{width:100px;max-width:100%}',
      '#hc-panel #hc-tableHuntParameters td:first-child,#hc-panel #hc-tableDefender td:first-child{width:1%;white-space:nowrap;padding-right:10px}',
      '#hc-panel textarea{width:1px;min-width:calc(100% + 6px);height:60px;display:block}',
      '#hc-panel #hc-tableDefender{width:1%}',
      '#hc-panel table.hc-t tr.hc-nl td,#hc-panel #hc-tableGlobParameters td,#hc-panel #hc-tableHuntParameters td,#hc-panel #hc-tableDefender td,#hc-panel #hc-tableSuggestion td,#hc-panel #hc-tableGearRanking td{border-bottom:0}',
      '#hc-panel #hc-tableSuggestion{width:auto;min-width:0}',
      '#hc-panel #hc-tableSuggestion tr:not(:first-child) th,#hc-panel #hc-tableSuggestion tr:not(:first-child) td,#hc-panel #hc-tableGearRanking tr:not(:first-child) th{border-bottom:0}',
      '#hc-panel #hc-tableHuntParameters td:first-child{width:156px !important;min-width:156px}',
      '#hc-panel .hc-sec:first-child,#hc-panel .hc-sec:nth-child(3){flex:1 1 250px}',
      '#hc-panel #hc-tableHuntParameters{width:1%}',
      '#hc-panel #hc-tableSuggestion tr.hc-sum th,#hc-panel #hc-tableSuggestion tr.hc-sum td{padding-top:26px}#hc-panel #hc-tableDefender tr.hc-sum td{padding-top:14px}',
      '#hc-panel #hc-tableSuggestion td.al-right{padding-left:12px}',
      '#hc-panel #hc-tableSuggestion tr[id$="_2"] th,#hc-panel #hc-tableSuggestion tr[id$="_2"] td,#hc-panel #hc-tableSuggestion th.col1{border-bottom:1px solid rgba(128,150,175,.4)}',
      '#hc-panel #hc-tableSuggestion tr:first-child th,#hc-panel #hc-tableGearRanking tr:first-child th{font-weight:700 !important}',
      '#hc-panel td button#hc-parse,html[data-illy-theme] #hc-panel td button#hc-parse{width:100px !important}',
      '#hc-panel #hc-tableDefender .al-right,#hc-panel #hc-tableDefender input.al-right,#hc-panel #hc-tableSuggestion .al-right,#hc-panel table.hc-t td.al-right{text-align:left}',
      '#hc-panel input.al-right{text-align:left}',
      '#hc-panel textarea{height:70px;resize:none;padding:3px}',
      '#hc-panel td button{width:100% !important;margin:2px 0 !important}',
      '#hc-panel input[type=number]{-moz-appearance:textfield;appearance:textfield}#hc-panel input[type=number]::-webkit-inner-spin-button,#hc-panel input[type=number]::-webkit-outer-spin-button{-webkit-appearance:none;appearance:none;margin:0}',
      '#hc-panel .highlight,#hc-panel td .highlight{color:#ff5d73 !important;-webkit-text-fill-color:#ff5d73 !important}'
    ].join('');
    const G = '#f0cf80', BB = '#b8e3fb', hy = w => 'html[data-illy-theme="hybrid"] #hc-panel' + w;
    const fc = c => '{color:' + c + ' !important;-webkit-text-fill-color:' + c + ' !important;text-shadow:none !important}';
    const TXT = [' h3', ' .hc-row', ' table.hc-t td', ' table.hc-t th', ' button', ' select', ' input[type=text]', ' input[type=number]', ' textarea', ' .hc-d', ' b'];
    const hybrid = TXT.filter(x => x !== ' h3').map(hy).join(',') + fc(BB) + hy(' h3') + fc(G) + hy(' #hc-x') + fc('#ff5d73');   // Hybrid BG: Baby Blue text, the heading Gold, the x red
    // the other themes use their own theme colour for all the text; the x stays red
    const TC = { gold: '#f0cf80', gray: '#c9c9c9', green: '#b8e6b0', lavender: '#dccafd', pink: '#f2b8d0', peach: '#f2cfa6' };
    const themeText = Object.keys(TC).map(k => { const hk = w => 'html[data-illy-theme="' + k + '"] #hc-panel' + w; return TXT.map(hk).join(',') + fc(TC[k]) + hk(' #hc-x') + fc('#ff5d73'); }).join('\n');
    const keepRed = 'html[data-illy-theme] #hc-panel td button{width:100% !important;margin:2px 0 !important}html[data-illy-theme] #hc-panel .highlight,html[data-illy-theme] #hc-panel td .highlight{color:#ff5d73 !important;-webkit-text-fill-color:#ff5d73 !important}';   // the equipped gear stays red in every theme
    const themed = ['gold', 'gray', 'green', 'lavender', 'pink', 'peach'].map(k => css.replace(/([^{}]+)\{([^{}]*)\}/g, (all, sel, body) => { const nb = themeColor(body, k); return nb === body ? '' : sel.split(',').map(x => 'html[data-illy-theme="' + k + '"] ' + x.trim()).join(',') + '{' + nb + '}'; })).join('\n');
    st.textContent = css + '\n' + themed + '\n' + themeText + '\n' + hybrid + '\n' + keepRed;
    if (!st.parentNode) document.head.appendChild(st);

    panel = document.createElement('div');
    panel.id = 'hc-panel';
    panel.style.width = (+S.w || DEF.w) + 'px'; if (S.h !== '' && +S.h > 0) panel.style.height = +S.h + 'px';
    panel.style.left = (S.left != null ? S.left : Math.max(4, window.innerWidth - (+S.w || DEF.w) - 40)) + 'px';
    panel.style.top = (S.topPx != null ? S.topPx : 60) + 'px';
    panel.innerHTML = `<div id="hc-head"><h3 id="hc-title">Marauder Calculator</h3><span><button id="hc-x" title="Close">×</button></span></div>
<div id="hc-main">
<table id="hc-tableGlobParameters" class="hc-t">
                <tr><td>Details</td><td><select id="hc-selectDetails"></select></td></tr>
                <tr><td>Gear Ranked</td><td><select id="hc-selectGearRanked"></select></td></tr>
            </table>
<div id="hc-body">
<div class="hc-sec"><table id="hc-tableHuntParameters" class="hc-t">
                <tr><th colspan="2">Battle Parameters</th></tr>
                <tr><td>Day/Night</td><td><select id="hc-selectTime"></select></td></tr>
                <tr><td>Terrain</td><td><select id="hc-selectTerrain"></select></td></tr>
                <tr><td>Biome</td><td><select id="hc-selectBiome"></select></td></tr>

                <tr><th colspan="2">Attacking Army</th></tr>
                <tr><td>Attacking Race</td><td><select id="hc-selectAtkRace"></select></td></tr>
                <tr><td>Attacking Type</td><td><select id="hc-selectAtkType"></select></td></tr>
                <tr><td>Commanders</td><td><select id="hc-selectAtkComTier"></select></td></tr>
                <tr><td>Troops</td><td><select id="hc-selectAtkTroopsTier"></select></td></tr>

                <tr><td>Bonus Biome (%)</td><td><input id="hc-inputBiomeBonus" type="text" value="0"></td></tr>
                <tr><td>Bonus Prestige</td><td><select id="hc-selectPrestigeBonus"></select></td></tr>

                <tr><th colspan="2">Commanders</th></tr>
                <tr><td>Number of Coms</td><td><select id="hc-selectComNum"></select></td></tr>
                <tr><td>Weapon</td><td><select id="hc-selectComWeapon"></select></td></tr>
                <tr><td>Armor</td><td><select id="hc-selectComArmor"></select></td></tr>
                <tr><td>Horse</td><td><select id="hc-selectComHorse"></select></td></tr>
                <tr><td>Heroism</td><td><select id="hc-selectComHeroism"></select></td></tr>
                <tr><td>Div Atk Bonus</td><td><select id="hc-selectComDivisionBonus"></select></td></tr>
            </table></div>
<div class="hc-sec"><table id="hc-tableDefender" class="hc-t">
                <tr><th colspan="2">Defending Army</th></tr>
                <tr><td>NPC Family</td><td><select id="hc-selectNPC"></select></td></tr>
                <tr><td><b>OR</b> Copy/Paste Report</td><td><button type="button" id="hc-parse">Parse</button></td></tr>
                <tr><td colspan="2"><textarea id="hc-textToParse"></textarea></td></tr>
                <tr><td>Def Bonus (%)</td><td><input id="hc-inputDefBonus" type="text" class="al-right" value="0"></td></tr>
                <tr><th>Name</th><th>Number</th></tr>
            </table></div>
<div class="hc-sec"><table id="hc-tableSuggestion" class="hc-t">
                <tr><th colspan="4">Army Setup Suggestion</th></tr>
                <tr id="hc-tr_d1_1"><th rowspan="2" class="col1">Div1</th><th class="col2">Com</th><td id="hc-td_d1_comName" colspan="2"></td></tr>
                <tr id="hc-tr_d1_2"><th>Troops</th><td id="hc-td_d1_troopName"></td><td id="hc-td_d1_troopNum" class="al-right"></td></tr>
                <tr id="hc-tr_d2_1"><th rowspan="2">Div2</th><th>Com</th><td id="hc-td_d2_comName" colspan="2"></td></tr>
                <tr id="hc-tr_d2_2"><th>Troops</th><td id="hc-td_d2_troopName"></td><td id="hc-td_d2_troopNum" class="al-right"></td></tr>
                <tr id="hc-tr_d3_1"><th rowspan="2">Div3</th><th>Com</th><td id="hc-td_d3_comName" colspan="2"></td></tr>
                <tr id="hc-tr_d3_2"><th>Troops</th><td id="hc-td_d3_troopName"></td><td id="hc-td_d3_troopNum" class="al-right"></td></tr>
                <tr id="hc-tr_d4_1"><th rowspan="2">Div4</th><th>Com</th><td id="hc-td_d4_comName" colspan="2"></td></tr>
                <tr id="hc-tr_d4_2"><th>Troops</th><td id="hc-td_d4_troopName"></td><td id="hc-td_d4_troopNum" class="al-right"></td></tr>
                <tr id="hc-tr_d5_1"><th rowspan="2">Div5</th><th>Com</th><td id="hc-td_d5_comName" colspan="2"></td></tr>
                <tr id="hc-tr_d5_2"><th>Troops</th><td id="hc-td_d5_troopName"></td><td id="hc-td_d5_troopNum" class="al-right"></td></tr>
                <tr><td colspan="2"></td><th>Total</th><td id="hc-td_tabSug_total" class="rightCol al-right"></td></tr>
                <tr><th colspan="2">Total Atk</th><td id="hc-td_tabSug_totalAtk" colspan="2" class="al-right"></td></tr>
                <tr><th colspan="2">Loss %</th><td id="hc-td_tabSug_lossPercent" colspan="2" class="al-right"></td></tr>
                <tr><th colspan="2">Loss #</th><td id="hc-td_tabSug_lossCount" colspan="2" class="al-right"></td></tr>
                <tr><th colspan="2">Ratio</th><td id="hc-td_tabSug_ratio" colspan="2" class="al-right"></td></tr>
            </table></div>
<div class="hc-sec" id="hc-divTabGearRanking"><table id="hc-tableGearRanking" class="hc-t">
                <tr><th colspan="5">Gear Ranking for the Parameters</th></tr>
                <tr><th>#</th><th>Weapon Name</th><th>Bonus</th><th>Armor Name</th><th>Bonus</th></tr>
            </table></div>
<div class="hc-sec" id="hc-rowCalculationDetails" style="display:none"><table id="hc-tableCalcDef" class="hc-t">
                <tr><th colspan="9">Details for Defending Army</th></tr>
                <tr><th></th><th>Name</th><th>Type</th><th>Number</th><th>Def Value</th><th>Terrain Bonus</th><th>XP</th><th>Def Score</th></tr>
            </table><table id="hc-tableCalcAtk" class="hc-t">
                <tr><th colspan="6">Details for Attacking Army</th><th colspan="2">Attack</th></tr>
                <tr><th>#</th><th>Name</th><th>Base Attack</th><th>Equipment</th><th>Division Bonus</th><th>Terrain Bonus</th><th>Elite</th><th>None Elite</th></tr>
            </table></div>
</div></div>`;
    document.body.appendChild(panel);
    [selectDetails, selectGearRanked, selectTime, selectTerrain, selectBiome, selectAtkRace, selectAtkType, selectAtkComTier, selectAtkTroopsTier, inputBiomeBonus, selectPrestigeBonus, selectComNum, selectComWeapon, selectComArmor, selectComHorse, selectComHeroism, selectComDivisionBonus, selectNPC, textToParse, inputDefBonus, tableDefender, tableSuggestion, tableGearRanking] = [$('selectDetails'), $('selectGearRanked'), $('selectTime'), $('selectTerrain'), $('selectBiome'), $('selectAtkRace'), $('selectAtkType'), $('selectAtkComTier'), $('selectAtkTroopsTier'), $('inputBiomeBonus'), $('selectPrestigeBonus'), $('selectComNum'), $('selectComWeapon'), $('selectComArmor'), $('selectComHorse'), $('selectComHeroism'), $('selectComDivisionBonus'), $('selectNPC'), $('textToParse'), $('inputDefBonus'), $('tableDefender'), $('tableSuggestion'), $('tableGearRanking')];

    // the changes of the calculator's boxes (the original page used onchange attributes)
    const H = {
      selectDetails: v => paramDetails_changed(v), selectGearRanked: v => paramGearRanked_changed(v),
      selectTime: () => parametersBattle_changed(), selectTerrain: () => parametersBattle_changed(), selectBiome: () => parametersBattle_changed(),
      selectAtkRace: () => parametersArmy_changed(), selectAtkType: () => parametersArmy_changed(), selectAtkComTier: () => parametersArmy_changed(), selectAtkTroopsTier: () => parametersArmy_changed(),
      inputBiomeBonus: () => parametersBonus_changed(), selectPrestigeBonus: () => parametersBonus_changed(),
      selectComNum: () => parametersCom_changed(), selectComWeapon: () => parametersCom_changed(), selectComArmor: () => parametersCom_changed(), selectComHorse: () => parametersCom_changed(), selectComHeroism: () => parametersCom_changed(), selectComDivisionBonus: () => parametersCom_changed(),
      selectNPC: v => paramNPCFamily_changed(v), inputDefBonus: v => paramDefBonus_changed(v)
    };
    panel.addEventListener('change', e => {
      const t = e.target, id = (t.id || '').replace(/^hc-/, '');
      try {
        if (H[id]) H[id](t.value);
        else if (/^inputDef_\d+$/.test(id)) paramDefNumbers_changed(+t.getAttribute('data-i'), t.value);
      } catch (err) { console.error('[Marauder Calculator] ' + id, err); }
    });
    $('parse').closest('tr').classList.add('hc-nl'); $('textToParse').closest('tr').classList.add('hc-nl'); $('selectNPC').closest('tr').classList.add('hc-nl'); $('td_tabSug_totalAtk').closest('tr').classList.add('hc-sum'); $('inputDefBonus').closest('tr').classList.add('hc-sum');   // no lines round the Parse row and the text box
    ['totalAtk', 'lossPercent', 'lossCount', 'ratio'].forEach(k => { const c = $('td_tabSug_' + k); c.colSpan = 1; c.previousElementSibling.colSpan = 3; });   // the values stand in the column of the troop numbers
    $('parse').onclick = () => { try { tryParse(); } catch (err) { console.error('[Marauder Calculator] parse', err); } };
    $('x').onclick = closePanel;
    const h = $('title');   // drag by the heading
    h.addEventListener('mousedown', e => {
      const dx = e.clientX - panel.offsetLeft, dy = e.clientY - panel.offsetTop;
      const mv = ev => { panel.style.left = Math.max(0, ev.clientX - dx) + 'px'; panel.style.top = Math.max(0, ev.clientY - dy) + 'px'; placeHandles(); };
      const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); S.left = panel.offsetLeft; S.topPx = panel.offsetTop; save(); placeHandles(); };
      document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up); e.preventDefault();
    });
    makeHandles();
    // the calculator starts as the original page did
    try { initialization(); populateDefTable(); updateAtkCombatParameters(); updateCombat(); } catch (err) { console.error('[Marauder Calculator] start', err); }
    placeHandles();
  }
  // Resize from any edge or corner, as the Dashboard: eight thin strips on the menu's border (fixed, outside the scrolling menu)
  function placeHandles() {
    if (!panel) return;
    const r = panel.getBoundingClientRect(), T = 8, o = 5;
    const set = (d, l, t, w, h) => { const q = handles[d].style; q.left = l + 'px'; q.top = t + 'px'; q.width = w + 'px'; q.height = h + 'px'; };
    set('n', r.left + T, r.top - o, r.width - 2 * T, T); set('s', r.left + T, r.bottom - T + o, r.width - 2 * T, T);
    set('w', r.left - o, r.top + T, T, r.height - 2 * T); set('e', r.right - T + o, r.top + T, T, r.height - 2 * T);
    set('nw', r.left - o, r.top - o, T + o, T + o); set('ne', r.right - T, r.top - o, T + o, T + o);
    set('sw', r.left - o, r.bottom - T, T + o, T + o); set('se', r.right - T, r.bottom - T, T + o, T + o);
  }
  function makeHandles() {
    [['n', 'ns-resize'], ['s', 'ns-resize'], ['e', 'ew-resize'], ['w', 'ew-resize'], ['ne', 'nesw-resize'], ['nw', 'nwse-resize'], ['se', 'nwse-resize'], ['sw', 'nesw-resize']].forEach(([d, cur]) => {
      const h = document.createElement('div');
      h.setAttribute('data-illy-maprs', '1');
      h.style.cssText = 'position:fixed;z-index:2147483001;cursor:' + cur;
      document.body.appendChild(h);
      handles[d] = h;
      h.onmousedown = e => {
        e.preventDefault(); e.stopPropagation();
        const r0 = panel.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY;
        const move = ev => {
          let l = r0.left, t = r0.top, w = r0.width, hh = r0.height;
          const dx = ev.clientX - x0, dy = ev.clientY - y0;
          if (d.indexOf('e') >= 0) w = Math.max(MINW, Math.min(r0.width + dx, innerWidth - r0.left));
          if (d.indexOf('s') >= 0) hh = Math.max(MINH, Math.min(r0.height + dy, innerHeight - r0.top));
          if (d.indexOf('w') >= 0) { w = Math.max(MINW, Math.min(r0.width - dx, r0.right)); l = r0.right - w; }
          if (d.indexOf('n') >= 0) { hh = Math.max(MINH, Math.min(r0.height - dy, r0.bottom)); t = r0.bottom - hh; }
          panel.style.left = l + 'px'; panel.style.top = t + 'px';
          panel.style.width = w + 'px';
          if (d.length > 1 || d === 'n' || d === 's') panel.style.height = hh + 'px';
          placeHandles();
        };
        const up = () => {
          document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up);
          const r = panel.getBoundingClientRect();
          S.w = Math.round(r.width); S.h = panel.style.height ? Math.round(r.height) : ''; S.left = Math.round(r.left); S.topPx = Math.round(r.top);
          save(); placeHandles();

        };
        document.addEventListener('mousemove', move); document.addEventListener('mouseup', up);
      };
    });
  }
  // the menu entry opens it (built at the first click, not at page load) and a second click hides it; the numbers stay while it is hidden
  function openPanel() {
    if (!panel) { build(); return; }
    const hide = panel.style.display !== 'none';
    panel.style.display = hide ? 'none' : '';
    Object.keys(handles).forEach(k => { handles[k].style.display = hide ? 'none' : ''; });
    if (!hide) placeHandles();
  }
  function closePanel() { if (panel) openPanel(); }

  (window.__illyMenuQ = window.__illyMenuQ || []).push({ group: 'Illy Tools', label: 'Marauder Calculator', keepOpen: true, onClick: openPanel });
  console.log('[Marauder Calculator] 0.1.18 loaded');
})();
});

// ======================= PinSpells 0.2.6 =======================
__illyLate(function () {

(function () {
  'use strict';

  const VER = '0.2.6';
  const KEY = 'illyPinnedSpells';              // JSON array of spell header texts, newest pin first
  const PAGE_RE = /^#\/Magic\/Cast(\/|$|\?)/i;  // the Cast Spell page only
  console.log('[PinSpells] ' + VER + ' loaded');

  const norm = s => String(s || '').replace(/\s+/g, ' ').trim();
  const load = () => { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const save = a => { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) { /* no storage */ } };

  // Off: muted light gray like the spell names, in every theme. On (pin mode): the colour of the theme chosen in the Dashboard (attribute data-illy-theme on the page): gold for Hybrid BG and Black and Gold,
  // the theme's own tint for the others, baby blue for Retro Blue (no attribute); text and a darker edge.
  const ON = { gold: ['#f0cf80', '#d4a84b'], hybrid: ['#f0cf80', '#d4a84b'], gray: ['#ffffff', '#a8a8a8'], green: ['#b8e6b0', '#6fa468'], lavender: ['#dccafd', '#9a86c4'], pink: ['#f2b8d0', '#c47d9a'], peach: ['#f2cfa6', '#c49560'] };
  const fc = c => 'color:' + c + ' !important;-webkit-text-fill-color:' + c + ' !important;';
  const ON_CSS = Object.keys(ON).map(k => 'html[data-illy-theme="' + k + '"] #illy-pin-btn.on{' + fc(ON[k][0]) + 'border-color:' + ON[k][1] + ' !important}').join('');
  const css = document.createElement('style');
  css.textContent =
    '#illy-pin-btn{all:unset !important;position:fixed !important;z-index:99999 !important;box-sizing:border-box !important;background:#000 !important;background-image:none !important;border:1px solid #555 !important;padding:1px 6px !important;font:bold 13px Arial,sans-serif !important;' + fc('#c9c9c9') + 'text-shadow:none !important;box-shadow:none !important;cursor:pointer !important;line-height:17px !important;width:auto !important;height:auto !important;min-width:0 !important}' +
    '#illy-pin-btn.on{' + fc('#b8e3fb') + 'border-color:#6fb3de !important}' +   // Retro Blue (no theme attribute): baby blue
    ON_CSS +
    '#illy-pin-btn:hover{background:#161616 !important}' +
    '#illy-pinned-label{font:bold 12px Arial,sans-serif;color:#ddd;margin:8px 0 4px 2px}';
  (document.head || document.documentElement).appendChild(css);

  const headers = () => [...document.querySelectorAll('#contentTD .ui-accordion-header')].filter(h => h.nextElementSibling && h.nextElementSibling.classList.contains('ui-accordion-content'));
  const nameOf = h => norm(h.textContent);

  let tools = null, btn = null, wrap = null, inner = null, mark = null;
  const holes = new Map();   // spell name -> placeholder comment left where the spell came from

  // the section label ("Blights") is the nearest short text before the first spell bar, whatever markup holds it; walk back from the bar through the text nodes of the page
  function findLabel(firstHeader) {
    const root = document.getElementById('contentTD'); if (!root) return null;
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    tw.currentNode = firstHeader;
    let tn = null;
    for (let i = 0; i < 40 && (tn = tw.previousNode()); i++) {
      const t = norm(tn.textContent);
      if (!t || (tn.parentElement && tn.parentElement.closest('script,style,.ui-accordion-header,.ui-accordion-content,#illy-pinned'))) continue;
      if (t.length >= 40) return null;
      let node = tn;   // climb while the parent holds nothing but this label, so the whole label element moves with it
      while (node.parentElement && node.parentElement.id !== 'contentTD' && norm(node.parentElement.textContent) === t) node = node.parentElement;
      return node;
    }
    return null;
  }

  function ensureTools(list) {
    if (tools && tools.isConnected && wrap && wrap.isConnected) return true;
    const first = list.find(h => !(wrap && wrap.contains(h))) || list[0];
    if (!first) return false;
    const box = first.parentElement;
    const lab = findLabel(first);
    // the game's sections are <fieldset><legend>Blights</legend> accordion </fieldset>: a legend is always drawn at the top of its fieldset, so Pinned must be a fieldset of its own placed before that one
    const sect = lab && lab.nodeType === 1 && lab.tagName === 'LEGEND' && lab.parentElement && lab.parentElement.tagName === 'FIELDSET' ? lab.parentElement : null;
    const anchor = sect || lab || box;
    labRef = lab ? (lab.nodeType === 1 ? lab : lab.parentElement) : null;
    if (!btn || !btn.isConnected) {
      btn = document.createElement('button'); btn.id = 'illy-pin-btn'; btn.type = 'button'; btn.textContent = 'PIN';
      btn.addEventListener('mousedown', onPin);   // mouse-down, not click: the game may swallow clicks
      btn.addEventListener('click', onPin);
      document.body.appendChild(btn);   // on the body, fixed, so no container of the page can clip or hide it
    }
    tools = btn;
    mark = document.createElement('div'); mark.id = 'illy-pin-mark'; mark.style.cssText = 'height:0;margin:0;padding:0;overflow:hidden';   // top of the whole block, for the button
    wrap = document.createElement(sect ? 'fieldset' : 'div'); wrap.id = 'illy-pinned';
    if (sect) { wrap.className = sect.className; wrap.setAttribute('style', sect.getAttribute('style') || ''); const lg = document.createElement('legend'); lg.id = 'illy-pinned-label-lg'; lg.className = lab.className; lg.textContent = 'Pinned'; wrap.appendChild(lg); }   // same look as the other sections
    else wrap.innerHTML = '<div id="illy-pinned-label">Pinned</div>';
    inner = document.createElement('div'); inner.className = box.className;   // the same classes as a section box, so the spell bars keep the game's padding and icon
    wrap.appendChild(inner);
    wrap.style.display = 'none';
    anchor.parentNode.insertBefore(mark, anchor);
    anchor.parentNode.insertBefore(wrap, anchor);
    console.log('[PinSpells] ready: ' + list.length + ' spells; label ' + (anchor === box ? 'not found' : JSON.stringify(norm(lab.textContent))) + (sect ? ' (fieldset)' : ''));
    return true;
  }

  // the button sits on the row of the top label (Pinned when there are pins, else the first section label), its right edge on the right edge of the spell bars
  let labRef = null;
  function place() {
    if (!btn || !wrap || !wrap.isConnected) return;
    const first = headers()[0]; if (!first) return;
    const ref = wrap.style.display !== 'none' ? wrap.firstElementChild : labRef; if (!ref || !ref.isConnected) return;
    const rr = ref.getBoundingClientRect(), right = first.getBoundingClientRect().right;
    btn.style.setProperty('display', 'block', 'important');
    const bh = btn.getBoundingClientRect().height, top = Math.round(rr.top + rr.height / 2 - bh / 2);
    btn.style.setProperty('display', top < 0 || top > innerHeight ? 'none' : 'block', 'important');
    btn.style.setProperty('top', top + 'px', 'important');
    btn.style.setProperty('left', Math.max(0, Math.round(right - btn.getBoundingClientRect().width)) + 'px', 'important');
  }

  function moveIn(h, name) {
    const panel = h.nextElementSibling;
    if (wrap.contains(h)) return;
    const hole = document.createComment('illy-pin:' + name);
    h.parentNode.insertBefore(hole, h);
    holes.set(name, hole);
    inner.insertBefore(h, inner.firstChild);   // newest pin on top
    inner.insertBefore(panel, h.nextSibling);
    wrap.style.display = '';
  }

  function moveOut(h, name) {
    const panel = h.nextElementSibling, hole = holes.get(name);
    if (hole && hole.parentNode) { hole.parentNode.insertBefore(h, hole); hole.parentNode.insertBefore(panel, hole); hole.remove(); }
    else {
      // no placeholder (the page was rebuilt since the pin): put it back before the first unpinned spell
      const other = headers().find(x => !wrap.contains(x));
      if (other) { other.parentNode.insertBefore(h, other); other.parentNode.insertBefore(panel, other); }
    }
    holes.delete(name);
    if (!wrap.querySelector('.ui-accordion-header')) wrap.style.display = 'none';
  }

  // PIN is a switch: click it and it turns green (pin mode); then click a spell to pin it, or click a pinned spell to unpin it; click PIN again to leave the mode.
  let mode = false, lastPin = 0;
  function onPin(ev) {
    if (ev) { ev.preventDefault(); ev.stopPropagation(); }
    if (Date.now() - lastPin < 400) return;   // mousedown and click both arrive
    lastPin = Date.now();
    mode = !mode;
    console.log('[PinSpells] pin mode ' + (mode ? 'on' : 'off'));
    refresh();
  }

  function togglePin(h) {
    const name = nameOf(h), pins = load(), at = pins.indexOf(name);
    if (at >= 0) { pins.splice(at, 1); save(pins); moveOut(h, name); }
    else { pins.unshift(name); save(pins); moveIn(h, name); }
    console.log('[PinSpells] ' + (at >= 0 ? 'unpinned ' : 'pinned ') + name);
  }

  // in pin mode a click on a spell bar pins or unpins it and does not open it
  document.addEventListener('click', ev => {
    if (!mode || !PAGE_RE.test(location.hash) || !ev.target.closest) return;
    const h = ev.target.closest('#contentTD .ui-accordion-header');
    if (!h || !h.nextElementSibling || !h.nextElementSibling.classList.contains('ui-accordion-content')) return;
    ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation();
    try { togglePin(h); refresh(); } catch (e) { console.warn('[PinSpells]', e); }
  }, true);

  function refresh() {
    const list = headers();
    if (!list.length || !ensureTools(list)) return;
    const pins = load();
    // apply saved pins (oldest first so the newest ends on top); a spell that is already in the section stays
    pins.slice().reverse().forEach(name => { const h = list.find(x => nameOf(x) === name); if (h && !wrap.contains(h)) moveIn(h, name); });
    place();
    btn.classList.toggle('on', mode);
    btn.title = mode ? 'Pin mode is on: click a spell to pin it, or a pinned spell to unpin it. Click PIN to stop.' : 'Click PIN, then click a spell to pin or unpin it';
  }

  // a light check once a second, and only on the Cast Spell page (that page has about 40,000 elements, so no observer and no scan elsewhere)
  setInterval(() => {
    if (!PAGE_RE.test(location.hash)) { if (btn) btn.remove(); tools = wrap = btn = inner = mark = null; mode = false; return; }
    try { refresh(); } catch (e) { console.warn('[PinSpells]', e); }
  }, 1000);
  window.addEventListener('scroll', () => { try { place(); } catch (e) { /* ignore */ } }, true);
})();
});
