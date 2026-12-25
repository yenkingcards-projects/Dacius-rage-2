// The picture's last stop. The game draws itself on a 2D canvas; this lays a WebGL sheet on top that shows the same
// frame with the lighting a flat drawing can't do: relief and shine worked out per pixel (normal and roughness maps),
// drifting fog that catches the light, glow round anything bright (bloom) and the ACES film curve.
// If a phone can't run it, or it goes wrong, the sheet hides itself and the plain drawing underneath carries on.
const VERT = 'attribute vec2 p; varying vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }';
const HEAD = 'precision highp float; varying vec2 v; uniform sampler2D src; uniform vec2 px;';
const LUM = 'float lum(vec3 c){ return dot(c, vec3(.3, .59, .11)); }';
const BRIGHT = HEAD + LUM + `void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(i == 0 || i == 2 ? -.75 : .75, i < 2 ? -.75 : .75); c += texture2D(src, v + o * px).rgb; } c *= .25;
  float m = max(c.r, max(c.g, c.b)), s = m - min(c.r, min(c.g, c.b)); gl_FragColor = vec4(c * c * smoothstep(.62, 1.05, m * .8 + s * .32), 1.); }`;
const BLUR = HEAD + 'uniform vec2 dir; void main(){ vec3 c = texture2D(src, v).rgb * .227; c += (texture2D(src, v + dir * 1.385).rgb + texture2D(src, v - dir * 1.385).rgb) * .316; c += (texture2D(src, v + dir * 3.231).rgb + texture2D(src, v - dir * 3.231).rgb) * .0703; gl_FragColor = vec4(c, 1.); }';
const MAIN = HEAD + LUM + `
uniform sampler2D lamp, noise, glowA, glowB; uniform vec2 size, lampK, cam, sun; uniform vec3 fogCol, base; uniform float unit, t, relief, fog, bloom, rough;
vec3 light(vec2 q){ return texture2D(lamp, clamp(vec2(q.x, 1. - q.y) * lampK, .002, .998)).rgb; }
float fbm(vec2 q){ return texture2D(noise, q).g * .68 + texture2D(noise, q * 2.3 + .37).g * .32; }
vec3 film(vec3 c){ c = pow(c, vec3(2.2)) * .77; c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); c = pow(clamp(c, 0., 1.), vec3(1. / 2.2)); return mix(vec3(lum(c)), c, 1.08); }
void main(){
  vec3 c = texture2D(src, v).rgb; vec2 at = (vec2(v.x, 1. - v.y) * size - cam) / unit; vec3 L = light(v); float lit = lum(L);
  // normal map: which way each painted pixel leans, from how the paint changes round it, with a fine grain of its own
  float a = lum(texture2D(src, v - vec2(px.x, 0.)).rgb), b = lum(texture2D(src, v + vec2(px.x, 0.)).rgb), d = lum(texture2D(src, v - vec2(0., px.y)).rgb), e = lum(texture2D(src, v + vec2(0., px.y)).rgb);
  vec2 q = at / 256.; float g0 = texture2D(noise, q * 3.).r, rgh = clamp(rough + (texture2D(noise, q * .7 + .2).r - .5) * 1.5 + (g0 - .5) * .15, .12, 1.);
  vec2 lean = clamp(vec2(a - b, d - e), -.42, .42) * 1.5 + (vec2(texture2D(noise, (q + vec2(-.0039, 0.)) * 3.).r, g0) - vec2(g0, texture2D(noise, (q + vec2(0., .0039)) * 3.).r)) * .28; vec3 n = normalize(vec3(lean, .62));
  // where the light comes from: up the slope of the light map (lamps, lava, shots), and a little from the sun or moon
  vec2 h = vec2(.02, .02 * size.x / size.y), up = vec2(lum(light(v + vec2(h.x, 0.))) - lum(light(v - vec2(h.x, 0.))), lum(light(v + vec2(0., h.y))) - lum(light(v - vec2(0., h.y)))) * 9. + sun;
  vec3 l = normalize(vec3(up, .8)); float dif = dot(n, l) - l.z, hv = max(dot(n, normalize(l + vec3(0., 0., 1.))), 0.);
  c *= 1. + clamp(dif, -.45, .5) * relief * 1.05;
  c += (.25 + c) * (L + base) * pow(hv, mix(70., 7., rgh)) * (1. - rgh) * relief * smoothstep(.04, .2, length(lean)) * .55 * (1. - .8 * smoothstep(.3, .8, lum(c)));
#ifdef FOG
  // fog: thick and thin patches drifting by, lit by whatever light reaches them on the way
  if (fog > 0.) { vec2 f = at / vec2(2100., 1300.); float den = smoothstep(.34, .8, fbm(f + vec2(t * .004, t * .0015)) * .6 + fbm(f * 1.7 - vec2(t * .006, 0.)) * .4);
    vec2 s = normalize(sun + vec2(.0001)) * vec2(.028, .028 * size.x / size.y); vec3 sh = vec3(0.); float w = 1.; for (int i = 0; i < 6; i++) { vec2 z = v + s * (float(i) + g0); sh += light(z) * w * (.55 + .9 * texture2D(noise, vec2(dot(at + (z - v) * size * vec2(1., -1.) / unit, vec2(sun.y, sun.x)) / 1500., t * .004)).g); w *= .82; } sh *= .27;
    vec2 m = (v - .5) * vec2(size.x / size.y, 1.); float clear = smoothstep(.16, .8, length(m)) * .85 + .15; vec3 air = fogCol * (.8 + .7 * den) + sh * .9; float k = den * fog * clear; c = mix(c, air, k * .4) + air * k * .17; }
#endif
  vec3 gl = texture2D(glowA, v).rgb * .62 + texture2D(glowB, v).rgb * .8; c += gl * bloom * (1. - .85 * smoothstep(.2, .8, lum(c)));
  gl_FragColor = vec4(film(c), 1.);
}`;
const G = { on: false, gear: 0, view: null, org: [0, 0], unit: 1 }; // org, unit: where the world's corner is on the canvas and how big one world pixel is, so texture and fog stay on the land when you drag or zoom
let gl = null, out = null, P = {}, T = {}, F = {}, W = 0, H = 0, K = 0, bw = 0, bh = 0, n = 0;
const DAY = { sun: [-.5, .62], fogCol: [.75, .85, 1], fog: 0, relief: .4, bloom: .45, rough: .72, base: [.45, .43, .38] };

