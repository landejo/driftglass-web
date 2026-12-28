// ================= 3D swimmers: the great white and the humpbacks =================
// Each animal is a real mesh: rings lofted along a spine plus flat fins. A travelling wave bends it in the
// vertex shader (side to side for the shark, up and down for a whale); the fragment shader paints it.
var VS_SWIM = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec3 aUV;
uniform mat4 uVP, uM; uniform float uPhase, uBend, uAxis, uAmp, uPow, uWave, uFlap, uSweep, uKy, uKp, uTwist, uFlex, uKind; uniform vec2 uNeck;
uniform vec3 uFinL, uFinR;                       // each fore flipper's pose: sweep back, droop, feather (radians)
uniform vec4 uPivot;                             // shoulder joint (x, y, |z|); w = 1 when flippers are posed as rigid limbs
out vec3 vN, vW, vUV, vOP, vON;                   // vOP, vON: position and normal before any posing, for markings
// A ray's wing is a curved strip of fixed length: its slope at each point along the span, summed from root to tip.
// The wave leaves the shoulder, reaches the tip later, and the trailing edge follows the leading edge.
float slope(float r, float s, float amp){ float k = pow(max(r - .1, 0.) / .9, .8); return k * (amp * sin(uPhase - 1.7 * r - 1.3 * (s - .3)) + .1); }
vec2 along(float r, float s, float amp){ vec2 c = vec2(0.); float d = r / 8.; for (int i = 0; i < 8; i++) { float a = slope((float(i) + .5) * d, s, amp); c += vec2(sin(a), cos(a)) * d * .62; } return c; }
void main(){
  vec3 p = aPos, n = aNrm; vOP = aPos; vON = aNrm;
  float s = aUV.x;
  if (aUV.z > 1.5 && uPivot.w > .5) {            // a flipper turns about its shoulder and keeps its length
    float sz = sign(aPos.z), c, k;
    vec3 piv = vec3(uPivot.xy, uPivot.z * sz), q = p - piv;
    q.z *= sz; n.z *= sz;                        // work as if on the right side
    vec3 A = sz > 0. ? uFinR : uFinL;
    float w = clamp(q.z / .2, 0., 1.), th = A.z * (.6 + .4 * w);            // feather: the leading edge drops, more at the tip
    c = cos(th); k = sin(th);
    q.xy = vec2(c * q.x + k * q.y, -k * q.x + c * q.y); n.xy = vec2(c * n.x + k * n.y, -k * n.x + c * n.y);
    float d = A.y + (uFlex + .3) * w * w;        // droop: the tip swings down; the outer half bends further, as at a wrist
    c = cos(d); k = sin(d);
    q.yz = vec2(c * q.y - k * q.z, k * q.y + c * q.z); n.yz = vec2(c * n.y - k * n.z, k * n.y + c * n.z);
    c = cos(A.x); k = sin(A.x);                  // sweep: the tip swings back toward the tail
    q.xz = vec2(c * q.x - k * q.z, k * q.x + c * q.z); n.xz = vec2(c * n.x - k * n.z, k * n.x + c * n.z);
    q.z *= sz; n.z *= sz;
    p = q + piv;
    s = .5 - uPivot.x;                           // the whole flipper rides the body's motion at the shoulder
  }
  if (uKind < .5 && uFlex > 0.) {                                             // the close shark: the lower jaw swings down about its corner, the snout lifts a little
    float w = aUV.z < -1.5 ? -2. - aUV.z : clamp(-aUV.z, 0., 1.), a = uFlex * (.22 * smoothstep(.24, .06, s) - w), c = cos(a), k = sin(a); vec2 q = p.xy - vec2(.370, -.047); q.x -= .030 * uFlex * w;
    p.xy = vec2(.370, -.047) + vec2(c * q.x - k * q.y, k * q.x + c * q.y); n.xy = vec2(c * n.x - k * n.y, k * n.x + c * n.y);
  }
  s = max(s, 0.);
  float amp = .005 + uAmp * pow(s, uPow), ph = s * uWave - uPhase;
  float d2 = amp * sin(ph), dds = uAmp * uPow * pow(max(s, 1e-4), uPow - 1.) * sin(ph) + amp * uWave * cos(ph);
  if (uKind > 1.5 && uKind < 2.5) {                                            // a dolphin: the head nods against the beat, and the fluke tips trail behind the stroke
    float h = max(0., 1. - s / .34), e = aUV.z > .5 && aUV.x > .86 ? abs(aPos.z) / .15 : 0.;
    d2 += uAmp * (.20 * h * h * sin(uPhase - .5) - .26 * e * e * cos(uWave - uPhase)); dds -= uAmp * 1.18 * h * sin(uPhase - .5);
  }
  if (uKind > 1.5 && uKind < 2.5 && s > .86 && aUV.z < 1.5) {                  // the flukes hinge on the tail stock, tilting to meet the water on each stroke
    float a = uAmp * 3.4 * cos(uWave - uPhase - .5) * smoothstep(.86, .93, s); p.y += a * (s - .86); dds += a;
  }
  float b = uBend * (s - .4) * (s - .4), bds = 2. * uBend * (s - .4);
  p.z += b; n = vec3(n.x + bds * n.z, n.y, n.z - bds * n.x);                  // x runs snout-to-tail as -s
  if (uAxis < .5) { p.z += d2; n = vec3(n.x + dds * n.z, n.y, n.z - dds * n.x); }
  else { p.y += d2; n = vec3(n.x + dds * n.y, n.y - dds * n.x, n.z); }
  if (uKind > 2.5) {                                                           // a ray: the whole width of the animal bends, the body hardly, the tips most
    float sg = sign(aPos.z), r = abs(aPos.z) / .62, amp = uFlap * (1. + uSweep * sg), a = slope(r, s, amp), ca = cos(a), sa = sin(a), no = n.z * sg;
    vec2 c = along(r, s, amp); float dh = (along(r, s + .03, amp).x - c.x) / .03;
    p.z += sg * (c.y - p.y * sa - abs(aPos.z)); p.y = c.x + p.y * ca;
    n = vec3(n.x + dh * n.y, n.y * ca + no * sa, sg * (no * ca - n.y * sa));
    float w = max(s - .62, 0.), w2 = w * w;                                    // the tail lies along the water the ray has just come through (uFinL: across, up: how it curves; uFinR: a ripple running down it)
    if (aUV.z < .5 && w > 0.) {
      p.z += uFinL.x * w2 + uFinL.y * w2 * w + .055 * w * sin(uFinR.y - 3.4 * w); p.y += uFinL.z * w2 + uFinR.x * w2 * w + uFinR.z * w * sin(uPhase - .9 - 3.8 * w);
      n.x += (2. * uFinL.x * w) * n.z + (2. * uFinL.z * w) * n.y; }
    p.y -= .035 * uFlap * sin(uPhase - .5);                                     // the body rides against the beat
  } else if (aUV.z > 1.5 && uPivot.w < .5) { float reach = max(0., abs(aPos.z) - .08); p.y += uFlap * reach; p.x -= uSweep * reach; }   // a whale's long flippers scull
  float ta = uTwist * p.x, ct = cos(ta), st = sin(ta);                         // twist about the spine
  p.yz = vec2(p.y * ct - p.z * st, p.y * st + p.z * ct); n.yz = vec2(n.y * ct - n.z * st, n.y * st + n.z * ct);
  if (p.x > .2 && abs(uNeck.x) > .002) {                                       // the neck turns ahead of the body
    float k = uNeck.x / .3, a = k * (p.x - .2), r = 1. / k - p.z, ca = cos(a), sa = sin(a);
    p = vec3(.2 + sa * r, p.y, 1. / k - ca * r); n = vec3(n.x * ca - n.z * sa, n.y, n.x * sa + n.z * ca);
  }
  if (p.x > .2 && abs(uNeck.y) > .002) {
    float k = uNeck.y / .3, a = k * (p.x - .2), r = 1. / k - p.y, ca = cos(a), sa = sin(a);
    p = vec3(.2 + sa * r, 1. / k - ca * r, p.z); n = vec3(n.x * ca - n.y * sa, n.x * sa + n.y * ca, n.z);
  }
  if (abs(uKy) > .002) {                                                       // bend sideways along an arc, as a body following a turn
    float a = uKy * p.x, r = 1. / uKy - p.z, ca = cos(a), sa = sin(a);
    p = vec3(sa * r, p.y, 1. / uKy - ca * r); n = vec3(n.x * ca - n.z * sa, n.y, n.x * sa + n.z * ca);
  }
  if (abs(uKp) > .002) {                                                       // and up or down
    float a = uKp * p.x, r = 1. / uKp - p.y, ca = cos(a), sa = sin(a);
    p = vec3(sa * r, 1. / uKp - ca * r, p.z); n = vec3(n.x * ca - n.y * sa, n.x * sa + n.y * ca, n.z);
  }
  vec4 w4 = uM * vec4(p, 1.);
  vW = w4.xyz; vN = mat3(uM) * normalize(n); vUV = aUV; gl_Position = uVP * w4;
}`;
var FS_SWIM = `#version 300 es
precision highp float;
in vec3 vN, vW, vUV, vOP, vON; uniform float uT, uFogK, uKind, uClipY, uAbove, uFlex, uRag; uniform vec4 uHide; uniform vec3 uMark; out vec4 o;   // uHide: a ray's back colour, and its pattern in w; uMark: the colour of the pattern
float nz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec4 h = fract(sin(vec4(0., 1., 57., 58.) + i.x + i.y * 57.) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
float net(vec3 p, float t){                                                   // rippled sunlight: the wavering seams of an irregular cell pattern, here broad, there fine, broken by gaps
  p += .32 * vec3(sin(p.y * 1.7 + t * .5), sin(p.z * 1.9 - t * .4), sin(p.x * 1.6 + t * .3)); vec3 i = floor(p), f = fract(p); float a = 9., b = 9.;
  for (int k = 0; k < 27; k++) {
    vec3 g = vec3(float(k % 3), float((k / 3) % 3), float(k / 9)) - 1., c = i + g, h = fract(sin(vec3(dot(c, vec3(127.1, 311.7, 74.7)), dot(c, vec3(269.5, 183.3, 246.1)), dot(c, vec3(113.5, 271.9, 124.6)))) * 43758.5453);
    float d = length(g + .5 + .42 * sin(t * .7 + 6.283 * h) - f); if (d < a) { b = a; a = d; } else b = min(b, d);
  }
  float r = nz(p.xz * .83 + p.y * .61 + 3.), q = nz(p.zy * .71 - p.x * .47 + 11.), w = mix(.05, .24, r * r) + .6 * fwidth(p.y + p.x);
  return smoothstep(w, w * .15, b - a) * smoothstep(.30, .62, q) * (.45 + .75 * r) * smoothstep(.9, .3, fwidth(b - a) * 2.);
}
void main(){
  float lap = uRag * (.5 + .28 * sin(vW.x * 2.3 + uT * 2.9 + vW.z) + .22 * sin(vW.x * 6.1 - uT * 4.3 + vW.z * 2.7));   // the water laps up the body unevenly
  bool dolphin = uKind > 1.5 && uKind < 2.5;
  if (dolphin ? vW.y > uClipY + lap : vW.y < uClipY + lap) discard;             // hidden by the sea surface: seen from above for a whale, from beneath for a dolphin
  vec3 n = normalize(vN); if (!gl_FrontFacing && vUV.y < 1.5) n = -n;   // fins carry their own outward normals
  float s = vUV.x, v = vUV.y, fin = vUV.z, oy = normalize(vON).y, special = step(2.5, v);   // v above 2.5 marks eyes, noses and knobs
  vec3 base, under = vec3(.93, .96, .98); float trace = 0., backside = 0.;
  bool face = uKind < .5 && uFlex > 0.; float close = face ? smoothstep(6., 3.4, length(vW)) : 0.;   // the close shark, and how much of its fine detail to draw
  if (uKind < .5) {                                                             // great white
    float line = -.14 + .06 * sin(s * 37.) + .04 * sin(s * 83. + 1.7) + .1 * smoothstep(.6, .9, s), jag = nz(vec2(s * 52., v * 3.)) + .5 * nz(vec2(s * 131., v * 7.)) - .75;
    if (face) line = mix(-.06 - .16 * smoothstep(.03, .10, s) + .17 * exp(-pow((s - .175) / .028, 2.)), line, smoothstep(.17, .27, s)) + .24 * jag;
    vec3 slate = face ? mix(vec3(.24, .30, .37), vec3(.095, .128, .165), close) : vec3(.24, .30, .37);
    base = mix(slate, under * (face ? .95 : .74), 1. - smoothstep(line - (face ? .025 : .08), line + (face ? .025 : .07), v + .09 * jag + .10 * sin(s * 13. + 2.) * sin(s * 29.)));
    if (fin > .5) base = mix(slate, vec3(.80, .85, .88) * (face ? .42 : 1.), smoothstep(.25, .7, -oy) * step(1.5, fin));
    else if (fin < -1.5) base = mix(vec3(.26, .10, .10), vec3(.020, .006, .009), max(smoothstep(.02, .10, -2. - fin) * smoothstep(1., .90, -2. - fin), smoothstep(.10, .125, s)));   // inside the mouth: gums, then dark
    else {
      float gs = (s - .192 + .035 * v - .035 * (v - .05) * (v - .05)) / .0225, gi = floor(gs), gv = abs(v - .06 + .025 * gi);   // five gill slits: short, raked, bowed, each a little shorter than the last
      if (face) gs += .16 * (nz(vec2(v * 9., gi)) - .5);
      float slit = smoothstep(face ? .19 : .27, face ? .07 : .12, abs(fract(gs) - .5)) * step(0., gi) * step(gi, 4.) * smoothstep(.40 - .035 * gi, .26 - .035 * gi, gv);
      base *= 1. - .88 * slit * smoothstep(.9, .4, fwidth(gs));
      if (!face) base = mix(base, vec3(.01), smoothstep(1.15, .85, length(vec2((s - .098) / .015, (v - .26) / .24))));
      base += vec3(.16, .19, .22) * smoothstep(.13, .03, s) * step(line, v);                    // the snout catches the light
      if (face) {
        base *= 1. - .34 * close * smoothstep(-.42, -.70, v) * smoothstep(.045, .065, s) * smoothstep(.165, .130, s);     // the lips in their own shade, so that the teeth stand out
        vec2 q = vec2(s - .043, vOP.y - .0075); q = vec2(q.x * .82 - q.y * .57, q.x * .57 + q.y * .82);      // the nostril: a slanted comma with a pale flap along its front edge
        float cm = length(vec2(q.x / (.0036 + .10 * max(q.y, 0.)), q.y / .0085)), fl = length(vec2((q.x + .0052) / .0030, (q.y + .001) / .0088));
        base = mix(base, vec3(.50, .55, .60), .8 * close * smoothstep(1.2, .7, fl)); base = mix(base, vec3(.012), smoothstep(1.15, .8, cm));
        vec2 g = vec2(s, asin(clamp(v, -1., 1.)) * .042) / .0068, id = floor(g), h = fract(sin(vec2(dot(id, vec2(127.1, 311.7)), dot(id, vec2(269.5, 183.3)))) * 43758.5453);
        base *= 1. - .9 * step(.55, fract(h.x * 7.7)) * smoothstep(.36, .22, length(fract(g) - .3 - .4 * h)) * smoothstep(.13, .07, s) * smoothstep(line - .15, line + .1, v) * smoothstep(2.6, 1.7, length(vW));   // pores on the snout
        base += .11 * close * smoothstep(.026, .012, length(vOP.xy - vec2(.402, .028))) * step(line + .1, v);                        // paler skin round the eye
        base *= 1. - .35 * smoothstep(.0035, .001, abs(vOP.y + .034 - 1.3 * (s - .138))) * smoothstep(.130, .136, s) * smoothstep(.164, .150, s) * close;                                          // the crease behind the mouth
      } else base *= 1. - .93 * smoothstep(.010, .004, abs(s - (.07 + .085 * (v + 1.) * (v + 1.) * 2.2))) * step(v, -.42) * step(.05, s);
      if (!face) base *= 1. - .5 * smoothstep(.004, .001, abs(s - .028)) * smoothstep(.25, .05, abs(v + .15));
    }
  } else if (uKind < 1.5) {                                                     // humpback
    vec3 back = vec3(.20, .265, .34) * (1. - .35 * uAbove);
    float jaw = -.02 - .07 * smoothstep(0., .1, s) - .46 * smoothstep(.10, .205, s), head = 1. - smoothstep(.17, .27, s);   // the mouth: nearly straight from the tip, then plunging below the eye
    float line = -.3 + .1 * sin(s * 23.) + .06 * sin(s * 61. + .8) - .5 * smoothstep(.5, .8, s);
    line = mix(line, jaw - .1, head);
    float belly = 1. - smoothstep(line - .06, line + .06, v);
    base = mix(back, under, belly);
    if (fin > 1.5) base = mix(vec3(.9, .93, .95), back, smoothstep(.2, .6, oy) * .7);            // long white flippers, darker above
    else if (fin > .5) base = mix(back, under, smoothstep(.2, .7, -oy) * .85);                    // flukes: white beneath
    else {
      float pleat = smoothstep(.3, .1, abs(fract(asin(clamp(v, -1., 1.)) * 3.6) - .5)) * smoothstep(.03, .07, s) * smoothstep(.56, .46, s) * step(v, -.05);   // throat grooves
      base *= 1. - .62 * pleat * belly;
      base *= 1. - .92 * smoothstep(.0085, .004, abs(v - jaw) * mix(.02, .1, smoothstep(0., .2, s))) * step(s, .21) * step(.012, s);   // jaw line
      base = mix(base, vec3(.60, .68, .74), .8 * smoothstep(1.15, .8, length(vec2((s - .196) / .030, (v + .10) / .30))));             // pale skin round the eye
      base *= .86 + .14 * sin(s * 47. + v * 9.) * sin(s * 13. - v * 21.);                           // mottling
    }
  }
  if (uKind > 2.5) {                                                            // a ray: a dark back, plain or boldly marked, over a pale plain belly
    float top = smoothstep(-.08, .16, oy), a = abs(vOP.z), edge = fin > 2.5 ? fin - 3. : .2, mark = 0.;   // edge: how far in from the rim, carried by the mesh
    trace = fin > 2.5 ? smoothstep(.030, .010, edge) : 0.;
    backside = top;
    vec2 g = vec2((s - .07) / .185, a / .215); float row = floor(g.x); g.y += .5 * mod(row, 2.);   // spots in staggered rows, the same on both sides
    vec2 id = vec2(row, floor(g.y + .5)), q = (vec2(fract(g.x) - .5, g.y - id.y) + .13 * vec2(sin(id.y * 5.1 + row * 2.3), sin(row * 3.7 + id.y))) * vec2(.185, .215);
    float inset = smoothstep(.030, .050, edge);
    if (uHide.w > 2.5) mark = smoothstep(.1, .5, sin(s * 30. - a * 9. + 1.1 * sin(a * 13.))) * smoothstep(.04, .07, a);   // tiger: wavy bars out from the spine
    else if (uHide.w > .5) { float w = uHide.w > 1.5 ? .070 + .010 * sin(row * 2.9 + id.y * 4.) : .050; mark = smoothstep(w + .006, w - .006, length(q)); }     // leopard: large dark spots; eagle: pale ones
    vec3 back = mix(uHide.rgb, uMark, mark * inset), belly = mix(vec3(.96, .93, .85), uHide.rgb, .10) * mix(1., .76, smoothstep(.08, .42, a));   // the body stands out from the thinner wings
    belly = mix(uHide.rgb * .9 + .08, belly, fin > 2.5 ? smoothstep(.025, .10, edge) : 1.);                             // a soft darker margin
    base = mix(belly, back, top);
    if (fin < .5) base = mix(uHide.rgb, vec3(.60, .60, .57), .6);                // the tail
  } else if (dolphin) {                                                         // dark cape, grey flank, pale belly, each melting into the next
    vec3 cape = vec3(.205, .262, .325), flank = vec3(.43, .51, .59), pale = vec3(.93, .96, .98);
    float q = (s - .43) / .17, cl = .50 - .36 * exp(-q * q) - .20 * smoothstep(.16, .06, s);          // the cape dips lowest under the dorsal fin
    float bl = -.34 - .34 * smoothstep(.5, .8, s) + .07 * sin(s * 17.), jaw = -.16 + .26 * smoothstep(.08, .135, s);   // the mouth runs back along the beak and turns up at its corner
    bl = mix(bl, -.22, smoothstep(.16, .07, s));
    base = mix(flank, cape, smoothstep(cl - .17, cl + .17, v));
    base = mix(base, pale, 1. - smoothstep(bl - .15, bl + .15, v));
    if (fin > 1.5) base = mix(vec3(.23, .29, .355), vec3(.36, .43, .50), smoothstep(.1, .7, -oy));     // flippers
    else if (fin > .5) base = s > .8 ? mix(cape, vec3(.52, .60, .67), smoothstep(.1, .6, -oy)) : cape * 1.05;   // flukes, greyer beneath; dorsal fin
    else {
      base = mix(base, pale * .92, smoothstep(.12, .098, s) * smoothstep(jaw + .03, jaw - .05, v));  // a pale lower jaw under a dark upper one
      base *= 1. - .8 * smoothstep(.10, .03, abs(v - jaw)) * step(s, .134) * step(.012, s);           // the line of the mouth
      base *= 1. - .5 * smoothstep(.011, .004, abs(s - .091 - .012 * (1. - v))) * smoothstep(-.05, .2, v);   // the crease where beak meets melon
      base = mix(base, vec3(.62, .70, .77), .85 * smoothstep(1.2, .75, length(vec2((s - .152) / .034, (v - .13) / .42))));   // paler skin round the eye
      base = mix(base, cape, .55 * smoothstep(.10, .04, abs(v + .05 + (s - .15) * 3.6)) * smoothstep(.155, .175, s) * smoothstep(.25, .21, s));   // a dusky stripe from eye to flipper
    }
  }
  if (special > .5) base = v > 4.5 ? vec3(.46, .52, .58) : vec3(.008);           // knobs pale; eyes and nose black
  vec3 Ld = normalize(vec3(.2, 1., .35));
  float dif = .42 + .58 * max(0., dot(n, Ld)) + (abs(uKind - 1.) < .5 ? .6 : .3) * max(0., -n.y);
  vec2 cp = vW.xz * (uKind < .5 ? 1.25 : .7);
  float ca = sin(cp.x * 3. + uT * 1.2 + sin(cp.y * 2.1 + uT * .7) * 1.6) * sin(cp.y * 2.7 - uT * 1.05 + sin(cp.x * 1.7 - uT * .4) * 1.6);
  ca = pow(max(ca, 0.), 1.3) * smoothstep(-.1, .6, n.y) * 1.1 * (1. - uAbove) * (1. - .75 * step(2.5, uKind));
  float dist = length(vW), rim = pow(1. - abs(dot(n, normalize(-vW))), 3.) * (uKind > 2.5 ? .5 : .22) * (1. - special);
  vec3 col = base * (dif + ca) + rim * vec3(.5, .75, 1.);
  float facing = abs(dot(n, normalize(-vW)));
  if (uKind < .5 && special < .5) {                                             // a round flank: fullest where it faces us, turning away to shade above and below, and never quite even along its length
    float mot = sin(s * 23. + v * 4.) * sin(s * 11. - v * 7. + 1.) + .6 * sin(s * 57. - v * 13.);
    col = base * (.10 + .74 * pow(facing, 1.9) + .34 * smoothstep(-.1, 1., n.y) + ca) * (1. + .13 * mot) * mix(1., .6, smoothstep(-.15, -1., oy) * step(fin, .5));
    col += pow(1. - facing, 2.5) * smoothstep(-.1, .7, n.y) * vec3(.20, .30, .38);
    float th = net(vW * (face ? 5.2 : 2.6), uT) * smoothstep(.12, .72, oy) * mix(1., .3, smoothstep(.34, .60, s)) * step(fin, .5);                                  // threads of sunlight over the head and back
    if (face) {
      vec3 lit = base * (.34 + .46 * pow(facing, 1.3) + .40 * smoothstep(-.2, 1., n.y)) * (1. + .10 * mot) * (.80 + .4 * nz(vec2(s * 60., v * 9.))) * mix(vec3(1.), vec3(.34, .43, .54), max(smoothstep(-.20, -.95, oy), .85 * smoothstep(.15, .44, s) * smoothstep(.5, .1, oy)));   // the belly falls away to blue-grey
      if (fin < -1.5) lit = base * (.5 + .5 * facing);
      col = mix(col, lit, max(close, step(fin, -1.5))) + ((base * .6 + .42) * th * mix(.4, 1., close) + base * ca * .6) * step(-1.5, fin);
    } else col += base * th * .55;
  }
  if (face && v > 5.5) col = vec3(.90, .95, .97) * (.62 + .38 * facing);        // teeth
  else if (face && special > .5) col = vec3(.006) + smoothstep(.0040, .0026, length(vOP.xy - vec2(.4045, .0310))) * vec3(.9);   // the eye: black, with one small glint
  if (uKind > 2.5 && special < .5) {                                            // even fill on the dark back, whichever way it faces, and light caught along the outline
    col = mix(col, base * (.86 + .2 * n.y + .3 * ca), backside);
    col = mix(col, max(col, vec3(.44, .60, .74)), trace * mix(.35, .95, backside));
  }
  if (abs(uKind - 1.) < .5 && special < .5) {                                   // a dark back still has to be seen: even fill, and daylight caught along its upper edge
    float up = smoothstep(-.15, .55, n.y), edge = pow(1. - abs(dot(n, normalize(-vW))), 2.2);
    float wet = 1. - uAbove, wt = smoothstep(.45, .8, base.b) * wet, span = clamp((abs(vOP.z) - .09) / .19, 0., 1.);
    float form = .08 + .62 * pow(facing, 1.7) + .20 * max(n.y, 0.) + .10 * max(-n.y, 0.) + .3 * ca;               // white skin under water keeps its roundness
    if (fin > 1.5) form *= (1.12 - .55 * span) * (.88 + .16 * sin(vOP.x * 75. + span * 9.));
    else form *= .92 + .10 * sin(s * 31. + v * 6.) * sin(s * 12. - v * 9.);
    col = mix(max(col, base * .95), base * form, wt) + edge * (1. - .6 * wet * step(1.5, fin)) * up * vec3(.26, .38, .47) * (1. - .55 * uAbove);
  }
  if (dolphin && special < .5) {                                                // even fill, so the markings and not the shading carry the shape; daylight along the upper edge
    float edge = pow(1. - abs(dot(n, normalize(-vW))), 2.2);
    col = mix(col, base * (.92 + .16 * n.y + .35 * ca), .75) + edge * (.35 + .65 * smoothstep(-.4, .5, n.y)) * vec3(.24, .34, .41);
    col = mix(col, vec3(.85, .95, 1.), smoothstep(.16, 0., uClipY + lap - vW.y) * .8);                // white water where it breaks the surface
  }
  col += uAbove * (pow(max(dot(n, normalize(vec3(.35, .8, .45))), 0.), 14.) * .55 + .08);          // wet skin in open air
  col = mix(col, vec3(1.), uAbove * smoothstep(.45, 0., vW.y - uClipY - lap) * (.62 + .23 * sin(vW.x * 4.3 + uT * 3.7)));                     // white water where it meets the sea
  float fog = exp(-dist * uFogK);
  o = vec4(col * mix(vec3(.25, .6, .9), vec3(1.), uKind > 1.5 ? max(fog, .75) : fog) * fog, 1.);
}`;
function cr(xs, ys, x) {                                // Catmull-Rom through control points
  var i = 0; while (i < xs.length - 2 && x > xs[i + 1]) i++;
  var t = clamp((x - xs[i]) / (xs[i + 1] - xs[i]), 0, 1), p0 = ys[Math.max(0, i - 1)], p1 = ys[i], p2 = ys[i + 1], p3 = ys[Math.min(ys.length - 1, i + 2)];
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
}
function buildSwimmer(spec) {                           // spec: PS/PH profile, end, ring(s, a, hy) -> [y, z], fins
  var NS = spec.rings || 64, NR = spec.round || 28, v = [], idx = [], i, j, end = spec.end;
  function ringPoint(s, a) { var hy = Math.max(0.0015, cr(spec.PS, spec.PH, s)), yz = spec.ring(s, a, hy); return [0.5 - s, yz[0], yz[1]]; }
  for (i = 0; i <= NS; i++) {
    var s = Math.pow(i / NS, 1.15) * end;
    for (j = 0; j <= NR; j++) {
      var a = j / NR * 6.2831853, p = ringPoint(s, a), e = 0.004;
      var pa = ringPoint(s, a + e), pb = ringPoint(s, a - e), pc = ringPoint(Math.min(end, s + e), a), pd = ringPoint(Math.max(0, s - e), a);
      var ax = pa[0] - pb[0], ay = pa[1] - pb[1], az = pa[2] - pb[2], sx = pc[0] - pd[0], sy = pc[1] - pd[1], sz = pc[2] - pd[2];
      var nx = ay * sz - az * sy, ny = az * sx - ax * sz, nz = ax * sy - ay * sx, nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      if (i === 0) { nx = 1; ny = 0; nz = 0; nl = 1; }
      v.push(p[0], p[1], p[2], nx / nl, ny / nl, nz / nl, s, Math.sin(a), 0);
    }
  }
  for (i = 0; i < NS; i++) for (j = 0; j < NR; j++) { var q = i * (NR + 1) + j; idx.push(q, q + 1, q + NR + 1, q + 1, q + NR + 2, q + NR + 1); }
  spec.fins.forEach(function (f) {                      // [kind, centre, outline...] as [s, y, z]
    var pts = f.slice(1), c0 = pts[0], p1 = pts[1], p2 = pts[2], t = spec.thick || 0.006;
    var ux = -(p1[0] - c0[0]), uy = p1[1] - c0[1], uz = p1[2] - c0[2], wx = -(p2[0] - c0[0]), wy = p2[1] - c0[1], wz = p2[2] - c0[2];
    var nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    for (var side = -1; side <= 1; side += 2) {         // two faces meeting at the rim, bulging at the centre
      var b = v.length / 9;
      v.push(0.5 - c0[0] + nx * t * side, c0[1] + ny * t * side, c0[2] + nz * t * side, nx * side, ny * side, nz * side, c0[0], 2, f[0]);
      for (var k = 1; k < pts.length; k++) {
        var ox = -(pts[k][0] - c0[0]), oy = pts[k][1] - c0[1], oz = pts[k][2] - c0[2], ol = Math.sqrt(ox * ox + oy * oy + oz * oz) || 1;
        var mx = nx * side * 0.75 + ox / ol * 0.65, my = ny * side * 0.75 + oy / ol * 0.65, mz = nz * side * 0.75 + oz / ol * 0.65, ml = Math.sqrt(mx * mx + my * my + mz * mz) || 1;
        v.push(0.5 - pts[k][0], pts[k][1], pts[k][2], mx / ml, my / ml, mz / ml, pts[k][0], 2, f[0]);
      }
      for (k = 1; k < pts.length - 1; k++) idx.push(b, b + k, b + k + 1);
      idx.push(b, b + pts.length - 1, b + 1);
    }
  });
  (spec.tubes || []).forEach(function (tb) {            // [colour code, [s, y, z, ry, rz]...]: small solid parts such as eyes, ears, feet, knobs
    var pts = tb.slice(1), b = v.length / 9, N = 10, n = pts.length;
    pts.forEach(function (p, k) {
      for (var j = 0; j <= N; j++) {
        var a = j / N * 6.2831853, ca = Math.cos(a), sa = Math.sin(a), nx = k === 0 ? 1.2 : k === n - 1 ? -1.2 : 0, ny = sa / p[3], nz = ca / p[4], q = Math.sqrt(ny * ny + nz * nz);
        ny /= q; nz /= q; q = Math.sqrt(1 + nx * nx);
        v.push(0.5 - p[0], p[1] + sa * p[3], p[2] + ca * p[4], nx / q, ny / q, nz / q, p[0], tb[0], 1);
      }
    });
    for (var k = 0; k < n - 1; k++) for (var j = 0; j < N; j++) { var q = b + k * (N + 1) + j; idx.push(q, q + 1, q + N + 1, q + 1, q + N + 2, q + N + 1); }
  });
  (spec.foils || []).forEach(function (f) {             // thin solid fins: a rounded front, a sharp rear, tapering to the tip
    var n = f.le.length - 1, xs = f.le.map(function (p, k) { return k; }), NU = 18, NV = 10, U3 = f.up;
    function along(e, q) { return [0, 1, 2].map(function (k) { return cr(xs, e.map(function (p) { return p[k]; }), q * n); }); }
    for (var sd = 1; sd >= (f.both ? -1 : 1); sd -= 2) for (var face = -1; face <= 1; face += 2) {
      var b0 = v.length / 9;
      for (i = 0; i <= NU; i++) {
        var q = i / NU, A = along(f.le, q), B = along(f.te, q), dx = -(B[0] - A[0]), dy = B[1] - A[1], dz = B[2] - A[2], ch = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4, th = f.thick * (1 - 0.8 * q);
        for (j = 0; j <= NV; j++) {
          var c = j / NV; c *= c; var hh = 2.6 * Math.sqrt(c) * (1 - c) * th, sl = clamp(2.6 * th / ch * (0.5 / Math.sqrt(c + 0.004) - 1.5 * Math.sqrt(c)), -1, 2.5), nx = U3[0] * face - dx / ch * sl, ny = U3[1] * face - dy / ch * sl, nz = U3[2] * face - dz / ch * sl, nl = Math.sqrt(nx * nx + ny * ny + nz * nz);
          v.push(0.5 - A[0] + dx * c + U3[0] * hh * face, A[1] + dy * c + U3[1] * hh * face, (A[2] + dz * c + U3[2] * hh * face) * sd, nx / nl, ny / nl, nz / nl * sd, A[0] - dx * c, c, f.kind);
        }
      }
      for (i = 0; i < NU; i++) for (j = 0; j < NV; j++) { var w = b0 + i * (NV + 1) + j; idx.push(w, w + 1, w + NV + 1, w + 1, w + NV + 2, w + NV + 1); }
    }
  });
  if (spec.wing) for (var sd = -1; sd <= 1; sd += 2) for (var face = -1; face <= 1; face += 2) {   // half a ray's disc, one face of it, with enough points along it to bend smoothly
    var NR2 = 30, NC = 16, b0 = v.length / 9;
    for (i = 0; i <= NR2; i++) for (j = 0; j <= NC; j++) {
      var r0 = 0.5 - 0.5 * Math.cos(i / NR2 * 3.14159265), c0 = j / NC, h = 0.01, A = spec.wing(Math.min(1, r0 + h), c0, face), B = spec.wing(Math.max(0, r0 - h), c0, face), C = spec.wing(r0, Math.min(1, c0 + h), face), D = spec.wing(r0, Math.max(0, c0 - h), face), O = spec.wing(r0, c0, face);
      var ex = B[0] - A[0], ey = A[1] - B[1], ez = A[2] - B[2], hx = D[0] - C[0], hy2 = C[1] - D[1], hz = C[2] - D[2];
      var wx2 = ey * hz - ez * hy2, wy2 = ez * hx - ex * hz, wz2 = ex * hy2 - ey * hx, wl = (Math.sqrt(wx2 * wx2 + wy2 * wy2 + wz2 * wz2) || 1) * (wy2 * face < 0 ? -1 : 1);
      v.push(0.5 - O[0], O[1], O[2] * sd, wx2 / wl, wy2 / wl, wz2 / wl * sd, O[0], 2, 3 + spec.rim(r0, c0));
    }
    for (i = 0; i < NR2; i++) for (j = 0; j < NC; j++) { var qw = b0 + i * (NC + 1) + j; idx.push(qw, qw + 1, qw + NC + 1, qw + 1, qw + NC + 2, qw + NC + 1); }
  }
  return { v: new Float32Array(v), i: new Uint16Array(idx) };
}
function ball(code, s, y, z, r) { return [code, [s - r, y, z, r * 0.2, r * 0.2], [s - r * 0.7, y, z, r * 0.72, r * 0.72], [s, y, z, r, r], [s + r * 0.7, y, z, r * 0.72, r * 0.72], [s + r, y, z, r * 0.2, r * 0.2]]; }
function bothSides(tubes) { var o = []; tubes.forEach(function (t) { o.push(t, t.map(function (p, i) { return i ? [p[0], p[1], -p[2], p[3], p[4]] : p; })); }); return o; }
function mirrored(kind, pts) { return [-1, 1].map(function (sd) { return [kind].concat(pts.map(function (p) { return [p[0], p[1], p[2] * sd]; })); }); }
function onSkin(spec, s, deg, inset) {                   // a point on the body: s along it, deg round it from the side (90 is the top)
  var a = deg * Math.PI / 180, p = spec.ring(s, a, cr(spec.PS, spec.PH, s)); return [s, p[0] - Math.sin(a) * inset, p[1] - Math.cos(a) * inset];
}
function knob(spec, code, s, deg, r) { var p = onSkin(spec, s, deg, r * 0.25); return ball(code, p[0], p[1], p[2], r); }
var SHARK_SPEC = {
  PS: [0, .015, .04, .08, .14, .22, .30, .38, .48, .58, .68, .77, .84, .905], PH: [.0015, .0085, .0205, .041, .065, .086, .097, .098, .091, .078, .060, .041, .026, .016], end: 0.905, thick: 0.006,
  ring: function (s, a, hy) {
    var ratio = mix(1.08, 0.8, ss(0, 0.28, s)) + 0.5 * ss(0.76, 0.905, s), cy = 0.013 * (1 - ss(0, 0.3, s)) + 0.005 * ss(0.7, 0.9, s), sa = Math.sin(a);
    return [cy + hy * sa * (sa < 0 ? mix(0.78, 1, ss(0.04, 0.36, s)) : 1), hy * ratio * Math.cos(a)];
  },
  fins: [
    [1, [.43, .085, 0], [.352, .088, 0], [.385, .135, 0], [.415, .178, 0], [.445, .208, 0], [.468, .222, 0], [.478, .205, 0], [.476, .165, 0], [.484, .125, 0], [.502, .104, 0], [.515, .09, 0], [.5, .08, 0]],
    [1, [.908, .003, 0], [.872, .023, 0], [.9, .05, 0], [.922, .088, 0], [.945, .135, 0], [.968, .182, 0], [.99, .22, 0], [1.008, .24, 0], [1.022, .243, 0], [1.028, .228, 0], [1.02, .19, 0], [1.004, .145, 0], [.985, .1, 0], [.968, .06, 0], [.957, .025, 0], [.954, .002, 0],
      [.958, -.02, 0], [.968, -.05, 0], [.984, -.088, 0], [1.0, -.128, 0], [1.012, -.165, 0], [1.01, -.186, 0], [.997, -.188, 0], [.98, -.172, 0], [.955, -.135, 0], [.93, -.09, 0], [.905, -.046, 0], [.872, -.017, 0]],
    [1, [.75, .035, 0], [.728, .04, 0], [.745, .062, 0], [.76, .078, 0], [.772, .07, 0], [.78, .048, 0], [.775, .036, 0]],
    [1, [.775, -.03, 0], [.755, -.034, 0], [.772, -.055, 0], [.787, -.07, 0], [.797, -.06, 0], [.803, -.04, 0], [.8, -.03, 0]]
  ].concat(mirrored(2, [[.345, -.062, .07], [.268, -.05, .068], [.3, -.072, .105], [.345, -.1, .15], [.4, -.14, .195], [.455, -.178, .225], [.468, -.172, .215],
      [.448, -.135, .17], [.425, -.1, .12], [.4, -.075, .085], [.385, -.062, .066]]))
   .concat(mirrored(1, [[.63, -.05, .03], [.6, -.048, .032], [.625, -.07, .05], [.655, -.092, .07], [.672, -.085, .064], [.668, -.062, .04], [.66, -.05, .03]]))
};
SHARK_SPEC.tubes = bothSides([knob(SHARK_SPEC, 3, .098, 15, .0115)]);
// The close pass has its own body: the same animal with a finer, blunter head and a mouth that opens. The jaw's weight rides in the third UV
// value: 0 for the head, down to -1 for the lower jaw, and from -2 (upper lip) to -3 (lower lip) inside the mouth. uFlex opens it.
var SHARK_FACE = {
  S: [0, .005, .018, .038, .07, .10, .14, .18, .23, .30, .40], T: [.007, .0215, .0325, .0440, .0600, .0725, .0850, .0920, .0975, .1005, .098],
  B: [.007, -.0065, -.0125, -.0170, -.0300, -.0490, -.0690, -.0810, -.0890, -.0955, -.0965], Z: [.0010, .0160, .0270, .0385, .0530, .0630, .0725, .0770, .0795, .0800, .0785],
  s0: .060, s1: .130, a1: -0.80,                          // the mouth: from the middle of the front back to its corners, and how high round the body those are
  at: function (s, a) {                                   // a point on the skin, right side: a from -90 degrees (beneath) to 90 (the top)
    var sa = Math.sin(a), ca = Math.cos(a), k = ss(0.25, 0.38, s), o = SHARK_SPEC.ring(s, a, Math.max(0.0015, cr(SHARK_SPEC.PS, SHARK_SPEC.PH, s)));
    if (k >= 1) return o;
    var t = cr(this.S, this.T, s), b = cr(this.S, this.B, s), m = mix(b, t, 0.44), z = cr(this.S, this.Z, s);
    return [mix(m + sa * (sa > 0 ? t - m : m - b), o[0], k), mix(z * Math.pow(Math.max(0, ca), 0.88), o[1], k)];
  },
  skin: function (s, a) {                                 // the same with full, rolled lips
    var p = this.at(s, a), e = ss(this.s0 - 0.012, this.s0 + 0.004, s) * ss(this.s1 + 0.016, this.s1 - 0.004, s); if (e <= 0) return p;
    var d = Math.abs(a - this.lip(s)) * 0.055, k = e * ss(0, 0.5, this.lip(s) + 1.5707963) * (0.0030 * Math.exp(-(d - 0.0055) * (d - 0.0055) / 2.2e-5) - 0.0022 * Math.exp(-d * d / 6e-6) - 0.0016 * Math.exp(-(d - 0.0150) * (d - 0.0150) / 1.2e-5)); return [p[0] + k * Math.sin(a), p[1] + k * Math.cos(a) * (a < -1.5 ? 0 : 1)];
  },
  lip: function (s) { return s <= this.s0 ? -1.5707963 : mix(-1.5707963, this.a1, Math.pow(Math.min(1, (s - this.s0) / (this.s1 - this.s0)), 0.5)); }
};
function sharkFaceMesh() {
  var F = SHARK_FACE, spec = { PS: SHARK_SPEC.PS, PH: SHARK_SPEC.PH, end: SHARK_SPEC.end, thick: SHARK_SPEC.thick, rings: 1, ring: function (s, a) { return a > 1.5707963 ? [F.at(s, 3.14159265 - a)[0], -F.at(s, 3.14159265 - a)[1]] : F.at(s, a); } };
  spec.fins = SHARK_SPEC.fins.map(function (f) { return f[0] < 2 ? f : f.map(function (p, i) { return i ? [p[0], -0.055 + (p[1] + 0.055) * 0.50, p[2] * 1.22] : p; }); });   // pectorals held wider
  spec.tubes = bothSides([knob(spec, 3, 0.098, 19, 0.0092)]);
  var m = buildSwimmer(spec), v = Array.prototype.slice.call(m.v), idx = Array.prototype.slice.call(m.i, 28 * 6), S = [], i, j, sd, LO = 16, UP = 32, k;
  for (i = 0; i <= 110; i++) S.push(Math.pow(i / 110, 1.95) * spec.end);
  for (i = 0; i <= 14; i++) S.push(F.s0 + (F.s1 - F.s0) * i * i / 196);
  S.sort(function (a, b) { return a - b; });
  function nrm(s, a, low) {
    var P = low ? function (x, y) { return F.at(x, y); } : function (x, y) { return F.skin(x, y); }, e = 0.003, p = P(s, a + 0.02), q = P(s, a - 0.02), c = P(s + e, a), d = P(Math.max(0, s - e), a), h = s - e < 0 ? s + e : 2 * e;
    var ay = p[0] - q[0], az = p[1] - q[1], sy = c[0] - d[0], sz = c[1] - d[1], x = ay * sz - az * sy, y = -az * h, z = ay * h; if (s < 1e-5) return [1, 0, 0];
    var l = Math.sqrt(x * x + y * y + z * z); return l < 1e-12 ? [0, a > 0 ? 1 : -1, 0] : [x / l * (z * Math.cos(a) + y * Math.sin(a) < 0 ? -1 : 1), y / l * (z * Math.cos(a) + y * Math.sin(a) < 0 ? -1 : 1), z / l * (z * Math.cos(a) + y * Math.sin(a) < 0 ? -1 : 1)];
  }
  function quad(q, w, flip) { if (flip) idx.push(q, q + w, q + 1, q + 1, q + w, q + w + 1); else idx.push(q, q + 1, q + w, q + 1, q + w + 1, q + w); }
  for (sd = -1; sd <= 1; sd += 2) {
    var b = v.length / 9, w = LO + UP + 2;
    for (i = 0; i < S.length; i++) {
      var s = S[i], al = F.lip(s);
      for (j = 0; j < w; j++) {                           // the lip is there twice, once for each jaw
        var a = j <= LO ? mix(-1.5707963, al, j / LO) : mix(al, 1.5707963, Math.pow((j - LO - 1) / UP, 1.4)), p = F.skin(s, a), n = nrm(s, a, j <= LO);
        k = j <= LO ? ss(0.27, 0.15, s) * mix(1, ss(0, 0.4, al - a), ss(F.s1 - 0.012, F.s1, s)) : 0;
        if (j < LO) p[0] -= 0.017 * k * (1 - j * j / (LO * LO)) * ss(F.s0 - 0.002, F.s0 + 0.018, s) * ss(0.22, 0.13, s);          // a full, rounded chin
        v.push(0.5 - s, p[0], p[1] * sd, n[0], n[1], n[2] * sd, s, Math.sin(a), -k);
      }
    }
    for (i = 0; i < S.length - 1; i++) for (j = 0; j < w - 1; j++) if (j !== LO) quad(b + i * w + j, w, sd < 0);
    b = v.length / 9; var MS = 20, MR = 8, kk;            // the inside of the mouth: a pocket hung between the lips
    for (i = 0; i <= MS; i++) {
      var s2 = F.s0 + (F.s1 - F.s0) * i * i / (MS * MS), pl = F.at(s2, F.lip(s2));
      for (j = 0; j <= MR; j++) { kk = j / MR; var deep = Math.sin(kk * 3.14159265); v.push(0.5 - s2 - 0.034 * deep * (1 - 0.6 * i / MS), pl[0] + 0.006 * deep, pl[1] * (1 - 0.30 * deep) * sd, 0.8, 0, 0.6 * sd, s2, 0, -2 - kk); }
    }
    for (i = 0; i < MS; i++) for (j = 0; j < MR; j++) quad(b + i * (MR + 1) + j, MR + 1, false);
    [0, 1].forEach(function (low) {                       // few, bold, separate teeth following the arc: broad blades above, largest near the front; short slim ones below
      for (var x = low ? 0.0030 : 0.0004, c = 0; c < 9; c++) {
        var r1 = hash(c * 3.7 + low * 11 + sd), r2 = hash(c * 5.1 + low * 7 + sd * 2.3), big = [0.95, 1.08, 0.98, 0.86, 0.72, 0.58, 0.46, 0.38, 0.34][c] * (0.90 + 0.22 * r1), wd = (low ? 0.0032 : 0.0063) * big;
        var f0 = lipAt(x), f1 = lipAt(x + wd * 2), mid = lipAt(x + wd * (0.8 + 0.6 * r2)), q = v.length / 9, len = (low ? 0.0100 : 0.0165) * big, up = low ? 1 : -1, back = -0.0030 - 0.0030 * r1; if (f1[5]) break;
        x += wd * 2 + (low ? 0.0085 : 0.0034) * (0.6 + 0.8 * r2) * (1 - 0.05 * c);
        [[f0, 0], [f1, 0], [mid, 1]].forEach(function (g) {
          v.push(0.5 - g[0][0] - 0.0012 + back * g[1], g[0][1] - up * 0.002 + up * len * g[1], g[0][2] * (0.98 - 0.05 * g[1]) * sd, mid[3], 0.25 * up, mid[4] * sd, g[0][0], 6, low ? -1 : 0);
        });
        idx.push(q, q + 1, q + 2);
      }
    });
  }
  function lipAt(x) {                                     // the point x along the lip from the middle: s, y, z, and which way it faces
    var o = F.at(F.s0, -1.5707963), s = F.s0, l = 0, n, d, i; o = [s, o[0], o[1]];
    for (i = 1; i <= 80; i++) { s = F.s0 + (F.s1 - F.s0) * i * i / 6400; n = F.at(s, F.lip(s)); n = [s, n[0], n[1]]; d = Math.sqrt((n[0] - o[0]) * (n[0] - o[0]) + (n[1] - o[1]) * (n[1] - o[1]) + (n[2] - o[2]) * (n[2] - o[2])); if (l + d >= x) { var f = (x - l) / d; return [mix(o[0], n[0], f), mix(o[1], n[1], f), mix(o[2], n[2], f), (n[2] - o[2]) / d, (n[0] - o[0]) / d]; } l += d; o = n; }
    return o.concat([0, 1, 1]);                             // past the corner
  }
  return { v: new Float32Array(v), i: new Uint16Array(idx) };
}
var WHALE_SPEC = {
  PS: [0, .03, .08, .14, .2, .3, .4, .5, .6, .7, .8, .88, .945], PH: [.018, .046, .069, .086, .097, .106, .102, .092, .079, .062, .047, .042, .040], end: 0.945, thick: 0.016,   // PH: half width
  top: [.006, .017, .029, .043, .061, .088, .100, .096, .086, .073, .058, .046, .036], under: [.012, .036, .060, .085, .105, .123, .118, .103, .087, .070, .056, .045, .034],   // a slim tapering snout over a deep jaw and throat
  ring: function (s, a, hy) { var sa = Math.sin(a); return [sa * cr(this.PS, sa < 0 ? this.under : this.top, s), hy * Math.cos(a)]; },
  fins: [
    [1, [.664, .07, 0], [.592, .078, 0], [.625, .092, 0], [.654, .108, 0], [.676, .117, 0], [.692, .112, 0], [.698, .094, 0], [.716, .064, 0]]                 // the small dorsal hump
  ]
  // flukes: broad, swept back to pointed tips, a notch between them
  .concat(mirrored(1, [[.955, .002, .09], [.85, .002, .0], [.874, .002, .045], [.9, .002, .105], [.93, .002, .165], [.965, .002, .218], [1.005, .002, .258], [1.035, .002, .272],
      [1.038, .002, .236], [1.043, .002, .18], [1.044, .002, .12], [1.034, .002, .065], [1.01, .002, .026], [.962, .002, .0]]))
  // flippers: a third of the body long, drooping and swept, scalloped along the leading edge
  .concat(mirrored(2, [[.42, -.128, .2], [.262, -.046, .086], [.283, -.074, .122], [.312, -.09, .15], [.338, -.115, .182], [.372, -.13, .206], [.402, -.156, .234], [.44, -.168, .25],
      [.474, -.19, .268], [.52, -.2, .276], [.566, -.215, .284], [.592, -.212, .28], [.585, -.196, .268], [.54, -.172, .24], [.49, -.146, .208], [.44, -.118, .172], [.39, -.09, .135], [.345, -.062, .098], [.318, -.048, .086]]))
};
// the knobs of the head: a row along the crown, one down each side of it, one along each lower lip; and the eyes
WHALE_SPEC.tubes = [[.032, .009], [.064, .010], [.098, .0105], [.134, .010]].map(function (k) { return knob(WHALE_SPEC, 5, k[0], 90, k[1]); })
  .concat(bothSides([[5, .045, 52, .009], [5, .08, 50, .010], [5, .116, 48, .010], [5, .03, -28, .008], [5, .062, -26, .009], [5, .096, -27, .009], [3, .196, -5, .0135]].map(function (k) { return knob(WHALE_SPEC, k[0], k[1], k[2], k[3]); })));
// Bottlenose dolphin, drawn from its proportions: six times as long as it is deep, deepest just behind the flippers; a beak a third of the
// head's length, a definite crease, the bulge of the melon above it; then one long taper to a stock that is deep but thin.
var DOLPHIN_SPEC = {
  PS: [0, .006, .018, .036, .054, .062, .070, .082, .100, .125, .16, .205, .26, .33, .41, .50, .59, .68, .76, .83, .89, .935],
  PH: [.006, .0150, .0200, .0218, .0228, .0245, .0340, .0440, .0525, .0590, .0630, .0690, .0735, .0745, .0715, .0615, .0480, .0340, .0225, .0145, .0095, .0060], end: 0.935, rings: 116, round: 36,   // PH: half width
  top: [-.0130, -.0030, .0030, .0052, .0060, .0090, .0260, .0410, .0525, .0590, .0635, .0695, .0750, .0785, .0780, .0705, .0585, .0445, .0320, .0225, .0160, .0100],   // heights of the back and of the underside
  low: [-.0215, -.0320, -.0365, -.0385, -.0395, -.0400, -.0410, -.0435, -.0485, -.0555, -.0655, -.0760, -.0835, -.0860, -.0815, -.0700, -.0550, -.0405, -.0285, -.0200, -.0140, -.0085],
  ring: function (s, a, hy) { var t = cr(this.PS, this.top, s), b = cr(this.PS, this.low, s); return [(t + b) / 2 + (t - b) / 2 * Math.sin(a), hy * Math.cos(a)]; },
  fins: [],
  // Fins are thin solid foils: leading and trailing edge from root to tip, each point [s, y, z]. kind: 1 dorsal, 2 flipper, 3 fluke.
  foils: [{ kind: 1, thick: .0075, up: [0, 0, 1],                                                             // tall and hooked, its rear edge hollowed
    le: [[.380, .058, 0], [.418, .092, 0], [.450, .120, 0], [.480, .149, 0], [.512, .169, 0], [.544, .180, 0], [.570, .1825, 0]],
    te: [[.530, .052, 0], [.514, .080, 0], [.507, .106, 0], [.510, .130, 0], [.523, .153, 0], [.547, .171, 0], [.571, .1818, 0]] },
  { kind: 3, both: true, thick: .0060, up: [0, 1, 0],                                                         // swept to points, a notch between them
    le: [[.898, .001, 0], [.914, .001, .024], [.934, .001, .054], [.958, .001, .085], [.983, .001, .112], [1.004, .001, .129], [1.018, .001, .136]],
    te: [[.972, .001, 0], [.988, .001, .016], [.991, .001, .042], [.993, .001, .070], [1.000, .001, .097], [1.010, .001, .120], [1.019, .001, .1355]] },
  { kind: 2, both: true, thick: .0065, up: [0, 1, 0],                                                         // drawn straight out from the shoulder; the shader poses them
    le: [[.200, -.047, .040], [.204, -.047, .078], [.215, -.047, .115], [.233, -.047, .150], [.256, -.047, .180], [.279, -.047, .200], [.293, -.047, .206]],
    te: [[.276, -.047, .040], [.278, -.047, .074], [.279, -.047, .107], [.281, -.047, .139], [.286, -.047, .168], [.292, -.047, .191], [.295, -.047, .205]] }]
};
// Rays: one clean disc from snout to wing tips, lofted as a single surface, with two small lobes and a whip of a tail behind.
// d: head (how far the rounded head stands out), headW, tip (how far back the wing tips are), le and leR (leading edge: bow, roundness at the tip),
// end (back of the disc), te and teR (trailing edge: teR above 1 hollows it, below 1 rounds it), tail (where the tail ends), hump (thickness of the body).
// Lengths run back from the snout; every disc is 1.24 across, and an animal's L sets its size.
function raySpec(d) {
  function front(r) { return 0.008 + d.head + (d.tip - d.head) * (1 - Math.pow(1 - Math.pow(r, d.le), 1 / d.leR)) - d.head * Math.exp(-Math.pow(r / d.headW, 3)); }
  function rear(r) { return Math.max(front(r) + 0.006, d.tip + 0.008 + (d.end - d.tip) * Math.pow(1 - Math.pow(r, d.te), d.teR)); }
  function lean(f, r) { var a = Math.max(0, r - 0.01), b = Math.min(1, r + 0.01), k = (f(b) - f(a)) / ((b - a) * 0.62); return 1 / Math.sqrt(1 + k * k); }
  var e = d.end, y = 0.5 * d.hump, eye = d.head ? 0.085 : 0.15, ez = d.head ? 0.088 : 0.10;
  return {
    PS: [0, e - 0.22, e - 0.12, e - 0.02, e + 0.12, mix(e, d.tail, 0.5), d.tail], PH: [.0015, .004, .022, .025, .020, .014, .006], end: d.tail, thick: 0.008,
    ring: function (s, a, hy) { return [hy * Math.sin(a), hy * Math.cos(a)]; },
    fins: mirrored(1, [[e - 0.01, 0, .055], [e - 0.10, 0, .02], [e - 0.10, 0, .10], [e - 0.03, 0, .125], [e + 0.045, 0, .105], [e + 0.065, 0, .07], [e + 0.03, 0, .02]]),
    wing: function (r, c, face) {
      var a = front(r), th = (d.hump * Math.exp(-r * r / 0.07) + 0.022 * (1 - r) + 0.004) * 2.6 * Math.sqrt(c) * (1 - c);
      return [a + (rear(r) - a) * c, th * (face > 0 ? 1 : -0.6), 0.62 * r];
    },
    rim: function (r, c) { var w = rear(r) - front(r); return Math.min(c * w * lean(front, r), (1 - c) * w * lean(rear, r)); },
    tubes: bothSides([ball(5, eye, y + 0.012, ez, .026), ball(3, eye - 0.008, y + 0.022, ez + 0.014, .017)])
  };
}
var RAYS = {                                             // hide: back colour, then pattern (0 plain, 1 pale spots, 2 dark spots, 3 bars); mark: colour of the pattern
  eagle: { spec: raySpec({ head: .12, headW: .19, tip: .45, le: 1.35, leR: 1, end: .66, te: 1, teR: 1.45, tail: 1.26, hump: .05 }), hide: [.20, .235, .29, 1], mark: [.90, .88, .78], flap: 1 },
  leopard: { spec: raySpec({ head: 0, headW: 1, tip: .44, le: 1.4, leR: 1.7, end: .94, te: 1.7, teR: .62, tail: 1.36, hump: .045 }), hide: [.66, .52, .31, 2], mark: [.05, .03, .015], flap: .72 },
  bat: { spec: raySpec({ head: .07, headW: .26, tip: .41, le: 1.6, leR: 1.12, end: .70, te: 1, teR: 1.2, tail: 1.18, hump: .065 }), hide: [.34, .27, .19, 0], mark: [0, 0, 0], flap: 1 },
  sting: { spec: raySpec({ head: 0, headW: 1, tip: .43, le: 1.2, leR: 1.3, end: .86, te: 1.15, teR: .85, tail: 1.26, hump: .045 }), hide: [.44, .47, .33, 0], mark: [0, 0, 0], flap: .75 },
  tiger: { spec: raySpec({ head: 0, headW: 1, tip: .42, le: 1.3, leR: 1.45, end: .84, te: 1.3, teR: .75, tail: 1.27, hump: .045 }), hide: [.84, .72, .50, 3], mark: [.06, .04, .03], flap: .8 }
};
function persp(fovy, asp, n, f) { var t = 1 / Math.tan(fovy / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); }
var swimProg = null;
// Open water around a still camera pitched up by v.tilt: the surface v.sea metres overhead and the sand v.sand metres below, each a plane of
// short broken ripples in perspective, drifting slowly nearer; and one soft bright place in the surface where the sun stands.
function openSea(c, t, v) {
  var F = 0.5 * H / 0.4663, ct = Math.cos(v.tilt), st = Math.sin(v.tilt), px = W / cols, i, j, k;
  c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
  var sunX = W * (v.sunX + 0.015 * Math.sin(t * 0.05)), sunR = H * (0.40 + 0.02 * Math.sin(t * 0.17));
  c.save(); c.translate(sunX, -H * 0.03); c.scale(1.5, 0.8);
  var gw = c.createRadialGradient(0, 0, 0, 0, 0, sunR);
  gw.addColorStop(0, hsl(189, 66, 66, 0.115)); gw.addColorStop(0.4, hsl(193, 70, 56, 0.05)); gw.addColorStop(1, hsl(200, 75, 40, 0));
  c.fillStyle = gw; c.fillRect(-W, 0, W * 2, H * 2); c.restore();
  var lit = c.createRadialGradient(sunX, -H * 0.04, 0, sunX, -H * 0.04, H * 1.1);
  lit.addColorStop(0, hsl(187, 72, 82, 0.72)); lit.addColorStop(0.35, hsl(190, 68, 72, 0.42)); lit.addColorStop(1, hsl(196, 64, 60, 0.15));
  function plane(y, d0, n, grow, style, thr, rough, fade, drift, seed) {
    var go = t * drift, base = Math.floor(go), frac = go - base; c.strokeStyle = style;
    for (var r = 0; r < n; r++) {
      var d = d0 * Math.pow(grow, r - frac), id = r + base, half = d / F * W * 0.56, NX = 72, pen = false, h1 = hash(id % 512 + seed) * 6.28, h2 = hash(id % 512 + seed + 40.5) * 6.28;
      c.globalAlpha = clamp(Math.exp(-(d / d0 - 1) * fade) * Math.min(1, (r + 1 - frac) * 0.8, (n - r + frac) * 0.3), 0, 1); c.lineWidth = Math.max(px * 0.85, 0.008 * d0 * F / d); c.beginPath();
      for (j = 0; j <= NX; j++) {
        var x = (j / NX * 2 - 1) * half, q = x * 22 / d0, m = Math.sin(q * 0.9 + h1 + t * 0.21) + Math.sin(q * 1.57 + h2 - t * 0.27) + 0.7 * Math.sin(q * 3.1 + h1 * 3 + t * 0.4);
        if (m > thr) {
          var dd = d + rough * d0 * (0.05 * Math.sin(q * 1.13 + t * 0.35 + h2) + 0.024 * Math.sin(q * 2.9 - t * 0.5 + h1)), w = ct * dd + st * y, sx = W / 2 + x / w * F, sy = H / 2 - (ct * y - st * dd) / w * F;
          if (pen) c.lineTo(sx, sy); else c.moveTo(sx, sy); pen = true;
        } else pen = false;
      }
      c.stroke();
    }
    c.globalAlpha = 1;
  }
  plane(v.sea, v.sea / Math.tan(0.4363 + v.tilt) * 0.97, 22, 1.065, lit, 0.62, 0.75, 1.15, 0.05, 0);
  plane(-v.sand, v.sand / Math.tan(0.4363 - v.tilt) * 0.98, 15, 1.055, hsl(192, 34, 62, 0.23), 0.8, 0.8, 1.5, 0, 300);
  for (k = 0; k < 3; k++) {                                            // glitter through the ripples: flakes that swell and go out
    c.strokeStyle = hsl(187, 70, 84, 0.22 + 0.17 * k); c.lineWidth = px * (0.85 + 0.3 * k); c.beginPath();
    for (i = 0; i < 190; i++) {
      var qq = hash(i + 0.3), ga = hash(i * 1.9) * 6.2831853, fl = Math.sin(t * (0.45 + 0.45 * hash(i * 3.1)) + i * 2.7) - 0.6 * qq; if (fl < 0.03 || Math.min(2, Math.floor(fl * 3.4)) !== k) continue;
      var gx = sunX + Math.cos(ga) * H * 0.5 * qq, gy = H * 0.012 + Math.abs(Math.sin(ga)) * H * 0.16 * qq, gh = px * (0.6 + 3 * fl); c.moveTo(gx - gh, gy); c.lineTo(gx + gh, gy + px * 0.8 * Math.sin(t * 0.6 + i));
    }
    c.stroke();
  }
}
function swimMesh(cfg) {                                 // compile once, build each animal's mesh once per GL context
  if (!swimProg) swimProg = program(VS_SWIM, FS_SWIM);
  if (cfg.vao && cfg.vaoGL === swimProg) return;
  var m = cfg.build ? cfg.build() : buildSwimmer(cfg.spec); cfg.count = m.i.length; cfg.vaoGL = swimProg;
  cfg.vao = gl.createVertexArray(); gl.bindVertexArray(cfg.vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW);
  for (var k = 0; k < 3; k++) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 3, gl.FLOAT, false, 36, k * 12); }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.i, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
}
// One scene object per cast. cfg: spec, kind (0 shark, 1 whale), list of animals, wave parameters, extras.
function swimScene(cfg) {
  var sc = {
    rays: cfg.rays, needsGL: true, front: false, list: cfg.list, cfg: cfg,
    init: function () {
      if (cfg.spec) swimMesh(cfg);
      this.list.forEach(function (s) { if (s.breed) swimMesh(s.breed); });           // rays: a mesh for each kind
      this.vp = persp(50 * Math.PI / 180, W / H, 0.5, 120);
      if (cfg.tilt) { var tc = Math.cos(cfg.tilt), ts = Math.sin(cfg.tilt); this.vp = mul4(this.vp, new Float32Array([1, 0, 0, 0, 0, tc, -ts, 0, 0, ts, tc, 0, 0, 0, 0, 1])); }   // camera pitched upward
      this.school = new School(clamp(Math.round(W / cfg.fishPer), 20, 110), 198, U * 0.032); this.school.deep = true;
      if (cfg.setup) cfg.setup(this);
      this.motes = new Motes(Math.round(W * H / 10000));
      this.threats = []; this.sb = (SEED % 1000) / 100; this.dist = 0;
      for (var i = 0; i < (cfg.swim ? 0 : this.list.length); i++) { var s = this.list[i]; s.phase = 0; s.turn = 0; s.f = null; s.pose = null; s.at = null; s.track = null; if (cfg.glide) { s.phase = i * 2.1; s.effort = 1; s.coast = false; s.coastIn = 7 + i * 4; s.thin = 0; } if (s.th0 === undefined) s.th0 = s.th; s.th = num('th', s.th0) + (i ? 0 : 0); }
    },
    pos: function (s, th) {
      if (cfg.pos) return cfg.pos(s, th);
      var own = s.like || s.L, zm = 1 + 0.26 * Math.sin(th * 0.31 + own);   // a calf keeps to its mother's path
      var close = cfg.close ? cfg.close * Math.pow(Math.max(0, Math.cos(th)), 4) * (0.5 + 0.5 * Math.sin(th * 0.5 + s.L)) : 0;   // a near pass, on some laps
      var ct = Math.cos(th), px = s.X * Math.sin(th), pz = s.Z * zm * (ct < 0 ? ct + (cfg.near || 0) * ct * ct : ct), sw = (cfg.swing || 0) * Math.sin(th * 0.08 + own), cs = Math.cos(sw), sn = Math.sin(sw);   // the lap slowly swings round: flat passes, then diagonal ones toward the viewer
      return [px * cs - pz * sn + (s.dx || 0), (s.y0 + s.ya * Math.sin(th * 0.63 + 1 + own)) * (1 - 0.65 * close / (cfg.close || 1)), s.zc + px * sn + pz * cs + close];
    },
    draw: function (c, dt, t) {
      var px = W / cols, i, k;
      if (cfg.backdrop) cfg.backdrop(c, t, this);
      else openSea(c, t, cfg.view);
      c.globalCompositeOperation = 'lighter';
      this.motes.draw(c, dt, t, 200, cfg.stream ? cfg.stream(this) : 14);
      if (!cfg.noShoal) this.school.step(dt, t, this.threats, H * 0.14, H * 0.84);
      // fish farther than the lead animal go behind it; nearer ones are drawn on the layer laid over the mesh
      var d = this.dist || 99;
      if (!cfg.noShoal) this.school.draw(c, d, 1e9);
      g3.setTransform(1, 0, 0, 1, 0, 0); g3.clearRect(0, 0, S3.width, S3.height); g3.setTransform(S3.width / W, 0, 0, S3.height / H, 0, 0);
      if (!cfg.noShoal) this.school.draw(g3, 0, d); this.front = true;
      if (cfg.foredrop) cfg.foredrop(g3, t, this);
      var s = this.list[0], ps = s.pose, vp = this.vp, mates = cfg.mates || [];
      if (ps) for (k = 0; k < mates.length; k++) {                      // companions, placed in the animal's own frame
        var m = mates[k], a = m[0] + Math.sin(t * 1.1 + k * 2.1) * 0.012, b = m[1] + Math.sin(t * 0.9 + k * 1.3) * 0.01, pts = [];
        for (i = 0; i < 2; i++) {
          var fa = (a + i * m[3]) * s.L, wx = ps.p[0] + ps.f[0] * fa + ps.u[0] * b * s.L + ps.r[0] * m[2] * s.L;
          var wy = ps.p[1] + ps.f[1] * fa + ps.u[1] * b * s.L + ps.r[1] * m[2] * s.L, wz = ps.p[2] + ps.f[2] * fa + ps.u[2] * b * s.L + ps.r[2] * m[2] * s.L;
          var ww = vp[3] * wx + vp[7] * wy + vp[11] * wz; if (ww < 0.6) { pts = null; break; }
          pts.push((vp[0] * wx / ww * 0.5 + 0.5) * W, (0.5 - (vp[5] * wy + vp[9] * wz) / ww * 0.5) * H, Math.sqrt(wx * wx + wy * wy + wz * wz));
        }
        if (!pts) continue;
        var len = Math.sqrt((pts[3] - pts[0]) * (pts[3] - pts[0]) + (pts[4] - pts[1]) * (pts[4] - pts[1]));
        c.strokeStyle = hsl(200, 35, 86, 0.42 * Math.exp(-pts[2] * 0.034) * (s.vis === undefined ? 1 : s.vis)); c.lineWidth = Math.max(px * 0.9, len * 0.11);
        c.beginPath(); c.moveTo(pts[0], pts[1]); c.lineTo(pts[3], pts[4]); c.stroke();
      }
      c.globalCompositeOperation = 'source-over';
    },
    gl3d: function (dt, t) {
      var P = swimProg; gl.useProgram(P.p); gl.bindVertexArray(cfg.vao || null);
      gl.uniformMatrix4fv(P.u.uVP, false, this.vp); gl.uniform1f(P.u.uT, t); gl.uniform1f(P.u.uFogK, cfg.fog); gl.uniform1f(P.u.uKind, cfg.kind); gl.uniform1f(P.u.uClipY, -1e6); gl.uniform1f(P.u.uAbove, 0); gl.uniform1f(P.u.uRag, 0);
      gl.uniform1f(P.u.uSweep, 0); gl.uniform1f(P.u.uKy, 0); gl.uniform1f(P.u.uKp, 0); gl.uniform1f(P.u.uTwist, 0);
      gl.uniform4f(P.u.uPivot, 0, 0, 0, 0); gl.uniform1f(P.u.uFlex, 0); gl.uniform2f(P.u.uNeck, 0, 0);
      gl.uniform1f(P.u.uAxis, cfg.axis); gl.uniform1f(P.u.uAmp, cfg.amp); gl.uniform1f(P.u.uPow, cfg.pow); gl.uniform1f(P.u.uWave, cfg.wave);
      this.threats.length = 0;
      if (cfg.swim) { cfg.swim(this, P, dt, t); gl.bindVertexArray(null); return; }     // animals that steer themselves
      for (var i = 0; i < this.list.length; i++) {
        var s = this.list[i], fly = cfg.glide && this.glide(s, i, dt), p = fly ? s.at : this.pos(s, s.th), p2 = fly ? [p[0] + s.way[0], p[1] + s.way[1], p[2] + s.way[2]] : this.pos(s, s.th + 0.002 * s.dir);
        var fx = p2[0] - p[0], fy = p2[1] - p[1], fz = p2[2] - p[2], fl = Math.sqrt(fx * fx + fy * fy + fz * fz);
        var adv = s.sp * dt * 0.002 / fl;                               // swimming speed along the path
        if (!fly) s.th += s.dir * adv;
        if (Math.abs(s.th) > 1e4) s.th %= 62.83185307 * 20;
        fx /= fl; fy /= fl; fz /= fl;
        var rx = -fz, ry = 0, rz = fx, rl = Math.sqrt(rx * rx + rz * rz) || 1; rx /= rl; rz /= rl;      // right = f x up
        var ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx;                     // up = r x f
        if (s.f && dt > 0) { var turn = ((fx - s.f[0]) * rx + (fy - s.f[1]) * ry + (fz - s.f[2]) * rz) / dt; s.turn += (turn - s.turn) * Math.min(1, dt * 2); }
        s.f = [fx, fy, fz];
        var bank = clamp(s.turn * 0.55, -0.4, 0.4);
        if (fly) { bank = s.roll; s.turn = s.om; }
        var cr2 = Math.cos(bank), sr = Math.sin(bank);
        var u2 = [ux * cr2 + rx * sr, uy * cr2 + ry * sr, uz * cr2 + rz * sr], r2 = [rx * cr2 - ux * sr, ry * cr2 - uy * sr, rz * cr2 - uz * sr];
        s.phase = (s.phase + dt * s.beat * (cfg.glide ? 0.4 + 0.6 * s.effort : 1)) % 6.283185307;
        s.pose = { p: p, f: [fx, fy, fz], u: u2, r: r2 };
        var L = s.L;
        gl.uniformMatrix4fv(P.u.uM, false, new Float32Array([fx * L, fy * L, fz * L, 0, u2[0] * L, u2[1] * L, u2[2] * L, 0, r2[0] * L, r2[1] * L, r2[2] * L, 0, p[0], p[1], p[2], 1]));
        gl.uniform1f(P.u.uPhase, s.phase); gl.uniform1f(P.u.uBend, cfg.glide ? 0 : clamp(s.turn * 0.9, -0.22, 0.22)); if (cfg.glide) this.trail(P, s, r2, u2, dt); if (cfg.arc) { gl.uniform1f(P.u.uBend, 0); gl.uniform1f(P.u.uKy, clamp(s.turn * s.L / s.sp * cfg.arc, -0.75, 0.75)); } if (cfg.glide) { gl.uniform1f(P.u.uSweep, clamp(-s.turn * 0.9, -0.34, 0.34)); gl.uniform4fv(P.u.uHide, s.breed.hide); gl.uniform3fv(P.u.uMark, s.breed.mark); gl.bindVertexArray(s.breed.vao); }
        gl.uniform1f(P.u.uFlap, cfg.wing ? cfg.flap * s.breed.flap * (0.2 + 0.8 * s.effort) : cfg.flap * Math.sin(t * (cfg.flapRate || 0.55) + i * 1.7));
        gl.drawElements(gl.TRIANGLES, (s.breed || cfg).count, gl.UNSIGNED_SHORT, 0);
        var w = this.vp[3] * p[0] + this.vp[7] * p[1] + this.vp[11] * p[2];
        if (w > 0.5 && cfg.scares) {                                    // where the school should scatter from
          var sxn = this.vp[0] * p[0] / w, syn = (this.vp[5] * p[1] + this.vp[9] * p[2]) / w;
          this.threats.push({ x: (sxn * 0.5 + 0.5) * W, y: (0.5 - syn * 0.5) * H, r: clamp(L / w * H * 0.75, U * 0.08, U * 0.7) });
        }
      }
      gl.bindVertexArray(null);
      var lead = this.list[0].pose.p;
      this.dist = Math.sqrt(lead[0] * lead[0] + lead[1] * lead[1] + lead[2] * lead[2]);
    },
    // The tail follows where the animal has been. Its track is kept, a point every tenth of a metre; the tail's middle and tip are laid on it, as
    // seen from the body, and a curve through the two gives the shader the rest.
    trail: function (P, s, r, u, dt) {
      var p = s.at, T = s.track, L = s.L, i, k, m, d, a, b, c, o = s.lie, len = s.breed.spec.end - 0.62, want = [], N = 64;
      if (!T) { T = s.track = new Float32Array(N * 3); s.head = 0; s.gone = 0; for (i = 0; i < N; i++) for (k = 0; k < 3; k++) T[i * 3 + k] = p[k] - s.way[k] * 0.1 * (N - i); o = s.lie = [0, 0, 0, 0]; s.sway = 0; }
      i = ((s.head + N - 1) % N) * 3; a = p[0] - T[i]; b = p[1] - T[i + 1]; c = p[2] - T[i + 2]; s.gone = Math.sqrt(a * a + b * b + c * c);
      if (s.gone > 0.1) { i = s.head * 3; T[i] = p[0]; T[i + 1] = p[1]; T[i + 2] = p[2]; s.head = (s.head + 1) % N; s.gone = 0; }
      for (m = 0; m < 2; m++) {                               // half way down, then the tip: how far the track lies to the side of the body's line, and above it
        d = (0.12 + len * (m ? 1 : 0.5)) * L; k = (d - s.gone) / 0.1; var k0 = clamp(Math.floor(k), 0, N - 2), f = clamp(k - k0, 0, 1), i0 = ((s.head - 1 - k0 + 2 * N) % N) * 3, i1 = ((s.head - 2 - k0 + 2 * N) % N) * 3;
        a = mix(T[i0], T[i1], f) - p[0]; b = mix(T[i0 + 1], T[i1 + 1], f) - p[1]; c = mix(T[i0 + 2], T[i1 + 2], f) - p[2]; want.push((a * r[0] + b * r[1] + c * r[2]) / L, (a * u[0] + b * u[1] + c * u[2]) / L);
      }
      var h = len / 2, e = Math.min(1, dt * 5), lim = 0.62 * len;
      for (k = 0; k < 2; k++) { a = clamp(want[k], -lim / 2, lim / 2); b = clamp(want[k + 2], -lim, lim); c = (b / (len * len) - a / (h * h)) / (len - h); o[k * 2] += (a / (h * h) - c * h - o[k * 2]) * e; o[k * 2 + 1] += (c - o[k * 2 + 1]) * e; }      // x w^2 + y w^3 through both
      s.sway = (s.sway + dt * (0.7 + 0.5 * s.effort)) % 6.283185307;
      gl.uniform3f(P.u.uFinL, o[0], o[1], o[2]); gl.uniform3f(P.u.uFinR, o[3], s.sway, 0.02 + 0.055 * s.effort);
    },
    // How a ray gets about. It is drawn on toward a point moving ahead of it along its round, but it can only turn the way a ray does: it leans, and
    // the lean carries it round, so the bank always comes first and the turn follows. It labours up a climb and out of a turn, gathers way
    // going down, and between spells of beating it holds its wings and glides, losing a little speed.
    glide: function (s, i, dt) {
      var ty = Math.cos(cfg.tilt), tz = Math.sin(cfg.tilt), j, k, q, L = this.list, n = Math.max(1, Math.ceil(dt / 0.04)), h = dt / n;
      if (!s.at) {
        s.at = this.pos(s, s.th); q = this.pos(s, s.th + 0.02 * s.dir); s.yaw = Math.atan2(q[0] - s.at[0], s.at[2] - q[2]); s.nose = 0; s.noseV = 0; s.roll = 0; s.rollV = 0; s.om = 0; s.v = s.sp; s.aside = [0, 0, 0]; s.way = [0, 0, -1];
      }
      for (; n > 0; n--) {
        var p = s.at, ahead = i ? 6.5 : 4.6, w = p[1] * tz - p[2] * ty, up = p[1] * ty + p[2] * tz, gx = 0, gy = 0;
        q = this.pos(s, s.th); k = away3([q[0] - p[0], q[1] - p[1], q[2] - p[2]]);                 // the point goes round at the ray's own pace, hurrying if it is being caught and waiting if it is left behind
        var q2 = this.pos(s, s.th + 0.01); s.th += s.dir * s.v * clamp(1 + (ahead - k) * 0.35, 0, 2.5) * h * 0.01 / (away3([q2[0] - q[0], q2[1] - q[1], q2[2] - q[2]]) || 1);
        for (j = 0; j < i; j++) if (L[j].at) {              // aims a little aside rather than pass behind another as one shape
          var o = L[j].at, ow = o[1] * tz - o[2] * ty, sc = w / ow, dx = p[0] - o[0] * sc, dy = up - (o[1] * ty + o[2] * tz) * sc, d = Math.sqrt(dx * dx + dy * dy) + 0.01, room = 1.25 * s.L + 1.0 * L[j].L * sc, push = Math.max(0, 1 - d / room);
          gx += dx / d * push * room; gy += dy / d * push * room;
        }
        var tall = Math.max(0.3, 0.42 * w - 0.62 * s.L), inside = Math.abs(p[0]) < 0.8 * w; if (inside) gy -= 1.6 * (up - clamp(up, -tall, tall));      // and keeps within the top and bottom of the frame, though not the sides: it turns wide, often out of sight
        var shy = Math.max(0, 2.5 * s.L - w); gy -= shy * tz * 0.8; s.aside[2] += (shy * 1.6 - s.aside[2]) * h * 0.5;      // and never so near that it is only a blank belly
        s.aside[0] += (gx * 1.5 - s.aside[0]) * h * 0.5; s.aside[1] += (gy * 1.5 - s.aside[1]) * h * 0.5;
        var ex = q[0] + s.aside[0] - p[0], ey = q[1] + s.aside[1] * ty + s.aside[2] * tz - p[1], ez = q[2] + s.aside[1] * tz - s.aside[2] * ty - p[2], flat = Math.sqrt(ex * ex + ez * ez) || 1e-3;
        var err = Math.atan2(ex, -ez) - s.yaw; err = Math.atan2(Math.sin(err), Math.cos(err));
        var lean = (s.back ? 1.22 : 0.95) * Math.tanh(err * 0.95);               // how far over it means to go: 55 degrees at most, or 70 for those with a marked back worth seeing
        s.rollV += ((lean - s.roll) * 1.3 - s.rollV * 2.2) * h; s.roll += s.rollV * h;               // a heavy animal rolling: no sudden start, no sudden stop
        s.om = 0.34 * Math.sin(s.roll) * Math.min(1.25, s.v / s.sp); s.yaw += s.om * h;
        var rise = clamp(Math.atan2(ey, flat), -0.55, 0.55) * (1 - 0.35 * Math.abs(s.roll)); s.noseV += ((rise - s.nose) * 0.8 - s.noseV * 1.8) * h; s.nose += s.noseV * h;
        s.coastIn -= h; if (s.coastIn <= 0) { s.coast = !s.coast; s.coastIn = s.coast ? rnd(3, 6) : rnd(7, 16); }
        var work = clamp((s.coast && s.nose < 0.15 ? 0 : 0.8) + s.nose * 1.4 + 0.35 * Math.abs(s.roll) - 0.1, 0, 1.15); s.effort += (work - s.effort) * Math.min(1, h * 0.8);
        s.v += (s.sp * (0.78 + 0.34 * s.effort) - 0.5 * s.sp * Math.sin(s.nose) - 0.1 * Math.abs(s.roll) + 0.05 * s.effort * Math.sin(s.phase) - s.v) * h * 0.7;
        var cn = Math.cos(s.nose); s.way[0] = Math.sin(s.yaw) * cn; s.way[1] = Math.sin(s.nose); s.way[2] = -Math.cos(s.yaw) * cn;
        p[0] += s.way[0] * s.v * h; p[1] += s.way[1] * s.v * h; p[2] += s.way[2] * s.v * h;
      }
      return true;
    },
    stat: function () { return cfg.stat(this); }
  };
  return sc;
}
// ---------- the shark and the whales: passes out of the blue ----------
// Neither circles. Each visit is a smooth curve (a cubic B-spline, so the heading never jumps) that begins and ends in water too thick to see
// through, comes nearest somewhere in the middle of the view, and is followed by a while with nothing there at all.
function passAt(Q, u, o) {                                // o: position, then direction (not of unit length)
  var n = Q.length - 3, i = clamp(Math.floor(u), 0, n - 1), f = u - i, g1 = 1 - f, k, a = Q[i], b = Q[i + 1], c = Q[i + 2], d = Q[i + 3];
  var w0 = g1 * g1 * g1 / 6, w1 = (3 * f * f * f - 6 * f * f + 4) / 6, w2 = (-3 * f * f * f + 3 * f * f + 3 * f + 1) / 6, w3 = f * f * f / 6;
  var v0 = -g1 * g1 / 2, v1 = (3 * f * f - 4 * f) / 2, v2 = (-3 * f * f + 2 * f + 1) / 2, v3 = f * f / 2;
  for (k = 0; k < 3; k++) { o[k] = a[k] * w0 + b[k] * w1 + c[k] * w2 + d[k] * w3; o[k + 3] = a[k] * v0 + b[k] * v1 + c[k] * v2 + d[k] * v3; }
  return o;
}
function away3(o) { return Math.sqrt(o[0] * o[0] + o[1] * o[1] + o[2] * o[2]); }
// Start animal s along the points Q. near: how close it may come (the middle points are moved out until that is so), far: where sight ends, from: how near it already is at the start.
function passStart(s, Q, near, far, from) {
  var o = [0, 0, 0, 0, 0, 0], n = Q.length - 3, u, k, i, at = 0, best;
  for (k = 0; k < 8 && near; k++) {
    best = 1e9; for (u = 0; u < n; u += 0.04) { i = away3(passAt(Q, u, o)); if (i < best) { best = i; at = u; } }
    if (Math.abs(best - near) < 0.03) break;
    for (i = 0; i < Q.length; i++) { var e = (i - 1 - at) / 1.7; Q[i][2] -= (near - best) * Math.exp(-e * e) * 1.15; }
  }
  if (!near) at = n * 0.5;
  for (u = at; u > 0 && away3(passAt(Q, u, o)) < (from || far); ) u -= 0.02;
  s.Q = Q; s.u = Math.max(0, u); s.uNear = at; s.far = far; s.f = null; s.turn = 0; s.away = false;
}
// Swim on by dt. Sets s.p, s.f, s.turn and s.pose; when it is out of sight again s.away is set.
function passSwim(s, dt, roll) {
  var o = passAt(s.Q, s.u, s.o || (s.o = [0, 0, 0, 0, 0, 0])), l = Math.sqrt(o[3] * o[3] + o[4] * o[4] + o[5] * o[5]) || 1;
  if (dt > 0) { s.u += s.sp * dt / l; passAt(s.Q, s.u, o); l = Math.sqrt(o[3] * o[3] + o[4] * o[4] + o[5] * o[5]) || 1; }
  s.d = away3(o); if (s.u > s.uNear && (s.d > s.far || o[2] > 7) || s.u >= s.Q.length - 3.001) { s.away = true; s.pose = null; return; }
  swimPose(s, o[0], o[1], o[2], o[3] / l, o[4] / l, o[5] / l, dt, roll);
}
function swimPose(s, x, y, z, fx, fy, fz, dt, roll) {     // level right and up, then banked into the turn
  var h = Math.sqrt(fx * fx + fz * fz) || 1, rx = -fz / h, rz = fx / h, ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
  if (s.f && dt > 0) s.turn += (((fx - s.f[0]) * rx + (fz - s.f[2]) * rz) / dt - s.turn) * Math.min(1, dt * 2);
  var b = clamp(s.turn * 0.55, -0.4, 0.4) + (roll || 0), c = Math.cos(b), n = Math.sin(b);
  s.p = [x, y, z]; s.f = [fx, fy, fz]; s.d = Math.sqrt(x * x + y * y + z * z);
  s.pose = { p: s.p, f: s.f, u: [ux * c + rx * n, uy * c, uz * c + rz * n], r: [rx * c - ux * n, -uy * n, rz * c - uz * n] };
}
// How well it can be seen: thinning steadily from `clear` metres to nothing at s.far. dim: a further share, for one that swims beyond another.
function passShow(sc, U3, s, clear, dim) {
  var L = s.L, q = s.pose, f = q.f, u = q.u, r = q.r, p = q.p, a = 1 - ss(s.far * 0.72, s.far, s.d);
  s.vis = Math.exp(-s.d * sc.cfg.fog) * (1 - 0.93 * ss(clear, s.far, s.d)) * dim;
  gl.uniform1f(U3.u.uFogK, -Math.log(Math.max(1e-3, s.vis)) / s.d); s.vis *= a;
  sc.mat.set([f[0] * L, f[1] * L, f[2] * L, 0, u[0] * L, u[1] * L, u[2] * L, 0, r[0] * L, r[1] * L, r[2] * L, 0, p[0], p[1], p[2], 1]); gl.uniformMatrix4fv(U3.u.uM, false, sc.mat);
  gl.uniform1f(U3.u.uPhase, s.phase);
  if (a < 0.999) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, a); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); }
  gl.drawElements(gl.TRIANGLES, sc.cfg.count, gl.UNSIGNED_SHORT, 0);
  if (a < 0.999) gl.disable(gl.BLEND);
}
// ----- the shark
function sharkSetup(sc) {
  sc.mat = new Float32Array(16); sc.out = [0, 0, 0]; sc.passN = 0; sc.sinceBow = Math.random() < 0.5 ? 0 : 1; sc.empty = 0; sc.dist = 12;
  sc.list.forEach(function (s) { s.phase = rnd(0, 6); s.turn = 0; s.f = null; s.pose = null; s.vis = 0; s.away = true; s.wait = 0; });
  if (!sc.face || sc.face.vaoGL !== swimProg) { sc.face = { build: sharkFaceMesh }; swimMesh(sc.face); }
  var A = -120.2 / 119.8; sc.vp[6] = -A * sc.vp[7]; sc.vp[10] = -A * sc.vp[11]; sc.vp[14] = -48 / 119.8;      // sight begins at 0.2 m here, so that a near fin is never cut
  sc.closeIn = rnd(330, 540); sc.closeNow = false; sc.shade = 0; sc.rays = sc.cfg.rays; sc.specks = []; for (var i = 0; i < 46; i++) sc.specks.push([rnd(-2.6, 2.6), rnd(-1.2, 1.5), rnd(-5, -0.9), 0, 0, 0]);
  sharkPass(sc, 13);
}
// Once in a long while a visit is a close one: it comes on head first, in its own time, opens its mouth as sharks do, turns aside and slides past the glass.
// The path is drawn for the head: `x0`, `r0` where it is when it crosses the middle of the view, `th` its heading there (0 is straight at us), then turning steadily away.
function sharkClose(sc, g) {
  var s = sc.list[0], x0 = rnd(0.24, 0.44), r0 = rnd(1.68, 1.82), th = rnd(1.05, 1.14), y0 = rnd(0.5, 4.5), yn = rnd(0.14, 0.36), Q = [], k, l, h, x, z, dl = 0.05;
  function turn(l) { return 0.84 * soft((l + 5) / 14 + 0.5) + 0.87 * soft((l - 0.5) / 8 + 0.5); }
  function soft(x) { x = clamp(x, 0, 1); return x * x * x * (x * (6 * x - 15) + 10); }
  function at(l) { return [g * x, yn + (y0 - yn) * (1 - soft((l + 36) / 32)), z]; }
  h = th - turn(0);
  for (x = x0, z = -r0, l = 0, k = 0; k <= 1000; k++) { if (k % 20 === 0) Q.unshift(at(l)); x -= dl * Math.sin(turn(l) + h); z -= dl * Math.cos(turn(l) + h); l -= dl; }
  for (x = x0, z = -r0, l = 0, k = 1; k <= 260; k++) { x += dl * Math.sin(turn(l) + h); z += dl * Math.cos(turn(l) + h); l += dl; if (k % 20 === 0) Q.push(at(l)); }
  s.L = 5.2; s.sp = 1.7; passStart(s, Q, 0, 32); s.uNear = 49; s.close = true; s.gape = 0; s.side = g; sc.closeIn = rnd(330, 540); sc.sinceBow = 0;
  sc.passN++; sc.out[0] = g; sc.out[1] = yn;
}
// Everything about a close pass that changes from moment to moment. l: metres the head has still to go to the middle of the view (then negative).
function sharkNear(sc, U3, s, dt) {
  var hl = 0.4 * s.L, l = s.uNear - s.u - hl, p = s.p, f = s.f, hx = p[0] + f[0] * hl, hy = p[1] + f[1] * hl, hz = p[2] + f[2] * hl, k, i;
  s.head = [hx, hy, hz]; s.dh = Math.sqrt(hx * hx + hy * hy + hz * hz);
  s.sp = 1.7 + 0.95 * ss(17, 5, l) - 0.35 * ss(3.5, 0.5, l) + 0.5 * ss(-0.5, -4, l);
  s.gape = 0.05 + 0.50 * ss(8.5, 2.2, l) * ss(-1.7, 0.1, l);
  gl.uniform1f(U3.u.uFlex, s.gape); gl.uniform1f(U3.u.uBend, 0); gl.uniform1f(U3.u.uKy, clamp(s.turn * s.L / s.sp * 0.8, -0.75, 0.75));
  var dr = mix(-0.16, 0.36, ss(2.2, -0.6, l)) - 0.6 * (s.gape + 0.3);                              // the pectorals held out like wings as it comes, lowered as it slides by
  gl.uniform4f(U3.u.uPivot, 0.2, -0.055, 0.07, 1); gl.uniform3f(U3.u.uFinL, 0, dr, 0.10); gl.uniform3f(U3.u.uFinR, 0, dr, 0.10);
  gl.uniform2f(U3.u.uNeck, s.side * 0.30 * ss(3.4, 0.6, l) * ss(-4.8, -0.1, l), 0);                 // the head keeps a little toward us as the body turns away
  sc.want = ss(5, 1.5, l) * ss(-6, -2.5, l);
  for (i = 0; i < sc.specks.length; i++) {               // specks of the water carried aside and along by the head
    var q = sc.specks[i], dx = q[0] - hx, dy = q[1] - hy, dz = q[2] - hz, d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 0.05;
    k = Math.exp(-d * d / 0.9) * s.sp * 1.5 * dt; q[3] += dx / d * k + f[0] * k * 0.5; q[4] += dy / d * k; q[5] += dz / d * k + f[2] * k * 0.5;
  }
}
function sharkSpecks(c, sc) {                             // drawn over the animal, only while it is near
  var a = sc.shade, vp = sc.vp, px = W / cols, py = H / rows, i; if (a < 0.02 || !sc.specks) return;
  for (i = 0; i < sc.specks.length; i++) {
    var q = sc.specks[i], w = vp[7] * q[1] + vp[11] * q[2]; if (w < 0.55) continue;
    if (sc.list[0].head && q[2] < sc.list[0].head[2]) continue;
    var x = (vp[0] * q[0] / w * 0.5 + 0.5) * W, y = (0.5 - (vp[5] * q[1] + vp[9] * q[2]) / w * 0.5) * H;
    c.fillStyle = hsl(195, 45, 88, a * (0.35 + 0.35 * hash(i))); c.fillRect(Math.floor(x / px) * px, Math.floor(y / py) * py, px, py);
  }
}
function sharkPass(sc, from) {
  sc.list[0].close = false; sc.list[0].L = 4.6;
  if (!from && (sc.closeNow || sc.passN >= 2 && sc.closeIn <= 0)) { sc.closeNow = false; sharkClose(sc, Math.random() < 0.5 ? 1 : -1); return; }
  var s = sc.list[0], out = sc.out, bow = !from && (sc.sinceBow >= 3 || sc.sinceBow === 2 && Math.random() < 0.8), D = rnd(4.95, 7), Q, k;
  var g = !out[0] ? (Math.random() < 0.5 ? 1 : -1) : Math.random() < 0.7 ? (out[0] > 0 ? -1 : 1) : (out[0] > 0 ? 1 : -1);        // it comes back from another side
  var y0 = rnd(-6, 9), y1 = rnd(-6, 9), yn = 0.105 * D + rnd(-0.55, 0.45), a = rnd(8, 16), b = rnd(7, 16), sl = rnd(-0.9, 0.9);
  if (out[0] * g > 0 && Math.abs(y0 - out[1]) < 6) y0 = out[1] > 1.5 ? out[1] - rnd(6, 9) : out[1] + rnd(6, 9);                   // or, if from the same side, at another depth
  sc.passN++; sc.sinceBow = bow ? 0 : sc.sinceBow + 1; s.bow = bow;
  if (bow) {                                              // a faint shape dead ahead, growing; at the last it veers and shows its whole side
    k = rnd(-1, 1); y0 = rnd(-1.5, 5); D = rnd(4.95, 5.6); yn = 0.105 * D + rnd(-0.3, 0.3);
    Q = [[k, y0, -45], [k, y0, -36], [k * 0.8, mix(y0, yn, 0.3), -27], [-g * 0.4, mix(y0, yn, 0.6), -19], [-g * 1.3, mix(y0, yn, 0.9), -12.5], [-g * 2.5, yn, -8], [g * 0.9, yn, -5.6], [g * 4.6, yn, -7.6],
      [g * 7.4, mix(yn, y1, 0.3), -14.5], [g * 9, mix(yn, y1, 0.65), -23], [g * 10.5, y1, -32], [g * 12, y1, -41], [g * 13, y1, -50]];
    s.sp = 1.7; b = 11 * -1;
  } else {
    Q = [[g * a * 1.2, y0, -50], [g * a * 1.12, y0, -41], [g * a, mix(y0, yn, 0.1), -31.5], [g * a * 0.78, mix(y0, yn, 0.45), -21.5], [g * a * 0.5, mix(y0, yn, 0.8), -13], [g * 2.7, yn, -(D + 1.6 + sl)],
      [-g * 2.7, yn, -(D + 1.6 - sl)], [-g * b * 0.5, mix(yn, y1, 0.2), -13], [-g * b * 0.78, mix(yn, y1, 0.55), -21.5], [-g * b, mix(yn, y1, 0.9), -31.5], [-g * b * 1.12, y1, -41], [-g * b * 1.2, y1, -50]];
    s.sp = 1.9;
  }
  passStart(s, Q, D, 32, from);
  out[0] = bow ? g : -g; out[1] = y1;
  var m = sc.list[1]; if (m.away && !bow && !from && Math.random() < 0.4) m.wait = rnd(3, 6);      // now and then another, small and far behind the first
}
function sharkDraw(sc, U3, dt, t) {
  var L = sc.list, s = L[0], m = L[1], i, M = sc.cfg.mates, M0 = sc.mates0 || (sc.mates0 = M.map(function (q) { return q.slice(); })), n0 = sc.cfg.count;
  sc.closeIn -= dt * 100 / speedPct; sc.want = 0;                                                 // waits between close passes are in real seconds
  if (s.away) { sc.empty -= dt; if (sc.empty <= 0) sharkPass(sc); }
  if (m.away && m.wait > 0) { m.wait -= dt; if (m.wait <= 0) {
    var g = s.Q[0][0] > 0 ? -1 : 1, y = rnd(1, 6), z = rnd(15.5, 18);                               // it crosses the other way
    passStart(m, [[g * 17, y, -39], [g * 15, y, -32], [g * 11, y, -25], [g * 6, y, -z - 2], [0, y - 0.5, -z], [-g * 6, y - 0.6, -z - 2], [-g * 11, y - 1, -25], [-g * 15, y - 1, -32], [-g * 17, y - 1, -39]], 0, 30); } }
  gl.uniform1f(U3.u.uFlap, 0);
  for (i = 0; i < 2; i++) {
    var a = L[i]; if (a.away) { a.vis = 0; continue; }
    passSwim(a, dt, a.close ? a.side * 0.10 * ss(8, 2, a.uNear - a.u - 0.4 * a.L) * ss(-6, -1, a.uNear - a.u - 0.4 * a.L) : 0); if (a.away) { a.vis = 0; if (!i) sc.empty = a.close ? rnd(15.2, 20) : rnd(5, 10); continue; }          // the water has looked empty for some seconds before and after
    a.phase = (a.phase + dt * a.beat * (1 + 0.25 * Math.min(1, Math.abs(a.turn) * 1.5))) % 6.283185307;
    gl.uniform1f(U3.u.uBend, clamp(a.turn * 0.9, -0.22, 0.22));
    if (a.close) { sharkNear(sc, U3, a, dt); gl.bindVertexArray(sc.face.vao); sc.cfg.count = sc.face.count; }
    passShow(sc, U3, a, i ? 4 : 9, i ? 0.8 : 1);
    if (a.close) { gl.uniform4f(U3.u.uPivot, 0, 0, 0, 0); gl.uniform2f(U3.u.uNeck, 0, 0); gl.uniform1f(U3.u.uFlex, 0); gl.uniform1f(U3.u.uKy, 0); gl.bindVertexArray(sc.cfg.vao); sc.cfg.count = n0; }
  }
  sc.shade += (sc.want - sc.shade) * Math.min(1, dt * 2.5); sc.rays = sc.cfg.rays * (1 - 0.5 * sc.shade);        // its bulk takes some of the light
  for (i = 0; i < sc.specks.length; i++) { var q = sc.specks[i], e = Math.exp(-dt * 1.3); q[0] += (q[3] + 0.05) * dt; q[1] += q[4] * dt; q[2] += q[5] * dt; q[3] *= e; q[4] *= e; q[5] *= e;
    if (q[0] > 2.6 || q[0] < -2.6 || q[1] > 1.6 || q[1] < -1.3 || q[2] > -0.7 || q[2] < -5.2) if (sc.shade < 0.02) { q[0] = rnd(-2.6, 2.6); q[1] = rnd(-1.2, 1.5); q[2] = rnd(-5, -0.9); } }
  var fl = s.close && s.pose ? ss(7, 3.2, s.dh) : 0;                                               // the pilot fish flick out of the way, up and to the far side
  for (i = 0; i < M.length; i++) { M[i][0] = M0[i][0] - fl * (0.10 + 0.05 * i); M[i][1] = M0[i][1] + fl * (0.17 + 0.04 * i); M[i][2] = M0[i][2] - (s.side || 1) * fl * (0.10 + 0.05 * i); }
  if (s.pose && s.d < 15) {                                // where the shoal should scatter from
    var p = s.p, w = sc.vp[3] * p[0] + sc.vp[7] * p[1] + sc.vp[11] * p[2];
    if (w > 0.5) sc.threats.push({ x: (sc.vp[0] * p[0] / w * 0.5 + 0.5) * W, y: (0.5 - (sc.vp[5] * p[1] + sc.vp[9] * p[2]) / w * 0.5) * H, r: clamp(s.L / w * H * 0.75, U * 0.08, U * 0.7) * ss(15, 11, s.d) });
  }
  sc.dist += (clamp(s.pose ? s.d : 12, 4, 12) - sc.dist) * Math.min(1, dt);                         // the shoal keeps its distance from here even when it is alone
}
var shark = swimScene({ spec: SHARK_SPEC, kind: 0, axis: 0, tilt: 0.11, rays: 0.32, fog: 0.018, amp: 0.078, pow: 2.1, wave: 5.4, flap: 0, fishPer: 18, scares: true,
  view: { tilt: 0.11, sea: 7.5, sand: 6.5, sunX: 0.56 }, setup: sharkSetup, swim: sharkDraw,
  backdrop: function (c, t, sc) { openSea(c, t, sc.cfg.view); if (sc.shade > 0.01) { c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgba(0,0,0,' + (0.28 * sc.shade).toFixed(3) + ')'; c.fillRect(0, 0, W, H); } },
  foredrop: function (c, t, sc) { sharkSpecks(c, sc); },
  mates: [[0.6, -0.03, 0.05, 0.07], [0.66, 0.012, -0.06, 0.06], [0.57, -0.07, -0.02, 0.065]],                              // pilot fish ahead of the snout
  list: [ { L: 4.6, sp: 1.9, beat: 3.6 }, { L: 3.3, sp: 1.6, beat: 4.2 } ],
  stat: function (s) { return (s.list[0].pose ? 'great white at ' + s.list[0].d.toFixed(1) + ' m, ' : 'open water, ') + s.school.b.length + ' fish'; } });
// ----- the humpback and her calf
// Where the calf keeps, from its mother's middle: metres along her, up, and to the side it is on. Mostly just above and behind her shoulder, or beside her tail.
var CALF = { by: [-4.3, 2.5, 3.3], tail: [-7.0, 1.3, 2.7], under: [-3.4, -3.6, 1.6], breath: [-0.4, 5.4, 3.4], wing: [-5.2, 0.2, 5.0], heel: [-8.2, -0.4, 3.2] };
function whaleSetup(sc) {
  sc.mat = new Float32Array(16); sc.out = [0, 0, 0]; sc.passN = Math.random() < 0.5 ? 0 : 1; sc.empty = 0; sc.dist = 16;
  sc.list.forEach(function (s) { s.phase = rnd(0, 6); s.turn = 0; s.f = null; s.pose = null; s.vis = 0; s.away = true; s.far = 46; });
  whalePass(sc, 25);
}
function whalePass(sc, from) {
  var s = sc.list[0], k = sc.list[1], out = sc.out, over = !from && sc.passN % 3 === 2, Q, D = rnd(14, 17), g = out[0] ? (Math.random() < 0.75 ? -out[0] : out[0]) : Math.random() < 0.5 ? 1 : -1;
  var y0 = rnd(-6, 8), y1 = rnd(-5, 8), yn = 0.105 * D + rnd(-0.9, 0.5), a = rnd(14, 23), b = rnd(12, 22), sl = rnd(-1.6, 1.6);
  sc.passN++; s.over = over;
  if (over) {                                             // she comes up from the deep and goes over our heads, belly and spread flippers against the light
    y0 = rnd(-1, 3);
    Q = [[g * 17, y0, -62], [g * 15, y0, -52], [g * 12.6, mix(y0, 7, 0.3), -42], [g * 10, mix(y0, 7, 0.65), -32.5], [g * 6.8, 6.9, -24], [g * 3, 7.7, -17], [-g * 1.4, 8.2, -10.5], [-g * 6, 8.5, -4], [-g * 10, 8.6, 4], [-g * 14, 8.6, 12], [-g * 18, 8.6, 20]];
    passStart(s, Q, 0, 46); s.uNear = 5;
  } else {
    Q = [[g * a * 1.25, y0, -66], [g * a * 1.14, y0, -55], [g * a, mix(y0, yn, 0.12), -43], [g * a * 0.8, mix(y0, yn, 0.5), -31.5], [g * 6.8, mix(y0, yn, 0.9), -(D + 5 + sl)],
      [-g * 1, yn, -(D - 0.5)], [-g * 8, mix(yn, y1, 0.15), -(D + 5 - sl)], [-g * b * 0.85, mix(yn, y1, 0.5), -31.5], [-g * b, mix(yn, y1, 0.88), -43], [-g * b * 1.14, y1, -55], [-g * b * 1.25, y1, -66]];
    passStart(s, Q, D, 46, from);
  }
  s.sp = 1.65; out[0] = -g; out[1] = y1;
  k.away = false; k.side = Math.random() < 0.68 ? -g : g; k.place = over ? 'wing' : 'by'; k.stay = rnd(9, 15); k.off = null; k.f = null; k.turn = 0; k.v = [0, 0, 0];
}
function calfStep(sc, s, k, dt, t) {
  var goal, i, h = Math.sqrt(s.f[0] * s.f[0] + s.f[2] * s.f[2]) || 1, hx = s.f[0] / h, hz = s.f[2] / h, ph = t * 0.23;
  k.stay -= dt;
  if (k.stay <= 0) {                                      // usually back to her shoulder, sometimes elsewhere for a while
    if (s.over) k.place = k.place === 'wing' ? 'heel' : 'wing';
    else if (k.place !== 'by') k.place = 'by'; else { i = Math.random(); k.place = i < 0.4 ? 'breath' : i < 0.72 ? 'tail' : 'under'; }
    k.stay = k.place === 'by' ? rnd(12, 20) : k.place === 'breath' ? rnd(9, 12) : rnd(8, 13);
  }
  goal = CALF[k.place];
  if (!k.off) { k.off = goal.slice(); k.off[2] *= k.side; k.vo = [0, 0, 0]; k.old = null; }
  if (dt > 0) for (i = 0; i < 3; i++) {                   // a slow spring, so it glides from place to place; and it never holds quite still
    var g2 = goal[i] * (i === 2 ? k.side : 1) + [0.55, 0.32, 0.4][i] * (Math.sin(ph * (1.3 + i * 0.5) + i * 2) + 0.6 * Math.sin(ph * (2.9 - i * 0.6) + i));
    k.vo[i] = clamp(k.vo[i] + ((g2 - k.off[i]) * 0.16 - k.vo[i] * 0.78) * dt, -1.1, 1.1); k.off[i] += k.vo[i] * dt;
  }
  var o = k.off, x = s.p[0] + hx * o[0] - hz * o[2], y = Math.min(s.p[1] + s.f[1] * o[0] + o[1], sc.cfg.view.sea - 0.9), z = s.p[2] + hz * o[0] + hx * o[2], v = k.v;
  if (!k.old || !k.f) { v[0] = s.f[0] * s.sp; v[1] = s.f[1] * s.sp; v[2] = s.f[2] * s.sp; }
  else if (dt > 0) { i = Math.min(1, dt * 1.3); v[0] += ((x - k.old[0]) / dt - v[0]) * i; v[1] += ((y - k.old[1]) / dt - v[1]) * i; v[2] += ((z - k.old[2]) / dt - v[2]) * i; }
  k.old = [x, y, z];
  var yaw = 0.13 * Math.sin(ph * 2.1 + 1), fx = v[0] * Math.cos(yaw) - v[2] * Math.sin(yaw), fz = v[0] * Math.sin(yaw) + v[2] * Math.cos(yaw), fy = v[1] * 0.85 + 0.12 * Math.sin(ph * 1.7), l = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1;
  swimPose(k, x, y, z, fx / l, fy / l, fz / l, dt, 0.16 * Math.sin(ph * 1.1 + 2));
}
function whaleDraw(sc, U3, dt, t) {
  var s = sc.list[0], k = sc.list[1], i, L = sc.list;
  if (s.away) { sc.empty -= dt; if (sc.empty <= 0) whalePass(sc); }
  if (!s.away) {
    var toUs = 0; if (s.over && s.f) toUs = 0.30 * (s.f[0] * s.p[2] - s.f[2] * s.p[0] > 0 ? 1 : -1) * ss(34, 20, s.d);   // passing over, she leans her belly our way
    s.lean = (s.lean || 0) + (toUs - (s.lean || 0)) * Math.min(1, dt * 0.5);
    passSwim(s, dt, s.lean);
    if (s.away) { k.away = true; k.pose = null; s.vis = k.vis = 0; sc.empty = rnd(2, 5); }
  }
  if (!s.away) {
    calfStep(sc, s, k, dt, t); s.wait = 0; var nearer = ss(-1.5, 1.5, k.d - s.d);                                        // 1: the calf is the farther
    for (i = 0; i < 2; i++) {
      var a = L[i]; a.phase = (a.phase + dt * a.beat * (i ? 1 + 0.35 * clamp(Math.abs(k.vo[0]) + Math.abs(k.vo[1]), 0, 1) : 1)) % 6.283185307;
      gl.uniform1f(U3.u.uBend, 0); gl.uniform1f(U3.u.uKy, clamp(a.turn * a.L / s.sp * 0.5, -0.6, 0.6));
      gl.uniform1f(U3.u.uFlap, i ? 0.2 * Math.sin(t * 0.83 + 1.7) : (s.over ? 0.34 : 0.05) + 0.17 * Math.sin(t * 0.5));
      passShow(sc, U3, a, 25, 1 - 0.31 * (i ? nearer : 1 - nearer));
    }
  }
  sc.dist += (clamp(s.pose ? s.d : 18, 12, 24) - sc.dist) * Math.min(1, dt);
}
var whale = swimScene({ spec: WHALE_SPEC, kind: 1, axis: 1, tilt: 0.15, rays: 0.16, fog: 0.011, amp: 0.05, pow: 2.3, wave: 3.4, flap: 0.22, fishPer: 30, scares: false,
  view: { tilt: 0.15, sea: 11, sand: 10, sunX: 0.6 }, setup: whaleSetup, swim: whaleDraw,
  list: [ { L: 13, sp: 1.65, beat: 1.25 }, { L: 5.2, sp: 1.65, beat: 2.1 } ],                                             // a mother and her calf
  stat: function (s) { return (s.list[0].pose ? 'humpback and calf at ' + s.list[0].d.toFixed(0) + ' m, ' : 'open water, ') + s.school.b.length + ' fish'; } });

// The surface as seen looking up: a bright round window overhead (Snell's window), and beyond its rim the dim mirrored deep.
// Ripples are short broken strokes laid on a plane above the viewer, so they crowd together with distance.
function drawWindow(c, t, tilt) {
  var up = 12.5, rim = up * 1.134, f = 0.5 * H / Math.tan(25 * Math.PI / 180), ct = Math.cos(tilt), st = Math.sin(tilt), px = W / cols, NR = 17, NX = 54, i, j, k;
  // where the sun stands: one bright patch of surface, breathing slowly, for the rays to cross
  var sunX = W * (0.60 + 0.03 * Math.sin(t * 0.05)), sunY = H * 0.07, sunR = H * (0.50 + 0.03 * Math.sin(t * 0.17));
  c.save(); c.translate(sunX, sunY); c.scale(1.35, 0.72);
  var gw = c.createRadialGradient(0, 0, 0, 0, 0, sunR);
  gw.addColorStop(0, hsl(188, 70, 76, 0.05)); gw.addColorStop(0.35, hsl(191, 74, 64, 0.042)); gw.addColorStop(1, hsl(200, 75, 40, 0));
  c.fillStyle = gw; c.fillRect(-W, -H, W * 2, H * 2); c.restore(); c.lineCap = 'round';
  for (k = 0; k < 3; k++) {                                            // sun glitter: scattered flakes that swell and go out, thickest at the centre
    c.strokeStyle = hsl(187, 70, 82, 0.24 + 0.26 * k); c.lineWidth = px * (0.9 + 0.35 * k); c.beginPath();
    for (i = 0; i < 340; i++) {
      var q = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, gr = sunR * 1.05 * Math.pow(q, 0.8), ga = Math.abs(Math.sin(i * 78.233) * 12543.123) % 1 * 6.2831853 + 0.25 * Math.sin(t * 0.11 + i), gl2 = Math.sin(t * (0.5 + 0.35 * (i * 0.618 % 1)) + i * 2.7) - 0.55 * q;
      if (gl2 < 0.02 || Math.min(2, Math.floor(gl2 * 3.4)) !== k) continue;
      var gx = sunX + Math.cos(ga) * gr * 1.45 + H * 0.012 * Math.sin(t * 0.4 + i), gy = sunY + Math.sin(ga) * gr * 0.62, gh = px * (0.8 + 4.5 * gl2 * (0.4 + 0.6 * (i * 0.414 % 1)));
      c.moveTo(gx - gh, gy); c.quadraticCurveTo(gx, gy + px * 1.2 * Math.sin(t * 0.6 + i), gx + gh, gy);
    }
    c.stroke();
  }
  var lit = c.createRadialGradient(sunX, sunY, 0, sunX, sunY, H * 0.85);       // ripples are bright under the sun and fade away from it
  lit.addColorStop(0, hsl(188, 75, 84, 0.62)); lit.addColorStop(0.45, hsl(190, 70, 74, 0.28)); lit.addColorStop(1, hsl(194, 65, 66, 0.13));
  for (i = 0; i < NR; i++) {
    var el = (21 + 46 * Math.pow(i / (NR - 1), 0.85)) * Math.PI / 180, z = up / Math.tan(el), dep = up * st + z * ct, half = dep / f * W * 0.52;
    for (k = 0; k < 2; k++) {                                          // k = 1: inside the window; 0: the dim water around it
      c.strokeStyle = k ? lit : hsl(202, 60, 58, 0.13); c.lineWidth = k ? Math.max(px, H * 0.0045) : px; c.beginPath();
      var pen = false;
      for (j = 0; j <= NX; j++) {
        var x = (j / NX * 2 - 1) * half, zz = z + 0.35 * Math.sin(x * 0.8 + t * 0.45 + i * 1.9), inside = x * x + zz * zz < rim * rim * (1 + 0.05 * Math.sin(x * 1.3 + t * 0.3));
        var n = Math.sin(x * 0.62 + i * 2.3 + t * 0.32) + Math.sin(x * 0.27 - i * 1.1 - t * 0.21) + 0.6 * Math.sin(x * 1.7 + i * 4.1 - t * 0.5);
        if (inside === (k === 1) && n > (k ? 0.35 : 0.8)) {
          var d2 = up * st + zz * ct, sx = W / 2 + x / d2 * f, sy = H / 2 - (up * ct - zz * st) / d2 * f;
          if (pen) c.lineTo(sx, sy); else c.moveTo(sx, sy); pen = true;
        } else pen = false;
      }
      c.stroke();
    }
  }
}
// A mixed group of rays circling overhead, seen from below against the light.
// Paths are set out from the middle of the view: `deep` metres away, `rise` metres above centre. The leader (eight: true) swims a figure of
// eight whose crossing always brings it toward us through the middle; the others do the same on a larger scale, turning beyond the edges.
var mantas = swimScene({ kind: 3, axis: 1, rays: 0.2, fog: 0.036, amp: 0.02, pow: 2, wave: 4, flap: 1.05, wing: true, glide: true, tilt: 41 * Math.PI / 180, fishPer: 40, scares: false,
  pos: function (s, th) {
    var ty = 0.7547, tz = 0.6561, y = s.rise * ty + s.deep * tz, z = s.rise * tz - s.deep * ty, x, k;
    if (s.eight) {
      x = s.X * Math.sin(th) + 0.3 * Math.sin(th * 0.37 + s.g); y += s.ya * Math.sin(th * 0.63 + s.g); z += s.Z * Math.sin(th * 2);
      k = Math.max(0, Math.cos(th - 0.35)); k = 1 - s.dip * k * k * k * ss(0.35, 0.95, Math.sin(th * 0.25 + s.g));      // on some laps it comes in close, straight toward the eye
      return [x * k, y * k, z * k];
    }
    k = 0.5 * Math.sin(th * 0.11 + s.g); x = s.X * Math.sin(th); var q = s.Z * Math.sin(th * 2), cs = Math.cos(k), sn = Math.sin(k);   // the oval slowly swings round
    return [s.x0 + x * cs - q * sn, y + s.ya * Math.sin(th * 1.5 + s.g) + 0.4 * s.ya * Math.sin(th * 0.43 + s.g * 2), z + x * sn + q * cs];
  },
  backdrop: function (c, t) { c.globalCompositeOperation = 'lighter'; drawWindow(c, t, 41 * Math.PI / 180); },
  list: [ { breed: RAYS.eagle, L: 3.7, eight: true, X: 7.6, Z: 3.2, deep: 10.8, rise: 0.7, ya: 0.6, dip: 0.12, g: 0.4, sp: 1.2, dir: 1, th: -1.0, beat: 2.2 },
          { breed: RAYS.leopard, back: true, L: 2.9, x0: -1, X: 8.5, Z: 3.3, deep: 13.4, rise: -0.8, ya: 0.9, g: 2.6, sp: 1.25, dir: -1, th: 2.0, beat: 2.3 },
          { breed: RAYS.bat, L: 3.4, x0: 1.5, X: 10, Z: 4.2, deep: 14.0, rise: 1.6, ya: 1.1, g: 4.4, sp: 1.35, dir: 1, th: 2.1, beat: 2.0 },
          { breed: RAYS.sting, L: 2.8, x0: 0, X: 11, Z: 4.2, deep: 17.0, rise: 0.4, ya: 1.6, g: 1.3, sp: 1.35, dir: 1, th: 4.6, beat: 2.4 },
          { breed: RAYS.tiger, back: true, L: 2.8, x0: -1, X: 11, Z: 4.4, deep: 15.5, rise: 0.4, ya: 1.3, g: 5.5, sp: 1.3, dir: -1, th: 0.6, beat: 2.2 } ],
  stat: function (s) { return s.list.length + ' rays, the nearest ' + s.dist.toFixed(0) + ' m off'; } });
// ---------- dolphins ----------
// They have a shader of their own. The body is bent about a curved spine, each cross-section staying square to it; the light is daylight from
// above, broken by the ripples into a moving web that lies over their backs.
var VS_DOL = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec3 aUV;
uniform mat4 uVP, uM; uniform float uPhase, uAmp, uKy, uKp, uTwist, uFace; uniform vec2 uNeck; uniform vec3 uFinL, uFinR, uPivot;
out vec3 vN, vW, vUV, vOP;
vec2 rot(vec2 a, float t){ float c = cos(t), s = sin(t); return vec2(c * a.x - s * a.y, s * a.x + c * a.y); }
// The stroke: nothing at the head, starting at the chest and growing to the tail, travelling backward. x: height, y: its slope along s.
vec2 stroke(float s){
  float r = max(s - .17, 0.) / .83, a = uAmp * pow(r, 1.75), da = uAmp * 1.75 / .83 * pow(max(r, 1e-4), .75), ph = uPhase - 2.7 * s, h = max(0., 1. - s / .36);
  return vec2(a * sin(ph) - uAmp * .10 * h * h * sin(uPhase - .9), da * sin(ph) - 2.7 * a * cos(ph) + uAmp * .556 * h * sin(uPhase - .9));   // the head gives a very little against it
}
void bend(inout vec3 p, inout vec3 n, float k, bool side){                         // along an arc, keeping its length
  if (abs(k) < .002) return;
  float a = k * p.x;
  if (side) { float r = 1. / k - p.z; p = vec3(sin(a) * r, p.y, 1. / k - cos(a) * r); n.xz = rot(n.xz, a); }
  else { float r = 1. / k - p.y; p = vec3(sin(a) * r, 1. / k - cos(a) * r, p.z); n.xy = rot(n.xy, a); }
}
void nod(inout vec3 p, inout vec3 n, float k, bool side){                          // the same, but only the first .15 bends: beyond it the head is stiff
  float x = p.x, over = max(x - .15, 0.), a = k * .15; p.x = x - over; bend(p, n, k, side);
  if (over > 0.) { if (side) p.xz += over * vec2(cos(a), sin(a)); else p.xy += over * vec2(cos(a), sin(a)); }
}
void main(){
  vec3 p = aPos, n = aNrm; vOP = aPos; float s = aUV.x, fin = aUV.z;
  if (fin < .5) p.yz *= 1. - .10 * uFace * exp(-pow((s - .172) / .030, 2.));       // face to face, the throat narrows a little behind the head
  if (fin > 1.5 && fin < 2.5) {                                                    // a flipper: feathers, droops and sweeps about the shoulder
    float sz = sign(p.z); vec3 piv = vec3(uPivot.xy, uPivot.z * sz), q = p - piv, A = sz > 0. ? uFinR : uFinL; q.z *= sz; n.z *= sz;
    float w = clamp(q.z / .15, 0., 1.);
    q.xy = rot(q.xy, -A.z * (.5 + .5 * w)); n.xy = rot(n.xy, -A.z * (.5 + .5 * w));
    float d = A.y - .30 * w * w; vec2 yz = rot(vec2(q.z, q.y), -d), nn = rot(vec2(n.z, n.y), -d); q.zy = yz; n.zy = nn;   // hangs a little, curving level again toward the tip
    q.xz = rot(q.xz, A.x); n.xz = rot(n.xz, A.x);
    q.z *= sz; n.z *= sz; p = q + piv; s = .5 - uPivot.x;
  }
  s = clamp(s, 0., 1.);
  if (fin > 2.5 || s > .925) {                                                     // flukes hinge on the stock: they tilt to press on the water, and the tips trail
    vec2 b = stroke(.925); float cp = cos(uPhase - 2.7 * .925 - .35), e = abs(aPos.z) / .136;
    float a = -b.y * .8 + uAmp * 3.0 * cp; vec2 q = vec2(p.x + .425, p.y - uAmp * .42 * e * e * cp);
    p.xy = vec2(-.425, b.x) + rot(q, a); n.xy = rot(n.xy, a);
  } else {
    float x0 = .5 - s; vec2 b = stroke(s); float a = atan(-b.y);
    p.xy = vec2(x0, b.x) + rot(vec2(p.x - x0, p.y), a); n.xy = rot(n.xy, a);
  }
  float ta = uTwist * p.x; p.yz = rot(p.yz, ta); n.yz = rot(n.yz, ta);
  if (p.x > .17) { p.x -= .17; nod(p, n, uNeck.x / .15, true); nod(p, n, uNeck.y / .15, false); p.x += .17; }      // the neck turns ahead of the body
  bend(p, n, uKy, true); bend(p, n, uKp, false);
  vec4 w4 = uM * vec4(p, 1.); vW = w4.xyz; vN = mat3(uM) * normalize(n); vUV = aUV; gl_Position = uVP * w4;
}`;
var FS_DOL = `#version 300 es
precision highp float;
in vec3 vN, vW, vUV, vOP; uniform float uT, uVis, uSea, uL, uTexel, uFace; uniform vec4 uSkin, uWeb; out vec4 o;     // uSkin: tone, warmth, seed, how marked; uWeb: the light's drift along and across, the heading's level sideways direction (x, z); uTexel: the size of one texel a metre away, in body lengths
float line(float d, float w, float px){ w = max(w, px); return smoothstep(w + px * .6, w * .5, abs(d)) * smoothstep(.013, .007, px); }     // a fine line, kept wide enough to survive as text, and gone when far off
float seg(vec2 p, vec2 a, vec2 b){ vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.)); }
float h1(float n){ return fract(sin(n * 91.17) * 4375.85); }
void main(){
  float lap = .09 * (.5 + .28 * sin(vW.x * 2.3 + uT * 2.9 + vW.z) + .22 * sin(vW.x * 6.1 - uT * 4.3 + vW.z * 2.7));
  if (vW.y > uSea + lap) discard;                                                  // out in the air: hidden, seen from beneath
  float s = vUV.x, v = vUV.y, fin = vUV.z, y = vOP.y, side = sign(vOP.z), px = uTexel * length(vW), sd = uSkin.z, near = smoothstep(.012, .004, px);
  vec3 V = normalize(-vW), n = normalize(vN); if (dot(n, V) < 0. && fin > .5) n = -n;
  // ----- the skin
  vec3 cape = vec3(.105, .142, .188), flank = vec3(.43, .49, .55), pale = vec3(.75, .715, .655), base; float gape = 0., eye = 0., glint = 0.;
  if (fin < .5) {
    float wob = .05 * sin(s * 19. + sd) + .03 * sin(s * 47. + sd * 2.3), q = (s - .455) / .115;
    float cl = .52 - .50 * exp(-q * q) - .30 * smoothstep(.60, .90, s) - .22 * smoothstep(.13, .06, s) + wob;          // the cape dips below the dorsal fin
    float bl = -.42 - .5 * smoothstep(.52, .86, s) + .20 * smoothstep(.24, .10, s) + wob * .8;
    base = mix(flank, cape, smoothstep(cl - .20, cl + .16, v));
    base = mix(pale, base, smoothstep(bl - .16, bl + .20, v));
    float bz = v - mix(-.30, .62, smoothstep(.27, .60, s));                                                            // the pale blaze, sweeping up from the flank behind the flipper toward the fin
    base = mix(base, mix(flank, pale, .75), .72 * uSkin.w * smoothstep(.26, .02, abs(bz)) * smoothstep(.27, .38, s) * smoothstep(.66, .52, s));
    float bz2 = v - mix(.55, -.15, smoothstep(.60, .84, s));                                                           // and a fainter one coming forward from the tail
    base = mix(base, mix(flank, pale, .45), .5 * uSkin.w * smoothstep(.24, .04, abs(bz2)) * smoothstep(.60, .68, s) * smoothstep(.88, .78, s));
    float jaw = -.0175 - .004 * smoothstep(.0, .05, s) + (.0085 + .004 * uFace) * smoothstep(.066 - .03 * uFace, .112, s);                              // the mouth: along the beak, then up at its corner, below the eye
    base = mix(base, cape * 1.25, smoothstep(.075, .055, s) * smoothstep(jaw - .001, jaw + .004, y));                   // a dark upper beak over a pale lower jaw
    base = mix(base, pale * .95, smoothstep(.115, .08, s) * smoothstep(jaw + .001, jaw - .004, y));
    float st = min(seg(vec2(s, y), vec2(.062, -.004), vec2(.122, -.0045)), seg(vec2(s, y), vec2(.134, -.008), vec2(.222, -.038)));
    bool front = uFace > .5; float az = abs(vOP.z), fz = (az - .017) / .026;                                            // face to face the features are laid out as seen from the front (across, up), not along the side
    vec2 eq = front ? vec2(.0425 - az, y - .0045) : vec2(s - .131, (y + .0022) * 1.2); float de = length(eq), er = max(front ? .0100 : .0074, px * 2.7); if (s > .16) de = 1.;
    base = mix(base, cape * .9, .75 * (1. - uFace) * smoothstep(.0085 + px, .002, st) * smoothstep(.012, .024, de));                                                // the stripe from beak to eye, and on to the flipper
    gape = line(y - jaw, .0024 + .0012 * uFace, px) * step(s, .112 - .008 * uFace) * step(.0015, s);
    float sm = -.0185 + .013 * pow(clamp(fz, 0., 1.3), 1.5);
    if (front && s > .064 && s < .2) {                                                                                  // plain cheeks under a darker brow, and a pale chin: nothing to compete with the eyes and the smile
      vec3 mask = mix(flank * 1.12, cape * 1.35, smoothstep(.014, .036, y)); mask = mix(pale, mask, smoothstep(sm - .003, sm + .003, y)); base = mix(base, mask, smoothstep(.2, .15, s));
    }
    if (front) gape = line(y - sm, .0046, px) * smoothstep(1.12, .98, fz) * step(s, .14) * step(.0015, s);   // the smile, out and up from the beak
    float crease = line(s - .0655 - .10 * max(0., -.003 - y), .0042 - .0022 * uFace, px) * smoothstep(-.012, .002, y);
    base *= (1. - .92 * gape) * (1. - .85 * crease);
  
    base = mix(base, pale * .9, .8 * smoothstep(er + .009 + px * 1.6, er + .002 + px * .5, de)); eye = smoothstep(er + px * .4, er * .7, de) * smoothstep(.013, .007, px); base = mix(base, vec3(.006, .007, .010), eye);
    glint = smoothstep(.0026 + px, .0010, length(eq - vec2(-.0022, .0036))) * smoothstep(.0036, .0018, px);
    base *= 1. - .6 * line(length(vec2(s - .137, vOP.z * .7)), .0045, px) * step(0., v);                                 // the blowhole
    base *= 1. + .06 * sin(s * 61. + v * 5. + sd) * sin(s * 23. - v * 9. + sd * 1.7);                                    // never quite even
    vec2 fr = vec2(s, asin(clamp(v, -1., 1.)) * .07 * (1. - .6 * s) * side) * 190.; vec2 fc = floor(fr); float fh = h1(dot(fc, vec2(1.7, 37.3)) + sd);   // freckles scattered on the belly
    base *= 1. - .5 * near * uSkin.w * step(.70, fh) * smoothstep(-.25, -.6, v) * smoothstep(.13, .2, s) * smoothstep(.6, .4, s) * smoothstep(.42 * h1(fh * 5.) + .1, .08, length(fract(fr) - .5 + .5 * vec2(h1(fh * 9.) - .5, h1(fh * 17.) - .5)));
    for (int i = 0; i < 3; i++) {                                                                                        // a few old scratches: sets of fine pale strokes
      float k = float(i) + sd * 7.; vec2 a = vec2(.22 + .55 * h1(k), .055 * (h1(k + 3.3) - .35)), g = vec2(s, y) - a; float an = (h1(k + 5.1) - .5) * 1.6, ca = cos(an), sa = sin(an); g = vec2(ca * g.x + sa * g.y, -sa * g.x + ca * g.y);
      if ((h1(k + 8.7) > .5) == (side > 0.)) base += .22 * near * line(mod(g.y + .003, .006) - .003, .0009, px) * step(abs(g.y), .009) * smoothstep(.055, .03, abs(g.x));
    }
  } else if (fin < 1.5) base = mix(cape * 1.5, flank * .8, smoothstep(.35, 1., v) * .5);                                // dorsal fin
  else if (fin < 2.5) base = mix(flank * .95, cape * 1.15, smoothstep(-.6, .2, n.y));
  else base = mix(flank * 1.05, cape * 1.1, smoothstep(-.5, .2, n.y));
  base *= uSkin.x * mix(vec3(1.), vec3(1.07, 1., .92), uSkin.y);
  // ----- the light
  float D = length(vW), up = n.y, face = clamp(dot(n, V), 0., 1.), depth = max(0., uSea - vW.y);
  vec3 L = normalize(vec3(.22, 1., .42)); float key = smoothstep(-.35, 1., dot(n, L));
  vec3 amb = mix(vec3(.25, .285, .30), vec3(.44, .60, .70), smoothstep(-1., .9, up)); amb += vec3(.30, .31, .29) * pow(max(-up, 0.), 1.5);     // light thrown back up from the deep, warming the belly
  float form = mix(.40, 1., pow(face, .75));                                                                               // turning away from us, and so rounder
  vec3 sun = vec3(.92, 1.02, 1.02) * (1.05 - .035 * min(depth, 10.));
  if (fin < .5) {                                                                                                          // shade gathered where parts meet: behind the crease, under the beak, at the throat; and a belly that rounds away
    float under = smoothstep(.1, -.5, v);
    form *= 1. - .45 * (1. - uFace) * smoothstep(.066, .070, s) * smoothstep(.086 - .009 * uFace, .072, s) * smoothstep(-.4, .2, v);
    form *= 1. - uFace * under * (.12 * smoothstep(.062, .080, s) * smoothstep(.135, .10, s) + .60 * exp(-pow((s - .175) / .026, 2.)) + .38 * smoothstep(.24, .50, s));
    form *= mix(1., .52 + .68 * pow(face, 1.6), uFace * under * smoothstep(.12, .2, s));
  }
  float fill = fin < .5 ? .30 * uFace * face * smoothstep(.2, .14, s) : 0.;                                                 // a little light thrown back from in front, so a face can be read
  // the web: two bent sets of bright lines, laid on from above and drawn slowly along the body
  vec2 w = vec2((.5 - s) * uL + uWeb.x, dot(vW.xz, uWeb.zw) + .35 * vOP.y * uL + uWeb.y) * 2.9;
  w += .42 * vec2(sin(w.y * 1.3 + uT * .55 + sd), sin(w.x * 1.15 - uT * .47));
  float a1 = sin(w.x * 1.7 + 1.1 * sin(w.y * 1.9 + uT * .62)), b1 = sin(w.y * 1.8 + .9 * w.x + 1.2 * sin(w.x * 1.35 - uT * .53 + sd)), fw = clamp(fwidth(w.x) + fwidth(w.y), 0., 2.);
  float r1 = 1. - abs(a1), r2 = 1. - abs(b1), web = pow(r1, 6.) + pow(r2, 6.) + 1.3 * r1 * r1 * r2 * r2 * r2; web = mix(web, .42, smoothstep(.45, 1.3, fw));
  web *= 1. - .7 * uFace * smoothstep(.24, .16, s); float lit = smoothstep(-.12, .75, up) * exp(-.06 * depth) * (fin < .5 ? 1. : .6);
  vec3 col = base * (amb * form + sun * key * mix(.55 - .35 * uFace, 1., form) * (.62 + .25 * web * lit));
  col += base * fill; col += web * lit * (base * 1.55 + .09) * sun * 1.15;
  float rim = pow(1. - face, 2.6) * smoothstep(-.10, .55, up); if (fin > .5) rim = max(rim * .7, .75 * smoothstep(.10, .015, v) * smoothstep(-.9, .0, up));   // daylight along the back and the front edges of the fins
  col += rim * vec3(.40, .60, .70) * (1. - .04 * min(depth, 10.)) * (1. - eye);
  vec3 H = normalize(L + V); col += (1. - .75 * uFace * smoothstep(.06, .03, s)) * (pow(max(dot(n, H), 0.), 60.) * (.35 + .5 * min(web, 1.2)) + .14 * pow(max(dot(n, H), 0.), 9.)) * vec3(.85, .97, 1.) * (1. - eye) * (1. - gape);   // wet highlights
  if (fin < .5) col += mix(vec3(.26, .22, .15), vec3(.42, .33, .20), uFace) * smoothstep(.45, .95, up) * smoothstep(.06, .10, s) * smoothstep(.24, .13, s) * exp(-.10 * depth);   // sunlight resting on the crown of the head
  col += glint * .8;
  col = mix(col, vec3(.80, .93, 1.), smoothstep(.16, 0., uSea + lap - vW.y) * .8);                                         // white water where it breaks the surface
  col = col / (1. + .30 * max(col.r, max(col.g, col.b)));                                                                  // a soft shoulder: never clipped flat
  // ----- the water between: it takes the red first and gives back blue
  col = col * exp(-D * vec3(.078, .040, .032)) * 1.44 * (1. - .10 * uFace) + vec3(.012, .070, .105) * (1. - exp(-D * .07));
  float l = max(col.r, max(col.g, col.b)); col *= mix(.52, 1.12, smoothstep(.10, .52, l)) + .25 * l;                            // text shows a narrower range than the eye: spread the darks and lights apart
  col *= mix(mix(.72, .90, uFace), 1., smoothstep(1., 3.8, D));                                                                             // the eye stops down for one that fills the view
  o = vec4(min(col, .97) * uVis, 1.);
}`;
// Staging. The camera drifts with the pod, so all places are measured from the eye: metres to the right, up, and (negative) away. There are two
// small parties. One makes the hero's pass, out of the deep, close by, and away up toward the light; meanwhile the other crosses far behind,
// rises to breathe or leaps; then they change places. Each party follows a smooth curve (passAt), its members a little behind one another and
// drawn aside, so they gather as they come near and fan out as they leave. Once in a long while a party comes right up to the glass to play.
var SEA = 6.2, POD_TILT = 0.17, POD_SEES = 27;            // the surface, metres above the camera; the camera's upward pitch; and how far one can see
// s: points given as [across the view -1..1, up it -1..1, metres off]; m: as [right, up, away] in metres. v: metres a second when near and
// when far; form: which formation follows; roll: shows its belly; face: comes at us head on; young: led by the calf when it is in the party.
var POD_HERO = [
  { s: [[-.30, -.30, 30], [-.42, -.36, 21], [-.54, -.42, 13.5], [-.44, -.42, 7.6], [-.05, -.32, 4.6], [.42, -.10, 4.9], [.66, .14, 8], [.62, .28, 13.5], [.5, .34, 21], [.4, .34, 30], [.35, .34, 38]] },   // out of the deep, round, and away
  { s: [[.9, -1.6, 20], [.75, -1.35, 14], [.52, -1.05, 9], [.22, -.6, 5.6], [-.08, -.16, 4.6], [-.32, .2, 6.2], [-.44, .4, 10.5], [-.42, .42, 17], [-.36, .4, 25], [-.3, .36, 34]] },                      // up from below
  { s: [[-1.6, .05, 19], [-1.35, -.02, 13], [-.95, -.14, 8.4], [-.42, -.28, 5.2], [.12, -.26, 4.2], [.58, -.12, 5.0], [.82, .1, 8], [.74, .25, 14], [.56, .32, 22], [.45, .33, 32]] },                     // in from one side
  { roll: 1, s: [[.2, -.3, 30], [.45, -.4, 20], [.62, -.45, 12.5], [.52, -.42, 7.6], [.12, -.3, 4.9], [-.35, -.14, 4.9], [-.7, .1, 8], [-.76, .26, 14], [-.62, .32, 22], [-.5, .33, 32]] },              // a slow roll as it goes by
  { m: [[3.6, -1.9, 3.4], [3.2, -1.7, .6], [2.5, -.95, -2.0], [1.5, -.1, -4.3], [.2, .6, -6.4], [-1.1, 1.4, -9.5], [-2.0, 2.8, -14], [-2.0, 3.9, -20], [-1.6, 4.4, -27], [-1, 4.6, -34]] },               // from beside us, and off into the light
  { face: .6, at: -.7, form: 3, m: [[5, -7, -28], [4, -6, -21], [2.8, -4.4, -14.5], [1.6, -2.8, -9.2], [.7, -1.3, -5.8], [-.1, -.4, -4.3], [-1.4, .5, -4.3], [-3, 1.6, -6.2], [-4.2, 2.9, -10.5], [-4.6, 3.9, -17], [-4, 4.3, -26]] } ];   // face to face, curious
var POD_FAR = [
  { m: [[14, -2, -25], [10, -1.2, -19], [6, -.4, -15.5], [2, .3, -14], [-1.5, 1.1, -15], [-5, 2.2, -18], [-8, 3.2, -23], [-10, 3.6, -29]] },
  { m: [[-11, -8, -20], [-6.5, -6, -15], [-2.5, -4.4, -12.5], [1, -3, -12], [4.5, -1.2, -14], [8, .6, -18], [11, 2, -25], [13, 3, -32]] },
  { young: 1, v: [2.6, 3.2], m: [[13, 2, -21], [7.5, .6, -15], [3.4, -1.2, -11.8], [-.5, -1.7, -11], [-3.4, -.2, -11.6], [-5.8, 1.8, -14], [-9, 2.8, -19], [-13, 2.8, -27]] },             // the young one and a companion, quick and playful
  { air: 1, v: [1.7, 2.6], m: [[11, -.5, -22], [7.5, .5, -17], [4.2, 2.6, -13.8], [2, 5.0, -12.2], [.2, 6.5, -11.7], [-1.6, 6.3, -11.7], [-3.8, 4.5, -12.8], [-6.5, 3, -16], [-9.5, 2.2, -21], [-13, 2, -28]] },   // up for a breath
  { air: 2, v: [4.3, 3.6], m: [[8, -4, -24], [6.2, -3, -18], [4.4, -.6, -14], [2.8, 3.2, -12.2], [1.3, 7.2, -11.5], [-.3, 9.2, -11.3], [-1.9, 7.4, -11.5], [-3.2, 3.6, -12.2], [-4.8, 1.2, -14], [-7.5, .6, -18.5], [-11, .6, -26]] } ];     // a leap, seen from beneath
var POD_PLAY = [
  { face: 1, form: 2, at: -1.45, v: [.36, 5], m: [[2.6, -4.8, -21], [2.6, -3.9, -14.5], [2.35, -2.6, -8.6], [1.65, -1.05, -4.4], [.95, -.30, -2.5], [.38, .03, -1.6], [-.4, .4, -1.2], [-1.7, 1.0, -.6], [-3.0, 1.7, .6], [-4.6, 2.4, 2.2]] },   // up to the glass, face to face
  { eye: 1, form: 3, at: -.9, v: [.8, 5], m: [[.2, -2.4, -21], [-.6, -1.9, -14.5], [-1.2, -1.25, -8.8], [-1.55, -.6, -4.9], [-1.4, -.1, -2.25], [-.6, .05, -1.2], [.7, .15, -1.05], [2.0, .4, -.5], [3.4, .9, .6], [5, 1.4, 2]] },       // along it, on its side, one eye on us
  { cork: 1, form: 3, at: -1.0, v: [1.0, 5], m: [[5.4, -5, -21], [4.0, -4.1, -14.5], [2.5, -3.0, -9], [1.0, -1.75, -4.7], [-.1, -.7, -2.3], [-.8, .05, -1.5], [-1.9, 1.0, -1.0], [-3.2, 2.2, -.4], [-4.8, 3.2, 1]] },                     // a corkscrew, trailing bubbles
  { young: 1, form: 0, at: -.5, v: [1.9, 4.6], m: [[7.5, -2.4, -21], [6, -1.9, -14.5], [4.3, -1.3, -8.8], [2.5, -.7, -4.8], [.7, -.1, -2.6], [-1.1, .3, -2.0], [-2.9, .7, -2.4], [-5, 1.3, -4], [-8, 2, -7]] } ];            // the young one and a companion, darting past; at: where on the curve, counted from its nearest point, the leader lingers
// Formations of the two that follow: how far behind along the curve (in steps of it), and metres to the right, up and farther off.
var PODS = [ [[.40, .1, -1.0, 1.9], [1.25, -2.6, -.6, 5.0]], [[.62, .5, -1.15, 2.4], [1.35, 2.8, -1.9, 5.0]], [[.34, .95, .05, 1.1], [.62, -1.7, .35, 1.9]], [[.8, 1.5, .7, 2.6], [1.25, -1.8, -.3, 4.0]] ];
var POD_AT = [0, 0, 0, 0, 0, 0], podSkin = [[1.0, .2, 1.3, 1], [.9, .05, 2.9, .7], [1.12, .3, 4.1, .8], [.96, .35, 5.6, 1], [1.2, .15, 7.7, .35], [.86, .1, 9.2, .85]];
function podPick(P, list, last) { var k; do k = Math.floor(Math.random() * list.length); while (k === last && list.length > 1); return k; }
function podStart(sc) {
  var i, P = sc.pod = { C: [0, 0], cam: [0, 0], last: { hero: -1, far: -1, play: -1 }, farN: 0, playIn: rnd(100, 230), silver: 6, ring: 0, bub: 0, rings: [], bubbles: [], hero: null };
  for (i = 0; i < 10; i++) P.rings.push({ x: 0, z: 0, age: 9, big: 1 });
  for (i = 0; i < 220; i++) P.bubbles.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0, age: 9, life: 1, ph: rnd(0, 6.28) });
  sc.list.forEach(function (s, i) {
    s.p = [0, 0, -40]; s.f = [1, 0, 0]; s.w = [0, 0, 0]; s.q = [0, 0, 0]; s.seen = false; s.fresh = true; s.roll = 0; s.neck = [0, 0]; s.phase = i * 1.7; s.effort = 0.5; s.burst = i % 2 === 0; s.burstIn = 2 + i; s.web = i * 3.1; s.v = 2; s.wet = 0; s.air = 0; s.under = true; s.pose = null;
  });
  P.g = [{ who: [0, 1, 2], u: 0, idle: 0 }, { who: [3, 4, 5], u: 0, idle: 0 }];
  podGo(sc, P, P.g[0], 'hero', 12); podGo(sc, P, P.g[1], 'far', 17);
}
// Give a party its next curve. from: begin already this near.
function podGo(sc, P, g, role, from) {
  var list = role === 'hero' ? POD_HERO : role === 'play' ? POD_PLAY : POD_FAR, k = podPick(P, list, P.last[role]), asp = clamp(W / H, 0.6, 2), wide = clamp(asp / 1.55, 0.6, 1.2), i, j, tn = 0.4663, ct = Math.cos(POD_TILT), st = Math.sin(POD_TILT), sd = Math.random() < 0.5 ? 1 : -1;
  if (role === 'far') { k = P.farN++ % 3 === 1 ? 3 + (P.farN % 2 ^ (Math.random() < 0.3 ? 1 : 0)) : Math.floor(Math.random() * 3); if (g.who.indexOf(4) < 0 && k === 2) k = 0; if (k === P.last.far) k = (k + 1) % 2; }
  if (role === 'play' && list[k].young && g.who.indexOf(4) < 0) k = Math.random() < 0.5 ? 0 : 1;
  P.last[role] = k; var T = list[k], n;
  var Q = (T.s || T.m).map(function (p) { return T.s ? [p[0] * sd * asp * tn * p[2], p[1] * tn * p[2] * ct + p[2] * st, p[1] * tn * p[2] * st - p[2] * ct] : [p[0] * sd * wide, p[1], p[2]]; });
  if (role !== 'play') for (i = 0; i < Q.length; i++) { for (j = 0; j < 3; j++) Q[i][j] += rnd(-0.03, 0.03) * Math.abs(Q[i][2]) * (T.air ? 0.2 : 1); if (!T.air) Q[i][1] = Math.min(Q[i][1], SEA - 1.1); }
  g.Q = Q; n = g.n = Q.length - 3; g.T = T; g.role = role; g.sd = sd; g.idle = 0; g.age = 0; g.spin = 0; g.lean = 0; g.form = T.form === undefined ? (role === 'hero' && Math.random() < 0.45 ? 0 : Math.floor(Math.random() * 2)) : T.form;
  g.order = T.young && g.who.indexOf(4) >= 0 ? [4, 5, 3] : g.who; if (role !== 'play' && !T.young && g.who[0] === 0 && Math.random() < 0.4) g.order = [1, 0, 2];
  // bring the nearest point to the distance wanted: a hero fills 35 to 50 percent of the width
  var best, at = 0, u, d, want = role === 'hero' ? rnd(3.5, 4.1) / clamp(1.55 / asp, 0.7, 1.5) : 0;
  for (i = 0; i < 6; i++) {
    best = 1e9; for (u = 0; u < n; u += 0.05) { d = away3(passAt(Q, u, POD_AT)); if (d < best) { best = d; at = u; } }
    if (!want || Math.abs(best - want) < 0.05) break;
    for (j = 0; j < Q.length; j++) { var e = (j - 1 - at) / 1.5; Q[j][2] -= (want - best) * Math.exp(-e * e) * 1.1; }
  }
  g.at = at; g.u = 0; if (from) while (g.u < at && away3(passAt(Q, g.u, POD_AT)) > from) g.u += 0.02;
  g.order.forEach(function (w, i) { var s = sc.list[w]; s.fresh = true; s.seen = false; s.lag = 0; });
  if (role !== 'far') P.hero = g;
}
// Where member i of a party is when the party is at u and the scene at time t.
function podPlace(g, i, u, t, o) {
  var f = i ? PODS[g.form][i - 1] : null, lag = f ? f[0] : 0, w = u - lag, k, T = g.T;
  passAt(g.Q, clamp(w, 0, g.n - 0.0005), POD_AT);
  if (f) { k = 1 + 0.16 * (Math.sqrt((w - g.at) * (w - g.at) + 0.5) - 0.7) * (g.role === 'play' ? 0.5 : 1); o[0] = POD_AT[0] + f[1] * g.sd * k + 0.14 * Math.sin(t * 0.31 + i * 2 + g.sd); o[1] = POD_AT[1] + f[2] * k * (T.air ? 0.15 : 1) + 0.12 * Math.sin(t * 0.37 + i * 4); o[2] = POD_AT[2] - f[3] * (0.7 + 0.3 * k); if (!T.air) { k = o[1] - SEA + 1.4; if (k > -1) o[1] = SEA - 1.4 - Math.exp(-(k + 1)); } }          // eased under the surface, never through it
  else { o[0] = POD_AT[0]; o[1] = POD_AT[1]; o[2] = POD_AT[2]; }
  return w > 0.001 && w < g.n - 0.03;
}
function podBubble(P, x, y, z, vx, vy, vz, r, life) {
  var b = P.bubbles[P.bub = (P.bub + 1) % P.bubbles.length]; b.x = x; b.y = y; b.z = z; b.vx = vx; b.vy = vy; b.vz = vz; b.r = r; b.age = 0; b.life = life;
}
function podRing(P, x, z, big) { var r = P.rings[P.ring = (P.ring + 1) % P.rings.length]; r.x = x; r.z = z; r.age = 0; r.big = big; }
var POD_O = [0, 0, 0], POD_O2 = [0, 0, 0];
function podStep(sc, dt, t) {
  var P = sc.pod, i, j, k, b, g, s, lead = sc.list[P.hero.order[0]];
  P.playIn -= dt * 100 / speedPct;                        // counted in real seconds, whatever the scene's speed
  for (j = 0; j < 2; j++) {
    g = P.g[j]; var other = P.g[1 - j], T = g.T; g.age += dt;
    if (g.u > g.n + 1.5 || g.u > g.at + 1 && !g.who.some(function (w) { return sc.list[w].seen; })) {                                // out of sight: who goes next, and as what
      g.idle += dt; var clear = other.role === 'far' || other.u > other.at + 0.6;
      if (g.role !== 'far') podGo(sc, P, g, 'far', 22);
      else if (clear && P.playIn <= 0) { P.playIn = rnd(290, 410); podGo(sc, P, g, 'play', 19); }
      else if (clear) podGo(sc, P, g, 'hero', 21);
      else continue;
      T = g.T;
    }
    passAt(g.Q, clamp(g.u, 0, g.n - 0.0005), POD_AT); var d = away3(POD_AT), len = Math.sqrt(POD_AT[3] * POD_AT[3] + POD_AT[4] * POD_AT[4] + POD_AT[5] * POD_AT[5]) || 1, V = T.v || (g.role === 'hero' ? [0.62, 2.7] : [1.5, 2.5]);
    var dw = g.at + (T.at || 0), v = g.role === 'play' ? mix(V[0], g.u > dw ? 3.6 : V[1], g.u > dw ? ss(0.35, 1.5, g.u - dw) : ss(0.25, 3.2, dw - g.u)) : g.role === 'hero' ? mix(V[0], V[1], ss(4.4, 17, d)) : mix(V[0], V[1], ss(12, 22, d));
    g.v = g.v ? g.v + (v - g.v) * Math.min(1, dt * 2.5) : v; g.u += Math.min(g.v / Math.max(len, 0.6), 1.5) * dt;
    // the showing roll and the corkscrew, tied to the curve so they fall where they can be seen
    g.roll = T.roll ? 1.75 * ss(g.at - 0.9, g.at + 0.2, g.u) * (1 - ss(g.at + 0.5, g.at + 1.7, g.u)) : T.eye ? 0.45 * ss(dw - 0.5, dw + 0.3, g.u) * (1 - ss(dw + 0.6, dw + 1.6, g.u)) : 0;
    g.rear = T.face ? T.face * 0.10 * ss(dw - 1.5, dw - 0.2, g.u) * (1 - ss(dw + 0.5, dw + 1.7, g.u)) : 0;                       // slowing to look, it hangs more upright, tail down
    g.front = T.face === 1 ? ss(dw - 2.6, dw - 1.4, g.u) * (1 - ss(dw + 0.7, dw + 1.5, g.u)) : 0;
    g.spin = T.cork ? 6.2831853 * ss(dw - 0.7, dw + 1.4, g.u) : 0;
    for (i = 0; i < 3; i++) {
      s = sc.list[g.order[i]]; var on = podPlace(g, i, g.u, t, POD_O), e = 0.012, live = !s.fresh; podPlace(g, i, g.u + e, t + e * Math.max(len, 0.6) / g.v, POD_O2);
      var p = s.p, f = s.f, fx = POD_O2[0] - POD_O[0], fy = POD_O2[1] - POD_O[1], fz = POD_O2[2] - POD_O[2]; k = Math.sqrt(fx * fx + fy * fy + fz * fz);
      s.away = Math.sqrt(POD_O[0] * POD_O[0] + POD_O[1] * POD_O[1] + POD_O[2] * POD_O[2]); s.seen = on && s.away < POD_SEES;
      if (!on || k < 1e-6) { s.fresh = true; s.pose = null; p[0] = POD_O[0]; p[1] = POD_O[1]; p[2] = POD_O[2]; s.under = true; continue; }
      fx /= k; fy /= k; fz /= k;
      var c, n; if (i) { var fan = 0.13 * (i === 1 ? 1 : -1) * Math.sin(t * 0.23 + g.sd + i); c = Math.cos(fan); n = Math.sin(fan); k = fx * c - fz * n; fz = fx * n + fz * c; fx = k; }            // no two ever quite parallel
      if (g.rear) { k = Math.sqrt(fx * fx + fz * fz); c = Math.atan2(fy, k) + g.rear * (i ? 0.7 : 1); n = Math.cos(c) / k; fx *= n; fz *= n; fy = Math.sin(c); }
      if (live && dt > 0) { k = Math.min(1, dt * 5); s.w[0] += ((fy * f[2] * 0 + f[1] * fz - f[2] * fy) / dt - s.w[0]) * k; s.w[1] += ((f[2] * fx - f[0] * fz) / dt - s.w[1]) * k; s.w[2] += ((f[0] * fy - f[1] * fx) / dt - s.w[2]) * k; }
      else s.w[0] = s.w[1] = s.w[2] = 0;
      f[0] = fx; f[1] = fy; f[2] = fz; p[0] = POD_O[0]; p[1] = POD_O[1]; p[2] = POD_O[2]; s.v = Math.max(1.6, g.v);
      // lean: into the turn; the back a little toward us, where the light plays on it; and whatever the moment asks
      var h = Math.sqrt(fx * fx + fz * fz) || 1, away = (-fz * p[0] + fx * p[2]) / h / s.away, m = clamp(away * 1.6, -1, 1), near = ss(9, 4, s.away), bank = clamp(-s.w[1] * 0.9, -0.6, 0.6) - m * (g.role === 'far' ? 0.18 : 0.30) * (T.face ? 0.3 : T.eye ? 0.4 : 1);
      if (!i) bank += g.roll * (g.lean || (g.lean = m || 1)) ; else if (g.form === 0 && i === 1) bank += g.roll * (g.lean || 1) * 0.35;
      if (T.face && g.role === 'play') bank += (i ? -0.3 : 0.2) * Math.sin(Math.max(0, g.age - 3) * 1.25) * near;                                                                          // tilting its head, puzzled
      if (!live) { s.roll = bank; s.neck[0] = s.neck[1] = 0; } else s.roll += (bank - s.roll) * Math.min(1, dt * 2.2);
      // the head turns to look at us, when we are in front of it and near enough to be worth a look; face to face the chin tucks in, so the brow shows above the beak
      var a = s.roll + (i ? 0 : g.spin), ca = Math.cos(a), sa = Math.sin(a), rx = -fz / h, rz = fx / h, ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy, iv = -1 / s.away, hx = p[0], hy = p[1], hz = p[2]; if (T.face) { k = 0.3 * s.L; hx += fx * k; hy += fy * k; hz += fz * k; iv = -1 / Math.sqrt(hx * hx + hy * hy + hz * hz); }
      var toF = (fx * hx + fy * hy + fz * hz) * iv, l0 = (rx * hx + rz * hz) * iv, l1 = (ux * hx + uy * hy + uz * hz) * iv, toR = l0 * ca - l1 * sa, toU = l1 * ca + l0 * sa, look = ss(-0.45, 0.35, toF) * near * (T.face ? 1 : g.role === 'play' ? 0.8 : i ? 0.35 : 0.6);
      k = Math.min(1, dt * 2.4); s.neck[0] += ((T.face ? clamp(Math.atan2(toR, Math.max(0.2, toF)), -0.9, 0.9) : clamp(toR * 0.75, -0.5, 0.5)) * look - s.neck[0]) * k; s.neck[1] += ((T.face ? clamp(Math.asin(clamp(toU, -1, 1)) + 0.05, -0.9, 0.6) : clamp(toU * 1.1, -0.6, 0.25)) * look - s.neck[1]) * k;
      s.face = T.face ? near : 0;
      // a few beats, then a long glide; a pair beats together
      s.burstIn -= dt; if (s.burstIn <= 0) { s.burst = !s.burst; s.burstIn = s.burst ? rnd(3, 5) : rnd(3, 5.5); }
      var mate = i === 1 && g.form === 0 ? sc.list[g.order[0]] : null, go = mate ? mate.burst : s.burst; if (g.v > 2.9 || T.air && fy > 0.25) go = true; if (p[1] > SEA) go = false; if (T.face && s.away < 3.2) go = false;
      s.effort += ((go ? 1 : 0.10) - s.effort) * Math.min(1, dt * 1.1);
      s.phase += dt * s.beat * (0.42 + 0.58 * s.effort + (g.v > 2.9 ? 0.25 : 0)) + (mate ? dt * 0.9 * Math.sin(mate.phase - 0.35 - s.phase) : 0); s.phase %= 6.2831853;
      s.web = (s.web + dt * (0.22 + 0.10 * s.v)) % 1000;
      // through the surface, and the air it carries down
      var back = p[1] + 0.07 * s.L > SEA; if (back !== !s.under && live) { podRing(P, p[0] + fx * 0.3, p[2], T.air === 2 ? 1.8 : 1); if (!back) s.wet = T.air === 2 ? 2.6 : 1.8; } s.under = !back;
      if (s.wet > 0) {
        s.wet -= dt; s.air += dt * (T.air === 2 ? 42 : 14);
        while (s.air > 1) { s.air -= 1; k = rnd(-0.45, 0.2) * s.L; podBubble(P, p[0] + fx * k + rnd(-0.12, 0.12), Math.min(SEA - 0.05, p[1] + fy * k + rnd(-0.1, 0.3)), p[2] + fz * k + rnd(-0.15, 0.15), fx * g.v * 0.4, fy * g.v * 0.4, fz * g.v * 0.4, rnd(0.02, T.air === 2 ? 0.08 : 0.045), rnd(1.6, T.air === 2 ? 4.2 : 3)); }
      }
      if (!i && T.cork && g.spin > 0.3 && g.spin < 6) {     // the corkscrew winds a thread of bubbles off its fins
        s.air += dt * 34; while (s.air > 1) { s.air -= 1; k = Math.random() < 0.5 ? 1 : -1; b = s.L * 0.17; podBubble(P, p[0] + (rx * ca - ux * sa) * b * k - fx * 0.3 * s.L, p[1] - uy * sa * b * k - fy * 0.3 * s.L, p[2] + (rz * ca - uz * sa) * b * k - fz * 0.3 * s.L, 0, 0, 0, rnd(0.006, 0.02), rnd(1.2, 2.4)); }
      }
    }
  }
  // now and then the leader lets go a string of silver bubbles from its blowhole
  P.silver -= dt; g = P.hero; s = lead = sc.list[g.order[0]];
  if (P.silver < 0 && s.seen && s.away < 9) { s.air += dt * 16; while (s.air > 1) { s.air -= 1; k = s.L * 0.36; podBubble(P, s.p[0] + s.f[0] * k + rnd(-0.03, 0.03), s.p[1] + s.f[1] * k + 0.06 * s.L, s.p[2] + s.f[2] * k + rnd(-0.03, 0.03), s.f[0] * 0.4, 0.3, s.f[2] * 0.4, rnd(0.008, 0.03), rnd(1.6, 3.2)); } if (P.silver < -1.3) P.silver = rnd(9, 20); }
  // the water slides past as the camera keeps pace: slower beside us means the camera is swimming faster
  var c1 = clamp(2.3 - g.v, 0, 1.8), e2 = Math.min(1, dt * 0.8); P.C[0] += (s.f[0] * c1 - P.C[0]) * e2; P.C[1] += (s.f[2] * c1 - P.C[1]) * e2;
  var cx = P.C[0], cz = P.C[1]; P.cam[0] = (P.cam[0] + cx * dt) % 200; P.cam[1] = (P.cam[1] + cz * dt) % 200;
  for (i = 0; i < P.bubbles.length; i++) {
    b = P.bubbles[i]; if (b.age >= b.life) continue;
    k = Math.min(1, dt * 1.6); b.age += dt; b.vx -= b.vx * k; b.vz -= b.vz * k; b.vy += (0.55 + b.r * 4 - b.vy) * k;
    b.x += (b.vx - cx) * dt + 0.1 * Math.sin(b.age * 5 + b.ph) * dt; b.y += b.vy * dt; b.z += (b.vz - cz) * dt; if (b.y > SEA) b.age = b.life;
  }
  for (i = 0; i < P.rings.length; i++) { b = P.rings[i]; b.age += dt; b.x -= cx * dt; b.z -= cz * dt; }
}
// The setting: a soft bright window of surface at the top, a few loose ripples in it, faint shafts, and open blue below.
function podSea(c, t, sc) {
  var P = sc.pod, F = 0.5 * H / 0.4663, ct = Math.cos(POD_TILT), st = Math.sin(POD_TILT), px = W / cols, i, j, k, K = 6.2831853 / 200, camX = P.cam[0], camZ = P.cam[1];
  c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
  var sunX = W * (0.58 + 0.02 * Math.sin(t * 0.05)), gw;
  c.save(); c.translate(sunX, -H * 0.06); c.scale(1.7, 0.75); gw = c.createRadialGradient(0, 0, 0, 0, 0, H * 0.62);
  gw.addColorStop(0, hsl(188, 62, 72, 0.22)); gw.addColorStop(0.2, hsl(190, 64, 66, 0.075)); gw.addColorStop(0.34, hsl(193, 68, 60, 0.048)); gw.addColorStop(0.7, hsl(196, 70, 52, 0.03)); gw.addColorStop(1, hsl(200, 75, 40, 0)); c.fillStyle = gw; c.fillRect(-W, 0, W * 2, H); c.restore();
  var lit = c.createRadialGradient(sunX, -H * 0.04, 0, sunX, -H * 0.04, H * 0.8); lit.addColorStop(0, hsl(186, 72, 86, 0.8)); lit.addColorStop(0.4, hsl(189, 70, 76, 0.34)); lit.addColorStop(1, hsl(195, 70, 62, 0.05));
  c.strokeStyle = lit;
  for (var r = 0; r < 11; r++) {                          // ripples overhead, seen from beneath; only the nearest, so they stay at the top
    var step = 0.8, base = Math.floor(-camZ / step), frac = -camZ / step - base, zr = 8.2 + (r - frac) * step, id = ((base + r) % 250 + 250) % 250, half = zr / F * W * 0.56, pen = false, h1 = hash(id) * 6.28, h2 = hash(id + 40.5) * 6.28;
    c.globalAlpha = clamp(ss(16.5, 9, zr) * Math.min(1, (r + 1 - frac) * 0.7), 0, 1); c.lineWidth = Math.max(px * 0.9, 0.075 * F / zr); c.beginPath();
    var NX = 84, x0 = Math.floor((camX - half) / half * NX / 2) / NX * 2 * half;
    for (j = 0; j <= NX + 2; j++) {
      var xw = x0 + j / NX * 2 * half, n = Math.sin(xw * K * 22 + h1 + t * 0.5) + Math.sin(xw * K * 37 + h2 - t * 0.63) + 0.7 * Math.sin(xw * K * 71 + h1 * 3 + t * 0.9);
      if (n > 0.95) {
        var z = zr + 0.5 * Math.sin(xw * K * 29 + t * 0.7 + h2), yy = SEA + 0.12 * (Math.sin(xw * K * 47 - t * 1.1 + h1) + 0.6 * Math.sin(xw * K * 83 + t * 0.8 + h2)), w = st * yy + ct * z, sx = W / 2 + (xw - camX) / w * F, sy = H / 2 - (ct * yy - st * z) / w * F;
        if (pen) c.lineTo(sx, sy); else c.moveTo(sx, sy); pen = true;
      } else pen = false;
    }
    c.stroke();
  }
  c.globalAlpha = 1;
  for (i = 0; i < P.rings.length; i++) {                                                                // rings spreading where a back or a leap broke through
    var q0 = P.rings[i]; if (q0.age > 3.2) continue;
    c.strokeStyle = hsl(188, 60, 90, 0.8 * (1 - q0.age / 3.2)); c.lineWidth = px * 1.6; c.beginPath();
    for (j = 0; j < 34; j++) {                                                                            // scattered flecks of foam, drifting outward and going out one by one
      var q = hash(j + i * 50), an = hash(j * 1.7 + i * 31) * 6.2831853, rad = q0.big * (0.15 + (0.35 + q0.age * 0.55) * Math.sqrt(q)), hw = (0.05 + 0.13 * hash(j * 2.3)) * q0.big; if (q * 3.2 < q0.age * 0.9) continue;
      var X = q0.x + Math.cos(an) * rad, Z = -q0.z + Math.sin(an) * rad, dp = st * SEA + ct * Z; if (dp < 1) continue;
      var ex = W / 2 + X / dp * F, ey = H / 2 - (ct * SEA - st * Z) / dp * F; hw *= F / dp; c.moveTo(ex - hw, ey); c.lineTo(ex + hw, ey + px * 0.6 * Math.sin(j));
    }
    c.stroke();
  }
  for (k = 0; k < 3; k++) {                                                                               // the sun's glitter through the ripples
    c.strokeStyle = hsl(187, 66, 86, 0.22 + 0.22 * k); c.lineWidth = px * (0.9 + 0.4 * k); c.beginPath();
    for (i = 0; i < 150; i++) {
      var qq = hash(i + 0.3), ga = hash(i * 1.9) * 6.2831853, fl = Math.sin(t * (0.5 + 0.5 * hash(i * 3.1)) + i * 2.7) - 0.6 * qq; if (fl < 0.03 || Math.min(2, Math.floor(fl * 3.4)) !== k) continue;
      var gx = sunX + Math.cos(ga) * H * 0.55 * qq, gy = H * 0.012 + Math.abs(Math.sin(ga)) * H * 0.13 * qq, gh = px * (0.8 + 3.2 * fl); c.moveTo(gx - gh, gy); c.lineTo(gx + gh, gy + px * 0.8 * Math.sin(t * 0.6 + i));
    }
    c.stroke();
  }
  podBubbles(c, sc, sc.dist || 9, 1e9);
}
function podBubbles(c, sc, near, far) {
  var P = sc.pod, F = 0.5 * H / 0.4663, ct = Math.cos(POD_TILT), st = Math.sin(POD_TILT), px = W / cols;
  for (var i = 0; i < P.bubbles.length; i++) {
    var b = P.bubbles[i]; if (b.age >= b.life || -b.z < near || -b.z >= far || b.z > -0.4) continue;
    var w = st * b.y - ct * b.z, x = W / 2 + b.x / w * F, y = H / 2 - (ct * b.y + st * b.z) / w * F, r = Math.min(px * 5, Math.max(px * 0.55, b.r * F / w)), a = Math.min(1, 1.3 * (1 - b.age / b.life)) * Math.exp(0.05 * b.z);
    c.fillStyle = hsl(190, 45, 86, a * (r > px * 1.6 ? 0.34 : 0.8)); c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill();
    if (r > px * 1.6) { c.fillStyle = hsl(188, 40, 94, a * 0.9); c.beginPath(); c.arc(x - r * 0.35, y - r * 0.35, r * 0.4, 0, 6.2832); c.fill(); }      // a near one is a silver bead, lit from above
  }
}
var dolProg = null, dolProgFor = null;
function podDraw(sc, U3, dt, t) {
  var n = Math.min(12, Math.ceil(dt / 0.05)), i, L = sc.list, D = Math.PI / 180, u, P;
  for (i = 0; i < n; i++) podStep(sc, dt / n, t);
  if (dolProgFor !== U3) { dolProg = program(VS_DOL, FS_DOL); dolProgFor = U3; }                       // built once, and again after a lost context
  P = dolProg; u = P.u; gl.useProgram(P.p);
  gl.uniformMatrix4fv(u.uVP, false, sc.vp); gl.uniform1f(u.uT, t); gl.uniform1f(u.uSea, SEA); gl.uniform3f(u.uPivot, 0.27, -0.045, 0.055);
  for (i = 0; i < L.length; i++) {
    var s = L[i]; if (!s.seen) { s.fresh = true; continue; } s.fresh = false;
    var f = s.f, p = s.p, S = s.L, h = Math.sqrt(f[0] * f[0] + f[2] * f[2]) || 1, g = sc.pod.g[i < 3 ? 0 : 1], spin = g.order[0] === i ? g.spin : 0, a = s.roll + spin, c = Math.cos(a), n2 = Math.sin(a);
    var rx = -f[2] / h, rz = f[0] / h, ux = -rz * f[1], uy = rz * f[0] - rx * f[2], uz = rx * f[1];                              // level right and up, then rolled
    var q = s.pose || (s.pose = { p: p, f: f, u: [0, 1, 0], r: [0, 0, 1] }), U = q.u, R = q.r;
    U[0] = ux * c + rx * n2; U[1] = uy * c; U[2] = uz * c + rz * n2; R[0] = rx * c - ux * n2; R[1] = -uy * n2; R[2] = rz * c - uz * n2;
    var m = sc.mat; m[0] = f[0] * S; m[1] = f[1] * S; m[2] = f[2] * S; m[4] = U[0] * S; m[5] = U[1] * S; m[6] = U[2] * S; m[8] = R[0] * S; m[9] = R[1] * S; m[10] = R[2] * S; m[12] = p[0]; m[13] = p[1]; m[14] = p[2]; m[15] = 1; gl.uniformMatrix4fv(u.uM, false, m);
    // the body lies along the curve it is swimming: how fast the nose swings, over how fast it goes
    var gx = s.w[1] * f[2] - s.w[2] * f[1], gy = s.w[2] * f[0] - s.w[0] * f[2], gz = s.w[0] * f[1] - s.w[1] * f[0], k = 0.95 * S / Math.max(1.0, g.v), ky = clamp((gx * R[0] + gy * R[1] + gz * R[2]) * k, -0.8, 0.8), kp = clamp((gx * U[0] + gy * U[1] + gz * U[2]) * k, -0.6, 0.6);
    gl.uniform1f(u.uKy, ky); gl.uniform1f(u.uKp, kp); gl.uniform2f(u.uNeck, clamp(ky * (0.3 - 0.62 * s.face) + s.neck[0], -0.9, 0.9), clamp(kp * (0.3 - 0.62 * s.face) + s.neck[1], -0.9, 0.6));
    gl.uniform1f(u.uTwist, spin ? 0.5 * Math.sin(spin / 2) : 0);
    // flippers: held swept back along the body; the inner one spreads as a rudder in a turn; both hang wide when it slows to look at us
    var idle = 3 * D * Math.sin(t * 0.7 + i * 2), rt = clamp(ky * 1.3, -1, 1), sw = (30 - 12 * s.face) * D, dr = (40 + 20 * s.face) * D, fe = (6 - 20 * kp) * D;
    gl.uniform3f(u.uFinR, sw - 15 * D * Math.max(0, rt) + idle, dr + 12 * D * rt, fe + 12 * D * rt); gl.uniform3f(u.uFinL, sw + 15 * D * Math.min(0, rt) + idle, dr - 12 * D * rt, fe - 12 * D * rt);
    gl.uniform1f(u.uPhase, s.phase); gl.uniform1f(u.uAmp, 0.008 + sc.cfg.amp * s.effort); gl.uniform1f(u.uL, S); gl.uniform1f(u.uFace, g.front || 0); gl.uniform1f(u.uTexel, 0.9326 / (rows * 2 * S)); gl.uniform1f(u.uVis, (1 - ss(POD_SEES * 0.66, POD_SEES, s.away)) * (g.order[0] === i ? 1 : 0.8));
    gl.uniform4fv(u.uSkin, podSkin[i]); gl.uniform4f(u.uWeb, s.web, 0.15 * Math.sin(t * 0.2 + i), rx, rz);
    gl.drawElements(gl.TRIANGLES, sc.cfg.count, gl.UNSIGNED_SHORT, 0);
  }
  p = L[sc.pod.hero.order[0]]; sc.dist = p.away;
}
var dolphins = swimScene({ spec: DOLPHIN_SPEC, kind: 2, axis: 1, rays: 0.2, fog: 0.022, amp: 0.085, pow: 2.5, wave: 3.5, tilt: POD_TILT, fishPer: 90, noShoal: true, scares: false,
  list: [ { L: 3.0, beat: 4.7 }, { L: 2.8, beat: 4.8 }, { L: 2.9, beat: 4.6 }, { L: 2.95, beat: 4.6 }, { L: 1.9, beat: 5.8 }, { L: 2.7, beat: 5.0 } ],     // two parties of three; the second is a mother, her calf and a companion
  setup: function (self) { self.mat = new Float32Array(16); var c = Math.cos(POD_TILT), s = Math.sin(POD_TILT); self.vp = mul4(persp(50 * Math.PI / 180, W / H, 0.2, 60), new Float32Array([1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0, 0, 0, 0, 1])); podStart(self); },   // seen from nearer than the other scenes allow, so a face at the glass is never cut
  stream: function (self) { return -self.pod.C[0] * H * 0.055; },
  backdrop: function (c, t, self) { podSea(c, t, self); },
  foredrop: function (c, t, self) { podBubbles(c, self, 0, self.dist || 9); },
  swim: podDraw,
  stat: function (s) { return s.list.length + ' dolphins, the nearest ' + s.list.reduce(function (d, q) { return q.seen ? Math.min(d, q.away) : d; }, 99).toFixed(0) + ' m off'; } });
