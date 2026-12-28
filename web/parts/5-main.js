// ================= clock, panel, loop =================
var SCENES = { bloom: bloom, shark: shark, whale: whale, dolphins: dolphins, surface: surface, mantas: mantas }, ORDER = ['bloom', 'shark', 'whale', 'dolphins', 'surface', 'mantas'], RETIRED = { sealions: 'dolphins' };   // RETIRED: a scene that was replaced, and what a saved setting naming it now shows
var cur = 'bloom', mode = 'fixed', fade = 0, fadeTo = null, cycleAt = 0;
var DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
var MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
var PHASES = ['new moon', 'waxing crescent', 'first quarter', 'waxing gibbous', 'full moon', 'waning gibbous', 'last quarter', 'waning crescent'];
var HOSTSET = window.DRIFTGLASS_SETTINGS || {}, THEMES = ['dark', 'ocean'];
function load(k) { try { return localStorage.getItem('driftglass.' + k); } catch (e) { return null; } }
function save(k, v) {                                   // remembered by the browser, and by the Mac app when it hosts the page
  try { localStorage.setItem('driftglass.' + k, String(v)); } catch (e) {}
  try { window.webkit.messageHandlers.driftglass.postMessage({ key: k, value: String(v) }); } catch (e) {}
}
function stored() { return load('scene'); }
function okTheme(v) { return THEMES.indexOf(v) >= 0 ? v : null; }
var theme = okTheme(Q.get('theme')) || okTheme(HOSTSET.theme) || okTheme(load('theme')) || 'dark';
var clockPct = clamp(num('clocksize', parseFloat(HOSTSET.clock) || parseFloat(load('clock')) || 100), 40, 250);
var fpsCap = OPT.fps || (parseFloat(load('fps')) === 60 ? 60 : 30);
var LINES = ['sun', 'tide', 'sea', 'moon', 'year'], show = {};     // the river has no switch of its own: it shows when a gauge is set
(function () {
  var v = Q.get('show'); if (v === null) v = HOSTSET.lines; if (v === undefined || v === null) v = load('lines'); if (v === null) v = 'sun,tide,sea,moon';
  LINES.forEach(function (k) { show[k] = String(v).split(',').indexOf(k) >= 0; });
})();
function flag(k, d) { var v = Q.get(k); if (v === null) v = HOSTSET[k]; if (v === undefined || v === null) v = load(k); return v === undefined || v === null ? d : !(v === '0' || v === 'false' || v === 'off' || v === false); }
var worldOn = flag('world', true);                         // let the real sun, moon and tide shape the light
var DIMS = ['off', 'sunset', '22-06'], dimMode = DIMS.indexOf(Q.get('dim') || HOSTSET.dim || load('dim')) >= 0 ? (Q.get('dim') || HOSTSET.dim || load('dim')) : 'off';
var dimLevel = clamp(num('dimlevel', parseFloat(HOSTSET.dimlevel) || parseFloat(load('dimlevel')) || 40), 10, 100), dimNow = 1;
function dimTarget(now) {
  var all = brightPct / 100; if (dimMode === 'off') return all;
  var h = now.getHours() + now.getMinutes() / 60, night;
  if (dimMode === 'sunset' && almanac.sun) night = now < almanac.sun.rise || now > almanac.sun.set; else night = h >= 22 || h < 6;
  return all * (night ? dimLevel / 100 : 1);
}
var activityPct = clamp(num('activity', parseFloat(HOSTSET.activity) || parseFloat(load('activity')) || 60), 0, 100);   // whale watch: 0 = long quiet spells, 100 = something most of the time
var speedPct = clamp(num('speed', parseFloat(HOSTSET.speed) || parseFloat(load('speed')) || 60), 25, 200);   // 100 was the original pace
// The clock and the almanac are separate blocks: each can be hidden, sized and placed.
var PRESET = { tl: [0, 0], tc: [0.5, 0], tr: [1, 0], c: [0.5, 0.5], bl: [0, 1], bc: [0.5, 1], br: [1, 1] };
function parsePos(v) {                                    // a preset name, or "x,y" as fractions of the free space
  if (v === null || v === undefined || v === '') return null;
  v = String(v); if (Object.prototype.hasOwnProperty.call(PRESET, v)) return PRESET[v].slice();
  var m = /^([01](?:\.\d{1,4})?),([01](?:\.\d{1,4})?)$/.exec(v); if (!m) return null;
  var x = parseFloat(m[1]), y = parseFloat(m[2]); return x <= 1 && y <= 1 ? [x, y] : null;
}
var clockOn = OPT.hud && flag('clockon', true), infoOn = OPT.hud && flag('infoon', true);
var clockPos = parsePos(Q.get('clockpos') || HOSTSET.clockpos || load('clockpos')), infoPos = parsePos(Q.get('infopos') || HOSTSET.infopos || load('infopos'));
var infoPct = clamp(num('infosize', parseFloat(HOSTSET.infosize) || parseFloat(load('infosize')) || 100), 50, 250);
var infoBright = clamp(num('infobright', parseFloat(HOSTSET.infobright) || parseFloat(load('infobright')) || 100), 20, 160);      // the almanac's own brightness
var clockBright = clamp(num('clockbright', parseFloat(HOSTSET.clockbright) || parseFloat(load('clockbright')) || 100), 20, 160);   // the clock's
var brightPct = clamp(num('bright', parseFloat(HOSTSET.bright) || parseFloat(load('bright')) || 100), 20, 100);                   // and the whole picture's
var boxes = { clock: null, info: null }, panelOpen = false, wander = [0, 0], handy = false, awake = false;      // awake: the mouse has just moved, so the controls are showing
function sky(now) { return worldOn && !SCENES[cur].night ? skyEnv(now) : { day: SCENES[cur].night ? 0.25 : 1, rays: 1, slant: 0.33 }; }
function waterColors(day) {                                 // day: 0 at night, 1 in full daylight
  var k = 0.3 + 0.7 * day, a, b;
  if (theme === 'ocean') { a = hslRgb(201 + 26 * (1 - day), 0.86, 0.125); b = hslRgb(217 + 14 * (1 - day), 0.9, 0.022); }
  else { a = [0.016, 0.018, 0.027]; b = [0, 0, 0]; }
  return [[a[0] * k, a[1] * k, a[2] * k], [b[0] * k, b[1] * k, b[2] * k]];
}
function resolve(v) {
  if (RETIRED.hasOwnProperty(v)) v = RETIRED[v];
  if (v === 'cycle') { mode = 'cycle'; return ORDER[Math.floor(Math.random() * ORDER.length)]; }
  if (v === 'random') return ORDER[Math.floor(Math.random() * ORDER.length)];
  if (ORDER.indexOf(v) >= 0) return v;
  var n = parseInt(v, 10); return ORDER[n - 1] || null;
}
function usable(name) { return gl || !SCENES[name].needsGL; }

