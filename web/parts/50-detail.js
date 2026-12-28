// ================= more about the moon, more about the river: a pop-up from the almanac =================
var detail = { kind: '', shut: 0, river: null, range: '7', tide: null, span: '2' };
var MARIA = [[33, -16, 19, 0.5], [28, 17, 12, 0.6], [8, 31, 15, 0.62], [17, 59, 7.5, 0.62], [-7, 51, 12, 0.5], [-15, 35, 6.5, 0.5], [-21, -17, 11, 0.45], [-24, -39, 7, 0.6], [20, -58, 17, 0.5], [2, -48, 15, 0.45], [56, -10, 9, 0.3], [57, 20, 9, 0.3], [13, 4, 6, 0.4], [-10, -23, 8, 0.4]];
var RAYS = [[-43, -11, 5], [10, -20, 4], [8, -38, 3], [24, -47, 3], [-9, 61, 3]];                    // Tycho, Copernicus, Kepler, Aristarchus, Langrenus
function tag(name, cls, text) { var e = document.createElement(name); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
function fact(host, name, parts) { var r = tag('div', 'f'); r.appendChild(tag('span', 'l', name)); r.appendChild(words(box(), parts)); host.appendChild(r); return r; }
function dayName(d, now) { var a = new Date(now.getFullYear(), now.getMonth(), now.getDate()), n = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - a) / 86400000); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : dm(d); }
function round3(n) { return n >= 1e5 ? Math.round(n / 1000) * 1000 : n >= 100 ? Math.round(n) : +n.toPrecision(2); }
function comma(n) { return n.toLocaleString('en-US'); }
function flowText(q) { return q >= 10 ? comma(Math.round(q)) : q.toFixed(1); }

