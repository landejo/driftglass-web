// ---------- jellyfish: a pulsing bell towing rope-like strands ----------
function hang(m, s) {
  var hx = Math.sin(m.th), hy = -Math.cos(m.th);
  for (var i = 0; i < s.nodes.length; i++) {                // trailing, with a lazy wave so a new arrival is not ruler-straight
    var w = Math.sin(i * 0.33 + s.ph) * m.R * 0.16 * i / s.nodes.length;
    s.nodes[i].x = m.x - hx * s.seg * i - hy * w; s.nodes[i].y = m.y - hy * s.seg * i + hx * w;
  }
}
function placeMedusa(m, x, y) {
  m.x = x; m.y = y; m.vx = 0; m.vy = 0;
  for (var i = 0; i < m.strands.length; i++) hang(m, m.strands[i]);
}
// Three families. 0: sea nettle (amber dome, long dark-red hairs, one long pale ruffle). 1: moon jelly (blue, clear,
// short fringe; some seen face-on as discs). 2: violet (pink rim, lilac ruffles, a few magenta threads).
function newMedusa(z, R, fam, disc) {
  var m = { x: rnd(0, W), y: rnd(0, H), vx: 0, vy: 0, th: rnd(-0.5, 0.5), R: R, z: z, ph: Math.random(), c: 0,
    rate: rnd(0.24, 0.34) * (1.35 - 0.5 * z), fam: fam, disc: !!disc, hue: rnd(-7, 7), flat: fam === 1 ? rnd(0.46, 0.64) : fam === 0 ? rnd(0.8, 0.9) : rnd(0.76, 0.86),
    fade: 1, lean: (Math.random() < 0.5 ? -1 : 1) * rnd(0.3, 0.8), view: 0.18, seed: rnd(0, 100), strands: [] };
  var nt = m.disc || fam === 1 ? 0 : fam === 0 ? Math.round(6 + 5 * z) : Math.round(3 + 3 * z), na = m.disc ? 0 : fam === 0 ? 1 : 3, i;
  function strand(o, n) { o.nodes = []; o.seg = o.len / (n - 1); o.ph = rnd(0, 6.28); for (var k = 0; k < n; k++) o.nodes.push({ x: 0, y: 0 }); m.strands.push(o); }
  for (i = 0; i < nt; i++) strand({ u: clamp((i + 0.5 + rnd(-0.3, 0.3)) / nt * 2 - 1, -1, 1), len: R * (fam === 0 ? rnd(2.6, 4.8) : rnd(2, 3.3)), arm: false, back: i % 2 === 1 }, 18);
  for (i = 0; i < na; i++) {
    if (fam === 0) strand({ u: 0, len: R * rnd(4.2, 5.2), arm: true, wide: 0.36 }, 24);
    else if (fam === 1) strand({ u: (i - 1) * 0.6, len: R * rnd(0.7, 1.15), arm: true, wide: 0.07 }, 9);
    else strand({ u: (i - 1) * 0.8, len: R * (i === 1 ? rnd(2.7, 3.2) : rnd(1.6, 2.3)), arm: true, wide: 0.14 }, 16);
  }
  for (i = 0; i < m.strands.length; i++) hang(m, m.strands[i]);
  return m;
}
function stepMedusa(m, dt, t) {
  m.ph += dt * m.rate; if (m.ph >= 1) m.ph -= 1;
  var p = m.ph;
  m.c = p < 0.22 ? smooth(p / 0.22) : 1 - smooth((p - 0.22) / 0.78);
  var want = m.lean + Math.sin(t * 0.09 + m.seed) * 0.11 + Math.sin(t * 0.031 + m.seed * 3) * 0.07;   // wanders about its own tilt
  m.view = clamp(0.2 + 0.46 * Math.sin(t * 0.075 + m.seed * 2), -0.22, 0.62);   // tips slowly: seen from a little above, or up into the bell
  m.th += (want - m.th) * dt * 0.4;
  var hx = Math.sin(m.th), hy = -Math.cos(m.th);
  if (p < 0.22) { var a = 1.7 * m.R * Math.sin(Math.PI * p / 0.22); m.vx += hx * a * dt; m.vy += hy * a * dt; }
  m.vy += 0.075 * m.R * dt;
  var d = Math.exp(-dt * 0.8); m.vx *= d; m.vy *= d;
  m.x += m.vx * dt; m.y += m.vy * dt;
  var cs = Math.cos(m.th), sn = Math.sin(m.th), rx = m.R * (1 - 0.17 * m.c), open = rx * m.view * (1 - 0.55 * m.c), i, k;
  for (i = 0; i < m.strands.length; i++) {
    var s = m.strands[i];
    var lx = s.u * rx * (s.arm ? 0.3 : 0.97), ly = s.arm ? Math.min(0, open) - m.R * 0.06 : (s.back ? -0.8 : 0.9) * open * Math.sqrt(Math.max(0, 1 - s.u * s.u));
    var prev = s.nodes[0]; prev.x = m.x + lx * cs - ly * sn; prev.y = m.y + lx * sn + ly * cs;
    for (k = 1; k < s.nodes.length; k++) {
      var nd = s.nodes[k], f = k / s.nodes.length;
      var wv = Math.sin(t * (s.arm ? 1.2 : 1.6) - k * 0.5 + s.ph) * m.R * (s.arm ? 0.3 : 0.75) * f * dt;
      nd.x += cs * wv + Math.sin(t * 0.27 + nd.y * 0.004 + s.ph * 0.2) * m.R * 0.09 * f * dt;
      nd.y += sn * wv + m.R * 0.025 * dt;
      nd.x -= hx * m.R * 0.2 * dt; nd.y -= hy * m.R * 0.2 * dt;    // streams out behind, against the way it is going
      var ease = Math.min(1, dt * 0.45); nd.x += (prev.x - hx * s.seg - nd.x) * ease; nd.y += (prev.y - hy * s.seg - nd.y) * ease;   // long trails settle into flowing curves
      if (k < 4) { nd.x -= hx * s.seg * dt * 5; nd.y -= hy * s.seg * dt * 5; }
      var dx = nd.x - prev.x, dy = nd.y - prev.y, dd = Math.sqrt(dx * dx + dy * dy) || 1;
      nd.x = prev.x + dx / dd * s.seg; nd.y = prev.y + dy / dd * s.seg;
      prev = nd;
    }
  }
}
function strandInto(c, n, a, b) {                          // add one strand's curve to the current path
  c.moveTo(n[a].x, n[a].y);
  for (var k = a + 1; k < b - 1; k++) c.quadraticCurveTo(n[k].x, n[k].y, (n[k].x + n[k + 1].x) / 2, (n[k].y + n[k + 1].y) / 2);
  c.lineTo(n[b - 1].x, n[b - 1].y);
}
// A jellyfish as it looks in water: a luminous dome with a bright coloured rim, its hue turning gently from crown to
// margin and shimmering slowly, with hardly anything to be seen inside. What trails from it depends on the family.
//   body/crown/edge/rim: bell hues; a: bell opacity at crown, middle and edge; hair/frill: what trails
var JELLY = [
  { body: 33, crown: 46, edge: 17, rim: 24, a: [0.66, 0.44, 0.6], hair: 5, frill: 30, fs: 58, fl: 74, fa: 0.8 },
  { body: 212, crown: 225, edge: 200, rim: 193, a: [0.42, 0.24, 0.62], hair: 205, frill: 200, fs: 90, fl: 66, fa: 1 },
  { body: 278, crown: 316, edge: 252, rim: 325, a: [0.6, 0.26, 0.56], hair: 318, frill: 268, fs: 88, fl: 72, fa: 1.15 }
];
var RIB = new Float32Array(4 * 32);                        // scratch: the two edges of the ribbon being drawn
// One oral arm as a translucent ribbon: ruffled edges, slowly twisting, thinning and fading toward the tip.
function ribbon(c, m, s, F, A, t, px) {
  var n = s.nodes, len = n.length, R = m.R, k, e, i;
  for (k = 0; k < len; k++) {
    var f = k / (len - 1), a0 = n[Math.max(0, k - 1)], a1 = n[Math.min(len - 1, k + 1)], tx = a1.x - a0.x, ty = a1.y - a0.y, tl = Math.sqrt(tx * tx + ty * ty) || 1;
    var nx = -ty / tl, ny = tx / tl, sway = Math.sin(k * 0.5 - t * 0.9 + s.ph) * R * 0.17 * f;
    var w = R * s.wide * Math.min(1, 0.4 + k * 0.2) * (1 - f * 0.72) * (0.72 + 0.28 * Math.cos(k * 0.62 - t * 0.7 + s.ph));   // the twist
    for (e = 0; e < 2; e++) {
      var side = e ? 1 : -1, off = sway + side * w * (1 + 0.5 * Math.sin(k * 2.2 - t * 1.6 + s.ph + e * 1.9));
      RIB[(e * len + k) * 2] = n[k].x + nx * off; RIB[(e * len + k) * 2 + 1] = n[k].y + ny * off;
    }
  }
  for (k = 0; k < len - 1; k += 3) {                       // filled in short lengths, so the light varies down it
    var end = Math.min(len - 1, k + 3), al = F.fa * (0.4 + 0.13 * Math.sin(k * 0.9 - t * 0.8 + s.ph)) * (1 - 0.6 * k / len);
    c.fillStyle = hsl(F.frill + m.hue + 14 * Math.sin(k * 0.3 + t * 0.2 + m.seed), F.fs, F.fl - 8, al * A);
    c.beginPath(); c.moveTo(RIB[k * 2], RIB[k * 2 + 1]);
    for (i = k + 1; i <= end; i++) c.lineTo(RIB[i * 2], RIB[i * 2 + 1]);
    for (i = end; i >= k; i--) c.lineTo(RIB[(len + i) * 2], RIB[(len + i) * 2 + 1]);
    c.fill();
  }
  c.strokeStyle = hsl(F.frill + m.hue, F.fs, F.fl, 0.62 * A); c.lineWidth = px * 0.6; c.beginPath();
  for (e = 0; e < 2; e++) for (k = 0; k < len - 2; k++) { i = (e * len + k) * 2; if (k) c.lineTo(RIB[i], RIB[i + 1]); else c.moveTo(RIB[i], RIB[i + 1]); }
  c.stroke();
}
function drawMedusa(c, m, t) {
  var F = JELLY[m.fam], A = Math.min(1, (0.36 + 0.64 * m.z * Math.sqrt(m.z)) * (m.fam === 1 ? 1.2 : 1)) * m.fade, R = m.R, cc = m.c, i, k, s, g, px = Math.max(1, W / cols), S = m.strands;
  var sh = m.hue + 11 * Math.sin(t * 0.31 + m.seed), h = F.body + sh, far = (1 - m.z) * (m.fam ? 14 : -6);   // far ones sit bluer (nettles, redder)
  h += far; var hc = F.crown + sh * 1.4 + far, he = F.edge - sh + far, hr = F.rim + m.hue + far + 7 * Math.sin(t * 0.47 + m.seed * 2);
  c.lineCap = 'round'; c.lineJoin = 'round';
  // hair-thin tentacles behind the bell, then (after it) those in front, in three lengths, fading away
  function tentacles(back) {
    c.lineWidth = px * 0.55;
    for (g = 0; g < 3; g++) {
      c.strokeStyle = hsl(F.hair + m.hue + g * 4, 90, 54 - g * 3, (0.9 - g * 0.22) * A * (back ? 0.72 : 1)); c.beginPath();
      for (i = 0; i < S.length; i++) { s = S[i]; if (s.arm || !!s.back !== back) continue; var n = s.nodes.length; strandInto(c, s.nodes, g * 5, g === 2 ? n : g * 5 + 7); }
      c.stroke();
    }
  }
  tentacles(true);
  for (i = 0; i < S.length; i++) if (S[i].arm) ribbon(c, m, S[i], F, A, t, px);
  c.save(); c.translate(m.x, m.y); c.rotate(m.th);
  if (m.disc) { discBell(c, m, t, F, A, h, hc, hr, px); c.restore(); return; }
  var v = m.fam === 1 ? m.view * 0.5 : m.view, under = Math.max(0, v - 0.18), rx = R * (1 - 0.17 * cc), ry = R * (m.flat + 0.15 * cc) * (1 - 0.3 * under), open = rx * v * (1 - 0.55 * cc);
  // far edge of the opening
  if (open > 0) {
    c.strokeStyle = hsl(hr, 90, 60, (0.2 + 0.9 * under) * A); c.lineWidth = px * (0.45 + under);
    c.beginPath(); c.ellipse(0, 0, rx, open, 0, Math.PI, 2 * Math.PI); c.stroke();
  }
  function crown() { c.moveTo(-rx, 0); c.bezierCurveTo(-rx * 1.04, -ry * 0.72, -rx * 0.6, -ry, 0, -ry); c.bezierCurveTo(rx * 0.6, -ry, rx * 1.04, -ry * 0.72, rx, 0); }
  // the dome: translucent colour with a soft light wandering under the crown
  c.beginPath(); crown(); c.ellipse(0, 0, rx, Math.abs(open), 0, 0, Math.PI, open < 0); c.closePath();
  var lx = Math.sin(t * 0.23 + m.seed) * rx * 0.3, bg = c.createRadialGradient(lx, -ry * 0.62, 0, 0, -ry * 0.3, rx * 1.12);
  bg.addColorStop(0, hsl(hc, 96, 60, F.a[0] * A)); bg.addColorStop(0.5, hsl(h, 96, 55, F.a[1] * A)); bg.addColorStop(1, hsl(he, 94, 54, F.a[2] * A));
  c.fillStyle = bg; c.fill();
  // fine radial lines from the crown to the margin; the nettle's are dark stripes
  var dark = m.fam === 0;
  if (dark) c.globalCompositeOperation = 'source-over';
  c.strokeStyle = dark ? hsl(4 + m.hue, 94, 10, Math.min(1, 1.3 * A)) : hsl(hr, 90, 68, (m.fam === 1 ? 0.2 : 0.34) * A); c.lineWidth = px * (dark ? 1.9 : 0.45); c.beginPath();
  for (i = 0; i < (dark ? 7 : 9); i++) {
    var ang = (i / (dark ? 6 : 8) - 0.5) * 2.5, sx = Math.sin(ang);
    c.moveTo(sx * rx * 0.3, -ry * (0.92 - 0.1 * sx * sx)); c.quadraticCurveTo(sx * rx * 0.94, -ry * 0.7, sx * rx * 0.95, open * Math.cos(ang) * 0.85 - ry * 0.1);
  }
  if (m.fam !== 1) c.stroke();                             // the moon jelly stays clear
  if (dark) c.globalCompositeOperation = 'lighter';
  if (m.fam === 1) {                                        // the barest hint of the moon jelly's four rings
    c.strokeStyle = hsl(hc + 20, 90, 70, 0.34 * A); c.lineWidth = px * 0.5; c.beginPath();
    for (i = 0; i < 4; i++) { var gx = (i - 1.5) * rx * 0.24, gy = -ry * (i % 3 ? 0.5 : 0.38); c.moveTo(gx + rx * 0.09, gy); c.ellipse(gx, gy, rx * 0.09, ry * 0.1, 0, 0, 6.2832); }
    c.stroke();
  }
  // crown glint
  c.strokeStyle = hsl(hc, 100, 76, 0.34 * A); c.lineWidth = Math.max(px * 0.9, R * 0.05); c.beginPath();
  c.moveTo(-rx * 0.56, -ry * 0.68); c.quadraticCurveTo(-rx * 0.18, -ry * 1.02, rx * 0.3, -ry * 0.84); c.stroke();
  // the rim: one clean bright arc over the top
  c.strokeStyle = hsl(dark ? h - 6 : hr, 96, 62, Math.min(1, 1.2 * A)); c.lineWidth = Math.max(px * 0.95, R * 0.04);
  c.beginPath(); crown(); c.stroke();
  // near margin: scalloped and brightly coloured
  c.strokeStyle = hsl(hr, 100, 62, Math.min(1, 1.25 * A)); c.lineWidth = Math.max(px, R * 0.05); c.beginPath();
  for (i = 0; i < 8; i++) { var u0 = i / 4 - 1, u1 = (i + 1) / 4 - 1, um = (u0 + u1) / 2; c.moveTo(u0 * rx, open * Math.sqrt(Math.max(0, 1 - u0 * u0))); c.quadraticCurveTo(um * rx, open * Math.sqrt(Math.max(0, 1 - um * um)) + R * 0.11, u1 * rx, open * Math.sqrt(Math.max(0, 1 - u1 * u1))); }
  c.stroke();
  if (m.fam === 1) {                                        // short fine fringe, swept back by each stroke
    c.strokeStyle = hsl(h, 92, 64, 0.5 * A); c.lineWidth = px * 0.4; c.beginPath();
    for (i = 0; i < 20; i++) {
      var uf = (i + 0.5) / 10 - 1, fy = open * Math.sqrt(Math.max(0, 1 - uf * uf)), fl = R * (0.22 + 0.08 * Math.sin(i * 2.4 + m.seed)) * (1 + 0.4 * cc);
      c.moveTo(uf * rx, fy); c.quadraticCurveTo(uf * rx * (1.08 - 0.1 * cc), fy + fl * 0.5, uf * rx * (1.02 - 0.14 * cc) + Math.sin(t * 2 + i * 0.9 + m.seed) * R * 0.06, fy + fl);
    }
    c.stroke();
  }
  c.restore();
  tentacles(false);
}
// A moon jelly seen face-on (the canvas is already at its centre): a clear disc, brightest at its edge.
function discBell(c, m, t, F, A, h, hc, hr, px) {
  var R = m.R, rx = R * (1 - 0.1 * m.c), ry = rx * (0.9 + 0.07 * Math.sin(t * 0.11 + m.seed)), i, an, ca, sa;
  var bg = c.createRadialGradient(Math.sin(t * 0.23 + m.seed) * R * 0.25, -R * 0.2, 0, 0, 0, R);
  bg.addColorStop(0, hsl(hc, 96, 62, 0.34 * A)); bg.addColorStop(0.36, hsl(h, 96, 56, 0.1 * A)); bg.addColorStop(0.68, hsl(h, 96, 56, 0.19 * A)); bg.addColorStop(1, hsl(F.edge + m.hue, 96, 58, 0.66 * A));
  c.fillStyle = bg; c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, 6.2832); c.fill();
  c.strokeStyle = hsl(hr, 90, 68, 0.42 * A); c.lineWidth = px * 0.45; c.beginPath();
  for (i = 0; i < 22; i++) { an = i / 22 * 6.2832 + m.seed + Math.sin(t * 0.13) * 0.1; ca = Math.cos(an); sa = Math.sin(an); c.moveTo(ca * rx * 0.38, sa * ry * 0.38); c.lineTo(ca * rx * 0.92, sa * ry * 0.92); }
  c.stroke();
  c.strokeStyle = hsl(hr, 100, 64, Math.min(1, 1.2 * A)); c.lineWidth = Math.max(px * 1.25, R * 0.085); c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, 6.2832); c.stroke();
  c.strokeStyle = hsl(h, 92, 64, 0.55 * A); c.lineWidth = px * 0.4; c.beginPath();
  for (i = 0; i < 30; i++) {                                // fringe all round, trailing back
    an = i / 30 * 6.2832; ca = Math.cos(an); sa = Math.sin(an);
    c.moveTo(ca * rx, sa * ry); c.quadraticCurveTo(ca * rx * 1.14, sa * ry * 1.14, ca * rx * 1.17 + Math.sin(t * 1.7 + i + m.seed) * R * 0.05, sa * ry * 1.14 + R * 0.12);
  }
  c.stroke();
  c.strokeStyle = hsl(hr, 90, 72, 0.5 * A); c.lineWidth = Math.max(px * 0.8, R * 0.045); c.beginPath();
  for (i = 0; i < 4; i++) {                                 // small frilled arms about the mouth
    an = i * 1.5708 + m.seed * 2.3; ca = Math.cos(an); sa = Math.sin(an);
    var wig = Math.sin(t * 1.1 + i * 1.7 + m.seed) * R * 0.09;
    c.moveTo(0, 0); c.bezierCurveTo(ca * rx * 0.3, sa * ry * 0.3, ca * rx * 0.34 - sa * wig, sa * ry * 0.34 + ca * wig, ca * rx * 0.5 + wig, sa * ry * 0.5 + R * 0.1);
  }
  c.stroke();
}

