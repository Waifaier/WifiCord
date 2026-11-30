// Mundo do Pingo 3D — pequenas ferramentas para montar modelos "low-poly" por código.
// Cada modelo é uma única geometria com cor em cada vértice (um desenho só por tipo de objeto).
import * as THREE from './vendor/three.module.min.js?v=20261126-3d';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const cache = new Map();
const unit = (key, make) => { let g = cache.get(key); if (!g) { g = make(); g = g.index ? g.toNonIndexed() : g; cache.set(key, g); } return g; };
const U = {
  box: () => unit('box', () => new THREE.BoxGeometry(1, 1, 1)),
  cyl: (ratio, seg) => unit(`cyl${ratio}|${seg}`, () => new THREE.CylinderGeometry(.5 * ratio, .5, 1, seg, 1)),
  ico: d => unit('ico' + d, () => new THREE.IcosahedronGeometry(.5, d)),
  sph: seg => unit('sph' + seg, () => new THREE.SphereGeometry(.5, seg, Math.max(3, seg >> 1))),
  octa: () => unit('octa', () => new THREE.OctahedronGeometry(.5, 0)),
  plane: () => unit('plane', () => new THREE.PlaneGeometry(1, 1)),
  tetra: () => unit('tetra', () => new THREE.TetrahedronGeometry(.5, 0)),
};

// "g" = [escuro embaixo, claro em cima]: dá volume sem precisar de luz extra (oclusão falsa)
export class GB {
  constructor() { this.pos = []; this.nor = []; this.col = []; }
  put(geo, x, y, z, col, o = {}) {
    const p = geo.attributes.position.array, n = geo.attributes.normal.array, cnt = p.count ?? p.length / 3;
    _e.set(o.rx || 0, o.ry || 0, o.rz || 0); _q.setFromEuler(_e); _v.set(x, y, z); _s.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1); _m.compose(_v, _q, _s);
    const nm = new THREE.Matrix3().getNormalMatrix(_m), g0 = o.g ? o.g[0] : 1, g1 = o.g ? o.g[1] : 1, base = new THREE.Color(col);
    const jit = o.j || 0; const jr = jit ? 1 + (Math.random() - .5) * jit : 1;
    const t = new THREE.Vector3(), nn = new THREE.Vector3();
    for (let i = 0; i < cnt; i++) {
      t.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); const ly = t.y + .5; t.applyMatrix4(_m);
      nn.set(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]).applyMatrix3(nm).normalize();
      this.pos.push(t.x, t.y, t.z); this.nor.push(nn.x, nn.y, nn.z);
      const k = (g0 + (g1 - g0) * Math.min(1, Math.max(0, ly))) * jr;
      this.col.push(base.r * k, base.g * k, base.b * k);
    }
    return this;
  }
  box(w, h, d, x, y, z, col, o) { return this.put(U.box(), x, y, z, col, { ...o, sx: w, sy: h, sz: d }); }
  // cilindro em pé: base em y, altura h; rt/rb = raio do topo e da base
  cyl(rb, rt, h, x, y, z, col, seg = 7, o) { return this.put(U.cyl(rb ? rt / rb : 0, seg), x, y + h / 2, z, col, { ...o, sx: rb * 2, sy: h, sz: rb * 2 }); }
  cone(r, h, x, y, z, col, seg = 7, o) { return this.put(U.cyl(0, seg), x, y + h / 2, z, col, { ...o, sx: r * 2, sy: h, sz: r * 2 }); }
  ico(rx, ry, rz, x, y, z, col, d = 0, o) { return this.put(U.ico(d), x, y, z, col, { ...o, sx: rx * 2, sy: ry * 2, sz: rz * 2 }); }
  sph(rx, ry, rz, x, y, z, col, seg = 10, o) { return this.put(U.sph(seg), x, y, z, col, { ...o, sx: rx * 2, sy: ry * 2, sz: rz * 2 }); }
  octa(rx, ry, rz, x, y, z, col, o) { return this.put(U.octa(), x, y, z, col, { ...o, sx: rx * 2, sy: ry * 2, sz: rz * 2 }); }
  // telhado de duas águas: largura w (x), profundidade d (z), altura h, base em y
  gable(w, d, h, x, y, z, col, o = {}) {
    const hw = w / 2, hd = d / 2, ov = o.ov ?? 0;
    const A = [-hw - ov, 0, hd + ov], B = [hw + ov, 0, hd + ov], C = [hw + ov, 0, -hd - ov], D = [-hw - ov, 0, -hd - ov], R1 = [0, h, hd], R2 = [0, h, -hd];
    const tris = [[A, B, R1], [C, D, R2], [B, C, R2, R1], [D, A, R1, R2]];
    const c = new THREE.Color(col), dark = o.dark ?? .8;
    const push = (pts, k) => {
      const q = pts.length === 3 ? [pts] : [[pts[0], pts[1], pts[2]], [pts[0], pts[2], pts[3]]];
      for (const tr of q) {
        const a = new THREE.Vector3(...tr[0]), b = new THREE.Vector3(...tr[1]), cc = new THREE.Vector3(...tr[2]), nn = b.clone().sub(a).cross(cc.clone().sub(a)).normalize();
        for (const v of tr) { this.pos.push(v[0] + x, v[1] + y, v[2] + z); this.nor.push(nn.x, nn.y, nn.z); const hk = .88 + .24 * (v[1] / h); this.col.push(c.r * k * hk, c.g * k * hk, c.b * k * hk); }
      }
    };
    push(tris[2], 1); push(tris[3], .92);
    // empenas (triângulos laterais) mais escuras
    push([A, B, R1].map(v => v), dark); push([C, D, R2], dark);
    return this;
  }
  // pirâmide quadrada
  pyramid(w, d, h, x, y, z, col, seg = 4, o) { return this.cone(Math.max(w, d) / 2 / Math.SQRT1_2 * .999, h, x, y, z, col, seg, { ...o, ry: Math.PI / 4, sx: w / Math.max(w, d), sz: d / Math.max(w, d) }); }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}

// junta várias geometrias já montadas (com posição/normal/cor) em uma só
export function mergeGeos(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  for (const g of list) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere(); out.computeBoundingBox(); return out;
}

// ruído de valor suave (para relevo e manchas de cor)
const hash2 = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const hash = hash2;
export function noise2(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const fbm = (x, y, s = 0) => noise2(x, y, s) * .6 + noise2(x * 2.1, y * 2.1, s + 7) * .3 + noise2(x * 4.3, y * 4.3, s + 13) * .1;
export const mixHex = (a, b, t) => { const A = new THREE.Color(a), B = new THREE.Color(b); return A.lerp(B, t); };
export { THREE };
