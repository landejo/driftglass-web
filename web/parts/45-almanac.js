// ================= almanac: sun, moon, tide and sea state for one place =================
// Sun and moon are computed here (low-precision series; checked to within about 2 minutes).
// Network data, each fetched in the background and simply left out when unavailable:
//   tide predictions and water temperature: NOAA CO-OPS, by station id
//   river flow and height: US Geological Survey, by gauge number
//   swell and wind: Open-Meteo (model values for the latitude/longitude, rounded to 0.01 degree)
var PLACE = { lat: null, lon: null, station: '', river: '', label: '' };
// Where it starts, until a place is chosen in the settings: a public beach, with the nearest tide station and the river that meets the sea there.
var HOME = { lat: 36.54, lon: -121.93, station: '9413375', river: '11143250', label: 'Carmel River Beach, California' };
(function () {
  var hs = window.DRIFTGLASS_SETTINGS || {};
  function first(k, ok) { var c = [Q.get(k), hs[k], (function () { try { return localStorage.getItem('driftglass.' + k); } catch (e) { return null; } })()];
    for (var i = 0; i < c.length; i++) if (c[i] !== null && c[i] !== undefined && c[i] !== '' && ok(c[i])) return c[i]; return null; }
  var la = first('lat', function (v) { return Math.abs(parseFloat(v)) <= 90; }), lo = first('lon', function (v) { return Math.abs(parseFloat(v)) <= 180; });
  var st = first('station', function (v) { return /^[0-9A-Za-z]{5,10}$/.test(String(v)); });
  if (la !== null) PLACE.lat = parseFloat(la); if (lo !== null) PLACE.lon = parseFloat(lo); if (st !== null) PLACE.station = String(st);
  var rv = first('river', function (v) { return /^[0-9]{8,15}$/.test(String(v)); }); if (rv !== null) PLACE.river = String(rv);
  var lb = first('place', function () { return true; }); if (lb !== null && !Q.get('lat')) PLACE.label = unpackLabel(lb);
  if (la === null && lo === null && st === null && rv === null) { for (var h in HOME) PLACE[h] = HOME[h]; PLACE.start = true; }
})();
var RAD = Math.PI / 180;
function nm360(x) { return ((x % 360) + 360) % 360; }
function jd(date) { return date.getTime() / 86400000 + 2440587.5; }
function fromJd(j) { return new Date((j - 2440587.5) * 86400000); }
function hasPlace() { return PLACE.lat !== null && PLACE.lon !== null; }
function sunAtAlt(date, h) {                                       // times the sun crosses altitude h (degrees) on this local day
  if (!hasPlace()) return null;
  var noon = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  var n = Math.round(jd(noon) - 2451545.0009 + PLACE.lon / 360), js = n + 0.0009 - PLACE.lon / 360;
  var M = (357.5291 + 0.98560028 * js) % 360, m = M * RAD;
  var C = 1.9148 * Math.sin(m) + 0.02 * Math.sin(2 * m) + 0.0003 * Math.sin(3 * m);
  var lam = ((M + C + 180 + 102.9372) % 360) * RAD;
  var transit = 2451545 + js + 0.0053 * Math.sin(m) - 0.0069 * Math.sin(2 * lam);
  var dec = Math.asin(Math.sin(lam) * Math.sin(23.4397 * RAD)), phi = PLACE.lat * RAD;
  var cosw = (Math.sin(h * RAD) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec));
  if (cosw > 1 || cosw < -1) return null;
  var w = Math.acos(cosw) / (2 * Math.PI);
  return { rise: fromJd(transit - w), set: fromJd(transit + w), hours: w * 48 };
}
function sunTimes(date) { return sunAtAlt(date, -0.833); }
function sunNow(date) {                                             // altitude in degrees, and whether it is still climbing (east)
  var d = jd(date) - 2451545, M = nm360(357.5291 + 0.98560028 * d) * RAD;
  var lam = nm360(M / RAD + 1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 282.9372) * RAD, ecl = 23.4397 * RAD;
  var ra = Math.atan2(Math.sin(lam) * Math.cos(ecl), Math.cos(lam)), dec = Math.asin(Math.sin(lam) * Math.sin(ecl));
  var ha = (nm360(280.46061837 + 360.98564736629 * d + PLACE.lon)) * RAD - ra, phi = PLACE.lat * RAD;
  return { alt: Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(ha)) / RAD, east: Math.sin(ha) < 0 };
}
function moonState(date) {                                          // topocentric altitude (degrees) and sun-moon elongation
  var d = jd(date) - 2451543.5, r = RAD, nm = nm360;
  var N = nm(125.1228 - 0.0529538083 * d) * r, inc = 5.1454 * r, w = nm(318.0634 + 0.1643573223 * d) * r, a = 60.2666, e = 0.0549;
  var Mm = nm(115.3654 + 13.0649929509 * d) * r, Ms = nm(356.047 + 0.9856002585 * d) * r, ws = nm(282.9404 + 4.70935e-5 * d) * r;
  var E = Mm + e * Math.sin(Mm) * (1 + e * Math.cos(Mm));
  for (var k = 0; k < 5; k++) E = E - (E - e * Math.sin(E) - Mm) / (1 - e * Math.cos(E));
  var xv = a * (Math.cos(E) - e), yv = a * Math.sqrt(1 - e * e) * Math.sin(E), v = Math.atan2(yv, xv), dist = Math.sqrt(xv * xv + yv * yv);
  var xh = dist * (Math.cos(N) * Math.cos(v + w) - Math.sin(N) * Math.sin(v + w) * Math.cos(inc));
  var yh = dist * (Math.sin(N) * Math.cos(v + w) + Math.cos(N) * Math.sin(v + w) * Math.cos(inc));
  var zh = dist * Math.sin(v + w) * Math.sin(inc);
  var lon = Math.atan2(yh, xh) / r, lat = Math.atan2(zh, Math.sqrt(xh * xh + yh * yh)) / r;
  var Ls = Ms + ws, Lm = Mm + w + N, D = Lm - Ls, F = Lm - N;
  lon += -1.274 * Math.sin(Mm - 2 * D) + 0.658 * Math.sin(2 * D) - 0.186 * Math.sin(Ms) - 0.059 * Math.sin(2 * Mm - 2 * D) - 0.057 * Math.sin(Mm - 2 * D + Ms)
       + 0.053 * Math.sin(Mm + 2 * D) + 0.046 * Math.sin(2 * D - Ms) + 0.041 * Math.sin(Mm - Ms) - 0.035 * Math.sin(D) - 0.031 * Math.sin(Mm + Ms)
       - 0.015 * Math.sin(2 * F - 2 * D) + 0.011 * Math.sin(Mm - 4 * D);
  lat += -0.173 * Math.sin(F - 2 * D) - 0.055 * Math.sin(Mm - F - 2 * D) - 0.046 * Math.sin(Mm + F - 2 * D) + 0.033 * Math.sin(F + 2 * D) + 0.017 * Math.sin(2 * Mm + F);
  dist += -0.58 * Math.cos(Mm - 2 * D) - 0.46 * Math.cos(2 * D);
  var ecl = (23.4393 - 3.563e-7 * d) * r, lo = lon * r, la = lat * r;
  var x = Math.cos(lo) * Math.cos(la), y = Math.sin(lo) * Math.cos(la), z = Math.sin(la);
  var ye = y * Math.cos(ecl) - z * Math.sin(ecl), ze = y * Math.sin(ecl) + z * Math.cos(ecl);
  var ra = Math.atan2(ye, x), dec = Math.atan2(ze, Math.sqrt(x * x + ye * ye));
  var ut = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  var lst = (nm(Ls / r + 180) + ut * 15 + (PLACE.lon || 0)) * r, ha = lst - ra, phi = (PLACE.lat || 0) * r;
  var alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(ha));
  var sunLon = nm(Ls / r + 1.915 * Math.sin(Ms) + 0.02 * Math.sin(2 * Ms));
  var az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi)) / r + 180;
  return { alt: (alt - Math.asin(1 / dist) * Math.cos(alt)) / r, elong: nm(lon - sunLon), az: nm(az), dist: dist };      // dist in earth radii
}
function moonPhase(date) { var e = moonState(date).elong; return { elong: e, lit: (1 - Math.cos(e * RAD)) / 2 }; }
function moonTimes(date) {                                          // first rise and set within the local calendar day
  if (!hasPlace()) return null;
  var t0 = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime(), step = 300000, h0 = -0.583, out = { rise: null, set: null };
  var t1 = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime(), steps = Math.round((t1 - t0) / step);   // 23 or 25 hours on clock-change days
  var prev = moonState(new Date(t0)).alt - h0;
  for (var i = 1; i <= steps; i++) {
    var cur = moonState(new Date(t0 + i * step)).alt - h0;
    if (prev < 0 && cur >= 0 && !out.rise) out.rise = new Date(t0 + (i - 1 + prev / (prev - cur)) * step);
    if (prev >= 0 && cur < 0 && !out.set) out.set = new Date(t0 + (i - 1 + prev / (prev - cur)) * step);
    prev = cur;
  }
  return out;
}
function nextPhases(now) {                                          // the next full and the next new moon
  var t = now.getTime(), hr = 3600000, prev = moonState(now).elong, out = { full: null, fresh: null };
  for (var i = 1; i <= 31 * 24 && !(out.full && out.fresh); i++) {
    var e = moonState(new Date(t + i * hr)).elong;
    if (!out.full && prev < 180 && e >= 180 && e - prev < 90) out.full = new Date(t + (i - 1 + (180 - prev) / (e - prev)) * hr);
    if (!out.fresh && e < prev - 180) out.fresh = new Date(t + (i - 1 + (360 - prev) / (e + 360 - prev)) * hr);
    prev = e;
  }
  return out;
}