// ----- the moon, in text: a ball lit from where the sun is, with its real dark seas in their places
function moonText(elong, size) {
  var cv2 = document.createElement('canvas'), k = Math.min(2, window.devicePixelRatio || 1), cw = 4.5, ch = 9, nx = Math.floor(size / cw), ny = Math.floor(size / ch), c = cv2.getContext('2d'), RMP = ' .:-=+*oxX#%&@';
  cv2.width = size * k; cv2.height = size * k; cv2.style.width = cv2.style.height = size + 'px'; cv2.setAttribute('role', 'img'); c.scale(k, k);
  c.font = '600 8.6px Menlo, "SF Mono", Monaco, Consolas, "DejaVu Sans Mono", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
  var E = elong * RAD, lx = Math.sin(E), lz = -Math.cos(E), south = PLACE.lat !== null && PLACE.lat < 0 ? -1 : 1;
  var seas = MARIA.map(function (m) { var a = m[0] * RAD, o = m[1] * RAD; return [Math.cos(a) * Math.sin(o), Math.sin(a), Math.cos(a) * Math.cos(o), m[2] * RAD, m[3]]; });
  var rays = RAYS.map(function (m) { var a = m[0] * RAD, o = m[1] * RAD; return [Math.cos(a) * Math.sin(o), Math.sin(a), Math.cos(a) * Math.cos(o), m[2] * RAD]; });
  for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) {
    var x = ((i + 0.5) / nx * 2 - 1) * 1.02 * south, y = -((j + 0.5) / ny * 2 - 1) * 1.02 * south, r2 = x * x + y * y; if (r2 > 1) continue;
    var z = Math.sqrt(1 - r2), sun = x * lx + z * lz, al = 0.92 - 0.1 * r2, q, d, s;
    for (q = 0; q < seas.length; q++) { s = seas[q]; d = Math.acos(clamp(x * s[0] + y * s[1] + z * s[2], -1, 1)) / s[3]; al *= 1 - s[4] * (1 - ss(0.75, 1.15, d + 0.12 * Math.sin(x * 23 + y * 31 + q))); }
    for (q = 0; q < rays.length; q++) { s = rays[q]; d = Math.acos(clamp(x * s[0] + y * s[1] + z * s[2], -1, 1)); al = Math.min(1.05, al + 0.5 * (1 - ss(0, s[3], d)) + 0.1 * (1 - ss(s[3], s[3] * 5, d))); }
    al *= 0.93 + 0.14 * hash(i * 1.7 + j * 9.1);
    var l = al * Math.pow(Math.max(0, sun), 0.42) + 0.075 * al * (1 - Math.max(0, sun)) * (0.4 + 0.6 * (1 + Math.cos(E)) / 2);      // the dark part, by light reflected from the earth
    var g2x = RMP.charAt(Math.min(13, Math.round(Math.pow(l, 0.8) * 13))); if (g2x === ' ') g2x = '.';
    c.fillStyle = 'rgba(' + Math.round(mix(120, 236, l)) + ',' + Math.round(mix(138, 238, l)) + ',' + Math.round(mix(178, 236, l)) + ',' + Math.min(1, 0.3 + l).toFixed(2) + ')'; c.fillText(g2x, (i + 0.5) * cw, (j + 0.5) * ch);
  }
  return cv2;
}
function moonPhasesAhead(now, count) {                    // the coming quarters, to the nearest few minutes
  var t = now.getTime(), hr = 3600000, prev = moonState(now).elong, out = [];
  for (var i = 1; i < 45 * 24 && out.length < count; i++) {
    var e = moonState(new Date(t + i * hr)).elong, e2 = e < prev - 180 ? e + 360 : e, mark = (Math.floor(prev / 90) + 1) * 90;
    if (e2 >= mark && prev < mark) out.push({ q: mark / 90 % 4, t: new Date(t + (i - 1 + (mark - prev) / (e2 - prev)) * hr) });
    prev = e;
  }
  return out;
}
function moonPassage(now) {                               // the pass it is on, or the next: rise, highest, set, each with its bearing
  var t = now.getTime(), st = 300000, h0 = -0.583, up = moonState(now).alt > h0, i, a, s, o = { up: up };
  if (up) for (i = 0; i > -290; i--) { s = moonState(new Date(t + i * st)); if (s.alt < h0) { o.rise = [new Date(t + (i + 1) * st), s.az]; break; } }
  else for (i = 1; i < 400; i++) { s = moonState(new Date(t + i * st)); if (s.alt > h0) { o.rise = [new Date(t + i * st), s.az]; break; } }
  if (!o.rise) return o;
  for (i = 1, a = -9; i < 290; i++) { var w = new Date(o.rise[0].getTime() + i * st); s = moonState(w); if (s.alt > a) { a = s.alt; o.top = [w, s.az, s.alt]; } if (s.alt < h0) { o.set = [w, s.az]; break; } }
  return o;
}
var FULLS = ['Wolf', 'Snow', 'Worm', 'Pink', 'Flower', 'Strawberry', 'Buck', 'Sturgeon', 'Corn', 'Hunter\u2019s', 'Beaver', 'Cold'];
function fullName(d) {                                    // the Harvest Moon is the full moon nearest the September equinox, and the Hunter's the one after
  var eq = new Date(d.getFullYear(), 8, 22, 18).getTime(), off = (d.getTime() - eq) / 86400000;
  if (Math.abs(off) <= 14.77) return 'Harvest'; if (off > 14.77 && off <= 44.3) return 'Hunter\u2019s'; return FULLS[d.getMonth()];
}
function moonDetail(body, now) {
  var m = moonState(now), lit = (1 - Math.cos(m.elong * RAD)) / 2, top = tag('div', 'mtop'), side = tag('div', 'side'), Q = ['new moon', 'first quarter', 'full moon', 'last quarter'], ahead = moonPhasesAhead(now, 5), i;
  top.appendChild(moonText(m.elong, 288)); top.appendChild(side); body.appendChild(top);
  side.appendChild(tag('div', 'big', PHASES[Math.floor(m.elong / 45 + 0.5) % 8]));
  fact(side, 'lit', ['*' + Math.round(lit * 100) + '%', '- and ' + (m.elong < 180 ? 'growing' : 'shrinking')]);
  fact(side, 'age', ['*' + (m.elong / 360 * 29.53).toFixed(0) + ' days', '- since new']);
  var mi = m.dist * 3958.76, rel = (60.27 / m.dist - 1) * 100; fact(side, 'distance', ['*' + comma(Math.round(mi / 100) * 100) + ' miles', Math.abs(rel) < 1.5 ? '- · about average' : '- · looks ' + Math.abs(rel).toFixed(0) + '% ' + (rel > 0 ? 'larger' : 'smaller') + ' than average']);
  if (hasPlace()) {
    var p = moonPassage(now); fact(side, 'now', p.up ? ['*' + Math.round(m.alt) + '° up', '- in the ', compass(m.az)] : ['-below the horizon']);
    if (p.rise) fact(side, p.up ? 'rose' : 'rises', ['*' + clockText(p.rise[0]), '- ' + dayName(p.rise[0], now) + ', in the ', compass(p.rise[1])]);
    if (p.top) fact(side, 'highest', ['*' + clockText(p.top[0]), '- · ', Math.round(p.top[2]) + '°', '- up in the ', compass(p.top[1])]);
    if (p.set) fact(side, 'sets', ['*' + clockText(p.set[0]), '- ' + dayName(p.set[0], now) + ', in the ', compass(p.set[1])]);
  } else fact(side, 'place', ['-add a location in settings for rise and set']);
  var next = tag('div', 'cards'); body.appendChild(tag('h3', '', 'coming up')); body.appendChild(next);
  ahead.slice(0, 4).forEach(function (a) {
    var c = tag('div', 'card'), d = moonDisc([0, 0.5, 1, 0.5][a.q], a.q === 3); d.style.width = d.style.height = '34px'; c.appendChild(d); c.appendChild(tag('div', 'hi', a.q === 2 ? fullName(a.t) + ' Moon' : Q[a.q])); c.appendChild(tag('div', 'lo', DAYS[a.t.getDay()].charAt(0) + DAYS[a.t.getDay()].slice(1, 3).toLowerCase() + ' ' + dm(a.t) + ', ' + clockText(a.t))); next.appendChild(c);
  });
  body.appendChild(tag('h3', '', 'the next four weeks')); var g = tag('div', 'nights'); body.appendChild(g);
  for (i = 0; i < 28; i++) {
    var n = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, 21), e = moonState(n).elong, c2x = tag('div', i ? '' : 'on'), ds = moonDisc((1 - Math.cos(e * RAD)) / 2, e >= 180); ds.style.width = ds.style.height = '26px';
    c2x.title = dm(n) + ': ' + Math.round((1 - Math.cos(e * RAD)) * 50) + '% lit'; c2x.appendChild(ds); c2x.appendChild(tag('span', '', n.getDate() === 1 || !i ? dm(n) : String(n.getDate()))); g.appendChild(c2x);
  }
  body.appendChild(tag('p', 'fine', 'Tides run largest around the new and full moon, and smallest around the quarters. Worked out on this computer; rise and set are good to a few minutes, phases to about ten.'));
}