var lastInfo = '', infoBox = [0, 0], lastInfoPx = 0;
var S2 = document.createElement('canvas'), g2 = S2.getContext('2d'), hudKey = '', hudDirty = false, hudOn = false;
var CLOCK_FONT = 'px "Helvetica Neue", "SF Pro Display", "Avenir Next", system-ui, sans-serif';
// ---- the almanac's graphics: inline SVG sized in em, so they follow the almanac's size setting. 14.4 units = 1em.
var SVGNS = 'http://www.w3.org/2000/svg', INK = { dim: 'rgba(205,225,255,.48)', val: 'rgba(222,235,255,.76)', hi: 'rgba(235,245,255,.93)', day: 'rgb(212,142,84)', night: 'rgb(126,134,180)', tide: 'rgb(112,164,186)', moon: 'rgb(198,205,222)', river: 'rgb(120,170,150)' };
function el(tag, at, kid) {
  var e = document.createElementNS(SVGNS, tag); for (var k in at) e.setAttribute(k, at[k]);
  if (typeof kid === 'string') e.textContent = kid; else if (kid) kid.forEach(function (c) { e.appendChild(c); });
  return e;
}
function svgBox(w, h, kids, cls) { return el('svg', { viewBox: '0 0 ' + w + ' ' + h, 'class': cls || 'g', style: 'width:' + (w / 14.4).toFixed(3) + 'em;height:' + (h / 14.4).toFixed(3) + 'em' }, kids); }
function hline(x1, x2, y, c, w, dash) { var a = { x1: x1.toFixed(1), x2: x2.toFixed(1), y1: y, y2: y, stroke: c, 'stroke-width': w }; if (dash) a['stroke-dasharray'] = dash; return el('line', a); }
function pt(x, y, r, c) { return el('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: r, fill: c }); }
function label(x, y, anchor, size, a, b, ca, cb) {        // two-tone text: the value, then a quieter remark
  var t = el('text', { x: x.toFixed(1), y: y.toFixed(1), 'text-anchor': anchor, 'font-size': size }); t.appendChild(el('tspan', { fill: ca || INK.val }, a)); if (b) t.appendChild(el('tspan', { fill: cb || INK.dim }, ' ' + b)); return t;
}
function dayBand(kids, X, t0, t1, y, now) {                // night in indigo, day in amber, golden hour a little stronger; the times of sunrise and sunset beneath
  if (!almanac.sun) return;
  kids.push(hline(X(t0), X(t1), y, 'rgba(126,134,180,.42)', 2.6));
  for (var k = -1; k <= 1; k++) {
    var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k, 12), s = sunTimes(d), g = sunAtAlt(d, 6); if (!s) continue;
    var seg = function (a, b, c) { a = Math.max(a, t0); b = Math.min(b, t1); if (b > a) kids.push(hline(X(a), X(b), y, c, 2.6)); };
    seg(+s.rise, +s.set, 'rgba(212,142,84,.5)'); if (g) { seg(+s.rise, +g.rise, INK.day); seg(+g.set, +s.set, INK.day); }
    [s.rise, s.set].forEach(function (e) { if (+e > t0 + 1.2 * 3600000 && +e < t1 - 1.2 * 3600000) kids.push(label(X(+e), y + 14, 'middle', 11, '', clockText(e))); });
  }
}
function dayBar(now) {                                    // without a tide to stand on: today alone, midnight to midnight
  var t0 = +new Date(now.getFullYear(), now.getMonth(), now.getDate()), t1 = +new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1), w = 470, k = [], X = function (t) { return (t - t0) / (t1 - t0) * w; };
  dayBand(k, X, t0, t1, 8, now); k.push(pt(X(+now), 8, 4, INK.hi)); return svgBox(w, 26, k, 'g block');
}
// The tide from 8 hours ago to 16 hours ahead, on a scale of feet that stays put (so a big tide looks big), above the day and night.
function tideChart(now) {
  var P = almanac.tides, HR = 3600000, n = +now, t0 = n - 8 * HR, t1 = n + 16 * HR, h0 = tideAt(n), w = 500, top = 20, bot = 82, i, lo = -2, hi = 7, pts = [], k = [];
  if (!P || h0 === null || tideAt(t0) === null || tideAt(t1) === null) return null;
  for (i = 0; i < P.length; i++) { lo = Math.min(lo, Math.floor(P[i].v)); hi = Math.max(hi, Math.ceil(P[i].v)); }
  function X(t) { return (t - t0) / (t1 - t0) * w; } function Y(v) { return bot - (v - lo) / (hi - lo) * (bot - top); }
  for (i = 0; i <= 120; i++) { var t = t0 + (t1 - t0) * i / 120; pts.push(X(t).toFixed(1) + ',' + Y(tideAt(t)).toFixed(1)); }
  k.push(el('defs', {}, [el('clipPath', { id: 'tidePast' }, [el('rect', { x: 0, y: 0, width: X(n).toFixed(1), height: bot + 10 })]),
    el('linearGradient', { id: 'tideFill', x1: 0, y1: 0, x2: 0, y2: 1 }, [el('stop', { offset: 0, 'stop-color': INK.tide, 'stop-opacity': 0.24 }), el('stop', { offset: 1, 'stop-color': INK.tide, 'stop-opacity': 0.03 })])]));
  k.push(el('path', { d: 'M' + pts.join('L') + 'L' + w + ',' + (bot + 6) + 'L0,' + (bot + 6) + 'Z', fill: 'url(#tideFill)' }));
  k.push(hline(0, w, Y(0).toFixed(1), 'rgba(205,225,255,.16)', 1, '2 5')); k.push(label(w + 5, Y(0) + 3.5, 'start', 10, '', '0'));
  k.push(el('path', { d: 'M' + pts.join('L'), fill: 'none', stroke: INK.tide, 'stroke-width': 1.5, opacity: 0.55 }));
  k.push(el('path', { d: 'M' + pts.join('L'), fill: 'none', stroke: INK.tide, 'stroke-width': 1.9, 'clip-path': 'url(#tidePast)' }));
  dayBand(k, X, t0, t1, bot + 11, now);
  var ahead = 0, crowded = false;                         // crowded: a high just ahead needs the room the present height would take
  for (i = 0; i < P.length; i++) if (P[i].t > t0 && P[i].t < t1) {
    var x = X(P[i].t), y = Y(P[i].v), next = P[i].t > n && ahead < 2; if (P[i].t > n) ahead++;
    k.push(pt(x, y, next ? 2.4 : 2, next ? INK.hi : INK.dim));
    if (next && P[i].hi && x < X(n) + 215 && y < 48) crowded = true;
    if (next) { var tx = clamp(x, P[i].t - n < 2.6 * HR ? X(n) + 60 : 56, w - 56), up = P[i].hi; k.push(label(tx, up ? y - 7 : Math.min(y + 15, bot + 4), 'middle', 11.5, (up ? 'high ' : 'low ') + clockText(new Date(P[i].t)), P[i].v.toFixed(1))); }
  }
  k.push(el('text', { x: 0, y: 11, 'font-size': 14.4, 'class': 'cap', fill: 'rgba(205,225,255,.46)' }, 'TIDE'));
  k.push(el('line', { x1: X(n), x2: X(n), y1: 4, y2: bot + 11, stroke: 'rgba(235,245,255,.32)', 'stroke-width': 1 })); k.push(pt(X(n), Y(h0), 4, INK.hi));
  k.push(label(X(n) + (crowded ? -7 : 7), 12, crowded ? 'end' : 'start', 12, h0.toFixed(1) + ' ft', tideAt(n + 60000) > h0 ? 'rising' : 'falling', INK.hi));
  return svgBox(w, bot + 27, k, 'g block');
}
function moonDisc(lit, waning) {                          // a half-circle limb and a half-ellipse terminator; lit on the right while waxing, the other way round south of the equator
  var r = 19.5, rx = (r * Math.abs(1 - 2 * lit)).toFixed(2), flip = waning !== (PLACE.lat !== null && PLACE.lat < 0);
  return svgBox(40, 40, [el('g', { transform: 'translate(20,20)' + (flip ? ' scale(-1,1)' : '') }, [el('circle', { r: r, fill: 'rgba(126,134,180,.2)' }),
    el('path', { d: 'M0,' + -r + 'A' + r + ',' + r + ' 0 0 1 0,' + r + 'A' + rx + ',' + r + ' 0 0 ' + (lit > 0.5 ? 1 : 0) + ' 0,' + -r + 'Z', fill: INK.moon, opacity: 0.88 })])]);
}
function riverChart(v) {                                  // a month of daily flow; square-root scale, so ordinary days still show beside a flood
  var w = 180, h = 26, mx = 60, i, d = ''; for (i = 0; i < v.length; i++) mx = Math.max(mx, v[i].v);
  var a = v[0].t, b = v[v.length - 1].t, X = function (t) { return (t - a) / Math.max(1, b - a) * w; }, Y = function (q) { return h - 2 - Math.sqrt(Math.max(0, q) / mx) * (h - 5); };
  for (i = 0; i < v.length; i++) d += (i ? 'L' : 'M') + X(v[i].t).toFixed(1) + ',' + Y(v[i].v).toFixed(1);
  return svgBox(w + 4, h, [el('path', { d: d + 'L' + w + ',' + (h - 2) + 'L0,' + (h - 2) + 'Z', fill: INK.river, opacity: 0.16 }), hline(0, w, h - 2, 'rgba(205,225,255,.18)', 1), el('path', { d: d, fill: 'none', stroke: INK.river, 'stroke-width': 1.5 }), pt(w, Y(v[v.length - 1].v), 2.8, INK.hi)]);
}
// ---- its text. A row is a label and pieces; a piece starting with "*" is bright, with "-" is quiet.
function words(box, parts) { parts.forEach(function (p) { var s = document.createElement('span'), c = p.charAt(0); s.className = c === '*' ? 'hi' : c === '-' ? 'lo' : 'md'; s.textContent = c === '*' || c === '-' ? p.slice(1) : p; box.appendChild(s); }); return box; }
function row(name, kids, kind) {
  var r = document.createElement('div'), l = document.createElement('span'); r.className = 'r'; if (kind) r.dataset.k = kind; l.className = 'l'; l.textContent = name; r.appendChild(l);
  kids.forEach(function (k) { r.appendChild(k); }); return r;
}
function dm(d) { return d.getDate() + ' ' + MONTHS[d.getMonth()].charAt(0) + MONTHS[d.getMonth()].slice(1, 3).toLowerCase(); }
function box() { return document.createElement('div'); }
function nextOf(now, k) { var a = [almanac.moon, almanac.moon2]; for (var i = 0; i < 2; i++) if (a[i] && a[i][k] && a[i][k] > now) return a[i][k]; return null; }
function almanacRows(now) {                               // the pane, as a list of elements
  var out = [], hh = now.getHours(), b = document.createElement('b'), head = DAYS[now.getDay()] + '  ' + now.getDate() + ' ' + MONTHS[now.getMonth()] + (OPT.h12 ? '  ' + (hh < 12 ? 'AM' : 'PM') : '');
  if (show.year) head += ' ' + now.getFullYear() + '  ·  day ' + (Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12) - new Date(now.getFullYear(), 0, 1, 12)) / 86400000) + 1);
  b.textContent = head; out.push(b);
  var sn = almanac.sun, go = almanac.golden, chart = show.tide ? tideChart(now) : null;
  if (chart) { chart.dataset.k = 'tide'; out.push(chart); } else if (show.sun && sn) out.push(dayBar(now));
  if (show.sun && sn) {
    // both times, always, the one that comes next in bright; after sunset they are tomorrow's
    var dn = now > sn.set && almanac.sun2, sd = dn ? almanac.sun2 : sn, w = ['-rises ', (dn || now < sn.rise ? '*' : '') + clockText(sd.rise), '- · sets ', (!dn && now >= sn.rise ? '*' : '') + clockText(sd.set)];
    if (dn) w.push('- tomorrow'); else if (go && now >= sn.rise && now <= sn.set) w = w.concat(now >= go.set || now < go.rise ? ['- · ', '*golden now'] : ['- · golden from ', clockText(go.set)]);
    if (w) out.push(row('SUN', [words(box(), w)]));
  }
  var sea = show.sea ? seaParts() : null; if (sea) out.push(row('SEA', [words(box(), sea)]));
  if (show.moon) {
    var ph = moonPhase(now), two = box(), np = almanac.phases, up = nextOf(now, 'rise'), dn = nextOf(now, 'set'), l2 = [];
    two.className = 'two'; two.appendChild(words(box(), ['*' + PHASES[Math.floor(ph.elong / 45 + 0.5) % 8], '- ' + Math.round(ph.lit * 100) + '%']));
    if (up || dn) { var first = up && (!dn || up < dn); l2 = [first ? '-rises ' : '-sets ', clockText(first ? up : dn)]; }
    if (np && np.full && np.fresh) l2.push((l2.length ? '- · ' : '-') + (np.full < np.fresh ? 'full ' : 'new '), dm(np.full < np.fresh ? np.full : np.fresh));
    two.appendChild(words(box(), l2)); out.push(row('MOON', [moonDisc(ph.lit, ph.elong >= 180), two], 'moon'));
  }
  var rv = PLACE.river ? riverNow() : null;
  if (rv) {                                                // named in the margin where the name fits there, and after the figures where it does not
    var nm = almanac.riverName.toUpperCase().split(' '), last = nm.pop(), fits = nm.length === 1 && nm[0].length < 8 && last.length < 8;
    var rr = row(fits ? nm[0] + '\n' + last : 'RIVER', rv.dry ? [words(box(), ['-dry at the gauge'])] : [riverChart(rv.line), words(box(), ['*' + rv.text, '- cfs'].concat(rv.ft ? ['- · ', rv.ft] : [], !fits && almanac.riverName ? ['- · ' + almanac.riverName] : []))], 'river');
    if (fits) rr.classList.add('named'); out.push(rr);
  }
  if (!hasPlace() && !PLACE.station && (show.sun || show.tide || show.sea)) out.push(row('PLACE', [words(box(), ['-not set: add a location in ' + (HOSTED && !bridge ? 'Options' : 'settings (O)') + ' for sun, tide and sea'])]));
  var st = box(); st.className = 'stat'; st.textContent = SCENES[cur].stat(); out.push(st);
  return out;
}
function drawHud(now) {                                  // clock and almanac: two blocks on a layer laid over the finished scene
  var c = g2, small = PREVIEW || H < 380, showInfo = infoOn && !small, m = W * 0.035;
  hudOn = clockOn || showInfo;
  refreshAlmanac(now, { tide: showInfo && show.tide, sea: showInfo && show.sea, river: showInfo && !!PLACE.river });
  // almanac text first: its size decides where things can go
  var infoPx = Math.max(7, Math.min(clamp(H / 78 * infoPct / 100, 8, 30), (W - 2 * m) / (58 * 0.64)));
  if (showInfo) {
    var dotKey = [ymd(now), OPT.h12 ? now.getHours() < 12 : 0, Math.floor(now.getTime() / 300000), cur, almanac.rev, LINES.filter(function (k) { return show[k]; })].join('|');
    if (dotKey !== lastInfo || infoPx !== lastInfoPx) {    // rebuilt every five minutes, and when something in it changes
      infoEl.style.fontSize = infoPx.toFixed(1) + 'px'; infoEl.textContent = '';
      almanacRows(now).forEach(function (e) { infoEl.appendChild(e); });
      lastInfo = dotKey; lastInfoPx = infoPx; infoBox = [infoEl.offsetWidth, infoEl.offsetHeight];
    } else {                                              // the scene's own line changes often: just its text
      var se = infoEl.lastChild, st = SCENES[cur].stat(); if (se && se.textContent !== st) { var longer = se.textContent.length !== st.length; se.textContent = st; if (longer) infoBox = [infoEl.offsetWidth, infoEl.offsetHeight]; }
    }
  } else if (lastInfo !== '' || infoEl.firstChild) { infoEl.textContent = ''; lastInfo = ''; infoBox = [0, 0]; }
  // clock geometry
  var str = '', slot = 0, colon = 0, size = 0, tw = 0, ch = 0, cx = 0, cy = 0, weight = 200;
  if (clockOn) {
    var hh = now.getHours(), shown = OPT.h12 ? ((hh + 11) % 12) + 1 : hh;
    str = (OPT.h12 ? String(shown) : pad2(shown)) + ':' + pad2(now.getMinutes());
    size = Math.min(W * 0.145, H * 0.22) * clockPct / 100 * (small ? 1.25 : 1);
    var tall = size / plainRow; weight = tall < 15 ? 700 : tall < 24 ? 500 : tall < 34 ? 300 : 200;   // small clocks need heavier strokes to survive as text
    c.setTransform(S2.width / W, 0, 0, S2.height / H, 0, 0); c.font = weight + ' ' + size + CLOCK_FONT;
    // every digit has a slot as wide as the widest, so nothing shifts as the minutes pass; in 12-hour form the empty tens slot is kept, unless the clock is centred
    if (str.length < 5 && !(clockPos && Math.abs(clockPos[0] - 0.5) < 0.02)) str = ' ' + str;
    for (var dg = 0; dg < 10; dg++) slot = Math.max(slot, c.measureText(String(dg)).width);
    colon = Math.max(c.measureText(':').width, size * 0.2); tw = slot * (str.length - 1) + colon;
    var fit = (W - 2 * m) / Math.max(1, tw); if (fit < 1) { size *= fit; tw *= fit; slot *= fit; colon *= fit; }
    ch = size * 0.74;
    if (clockPos) { cx = m + clockPos[0] * (W - 2 * m - tw); cy = m + clockPos[1] * (H - 2 * m - ch); }
    else {                                                // default: lower left leaving room for the almanac beneath
      var room = showInfo && !infoPos ? infoBox[1] + size * 0.22 : 0;
      cx = m + W * 0.01; cy = Math.max(m, Math.min(H * 0.8 - ch, H - m - ch - room));
    }
  }
  var ix = 0, iy = 0;
  if (showInfo) {
    if (infoPos) { ix = m + infoPos[0] * (W - 2 * m - infoBox[0]); iy = m + infoPos[1] * (H - 2 * m - infoBox[1]); }
    else if (clockOn) {                                   // attached: under the clock, or above it when there is no room below
      ix = Math.max(m, Math.min(cx + size * 0.03, W - m - infoBox[0])); iy = cy + ch + size * 0.2;
      if (iy + infoBox[1] > H - m * 0.5) iy = Math.max(m * 0.5, cy - infoBox[1] - size * 0.14);
    } else { ix = m + W * 0.01; iy = H - m - infoBox[1]; }
  }
  var dx = Math.sin(T / 131) * U * 0.012, dy = Math.sin(T / 89 + 1) * U * 0.008;   // a slow wander, against burn-in
  if (panelOpen) { dx = 0; dy = 0; } wander[0] = dx; wander[1] = dy;
  boxes.clock = clockOn ? [cx + dx, cy + dy, tw, ch] : null; boxes.info = showInfo ? [ix + dx, iy + dy, infoBox[0], infoBox[1]] : null;
  var key = [str, weight, clockBright, cur, theme, Math.round(baseHue), S2.width].concat(boxes.clock ? boxes.clock.map(Math.round) : ['-'], boxes.info ? boxes.info.map(Math.round) : ['-']).join('|');
  if (key !== hudKey) {
    hudKey = key; hudDirty = true;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, S2.width, S2.height); c.setTransform(S2.width / W, 0, 0, S2.height / H, 0, 0);
    ['clock', 'info'].forEach(function (k) {              // a soft dim pane behind each block
      var b = boxes[k]; if (!b) return; var pad = U * 0.02;
      c.save(); c.shadowColor = 'rgba(0,0,0,0.8)'; c.shadowBlur = U * 0.035 * S2.width / W; c.fillStyle = 'rgba(0,0,0,0.66)';
      c.fillRect(b[0] - pad, b[1] - pad, b[2] + pad * 2, b[3] + pad * 2); c.restore();
    });
    if (clockOn) {
      c.font = weight + ' ' + size + CLOCK_FONT; c.textBaseline = 'alphabetic';
      var gr = c.createLinearGradient(0, cy + dy, 0, cy + dy + ch);
      var kb = clockBright / 100, up = Math.max(0, kb - 1); kb = Math.min(1, kb);
      gr.addColorStop(0, hsl(baseHue - 12, 42, 78 + 24 * up, (0.86 + 0.22 * up) * kb)); gr.addColorStop(1, hsl(baseHue, 52, 56 + 34 * up, (0.64 + 0.5 * up) * kb));
      c.fillStyle = gr; c.textAlign = 'center';
      for (var q = 0, at = cx + dx; q < str.length; q++) {
        if (str[q] !== ':') { c.fillText(str[q], at + slot / 2, cy + dy + ch); at += slot; continue; }
        var ry = Math.max(chD / dpr, size * 0.062);          // the colon: two round dots, drawn rather than set, so they hold their own
        [0.3, 0.72].forEach(function (v) { c.beginPath(); c.ellipse(at + colon / 2, cy + dy + ch * v, ry * 0.95, ry, 0, 0, 6.2832); c.fill(); }); at += colon;
      }
      c.textAlign = 'start';
    }
  }
  if (showInfo) { infoEl.style.opacity = (dimNow * Math.min(1, infoBright / 100)).toFixed(2); infoEl.style.transform = 'translate(' + (ix + dx).toFixed(1) + 'px,' + (iy + dy).toFixed(1) + 'px)'; }
  ['clock', 'info'].forEach(function (k) {                // drag handles, while the mouse is in use or the settings panel is open
    var el = dragEls[k], b = boxes[k]; if (!el) return;
    if (!handy || !b || detail.kind) { if (!el.hidden) el.hidden = true; return; }
    el.hidden = false; el.style.left = (b[0] - 8) + 'px'; el.style.top = (b[1] - 8) + 'px'; el.style.width = (b[2] + 16) + 'px'; el.style.height = (b[3] + 16) + 'px';
  });
}
var dragEls = { clock: document.getElementById('dragClock'), info: document.getElementById('dragInfo') };
['clock', 'info'].forEach(function (which) {
  var el = dragEls[which], start = null, moved = false, hot = null;
  function warm(e) { var r = which === 'info' && e ? detailAt(e.clientX, e.clientY) : null; if (r === hot) return; if (hot) hot.classList.remove('hot'); hot = r; if (r) r.classList.add('hot'); el.style.cursor = r ? 'pointer' : ''; el.title = r ? 'Click for more about the ' + (r.dataset.k === 'river' && almanac.riverName || r.dataset.k) : ''; }
  el.addEventListener('pointerleave', function () { warm(null); });
  el.addEventListener('pointerdown', function (e) { var b = boxes[which]; if (!b) return; start = { ox: e.clientX - b[0] + wander[0], oy: e.clientY - b[1] + wander[1], x: e.clientX, y: e.clientY }; moved = false; el.setPointerCapture(e.pointerId); e.preventDefault(); });
  el.addEventListener('pointermove', function (e) {
    if (!start) { warm(e); return; } if (!moved && Math.abs(e.clientX - start.x) + Math.abs(e.clientY - start.y) < 5) return; moved = true;      // a click is not a drag
    var b = boxes[which], m = W * 0.035;
    var p = [clamp((e.clientX - start.ox - m) / Math.max(1, W - 2 * m - b[2]), 0, 1), clamp((e.clientY - start.oy - m) / Math.max(1, H - 2 * m - b[3]), 0, 1)];
    if (which === 'clock') clockPos = p; else infoPos = p;
  });
  function done(e) { if (!start) return; start = null; if (!moved) { var r = which === 'info' && e.type === 'pointerup' ? detailAt(e.clientX, e.clientY) : null; if (r) showDetail(r.dataset.k); return; } var p = which === 'clock' ? clockPos : infoPos; if (p) save(which + 'pos', p[0].toFixed(3) + ',' + p[1].toFixed(3)); }
  el.addEventListener('pointerup', done); el.addEventListener('pointercancel', done);
  // the corners: pull one, and the corner opposite stays where it is
  var from = null, clock = which === 'clock';
  function hold(sx, sy) { var b = boxes[which]; from = b && { x: b[0] - wander[0], y: b[1] - wander[1], w: b[2], h: b[3], sx: sx, sy: sy, pct: clock ? clockPct : infoPct }; return from; }
  function fit(pct) {                                     // set the size, then the place that keeps the opposite corner still
    var m = W * 0.035, k = (clock ? setClock(pct, true) : setInfoSize(pct, true)) / from.pct, w = Math.min(W - 2 * m, from.w * k), h = from.h * k, x = from.sx > 0 ? from.x : from.x + from.w - w, y = from.sy > 0 ? from.y : from.y + from.h - h;
    var p = [clamp((x - m) / Math.max(1, W - 2 * m - w), 0, 1), clamp((y - m) / Math.max(1, H - 2 * m - h), 0, 1)]; if (clock) clockPos = p; else infoPos = p;
  }
  function settle() { var p = clock ? clockPos : infoPos; save(clock ? 'clock' : 'infosize', clock ? clockPct : infoPct); save(which + 'pos', p[0].toFixed(3) + ',' + p[1].toFixed(3)); from = null; el.classList.remove('sizing'); }
  [].forEach.call(el.querySelectorAll('b'), function (grip) {
    var c = grip.className, sx = c.charAt(1) === 'e' ? 1 : -1, sy = c.charAt(0) === 's' ? 1 : -1;
    grip.addEventListener('pointerdown', function (e) { e.stopPropagation(); e.preventDefault(); if (!hold(sx, sy)) return; from.ex = e.clientX; from.ey = e.clientY; from.on = false; grip.setPointerCapture(e.pointerId); el.classList.add('sizing'); });
    grip.addEventListener('pointermove', function (e) {
      e.stopPropagation(); warm(null); if (!from) return; if (!from.on && Math.abs(e.clientX - from.ex) + Math.abs(e.clientY - from.ey) < 4) return; from.on = true;
      fit(from.pct * (1 + ((e.clientX - from.ex) * sx * from.w + (e.clientY - from.ey) * sy * from.h) / (from.w * from.w + from.h * from.h)));      // how far along the diagonal
    });
    function drop(e) { e.stopPropagation(); if (!from) return; if (from.on) settle(); else { from = null; el.classList.remove('sizing'); } }
    grip.addEventListener('pointerup', drop); grip.addEventListener('pointercancel', drop);
    grip.addEventListener('dblclick', function (e) { e.stopPropagation(); if (hold(sx, sy)) { fit(100); settle(); } });
  });
});
// How many rows of text the scene on show asks for: most take the usual count; one that needs finer detail names its own (scene.rows).
function wantRows() { return OPT.rows || ((PREVIEW || window.innerHeight < 420) ? 54 : gl ? SCENES[cur].rows || 112 : 64); }
function cellFor(n) { var c = Math.max(6, Math.round(cv.height / n)); return c % 2 ? c + 1 : c; }
var laidRows = 0, plainRow = 10;                          // the count last laid out; and the usual row's height, which sets the weight of the clock's strokes in every scene
function layout() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  var w = window.innerWidth, h = window.innerHeight; if (w < 2 || h < 2) return;
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  laidRows = wantRows(); chD = cellFor(laidRows); cwD = chD / 2; plainRow = (laidRows > 112 && !OPT.rows ? cellFor(112) : chD) / dpr;
  cols = Math.ceil(cv.width / cwD); rows = Math.ceil(cv.height / chD);
  W = cols * cwD / dpr; H = rows * chD / dpr; U = Math.min(W, H);
  S.width = cols * 2; S.height = rows * 2; S2.width = S.width; S2.height = S.height; S3.width = S.width; S3.height = S.height; hudKey = '';
  if (gl) glResize();
  else if (!c2) {                                         // a canvas that ever held a WebGL context cannot give a 2D one: swap it
    if (triedGL) { var fresh = cv.cloneNode(false); cv.parentNode.replaceChild(fresh, cv); cv = fresh; }
    c2 = cv.getContext('2d');
  }
  SCENES[cur].init();
}
function setScene(v, instant, quiet) {
  var name = resolve(String(v)); if (!name || !usable(name)) return cur;
  if (String(v) !== 'cycle') mode = 'fixed';
  if (!quiet) save('scene', String(v) === 'cycle' ? 'cycle' : name);
  if (instant) cur = name; else fadeTo = name !== cur ? name : null;     // choosing the scene on screen cancels a pending change
  syncPanel();
  return name;
}
function nextScene(back) { var n = ORDER[(ORDER.indexOf(fadeTo || cur) + (back === true ? ORDER.length - 1 : 1)) % ORDER.length]; if (!usable(n)) n = ORDER[0]; fadeTo = n; if (mode === 'fixed') save('scene', n); syncPanel(); return n; }
function showScene(n) { if (ORDER.indexOf(n) >= 0 && usable(n)) { fadeTo = n !== cur ? n : null; syncPanel(); } return n; }   // no mode change, nothing saved
function announce() { if (PREVIEW) return; noteEl.textContent = (cur === 'mantas' ? 'rays' : cur).toUpperCase(); noteEl.style.opacity = 0.7; setTimeout(function () { noteEl.style.opacity = 0; }, 2600); }
function setTheme(v, quiet) { var t = okTheme(String(v)); if (!t) return theme; theme = t; if (!quiet) save('theme', t); syncPanel(); return t; }
function nextTheme() { return setTheme(THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length]); }
function setClock(pct, quiet) { var p = parseFloat(pct); if (!isFinite(p)) return clockPct; clockPct = clamp(Math.round(p), 40, 250); if (!quiet) save('clock', clockPct); syncPanel(); return clockPct; }
function clockStep(d) { return setClock(clockPct + d); }
function setFps(v, quiet) { var n = parseFloat(v); if (!isFinite(n)) return fpsCap; fpsCap = clamp(n, 5, 120); if (!quiet) save('fps', fpsCap); syncPanel(); return fpsCap; }
function setSpeed(v, quiet) { var n = parseFloat(v); if (!isFinite(n)) return speedPct; speedPct = clamp(Math.round(n), 25, 200); if (!quiet) save('speed', speedPct); syncPanel(); return speedPct; }
function speedStep(d) { return setSpeed(speedPct + d); }
function setActivity(v, quiet) { var n = parseFloat(v); if (!isFinite(n)) return activityPct; activityPct = clamp(Math.round(n), 0, 100); if (!quiet) save('activity', activityPct); syncPanel(); return activityPct; }
function truthy(v) { return !(v === false || v === '0' || v === 'false' || v === 'off'); }
function setBlockOn(which, on, quiet) {                   // which: 'clock' or 'info'
  var v = on === undefined ? !(which === 'clock' ? clockOn : infoOn) : truthy(on);
  if (which === 'clock') clockOn = v; else if (which === 'info') infoOn = v; else return;
  if (!quiet) save(which + 'on', v ? '1' : '0'); syncPanel(); return v;
}
function setInfoSize(v, quiet) { var n = parseFloat(v); if (!isFinite(n)) return infoPct; infoPct = clamp(Math.round(n), 50, 250); if (!quiet) save('infosize', infoPct); syncPanel(); return infoPct; }
function setInfoBright(v, quiet) {
  var n = parseFloat(v); if (!isFinite(n)) return infoBright; infoBright = clamp(Math.round(n), 20, 160); if (!quiet) save('infobright', infoBright);
  infoEl.style.filter = infoBright > 100 ? 'drop-shadow(0 0 0 rgba(222,236,255,' + ((infoBright - 100) / 75).toFixed(2) + '))' : ''; syncPanel(); return infoBright;      // past 100 the text is laid over a copy of itself
}
function setClockBright(v, quiet) { var n = parseFloat(v); if (!isFinite(n)) return clockBright; clockBright = clamp(Math.round(n), 20, 160); if (!quiet) save('clockbright', clockBright); syncPanel(); return clockBright; }
function setBright(v, quiet) { var n = parseFloat(v); if (!isFinite(n)) return brightPct; brightPct = clamp(Math.round(n), 20, 100); dimNow = dimTarget(new Date()); if (!quiet) save('bright', brightPct); syncPanel(); return brightPct; }
function setBlockPos(which, v, quiet) {                   // a preset (tl tc tr c bl bc br), "x,y", or '' for the default
  var p = parsePos(v); if (v !== '' && v !== null && !p) return false;
  if (which === 'clock') clockPos = p; else if (which === 'info') infoPos = p; else return false;
  if (!quiet) save(which + 'pos', p ? String(v) : ''); return true;
}
function resetLayout() { setBlockPos('clock', ''); setBlockPos('info', ''); }
function setShow(k, on, quiet) {
  if (LINES.indexOf(k) < 0) return;
  show[k] = on === undefined ? !show[k] : (on === true || on === '1' || on === 'true');
  if (!quiet) save('lines', LINES.filter(function (n) { return show[n]; }).join(','));
  lastInfo = ''; syncPanel();
}