function prog(fs) {
  const s = (k, c) => { const o = gl.createShader(k); gl.shaderSource(o, c); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o) || 'shader'); return o; };
  const p = gl.createProgram(); gl.attachShader(p, s(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, s(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) || 'link');
  const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u };
}
function tex(filter, wrap) { const o = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, o); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); return o; }
function target(w, h) { const o = tex(gl.LINEAR, gl.CLAMP_TO_EDGE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o, 0); return { o, f, w, h }; }
function off() { G.on = false; if (out && out.style) out.style.display = 'none'; }

export function start(canvas, noise) { // noise: 256 x 256 values from 0 to 1 that tile
  out = canvas; try {
    gl = out.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl) return off();
    const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT); if (!hp || !hp.precision) return off();
    build(noise); if (out.addEventListener) { out.addEventListener('webglcontextlost', (e) => { e.preventDefault(); off(); }); out.addEventListener('webglcontextrestored', () => { try { W = 0; F = {}; build(noise); G.on = true; out.style.display = ''; } catch { off(); } }); }
    G.on = true;
  } catch (e) { console.warn('glass off', e.message); off(); }
}
function build(noise) {
  P = { bright: prog(BRIGHT), blur: prog(BLUR), full: prog('#define FOG\n' + MAIN), lite: prog(MAIN) };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  T.src = tex(gl.LINEAR, gl.CLAMP_TO_EDGE); T.lamp = tex(gl.LINEAR, gl.CLAMP_TO_EDGE); T.grey = tex(gl.LINEAR, gl.CLAMP_TO_EDGE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255]));
  T.noise = tex(gl.LINEAR, gl.REPEAT); const d = new Uint8Array(65536 * 4), A = new Float32Array(1024), e = (x) => x * x * (3 - 2 * x); for (let i = 0; i < 65536; i++) A[(i >> 11) * 32 + ((i & 255) >> 3)] += noise[i] / 64;
  for (let i = 0; i < 65536; i++) { const x = (i & 255) / 8, y = (i >> 8) / 8, X = x | 0, Y = y | 0, u = e(x - X), v = e(y - Y), q = (a, b) => A[(b & 31) * 32 + (a & 31)], w = (q(X, Y) * (1 - u) + q(X + 1, Y) * u) * (1 - v) + (q(X, Y + 1) * (1 - u) + q(X + 1, Y + 1) * u) * v; // red: grain; green: the same without the grit, for fog
    d[i * 4] = d[i * 4 + 2] = Math.max(0, Math.min(255, noise[i] * 255)); d[i * 4 + 1] = Math.max(0, Math.min(255, ((w - .5) * 1.5 + .5) * 255)); d[i * 4 + 3] = 255; } gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
}
function fit(c, k) {
  if (c.width === W && c.height === H && k === K) return; W = c.width; H = c.height; K = k; out.width = Math.round(W * k); out.height = Math.round(H * k); for (const f of Object.values(F)) { gl.deleteTexture(f.o); gl.deleteFramebuffer(f.f); }
  bw = Math.max(8, Math.round(Math.min(360, W / 2))); bh = Math.max(8, Math.round(bw * H / W)); F = { a: target(bw, bh), b: target(bw, bh), c: target(bw >> 2, bh >> 2), d: target(bw >> 2, bh >> 2) };
}
function use(p, to, w, h) { gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, w, h); }
const bind = (i, o, loc) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, o); gl.uniform1i(loc, i); };
const tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
function blur(from, to, x, y) { use(P.blur, to.f, to.w, to.h); bind(0, from.o, P.blur.u.src); gl.uniform2f(P.blur.u.dir, x / from.w, y / from.h); tri(); }

