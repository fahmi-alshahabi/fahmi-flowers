/* Flower engine: every petal, leaf and ribbon is a small grid bent into shape
   on the GPU, drawn to a tiny buffer, then redrawn as characters or threads. */
(function () {
'use strict';

const KIND = { LILY: 0, ROSE: 1, LEAF: 2, STEM: 3, FILAMENT: 4, ANTHER: 5, PAPER: 6, BOW: 7, WING: 8 };

/* ---------- the shapes ---------- */
const SURFACE = `
// one petal of a lily: a strip that arcs away from the flower's axis
vec3 lilyPetal(float u, float s, float g) {
  float len  = iD.w;
  float a    = mix(0.03, iE.x, g);
  float b    = mix(0.12, iE.y, g);
  float th   = a + b * s;
  vec2 mid   = vec2(cos(a) - cos(th), sin(th) - sin(a)) / b * len;
  mid.x     += (1.0 - g) * 0.12 * len * sin(PI * s) + 0.02;
  vec2 back  = vec2(cos(th), -sin(th));
  float w    = iC.z * len * 2.2 * pow(s + 0.015, 0.55) * pow(1.0 - s, 0.62);
  float k    = mix(6.0, 1.5, g) / len;
  float x    = sin(u * w * k) / k;
  float cup  = (1.0 - cos(u * w * k)) / k;
  float wave = sin(s * 15.0 + iD.z * 9.0 + u * 2.0) * u * u * 0.04 * len * g;
  float rib  = 0.022 * len * exp(-u * u * 40.0) * g;
  mid += back * (wave + rib - cup);
  return spin(mid.x, x, mid.y, iC.y);
}

// one petal of a rose: wrapped around the axis, outer petals lean further
vec3 rosePetal(float u, float s, float g) {
  float q    = iC.w, len = iD.w;
  float lean = iE.x * q * g;
  float span = mix(1.5, 0.82 * iE.y, q) * pow(sin(PI * (0.14 + 0.72 * s)), 0.5);
  float r    = mix(0.02, 0.15, q) * len;
  r += len * sin(lean) * s * (0.5 + 0.5 * q);
  r += len * 0.17 * sin(PI * s * 0.9) * mix(1.5, 0.6, g);
  r += len * 0.13 * pow(s, 5.0) * q * g;
  r += len * 0.022 * sin(u * 5.0 + iD.z * 20.0) * s * s * g;
  r *= mix(1.0 - 0.8 * s * s * s, 1.0, g);
  float h = len * s * cos(lean) * (1.0 - 0.13 * u * u);
  h -= len * 0.12 * pow(s, 6.0) * q * g;
  float ang = iC.y + u * span;
  return vec3(r * cos(ang), h, r * sin(ang));
}

// tissue paper: a pleated cone, pinched where the ribbon ties it
vec3 paper(float u, float s, float g) {
  float ang  = u * PI + iC.y;
  float up   = max(0.0, (s - 0.2) / 0.8);
  float down = max(0.0, (0.2 - s) / 0.2);
  float fold = sin(ang * 9.0 + iD.z * 6.0) * 0.6 + sin(ang * 17.0) * 0.3;
  float r    = 0.15 + pow(up, 0.85) * iC.z * mix(0.25, 1.0, g) + down * 0.2;
  r *= 1.0 + 0.055 * fold;
  float point = abs(fract(ang / TAU * 5.0 + iD.z) * 2.0 - 1.0);
  float y = up * iD.w * (0.92 + 0.2 * point) * mix(0.5, 1.0, g);
  y *= 1.0 - 0.2 * max(0.0, sin(ang));
  return vec3(r * cos(ang), y - down * 0.42, r * sin(ang));
}
`;

const VERT = `#version 300 es
precision highp float;
#define PI 3.14159265
#define TAU 6.2831853
layout(location=0) in vec2 aUV;
layout(location=1) in vec4 iA;  // origin, scale
layout(location=2) in vec4 iB;  // axis (or end point)
layout(location=3) in vec4 iC;  // kind, angle, width, order
layout(location=4) in vec4 iD;  // start, duration, seed, length
layout(location=5) in vec4 iE;  // opening, curl, max bloom (or control point)
layout(location=6) in vec4 iF;  // colour 1, spots
layout(location=7) in vec4 iG;  // colour 2, glass
#ifdef HAIR
layout(location=8) in vec4 aHair; // side, s, seed, end
#endif
uniform mat4 uProj;
uniform vec2 uOff;
uniform vec3 uCam;      // yaw, pitch, distance
uniform float uAge, uTime;
uniform vec4 uFly[2];   // position, size
uniform vec4 uFlyR[2];  // roll, flap
out vec3 vN; out vec3 vP; out vec2 vUS; out vec4 v1; out vec4 v2;
flat out int vKind; out float vG; flat out float vSeed; out float vTip;

float ramp(float x) { x = clamp(x, 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
vec3 spin(float r, float x, float h, float phi) {
  float c = cos(phi), s = sin(phi);
  return vec3(r * c - x * s, h, r * s + x * c);
}
${SURFACE}
vec3 bez(float t) {
  float k = 1.0 - t;
  return k * k * iA.xyz + 2.0 * k * t * iE.xyz + t * t * iB.xyz;
}
vec3 arc(float s, float g) {
  float a = iE.x * g, b = max(iE.y * g, 0.02), th = a + b * s;
  vec2 m = vec2(cos(a) - cos(th), sin(th) - sin(a)) / b * iD.w;
  return spin(m.x, 0.0, m.y, iC.y);
}
vec3 inFlower(vec3 p) {
  vec3 Y = normalize(iB.xyz);
  vec3 X = normalize(cross(Y, abs(Y.y) < 0.98 ? vec3(0,1,0) : vec3(0,0,1)));
  vec3 Z = cross(X, Y);
  return iA.xyz + iA.w * (X * p.x + Y * p.y + Z * p.z);
}
vec3 surf(float u, float s) {
  int k = int(iC.x + 0.5);
  float g = ramp((uAge - iD.x) / iD.y);
  float born = ramp((uAge - iD.x + 0.9) / 1.3);
  if (k == 0) return inFlower(lilyPetal(u, s, g * iE.z) * born);
  if (k == 1) return inFlower(rosePetal(u, s, g * iE.z) * born);
  if (k == 2 || k == 3) {
    float t = s * g;
    vec3 c = bez(t);
    vec3 T = normalize(bez(t + 0.01) - bez(t - 0.01));
    vec3 A = normalize(cross(T, vec3(0.13, 0.05, 1.0)));
    vec3 B = cross(T, A);
    if (k == 3) {
      float r = iA.w * (1.0 - 0.35 * s) * min(1.0, g * 4.0);
      return c + r * (A * cos(u * PI) + B * sin(u * PI));
    }
    vec3 side = A * cos(iC.y) + B * sin(iC.y);
    vec3 nrm = cross(T, side);
    float w = iC.z * pow(sin(PI * clamp(pow(s, 0.65), 0.0, 1.0)), 0.8) * g;
    if (iC.w > 0.5) w = iC.z * g;
    return c + side * u * w + nrm * abs(u) * w * 0.4;
  }
  if (k == 4) {
    vec3 c = arc(s * g, g), d = normalize(arc(s * g + 0.02, g) - arc(s * g - 0.02, g));
    vec3 A = normalize(cross(d, vec3(0.31, 0.2, 0.9))), B = cross(d, A);
    return inFlower(c + iC.z * g * (A * cos(u * PI) + B * sin(u * PI)));
  }
  if (k == 5) {
    float a = s * PI, r = iC.z * sin(a) * 0.36;
    vec3 e = vec3(r * cos(u * PI), r * sin(u * PI), -cos(a) * iC.z);
    return inFlower(arc(1.0, g) + spin(e.x, e.z, e.y, iC.y) * g);
  }
  if (k == 6) return iA.xyz + paper(u, s, g);
  if (k == 7) {
    float a = sin(PI * s);
    return iA.xyz + g * vec3(iC.z * iD.w * a, -0.25 * iD.w * a * a + u * iA.w * (0.35 + a) + 0.1 * a, 0.12 * sin(TAU * s) + 0.08);
  }
  int f = int(iC.y + 0.5);
  float hind = iC.w;
  float th = hind > 0.5 ? mix(-1.35, 0.12, u * 0.5 + 0.5) : mix(0.0, 1.2, u * 0.5 + 0.5);
  float v = u * 0.5 + 0.5;
  float R = hind > 0.5 ? 0.72 * (0.75 + 0.3 * sin(PI * v)) : 0.72 + 0.42 * v * v - 0.25 * pow(v, 9.0);
  vec2 w = vec2(cos(th), sin(th)) * R * s;
  float flap = uFlyR[f].y;
  vec3 p = vec3((w.x * cos(flap) + 0.03) * iC.z, w.y, w.x * sin(flap));
  float c = cos(uFlyR[f].x), n = sin(uFlyR[f].x);
  p = vec3(p.x * c - p.y * n, (p.x * n + p.y * c) * 0.85, p.z + p.y * 0.4);
  return uFly[f].xyz + p * uFly[f].w;
}
vec3 view(vec3 p) {
  if (iC.x < 7.5) {
    float h = max(0.0, p.y + 1.3);
    p.x += 0.012 * h * h * sin(uTime * 0.9 + p.z);
    p.z += 0.010 * h * h * sin(uTime * 0.7 + 1.0);
    float c = cos(uCam.x), s = sin(uCam.x);
    p = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
    c = cos(uCam.y); s = sin(uCam.y);
    p = vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c);
  }
  return p - vec3(0, 0, uCam.z);
}
void main() {
  vTip = 0.0;
#ifdef HAIR
  float u = aHair.x, s = aHair.y;
  vec3 P = view(surf(u, s)), Q = view(surf(u * 0.8, s));
  vec3 d = normalize(P - Q + 1e-5);
  float r1 = fract(aHair.z * 91.7 + iD.z * 13.1), r2 = fract(aHair.z * 47.3 + iD.z * 7.7);
  d.xy += (vec2(r1, r2) - 0.5) * 1.5;
  float buzz = 0.65 + 0.35 * sin(uTime * (5.0 + 9.0 * r1) + r2 * 40.0);
  float len = (0.035 + 0.17 * pow(r2, 4.0)) * buzz * ramp((uAge - iD.x - 0.8) / 1.5);
  P += d * len * aHair.w;
  vTip = aHair.w;
  vN = vec3(0, 0, 1);
#else
  float u = aUV.x, s = clamp(aUV.y, 0.012, 0.988);
  const float e = 0.012;
  vec3 P = view(surf(u, aUV.y));
  vec3 du = view(surf(u + e, s)) - view(surf(u - e, s));
  vec3 ds = view(surf(u, s + e)) - view(surf(u, s - e));
  vN = cross(du, ds);
  vN /= max(length(vN), 1e-9);
#endif
  vP = P; vUS = vec2(u, s); v1 = iF; v2 = iG;
  vKind = int(iC.x + 0.5); vSeed = iD.z;
  vG = ramp((uAge - iD.x) / iD.y);
  gl_Position = uProj * vec4(P, 1.0);
  gl_Position.xy += uOff * gl_Position.w;
}`;

const FRAG = `#version 300 es
precision highp float;
in vec3 vN; in vec3 vP; in vec2 vUS; in vec4 v1; in vec4 v2;
flat in int vKind; in float vG; flat in float vSeed; in float vTip;
uniform float uTime; uniform float uGrain;
out vec4 o;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
#ifdef HAIR
  o = vec4(mix(vec3(0.95, 0.72, 1.0), vec3(0.36, 0.22, 1.0), vTip) * (1.0 - 0.55 * vTip), 1.0) * vG;
  return;
#endif
  if (vG < 0.004 && vKind > 1) discard;
  vec3 N = normalize(vN), V = normalize(-vP);
  if (dot(N, V) < 0.0) N = -N;
  vec3 L = normalize(vec3(-0.45, 0.65, 0.7));
  float diff = max(0.0, dot(N, L) * 0.75 + 0.25);
  float spec = pow(max(0.0, dot(N, normalize(L + V))), 28.0);
  float fres = pow(1.0 - max(0.0, dot(N, V)), 2.5);
  float u = abs(vUS.x), s = vUS.y;
  vec3 c = v1.rgb;
  float light = 0.16 + 0.86 * pow(diff, 1.35), glow = 0.0;

  if (vKind == 0) {
    float edge = smoothstep(0.35, 1.0, u + 0.35 * smoothstep(0.7, 1.0, s));
    c = mix(v1.rgb, v2.rgb, edge);
    float vein = pow(0.5 + 0.5 * cos(vUS.x * 26.0 + s * 3.0), 6.0);
    c *= 1.0 - 0.22 * vein;
    c = mix(c, v1.rgb * 0.6, 0.6 * exp(-u * u * 160.0) * (1.0 - s));
    c = mix(vec3(0.80, 0.86, 0.50), c, smoothstep(0.04, 0.26, s));
    vec2 cell = vec2(vUS.x * 7.0, s * 19.0);
    vec2 id = floor(cell), f = fract(cell) - 0.5;
    f += (vec2(hash(id + vSeed), hash(id + 9.0 + vSeed)) - 0.5) * 0.5;
    float dotty = (1.0 - smoothstep(0.16, 0.27, length(f))) * step(0.35, hash(id + 3.3));
    c = mix(c, v1.rgb * 0.16, dotty * v1.a * smoothstep(0.1, 0.2, s) * (1.0 - smoothstep(0.5, 0.75, s)) * (1.0 - smoothstep(0.55, 0.85, u)));
    if (v2.a > 0.0) {
      float rim = smoothstep(0.86, 0.97, u) + smoothstep(0.955, 0.99, s);
      float ray = exp(-u * u * 30.0) * (1.0 - smoothstep(0.1, 0.75, s));
      vec3 glass = c * (0.14 + 0.48 * diff + 0.3 * vein) + mix(v2.rgb, vec3(1.0), 0.35) * rim * 0.8 + v2.rgb * fres * 0.25;
      glass += vec3(1.0, 0.93, 0.86) * ray * 0.6;
      c = mix(c * light, glass, v2.a); light = 1.0;
    }
  } else if (vKind == 1) {
    c = mix(v1.rgb, v2.rgb, smoothstep(0.35, 1.0, s) * 0.8 + 0.2 * u);
    light = mix(0.35, light, 0.75) * mix(0.10, 1.25, smoothstep(0.3, 1.0, s)) * (0.72 + 0.5 * vSeed);
    float rim = max(smoothstep(0.80, 0.95, s), smoothstep(0.80, 0.95, u) * smoothstep(0.35, 0.6, s));
    if (v2.a > 0.0) { light = (0.10 + 0.22 * s + 0.14 * vSeed) + 0.85 * rim; glow = 0.0; }
    glow = smoothstep(0.93, 1.0, s) * 0.12;
  } else if (vKind == 2) {
    c = mix(v1.rgb, v2.rgb, 0.65 * s + 0.35 * u);
    c *= 1.0 - 0.3 * pow(0.5 + 0.5 * cos(vUS.x * 20.0), 5.0);
    c += v2.rgb * exp(-u * u * 200.0) * 0.4;
    c += v2.a * v2.rgb * smoothstep(0.8, 1.0, u) * 0.7;
  } else if (vKind == 6) {
    float a = vUS.x * 3.14159;
    c = mix(v1.rgb, v2.rgb, 0.5 + 0.5 * sin(a * 9.0 + vSeed * 6.0));
    c = mix(c, vec3(1.0, 0.88, 0.9), smoothstep(0.96, 0.99, s) * 0.8);
    light = (0.3 + 0.85 * diff) * mix(0.62, 1.0, s);
  } else if (vKind == 8) {
    float edge = smoothstep(0.72, 0.86, s);
    float vein = smoothstep(0.86, 1.0, abs(cos(vUS.x * 7.0)));
    c = mix(v2.rgb, v1.rgb, s);
    c *= 1.0 - 0.6 * vein;
    c = mix(c, vec3(0.01, 0.02, 0.07), edge);
    c += step(0.86, s) * step(s, 0.95) * step(0.6, cos(vUS.x * 24.0)) * vec3(0.7, 0.85, 1.0);
    light = 0.95 + 0.4 * diff;
  }
  vec3 col = c * light + spec * (vKind == 1 || vKind == 6 ? 0.04 : 0.16) + v2.rgb * (fres * 0.10 + glow);
  if (uGrain > 0.0) {
    float h = hash(floor(vUS * vec2(46.0, 120.0)) + vSeed);
    col *= mix(1.0, 0.45 + 1.0 * h, uGrain);
  }
  o = vec4(col, 1.0);
}`;

const PVERT = `#version 300 es
layout(location=0) in vec4 aP; layout(location=1) in vec4 aC;
uniform mat4 uProj; uniform vec2 uOff; uniform float uZ, uPx;
out vec3 vC; out float vT;
void main() {
  gl_Position = uProj * vec4(aP.xyz - vec3(0, 0, uZ), 1.0);
  gl_Position.xy += uOff * gl_Position.w;
  gl_PointSize = max(1.0, aP.w * uPx); vC = aC.rgb; vT = aC.a;
}`;
const PFRAG = `#version 300 es
precision highp float; in vec3 vC; in float vT; out vec4 o;
void main() {
  vec2 p = abs(gl_PointCoord - 0.5) * 2.0; float a = 1.0;
  if (vT > 0.5) a = clamp(0.05 / (p.x + 0.03) * (1.0 - p.y) * step(p.x, 0.16) + 0.05 / (p.y + 0.03) * (1.0 - p.x) * step(p.y, 0.16), 0.0, 1.0);
  o = vec4(vC * a, 0.0);
}`;

const QUAD = `#version 300 es
out vec2 vUv; void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.999, 1.0); }`;

const SMOKE = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform float uTime, uAmt, uAspect; uniform vec3 uTint; uniform vec2 uOff;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = 0.0, w = 0.5; for (int i = 0; i < 4; i++) { a += w * n(p); p = p * 2.03 + 7.1; w *= 0.5; } return a; }
void main() {
  vec2 p = (vUv * 2.0 - 1.0 - uOff) * vec2(uAspect, 1.0);
  vec2 q = p * vec2(1.7, 0.95) + vec2(0.0, -uTime * 0.07);
  vec2 w = vec2(fbm(q + uTime * 0.03), fbm(q + 5.2 - uTime * 0.04));
  float f = fbm(q + 2.6 * w);
  float wisp = pow(1.0 - abs(2.0 * f - 1.0), 9.0);
  float veil = smoothstep(0.45, 0.8, f);
  float fade = smoothstep(1.75, 0.35, length(p * vec2(1.0, 0.85)));
  o = vec4(uTint * (wisp * 0.34 + veil * 0.3) * fade * uAmt, 0.0);
}`;

const BLUR = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec2 uD;
void main() {
  vec3 c = texture(uT, vUv).rgb * 0.227;
  c += (texture(uT, vUv + uD * 1.38).rgb + texture(uT, vUv - uD * 1.38).rgb) * 0.316;
  c += (texture(uT, vUv + uD * 3.23).rgb + texture(uT, vUv - uD * 3.23).rgb) * 0.07;
  o = vec4(c, 1.0);
}`;

const POST = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uScene, uBloom, uAtlas;
uniform vec2 uCells, uCell; uniform int uMode; uniform float uGlow, uTime;
uniform int uRamp, uGlyphs, uWord, uWordLen;
ivec2 lim;
vec4 at(ivec2 c) { return texelFetch(uScene, clamp(c, ivec2(0), lim), 0); }
float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
float glyph(int i, vec2 f) { return texture(uAtlas, vec2((float(i) + f.x) / float(uGlyphs), 1.0 - f.y)).r; }
void main() {
  lim = ivec2(uCells) - 1;
  vec2 g = gl_FragCoord.xy / uCell;
  ivec2 c = ivec2(floor(g)); vec2 f = fract(g);
  vec4 t = at(c);
  float lum = max(t.r, max(t.g, t.b));
  vec3 bloom = texture(uBloom, gl_FragCoord.xy / (uCells * uCell)).rgb;
  vec3 col;
  if (uMode == 0) {                       // woven threads
    float th = 0.17 + 0.30 * clamp(lum, 0.0, 1.0);
    float ox = (c.y & 1) == 0 ? 0.0 : 0.5;
    float x = abs(fract(g.x + ox) - 0.5);
    if (ox > 0.0) t = 0.5 * (t + at(c + ivec2(f.x < 0.5 ? -1 : 1, 0)));
    float m = (1.0 - smoothstep(th - 0.06, th + 0.1, abs(f.y - 0.5))) * (1.0 - smoothstep(0.36, 0.5, x));
    col = t.rgb * (m * 1.35 + 0.16);
  } else if (uMode == 1) {                // characters
    int i = int(clamp(pow(lum, 0.8), 0.0, 0.999) * float(uRamp));
    vec3 hue = t.rgb / max(lum, 0.001);
    col = hue * pow(lum, 0.55) * 1.35 * glyph(i, f) * step(0.03, lum) + t.rgb * 0.13;
  } else if (uMode == 2) {                // terminal, with a drawn outline
    bool a = t.a > 0.5;
    bool l = at(c - ivec2(1,0)).a > 0.5, r = at(c + ivec2(1,0)).a > 0.5;
    bool d = at(c - ivec2(0,1)).a > 0.5, u = at(c + ivec2(0,1)).a > 0.5;
    col = vec3(0.0);
    if (a) {
      int i; vec3 ink = t.rgb / max(lum, 0.001) * (0.2 + 0.85 * lum);
      if (!(l && r && u && d)) {
        i = uRamp;
        if ((!l && !u) || (!r && !d)) i = uRamp + 1;
        else if ((!l && !d) || (!r && !u)) i = uRamp + 2;
        else if (!l || !r) i = uRamp + 3;
        ink = vec3(1.0, 0.93, 0.95);
      } else if (lum > 0.66) {
        i = uWord + ((c.x - c.y * 5 + 4000) % uWordLen);
      } else i = 1 + int(clamp(lum / 0.66, 0.0, 0.999) * float(uRamp - 1));
      col = ink * glyph(i, f) * 1.15 + t.rgb * 0.05;
    } else if (lum > 0.03) col = t.rgb * glyph(2, f);
  } else {                                // electric: bare light, plus stray lines
    col = t.rgb;
    if (t.a < 0.5) {
      float row = floor(gl_FragCoord.y / (uCell.y * 2.0));
      float k = hash(row + floor(uTime * 7.0) * 3.0);
      if (k > 0.42) {
        float L = 0.0, R = 0.0;
        for (int i = 1; i < 26; i++) {
          if (L == 0.0 && at(c - ivec2(i * 5, 0)).a > 0.5) L = float(i);
          if (R == 0.0 && at(c + ivec2(i * 5, 0)).a > 0.5) R = float(i);
        }
        if (L > 0.0 && R > 0.0) col += vec3(0.20, 0.17, 0.62) * (k - 0.32) * (1.0 - (L + R) / 54.0) * step(fract(gl_FragCoord.y / (uCell.y * 2.0)), 0.5);
      }
    }
  }
  col += bloom * uGlow;
  o = vec4(col, 1.0);
}`;

/* ---------- a scene is just a list of these ---------- */
class Builder {
  constructor(seed) { this.data = []; this.n = 0; this._s = seed || 7; }
  rnd(a = 0, b = 1) { this._s = (this._s * 16807) % 2147483647; return a + (b - a) * (this._s / 2147483647); }
  add(A, B, C, D, E, F, G) { this.data.push(...A, ...B, ...C, ...D, ...E, ...F, ...G); this.n++; }
}

const LX = 16, LS = 26;
const RAMP = " .:-=+*ox%X#@";
const EDGE = "-/\\|";
const WORD = "never wilts ";

function mat(fov, asp, n, f) {
  const t = 1 / Math.tan(fov / 2);
  return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
}

class FlowerView {
  constructor(canvas, area) {
    this.canvas = canvas; this.area = area;
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This browser has no WebGL 2');
    this.pMesh = this.program(VERT, FRAG);
    this.pHair = this.program(VERT, FRAG, '#define HAIR');
    this.pPts = this.program(PVERT, PFRAG);
    this.pSmoke = this.program(QUAD, SMOKE);
    this.pBlur = this.program(QUAD, BLUR);
    this.pPost = this.program(QUAD, POST);
    this.buffers();
    this.yaw = 0; this.pitch = 0; this.vy = 0; this.px = 0; this.py = 0;
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.pointer();
    addEventListener('resize', () => { this.dirty = true; });
    this.loop = this.loop.bind(this);
  }
  program(vs, fs, def) {
    const gl = this.gl, p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, def ? src.replace('300 es', '300 es\n' + def) : src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a.replace('[0]', '')] = gl.getUniformLocation(p, a); }
    return { p, u };
  }
  buffers() {
    const gl = this.gl, uv = [], ix = [], hair = [];
    for (let j = 0; j <= LS; j++) for (let i = 0; i <= LX; i++) uv.push(i / LX * 2 - 1, j / LS);
    for (let j = 0; j < LS; j++) for (let i = 0; i < LX; i++) {
      const a = j * (LX + 1) + i, b = a + LX + 1;
      ix.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const H = 190;
    for (let i = 0; i < H; i++) for (let e = 0; e < 2; e++) hair.push(i % 2 ? 1 : -1, 0.12 + 0.87 * (i / H), (i * 0.61803) % 1, e);
    this.nIx = ix.length; this.nHair = H * 2;
    this.inst = gl.createBuffer();
    const vao = (geo, loc, size, index) => {
      const v = gl.createVertexArray(); gl.bindVertexArray(v);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      if (index) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW); }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
      for (let i = 0; i < 7; i++) {
        gl.enableVertexAttribArray(i + 1);
        gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, 112, i * 16);
        gl.vertexAttribDivisor(i + 1, 1);
      }
      return v;
    };
    this.vMesh = vao(uv, 0, 2, ix);
    this.vHair = vao(hair, 8, 4);
    this.vPts = gl.createVertexArray(); gl.bindVertexArray(this.vPts);
    this.ptsBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.ptsBuf);
    for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); }
    this.vNone = gl.createVertexArray();
    gl.bindVertexArray(null);
  }
  pointer() {
    const c = this.canvas; let last = null;
    c.addEventListener('pointerdown', e => { last = e.clientX; c.setPointerCapture(e.pointerId); c.classList.add('held'); });
    c.addEventListener('pointermove', e => {
      this.px = e.clientX / innerWidth * 2 - 1; this.py = e.clientY / innerHeight * 2 - 1;
      if (last !== null) { this.vy = (e.clientX - last) * 0.007; this.yaw += this.vy; last = e.clientX; }
    });
    const up = () => { last = null; c.classList.remove('held'); };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  }
  show(scene) {
    const gl = this.gl, b = new Builder(scene.seed);
    scene.build(b);
    this.scene = scene; this.count = b.n;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b.data), gl.STATIC_DRAW);
    this.trail = []; this.yaw = 0; this.vy = 0; this.dirty = true;
    const r = new Builder(99);
    this.stars = Array.from({ length: scene.stars || 0 }, () => ({ x: r.rnd(-1, 1), y: r.rnd(-1, 1), z: r.rnd(-1.4, 0.4), p: r.rnd(0, 6.28), s: r.rnd(0.5, 1) }));
    this.replay();
  }
  replay() {
    this.t0 = performance.now(); this.trail = [];
    if (!this.running) { this.running = true; requestAnimationFrame(this.loop); }
  }
  target(w, h, samples) {
    const gl = this.gl, t = { w, h, tex: gl.createTexture(), fb: gl.createFramebuffer() };
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
    if (samples) {
      t.ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, t.ms);
      t.rb = [[gl.RGBA8, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].map(([f, a]) => {
        const rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, f, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, rb);
        return rb;
      });
    }
    return t;
  }
  free(t) {
    if (!t) return; const gl = this.gl;
    gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb);
    if (t.ms) { gl.deleteFramebuffer(t.ms); t.rb.forEach(r => gl.deleteRenderbuffer(r)); }
  }
  layout() {
    const gl = this.gl, sc = this.scene, dpr = Math.min(devicePixelRatio || 1, 2);
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight;
    this.canvas.width = Math.round(W * dpr); this.canvas.height = Math.round(H * dpr);
    const small = Math.min(W, H) < 520 ? 0.78 : 1;
    this.cell = sc.cell.map(v => Math.max(sc.mode === 3 ? 1 : 3, Math.round(v * dpr * small)));
    const w = Math.ceil(this.canvas.width / this.cell[0]), h = Math.ceil(this.canvas.height / this.cell[1]);
    [this.rt, this.b1, this.b2].forEach(t => this.free(t));
    this.rt = this.target(w, h, Math.min(4, gl.getParameter(gl.MAX_SAMPLES)));
    const bh = Math.min(200, h), bw = Math.max(1, Math.round(bh * W / H));
    this.b1 = this.target(bw, bh); this.b2 = this.target(bw, bh);
    // fit the flower into the free part of the page
    const a = this.area(W, H);
    this.off = [(a.x + a.w / 2) / W * 2 - 1, 1 - (a.y + a.h / 2) / H * 2];
    const see = Math.max(sc.size[1] * H / a.h, sc.size[0] * H / a.w), fov = 0.42;
    this.dist = see / 2 / Math.tan(fov / 2); this.see = see; this.asp = W / H;
    this.proj = mat(fov, W / H, Math.max(0.1, this.dist - 4), this.dist + 5);
    this.atlas(); this.dirty = false;
  }
  atlas() {
    const gl = this.gl, chars = RAMP + EDGE + WORD, cw = this.cell[0], ch = this.cell[1];
    const k = Math.max(1, Math.ceil(16 / ch)), c = document.createElement('canvas');
    c.width = chars.length * cw * k; c.height = ch * k;
    const x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `700 ${Math.round(ch * k * 0.92)}px Consolas, Menlo, monospace`;
    [...chars].forEach((q, i) => x.fillText(q, (i + 0.5) * cw * k, ch * k * 0.52, cw * k));
    if (!this.atlasTex) this.atlasTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  points(t, dt) {
    const out = [], sc = this.scene, halfH = this.see / 2, halfW = halfH * this.asp;
    for (const s of this.stars) {
      const k = Math.pow(0.5 + 0.5 * Math.sin(t * 1.3 * s.s + s.p), 3) * Math.min(1, t / 3), c = sc.starColor;
      out.push(s.x * halfW * (1.15 - Math.abs(this.off[0])), s.y * halfH * Math.min(1.1, 1.1 - 1.3 * Math.abs(this.off[1])), s.z, sc.starSize * s.s, c[0] * k, c[1] * k, c[2] * k, sc.starSize > 3 ? 1 : 0);
    }
    const flies = [], turns = [];
    for (let i = 0; i < 2; i++) {
      if (!sc.butterflies) { flies.push(0, 0, 0, 0); turns.push(0, 0, 0, 0); continue; }
      const at = q => {
        const a = q * 0.55 + i * 2.6, come = Math.max(0, 1 - q / 3.5);
        return [Math.cos(a + 2.6) * 1.35 - come * come * 3, 0.55 + 0.42 * Math.sin(a * 1.7 + i * 2) + i * 0.12 - come * 0.6, Math.sin(a + 2.6) * 0.6 + 1.05];
      };
      const p = at(t), n = at(t + 0.05);
      flies.push(...p, 0.27 - i * 0.05);
      turns.push(-(n[0] - p[0]) * 14, 0.2 + 1.0 * Math.abs(Math.sin(t * 7 + i)), 0, 0);
      if (!this.still) for (let k = 0; k < 3; k++) this.trail.push({ p: p.map(v => v + (Math.random() - 0.5) * 0.12), v: [(Math.random() - 0.5) * 0.1, -0.05 - Math.random() * 0.12, 0], a: 1 });
    }
    this.trail = this.trail.filter(q => (q.a -= dt * 0.4) > 0);
    for (const q of this.trail) {
      for (let k = 0; k < 3; k++) q.p[k] += q.v[k] * dt;
      out.push(...q.p, 1, q.a * 0.75, q.a * 0.82, q.a, 0);
    }
    return { out, flies, turns };
  }
  loop(now) {
    if (!this.running) return;
    requestAnimationFrame(this.loop);
    if (document.hidden) return;
    if (this.dirty) this.layout();
    const gl = this.gl, sc = this.scene;
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000); this.last = now;
    const t = this.still ? 30 : (now - this.t0) / 1000;
    const age = this.still ? 8 : sc.age ? sc.age(t) : t;
    if (!this.canvas.classList.contains('held')) { this.vy *= 0.94; this.yaw += this.vy; }
    const yaw = this.yaw + (this.still ? 0 : sc.turn * Math.sin(t * 0.32)) + this.px * 0.1;
    const pitch = sc.pitch + this.py * 0.06;
    const pts = this.points(t, dt);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.rt.ms);
    gl.viewport(0, 0, this.rt.w, this.rt.h);
    gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);
    if (sc.smoke) {
      gl.disable(gl.DEPTH_TEST); gl.useProgram(this.pSmoke.p); const u = this.pSmoke.u;
      gl.uniform1f(u.uTime, t); gl.uniform1f(u.uAmt, Math.min(1, Math.max(0, (age - 2) / 3)) * sc.smoke);
      gl.uniform1f(u.uAspect, this.asp); gl.uniform3fv(u.uTint, sc.smokeTint); gl.uniform2fv(u.uOff, this.off);
      gl.bindVertexArray(this.vNone); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.enable(gl.DEPTH_TEST);
    const setup = P => {
      gl.useProgram(P.p); const u = P.u;
      gl.uniformMatrix4fv(u.uProj, false, this.proj); gl.uniform2fv(u.uOff, this.off);
      gl.uniform3f(u.uCam, yaw, pitch, this.dist); gl.uniform1f(u.uAge, age); gl.uniform1f(u.uTime, t);
      gl.uniform4fv(u.uFly, pts.flies); gl.uniform4fv(u.uFlyR, pts.turns);
      if (u.uGrain) gl.uniform1f(u.uGrain, sc.grain || 0);
    };
    setup(this.pMesh); gl.bindVertexArray(this.vMesh);
    gl.drawElementsInstanced(gl.TRIANGLES, this.nIx, gl.UNSIGNED_SHORT, 0, this.count);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    if (sc.hair) { // lily petals come first in the list, so hairs only grow on them
      setup(this.pHair); gl.bindVertexArray(this.vHair);
      gl.drawArraysInstanced(gl.LINES, 0, this.nHair, sc.hair);
    }
    if (pts.out.length) {
      gl.useProgram(this.pPts.p); const u = this.pPts.u;
      gl.uniformMatrix4fv(u.uProj, false, this.proj); gl.uniform2fv(u.uOff, this.off);
      gl.uniform1f(u.uZ, this.dist); gl.uniform1f(u.uPx, sc.mode === 3 ? 2 : 1);
      gl.bindVertexArray(this.vPts); gl.bindBuffer(gl.ARRAY_BUFFER, this.ptsBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts.out), gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.POINTS, 0, pts.out.length / 8);
    }
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.rt.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.rt.fb);
    gl.blitFramebuffer(0, 0, this.rt.w, this.rt.h, 0, 0, this.rt.w, this.rt.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);

    gl.bindVertexArray(this.vNone); gl.useProgram(this.pBlur.p); gl.activeTexture(gl.TEXTURE0);
    gl.viewport(0, 0, this.b1.w, this.b1.h);
    let src = this.rt;
    for (const [dst, x, y] of [[this.b1, 1, 0], [this.b2, 0, 1], [this.b1, 2, 0], [this.b2, 0, 2]]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb); gl.bindTexture(gl.TEXTURE_2D, src.tex);
      gl.uniform2f(this.pBlur.u.uD, x / dst.w, y / dst.h); gl.drawArrays(gl.TRIANGLES, 0, 3); src = dst;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.pPost.p); const u = this.pPost.u;
    [this.rt.tex, this.b2.tex, this.atlasTex].forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); });
    gl.uniform1i(u.uScene, 0); gl.uniform1i(u.uBloom, 1); gl.uniform1i(u.uAtlas, 2);
    gl.uniform2f(u.uCells, this.rt.w, this.rt.h); gl.uniform2fv(u.uCell, this.cell);
    gl.uniform1i(u.uMode, sc.mode); gl.uniform1f(u.uGlow, sc.glow); gl.uniform1f(u.uTime, this.still ? 0 : t);
    gl.uniform1i(u.uRamp, RAMP.length); gl.uniform1i(u.uGlyphs, (RAMP + EDGE + WORD).length);
    gl.uniform1i(u.uWord, (RAMP + EDGE).length); gl.uniform1i(u.uWordLen, WORD.length);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

window.Flowers = { View: FlowerView, KIND, SURFACE };
})();
