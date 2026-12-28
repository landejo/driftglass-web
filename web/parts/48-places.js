// ================= finding a place by ZIP code or by name, and the tide station nearest to it =================
// Asked only when someone types a place into the settings. The answer is rounded to 0.01 degree and kept on this computer.
var STATES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', PR: 'Puerto Rico', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming' };
function ask(url, most) {                                  // a promise of JSON: 15 s at most, and nothing implausibly large
  var ac = new AbortController(), timer = setTimeout(function () { ac.abort(); }, 15000);
  return fetch(url, { signal: ac.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }).then(function (r) { if (r.status === 404) return '{}'; if (!r.ok) throw 0; return r.text(); })
    .then(function (t) { clearTimeout(timer); if (t.length > (most || 200000)) throw 0; return JSON.parse(t); }, function (e) { clearTimeout(timer); throw e; });
}
function plain(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
function titled(n) { return n === n.toUpperCase() ? n.toLowerCase().replace(/(^|[\s,.\/-])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }) : n; }      // some stations are named in capitals
function spot(name, region, lat, lon) {
  var a = parseFloat(lat), o = parseFloat(lon); if (!isNum(a) || !isNum(o) || Math.abs(a) > 90 || Math.abs(o) > 180) return null;
  return { label: (String(name || '').slice(0, 40) + (region ? ', ' + String(region).slice(0, 24) : '')).replace(/[<>]/g, ''), lat: a.toFixed(2), lon: o.toFixed(2) };
}
function lookUp(text) {                                    // a promise of up to five places, the likeliest first
  var q = String(text || '').trim().slice(0, 80), zip = /^(\d{5})(-\d{4})?$/.exec(q), G = 'https://geocoding-api.open-meteo.com/v1/search?language=en&format=json&count=20&name=';
  if (!q) return Promise.resolve([]);
  if (zip) return ask(G + zip[1] + '&countryCode=US').then(function (j) { return j; }, function () { return {}; }).then(function (j) {
    var r = (Array.isArray(j.results) ? j.results : []).filter(function (p) { return p && Array.isArray(p.postcodes) && p.postcodes.indexOf(zip[1]) >= 0; })[0]; if (r) return [spot(r.name, r.admin1, r.latitude, r.longitude)];
    return ask('https://api.zippopotam.us/us/' + zip[1]).then(function (z) { var p = z && Array.isArray(z.places) && z.places[0]; return p ? [spot(p['place name'], p.state, p.latitude, p.longitude)] : []; });
  }).then(function (a) { return a.filter(Boolean); });
  var part = q.split(','), name = part[0].trim(), where = part.slice(1).join(' ').trim(), st = STATES[where.toUpperCase().replace(/[^A-Z]/g, '')], tail;
  if (!where && (tail = /^(.{2,})\s+([A-Za-z]{2})$/.exec(name)) && STATES[tail[2].toUpperCase()]) { name = tail[1]; st = STATES[tail[2].toUpperCase()]; where = tail[2]; }      // "Carmel CA", without the comma
  return ask(G + encodeURIComponent(name) + (st ? '&countryCode=US' : '')).then(function (j) {
    var r = (Array.isArray(j.results) ? j.results : []).filter(function (p) { return p && /^P/.test(String(p.feature_code || 'P')); }), w = plain(st || where);
    if (w) r = r.filter(function (p) { return plain(p.admin1) === w || plain(p.country) === w || plain(p.country_code) === w || (w === 'usa' && p.country_code === 'US'); });
    var size = function (p) { return (plain(p.name) === plain(name) ? 1e9 : 0) + (parseFloat(p.population) || 0) * (p.country_code === 'US' ? 10 : 1); }; r.sort(function (a, b) { return size(b) - size(a); });      // the one of that very name with the most people first, leaning toward the US, where the tide stations are
    return r.slice(0, 5).map(function (p) { return spot(p.name, p.country_code === 'US' ? p.admin1 : p.country, p.latitude, p.longitude); }).filter(Boolean);
  });
}
var stationList = null;
function nearestStation(lat, lon) {                        // within 40 miles; inland there is none, and no tide is shown
  stationList = stationList || ask('https://api.tidesandcurrents.noaa.gov/mdapi/prod/webapi/stations.json?type=tidepredictions&units=english', 4000000).then(function (j) { if (!j || !Array.isArray(j.stations)) throw new Error('no list'); return j; }).catch(function (e) { stationList = null; throw e; });
  return stationList.then(function (j) {
    var best = null, far = 40, c = Math.cos(lat * RAD); j.stations.forEach(function (s) {
      if (!s || !/^[0-9A-Za-z]{5,10}$/.test(String(s.id)) || !isNum(s.lat) || !isNum(s.lng)) return; var d = Math.sqrt(Math.pow((s.lat - lat) * 69, 2) + Math.pow((s.lng - lon) * 69 * c, 2)); if (d < far) { far = d; best = { id: String(s.id), name: titled(String(s.name || '').replace(/[<>]/g, '').slice(0, 60)), miles: d }; } });
    return best;
  }, function () { return undefined; });                   // undefined: could not be asked; null: none near
}
function findPlace(text) {                                 // for the Mac screen saver's Options too, so the answer is all plain words
  return lookUp(text).then(function (a) {
    if (!a.length) return { error: 'Nothing found. Try a ZIP code, or a city and state.' };
    return nearestStation(parseFloat(a[0].lat), parseFloat(a[0].lon)).then(function (s) { return { label: a[0].label, lat: a[0].lat, lon: a[0].lon, station: s ? s.id : '', stationName: s ? s.name : '', unasked: s === undefined, others: a.slice(1) }; });
  }, function () { return { error: 'The lookup could not be reached. Try again in a moment.' }; });
}
function packLabel(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9,-]+/g, '.').slice(0, 60); }      // the Mac app keeps only letters, digits and , . -
function unpackLabel(s) { return String(s || '').replace(/[^A-Za-z0-9,.-]/g, '').slice(0, 60).replace(/\.+/g, ' ').replace(/,(?=\S)/g, ', ').trim(); }
