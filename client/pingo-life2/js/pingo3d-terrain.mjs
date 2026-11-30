// Mundo do Pingo 3D — o chão: relevo, cores por região e água animada.
// O mapa é o mesmo do jogo (quadradinhos); aqui cada vértice ganha altura e cor misturando os quadradinhos em volta.
import { THREE, noise2, fbm, hash } from './pingo3d-geo.mjs?v=20261127-casas';

export const CH = 32;           // quadradinhos por pedaço
export const WATER_Y = -.22;    // nível da água
const T = { G: 0, P: 1, W: 2, S: 3, TR: 4, R: 5, B: 6, F: 7, D: 8, M: 9, C: 10, Z: 11, U: 12, N: 13, I: 14, Y: 15, Q: 16, L: 17 };
const H = [0, -.03, -.72, -.05, 0, 0, 0, 0, 0, .5, .5, .03, .05, .06, -.08, -.14, .02, 0];
const BASE = ['#62b24d', '#dcc088', '#2f7ec2', '#f0dca0', '#62b24d', '#62b24d', '#2f7ec2', '#62b24d', '#3d8a45', '#8b90a4', '#80859a', '#d2c8b6', '#8f9d7b', '#f4f8ff', '#cfe8fb', '#5d6b41', '#e8b97a', '#8a5a3c'];
const GRASS = ['#62b24d', '#8fbf5a', '#62b24d', '#44904a', '#c9a86a', '#a9cfb0', '#6f7f45', '#7f8f6a', '#a9b83f', '#6cbf50', '#78c256', '#7bc45a'];   // grama de cada região
const DARK = ['#3d8a45', '#4a9a4a', '#3d8a45', '#2f7a3f', '#9c8a4a', '#8fb8a0', '#55663a', '#6a7a5a', '#8f9d38', '#4c9a48', '#58a04e', '#5aa650'];
const REG_BASE_TILE = [T.G, T.G, T.W, T.D, T.Q, T.N, T.Y, T.M, T.G, T.G, T.G, T.G];     // o chão "embaixo" de árvores e pedras em cada região
import { MW, MH, regionIdx } from '../shared/world.mjs?v=20261201-mares7c'; // tamanho do mundo vem do world.mjs (o mundo cresceu no lote 7)
const regIdx = (x, y) => regionIdx(x, y); // grade nova (lote 7): a conta antiga (×3) não vale mais
const SOFT = new Set([T.G, T.D, T.Q, T.N, T.Y, T.L, T.TR, T.R, T.F]);
const col = new THREE.Color();
const colCache = new Map();
const cc = (hex) => { let c = colCache.get(hex); if (!c) { col.set(hex); c = [col.r, col.g, col.b]; colCache.set(hex, c); } return c; };