// ---------- schooling fish ----------
function School(n, hue, size) {
  n = clamp(Math.round(n * 0.5), 14, 44);                    // a few fish with water between them read as a shoal; many read as a blot
  this.hue = hue; this.size = size; this.b = [];
  var cx = rnd(W * 0.25, W * 0.75), cy = rnd(H * 0.3, H * 0.6);
  for (var i = 0; i < n; i++) this.b.push({ x: cx + rnd(-1, 1) * U * 0.27, y: cy + rnd(-1, 1) * U * 0.135, vx: U * rnd(0.06, 0.1), vy: rnd(-1, 1) * U * 0.02, ph: rnd(0, 6.28), k: rnd(0.85, 1.15), z: 10, dz: rnd(-0.22, 0.22), far: 0.5, vis: 1 });
  this.split = 10;                                            // distance of the main animal, learnt from draw()
}
School.prototype.step = function (dt, t, threats, yMin, yMax) {
  var b = this.b, n = b.length, i, j, gx = 0, gy = 0;
  var breath = 1 + 0.2 * Math.sin(t * 0.31 + this.hue);       // the whole group loosens and draws in
  // the whole body swims toward and away from us: distant it is small, dim and tight; near it opens out
  var deepness = 0.5 + 0.5 * Math.sin(t * 0.13 + this.hue), room = mix(1.2, 0.68, deepness) * breath;
  var near = U * 0.17, sep = U * 0.056 * room, vmax = U * 0.17, vmin = U * 0.06, rx = U * 0.27 * room, ry = U * 0.135 * room;
  var ax = W * (0.5 + 0.42 * Math.sin(t * 0.115 + this.hue)), ay = mix(yMin, yMax, 0.5 + 0.38 * Math.sin(t * 0.173 + this.hue * 2));   // long sweeps across the frame
  for (i = 0; i < n; i++) { gx += b[i].x / n; gy += b[i].y / n; }
  for (i = 0; i < n; i++) {
    var p = b[i], cx = 0, cy = 0, vx = 0, vy = 0, sx = 0, sy = 0, cnt = 0, crowd = 0;
    for (j = 0; j < n; j++) if (j !== i) {
      var o = b[j], dx = o.x - p.x, dy = o.y - p.y, d2 = dx * dx + dy * dy;
      if (d2 < near * near) {
        cnt++; cx += o.x; cy += o.y; vx += o.vx; vy += o.vy;
        if (d2 < sep * sep) { var d = Math.sqrt(d2) + 0.01; sx -= dx / d * (sep - d); sy -= dy / d * (sep - d); if (j < i && d < sep * 0.6) crowd++; }
      }
    }
    // the group as a whole is led around by one wandering point, so following it never squeezes the fish together
    var fx = (ax - p.x) * 0.02 + (ax - gx) * 0.22, fy = (ay - p.y) * 0.02 + (ay - gy) * 0.26, out = Math.sqrt((p.x - gx) * (p.x - gx) / (rx * rx) + (p.y - gy) * (p.y - gy) / (ry * ry));
    if (out > 1) { var back = Math.min(1.5, out - 1) * 0.9; fx += (gx - p.x) * back; fy += (gy - p.y) * back; }
    if (cnt) { fx += (cx / cnt - p.x) * 0.2 + (vx / cnt - p.vx) * 2 + sx * 16; fy += (cy / cnt - p.y) * 0.2 + (vy / cnt - p.vy) * 2 + sy * 16; }
    for (j = 0; j < threats.length; j++) {
      var th = threats[j], tx = p.x - th.x, ty = p.y - th.y, td = Math.sqrt(tx * tx + ty * ty) + 0.01;
      if (td < th.r) { var push = (1 - td / th.r) * U * 9; fx += tx / td * push; fy += ty / td * push; }
    }
    if (p.y < yMin) fy += (yMin - p.y) * 3; if (p.y > yMax) fy -= (p.y - yMax) * 3;
    if (p.x < W * 0.08) fx += (W * 0.08 - p.x) * 4; else if (p.x > W * 0.92) fx -= (p.x - W * 0.92) * 4;   // turn back before leaving the frame
    p.vx += fx * dt; p.vy += fy * dt * 0.7;
    var sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy) || 1, lim = sp > vmax * 2.4 ? vmax * 2.4 : sp < vmin ? vmin : sp;
    lim = mix(lim, clamp(lim, vmin, vmax), dt * 1.5);               // bursts decay back to cruising speed
    p.vx = p.vx / sp * lim; p.vy = p.vy / sp * lim;
    p.x += p.vx * dt; p.y += p.vy * dt; p.ph += dt * (7 + lim / U * 40);
    if ((p.x < 0 && p.vx < 0) || (p.x > W && p.vx > 0)) p.vx = -p.vx;       // even a fright does not drive them out of sight
    p.far = clamp(deepness + p.dz, 0, 1); p.z = this.split * (1 + (p.far - 0.5) * 0.9);   // either side of the animal: behind it when deep, in front when near
    p.vis += ((crowd ? (crowd > 1 ? 0.15 : 0.45) : 1) - p.vis) * Math.min(1, dt * 3);   // where two cross, one fades back
  }
};
// Each fish is one fine dash, bent a little at the tail; distance makes it shorter and fainter.
School.prototype.draw = function (c, zNear, zFar) {
  var b = this.b, L = this.size, deep = this.deep, px = W / cols;
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (zFar > 1e8 && zNear > 0) this.split = zNear;
  for (var i = 0; i < b.length; i++) {
    var p = b[i]; if (zNear !== undefined && (p.z < zNear || p.z >= zFar)) continue;
    var far = deep ? p.far : 0.3, side = Math.abs(p.vx) / (Math.sqrt(p.vx * p.vx + p.vy * p.vy) || 1);   // side: 1 broadside, 0 wheeling
    var a = Math.atan(clamp(p.vy * 0.55 / (Math.abs(p.vx) + 0.01), -0.75, 0.75)) * (p.vx < 0 ? -1 : 1) + (p.vx < 0 ? Math.PI : 0), l = Math.max(px * 1.8, L * p.k * mix(1.1, 0.38, far) * (0.45 + 0.55 * side));   // drawn flatter than it swims: dashes, not pickets
    var cs = Math.cos(a), sn = Math.sin(a), ta = a + Math.sin(p.ph) * 0.35, flash = 0.5 + 0.5 * Math.sin(a * 2 + p.ph * 0.15 + i);
    var mx = p.x - cs * l * 0.18, my = p.y - sn * l * 0.18;
    c.strokeStyle = hsl(this.hue + flash * 12, 38, mix(56, 42, far) + 12 * flash * flash * flash, mix(0.9, 0.36, far) * p.vis * (0.6 + 0.4 * side));
    c.lineWidth = px * mix(1.05, 0.7, far);
    c.beginPath(); c.moveTo(p.x + cs * l * 0.5, p.y + sn * l * 0.5); c.lineTo(mx, my); c.lineTo(mx - Math.cos(ta) * l * 0.32, my - Math.sin(ta) * l * 0.32); c.stroke();
  }
};