function setWorld(on, quiet) { worldOn = on === undefined ? !worldOn : !(on === false || on === '0' || on === 'false' || on === 'off'); almanac.envAt = 0; if (!quiet) save('world', worldOn ? '1' : '0'); syncPanel(); return worldOn; }
function setDim(v, quiet) { if (DIMS.indexOf(String(v)) < 0) return dimMode; dimMode = String(v); if (!quiet) save('dim', dimMode); syncPanel(); return dimMode; }
function setDimLevel(v, quiet) { var n = parseFloat(v); if (!isFinite(n)) return dimLevel; dimLevel = clamp(Math.round(n), 10, 100); if (!quiet) save('dimlevel', dimLevel); syncPanel(); return dimLevel; }
function setPlace(k, v, quiet) {                          // latitude, longitude, or a NOAA tide station id
  v = String(v).trim(); var n = parseFloat(v), first = PLACE.start;
  if (first) { PLACE.start = false; if (!quiet) { ['lat', 'lon', 'station', 'river'].forEach(function (z) { save(z, PLACE[z]); }); save('place', packLabel(PLACE.label)); } }      // the starting place is no longer assumed: what is kept of it is written down
  if (v === '' && (k === 'lat' || k === 'lon' || k === 'station' || k === 'river')) PLACE[k] = k === 'station' || k === 'river' ? '' : null;
  else if (k === 'lat') { if (!/^-?\d+(\.\d+)?$/.test(v) || Math.abs(n) > 90) return false; PLACE.lat = n; }
  else if (k === 'lon') { if (!/^-?\d+(\.\d+)?$/.test(v) || Math.abs(n) > 180) return false; PLACE.lon = n; }
  else if (k === 'station') { if (!/^[0-9A-Za-z]{5,10}$/.test(v)) return false; PLACE.station = v; }
  else if (k === 'river') { if (!/^[0-9]{8,15}$/.test(v)) return false; PLACE.river = v; }
  else return false;
  if (k === 'lat' || k === 'lon') setLabel('', quiet);
  resetAlmanac(); lastInfo = ''; if (!quiet) save(k, v); syncPanel(); return true;
}

