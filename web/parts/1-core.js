var Q = new URLSearchParams(location.search);
function num(k, d) { var v = parseFloat(Q.get(k)); return isFinite(v) ? v : d; }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function smooth(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
function ss(a, b, x) { return smooth((x - a) / (b - a)); }
function pad2(n) { return (n < 10 ? '0' : '') + n; }
function hash(n) { var s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function mix(a, b, t) { return a + (b - a) * t; }
function rnd(a, b) { return a + Math.random() * (b - a); }
function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hsl(h, s, l, a) { return 'hsla(' + (((h % 360) + 360) % 360).toFixed(1) + ',' + s + '%,' + l + '%,' + (a === undefined ? 1 : a.toFixed(3)) + ')'; }
function hslRgb(h, s, l) {
  h = ((h % 360) + 360) % 360 / 360; var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  function f(t) { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)];
}

var HOSTED = !!window.DRIFTGLASS_HOST, PREVIEW = !!window.DRIFTGLASS_PREVIEW;
var OPT = { hud: Q.get('hud') !== '0', h12: Q.get('clock') === '12', fps: clamp(num('fps', parseFloat((window.DRIFTGLASS_SETTINGS || {}).fps) || 0), 0, 120),
  rows: num('rows', 0), every: Math.max(0.2, num('every', 5)), credit: Q.get('credit') !== '0' };
var SEED = (Math.random() * 1e9) | 0;

var cv = document.getElementById('gl'), infoEl = document.getElementById('info'), noteEl = document.getElementById('note');
if (!OPT.credit || PREVIEW) document.getElementById('credit').style.display = 'none';
var gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'low-power' });
var S3 = document.createElement('canvas'), g3 = S3.getContext('2d');      // things drawn in front of a 3D animal
var S = document.createElement('canvas'), g = S.getContext('2d');      // scene image, 2 texels per cell each way
var W = 0, H = 0, cols = 0, rows = 0, cwD = 5, chD = 10, dpr = 1, U = 1;   // U: min(W,H), the scenes' length unit
var T = Math.random() * 500, baseHue = 220;

