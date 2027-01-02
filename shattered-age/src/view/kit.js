// A small box of shapes for building models in code. Everything is one list of coloured triangles, so a whole town is one draw call.
import * as THREE from '../../vendor/three.module.js';
const C = new THREE.Color(), cache = new Map();
const rgb = c => { let v = cache.get(c); if (!v) { C.set(c); cache.set(c, v = [C.r, C.g, C.b]); } return v; };
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.ox = this.oy = this.oz = 0; this.rot = 0; this.tint = 0; this.s = 1; }
  at(x, y, z, rot = 0, s = 1) { this.ox = x; this.oy = y; this.oz = z; this.rot = rot; this.s = s; this.cs = Math.cos(rot); this.sn = Math.sin(rot); return this; }
  v(a) { const x = a[0] * this.s, z = a[2] * this.s; return [this.ox + x * (this.cs ?? 1) + z * (this.sn ?? 0), this.oy + a[1] * this.s, this.oz - x * (this.sn ?? 0) + z * (this.cs ?? 1)]; }
  tri(a, b, c, col) { a = this.v(a); b = this.v(b); c = this.v(c); const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; const k = rgb(col); this.p.push(...a, ...b, ...c); this.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz); this.c.push(...k, ...k, ...k); this.m.push(this.tint, this.tint, this.tint); }
  quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  box(x, y, z, w, h, d, col, top) { const X = x - w / 2, Y = y, Z = z - d / 2, x2 = X + w, y2 = Y + h, z2 = Z + d; this.quad([X, Y, z2], [x2, Y, z2], [x2, y2, z2], [X, y2, z2], col); this.quad([x2, Y, Z], [X, Y, Z], [X, y2, Z], [x2, y2, Z], col); this.quad([x2, Y, z2], [x2, Y, Z], [x2, y2, Z], [x2, y2, z2], col); this.quad([X, Y, Z], [X, Y, z2], [X, y2, z2], [X, y2, Z], col); this.quad([X, y2, z2], [x2, y2, z2], [x2, y2, Z], [X, y2, Z], top || col); return this; }
  gable(x, y, z, w, h, d, col, wall) { const X = x - w / 2, x2 = X + w, Z = z - d / 2, z2 = Z + d, o = .05 * w, t = y + h; this.quad([X - o, y, z2 + o], [x2 + o, y, z2 + o], [x2 + o, t, z], [X - o, t, z], col); this.quad([x2 + o, y, Z - o], [X - o, y, Z - o], [X - o, t, z], [x2 + o, t, z], col); this.tri([x2, y, z2], [x2, y, Z], [x2, t, z], wall || col); this.tri([X, y, Z], [X, y, z2], [X, t, z], wall || col); return this; }
  hip(x, y, z, w, h, d, col) { const X = x - w / 2, x2 = X + w, Z = z - d / 2, z2 = Z + d, t = y + h, k = Math.max(0, (w - d) / 2); this.quad([X, y, z2], [x2, y, z2], [x + k, t, z], [x - k, t, z], col); this.quad([x2, y, Z], [X, y, Z], [x - k, t, z], [x + k, t, z], col); this.tri([x2, y, z2], [x2, y, Z], [x + k, t, z], col); this.tri([X, y, Z], [X, y, z2], [x - k, t, z], col); return this; }
  cyl(x, y, z, r1, r2, h, n, col, top) { for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b); if (r2 > 0) this.quad([x + cb * r1, y, z + sb * r1], [x + ca * r1, y, z + sa * r1], [x + ca * r2, y + h, z + sa * r2], [x + cb * r2, y + h, z + sb * r2], col); else this.tri([x + cb * r1, y, z + sb * r1], [x + ca * r1, y, z + sa * r1], [x, y + h, z], col); if (r2 > 0 && top !== 0) this.tri([x, y + h, z], [x + cb * r2, y + h, z + sb * r2], [x + ca * r2, y + h, z + sa * r2], top || col); } return this; }
  cone(x, y, z, r, h, n, col) { return this.cyl(x, y, z, r, 0, h, n, col); }
  dome(x, y, z, r, n, col, sq = 1) { let pr = r, py = 0; for (let i = 1; i <= 3; i++) { const a = i / 3 * 1.5708, rr = r * Math.cos(a), hh = r * sq * Math.sin(a); this.cyl(x, y + py, z, pr, Math.max(0, rr), hh - py, n, col, 0); pr = rr; py = hh; } return this; }
  beam(a, b, w, col) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dz) || .001, nx = -dz / l * w, nz = dx / l * w; this.quad([a[0] - nx, a[1] - w, a[2] - nz], [b[0] - nx, b[1] - w, b[2] - nz], [b[0] - nx, b[1] + w, b[2] - nz], [a[0] - nx, a[1] + w, a[2] - nz], col); this.quad([b[0] + nx, b[1] - w, b[2] + nz], [a[0] + nx, a[1] - w, a[2] + nz], [a[0] + nx, a[1] + w, a[2] + nz], [b[0] + nx, b[1] + w, b[2] + nz], col); this.quad([a[0] - nx, a[1] + w, a[2] - nz], [b[0] - nx, b[1] + w, b[2] - nz], [b[0] + nx, b[1] + w, b[2] + nz], [a[0] + nx, a[1] + w, a[2] + nz], col); return this; }
  rock(x, y, z, r, h, col, seed = 1) { const n = 6, pts = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283, k = .75 + ((Math.sin(seed * 7.3 + i * 2.7) + 1) / 2) * .5; pts.push([x + Math.cos(a) * r * k, z + Math.sin(a) * r * k]); } for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], m = .55; this.quad([b[0], y, b[1]], [a[0], y, a[1]], [x + (a[0] - x) * m, y + h * .7, z + (a[1] - z) * m], [x + (b[0] - x) * m, y + h * .7, z + (b[1] - z) * m], col); this.tri([x + (b[0] - x) * m, y + h * .7, z + (b[1] - z) * m], [x + (a[0] - x) * m, y + h * .7, z + (a[1] - z) * m], [x, y + h, z], col); } return this; }
  get empty() { return !this.p.length; }
  done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('mask', new THREE.Float32BufferAttribute(this.m, 1)); return g; }
}
// Lambert with vertex colours. Where mask is 1, an instance takes its own colour. If `veil` is given, the fog of war falls on it.
export function paint(opt = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: opt.side || THREE.FrontSide }); m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float mask; varying float vMask; varying vec3 vWp; varying vec3 vInst;').replace('#include <color_vertex>', `vColor = vec4( color, 1.0 ); vMask = mask; vInst = vec3(1.0);
#ifdef USE_INSTANCING_COLOR
 vInst = instanceColor.rgb;
#endif`).replace('#include <project_vertex>', `#include <project_vertex>
 vec4 wpp = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
 wpp = instanceMatrix * wpp;
#endif
 wpp = modelMatrix * wpp; vWp = wpp.xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vMask; varying vec3 vWp; varying vec3 vInst; ${opt.veil ? 'uniform sampler2D uVeil; uniform float uN;' : ''}`).replace('#include <color_fragment>', `diffuseColor.rgb *= vMask > 1.5 ? vColor.rgb * vInst : mix( vColor.rgb, vInst * (vColor.rgb * .6 + .4), vMask );`).replace('#include <opaque_fragment>', `${opt.veil ? 'vec4 vl = texture2D(uVeil, vWp.xz / uN); if (vl.b < .25) discard; outgoingLight = mix(mix(vec3(dot(outgoingLight, vec3(.3,.55,.15))), outgoingLight, .55) * .5, outgoingLight, smoothstep(.2,.8,vl.g));' : ''}\n#include <opaque_fragment>`); if (opt.veil) { s.uniforms.uVeil = opt.veil.tex; s.uniforms.uN = opt.veil.n; }
  }; m.customProgramCacheKey = () => 'paint' + (opt.veil ? 'v' : ''); return m;
}
export const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