function setLabel(v, quiet) { PLACE.label = unpackLabel(packLabel(v)); if (!quiet) save('place', packLabel(PLACE.label)); syncPanel(); }
function goTo(r) {                                        // r: what findPlace answers
  if (PLACE.start) setPlace('river', '');                  // the starting river belongs to the starting place
  setPlace('lat', r.lat); setPlace('lon', r.lon); setPlace('station', r.station || ''); setLabel(r.label); stationSaid = r.stationName ? 'Tides from ' + r.stationName + '.' : r.unasked ? 'The tide stations could not be looked up; press find again later.' : 'No tide station within 40 miles.'; syncPanel();
}
var stationSaid = '';

// settings panel (browser and the Mac app; the screen saver uses its Options sheet instead)
var panelEl = document.getElementById('panel'), gearEl = document.getElementById('gear'), pClock = document.getElementById('pClock');
function buttons(host, names, fn) {
  names.forEach(function (n) { var b = document.createElement('button'); b.textContent = n === 'mantas' ? 'rays' : n; b.dataset.v = n; b.onclick = function () { fn(n); }; host.appendChild(b); });
}
buttons(document.getElementById('pScene'), ORDER.filter(usable).concat(['cycle']), function (n) { setScene(n); });
document.getElementById('pClose').onclick = document.getElementById('pX').onclick = function () { togglePanel(false); };
buttons(document.getElementById('pTheme'), THEMES, function (n) { setTheme(n); });
buttons(document.getElementById('pShow'), LINES, function (n) { setShow(n); });
buttons(document.getElementById('pFps'), ['30', '60'], function (n) { setFps(n); });
pClock.oninput = function () { setClock(pClock.value); };
var pInfoS = document.getElementById('pInfoS'), pSpeed = document.getElementById('pSpeed');
pInfoS.oninput = function () { setInfoSize(pInfoS.value); }; pSpeed.oninput = function () { setSpeed(pSpeed.value); };
var pAct = document.getElementById('pAct'); pAct.oninput = function () { setActivity(pAct.value); };
buttons(document.getElementById('pBlocks'), ['clock', 'almanac'], function (n) { setBlockOn(n === 'clock' ? 'clock' : 'info'); });
buttons(document.getElementById('pLayout'), ['reset positions'], function () { resetLayout(); });
buttons(document.getElementById('pDim'), DIMS, function (n) { setDim(n); });
buttons(document.getElementById('pWorld'), ['real sun and moon'], function () { setWorld(); });
var pDimL = document.getElementById('pDimL'); pDimL.oninput = function () { setDimLevel(pDimL.value); };
var pFindEl = document.getElementById('p_find'), pWhere = document.getElementById('pWhere'), pOthers = document.getElementById('pOthers'), finding = 0;
function find() {
  var q = pFindEl.value.trim(), me = ++finding; if (!q) return; pOthers.textContent = ''; stationSaid = ''; pWhere.textContent = 'Looking\u2026';
  findPlace(q).then(function (r) {
    if (me !== finding) return; pFindEl.classList.toggle('bad', !!r.error); if (r.error) { pWhere.textContent = r.error; return; }
    pFindEl.value = ''; goTo(r); r.others.forEach(function (o) { var b = document.createElement('button'); b.textContent = 'or ' + o.label; b.onclick = function () { pFindEl.value = ''; pOthers.textContent = ''; pWhere.textContent = 'Looking\u2026'; var mine = ++finding; nearestStation(parseFloat(o.lat), parseFloat(o.lon)).then(function (s) { if (mine === finding) goTo({ label: o.label, lat: o.lat, lon: o.lon, station: s ? s.id : '', stationName: s ? s.name : '' }); }); }; pOthers.appendChild(b); });
  }).catch(function () { if (me === finding) pWhere.textContent = 'The lookup did not work. Try again in a moment.'; });
}
document.getElementById('pFind').onclick = find;
pFindEl.onkeydown = function (e) { e.stopPropagation(); if (e.key === 'Enter') find(); if (e.key === 'Escape') { pFindEl.blur(); togglePanel(false); } };
document.getElementById('pHand').onclick = function () { var r = document.getElementById('pByHand'); r.hidden = !r.hidden; this.classList.toggle('on', !r.hidden); };
['lat', 'lon', 'station', 'river'].forEach(function (k) {
  var el = document.getElementById('p_' + k);
  el.onchange = function () { el.classList.toggle('bad', !setPlace(k, el.value)); };
  el.onkeydown = function (e) { e.stopPropagation(); if (e.key === 'Enter') el.blur(); if (e.key === 'Escape') { el.blur(); togglePanel(false); } };
});
var bInfoB = document.getElementById('bInfoB'), bBright = document.getElementById('bBright'), bClock = document.getElementById('bClock'), bInfo = document.getElementById('bInfo');
var bClockB = document.getElementById('bClockB'); bClockB.oninput = function () { setClockBright(bClockB.value); };
bInfoB.oninput = function () { setInfoBright(bInfoB.value); }; bBright.oninput = function () { setBright(bBright.value); };
bClock.onclick = function () { setBlockOn('clock'); }; bInfo.onclick = function () { setBlockOn('info'); };
function syncPanel() {
  if (!panelEl) return;
  bClockB.value = clockBright; bClockB.disabled = !clockOn; bInfoB.value = infoBright; bBright.value = brightPct; bInfoB.disabled = !infoOn;
  bClock.textContent = (clockOn ? 'hide' : 'show') + ' clock'; bInfo.textContent = (infoOn ? 'hide' : 'show') + ' almanac';
  var want = mode === 'cycle' ? 'cycle' : (fadeTo || cur), i, bs = panelEl.querySelectorAll('#pScene button');
  for (i = 0; i < bs.length; i++) bs[i].classList.toggle('on', bs[i].dataset.v === want);
  bs = panelEl.querySelectorAll('#pTheme button');
  for (i = 0; i < bs.length; i++) bs[i].classList.toggle('on', bs[i].dataset.v === theme);
  bs = panelEl.querySelectorAll('#pFps button');
  for (i = 0; i < bs.length; i++) bs[i].classList.toggle('on', +bs[i].dataset.v === fpsCap);
  bs = panelEl.querySelectorAll('#pShow button');
  for (i = 0; i < bs.length; i++) bs[i].classList.toggle('on', !!show[bs[i].dataset.v]);
  pClock.value = clockPct; document.getElementById('pClockV').textContent = clockPct + '%';
  pInfoS.value = infoPct; document.getElementById('pInfoSV').textContent = infoPct + '%';
  pSpeed.value = speedPct; document.getElementById('pSpeedV').textContent = speedPct + '%';
  pAct.value = activityPct; document.getElementById('pActV').textContent = activityPct + '%';
  bs = panelEl.querySelectorAll('#pBlocks button');
  for (i = 0; i < bs.length; i++) bs[i].classList.toggle('on', bs[i].dataset.v === 'clock' ? clockOn : infoOn);
  bs = panelEl.querySelectorAll('#pDim button');
  for (i = 0; i < bs.length; i++) bs[i].classList.toggle('on', bs[i].dataset.v === dimMode);
  panelEl.querySelector('#pWorld button').classList.toggle('on', worldOn);
  pDimL.value = dimLevel; document.getElementById('pDimV').textContent = dimLevel + '%';
  document.getElementById('pWhere').textContent = PLACE.label || hasPlace() ? 'Now: ' + (PLACE.label || PLACE.lat + ', ' + PLACE.lon) + '. ' + (stationSaid || (PLACE.station ? 'Tide station ' + PLACE.station + '.' : '')) : '';
  ['lat', 'lon', 'station', 'river'].forEach(function (k) { var el = document.getElementById('p_' + k); if (document.activeElement !== el) { el.value = PLACE[k] === null ? '' : PLACE[k]; el.classList.remove('bad'); } });
}
function togglePanel(show) {
  if (PREVIEW) return false;
  var open = show === undefined ? panelEl.hidden : !!show; closeDetail();
  panelEl.hidden = !open; panelOpen = open; document.body.classList.toggle('panel-open', open); syncPanel();
  try { window.webkit.messageHandlers.driftglass.postMessage({ key: 'panel', value: open ? '1' : '0' }); } catch (e) {}
  return open;
}
// apply(): set a value without re-announcing it, for a host passing along a change made elsewhere
function apply(k, v) { if (k === 'scene') setScene(v, false, true); else if (k === 'theme') setTheme(v, true); else if (k === 'clock') setClock(v, true); else if (k === 'fps') setFps(v, true);
  else if (k === 'world') setWorld(v, true); else if (k === 'dim') setDim(v, true); else if (k === 'dimlevel') setDimLevel(v, true);
  else if (k === 'lat' || k === 'lon' || k === 'station' || k === 'river') setPlace(k, v, true);
  else if (k === 'place') setLabel(v, true);
  else if (k === 'activity') setActivity(v, true);
  else if (k === 'speed') setSpeed(v, true); else if (k === 'infosize') setInfoSize(v, true); else if (k === 'infobright') setInfoBright(v, true); else if (k === 'clockbright') setClockBright(v, true); else if (k === 'bright') setBright(v, true);
  else if (k === 'clockon') setBlockOn('clock', v, true); else if (k === 'infoon') setBlockOn('info', v, true);
  else if (k === 'clockpos') setBlockPos('clock', v, true); else if (k === 'infopos') setBlockPos('info', v, true);
  else if (k === 'show' || k === 'lines') { LINES.forEach(function (n) { setShow(n, String(v).split(',').indexOf(n) >= 0, true); }); } }