// ----- the river
function fetchRiver(redraw) {
  var id = PLACE.river, r = detail.river; if (r && r.id === id && Date.now() - r.at < 15 * 60000) return;
  r = detail.river = { id: id, at: Date.now(), week: null, year: null, median: null, spread: null, info: null, left: 5 };
  var B = 'https://api.waterdata.usgs.gov/', site = 'monitoring_location_id=USGS-' + encodeURIComponent(id), o = B + 'ogcapi/v1/collections/', st = B + 'statistics/v0/observationNormals?' + site + '&parameter_code=00060';
  function rows(j) { return j && Array.isArray(j.features) ? j.features.map(function (f) { return (f && f.properties) || {}; }) : []; }
  function series(j, noon) { return rows(j).map(function (p) { return { t: new Date(noon ? String(p.time).slice(0, 10) + 'T12:00:00' : String(p.time)).getTime(), v: parseFloat(p.value) }; }).filter(function (p) { return isNum(p.t) && Math.abs(p.t - Date.now()) < 400 * 86400000 && isNum(p.v) && p.v >= 0 && p.v < 5e6; }).sort(function (a, b) { return a.t - b.t; }); }
  function normals(j) { var p = rows(j)[0], d = p && Array.isArray(p.data) && p.data.filter(function (q) { return q && q.parent_statistic_id === '00003'; })[0]; return d && Array.isArray(d.values) ? d.values.slice(0, 4000) : []; }
  function got(f) { return function (j) { try { f(j); } catch (e) {} if (detail.river === r) redraw(); }; }
  getJSON(o + 'continuous/items?f=json&skipGeometry=true&parameter_code=00060&time=P7D&limit=1000&properties=time,value&' + site, got(function (j) { r.week = series(j); }));
  getJSON(o + 'daily/items?f=json&skipGeometry=true&parameter_code=00060&statistic_id=00003&time=P366D&limit=400&properties=time,value&' + site, got(function (j) { r.year = series(j, true); }));
  getJSON(o + 'monitoring-locations/items?f=json&skipGeometry=true&id=USGS-' + encodeURIComponent(id), got(function (j) { var p = rows(j)[0] || {}; r.info = { name: String(p.monitoring_location_name || '').slice(0, 80), area: parseFloat(p.drainage_area) }; }));
  getJSON(st + '&computation_type=median&start_date=01-01&end_date=12-31&page_size=1000', got(function (j) { var m = {}; normals(j).forEach(function (v) { var x = parseFloat(v.value); if (v.time_of_year_type === 'day_of_year' && /^\d\d-\d\d$/.test(v.time_of_year) && isNum(x)) m[v.time_of_year] = x; }); r.median = m; }));
  var d = new Date(), key = pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  getJSON(st + '&start_date=' + key + '&end_date=' + key, got(function (j) {
    var s = { p: [], n: 0 }; normals(j).forEach(function (v) { var x = parseFloat(v.value); if (v.time_of_year !== key) return;
      s.n = Math.max(s.n, v.sample_count | 0); if (v.computation === 'percentile' && Array.isArray(v.values) && Array.isArray(v.percentiles)) v.values.forEach(function (q, i) { var a = parseFloat(v.percentiles[i]), b = parseFloat(q); if (isNum(a) && isNum(b)) s.p.push([a, b]); });
      else if (isNum(x)) { if (v.computation === 'minimum') s.p.push([0, x]); if (v.computation === 'maximum') s.p.push([100, x]); if (v.computation === 'median') { s.med = x; s.p.push([50, x]); } } });
    s.p.sort(function (a, b) { return a[0] - b[0]; }); r.spread = s; }));
  setTimeout(function () { if (detail.river === r) { r.late = true; redraw(); } }, 15500);
}
function medianOn(r, t) { var d = new Date(t); return r.median ? r.median[pad2(d.getMonth() + 1) + '-' + pad2(d.getDate())] : undefined; }
function flowChart(r, range, out) {
  var w = 640, h = 230, L = 46, base = h - 24, now = Date.now(), v = range === '7' ? r.week : r.year, k = [], i, mx = 10; if (range === '30' && v) v = v.filter(function (p) { return p.t > now - 31 * 86400000; });
  if (!v || v.length < 2) return null;
  if (range !== '7' && r.week && r.week.length) v = v.concat([r.week[r.week.length - 1]]).filter(function (p, n, a) { return !n || p.t > a[n - 1].t; });
  var t0 = v[0].t, t1 = v[v.length - 1].t, med = []; if (r.median) for (var t = t0; t <= t1 + 1; t += range === '1y' ? 86400000 : 43200000) { var q = medianOn(r, t); if (q !== undefined) med.push({ t: t, v: q }); }
  v.concat(med).forEach(function (p) { mx = Math.max(mx, p.v); }); mx *= 1.08;
  function X(t) { return L + (t - t0) / Math.max(1, t1 - t0) * (w - L - 8); } function Y(q) { return base - Math.sqrt(q / mx) * (base - 12); }
  function path(a) { return a.map(function (p, n) { return (n ? 'L' : 'M') + X(p.t).toFixed(1) + ',' + Y(p.v).toFixed(1); }).join(''); }
  var lastY = base; [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000].forEach(function (g) { if (g > mx || lastY - Y(g) < 24) return; lastY = Y(g); k.push(hline(L, w - 8, lastY.toFixed(1), 'rgba(205,225,255,.1)', 1)); k.push(label(L - 7, lastY + 3.5, 'end', 10, '', comma(g))); });
  k.push(hline(L, w - 8, base, 'rgba(205,225,255,.3)', 1)); k.push(label(L - 7, base + 3.5, 'end', 10, '', '0'));
  var d = new Date(t0); d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1); if (range === '1y') d = new Date(d.getFullYear(), d.getMonth() + (d.getDate() === 1 ? 0 : 1), 1);
  while (d.getTime() < t1) { var xx = X(d.getTime()); if (xx < w - 24) { k.push(el('line', { x1: xx, x2: xx, y1: base, y2: base + 4, stroke: 'rgba(205,225,255,.3)' })); k.push(label(xx, base + 16, 'middle', 10, '', range === '1y' ? dm(d).slice(2) : range === '7' ? DAYS[d.getDay()].charAt(0) + DAYS[d.getDay()].slice(1, 3).toLowerCase() + ' ' + d.getDate() : dm(d))); }
    d = range === '1y' ? new Date(d.getFullYear(), d.getMonth() + 1, 1) : new Date(d.getFullYear(), d.getMonth(), d.getDate() + (range === '30' ? 5 : 1)); }
  if (med.length > 1) k.push(el('path', { d: path(med), fill: 'none', stroke: INK.day, 'stroke-width': 1.2, 'stroke-dasharray': '3 4', opacity: 0.75 }));
  k.push(el('path', { d: path(v) + 'L' + X(t1).toFixed(1) + ',' + base + 'L' + L + ',' + base + 'Z', fill: INK.river, opacity: 0.17 })); k.push(el('path', { d: path(v), fill: 'none', stroke: INK.river, 'stroke-width': 1.8, 'stroke-linejoin': 'round' }));
  var line = el('line', { y1: 8, y2: base, stroke: 'rgba(235,245,255,.35)' }), dot = el('circle', { r: 4, fill: INK.hi }); k.push(line); k.push(dot);
  var s = el('svg', { viewBox: '0 0 ' + w + ' ' + h, 'class': 'chart' }, k), rest = v[v.length - 1];
  function mark(p, idle) { var x = X(p.t).toFixed(1), a = new Date(p.t), mdn = medianOn(r, p.t); line.setAttribute('x1', x); line.setAttribute('x2', x); dot.setAttribute('cx', x); dot.setAttribute('cy', Y(p.v).toFixed(1));
    out.textContent = ''; words(out, ['*' + flowText(p.v) + ' cfs', '- · ' + (idle ? 'latest' : dm(a) + (range === '7' ? ', ' + clockText(a) : range === '1y' ? ' ' + a.getFullYear() : ', daily average'))].concat(mdn !== undefined ? ['- · typical ', flowText(mdn)] : [])); }
  s.addEventListener('pointermove', function (e) { var b = s.getBoundingClientRect(), tt = t0 + ((e.clientX - b.left) / b.width * w - L) / (w - L - 8) * (t1 - t0), best = v[0]; for (var n = 1; n < v.length; n++) if (Math.abs(v[n].t - tt) < Math.abs(best.t - tt)) best = v[n]; mark(best, best === rest); });
  s.addEventListener('pointerleave', function () { mark(rest, true); }); mark(rest, true); return s;
}
function riverDetail(body, now) {
  var r = detail.river, wk = r.week || [], cur1 = wk.length ? wk[wk.length - 1] : almanac.riverLast && almanac.riverLast.flow !== undefined ? { t: almanac.riverLast.t, v: almanac.riverLast.flow } : null, yr = r.year || [];
  function at(t) { var b = null; for (var i = 0; i < wk.length; i++) if (Math.abs(wk[i].t - t) < 40 * 60000 && (!b || Math.abs(wk[i].t - t) < Math.abs(b.t - t))) b = wk[i]; return b; }
  var top = tag('div', 'rtop'), a = tag('div', ''), b = tag('div', ''); top.appendChild(a); top.appendChild(b); body.appendChild(top);
  if (cur1) {
    var h3 = at(cur1.t - 3 * 3600000), d24 = at(cur1.t - 86400000), ch = h3 ? (cur1.v - h3.v) / Math.max(1, h3.v) : 0, big = tag('div', 'big', cur1.v < 0.05 ? 'dry' : flowText(cur1.v)); if (cur1.v >= 0.05) big.appendChild(tag('small', '', ' cubic feet a second' + (h3 ? ch > 0.04 ? ', rising' : ch < -0.04 ? ', falling' : ', steady' : ''))); a.appendChild(big);
    if (cur1.v >= 0.5) { var pool = 88300 / cur1.v / 60; a.appendChild(tag('div', 'lo', 'about ' + comma(round3(cur1.v * 7.4805)) + ' gallons a second, or an Olympic pool every ' + (pool < 1.5 ? Math.round(pool * 60) + ' seconds' : pool < 90 ? Math.round(pool) + ' minutes' : (pool / 60).toFixed(0) + ' hours'))); }
    if (d24) fact(b, '24 h ago', ['*' + flowText(d24.v), '- cfs']);
    if (almanac.riverLast && almanac.riverLast.ft !== undefined) fact(b, 'height', ['*' + almanac.riverLast.ft.toFixed(2) + ' ft', '- on the gauge']);
    var sp = r.spread; if (sp && sp.med !== undefined) {
      fact(b, 'typical', ['*' + flowText(sp.med), '- cfs on ' + dm(now)]);
      if (sp.p.length > 2 && sp.n > 9) { var pc = 0; for (var i = 1; i < sp.p.length; i++) if (cur1.v >= sp.p[i][1]) pc = sp.p[i][0]; else { if (cur1.v > sp.p[i - 1][1]) pc = mix(sp.p[i - 1][0], sp.p[i][0], (cur1.v - sp.p[i - 1][1]) / (sp.p[i][1] - sp.p[i - 1][1])); break; }
        fact(b, 'ranks', pc >= 100 ? ['*the highest', '- for this date in ' + sp.n + ' years'] : ['-above ', '*' + Math.round(pc) + '%', '- of ' + sp.n + ' years']); }
    }
  }
  var bar2 = tag('div', 'tabs'), read = tag('div', 'read'), hold = tag('div', 'hold'); [['7', '7 days'], ['30', '30 days'], ['1y', '12 months']].forEach(function (z) { var t = tag('button', detail.range === z[0] ? 'on' : '', z[1]); t.onclick = function () { detail.range = z[0]; showDetail('river', true); }; bar2.appendChild(t); });
  bar2.appendChild(read); body.appendChild(bar2); body.appendChild(hold); var g = flowChart(r, detail.range, read);
  if (g) hold.appendChild(g); else hold.appendChild(tag('p', 'fine', (detail.range === '7' ? r.week : r.year) ? 'No readings for this period.' : r.late ? 'The river service could not be reached. Close this and try again in a little while.' : 'Fetching the readings\u2026'));
  if (g) { var key = tag('p', 'fine', ''); words(key, [r.median ? '-Solid: measured. Dashed: typical for the date. The scale is stretched at the bottom so low flows still show.' : '-The scale is stretched at the bottom so low flows still show.']); body.appendChild(key); }
  if (yr.length > 300) {
    var hiD = yr[0], dry = 0, lastDry = null; yr.forEach(function (p) { if (p.v > hiD.v) hiD = p; if (p.v < 0.05) { dry++; lastDry = p; } });
    var f = tag('div', 'facts'); body.appendChild(f); fact(f, 'past year', ['-highest daily average ', '*' + flowText(hiD.v) + ' cfs', '- on ' + dm(new Date(hiD.t)) + ' ' + new Date(hiD.t).getFullYear()]);
    if (dry) fact(f, 'dry days', ['*' + dry, '- of the past ' + yr.length + (lastDry && lastDry !== yr[yr.length - 1] ? '; flowing since ' + dm(new Date(lastDry.t + 86400000)) : '')]);
    if (r.info && isNum(r.info.area)) fact(f, 'drains', ['*' + comma(Math.round(r.info.area)) + ' square miles']);
  }
  body.appendChild(tag('p', 'fine', 'US Geological Survey gauge ' + PLACE.river + (r.info && r.info.name ? ', ' + r.info.name : '') + (cur1 ? '. Last reading ' + dayName(new Date(cur1.t), now) + ' at ' + clockText(new Date(cur1.t)) : '') + '. Recent readings are provisional. Gauge height is measured from the gauge\u2019s own zero, not the river bed.'));
}