dolphins.rows = 156;                                      // finer text than the other scenes, so a face can be read
dolphins.ramp = '.:;!itlTYX0&#@'.split('').map(function (ch) { return ch.charCodeAt(0); });   // upright marks that fill their cells: dashes and small letters leave gaps between the rows, which lie across a round body like scan lines

// ================= scene: whale watch, the one view from above the water =================
// A low camera over open sea. The water is a rendered surface: several trains of waves summed, shaded by their
// slope, catching the sky toward the horizon, with foam on the steepest crests. Humpbacks surface on their own
// schedule: a blow and a rolling back, a fluke-up dive seen from behind, a flipper slap, and now and then a breach.
// The whales are the same 3D mesh as the underwater scene, cut off at the waterline.
function mul4(a, b) { var o = new Float32Array(16); for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
var FS_SEA = `#version 300 es
precision highp float;
uniform vec2 uSize; uniform float uT, uCamY, uTilt, uTanF, uAsp, uDay; out vec4 o;
const int NW = 7;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
void main(){
  vec2 ndc = gl_FragCoord.xy / uSize * 2. - 1.;
  vec3 rd = normalize(vec3(ndc.x * uTanF * uAsp, ndc.y * uTanF, -1.));
  float c = cos(uTilt), s = sin(uTilt);
  vec3 rw = vec3(rd.x, rd.y * c + rd.z * s, -rd.y * s + rd.z * c);
  if (rw.y > -.0015) discard;                                         // sky: leave what is already drawn
  float tt = uCamY / -rw.y; vec2 p = rw.xz * tt;
  // direction, wavelength (m), height (m): long swell from ahead, shorter wind waves across it, chop
  vec3 W[NW] = vec3[NW](vec3(.10, 34., .42), vec3(-.22, 21., .30), vec3(.45, 12.5, .19), vec3(-.6, 7.3, .12), vec3(.85, 4.1, .07), vec3(-1.1, 2.3, .04), vec3(.3, 1.3, .022));
  float h = 0., tot = 0.; vec2 g = vec2(0.);
  float fine = smoothstep(260., 30., tt);                              // far away, the small waves blur out
  for (int i = 0; i < NW; i++) {
    float k = 6.2832 / W[i].y, a = W[i].z * (i > 2 ? fine : 1.); vec2 d = vec2(sin(W[i].x), cos(W[i].x));
    float ph = dot(d, p) * k + uT * sqrt(9.8 * k) * .55 + float(i) * 1.7;
    float sn = sin(ph), cs = cos(ph);
    h += a * (sn + .25 * cs * cs); g += a * k * d * (cs - .5 * cs * sn); tot += a;   // peaked crests, flat troughs
  }
  vec3 n = normalize(vec3(-g.x, 1., -g.y));
  float fres = pow(1. - max(dot(n, -rw), 0.), 3.5);
  vec3 sky = mix(vec3(.05, .08, .13), vec3(.20, .28, .36), uDay), deep = mix(vec3(.002, .006, .012), vec3(.004, .014, .028), uDay);
  float face = clamp(-g.y * 2.2, 0., 1.);                              // slopes tilted toward the viewer catch the light; the rest stays dark
  float crest = smoothstep(.2, .85, h / tot);
  float grain = .55 + .9 * noise(p * vec2(1.7, .7) + uT * .25);        // ripples too small to draw, which keep any one wave from being an even row
  vec3 col = deep + sky * (fres * .07 + (pow(face, 2.4) * 1.25 + crest * crest * .6 * face) * grain);   // troughs and backs of waves stay empty
  vec3 sun = normalize(vec3(.3, .32, -.9));
  float broken = smoothstep(.38, .8, noise(p * vec2(2.3, .9) + vec2(uT * .5, 0.))) * (.45 + .55 * noise(p * .16 + 7.));   // the sun's path: flakes, with dark water between
  col += pow(max(dot(reflect(rw, n), sun), 0.), 120.) * (.12 + .42 * uDay) * fine * broken;
  col = min(col, vec3(.40, .45, .50));                                 // no water outshines a whale
  float foam = smoothstep(.55, .92, h / tot) * smoothstep(.25, .7, length(g)) * fine;
  col = mix(col, vec3(.60, .66, .72), foam * .6);
  // distance: the sea takes on more and more of the sky's light, softening to a pale haze at the horizon, with slow darker lanes of wind across it
  float haze = 1. - exp(-tt * .017), lanes = noise(vec2(p.x * .012 + uT * .01, p.y * .03)) * .65 + noise(vec2(p.x * .05 - uT * .03, p.y * .09)) * .35;
  float swell = 1. + .45 * (h / tot) * exp(-tt * .006);
  vec3 pale = mix(vec3(.035, .055, .085), vec3(.165, .235, .30), uDay) * (.5 + .75 * lanes) * swell;
  float lt = log(tt), fleck = .6 * noise(vec2(p.x / tt * 26. + uT * .05, lt * 9. + uT * .10)) + .4 * noise(vec2(p.x / tt * 62. - uT * .09, lt * 19. + uT * .17));   // broken light on the ripples between, open water showing dark among it
  pale *= mix(.12 + 1.75 * smoothstep(.30, .78, fleck), .62 + .8 * fleck, smoothstep(.62, .98, haze));
  col = col * (1. - .8 * haze) + pale * pow(haze, 1.6);
  o = vec4(col, 1.);
}`;
var seaProg = null, seaProgFor = null;
var surface = {
  rays: 0, needsGL: true, front: false, camY: 2.6, tilt: 0.062, fov: 50 * Math.PI / 180,
  init: function () {
    swimMesh(whale.cfg);
    if (!seaProg || seaProgFor !== swimProg) { seaProg = program(VS_TRI, FS_SEA); seaProgFor = swimProg; }
    var c = Math.cos(this.tilt), s = Math.sin(this.tilt);
    this.vp = mul4(persp(this.fov, W / H, 0.5, 600), new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, -this.camY * c, -this.camY * s, 1]));
    this.whales = [ { x: -5, z: -20, yaw: 0.25, L: 13, calm: 2 }, { x: 12, z: -38, yaw: Math.PI - 0.25, L: 11.5, calm: 9 }, { x: -20, z: -62, yaw: 0.1, L: 12, calm: 15 } ];
    // two more of the pod, who never leap: in a lull one of them rolls its back through the surface, or blows, farther out
    this.pod = [ { x: 6, z: -31, yaw: 0.2, L: 11, minor: 1 }, { x: -14, z: -54, yaw: Math.PI - 0.2, L: 12, minor: 1 } ];
    this.all = this.whales.concat(this.pod); for (var j = 0; j < this.all.length; j++) this.all[j].home = this.all[j].z;
    this.lull = 0; this.lullMax = 2;
    this.parts = []; this.mist = []; this.rings = []; this.last = 'watching';
    this.gulls = []; for (var i = 0; i < 5; i++) this.gulls.push({ x: rnd(0, W), y: rnd(H * 0.06, H * 0.3), v: rnd(0.012, 0.03) * U * (Math.random() < 0.5 ? 1 : -1), ph: rnd(0, 6.28), k: rnd(0.6, 1.3) });
    var R = rng(SEED + 31); this.ridge = []; for (i = 0; i < 40; i++) this.ridge.push(R());
  },
  // The real stars, setting over the bay; and, once in a long while, one that falls.
  stars: function (c, dt, t, px) {
    var now = new Date(), night = this.dark = nightNow(now), py = H / rows, L, i, p, q, m = this.meteor;
    if (this.meteorIn === undefined) this.meteorIn = rnd(240, 540);
    if (night < 0.02) return;
    L = starsWest(now); var done = 0; if (!this.lit) this.lit = new Int16Array(400);
    for (i = 0; i < L.length; i++) {
      p = L[i]; q = this.proj(p.x * 5000, p.y * 5000 + this.camY, p.z * 5000); if (!q || q[0] < 0 || q[0] > W || q[1] < py * 1.5) continue;
      var l = 0.95 * Math.pow(10, -0.122 * Math.max(-0.4, p.m)) * night * (1 + 0.09 * Math.sin(t * 2.3 + p.ph) * Math.sin(t * 1.1 + p.ph * 3)); if (l < 0.09) continue;
      var gx = Math.floor(q[0] / px), gy = Math.floor(q[1] / py), k = 0; for (; k < done; k++) if (Math.abs(this.lit[k * 2] - gx) < 3 && Math.abs(this.lit[k * 2 + 1] - gy) < 2) break;
      if (k < done || done > 190) continue; this.lit[done * 2] = gx; this.lit[done * 2 + 1] = gy; done++;      // brightest first; one too close to it would join it in a scratch
      c.fillStyle = hsl([28, 44, 212, 216][p.c], [58, 40, 30, 70][p.c], Math.min(86, l * 88)); c.fillRect(gx * px, gy * py, px, py);
    }
    if (!m) {
      if (night > 0.5) this.meteorIn -= dt * 100 / speedPct;
      if (this.meteorIn <= 0) {
        if (this.star) this.meteorIn = 20;                   // a whale has the stage: wait
        else { var d = Math.random() < 0.5 ? 1 : -1, an = rnd(0.5, 0.95), len = rnd(0.3, 0.42) * H; this.meteor = { x: W * (0.5 - d * rnd(0.05, 0.3)), y: H * rnd(0.03, 0.12), dx: d * Math.cos(an) * len, dy: Math.sin(an) * len, u: 0, s: rnd(0.75, 1.25) }; this.meteorIn = rnd(600, 1500); }   // ten to twenty-five minutes
      }
      return;
    }
    m.u += dt * 100 / speedPct / m.s; if (m.u > 1.5) { this.meteor = null; return; }
    var head = Math.min(1, m.u), tail = Math.max(0, m.u - 0.62) / 0.88, glow = (m.u < 1 ? Math.min(1, m.u * 5) : 1 - (m.u - 1) / 0.5) * night;   // quick to appear, its trail lingering a moment
    var x0 = m.x + m.dx * tail, y0 = m.y + m.dy * tail, x1 = m.x + m.dx * head, y1 = m.y + m.dy * head, gm = c.createLinearGradient(x0, y0, x1, y1);
    gm.addColorStop(0, 'rgba(190,214,255,0)'); gm.addColorStop(0.6, 'rgba(200,222,255,' + (0.4 * glow).toFixed(3) + ')'); gm.addColorStop(1, 'rgba(240,247,255,' + (0.95 * glow).toFixed(3) + ')');
    c.strokeStyle = gm; c.lineWidth = px * 1.1; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
  },
  proj: function (x, y, z) {
    var c = Math.cos(this.tilt), s = Math.sin(this.tilt); y -= this.camY;
    var yv = y * c - z * s, zv = y * s + z * c; if (zv > -0.4) return null;
    var f = 1 / Math.tan(this.fov / 2);
    return [(f / (W / H) * x / -zv * 0.5 + 0.5) * W, (0.5 - f * yv / -zv * 0.5) * H, -zv];
  },
  spray: function (x, y, z, n, power, spread, up) {       // droplets: thrown outward and up, then they fall
    for (var i = 0; i < n; i++) { var a = rnd(0, 6.2832), sp = rnd(0.15, 1) * power; this.parts.push({ x: x + Math.cos(a) * rnd(0, spread), y: y + rnd(0, 0.4), z: z + Math.sin(a) * rnd(0, spread), vx: Math.cos(a) * sp * 0.5, vy: rnd(0.35, 1) * power * up, vz: Math.sin(a) * sp * 0.5, life: 9 }); }
  },
  puff: function (x, y, z, vx, vy, r, grow, al, life) { this.mist.push({ x: x, y: y, z: z, vx: vx, vy: vy, r: r, grow: grow, al: al, life: life, life0: life }); },
  foam: function (x, z, r, a, thin, fade) {               // fade: how much of it goes each second; the patch a breach leaves goes slowly
    var R = this.rings, i, j = 0; if (R.length >= 14) { for (i = 1; i < R.length; i++) if (R[i].a / R[i].fade < R[j].a / R[j].fade) j = i; R.splice(j, 1); }   // full: the one nearest its end makes room
    R.push({ x: x, z: z, r: r, a: a, k: rnd(0, 900), thin: thin || 0, fade: fade || 0.1 });
  },
  reach: function (z, L) { return Math.max(0, -z * Math.tan(this.fov / 2) * W / H * 0.88 - L * 0.5); },       // how far to either side a whale at depth z can be and still be wholly in view
  // Before an act, while still under water: move to where the whole of it, travel included, will be on screen.
  setOut: function (w) {
    var go = { blow: 13, roll: 7, fluke: 3, breach: 8.3, slap: 2.6, tail: 1 }[w.act] || 3, half = w.act === 'slap' ? w.L * 1.15 : w.L, k = Math.tan(this.fov / 2) * W / H * 0.88, d;
    w.z = clamp(Math.min(w.z, w.act === 'breach' ? -23 : 0, -(half * 0.5 + go * 0.5 + 0.4) / k), -90, -15);
    var lim = this.reach(w.z, half); if (w.act === 'fluke') lim = Math.min(lim, this.reach(w.z + w.L * 0.45, w.L * 0.35));   // its tail swings round toward the viewer
    d = Math.cos(w.yaw) > 0 ? 1 : -1;
    if (w.x * d + go > lim && w.x * d > 0) { d = -d; w.yaw = Math.PI - w.yaw; }          // no room ahead: go the other way
    w.x = d * (lim * 2 > go ? clamp(w.x * d, -lim, lim - go) : -go / 2);
    if (w.act === 'breach') { k = Math.min(1, W / H / 1.55); w.x = clamp(w.x * d, (-8 + w.z * 0.14) * k, (-4 - w.z * 0.12) * k) * d; }
    if (w.act === 'tail') w.x = clamp(w.x, -lim * 0.5, lim * 0.5);
    if (w.act === 'roll' || w.act === 'blow' || w.act === 'slap') w.ya = w.yaw;
  },
  // Is any whale to be seen just now? The last part of each act is under water.
  showing: function () {
    for (var i = 0; i < this.all.length; i++) { var w = this.all[i], p = w.act ? w.t / w.dur : 1; if (p < { blow: 0.9, roll: 0.85, fluke: 0.84, breach: 0.72, slap: 0.95, tail: 0.95 }[w.act]) return true; }
    return false;
  },
  lullStep: function (dt) {                                // seldom more than a few seconds with an empty sea
    if (this.star || this.showing()) { this.lull = 0; return; }   // while one whale is doing something special, the rest keep out of it
    this.lull += dt * 100 / speedPct; if (this.lull < this.lullMax) return;
    var near = Math.random() < 0.6 ? this.pod[0] : this.pod[1], w = near.act ? (near === this.pod[0] ? this.pod[1] : this.pod[0]) : near, lim;
    if (w.act) return;
    w.z = w.home + rnd(-6, 6); lim = this.reach(w.z, w.L); w.x = rnd(-lim, lim); w.yaw = Math.random() < 0.5 ? rnd(0.05, 0.3) : Math.PI - rnd(0.05, 0.3);
    w.act = w === this.pod[1] || Math.random() < 0.35 ? 'blow' : 'roll'; w.dur = w.act === 'blow' ? 8 : 6.5; w.t = 0; w.fired = {};
    this.lull = 0; this.lullMax = rnd(2, 5) * mix(1.7, 0.8, activityPct / 100);
  },
  blowhole: function (f, p, dur, dt, x, y, z) {            // one breath: about a second of fine vapour, forced up, then drifting off downwind
    var u = (p - 0.06) * dur / 0.9; if (u < 0 || u > 1) return;
    f.acc = (f.acc || 0) + dt * 50;
    while (f.acc >= 1) { f.acc--; var h = Math.random(); this.puff(x + rnd(-0.12, 0.12), y, z, rnd(-1.5, 1.5) * h + 0.5 * h, (1.2 + 5.6 * h) * (1 - 0.45 * u), rnd(0.12, 0.34), rnd(0.3, 0.85) * (0.35 + h), rnd(0.09, 0.24), rnd(1.1, 1.6) + 2.4 * h); }
  },
  drop: function (x, y, z, vx, vy, vz, r, thins) { this.parts.push({ x: x, y: y, z: z, vx: vx, vy: vy, vz: vz, life: 6, r: r, air: thins ? Math.max(0.5, (vy + Math.sqrt(vy * vy + 19.6 * y)) / 9.8) : 0 }); },   // a round clot of water, r metres; thins: it breaks up, fading over its flight
  // A whale coming down, in the order it happens: a low sheet flung out in unequal lumps all along the body; a crown of mist; then, as the hole
  // in the water closes, a taller plume from its middle, which falls back as a curtain; fine spray drifting off downwind; and foam that stays
  // for half a minute. Distances go by the animal's length, speeds by the square root of it.
  crown: function (w, f, dt, fx, fz) {
    var L = w.L, S = L / 13, V = Math.sqrt(S), i, k, a, x, c = f.crown, spread, g;
    if (!c) {
      c = f.crown = { t: 0, sheet: 0, plume: 0, drift: 0, lumps: [], heads: [] };
      for (i = 0; i < 10; i++) c.lumps.push({ side: i % 2 ? 1 : -1, at: 0.09 + (i - 4.5) * 0.062 + rnd(-0.03, 0.03), pow: rnd(0.5, 1.15), z: rnd(-1.2, 0.5), late: rnd(0, 0.12), lean: rnd(-1, 1.6) });
      for (i = 0; i < 5; i++) c.heads.push({ x: (i - 2) * 0.95 + rnd(-0.3, 0.3), pow: 1 - 0.13 * Math.abs(i - 2) - rnd(0, 0.22), late: rnd(0, 0.16), lean: (i - 2) * 0.7 + rnd(-0.7, 0.9) });
      this.foam(w.x + fx * L * 0.1, w.z + fz * L * 0.1, 3 * S, 1, 1, 0.026); this.foam(w.x + fx * L * 0.33, w.z + fz * L * 0.33 + 1, 2.2 * S, 0.9, 1, 0.029); this.foam(w.x - fx * L * 0.17, w.z - fz * L * 0.17 + 1.5, 2.2 * S, 0.88, 1, 0.029);
      for (i = 0; i < 18; i++) { a = rnd(-0.36, 0.52); this.puff(w.x + fx * a * L, rnd(0.1, 0.9), w.z + fz * a * L + rnd(-1.4, 0.4), (a - 0.07) * 7 + rnd(-0.8, 0.8), rnd(1, 4.2), rnd(0.7, 1.4) * S, 0.7, rnd(0.13, 0.2), rnd(1.6, 3)); }
    }
    c.t += dt;
    if (c.t < 0.34) for (c.sheet += dt * 2700; c.sheet >= 1; c.sheet--) {                          // the sheet
      a = c.lumps[Math.random() * 10 | 0]; if (c.t < a.late || c.t > a.late + 0.22) continue;
      k = Math.random(); x = a.at * L + rnd(-0.5, 0.5) * S;
      this.drop(w.x + fx * x, rnd(0, 0.5), w.z + fz * x + a.z + rnd(-0.4, 0.4), (a.side * a.pow * rnd(2.5, 14.5) + a.lean) * V, a.pow * (3 + 6 * k) * V, rnd(-2, 1.6), (0.04 + 0.12 * Math.pow(Math.random(), 2.2)) * S, 1);
    }
    if (c.t > 0.35 && c.t < 1.2) for (c.plume += dt * 800; c.plume >= 1; c.plume--) {              // the plume: a few heads side by side, none as tall as its neighbour
      a = c.heads[Math.random() * 5 | 0]; g = Math.sin((c.t - 0.35 - a.late) / 0.7 * 3.1416); if (g <= 0 || c.t > 1.05 + a.late) continue;
      k = Math.random(); spread = (Math.random() - 0.5) * Math.abs(rnd(-1.1, 1.1)); x = 0.08 * L + (a.x + spread) * S;
      this.drop(w.x + fx * x, rnd(0, 0.6), w.z + fz * x + rnd(-1.1, 0.2), (a.lean + spread * 1.6 + (a.x + spread) * 0.7 * k + rnd(-0.35, 0.35)) * V, (4.2 + 11.6 * g * a.pow * (0.35 + 0.65 * k)) * V, rnd(-0.9, 0.9), (0.035 + 0.13 * Math.pow(Math.random(), 2)) * S, 1);
      if (Math.random() < 0.026) this.puff(w.x + fx * x + rnd(-0.8, 0.8), rnd(0.8, 2.6), w.z + fz * x - 0.6, a.lean * 0.6, rnd(3, 11) * g * a.pow, rnd(0.6, 1.2) * S, 0.65, rnd(0.1, 0.17), rnd(1.8, 3.4));
    }
    if (c.t > 1.1 && c.t < 3.4) for (c.drift += dt * 80 * (1 - 0.5 * ss(1.8, 3.4, c.t)); c.drift >= 1; c.drift--) {                // fine water still falling, and mist going off on the wind
      a = rnd(-1, 1); x = 0.08 * L + a * 0.34 * L;
      if (Math.random() < 0.78) this.drop(w.x + fx * x, rnd(1.5, 5.6) * (1 - 0.6 * a * a) * S, w.z + fz * x + rnd(-1.4, 0.4), rnd(0, 0.9), rnd(-1, 1.4), rnd(-0.3, 0.3), rnd(0.03, 0.065) * S, 1);
      else this.puff(w.x + fx * x, rnd(0.6, 4) * (1 - 0.5 * a * a) * S, w.z + fz * x + rnd(-1.2, 0.6), rnd(-0.2, 0.8), rnd(0.1, 1), rnd(1.2, 2.2) * S, 0.5, rnd(0.09, 0.15), rnd(3.6, 5));
    }
  },
  // White water heaped unevenly round a body that stands in the sea: it hides the line where the two meet. Drawn from the clock, no particles.
  collar: function (c, w, t, fsc, px) {
    var f = w.fired, p = w.t / w.dur, o = w.o; if (!f.out || p > 0.75) return;
    var fy = Math.max(0.3, Math.sin(o.pitch)), ca = Math.cos(w.ya), half = clamp(1.75 / fy, 1.9, 4.2) * (1 + 0.45 * ss(0.5, 0.62, p)), low = o.y / fy * Math.cos(o.pitch), bx = w.x - ca * low, bz = w.z + Math.sin(w.ya) * low + 1.3, i, k, q;
    if (f.outP === undefined) f.outP = p;
    var on = smooth((p - f.outP) / 0.03) * (1 - ss(0.62, 0.75, p)), wide = ss(0.5, 0.62, p), burst = 1 + 0.9 * (1 - ss(0, 0.16, p - f.outP));
    for (i = 0; i < 30; i++) {
      var h1 = hash(i * 3.7 + 1), h2 = hash(i * 7.9 + 5), h3 = hash(i * 1.93 + 11), u = (i + h1) / 15 - 1, beat = 0.5 + 0.5 * Math.sin(t * (2.6 + 3.4 * h1) + h2 * 6.28);
      var tall = (0.35 + 2.3 * h3 * h3) * (0.4 + 0.6 * beat) * (1 - 0.6 * u * u) * (1 - 0.35 * wide) * on * burst; if (tall < 0.12) continue;
      for (k = 0; k < 3; k++) {                             // each tongue: a broad foot, breaking up toward its tip
        q = this.proj(bx + u * half + u * k * 0.22 * tall, tall * k * 0.42, bz + h2 * h2 * 5.5 * (1 - u * u)); if (!q) continue;
        var wd = fsc / q[2] * (0.34 - 0.1 * k) * (0.6 + 0.8 * h2);
        c.fillStyle = 'rgba(232,242,252,' + ((0.85 - 0.22 * k) * (0.45 + 0.55 * h1) * Math.min(1, on * 1.5)).toFixed(2) + ')';
        c.beginPath(); c.ellipse(q[0], q[1], Math.max(px * 0.6, wd), Math.max(px * 0.8, fsc / q[2] * tall * 0.26), u * 0.5, 0, 6.2832); c.fill();
      }
    }
  },
  splash: function (x, z, n, power) {
    var m = this.parts.length; this.spray(x, 0.1, z, n, power, 1.6, 1); for (m = Math.max(0, m); m < this.parts.length; m++) this.parts[m].r = rnd(0.05, 0.15);
    for (var i = 0; i < Math.round(n / 14); i++) this.puff(x + rnd(-2.5, 2.5), rnd(0.2, 1.6), z + rnd(-1, 1), rnd(-0.6, 0.6), rnd(1, power * 0.45), rnd(0.9, 1.9), 0.5, 0.22, rnd(1.4, 3));
    this.foam(x, z, 1.5, Math.min(1, power / 9));
  },
  // where a whale is and how it is turned, p = progress 0..1 through its current act
  pose: function (w, p) {
    var o = { y: -3.4, pitch: 0, roll: 0, flap: 0.12 * Math.sin(T * 0.6), go: 0.8, bend: 0 }, q, u;
    if (w.act === 'blow') {                                  // rises to breathe, then the back and its small hump roll over and under
      var up = ss(0, 0.1, p) * (1 - ss(0.86, 1, p)); o.y = -3.4 + 2.25 * up + 1.3 * Math.pow(Math.sin(Math.PI * p), 1.2); o.pitch = 0.24 * Math.cos(Math.PI * Math.min(1, p * 1.15)); o.bend = -0.62 * Math.sin(Math.PI * p); o.go = 1.7;
    }
    else if (w.act === 'roll') {                             // no blow: only the back, turning over like a slow wheel
      o.y = -3.4 + 2.2 * ss(0, 0.2, p) * (1 - ss(0.8, 1, p)) + 1.55 * Math.sin(Math.PI * p); o.pitch = 0.24 * Math.cos(Math.PI * p); o.bend = -0.95 * Math.sin(Math.PI * p); o.go = 1.05;
    }
    else if (w.act === 'fluke') {                            // roll up, arch, then the tail stands clear of the water and slides under
      if (p < 0.36) { u = p / 0.36; o.y = -1.15 + 0.9 * Math.sin(Math.PI * u * 0.6); o.pitch = 0.18 * Math.cos(Math.PI * u * 0.9); o.bend = -0.7 * u; o.go = 0.7; }
      else { q = (p - 0.36) / 0.64; var tip = smooth(q * 1.25);
        o.pitch = -1.85 * tip; o.bend = -0.7 * (1 - smooth(q * 2.2)) - 0.35 * Math.sin(Math.PI * q);   // the stock keeps curling as it goes over
        o.y = -0.3 - 1.0 * smooth(q * 2.4) - 8.5 * smooth((q - 0.32) / 0.68); o.go = 0.4 * (1 - tip); }
    } else if (w.act === 'breach') {                         // two thirds of the animal clear, flank and throat to the viewer, then toppling onto its back
      if (p < 0.36) { u = p / 0.36; o.y = -9.2 + 12.7 * Math.sin(u * Math.PI / 2); o.pitch = 1.22 - 0.36 * smooth(u); o.roll = -0.1 - 0.33 * smooth(u); o.go = 1.5; o.bend = 0.28 * smooth(u); }
      else if (p < 0.6) { u = (p - 0.36) / 0.24; o.y = 3.5 - 4.7 * u * u; o.pitch = 0.86 - 0.74 * u * u; o.roll = -0.43 - 1.57 * smooth(u); o.go = 1.7; o.bend = 0.28 - 0.22 * u; }
      else { u = (p - 0.6) / 0.4; o.y = -1.2 - 6.4 * smooth(u); o.pitch = 0.12 - 0.1 * u; o.roll = -2.0; o.go = 0.6; o.bend = 0.06; }
      if (Math.cos(w.ya === undefined ? w.yaw : w.ya) < 0) { o.roll = -o.roll; o.mir = 1; }          // heading left, it rolls the other way, so the throat still turns to the viewer
      o.fling = smooth((p - 0.14) / 0.17) * (1 - 0.75 * ss(0.48, 0.66, p));       // the long flippers swing out from the flanks as it clears the water
    } else if (w.act === 'slap') { o.y = -3.4 + 2.2 * smooth(p * 9) * smooth((1 - p) * 9); o.roll = 1.4 * smooth(p * 6) * smooth((1 - p) * 6); o.flap = 1.7 * Math.pow(Math.max(0, Math.sin(p * Math.PI * 3.5)), 2) - 0.5; o.go = 0.3; }
    else if (w.act === 'tail') {                              // head down, tail high: lifted slowly, held a moment, then brought down flat; four times
      var n = 4, c = clamp((p - 0.1) / 0.78, 0, 0.9999) * n, cyc = c % 1, on = smooth(p / 0.1) * (1 - smooth((p - 0.9) / 0.1)), up2 = cyc < 0.5 ? smooth(cyc / 0.5) : cyc < 0.62 ? 1 : cyc < 0.78 ? 1 - Math.pow((cyc - 0.62) / 0.16, 2) : 0;
      up2 *= 1 - 0.09 * Math.floor(c); o.pitch = -0.16 - 1.1 * up2; o.bend = 0.12 - 0.62 * up2 + 0.5 * (cyc > 0.62 && cyc < 0.78 ? Math.sin(Math.PI * (cyc - 0.62) / 0.16) : 0);
      o.y = -4.6 + (3.05 - 0.75 * up2) * on; o.go = 0.1; o.beat = p > 0.1 && p < 0.88 && cyc >= 0.78 ? Math.floor(c) + 1 : 0;
    }
    return o;
  },
  // The special moments are rationed, so that each one is an event. One at a time, from a shuffled hand of ten (five fluke dives, two breaches,
  // two spells of tail slapping, one of flipper slapping, the showy ones never side by side), a minute or more apart; the whale breathes first,
  // and the others stay down while it happens. In between there are only breaths and rolling backs.
  deal: function () {
    var big = ['breach', 'tail', 'slap', 'breach', 'tail'], i, j, k, out = [];
    if (Math.random() < 0.5) big = ['tail', 'breach', 'slap', 'tail', 'breach'];
    for (i = 0; i < 5; i++) { out.push('fluke'); out.push(big[i]); }
    return out;
  },
  gap: function () { var a = activityPct / 100; return rnd(40, 75) * (a < 0.6 ? mix(2.4, 1, a / 0.6) : mix(1, 0.35, (a - 0.6) / 0.4)); },      // real seconds from the end of one to the breath before the next
  direct: function (dt) {
    if (this.star) { if (!this.star.act && !this.star.next) { this.star = null; this.wait = this.gap(); } return; }
    this.wait -= dt * 100 / speedPct; if (this.wait > 0) return;
    if (!this.hand || !this.hand.length) this.hand = this.deal();
    var act = this.hand[0], r = Math.random(), w = this.whales[r < (act === 'breach' ? 0.75 : 0.6) ? 0 : r < 0.92 ? 1 : 2];
    if (w.act) return;                                        // it is busy breathing: wait for it
    this.hand.shift(); this.star = w; w.next = act; w.act = 'blow'; w.dur = 8; w.t = 0; w.fired = {};
  },
  // The flukes come down flat: water jumps out in a low fan along their whole width, front and back, with a short burst of mist.
  smack: function (w, x, z, rx, rz, L) {
    var V = Math.sqrt(L / 13), i, a, e, sd;
    for (i = 0; i < 120; i++) { a = rnd(-1, 1); sd = Math.random() < 0.5 ? -1 : 1; e = Math.random(); e *= e; var lump = 0.55 + 0.45 * Math.sin(a * 9 + w.t * 7);
      this.drop(x + rx * a * L * 0.16, 0.1, z + rz * a * L * 0.16, (rx * (a * 5 + rnd(-0.8, 0.8)) + rz * sd * rnd(0.6, 2.4)) * V, (0.9 + 5.8 * e * e) * lump * V, (rz * a * 5 - rx * sd * rnd(0.6, 2.4)) * V, 0.04 + 0.11 * Math.random() * Math.random(), true); }
    for (i = 0; i < 5; i++) { a = rnd(-1, 1); this.puff(x + rx * a * L * 0.15, rnd(0.1, 0.7), z + rz * a * L * 0.15, rx * a * 1.2, rnd(0.6, 2.4), rnd(0.4, 0.9), 0.6, 0.13, rnd(0.8, 1.6)); }
    this.foam(x, z, 1.9 * L / 13, 0.85);
  },
  step: function (dt) {
    if (this.wait === undefined) this.wait = rnd(14, 26);     // the first comes soon, for whoever has just looked up
    this.direct(dt); this.lullStep(dt);
    for (var i = 0; i < this.all.length; i++) {
      var w = this.all[i];
      if (!w.act && !w.minor) {
        w.calm -= dt * 100 / speedPct;                        // waits are in real seconds, whatever the speed setting
        if (w.calm <= 0) {
          if (w.next) { w.act = w.next; w.next = null; w.dur = { fluke: 10, breach: 7, slap: 8, tail: 15 }[w.act]; this.last = { fluke: 'fluke-up dive', slap: 'flipper slap', tail: 'tail slaps' }[w.act] || w.act; }
          else if (this.star) { w.calm = rnd(2, 6); }
          else { w.act = Math.random() < 0.55 ? 'blow' : 'roll'; w.dur = w.act === 'blow' ? 8 : 6.5; }
          w.t = 0; w.fired = {};
        }
      }
      if (w.ya === undefined) w.ya = w.yaw;
      if (w.act && !w.fired.set) { w.fired.set = 1; this.setOut(w); if (w.act === 'breach') w.ya = Math.cos(w.yaw) > 0 ? -0.22 : Math.PI + 0.22; if (w.act === 'tail') w.ya = Math.PI / 2 - (Math.cos(w.yaw) > 0 ? 0.6 : -0.6); }
      var p = w.act ? w.t / w.dur : 0, o = this.pose(w, p);
      var away = Math.PI / 2 + (Math.cos(w.yaw) > 0 ? -0.2 : 0.2);                 // diving whales turn tail to the boat; a breach comes out three-quarters on
      var want = w.act === 'tail' ? w.ya : w.act === 'fluke' ? away : w.act === 'breach' ? (Math.cos(w.yaw) > 0 ? -0.22 : Math.PI + 0.22) : w.yaw;
      w.ya += clamp(want - w.ya, -dt * 0.5, dt * 0.5);
      w.x += Math.cos(w.ya) * o.go * dt; w.z = clamp(w.z - Math.sin(w.ya) * o.go * dt * 0.5, -90, -15);
      if (!w.act) {                                           // under water, between acts: turn back before leaving the view, and drift to the usual distance
        var lim = this.reach(w.z, w.L); if (w.x > lim) w.yaw = Math.PI - 0.2; else if (w.x < -lim) w.yaw = 0.2;
        w.x = clamp(w.x, -lim - 3, lim + 3); w.z += clamp(w.home - w.z, -1, 1) * dt * 0.5;
      }
      w.o = o;
      if (w.act) {
        var fx = Math.cos(w.ya) * Math.cos(o.pitch), fy = Math.sin(o.pitch), fz = -Math.sin(w.ya) * Math.cos(o.pitch), L = w.L, f = w.fired, k;
        var hx = w.x + fx * L * 0.36, hz = w.z + fz * L * 0.36;
        if (w.act === 'blow' || w.act === 'fluke') this.blowhole(f, p, w.dur, dt, hx, Math.max(0.3, o.y + fy * L * 0.36 + 1), hz);
        if (w.act === 'fluke') {
          var tailY = o.y - fy * L * 0.47, tx = w.x - fx * L * 0.47, tz = w.z - fz * L * 0.47;
          if (tailY > 0.8 && p < 0.86) {                      // water pouring off the trailing edge in curtains
            var rxx = Math.sin(w.ya), rzz = Math.cos(w.ya);
            f.drip = (f.drip || 0) + dt * 90 * (1 - 0.7 * ss(0.5, 0.8, p));
            while (f.drip >= 1) {                             // falls from the lower edge of each lobe, so it never crosses the flukes
              f.drip--; var sd2 = Math.random() < 0.5 ? -1 : 1, out = rnd(0.07, 0.25), low = o.y - fy * L * (0.34 + out * 0.55) - 0.4;
              if (low > 0.3) this.parts.push({ x: w.x - fx * L * 0.4 + rxx * sd2 * out * L, y: low, z: tz + rzz * sd2 * out * L + 0.2, vx: rnd(-0.12, 0.12), vy: rnd(-1.5, -0.2), vz: 0, life: 5 });
            }
            if (Math.random() < dt * 0.6) this.foam(w.x + rnd(-1.5, 1.5), w.z, 1.2, 0.45);
          }
          if (p > 0.4 && !f.arch) { f.arch = 1; this.spray(w.x, 0.1, w.z, 26, 2.4, 1.6, 1); this.foam(w.x, w.z, 1.5, 0.4); }
        }
        if (w.act === 'breach') {
          var bx = w.x - fx / Math.max(0.3, fy) * o.y, bz = w.z - fz / Math.max(0.3, fy) * o.y;    // where the body passes through the surface
          if (o.y + fy * L * 0.5 > 0 && !f.out) { f.out = 1; for (k = 0; k < 46; k++) { var ea = rnd(0, 6.2832), ev = rnd(0.3, 1); this.drop(bx + Math.cos(ea) * 1.2, 0.1, bz + Math.sin(ea), Math.cos(ea) * ev * 2.6, (1.2 - ev * 0.5) * rnd(2, 5), Math.sin(ea) * ev * 2, rnd(0.05, 0.16)); } this.foam(bx, bz, 1.6, 0.9); }
          if (f.out && p < 0.5) {                             // white water boils low round the body; a little runs off it higher up
            f.boil = (f.boil || 0) + dt * 42;
            while (f.boil >= 1) { f.boil--; k = rnd(-1, 1); this.drop(bx + k * 2.4, 0.1, bz + rnd(-0.6, 1.2), k * 1.5 + rnd(-0.5, 0.5), rnd(0.8, 3.4), rnd(-0.5, 0.8), rnd(0.05, 0.17)); }
            if (Math.random() < dt * 9) this.puff(bx + rnd(-2.4, 2.4), rnd(0, 0.3), bz + 0.6, rnd(-0.5, 0.5), rnd(0.2, 1), rnd(0.5, 1), 0.4, 0.2, rnd(0.8, 1.6));
            if (Math.random() < dt * 16) { var along = rnd(-0.25, 0.3) * L, py = o.y + fy * along; if (py > 0.6) this.drop(w.x + fx * along + rnd(-1, 1), py - 1, w.z + fz * along, rnd(-0.6, 0.6), rnd(-1, 0), 0, rnd(0.05, 0.1)); }
            if (Math.random() < dt * 1.2) this.foam(bx + rnd(-1, 1), bz + rnd(-1, 1), 1.4, 0.7);
          }
          if (p > 0.56) this.crown(w, f, dt, fx, fz);
        }
        if (w.act === 'tail' && o.beat > (f.beat || 0)) { f.beat = o.beat; this.smack(w, w.x - fx * L * 0.46, w.z - fz * L * 0.46, Math.sin(w.ya), Math.cos(w.ya), L); }
        if (w.act === 'slap') { var down = Math.sin(p * Math.PI * 3.5) < 0; if (down && !f.down && p > 0.1) this.splash(w.x + rnd(-1, 1), w.z + 2, 90, 6); f.down = down; }
        w.t += dt; if (w.t >= w.dur) { w.act = null; w.calm = w.next ? rnd(3, 6) : rnd(12, 30) * mix(1.7, 0.6, activityPct / 100); w.o = this.pose(w, 0); }   // a breath or a rolling back now and then
      }
    }
  },
  draw: function (c, dt, t) {
    this.step(dt);
    var px = W / cols, i, x, hor = this.proj(0, 0, -5000)[1], env = sky(new Date()), day = env.day === undefined ? 1 : env.day;
    this.day = day;
    // sky (the sea itself is rendered in gl3d): smooth and almost bare, too dim for characters, lightening a little toward the horizon; a far headland, soft cloud, gulls
    var gl2 = c.createLinearGradient(0, 0, 0, hor), lum = 0.35 + 0.65 * day; gl2.addColorStop(0, hsl(212, 45, 1.2 * lum)); gl2.addColorStop(0.55, hsl(208, 42, 2.2 * lum)); gl2.addColorStop(1, hsl(day > 0.5 ? 203 : 226, 36, 3.4 * lum));
    c.fillStyle = gl2; c.fillRect(0, 0, W, hor + 2);
    this.stars(c, dt, t, px);
    c.lineCap = 'round';
    if (!this.haze) {                                            // a soft round sprite, for cloud
      this.haze = document.createElement('canvas'); this.haze.width = this.haze.height = 64; var hz2 = this.haze.getContext('2d'), hg = hz2.createRadialGradient(32, 32, 0, 32, 32, 32);
      hg.addColorStop(0, 'rgba(150,176,198,1)'); hg.addColorStop(0.5, 'rgba(150,176,198,0.45)'); hg.addColorStop(1, 'rgba(150,176,198,0)'); hz2.fillStyle = hg; hz2.fillRect(0, 0, 64, 64);
    }
    c.globalCompositeOperation = 'lighter';
    for (i = 0; i < 18; i++) {                                   // three low banks of cloud, six soft masses in each, drifting
      var bk = i / 6 | 0, hc = hash(i * 2.3 + 4), hd = hash(i * 5.1 + 1), cx = ((bk * 0.43 + 0.1 + t * 0.0007 * (1 + bk * 0.3)) % 1.5 - 0.25) * W + (hc - 0.5) * W * 0.24, cy = hor - H * (0.13 + 0.09 * bk) + (hd - 0.5) * H * 0.03, cw2 = W * (0.05 + 0.06 * hd), ch2 = H * (0.012 + 0.016 * hc);
      c.globalAlpha = (0.02 + 0.03 * hc) * lum * (1 - 0.65 * this.dark); c.drawImage(this.haze, cx - cw2, cy - ch2, cw2 * 2, ch2 * 2);
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    var hl = c.createLinearGradient(0, hor - H * 0.05, 0, hor); hl.addColorStop(0, hsl(212, 24, 5 + 9 * day)); hl.addColorStop(1, hsl(208, 28, 3.5 + 4.5 * day));   // the headland: slopes above, haze at its foot
    c.save(); c.fillStyle = hl; c.beginPath(); c.moveTo(0, hor + 2);
    for (i = 0; i < 40; i++) { x = i / 39 * W * 0.46; c.lineTo(x, hor - H * 0.006 - H * 0.045 * Math.pow(Math.sin(i / 39 * Math.PI), 0.7) * (0.55 + 0.45 * this.ridge[i])); }
    c.lineTo(W * 0.46, hor + 2); c.fill(); c.clip();
    for (i = 0; i < 34; i++) {                                   // spurs and gullies
      x = (i + 0.7 * this.ridge[i % 40]) / 34 * W * 0.46; c.fillStyle = i % 2 ? hsl(214, 30, 2, 0.5) : hsl(206, 20, 26, 0.32 * lum);
      c.beginPath(); c.ellipse(x, hor - H * (0.008 + 0.03 * this.ridge[(i * 7) % 40]), W * (0.004 + 0.008 * this.ridge[(i * 3) % 40]), H * 0.022, 0.5 - this.ridge[(i * 11) % 40], 0, 6.2832); c.fill();
    }
    c.restore();
    c.strokeStyle = hsl(208, 16, 80, (0.2 + 0.24 * day) * (1 - this.dark));         // the gulls roost at night c.lineWidth = Math.max(px * 0.8, 1);
    for (i = 0; i < this.gulls.length; i++) {
      var gu = this.gulls[i]; gu.x += gu.v * dt; if (gu.x > W + 40) gu.x = -40; if (gu.x < -40) gu.x = W + 40;
      var gy = gu.y + Math.sin(t * 0.3 + gu.ph) * H * 0.012, sp = U * 0.011 * gu.k, lift = Math.sin(t * 2.2 + gu.ph) * sp * 0.45;
      c.beginPath(); c.moveTo(gu.x - sp, gy - lift); c.quadraticCurveTo(gu.x - sp * 0.4, gy - sp * 0.25 - lift * 0.4, gu.x, gy); c.quadraticCurveTo(gu.x + sp * 0.4, gy - sp * 0.25 - lift * 0.4, gu.x + sp, gy - lift); c.stroke();
    }
    // foam, spray and mist go on the front layer, over the whales
    g3.setTransform(1, 0, 0, 1, 0, 0); g3.clearRect(0, 0, S3.width, S3.height); g3.setTransform(S3.width / W, 0, 0, S3.height / H, 0, 0); g3.lineCap = 'round';
    var P = this.parts, M2 = this.mist, RG = this.rings, q, fsc = 1 / Math.tan(this.fov / 2) / (W / H) * W * 0.5;
    for (i = RG.length - 1; i >= 0; i--) {                       // broken foam: scattered patches that drift apart, each going out in its own time
      var rg = RG[i]; rg.r += dt * (0.35 + 1.1 * rg.a) * (rg.thin ? 0.6 : 1) * Math.min(1, rg.fade * 5); rg.a -= dt * rg.fade; if (rg.a <= 0) { RG.splice(i, 1); continue; }
      for (var k = 0; k < 26; k++) {
        var h1 = hash(rg.k + k * 1.37), h2 = hash(rg.k + k * 2.71 + 9), h3 = hash(rg.k + k * 3.19 + 21), al = Math.min(0.72, (rg.a - 0.8 * h3) * 1.7); if (rg.thin) al *= 0.25 + 0.75 * hash(rg.k + k * 5.3); if (al < 0.05) continue;
        var an = h1 * 6.2832, rad = rg.r * (0.15 + 0.85 * Math.sqrt(h2)) * (0.85 + 0.3 * Math.sin(an * 3 + rg.k));
        q = this.proj(rg.x + Math.cos(an) * rad, 0, rg.z + Math.sin(an) * rad); if (!q) continue;
        var fw = fsc / q[2] * (0.22 + 0.75 * h3 * h1 + 0.09 * rg.r);
        g3.fillStyle = 'rgba(226,238,250,' + al.toFixed(2) + ')'; g3.beginPath(); g3.ellipse(q[0], q[1], fw, Math.max(px * 0.8, fw * this.camY / q[2] * 0.8), 0, 0, 6.2832); g3.fill();
      }
    }
    for (i = 0; i < this.whales.length; i++) if (this.whales[i].act === 'breach' && this.whales[i].o) this.collar(g3, this.whales[i], t, fsc, px);
    if (!this.soft) {                                            // one soft round sprite serves every puff of mist
      this.soft = document.createElement('canvas'); this.soft.width = this.soft.height = 64; var sg = this.soft.getContext('2d'), rg2 = sg.createRadialGradient(32, 32, 0, 32, 32, 32);
      rg2.addColorStop(0, 'rgba(228,240,252,1)'); rg2.addColorStop(0.45, 'rgba(228,240,252,0.5)'); rg2.addColorStop(1, 'rgba(228,240,252,0)'); sg.fillStyle = rg2; sg.fillRect(0, 0, 64, 64);
    }
    for (i = M2.length - 1; i >= 0; i--) {
      var mi = M2[i]; mi.life -= dt; if (mi.life <= 0) { M2.splice(i, 1); continue; }
      var age = mi.life0 - mi.life;
      mi.vy = mi.vy * Math.exp(-dt * 1.6) - 0.35 * dt; mi.y = Math.max(0.1, mi.y + mi.vy * dt); mi.x += (mi.vx + 0.3 + 0.75 * Math.min(1.6, age)) * dt; mi.r += dt * mi.grow;   // the wind takes it as it slows
      q = this.proj(mi.x, mi.y, mi.z); if (!q) continue;
      var mr = mi.r * H * 1.05 / q[2];
      g3.globalAlpha = mi.al * Math.min(1, age * 6 + 0.2) * smooth(mi.life / mi.life0 * 1.25); g3.drawImage(this.soft, q[0] - mr, q[1] - mr, mr * 2, mr * 2);
    }
    g3.globalAlpha = 1;
    g3.fillStyle = 'rgba(238,246,255,0.92)';
    for (i = P.length - 1; i >= 0; i--) {
      var pt = P[i]; pt.vy -= 9.8 * dt; if (pt.r) { var air = Math.exp(-dt * 0.03 / pt.r); pt.vx *= air; pt.vy *= air; pt.vz *= air; }   // small drops are slowed most
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt; pt.life -= dt;
      if (pt.y < 0 || pt.life < 0) { P.splice(i, 1); continue; }
      q = this.proj(pt.x, pt.y, pt.z); if (!q) continue;
      if (pt.r) { if (pt.air) g3.globalAlpha = 1 - 0.75 * Math.pow(clamp((6 - pt.life) / pt.air, 0, 1), 1.6); var pr = Math.max(px * 0.55, pt.r * fsc / q[2]); g3.beginPath(); g3.ellipse(q[0], q[1], pr, pr * (1 + Math.min(0.35, Math.abs(pt.vy) * 0.05)), 0, 0, 6.2832); g3.fill(); g3.globalAlpha = 1; continue; }
      var sz = Math.max(px, H * 0.075 / q[2]); g3.fillRect(q[0], q[1], sz, sz * (0.9 + Math.min(6, Math.abs(pt.vy) * 0.5)));   // falling drops draw as streaks
    }
    if (P.length > 2200) P.splice(0, P.length - 2200);
    if (M2.length > 260) M2.splice(0, M2.length - 260);
    this.front = true;
  },
  gl3d: function (dt, t) {
    gl.disable(gl.DEPTH_TEST);                                       // the sea first, over everything below the horizon
    var Sp = seaProg; gl.useProgram(Sp.p);
    gl.uniform2f(Sp.u.uSize, S.width, S.height); gl.uniform1f(Sp.u.uT, t); gl.uniform1f(Sp.u.uCamY, this.camY); gl.uniform1f(Sp.u.uTilt, this.tilt);
    gl.uniform1f(Sp.u.uTanF, Math.tan(this.fov / 2)); gl.uniform1f(Sp.u.uAsp, W / H); gl.uniform1f(Sp.u.uDay, this.day === undefined ? 1 : this.day);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    var P = swimProg, cfg = whale.cfg; gl.useProgram(P.p); gl.bindVertexArray(cfg.vao);
    gl.uniformMatrix4fv(P.u.uVP, false, this.vp); gl.uniform1f(P.u.uT, t); gl.uniform1f(P.u.uFogK, 0.006); gl.uniform1f(P.u.uKind, 1);
    gl.uniform1f(P.u.uAxis, 1); gl.uniform1f(P.u.uAmp, 0.02); gl.uniform1f(P.u.uPow, 2.3); gl.uniform1f(P.u.uWave, 3.4);
    gl.uniform1f(P.u.uClipY, 0); gl.uniform1f(P.u.uAbove, 1); gl.uniform1f(P.u.uBend, 0);
    gl.uniform1f(P.u.uSweep, 0); gl.uniform1f(P.u.uKy, 0); gl.uniform1f(P.u.uTwist, 0); gl.uniform4f(P.u.uPivot, 0, 0, 0, 0); gl.uniform1f(P.u.uFlex, 0); gl.uniform2f(P.u.uNeck, 0, 0);
    for (var i = 0; i < this.all.length; i++) {
      var w = this.all[i], o = w.o; if (!o || o.y + Math.abs(Math.sin(o.pitch)) * w.L * 0.56 < -1.6) continue;   // nothing above water at either end
      var cy = Math.cos(w.ya), sy = Math.sin(w.ya), cp = Math.cos(o.pitch), sp = Math.sin(o.pitch), cr = Math.cos(o.roll), sr = Math.sin(o.roll), L = w.L;
      var f = [cy * cp, sp, -sy * cp], r0 = [sy, 0, cy], u0 = [r0[1] * f[2] - r0[2] * f[1], r0[2] * f[0] - r0[0] * f[2], r0[0] * f[1] - r0[1] * f[0]];
      var u = [u0[0] * cr + r0[0] * sr, u0[1] * cr + r0[1] * sr, u0[2] * cr + r0[2] * sr], r = [r0[0] * cr - u0[0] * sr, r0[1] * cr - u0[1] * sr, r0[2] * cr - u0[2] * sr];
      gl.uniformMatrix4fv(P.u.uM, false, new Float32Array([f[0] * L, f[1] * L, f[2] * L, 0, u[0] * L, u[1] * L, u[2] * L, 0, r[0] * L, r[1] * L, r[2] * L, 0, w.x, o.y, w.z, 1]));
      gl.uniform1f(P.u.uPhase, (t * 1.1 + i) % 6.2832); gl.uniform1f(P.u.uFlap, o.flap); gl.uniform1f(P.u.uKp, o.bend); gl.uniform1f(P.u.uRag, w.act === 'breach' ? 0.7 : 0.14);
      if (o.fling === undefined) gl.uniform4f(P.u.uPivot, 0, 0, 0, 0);
      else { gl.uniform4f(P.u.uPivot, 0.22, -0.05, 0.088, 1); gl.uniform1f(P.u.uFlex, -0.12); gl.uniform3f(o.mir ? P.u.uFinL : P.u.uFinR, -0.9 * o.fling, -1.3 * o.fling, 0); gl.uniform3f(o.mir ? P.u.uFinR : P.u.uFinL, 0.3 * o.fling, -0.7 * o.fling, 0); }
        // the back arches as it rolls over
      gl.drawElements(gl.TRIANGLES, cfg.count, gl.UNSIGNED_SHORT, 0);
    }
    gl.bindVertexArray(null);
  },
  stat: function () { return this.whales.length + ' humpbacks near the boat, last seen: ' + this.last; }
};