window.DRIFTGLASS = { _scenes: SCENES, setScene: setScene, nextScene: nextScene, setTheme: setTheme, nextTheme: nextTheme, setClock: setClock, clockStep: clockStep,
  togglePanel: togglePanel, showDetail: showDetail, closeDetail: closeDetail, apply: apply, setSpeed: setSpeed, speedStep: speedStep, setActivity: setActivity, setBlockOn: setBlockOn, setBlockPos: setBlockPos, setInfoSize: setInfoSize, setInfoBright: setInfoBright, setClockBright: setClockBright, setBright: setBright, resetLayout: resetLayout, setWorld: setWorld, setDim: setDim, setDimLevel: setDimLevel, setPlace: setPlace, findPlace: findPlace, show: showScene, setShow: setShow, setFps: setFps, scenes: ORDER.concat(['cycle', 'random']), themes: THEMES };

var c2 = null, last = 0, triedGL = !!gl, glLost = false, resizeTimer = 0;
function fallback2d() {                                  // no WebGL2: a plainer density-only rendering
  var d = g.getImageData(0, 0, S.width, S.height).data, cw = cwD / dpr, ch = chD / dpr, top = bloomLike(waterColors(1)[0]), bot = bloomLike(waterColors(1)[1]);
  c2.setTransform(dpr, 0, 0, dpr, 0, 0);
  var gr = c2.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, top); gr.addColorStop(1, bot); c2.fillStyle = gr; c2.fillRect(0, 0, W, H);
  c2.font = '600 ' + (ch * 0.82) + 'px Menlo, Monaco, Consolas, monospace'; c2.textBaseline = 'top';
  for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) {
    var i = ((y * 2) * S.width + x * 2) * 4, r = d[i], gg = d[i + 1], b = d[i + 2], m = Math.max(r, gg, b);
    if (m < 14) continue;
    var k = 255 / m * (0.34 + 0.66 * m / 255);
    c2.fillStyle = 'rgb(' + (r * k | 0) + ',' + (gg * k | 0) + ',' + (b * k | 0) + ')';
    c2.fillText(RAMP[Math.min(13, Math.round(Math.pow(m / 255, 0.78) * 13))], x * cw, y * ch);
  }
}
function bloomLike(a) { return 'rgb(' + (a[0] * 255 | 0) + ',' + (a[1] * 255 | 0) + ',' + (a[2] * 255 | 0) + ')'; }