// ---------- WebGL plumbing ----------
function shader(type, src) {
  var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + src);
  return s;
}
function program(vs, fs) {
  var p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, vs)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (var i = 0; i < n; i++) { var nm = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[nm] = gl.getUniformLocation(p, nm); }
  return { p: p, u: u };
}
var VS_TRI = '#version 300 es\nout vec2 vUv;void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));vUv=p;gl_Position=vec4(p*2.-1.,0.,1.);}';
var FS_BLIT = '#version 300 es\nprecision highp float;uniform sampler2D uTex;in vec2 vUv;out vec4 o;void main(){o=texture(uTex,vUv);}';
var RAMP = ".:-~=+*oxX#%&@";
var GLSL_COMMON = `#version 300 es
precision highp float;
uniform sampler2D uScene;
uniform vec2 uGrid;
uniform float uT, uRays, uSlant;
uniform vec3 uRayCol;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float lum(vec3 c){ return max(c.r, max(c.g, c.b)); }
float shafts(vec2 q){                                  // light from the surface, fading with depth
  float a = ((q.x - .5) * uGrid.x / uGrid.y * .5 + q.y * uSlant) / (1. + .5 * q.y);      // they fan out from one bright place above
  float r = pow(sin(a * 9. + uT * .07) * .5 + .5, 10.) * .5 + pow(sin(a * 14. + 1.3 - uT * .05) * .5 + .5, 16.) * .3;
  r *= sin(a * 4.3 + uT * .04) * .4 + .6;                                               // some wide, some narrow, none as bright as its neighbour
  return min(r, .8) * pow(1. - q.y, 1.7) * uRays;
}`;
// Pass 1, one fragment per character cell: decide its glyph and colour.
var FS_CELL = GLSL_COMMON + `
uniform int uRamp[14];
out vec4 o;
float lumAt(vec2 uv){ return lum(textureLod(uScene, uv, 1.).rgb); }
float lum0(vec2 uv){ return lum(textureLod(uScene, uv, 0.).rgb); }
void main(){
  vec2 uv = gl_FragCoord.xy / uGrid, q = vec2(uv.x, 1. - uv.y), d = .5 / uGrid;
  vec2 cell = vec2(floor(gl_FragCoord.x), uGrid.y - 1. - floor(gl_FragCoord.y));
  vec3 c0 = textureLod(uScene, uv, 0.).rgb;
  vec3 c = c0 + uRayCol * shafts(q) * (step(.7, hash(cell * 1.3 + mod(floor(uT * 1.5), 289.))) * 1.6 + .1);   // shafts sparkle, they do not fill
  c *= .94 + .12 * hash(cell + mod(floor(uT * 2.), 289.) * 7.3);
  float l = lum(c), l0 = lum(c0);
  int code = 32; bool line = false;
  if (l > .05) {
    vec2 o1 = d * 2.;
    float rh = .5 * (lum0(uv + vec2(o1.x, 0.)) + lum0(uv - vec2(o1.x, 0.)));
    float rv = .5 * (lum0(uv + vec2(0., o1.y)) + lum0(uv - vec2(0., o1.y)));
    float ra = .5 * (lum0(uv + vec2(o1.x, -o1.y)) + lum0(uv - vec2(o1.x, -o1.y)));
    float rb = .5 * (lum0(uv + o1) + lum0(uv - o1));
    float hi = max(max(rh, rv), max(ra, rb)), lo = min(min(rh, rv), min(ra, rb));
    if (l0 > .06 && hi < l0 * .2 + .025) code = l < .43 ? 46 : l < .64 ? 43 : 42;             // a lone point: a star, a speck, a drop
    else if (l0 > .09 && l0 > lo * 1.7 + .04 && hi > lo * 1.6 + .03 && lo < .22) {        // a thin bright feature: follow it
      code = hi == rv ? 124 : hi == rh ? 45 : hi == ra ? 92 : 47; line = true;
    } else {
      float gx = lumAt(uv + vec2(d.x * 1.5, 0.)) - lumAt(uv - vec2(d.x * 1.5, 0.));
      float gy = lumAt(uv - vec2(0., d.y * 1.5)) - lumAt(uv + vec2(0., d.y * 1.5));
      float em = length(vec2(gx, gy));
      if (em > .17 && em > l * .42 && l0 > .1) {                                     // an edge: draw its direction
        float ang = mod(atan(gy, gx * 2.) + 1.5707963, 3.14159265);
        int k = int(floor(ang / .7853982 + .5)) % 4;
        code = k == 0 ? 45 : k == 1 ? 92 : k == 2 ? 124 : 47; line = true;
      } else code = uRamp[int(clamp(pow(l, .78) * 13. + (hash(cell) - .5) * .7 + .5, 0., 13.))];
    }
  }
  o = vec4(min(c, vec3(1.)), float(code + (line ? 128 : 0)) / 255.);
}`;
// Pass 2, two texels per cell: everything smooth (water, glow, shafts), so the full-resolution pass need not repeat it.
var FS_BACK = GLSL_COMMON + `
uniform vec2 uBackRes;
uniform vec3 uTop, uBot;
out vec4 o;
void main(){
  vec2 uv = gl_FragCoord.xy / uBackRes, sp = vec2(uv.x, 1. - uv.y);
  float ray = shafts(sp);
  vec3 bg = mix(uTop, uBot, pow(sp.y, .8));
  vec3 glow = textureLod(uScene, uv, 2.5).rgb * .19 + textureLod(uScene, uv, 4.5).rgb * .22;
  o = vec4(sqrt(bg * (1. + ray * 2.2) + uRayCol * ray * .07 + glow), 1.);     // sqrt: keeps dark gradients smooth in 8 bits
}`;
// Pass 3, per pixel: look the cell up, stamp its glyph over the background.
var FS_ASCII = `#version 300 es
precision highp float;
uniform sampler2D uAtlas, uCells, uBack;
uniform vec2 uRes, uCell, uGrid;
uniform float uFade, uDim;
out vec4 o;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 cell = floor(p / uCell), f = fract(p / uCell);
  vec4 cd = texelFetch(uCells, ivec2(int(cell.x), int(uGrid.y - 1. - cell.y)), 0);
  int code = int(cd.a * 255. + .5); float boost = code >= 128 ? 1.3 : 1.; code = code >= 128 ? code - 128 : code;
  vec3 c = cd.rgb; float l = max(c.r, max(c.g, c.b));
  int gi = max(code - 32, 0);
  vec2 at = (vec2(float(gi % 16), float(gi / 16)) + f) / vec2(16., 6.);
  float ink = texture(uAtlas, vec2(at.x, 1. - at.y)).r;
  vec3 tint = c / max(l, 1e-3);
  vec2 sp = p / uRes, v = sp - .5;
  vec3 back = texture(uBack, vec2(p.x / (uCell.x * uGrid.x), 1. - p.y / (uCell.y * uGrid.y))).rgb;
  float dither = (hash(gl_FragCoord.xy) - .5) / 255.;
  vec3 col = mix(tint, vec3(1.), smoothstep(.8, 1.2, l) * .4) * (.36 + .98 * l - .3 * l * l) * boost;   // lifts the dim, holds back the brightest
  o = vec4((back * back + col * ink) * (1. - dot(v, v) * .85) * uFade * uDim + dither, 1.);
}`;