// ---------- drifting motes ----------
// Drifting specks at three depths: many faint far ones, some nearer, and a few large soft ones close by.
function Motes(n) {
  this.p = []; n = Math.round(n * 1.3);
  for (var i = 0; i < n; i++) { var u = i / n, d = u < 0.7 ? 0 : u < 0.96 ? 1 : 2; this.p.push({ x: rnd(0, W), y: rnd(0, H), d: d, z: d === 0 ? rnd(0.15, 0.4) : d === 1 ? rnd(0.6, 1) : rnd(1.8, 2.6), ph: rnd(0, 6.28) }); }
}
Motes.prototype.draw = function (c, dt, t, hue, drift) {
  var px = W / cols, py = H / rows;
  for (var i = 0; i < this.p.length; i++) {
    var p = this.p[i], tw = 0.5 + 0.5 * Math.sin(t * 0.8 + p.ph * 5);
    p.x += (drift + Math.sin(t * 0.2 + p.ph) * 6) * dt * p.z; p.y += (Math.cos(t * 0.13 + p.ph * 2) * 5 - 2) * dt * p.z;
    if (p.x > W) p.x -= W; if (p.x < 0) p.x += W; if (p.y < 0) p.y += H; if (p.y > H) p.y -= H;
    c.fillStyle = hsl(hue, 60, 80, p.d === 0 ? 0.07 + 0.05 * tw : p.d === 1 ? 0.12 + 0.16 * tw : 0.05 + 0.05 * tw);
    var k = p.d === 2 ? 2 : 1;                             // kept to whole cells, so a speck is a dot and not a dash
    c.fillRect(Math.floor(p.x / px) * px, Math.floor(p.y / py) * py, px * k, py * (k > 1 ? 1 : k));
  }
};