export function createTerrain(world) {
  const g = world.g;
  // quadradinho "como chão": árvores, pedras e cercas ficam sobre o chão da região (ou do vizinho mais perto)
  function ground(x, y) {
    if (x < 0 || y < 0 || x >= MW || y >= MH) return T.G;
    const r = regIdx(x, y); if (!world.gen[r]) return REG_BASE_TILE[r] ?? T.G;
    const t = g[y * MW + x];
    if (t !== T.TR && t !== T.R && t !== T.F) return t;
    if (r === 0) return (x < 32 && y > 1) ? T.D : T.G;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= MW || Y >= MH) continue; const u = g[Y * MW + X]; if (u !== T.TR && u !== T.R && u !== T.F && u !== T.C && u !== T.W && u !== T.B) return u; }
    return REG_BASE_TILE[r];
  }
  const nearWater = (x, y) => { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (g[Math.max(0, Math.min(MH - 1, y + dy)) * MW + Math.max(0, Math.min(MW - 1, x + dx))] === T.W) return true; return false; };
  const tileH = (x, y) => { const t = ground(x, y); return t === T.B ? (nearWater(x, y) ? H[T.W] * .8 : 0) : H[t]; };
  const roll = (x, y) => { const r = regIdx(x, y); return r === 0 && x >= 32 && y >= 27 ? .03 : r === 2 ? .1 : .34; };

  // altura do vértice (canto entre quatro quadradinhos)
  const vcache = new Map();
  function vh(ix, iz) {
    const k = iz * 4096 + ix, c = vcache.get(k); if (c !== undefined) return c;
    let s = 0, soft = 0, mtn = 0, water = 0;
    for (const [dx, dy] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) { const x = ix + dx, y = iz + dy, t = ground(x, y); s += tileH(x, y); if (SOFT.has(t)) soft++; if (t === T.M || t === T.C) mtn++; if (t === T.W) water++; }
    let h = s / 4;
    if (mtn >= 2) h += (fbm(ix * .13, iz * .13, 5) - .45) * 1.15 * (mtn / 4) + (noise2(ix * .55, iz * .55, 9) - .5) * .22;
    else if (soft === 4) h += (fbm(ix * .07, iz * .07, 3) - .5) * roll(ix, iz) * 1.6 + (noise2(ix * .8, iz * .8, 4) - .5) * .05;
    else if (soft >= 2 && !water) h += (fbm(ix * .07, iz * .07, 3) - .5) * roll(ix, iz) * .6;
    vcache.set(k, h); return h;
  }
  // altura do chão em qualquer ponto (x, z em quadradinhos)
  function heightAt(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
    const a = vh(ix, iz), b = vh(ix + 1, iz), c = vh(ix, iz + 1), d = vh(ix + 1, iz + 1);
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
  }

  // cor do quadradinho
  function tileColor(x, y) {
    const t = ground(x, y), r = Math.max(0, regIdx(x, y));
    let hex = t === T.G ? GRASS[r] : t === T.D ? DARK[r] : BASE[t];
    const c = cc(hex), v = .93 + hash(x, y, 31) * .09 + (fbm(x * .09, y * .09, 8) - .5) * .16;
    let k = v;
    if (t === T.Z) k *= ((x + y) & 1) ? .96 : 1.03; else if (t === T.L) k *= (y & 1) ? .84 : 1.08; else if (t === T.M || t === T.C) k *= .85 + fbm(x * .22, y * .22, 6) * .4; else if (t === T.U) k *= ((x + y) % 3 === 0) ? .9 : 1.02;
    return [c[0] * k, c[1] * k, c[2] * k];
  }
  const tcache = new Map();
  const tcol = (x, y) => { const k = y * 4096 + x; let c = tcache.get(k); if (!c) { c = tileColor(x, y); tcache.set(k, c); } return c; };

  // ───── um pedaço do chão ─────
  const terrainMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  terrainMat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 gp = floor(vWP.xz * 4.0); float gn = fract(sin(dot(gp, vec2(12.9898, 78.233))) * 43758.5453);
        diffuseColor.rgb *= 0.93 + 0.14 * gn;`);
  };
  terrainMat.customProgramCacheKey = () => 'pingo3d-terrain';

  function buildChunk(cx, cy) {
    const x0 = cx * CH, y0 = cy * CH, N = CH + 1, pos = new Float32Array(N * N * 3), nor = new Float32Array(N * N * 3), colr = new Float32Array(N * N * 3), idx = [];
    let anyWater = false;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const ix = x0 + i, iz = y0 + j, o = (j * N + i) * 3, h = vh(ix, iz);
      pos[o] = ix; pos[o + 1] = h; pos[o + 2] = iz;
      const hx = vh(ix + 1, iz) - vh(ix - 1, iz), hz = vh(ix, iz + 1) - vh(ix, iz - 1), l = Math.hypot(hx, 2, hz);
      nor[o] = -hx / l; nor[o + 1] = 2 / l; nor[o + 2] = -hz / l;
      let r = 0, gg = 0, b = 0;
      for (const [dx, dy] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) { const c = tcol(Math.max(0, Math.min(MW - 1, ix + dx)), Math.max(0, Math.min(MH - 1, iz + dy))); r += c[0]; gg += c[1]; b += c[2]; }
      const lum = 1 + (h > .15 ? Math.min(.18, (h - .15) * .22) : 0);
      colr[o] = r / 4 * lum; colr[o + 1] = gg / 4 * lum; colr[o + 2] = b / 4 * lum;
    }
    for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) {
      const a = j * N + i, b = a + 1, c = a + N, d = c + 1; idx.push(a, c, b, b, c, d);
      if (!anyWater) { const t = ground(x0 + i, y0 + j); if (t === T.W || t === T.B) anyWater = true; }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(colr, 3)); geo.setIndex(idx);
    geo.computeBoundingSphere(); geo.computeBoundingBox();
    const mesh = new THREE.Mesh(geo, terrainMat); mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
    return { mesh, water: anyWater ? buildWater(x0, y0) : null };
  }

  // água: placas planas onde há água por perto; a profundidade (da altura do chão abaixo) vira espuma e cor
  function buildWater(x0, y0) {
    const pos = [], dep = [], idx = []; let n = 0;
    for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) {
      const x = x0 + i, y = y0 + j; let w = false;
      for (let dy = -1; dy <= 1 && !w; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= MW || Y >= MH) continue; const t = g[Y * MW + X]; if ((t === T.W || t === T.B) && world.gen[regIdx(X, Y)]) { w = true; break; } }
      if (!w) continue;
      for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { pos.push(x + dx, WATER_Y, y + dz); dep.push(Math.max(0, Math.min(1, (WATER_Y - vh(x + dx, y + dz)) / .5))); }
      idx.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); n += 4;
    }
    if (!n) return null;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('aDepth', new THREE.Float32BufferAttribute(dep, 1)); geo.setIndex(idx); geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, water.mat); mesh.renderOrder = 1; mesh.matrixAutoUpdate = false; return mesh;
  }
  const water = createWaterMaterial();
  return { CH, vh, heightAt, ground, buildChunk, water, regIdx, tileColor: tcol, terrainMat };
}

function createWaterMaterial() {
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(.4, .8, .3) }, uSunCol: { value: new THREE.Color('#fff3d0') }, uSky: { value: new THREE.Color('#bfe3ff') },
    uShallow: { value: new THREE.Color('#5fd0e8') }, uDeep: { value: new THREE.Color('#1c63b8') }, uStrength: { value: 1 }, uFoam: { value: new THREE.Color('#f4fcff') }, uIce: { value: 0 },
  }]);
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, fog: true,
    vertexShader: `
      attribute float aDepth; varying float vD; varying vec3 vW; uniform float uTime;
      #include <fog_pars_vertex>
      void main() {
        vec3 p = position; float w = sin(p.x * 1.3 + uTime * 1.2) * 0.018 + sin(p.z * 1.7 - uTime * 0.9) * 0.014 + sin((p.x + p.z) * 2.3 + uTime * 1.9) * 0.008;
        p.y += w * (0.35 + aDepth); vD = aDepth; vW = p;
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float uTime, uStrength, uIce; uniform vec3 uSunDir, uSunCol, uSky, uShallow, uDeep, uFoam; varying float vD; varying vec3 vW;
      #include <fog_pars_fragment>
      void main() {
        vec3 V = normalize(cameraPosition - vW);
        float a = uTime * 0.8;
        vec2 q = vW.xz;
        vec3 N = normalize(vec3(
          sin(q.x * 2.1 + a * 1.3) * 0.05 + sin(q.y * 3.7 - a * 2.0 + q.x) * 0.035 + sin((q.x - q.y) * 5.0 + a * 3.1) * 0.015,
          1.0,
          sin(q.y * 2.4 - a * 1.1) * 0.05 + sin(q.x * 3.3 + a * 1.7 + q.y) * 0.035 + sin((q.x + q.y) * 4.6 - a * 2.7) * 0.015));
        float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);
        vec3 base = mix(uShallow, uDeep, smoothstep(0.0, 1.0, vD));
        float diff = clamp(dot(N, normalize(uSunDir)) * 0.5 + 0.55, 0.0, 1.0);
        vec3 col = base * (0.55 + 0.6 * diff * uStrength) ;
        col = mix(col, uSky, fres * 0.55);
        vec3 H = normalize(normalize(uSunDir) + V); float sp = pow(max(dot(N, H), 0.0), 90.0) * uStrength;
        col += uSunCol * sp * 1.4;
        float foam = smoothstep(0.34, 0.0, vD) * (0.55 + 0.45 * sin(vW.x * 6.0 + vW.z * 5.0 + uTime * 2.2));
        foam += smoothstep(0.05, 0.0, vD) * 0.6;
        col = mix(col, uFoam, clamp(foam, 0.0, 1.0) * 0.8);
        col = mix(col, vec3(0.80, 0.92, 1.0), uIce);
        float alpha = clamp(mix(0.45, 0.93, smoothstep(0.0, 0.7, vD)) + foam * 0.3, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  return { mat, uniforms };
}
export { T as TILE };