var pBlit, pCell, pBack, pAscii, texS, texF, texA, texC, texB, texH, texG, fbo, fboC, fboB, depthRb, RAMP_CODES = RAMP.split('').map(function (ch) { return ch.charCodeAt(0); });
function tex(filterMin) {
  var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filterMin); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
function glInit() {
  pBlit = program(VS_TRI, FS_BLIT); pCell = program(VS_TRI, FS_CELL); pBack = program(VS_TRI, FS_BACK); pAscii = program(VS_TRI, FS_ASCII);
  texS = tex(gl.LINEAR); texF = tex(gl.LINEAR_MIPMAP_LINEAR); texA = tex(gl.LINEAR);
  fbo = gl.createFramebuffer(); fboC = gl.createFramebuffer(); fboB = gl.createFramebuffer(); texB = tex(gl.LINEAR); texH = tex(gl.LINEAR); texG = tex(gl.LINEAR); depthRb = gl.createRenderbuffer();
  texC = tex(gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
}
function glResize() {
  gl.bindTexture(gl.TEXTURE_2D, texF);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, S.width, S.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindRenderbuffer(gl.RENDERBUFFER, depthRb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, S.width, S.height);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texF, 0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthRb);
  gl.bindTexture(gl.TEXTURE_2D, texC);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fboC);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texC, 0);
  gl.bindTexture(gl.TEXTURE_2D, texB);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cols * 2, rows * 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fboB);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texB, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  // glyph atlas: printable ASCII, 16 x 6
  var gw = Math.max(12, cwD * 2), gh = gw * 2, a = document.createElement('canvas'), c = a.getContext('2d');
  a.width = gw * 16; a.height = gh * 6; c.fillStyle = '#000'; c.fillRect(0, 0, a.width, a.height);
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '600 ' + (gh * 0.8) + 'px Menlo, "SF Mono", Monaco, Consolas, "DejaVu Sans Mono", monospace';
  for (var i = 0; i < 95; i++) c.fillText(String.fromCharCode(32 + i), (i % 16 + 0.5) * gw, Math.floor(i / 16) * gh + gh * 0.76);
  gl.bindTexture(gl.TEXTURE_2D, texA); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, a);
}