function frame(ms) {
  requestAnimationFrame(frame);
  if (!cols || glLost) return;
  var dtReal = (ms - last) / 1000;
  if (dtReal < 1 / fpsCap - 0.004) return;
  last = ms;
  var dt = Math.min(dtReal, Math.max(0.05, 1.5 / fpsCap)), sdt = dt * speedPct / 100; T += sdt;   // sdt: scene time, scaled by the speed setting
  var now = new Date(), hr = now.getHours() + now.getMinutes() / 60;
  baseHue = 224 - 30 * Math.cos(2 * Math.PI * (hr - 14) / 24);          // cyan by mid-afternoon, violet at night

  if (mode === 'cycle' && !fadeTo) { cycleAt += dt; if (cycleAt > OPT.every * 60) { cycleAt = 0; nextScene(); } }
  if (fadeTo) { fade -= dt * 1.4; if (fade <= 0) { fade = 0; cur = fadeTo; fadeTo = null; if (wantRows() !== laidRows) layout(); else SCENES[cur].init(); announce(); } }
  else if (fade < 1) fade = Math.min(1, fade + dt * 0.9);
  var sc = SCENES[cur];

  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, S.width, S.height);
  g.setTransform(S.width / W, 0, 0, S.height / H, 0, 0);
  sc.front = false;
  sc.draw(g, sdt, T);
  drawHud(now);
  var env = sky(now); dimNow += (dimTarget(now) - dimNow) * Math.min(1, dt * 0.4);
  if (!gl) { if (sc.front) { g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(S3, 0, 0); } if (hudOn) { g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(S2, 0, 0); } fallback2d(); return; }

  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texS);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, S);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, S.width, S.height);
  gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.DEPTH_TEST); gl.useProgram(pBlit.p); gl.uniform1i(pBlit.u.uTex, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
  if (sc.gl3d) { gl.enable(gl.DEPTH_TEST); sc.gl3d(sdt, T); gl.disable(gl.DEPTH_TEST); }
  if (sc.front) {                                         // fish that are nearer than the animal
    gl.bindTexture(gl.TEXTURE_2D, texG);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, S3); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(pBlit.p); gl.uniform1i(pBlit.u.uTex, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND);
  }
  if (hudOn) {                                            // the clock layer, over everything including the shark
    gl.bindTexture(gl.TEXTURE_2D, texH);
    if (hudDirty) { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, S2); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); hudDirty = false; }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(pBlit.p); gl.uniform1i(pBlit.u.uTex, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND);
  }
  gl.bindTexture(gl.TEXTURE_2D, texF); gl.generateMipmap(gl.TEXTURE_2D);
  var rayCol = hslRgb(theme === 'ocean' ? 195 : baseHue - 25, 0.7, 0.62), wc = waterColors(env.day), rays = sc.rays * env.rays;
  gl.bindFramebuffer(gl.FRAMEBUFFER, fboC); gl.viewport(0, 0, cols, rows);            // pass 1: one fragment per character
  var P1 = pCell; gl.useProgram(P1.p);
  gl.uniform1i(P1.u.uScene, 0); gl.uniform2f(P1.u.uGrid, cols, rows); gl.uniform1f(P1.u.uT, T); gl.uniform1f(P1.u.uRays, rays); gl.uniform1f(P1.u.uSlant, env.slant);
  gl.uniform3fv(P1.u.uRayCol, rayCol); gl.uniform1iv(P1.u.uRamp, sc.ramp || RAMP_CODES);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fboB); gl.viewport(0, 0, cols * 2, rows * 2);    // pass 2: water, glow and shafts, small
  var P2 = pBack; gl.useProgram(P2.p);
  gl.uniform1i(P2.u.uScene, 0); gl.uniform2f(P2.u.uGrid, cols, rows); gl.uniform2f(P2.u.uBackRes, cols * 2, rows * 2);
  gl.uniform1f(P2.u.uT, T); gl.uniform1f(P2.u.uRays, rays); gl.uniform1f(P2.u.uSlant, env.slant); gl.uniform3fv(P2.u.uRayCol, rayCol);
  gl.uniform3fv(P2.u.uTop, wc[0]); gl.uniform3fv(P2.u.uBot, wc[1]);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height);   // pass 3: stamp glyphs
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texA);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texC);
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, texB); gl.activeTexture(gl.TEXTURE0);
  var A = pAscii; gl.useProgram(A.p);
  gl.uniform1i(A.u.uAtlas, 1); gl.uniform1i(A.u.uCells, 2); gl.uniform1i(A.u.uBack, 3);
  gl.uniform2f(A.u.uRes, cv.width, cv.height); gl.uniform2f(A.u.uCell, cwD, chD); gl.uniform2f(A.u.uGrid, cols, rows);
  gl.uniform1f(A.u.uFade, smooth(fade)); gl.uniform1f(A.u.uDim, dimNow);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