var almanac = { rev: 0, river: null, riverLast: null, riverTry: 0, riverLastTry: 0, riverAt: 0, riverLastAt: 0, riverName: '', riverNamed: '', sun2: null, moon2: null, day: '', sun: null, golden: null, moon: null, phases: null, phaseHour: -1, tides: null, tideDay: '', tideTry: 0, sea: {}, seaTry: 0, env: null, envAt: 0 };
function ymd(d) { return d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()); }
function isNum(v) { return typeof v === 'number' && isFinite(v); }
function getJSON(url, ok) {                                        // give up after 15 s, and refuse anything implausibly large
  try {
    var ac = new AbortController(), timer = setTimeout(function () { ac.abort(); }, 15000);
    fetch(url, { signal: ac.signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then(function (r) { var n = parseInt(r.headers.get('content-length') || '0', 10); if (!r.ok || n > 200000) throw 0; return r.text(); })
      .then(function (t) { clearTimeout(timer); if (t.length <= 200000) { ok(JSON.parse(t)); almanac.rev++; } })
      .catch(function () { clearTimeout(timer); });
  } catch (e) {}
}
function goodTides(arr) {                                           // a few days of highs and lows, sane heights, near today
  if (!Array.isArray(arr) || arr.length < 2 || arr.length > 64) return false;
  var now = Date.now();
  return arr.every(function (p) { return p && isNum(p.t) && isNum(p.v) && Math.abs(p.v) < 100 && Math.abs(p.t - now) < 6 * 86400000; });
}
function resetAlmanac() { almanac.rev++; almanac.river = null; almanac.riverLast = null; almanac.riverTry = 0; almanac.riverLastTry = 0; almanac.riverAt = 0; almanac.riverLastAt = 0; almanac.riverNamed = ''; almanac.day = ''; almanac.tides = null; almanac.tideDay = ''; almanac.tideTry = 0; almanac.sea = {}; almanac.seaTry = 0; almanac.phaseHour = -1; almanac.envAt = 0; }
function refreshAlmanac(now, want) {
  var key = ymd(now), ms = Date.now();
  if (almanac.day !== key) { almanac.day = key; almanac.sun = sunTimes(now); almanac.golden = sunAtAlt(now, 6); almanac.moon = moonTimes(now);
    var tm = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12); almanac.sun2 = sunTimes(tm); almanac.moon2 = moonTimes(tm); almanac.rev++; }
  var hourKey = Math.floor(ms / 3600000);
  if (almanac.phaseHour !== hourKey) { almanac.phaseHour = hourKey; almanac.phases = nextPhases(now); }
  if (want.tide && PLACE.station && almanac.tideDay !== key && ms - almanac.tideTry > 15 * 60000) {
    almanac.tideTry = ms;
    var ck = 'driftglass.tides3.' + PLACE.station + '.' + key, hit = null;
    try { for (var n = localStorage.length - 1; n >= 0; n--) { var kk = localStorage.key(n); if (kk && kk.indexOf('driftglass.tides') === 0 && kk !== ck) localStorage.removeItem(kk); } hit = localStorage.getItem(ck); } catch (e) {}
    if (hit) { try { var arr = JSON.parse(hit); if (goodTides(arr)) { almanac.tides = arr; almanac.tideDay = key; almanac.rev++; } } catch (e) {} }
    if (almanac.tideDay === key) {}
    else {
      var y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1), st = PLACE.station;
      getJSON('https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product=predictions&application=Driftglass&begin_date=' + ymd(y) +
        '&range=96&datum=MLLW&station=' + encodeURIComponent(st) + '&time_zone=gmt&units=english&interval=hilo&format=json', function (j) {
        if (!j || !Array.isArray(j.predictions) || j.predictions.length > 64 || st !== PLACE.station) return;
        var got = j.predictions.map(function (p) { return { t: new Date(String(p.t).replace(' ', 'T') + 'Z').getTime(), v: parseFloat(p.v), hi: p.type === 'H' }; });
        if (!goodTides(got)) return;
        almanac.tides = got;
        almanac.tideDay = key;
        try { localStorage.setItem(ck, JSON.stringify(almanac.tides)); } catch (e) {}
      });
    }
  }
  if (want.river) refreshRiver(now, ms);
  if (want.sea && ms - almanac.seaTry > 30 * 60000) {
    almanac.seaTry = ms;
    var sea = almanac.sea = {};
    if (PLACE.station) getJSON('https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?application=Driftglass&product=water_temperature&date=latest&time_zone=gmt&units=english&format=json&station=' +
      encodeURIComponent(PLACE.station), function (j) { if (j && j.data && j.data[0]) { var v = parseFloat(j.data[0].v); if (isNum(v) && v > 20 && v < 110) sea.temp = v; } });
    var la = hasPlace() ? PLACE.lat.toFixed(2) : '', lo = hasPlace() ? PLACE.lon.toFixed(2) : '';
    if (hasPlace()) getJSON('https://marine-api.open-meteo.com/v1/marine?latitude=' + la + '&longitude=' + lo +
      '&current=swell_wave_height,swell_wave_period,swell_wave_direction,wave_height,sea_surface_temperature&length_unit=imperial&temperature_unit=fahrenheit', function (j) {
      var c = j && j.current; if (!c) return;
      if (isNum(c.swell_wave_height) && isNum(c.swell_wave_period) && isNum(c.swell_wave_direction) && c.swell_wave_height >= 0 && c.swell_wave_height < 150 && c.swell_wave_period < 60) { sea.swell = c.swell_wave_height; sea.period = c.swell_wave_period; sea.swellDir = c.swell_wave_direction; }
      if (isNum(c.sea_surface_temperature) && c.sea_surface_temperature > 20 && c.sea_surface_temperature < 110) sea.sst = c.sea_surface_temperature;
    });
    if (hasPlace()) getJSON('https://api.open-meteo.com/v1/forecast?latitude=' + la + '&longitude=' + lo + '&current=wind_speed_10m,wind_direction_10m,wind_gusts_10m&wind_speed_unit=kn', function (j) {
      var c = j && j.current; if (c && isNum(c.wind_speed_10m) && isNum(c.wind_direction_10m) && c.wind_speed_10m >= 0 && c.wind_speed_10m < 300) { sea.wind = c.wind_speed_10m; sea.windDir = c.wind_direction_10m; sea.gust = isNum(c.wind_gusts_10m) ? c.wind_gusts_10m : 0; }
    });
  }
}
function clockText(d) {
  if (!d) return '--:--';
  var h = d.getHours(), m = d.getMinutes();
  return OPT.h12 ? (((h + 11) % 12) + 1) + ':' + pad2(m) + (h < 12 ? 'a' : 'p') : pad2(h) + ':' + pad2(m);
}
var COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
function compass(deg) { return COMPASS[Math.round(nm360(deg) / 22.5) % 16]; }
function tideAt(t) {                                                // height between the surrounding high and low, on a cosine
  var p = almanac.tides; if (!p) return null;
  for (var i = 0; i < p.length - 1; i++) if (t >= p[i].t && t <= p[i + 1].t) {
    var f = (t - p[i].t) / (p[i + 1].t - p[i].t); return p[i].v + (p[i + 1].v - p[i].v) * (1 - Math.cos(Math.PI * f)) / 2;
  }
  return null;
}
function tideLevel(now) {                                           // 0 (lowest today) to 1 (highest), or null
  var p = almanac.tides, h = tideAt(now.getTime()); if (h === null) return null;
  var lo = Infinity, hi = -Infinity; for (var i = 0; i < p.length; i++) { lo = Math.min(lo, p[i].v); hi = Math.max(hi, p[i].v); }
  return hi > lo ? clamp((h - lo) / (hi - lo), 0, 1) : 0.5;
}
function riverName(raw) {                                         // "CARMEL R NR CARMEL CA" -> "Carmel River"
  var s = String(raw || '').toUpperCase().replace(/[^A-Z0-9'. -]/g, ' ').split(/\s+(?:NR|NEAR|AT|A|BL|BLW|BELOW|AB|ABV|ABOVE|IN|ON|DS|US)\s+/)[0].trim().split(/\s+/).slice(0, 5);
  var END = { R: 'River', RV: 'River', RIV: 'River', C: 'Creek', CR: 'Creek', CK: 'Creek', BR: 'Branch', F: 'Fork', FK: 'Fork', SL: 'Slough', CN: 'Canal' }, DIR = { N: 'North', S: 'South', E: 'East', W: 'West', M: 'Middle', NF: 'North Fork', SF: 'South Fork', MF: 'Middle Fork', EF: 'East Fork', WF: 'West Fork' };
  return s.map(function (w, i) { return i && END[w] || !i && s.length > 1 && DIR[w] || w.charAt(0) + w.slice(1).toLowerCase(); }).join(' ').slice(0, 40);
}
function riverNow() {                                             // the latest flow, once a month of daily values is in hand
  var r = almanac.river, l = almanac.riverLast; if (!r || r.length < 2) return null;
  var q = l && l.flow !== undefined ? l.flow : r[r.length - 1].v, wet = q >= 0.5 || r.some(function (p) { return p.v >= 0.5; });
  return { dry: !wet, text: q >= 10 ? Math.round(q).toLocaleString('en-US') : q.toFixed(1), ft: l && l.ft !== undefined ? l.ft.toFixed(1) + ' ft' : '',
    line: l && l.flow !== undefined && l.t > r[r.length - 1].t ? r.concat([{ t: l.t, v: l.flow }]) : r };
}
function refreshRiver(now, ms) {                                  // a month of daily means twice a day, the latest reading every half hour
  var id = PLACE.river, base = 'https://api.waterdata.usgs.gov/ogcapi/v1/collections/', q = '/items?f=json&skipGeometry=true&monitoring_location_id=USGS-' + encodeURIComponent(id);
  function list(j) { return j && Array.isArray(j.features) && j.features.length <= 100 && id === PLACE.river ? j.features.map(function (f) { return (f && f.properties) || {}; }) : []; }
  function flowOk(v) { return isNum(v) && v >= 0 && v < 5e6; }
  var ck = 'driftglass.river.' + id;                              // the last good readings are kept, for the next start and for when the service is slow
  function keep() { try { localStorage.setItem(ck, JSON.stringify({ at: almanac.riverAt, days: almanac.river, last: almanac.riverLast, lastAt: almanac.riverLastAt })); } catch (e) {} }
  if (!almanac.river && !almanac.riverTry) try {
    for (var n = localStorage.length - 1; n >= 0; n--) { var kk = localStorage.key(n); if (kk && kk.indexOf('driftglass.river.') === 0 && kk !== ck) localStorage.removeItem(kk); }
    var o = JSON.parse(localStorage.getItem(ck) || 'null');
    if (o && ms - o.at < 3 * 86400000 && ms >= o.at && Array.isArray(o.days) && o.days.length > 1 && o.days.length < 100 && o.days.every(function (p) { return p && isNum(p.t) && flowOk(p.v); })) {
      almanac.river = o.days; almanac.riverAt = o.at; if (ms - o.at < 12 * 3600000) almanac.riverTry = o.at;
      var l = o.last; if (l && isNum(o.lastAt) && ms - o.lastAt < 6 * 3600000 && isNum(l.t) && flowOk(l.flow)) { almanac.riverLast = { t: l.t, flow: l.flow }; if (isNum(l.ft)) almanac.riverLast.ft = l.ft; if (ms - o.lastAt < 30 * 60000) almanac.riverLastTry = o.lastAt; }
      almanac.rev++;
    }
  } catch (e) {}
  if (ms - almanac.riverTry > (almanac.river && ms - almanac.riverAt < 12 * 3600000 ? 12 * 3600000 : 4 * 60000)) {
    almanac.riverTry = ms;
    getJSON(base + 'daily' + q + '&parameter_code=00060&statistic_id=00003&time=P31D&limit=60&properties=time,value', function (j) {
      var got = list(j).map(function (p) { return { t: new Date(String(p.time).slice(0, 10) + 'T12:00:00').getTime(), v: parseFloat(p.value) }; }).filter(function (p) { return isNum(p.t) && flowOk(p.v) && Math.abs(p.t - ms) < 40 * 86400000; });
      got.sort(function (a, b) { return a.t - b.t; }); if (got.length > 1) { almanac.river = got; almanac.riverAt = ms; keep(); }
    });
  }
  if (almanac.riverNamed !== id) {                                // its name, asked for once and kept
    almanac.riverNamed = id; almanac.riverName = ''; var nk = 'driftglass.rivername.' + id; try { almanac.riverName = String(localStorage.getItem(nk) || '').slice(0, 40); } catch (e) {}
    if (!almanac.riverName) getJSON(base + 'monitoring-locations/items?f=json&skipGeometry=true&properties=monitoring_location_name&id=USGS-' + encodeURIComponent(id), function (j) {
      var n = riverName((list(j)[0] || {}).monitoring_location_name); if (!n) return; almanac.riverName = n; try { localStorage.setItem(nk, n); } catch (e) {} });
  }
  if (ms - almanac.riverLastTry > (ms - almanac.riverLastAt < 30 * 60000 ? 30 * 60000 : 4 * 60000)) {
    almanac.riverLastTry = ms;
    getJSON(base + 'latest-continuous' + q + '&limit=20', function (j) {
      var o = {}; list(j).forEach(function (p) {
        var t = new Date(String(p.time)).getTime(), v = parseFloat(p.value); if (!isNum(t) || Math.abs(t - ms) > 2 * 86400000) return;   // an old reading is no news
        if (p.parameter_code === '00060' && flowOk(v)) { o.flow = v; o.t = t; } if (p.parameter_code === '00065' && isNum(v) && Math.abs(v) < 1000) o.ft = v;
      });
      almanac.riverLast = o; if (o.flow !== undefined) { almanac.riverLastAt = ms; keep(); }
    });
  }
}
function seaParts() {
  var s = almanac.sea, p = [], temp = s.temp !== undefined ? s.temp : s.sst;
  function gap() { if (p.length) p.push('- · '); }
  if (temp !== undefined) p.push('*' + Math.round(temp) + '°');
  if (s.swell !== undefined) { gap(); p.push('-swell ', s.swell.toFixed(1) + ' ft ' + Math.round(s.period) + ' s ' + compass(s.swellDir)); }
  if (s.wind !== undefined) { gap(); p.push('-wind ', Math.round(s.wind) + ' kn ' + compass(s.windDir)); }
  return p.length ? p : null;
}
// How the real sky should colour the scene: daylight 0..1, shaft strength and slant.
function skyEnv(now) {
  var ms = now.getTime();
  if (!hasPlace()) return { day: 1, rays: 1, slant: 0.33 };
  if (almanac.env && ms - almanac.envAt < 30000) return almanac.env;
  var s = sunNow(now), day = ss(-7, 7, s.alt), m = moonState(now), ml = m.alt > 0 ? (1 - Math.cos(m.elong * RAD)) / 2 : 0;
  var up = Math.max(0, Math.sin(Math.max(s.alt, 0) * RAD));
  almanac.envAt = ms;
  almanac.env = { day: day, rays: day > 0.02 ? day * (0.4 + 0.75 * up) : 0.08 + 0.3 * ml,
    slant: (s.alt > 0 ? 0.12 + (1 - up) * 1.0 : 0.33) * (s.alt > 0 && s.east ? -1 : 1), night: s.alt < -0.833, alt: s.alt };
  return almanac.env;
}
