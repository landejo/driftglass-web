// ================= scene: bloom =================
var bloom = {
  top: function () { return hslRgb(baseHue, 0.7, 0.085); }, bot: function () { return hslRgb(baseHue + 22, 0.8, 0.012); }, rays: 0.1,
  init: function () {
    var n = clamp(Math.round(W * H / 260000), 3, 9), i;
    this.m = [];
    this.passes = 0;
    var lead = [0, 1, 2].sort(function () { return Math.random() - 0.5; });
    this.cast = lead.concat([1, 0, 2, 1, 2, 1]);             // one of each family up front; far water runs blue and violet
    var side = Math.random() < 0.5 ? 0.33 : 0.67;              // the lead animal starts on a third, its second across from it
    for (i = 0; i < n; i++) {
      var m = this.spawn(i);
      if (i < 2) {                                             // the two leads tip in toward open water
        var at = i ? 1 - side : side;
        m.th = m.lean = Math.abs(m.lean) * (at < 0.5 ? 1 : -1);
        placeMedusa(m, W * at, H * (i ? 0.56 : 0.36));
      }
      else this.place(m, 0.12, 0.9);                           // each of the rest takes the roomiest water left
      this.m.push(m);
    }
    this.m.sort(function (a, b) { return a.z - b.z; });   // far ones are drawn first
    this.motes = new Motes(Math.round(W * H / 9000));
  },
  // A fixed cast by depth: a lead, a second, and ever smaller and dimmer ones far behind. Every other time the lead
  // or second comes round again it passes close.
  spawn: function (slot) {
    var depth = [1, 0.84, 0.62, 0.5, 0.4, 0.32, 0.26, 0.22, 0.2][slot], size = [0.158, 0.122, 0.092, 0.072, 0.06, 0.05, 0.044, 0.042, 0.04][slot];
    if (slot < 2 && this.passes++ % 4 === 2) size = 0.2;
    var fam = this.cast[slot], m = newMedusa(depth, U * size, fam, fam === 1 && (slot === 2 || slot === 3 || slot === 8));
    m.slot = slot;
    // each place in the cast keeps its own attitude, so no two near each other in size sit at the same angle
    m.lean = [0.68, 0.52, 0.86, 0.2, 0.64, 0.38, 0.95, 0.24, 0.55][slot] * (Math.random() < 0.5 ? -1 : 1) * rnd(0.9, 1.1);
    m.th = m.lean;
    return m;
  },
  // Of a handful of random spots between heights y0 and y1, take the one farthest from the other animals.
  // Sideways room counts for more than height, so they do not stack into columns.
  place: function (m, y0, y1) {
    var best = -1, bx = 0, by = 0, k, i;
    for (k = 0; k < 40; k++) {
      var x = rnd(m.R * 1.2, Math.max(m.R * 1.3, W - m.R * 1.2)), y = H * rnd(y0, y1), room = 1e9;
      for (i = 0; i < this.m.length; i++) {
        var o = this.m[i]; if (o === m) continue;
        var dx = (x - o.x) / (m.R + o.R), dy = (y - o.y) / (m.R + o.R) * 0.6;
        room = Math.min(room, Math.sqrt(dx * dx + dy * dy));
      }
      if (room > best) { best = room; bx = x; by = y; }
    }
    placeMedusa(m, bx, by);
  },
  // Neighbours ease each other aside (mostly sideways, counting the trailing length below each bell).
  spread: function (dt) {
    var a = this.m, i, j;
    for (i = 0; i < a.length; i++) {
      var p = a[i], edge = p.R * 1.1;
      if (p.x < edge * 1.6) p.lean = Math.abs(p.lean); else if (p.x > W - edge * 1.6) p.lean = -Math.abs(p.lean);   // head back inward
      if (p.x < edge) p.vx += (edge - p.x) * 0.3 * dt; else if (p.x > W - edge) p.vx -= (p.x - W + edge) * 0.3 * dt;
      for (j = i + 1; j < a.length; j++) {
        var q = a[j], reach = p.R + q.R, dx = q.x - p.x, dy = q.y - p.y;
        var e = Math.sqrt(dx * dx / (reach * reach * 1.7) + dy * dy / (reach * reach * 5));
        if (e >= 1) continue;
        var push = (1 - e) * reach * 0.22 * dt * (Math.abs(p.z - q.z) > 0.3 ? 0.4 : 1), side = dx < 0 ? -1 : 1, up = dy < 0 ? -1 : 1;
        p.vx -= side * push; q.vx += side * push; p.vy -= up * push * 0.35; q.vy += up * push * 0.35;
      }
    }
  },
  draw: function (c, dt, t) {
    c.globalCompositeOperation = 'lighter';
    this.motes.draw(c, dt, t, baseHue + 10, 10);
    this.spread(dt);
    for (var i = 0; i < this.m.length; i++) {
      var m = this.m[i];
      stepMedusa(m, dt, t);
      // one that has risen out of sight comes back lower down, emerging gradually from the murk
      // (it waits until its trailing length has followed it out, then the newcomer rises in from under the frame)
      if (m.y < -m.R * 4 || m.y > H + m.R * 2 || m.x < -m.R * 2 || m.x > W + m.R * 2) {
        m = this.m[i] = this.spawn(m.slot); this.place(m, 0.9, 1); placeMedusa(m, m.x, H + m.R * 0.6); m.vy = -0.35 * m.R; m.born = 0;
      }
      m.born = Math.min(1, (m.born === undefined ? 1 : m.born) + dt / 5);
      m.fade = m.born * ss(-4, 0, m.y / m.R);                   // and thins away as it leaves by the top, never popping
      drawMedusa(c, m, t);
    }
    c.globalCompositeOperation = 'source-over';
  },
  stat: function () { return this.m.length + ' jellyfish adrift'; }
};