// ----- the tide
function fetchTide(redraw) {
  var id = PLACE.station, r = detail.tide; if (r && r.id === id && Date.now() - r.at < (r.p ? 6 * 3600000 : 60000)) return;
  r = detail.tide = { id: id, at: Date.now(), p: null, name: '', now: null };
  var B = 'https://api.tidesandcurrents.noaa.gov/', q = 'api/prod/datagetter?application=Driftglass&datum=MLLW&time_zone=gmt&units=english&format=json&station=' + encodeURIComponent(id), y = new Date(Date.now() - 2 * 86400000);
  function got(f) { return function (j) { try { f(j); } catch (e) {} if (detail.tide === r) redraw(); }; }
  getJSON(B + q + '&product=predictions&interval=hilo&begin_date=' + ymd(y) + '&range=' + 34 * 24, got(function (j) {
    var p = j.predictions.slice(0, 200).map(function (v) { return { t: new Date(String(v.t).replace(' ', 'T') + 'Z').getTime(), v: parseFloat(v.v), hi: v.type === 'H' }; });
    if (p.length > 8 && p.every(function (v) { return isNum(v.t) && isNum(v.v) && Math.abs(v.v) < 100; })) r.p = p; }));
  getJSON(B + 'mdapi/prod/webapi/stations/' + encodeURIComponent(id) + '.json', got(function (j) { var n = String(j.stations[0].name || '').slice(0, 60); r.name = titled(n); }));
  getJSON(B + q + '&product=water_level&date=latest', got(function (j) { var v = parseFloat(j.data[0].v), t = new Date(String(j.data[0].t).replace(' ', 'T') + 'Z').getTime(); if (isNum(v) && Math.abs(v) < 100 && Math.abs(Date.now() - t) < 2 * 3600000) r.now = { t: t, v: v }; }));
  setTimeout(function () { if (detail.tide === r) { r.late = true; redraw(); } }, 15500);
}
function heightAt(p, t) { for (var i = 0; i < p.length - 1; i++) if (t >= p[i].t && t <= p[i + 1].t) return p[i].v + (p[i + 1].v - p[i].v) * (1 - Math.cos(Math.PI * (t - p[i].t) / (p[i + 1].t - p[i].t))) / 2; return null; }
function weekday(d) { var n = DAYS[d.getDay()]; return n.charAt(0) + n.slice(1, 3).toLowerCase(); }
function ft(v) { return (Math.abs(v) < 0.05 ? 0 : v).toFixed(1).replace('-', '\u2212') + ' ft'; }
function tideBig(p, span, now, out) {
  var w = 640, h = 230, L = 34, base = h - 24, HR = 3600000, n = +now, t0 = n - (span === '2' ? 6 : 12) * HR, t1 = Math.min(p[p.length - 1].t, n + (span === '2' ? 42 : span === '7' ? 156 : 720) * HR), lo = -1, hi = 6, k = [], pts = [], i, steps = span === '30' ? 900 : 320;
  p.forEach(function (v) { if (v.t > t0 - 8 * HR && v.t < t1 + 8 * HR) { lo = Math.min(lo, v.v - 0.3); hi = Math.max(hi, v.v + 0.4); } }); if (span === '2') { lo -= 1.5; hi += 0.9; }
  function X(t) { return L + (t - t0) / (t1 - t0) * (w - L - 8); } function Y(v) { return base - (v - lo) / (hi - lo) * (base - 10); }
  var d = new Date(t0); d = new Date(d.getFullYear(), d.getMonth(), d.getDate()); 
  if (span !== '30' && hasPlace()) for (var a = new Date(d), m = 0; m < 9; m++) {          // the nights, faintly
    var s1 = sunTimes(new Date(a.getFullYear(), a.getMonth(), a.getDate() + m - 1, 12)), s2 = sunTimes(new Date(a.getFullYear(), a.getMonth(), a.getDate() + m, 12)); if (!s1 || !s2) continue;
    var x0 = Math.max(L, X(+s1.set)), x1 = Math.min(w - 8, X(+s2.rise)); if (x1 > x0) k.push(el('rect', { x: x0.toFixed(1), y: 8, width: (x1 - x0).toFixed(1), height: base - 8, fill: 'rgba(126,134,180,.09)' }));
  }
  for (i = Math.ceil(lo / 2) * 2; i <= hi; i += 2) { k.push(hline(L, w - 8, Y(i).toFixed(1), i ? 'rgba(205,225,255,.08)' : 'rgba(205,225,255,.3)', 1, i ? '' : '2 5')); k.push(label(L - 7, Y(i) + 3.5, 'end', 10, '', String(i).replace('-', '\u2212'))); }
  for (i = 0; i <= steps; i++) { var t = t0 + (t1 - t0) * i / steps, v = heightAt(p, t); if (v !== null) pts.push(X(t).toFixed(1) + ',' + Y(v).toFixed(1)); }
  k.push(el('path', { d: 'M' + pts.join('L') + 'L' + (w - 8) + ',' + base + 'L' + L + ',' + base + 'Z', fill: INK.tide, opacity: 0.15 })); k.push(el('path', { d: 'M' + pts.join('L'), fill: 'none', stroke: INK.tide, 'stroke-width': span === '30' ? 1.1 : 1.9, 'stroke-linejoin': 'round' }));
  k.push(hline(L, w - 8, base, 'rgba(205,225,255,.25)', 1));
  for (d.setDate(d.getDate() + 1); +d < t1; d.setDate(d.getDate() + (span === '30' ? 4 : 1))) { var xx = X(+d); if (xx < w - 20) { k.push(el('line', { x1: xx, x2: xx, y1: base, y2: base + 4, stroke: 'rgba(205,225,255,.3)' })); k.push(label(xx, base + 16, 'middle', 10, '', span === '30' ? dm(d) : weekday(d) + ' ' + d.getDate())); } }
  if (span !== '30') p.forEach(function (v) { if (v.t < t0 || v.t > t1) return; var x = X(v.t); k.push(pt(x, Y(v.v), 2.2, INK.dim)); if (x < L + 24 || x > w - 28) return;
    if (span === '2') { k.push(label(x, v.hi ? Y(v.v) - 19 : Y(v.v) + 15, 'middle', 11, clockText(new Date(v.t)))); k.push(label(x, v.hi ? Y(v.v) - 7 : Y(v.v) + 27, 'middle', 10.5, '', v.v.toFixed(1).replace('-', '\u2212'))); } });
  k.push(el('line', { x1: X(n), x2: X(n), y1: 8, y2: base, stroke: INK.day, 'stroke-width': 1, opacity: 0.6 }));
  var line = el('line', { y1: 8, y2: base, stroke: 'rgba(235,245,255,.35)' }), dot = el('circle', { r: 4, fill: INK.hi }); k.push(line); k.push(dot);
  var s = el('svg', { viewBox: '0 0 ' + w + ' ' + h, 'class': 'chart' }, k);
  function mark(t, idle) { var v = heightAt(p, t), a = new Date(t); if (v === null) return; [line].forEach(function (e) { e.setAttribute('x1', X(t).toFixed(1)); e.setAttribute('x2', X(t).toFixed(1)); }); line.setAttribute('opacity', idle ? 0 : 1); dot.setAttribute('cx', X(t).toFixed(1)); dot.setAttribute('cy', Y(v).toFixed(1));
    out.textContent = ''; words(out, ['*' + ft(v), '- · ' + (idle ? 'now' : weekday(a) + ' ' + dm(a) + ', ' + clockText(a))]); }
  s.addEventListener('pointermove', function (e) { var b = s.getBoundingClientRect(), t = clamp(t0 + ((e.clientX - b.left) / b.width * w - L) / (w - L - 8) * (t1 - t0), t0, t1), near = null; p.forEach(function (v) { if (Math.abs(X(v.t) - X(t)) < (span === '30' ? 4 : 6) && (!near || Math.abs(v.t - t) < Math.abs(near - t))) near = v.t; }); mark(near && near >= t0 && near <= t1 ? near : t, false); });      // settles on a high or a low when close to one
  s.addEventListener('pointerleave', function () { mark(n, true); }); mark(n, true); return s;
}
function tideDetail(body, now) {
  var r = detail.tide, p = r.p || almanac.tides, n = +now, h = p && heightAt(p, n), top = tag('div', 'rtop'), a = tag('div', ''), b = tag('div', ''), i;
  function until(t) { var m = Math.round((t - n) / 60000); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + m % 60 + ' min'; }
  if (h !== null && h !== undefined && h !== false && p) {
    top.appendChild(a); top.appendChild(b); body.appendChild(top); var big = tag('div', 'big', ft(h)), up = heightAt(p, n + 60000) > h, ahead = p.filter(function (v) { return v.t > n; }); big.appendChild(tag('small', '', up ? ' and rising' : ' and falling')); a.appendChild(big);
    if (ahead[0]) a.appendChild(tag('div', 'lo', (ahead[0].hi ? 'high' : 'low') + ' tide in ' + until(ahead[0].t)));
    ahead.slice(0, 4).forEach(function (v) { fact(b, v.hi ? 'high' : 'low', ['*' + clockText(new Date(v.t)), '- ' + dayName(new Date(v.t), now) + ' \u00b7 ', ft(v.v)]); });
    if (r.now) { var df = r.now.v - (heightAt(p, r.now.t) || 0); fact(b, 'measured', ['*' + ft(r.now.v), Math.abs(df) < 0.15 ? '- as predicted' : '- ' + Math.abs(df).toFixed(1) + (df > 0 ? ' above' : ' below') + ' the prediction']); }
  }
  var bar2 = tag('div', 'tabs'), read = tag('div', 'read'), hold = tag('div', 'hold'); [['2', '2 days'], ['7', '7 days'], ['30', '30 days']].forEach(function (z) { var t = tag('button', detail.span === z[0] ? 'on' : '', z[1]); t.onclick = function () { detail.span = z[0]; showDetail('tide', true); }; bar2.appendChild(t); });
  bar2.appendChild(read); body.appendChild(bar2); body.appendChild(hold);
  if (r.p) hold.appendChild(tideBig(r.p, detail.span, now, read)); else hold.appendChild(tag('p', 'fine', r.late ? 'The tide service could not be reached. Close this and try again in a little while.' : 'Fetching a month of tides\u2026'));
  if (r.p) {
    var month = r.p.filter(function (v) { return v.t > n && v.t < n + 30 * 86400000; }), light = function (v) { if (!hasPlace()) return true; var s = sunTimes(new Date(v.t)); return s && v.t > +s.rise - 1800000 && v.t < +s.set + 1800000; };
    var lows = month.filter(function (v) { return !v.hi && light(v); }).sort(function (x, y) { return x.v - y.v; }).slice(0, 4).sort(function (x, y) { return x.t - y.t; }), highs = month.filter(function (v) { return v.hi; }).sort(function (x, y) { return y.v - x.v; });
    if (lows.length) { body.appendChild(tag('h3', '', hasPlace() ? 'best for tidepools: the lowest daylight tides this month' : 'the lowest tides this month')); var cards = tag('div', 'cards'); body.appendChild(cards);
      lows.forEach(function (v) { var d = new Date(v.t), c = tag('div', 'card'); c.appendChild(tag('div', 'hi', ft(v.v))); c.appendChild(tag('div', 'lo', weekday(d) + ' ' + dm(d) + ', ' + clockText(d))); cards.appendChild(c); }); }
    var f = tag('div', 'facts'); body.appendChild(f); if (highs[0]) { var hd = new Date(highs[0].t); fact(f, 'highest', ['*' + ft(highs[0].v), '- on ' + weekday(hd) + ' ' + dm(hd) + ' at ' + clockText(hd)]); }
  }
  body.appendChild(tag('p', 'fine', 'NOAA predictions for station ' + PLACE.station + (r.name ? ', ' + r.name : '') + ', in feet above the average of the lower low tides. Wind, rain and air pressure can shift the real tide by half a foot or more. Shaded: night.'));
}