if (gl) { try { glInit(); } catch (e) { console.error(e); gl = null; } }
cur = resolve(Q.get('scene') || '') || resolve(HOSTSET.scene || window.DRIFTGLASS_SCENE || '') || resolve(stored() || '') || 'bloom';
setTheme(theme, true);
if (!usable(cur)) cur = 'bloom';
window.addEventListener('resize', function () { clearTimeout(resizeTimer); resizeTimer = setTimeout(layout, 160); });
cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); glLost = true; });
cv.addEventListener('webglcontextrestored', function () {       // after sleep or a GPU reset: rebuild everything GL owns
  try { glInit(); swimProg = null; hudKey = ''; glLost = false; layout(); } catch (err) { console.error(err); }
});
layout(); announce();
requestAnimationFrame(frame);

// The mouse brings up the controls: the bar along the bottom, the settings button, and outlines round the clock and almanac for moving them.
var bridge = null; try { bridge = HOSTED && window.webkit.messageHandlers.driftglass || null; } catch (e) {}      // the Mac app has this; the screen saver, which takes no mouse, does not
if (!HOSTED || bridge) {
  handy = true;
  var idle, sleep = function () { awake = false; document.body.classList.add('idle'); if (bridge) bridge.postMessage({ key: 'awake', value: '0' }); };
  var wake = function () { if (!awake) { awake = true; document.body.classList.remove('idle'); if (bridge) bridge.postMessage({ key: 'awake', value: '1' }); } clearTimeout(idle); idle = setTimeout(sleep, 3000); };
  // The bar comes up over the clock, the almanac or the bottom edge, and goes a moment after the mouse has left them.
  function stand() {                                      // in the middle, unless the clock or the almanac is down there: then in the clear space beside it
    var bar = document.getElementById('bar'), w = bar.offsetWidth, ww = window.innerWidth, l = (ww - w) / 2, top = window.innerHeight - 14 - bar.offsetHeight - 10;
    var low = ['clock', 'info'].map(function (k) { return boxes[k]; }).filter(function (b) { return b && b[1] + b[3] + 14 > top; }), hits = function (x) { return low.some(function (b) { return x < b[0] + b[2] + 18 && x + w > b[0] - 18; }); };
    if (hits(l)) { var tries = [14, ww - w - 14].filter(function (x) { return x >= 0 && !hits(x); }); if (tries.length) l = tries[0]; }
    bar.style.left = l + 'px'; bar.style.transform = 'none';
  }
  var away = 0, near = function (e) {
    var over = e.clientY > window.innerHeight - 64 || ['clock', 'info'].some(function (k) { var b = boxes[k]; return b && e.clientX > b[0] - 10 && e.clientX < b[0] + b[2] + 10 && e.clientY > b[1] - 10 && e.clientY < b[1] + b[3] + 10; });
    if (over && !document.body.classList.contains('near')) stand();
    if (over) { clearTimeout(away); away = setTimeout(leave, 3000); document.body.classList.add('near'); }
  }, leave = function () { if (document.querySelector('#bar:hover')) { away = setTimeout(leave, 1500); return; } document.body.classList.remove('near'); };
  ['mousemove', 'pointermove', 'pointerdown'].forEach(function (n) { window.addEventListener(n, function (e) { wake(); near(e); }); }); document.getElementById('bar').hidden = false;
  gearEl.hidden = false; gearEl.onclick = function () { togglePanel(); };
}
if (bridge) document.body.classList.add('idle'); else if (!HOSTED) wake();
setInfoBright(infoBright, true);
if (!HOSTED) {                                           // plain browser: F full screen, S next scene, 1-6 pick
  var fsToggle = function () { if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen(); };
  window.addEventListener('dblclick', function (e) { if (!e.target.closest || !e.target.closest('#panel, #gear, #bar, #modal, .drag')) fsToggle(); });
  var swipe = null;                                        // a phone has no keys: a swipe across the water changes the scene
  window.addEventListener('pointerdown', function (e) { swipe = e.pointerType === 'touch' && e.isPrimary && !e.target.closest('#panel, #gear, #bar, #modal, #credit, .drag') ? { x: e.clientX, y: e.clientY, t: Date.now() } : null; });
  window.addEventListener('pointerup', function (e) {
    if (!swipe || !e.isPrimary) return; var dx = e.clientX - swipe.x, dy = e.clientY - swipe.y, quick = Date.now() - swipe.t < 900; swipe = null;
    if (quick && Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) nextScene(dx > 0);
  });
  window.addEventListener('pointercancel', function () { swipe = null; });
  if (window.matchMedia && matchMedia('(pointer: coarse)').matches) setTimeout(function () { noteEl.textContent = 'SWIPE FOR ANOTHER SCENE'; noteEl.style.opacity = 0.7; setTimeout(function () { noteEl.style.opacity = 0; }, 4500); }, 4500);
  window.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || (e.target && e.target.tagName === 'INPUT' && e.target.type === 'text')) return;       // leave the browser's own shortcuts alone
    if (e.key === 'f' || e.key === 'F') fsToggle();
    else if (e.key === 's' || e.key === 'S') nextScene();
    else if (e.key === 'c' || e.key === 'C') setScene('cycle');
    else if (e.key === 'o' || e.key === 'O') togglePanel();
    else if (e.key === 'Escape') togglePanel(false);
    else if (e.key === 'a' || e.key === 'A') setBlockOn('info');
    else if (e.key === 't' || e.key === 'T') nextTheme();
    else if (e.key === '+' || e.key === '=') clockStep(10);
    else if (e.key === '-' || e.key === '_') clockStep(-10);
    else if (e.key === ']') speedStep(10); else if (e.key === '[') speedStep(-10);
    else if (e.key >= '1' && e.key <= '9') setScene(e.key);
  });
} else { if (!bridge) document.body.classList.add('idle'); document.getElementById('credit').style.pointerEvents = 'none'; }
})();
</script>
</body>
</html>