// view: { lamp, lampK, sun, fogCol, fog, relief, bloom, rough, base }; anything missing takes a plain daylight value
export function show(canvas, now) {
  if (!gl || !G.on) return; const v = G.view || DAY, V = (k) => (v[k] === undefined ? DAY[k] : v[k]);
  if (G.gear > 1) { if (out.style.display !== 'none') out.style.display = 'none'; return; } if (out.style && out.style.display) out.style.display = '';
  try {
    fit(canvas, 1); gl.activeTexture(gl.TEXTURE0); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.bindTexture(gl.TEXTURE_2D, T.src); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    if (v.lamp) { gl.bindTexture(gl.TEXTURE_2D, T.lamp); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v.lamp); }
    use(P.bright, F.a.f, bw, bh); bind(0, T.src, P.bright.u.src); gl.uniform2f(P.bright.u.px, 1 / W, 1 / H); tri();
    blur(F.a, F.b, 1, 0); blur(F.b, F.a, 0, 1); blur(F.a, F.c, 2.2, 0); blur(F.c, F.d, 0, 1); blur(F.d, F.c, 1.6, 0); blur(F.c, F.d, 0, 1.6);
    const p = G.gear || !V('fog') ? P.lite : P.full, u = p.u; use(p, null, out.width, out.height); bind(0, T.src, u.src); bind(1, v.lamp ? T.lamp : T.grey, u.lamp); bind(2, T.noise, u.noise); bind(3, F.a.o, u.glowA); bind(4, F.d.o, u.glowB);
    const s = V('sun'), f = V('fogCol'), k = v.lampK || [1, 1], m = G.org, b = V('base'); gl.uniform2f(u.px, 1 / W, 1 / H); gl.uniform2f(u.size, W, H); gl.uniform2f(u.lampK, k[0], k[1]); gl.uniform2f(u.cam, m[0], m[1]); gl.uniform1f(u.unit, Math.max(.05, G.unit)); gl.uniform2f(u.sun, s[0], s[1]);
    gl.uniform1f(u.relief, V('relief')); gl.uniform1f(u.bloom, V('bloom')); gl.uniform1f(u.rough, V('rough')); gl.uniform3f(u.base, b[0], b[1], b[2]); if (u.fog) { gl.uniform3f(u.fogCol, f[0], f[1], f[2]); gl.uniform1f(u.fog, V('fog')); gl.uniform1f(u.t, now % 6000); } tri();
    if (++n === 3 && (gl.getError() || blank())) off(); // a phone that says yes but draws nothing: go back to the plain drawing
  } catch (e) { console.warn('glass off', e.message); off(); }
}
function blank() { const o = new Uint8Array(4); for (let i = 1; i < 16; i++) { gl.readPixels((out.width * i / 16) | 0, (out.height * ((i * 7) % 16) / 16) | 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, o); if (o[0] + o[1] + o[2] > 6) return false; } return true; }

// ── pace ── when frames come slowly, step down: 1 no fog, 2 no sheet, 3 also drop moving water light and mirrored water.
// If stepping down doesn't help (a phone held at 30 a second to save battery) put everything back and leave it.
const C = { last: 0, sum: 0, n: 0, from: 0, best: 0, done: false };
export function pace(now, max = 3) {
  const d = now - C.last; C.last = now; if (C.done || d > 200 || d <= 0) return; C.sum += d; if (++C.n < 110) return; const a = C.sum / C.n; C.sum = C.n = 0;
  if (C.skip) { C.skip = false; return; } if (a < 21) { C.from = 0; return; }
  if (!C.from) C.from = a; if (G.gear < max) { G.gear++; C.skip = true; if (G.gear === 2) n = 0; return; } if (a > C.from * .88) { G.gear = 0; } C.done = true;
}
export default G;