// ----- the pop-up itself
function showDetail(kind, keep) {
  var m = document.getElementById('modal'), body = document.getElementById('modalBody'), now = new Date(); if (kind !== 'moon' && !(kind === 'river' && PLACE.river) && !(kind === 'tide' && PLACE.station)) return;
  if (!keep) { if (panelOpen) togglePanel(false); try { window.webkit.messageHandlers.driftglass.postMessage({ key: 'panel', value: '1' }); } catch (e) {} }     // the Mac app lends it the mouse and the keys, as it does the settings panel
  var y = m.firstElementChild.scrollTop; detail.kind = kind; document.getElementById('modalTitle').textContent = kind === 'moon' ? 'The moon' : kind === 'tide' ? 'The tide' + (detail.tide && detail.tide.name ? ' at ' + detail.tide.name : '') : almanac.riverName ? 'The ' + almanac.riverName : 'The river'; body.textContent = '';
  if (kind === 'moon') moonDetail(body, now); else if (kind === 'tide') { fetchTide(function () { if (detail.kind === 'tide') showDetail('tide', true); }); tideDetail(body, now); } else { fetchRiver(function () { if (detail.kind === 'river') showDetail('river', true); }); riverDetail(body, now); }
  m.hidden = false; document.body.classList.add('modal-open'); m.firstElementChild.scrollTop = keep ? y : 0; if (!keep) document.getElementById('modalX').focus({ preventScroll: true });
  clearTimeout(detail.shut); detail.shut = setTimeout(closeDetail, 5 * 60000);              // left open, it puts itself away
}
function closeDetail() {
  if (!detail.kind) return; detail.kind = ''; clearTimeout(detail.shut); document.getElementById('modal').hidden = true; document.getElementById('modalBody').textContent = ''; document.body.classList.remove('modal-open');
  if (!panelOpen) try { window.webkit.messageHandlers.driftglass.postMessage({ key: 'panel', value: '0' }); } catch (e) {}
}
(function () { var m = document.getElementById('modal'); m.addEventListener('pointerdown', function (e) { if (e.target === m) closeDetail(); }); document.getElementById('modalX').onclick = closeDetail; })();
function detailAt(x, y) {                                 // which of the almanac's rows is under the pointer, if it has more to tell
  var rs = infoEl.querySelectorAll('[data-k]'); for (var i = 0; i < rs.length; i++) { var b = rs[i].getBoundingClientRect(); if (x >= b.left && x <= Math.max(b.right, b.left + 60) && y >= b.top - 2 && y <= b.bottom + 2) return rs[i]; } return null;
}
