// Mundo do Pingo em 3D de verdade (digite "pingo3d" no mundo; "pingo2d" volta ao normal).
// Aqui fica o "palco": câmera, céu, sol e lua, clima, chão em pedaços, casas, gente, pesca. O jogo de verdade (regras, servidor,
// colisão, toques) continua sendo o mesmo — este arquivo só desenha o que o jogo já sabe e diz onde a pessoa tocou.
import { THREE, GB, hash } from './pingo3d-geo.mjs?v=20261127-casas';
import { createTerrain, CH, WATER_Y } from './pingo3d-terrain.mjs?v=20261127-casas';
import { createObjects, glowMat } from './pingo3d-objects.mjs?v=20261127-casas';
import { createPingo } from './pingo3d-pingo.mjs?v=20261127-casas';
import { ANI, ANI_SPAWNS, NPCS, NPC_LOOK, MW, MH, REGIONS, regionIdx, T, PLOTS } from '../shared/world.mjs?v=20261213-veiculo2';

const C = h => new THREE.Color(h);
const lerp = (a, b, t) => a + (b - a) * t, clamp = (n, a, b) => Math.max(a, Math.min(b, n)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

// cores do céu pelas horas do dia: [hora, topo, horizonte, sol]
const SKY = [
  [0, '#060a20', '#141f45', '#8aa0ff'], [4.6, '#0a1130', '#1e2a58', '#8aa0ff'], [5.8, '#3c4a96', '#f0987a', '#ffb070'], [7, '#4f86da', '#ffd0a0', '#ffd8a0'], [9, '#3f8fe6', '#c4e4ff', '#fff0d0'],
  [13, '#2f86ec', '#cfe9ff', '#fff6e4'], [16.5, '#3f8de0', '#d2e6fb', '#ffecc8'], [18, '#4c5ab0', '#ffa468', '#ffb070'], [19.2, '#2a2f78', '#d0709a', '#ff8a6a'], [20.6, '#0c1236', '#26305f', '#8aa0ff'], [24, '#060a20', '#141f45', '#8aa0ff'],
];

function sky3(h) { for (let i = 0; i < SKY.length - 1; i++) { const a = SKY[i], b = SKY[i + 1]; if (h >= a[0] && h <= b[0]) { const t = smooth(0, 1, (h - a[0]) / (b[0] - a[0])); return [C(a[1]).lerp(C(b[1]), t), C(a[2]).lerp(C(b[2]), t), C(a[3]).lerp(C(b[3]), t)]; } } return [C(SKY[0][1]), C(SKY[0][2]), C(SKY[0][3])]; }
const WX = { limpo: { cloud: .38, sun: 1, fogN: 46, fogF: 120, grey: 0 }, nublado: { cloud: .72, sun: .5, fogN: 38, fogF: 102, grey: .45 }, chuva: { cloud: 1, sun: .3, fogN: 22, fogF: 74, grey: .7 }, neblina: { cloud: .8, sun: .35, fogN: 3, fogF: 34, grey: .8 } };
const ATM = { 2: ['#cfeaff', .1, 1], 3: ['#2e5a3a', .1, .85], 4: ['#f3d8a8', .22, .9], 5: ['#e4efff', .3, .85], 6: ['#9db288', .34, .55], 7: ['#8890a8', .1, .9] };

const SKY_V = `varying vec3 vDir; void main(){ vDir = position; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w * 0.9999; }`;
const SKY_F = `
  uniform vec3 uTop, uHor, uSunDir, uSunCol, uMoonDir, uCloudCol; uniform float uTime, uStars, uCloud, uDay; varying vec3 vDir;
  float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float h31(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ float a = 0.5, s = 0.0; for(int i=0;i<5;i++){ s += a*vn(p); p = p*2.03 + 7.1; a *= 0.5; } return s; }
  void main(){
    vec3 d = normalize(vDir); float hgt = clamp(d.y, 0.0, 1.0);
    vec3 col = mix(uHor, uTop, pow(hgt, 0.5));
    col = mix(uHor * 0.9, col, smoothstep(-0.12, 0.08, d.y));
    float sd = max(dot(d, normalize(uSunDir)), 0.0);
    col += uSunCol * (pow(sd, 700.0) * 4.0 + pow(sd, 18.0) * 0.28 + pow(sd, 3.0) * 0.06) * smoothstep(-0.08, 0.1, uSunDir.y);
    float md = max(dot(d, normalize(uMoonDir)), 0.0);
    col += vec3(0.9, 0.94, 1.0) * smoothstep(0.9988, 0.9993, md) * uStars + vec3(0.18, 0.24, 0.45) * pow(md, 80.0) * uStars * 0.6;
    vec3 sp = d * 160.0; vec3 id = floor(sp); float r = h31(id); vec3 f = fract(sp) - 0.5;
    float st = step(0.9935, r) * smoothstep(0.5, 0.0, length(f)) * smoothstep(0.02, 0.3, d.y) * uStars * (0.6 + 0.4 * sin(uTime * 2.0 + r * 80.0));
    col += vec3(1.0, 0.97, 0.9) * st;
    if (d.y > 0.0) {
      vec2 uv = d.xz / (d.y + 0.22) * 1.25 + vec2(uTime * 0.012, uTime * 0.005);
      float c = fbm(uv * 1.1), c2 = fbm(uv * 2.6 + 3.0);
      float cover = smoothstep(1.0 - uCloud, 1.0 - uCloud + 0.22, c * 0.78 + c2 * 0.3);
      float lit = clamp(0.62 + 0.55 * (c - c2) + 0.25 * dot(normalize(uSunDir), vec3(0.0,1.0,0.0)), 0.0, 1.2);
      vec3 cc = uCloudCol * lit; cc = mix(cc, uHor * 1.15, 0.12) + uSunCol * pow(sd, 6.0) * 0.35 * cover;
      col = mix(col, cc, cover * smoothstep(0.0, 0.16, d.y) * 0.94);
    }
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

export function createScene3D({ root, world, fx = () => 1 }) {
  const canvas = document.createElement('canvas'); canvas.className = 'w-cv w-gl'; canvas.setAttribute('aria-hidden', 'true'); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); root.dispatchEvent(new CustomEvent('pingo3d-lost')); }); root.insertBefore(canvas, root.firstChild);
  const q = fx(), renderer = new THREE.WebGLRenderer({ canvas, antialias: q >= .6, powerPreference: 'high-performance', alpha: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const shadowsOn = q >= .4; renderer.shadowMap.enabled = shadowsOn; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(46, 1, .3, 230); scene.fog = new THREE.Fog('#cfe9ff', 40, 120);
  let terrain = createTerrain(world); const objs = createObjects(world, () => terrain, { lite: q < .8 });
  const chunksG = new THREE.Group(), dynG = new THREE.Group(), housesG = new THREE.Group(); scene.add(chunksG, dynG, housesG, objs.nodeGroup);

  /* ───── céu e luz ───── */
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, vertexShader: SKY_V, fragmentShader: SKY_F, uniforms: { uTop: { value: C('#3f8fe6') }, uHor: { value: C('#c4e4ff') }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: C('#fff0d0') }, uMoonDir: { value: new THREE.Vector3(0, -1, 0) }, uCloudCol: { value: C('#ffffff') }, uTime: { value: 0 }, uStars: { value: 0 }, uCloud: { value: .4 }, uDay: { value: 1 } } });
  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(190, 32, 20), skyMat); skyMesh.renderOrder = -10; skyMesh.frustumCulled = false; scene.add(skyMesh);
  const hemi = new THREE.HemisphereLight('#bfe0ff', '#6a8a50', 1), sun = new THREE.DirectionalLight('#fff2d8', 2); sun.castShadow = shadowsOn; sun.target = new THREE.Object3D(); scene.add(hemi, sun, sun.target);
  { const s = sun.shadow, R = 26; s.mapSize.set(q >= .8 ? 2048 : 1024, q >= .8 ? 2048 : 1024); Object.assign(s.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 140 }); s.bias = -.0005; s.normalBias = .05; s.radius = 2.5; s.camera.updateProjectionMatrix(); }

  /* ───── clima: chuva, neve, vagalumes ───── */
  const wxU = { uTime: { value: 0 }, uC: { value: new THREE.Vector3() }, uSpeed: { value: 22 }, uOp: { value: 0 }, uWind: { value: new THREE.Vector2(3, 1) }, uCol: { value: C('#b7d4ff') } };
  const rain = (() => {
    const N = 2200, pos = new Float32Array(N * 6), end = new Float32Array(N * 2); for (let i = 0; i < N; i++) { const x = Math.random() * 44, y = Math.random() * 28, z = Math.random() * 44; for (let k = 0; k < 2; k++) { pos.set([x, y, z], (i * 2 + k) * 3); end[i * 2 + k] = k; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    const m = new THREE.ShaderMaterial({ uniforms: wxU, transparent: true, depthWrite: false, fog: false, vertexShader: `attribute float aEnd; uniform float uTime, uSpeed; uniform vec3 uC; uniform vec2 uWind; void main(){ vec3 box = vec3(44.,28.,44.); vec3 v = vec3(uWind.x, -uSpeed, uWind.y); vec3 p = position + v * uTime; p = mod(p - uC + box*.5, box) - box*.5 + uC; p -= normalize(v) * aEnd * 0.9; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`, fragmentShader: `uniform float uOp; uniform vec3 uCol; void main(){ gl_FragColor = vec4(uCol, uOp * 0.55); }` });
    const l = new THREE.LineSegments(g, m); l.frustumCulled = false; l.visible = false; l.renderOrder = 8; scene.add(l); return l;
  })();
  const snow = (() => {
    const N = 1400, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) pos.set([Math.random() * 44, Math.random() * 28, Math.random() * 44], i * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.ShaderMaterial({ uniforms: wxU, transparent: true, depthWrite: false, fog: false, vertexShader: `uniform float uTime; uniform vec3 uC; void main(){ vec3 box = vec3(44.,28.,44.); vec3 p = position + vec3(sin(uTime*.7+position.y)*1.2, -2.2*uTime, cos(uTime*.5+position.x)*1.2); p = mod(p - uC + box*.5, box) - box*.5 + uC; vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(110.0 / -mv.z, 1.5, 7.0); }`, fragmentShader: `uniform float uOp; void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(1.0, 1.0, 1.0, uOp * smoothstep(.5, .2, d)); }` });
    const p = new THREE.Points(g, m); p.frustumCulled = false; p.visible = false; p.renderOrder = 8; scene.add(p); return p;
  })();
  const flies = (() => {
    const N = 80, pos = new Float32Array(N * 3), ph = []; for (let i = 0; i < N; i++) ph.push({ x: (Math.random() - .5) * 52, z: (Math.random() - .5) * 52, a: Math.random() * 6.28, s: .3 + Math.random() * .6 });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.ShaderMaterial({ uniforms: { uOp: { value: 0 }, uTime: wxU.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, vertexShader: `uniform float uTime; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((0.6 + 0.4 * sin(uTime * 3.0 + position.x * 7.0)) * 70.0 / -mv.z, 1.0, 9.0); }`, fragmentShader: `uniform float uOp; void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(1.0, .92, .45, uOp * smoothstep(.5, .0, d)); }` });
    const p = new THREE.Points(g, m); p.frustumCulled = false; p.visible = false; p.renderOrder = 9; scene.add(p); return { p, pos, ph, m };
  })();

  /* ───── câmera ───── */
  const cam = { yaw: 0, pitch: .6, dist: 9.5, tx: 0, ty: 0, tz: 0, init: false };
  const DIST = [3.2, 26], PITCH = [.18, 1.28];
  const reset = () => { cam.pitch = .6; cam.dist = 9.5; };
  const orbit = (dyaw, dpitch) => { cam.yaw += dyaw; cam.pitch = clamp(cam.pitch + dpitch, PITCH[0], PITCH[1]); };
  const zoom = f => { cam.dist = clamp(cam.dist * f, DIST[0], DIST[1]); };
  const fwd = () => [-Math.sin(cam.yaw), -Math.cos(cam.yaw)];

  /* ───── pedaços do chão ───── */
  const chunks = new Map(); let genSig = '', lastBuild = 0;
  const disposeChunk = c => { c.group.removeFromParent(); c.group.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); };
  const regOf = (cx, cy) => regionIdx(cx * CH, cy * CH);
  function pumpChunks(px, pz, dt) {
    const sig = world.gen.join(''); if (sig !== genSig) { if (genSig) { terrain = createTerrain(world); for (const c of chunks.values()) c.stale = true; for (const h of houseMap.values()) { housesG.remove(h.group); h.group.userData.dispose?.(); } houseMap.clear(); } genSig = sig; }
    const R = q >= .8 ? 62 : q >= .4 ? 50 : 40, want = []; const cx0 = Math.floor((px - R) / CH), cx1 = Math.floor((px + R) / CH), cy0 = Math.floor((pz - R) / CH), cy1 = Math.floor((pz + R) / CH);
    for (let cy = Math.max(0, cy0); cy <= Math.min(MH / CH - 1, cy1); cy++) for (let cx = Math.max(0, cx0); cx <= Math.min(MW / CH - 1, cx1); cx++) {
      const nx = clamp(px, cx * CH, cx * CH + CH), nz = clamp(pz, cy * CH, cy * CH + CH), d = Math.hypot(nx - px, nz - pz); if (d > R || !world.gen[regOf(cx, cy)]) continue;
      const k = cx + ',' + cy, c = chunks.get(k); if (!c || c.stale) want.push({ cx, cy, k, d });
    }
    for (const [k, c] of chunks) { const nx = clamp(px, c.cx * CH, c.cx * CH + CH), nz = clamp(pz, c.cy * CH, c.cy * CH + CH); if (Math.hypot(nx - px, nz - pz) > R + 26) { disposeChunk(c); chunks.delete(k); } }
    want.sort((a, b) => a.d - b.d); const n = want.length ? (q >= .8 || !chunks.size ? 2 : 1) : 0;
    for (let i = 0; i < Math.min(n, want.length); i++) {
      const w = want[i], old = chunks.get(w.k); if (old) disposeChunk(old);
      const g = new THREE.Group(), t = terrain.buildChunk(w.cx, w.cy); g.add(t.mesh); if (t.water) g.add(t.water); for (const m of objs.buildStatic(w.cx, w.cy)) g.add(m);
      chunksG.add(g); chunks.set(w.k, { cx: w.cx, cy: w.cy, group: g, stale: false });
    }
    void dt;
  }
  const standY = (x, z) => (world.g[Math.min(MH - 1, Math.max(0, Math.floor(z))) * MW + Math.min(MW - 1, Math.max(0, Math.floor(x)))] === T.B ? .07 : terrain.heightAt(x, z));

  /* ───── casas ───── */
  const houseMap = new Map(); let houseAt = 0;
  function syncHouses(list, px, pz, now) {
    if (now - houseAt > .6) {
      houseAt = now; const seen = new Set();
      for (const h of list) {
        const id = h.plot; seen.add(id); const bx = 34 + (id % 6) * 12 + 6, bz = 30 + 6; void bz;
        const near = Math.hypot(PLOT_C(h.plot)[0] - px, PLOT_C(h.plot)[1] - pz) < 78; if (!near || !world.gen[regionIdx(PLOT_C(h.plot)[0], PLOT_C(h.plot)[1])]) continue;
        const sig = `${h.plot}|${h.level}|${JSON.stringify(h.facade)}|${h.name}`, cur = houseMap.get(id); if (cur && cur.sig === sig) continue;
        if (cur) { housesG.remove(cur.group); cur.group.userData.dispose?.(); }
        const group = objs.buildHouse(h); housesG.add(group); houseMap.set(id, { sig, group }); void bx;
      }
      for (const [id, h] of houseMap) if (!seen.has(id) || Math.hypot(PLOT_C(id)[0] - px, PLOT_C(id)[1] - pz) > 96) { housesG.remove(h.group); h.group.userData.dispose?.(); houseMap.delete(id); }
    }
    for (const h of houseMap.values()) objs.animHouse(h.group, now);
  }
  const PLOT_C = id => { const p = PLOTSC[id]; return p; };
  const PLOTSC = PLOTS.map(p => [p.x + 15, p.y + 12]);

  /* ───── gente ───── */
  const pl = new Map(), npcs = new Map(), chestM = new Map(), flagM = new Map(), fishM = new Map();
  const starsBob = [];
  function updatePlayers(list, now, dt) {
    const seen = new Set();
    for (const p of list) {
      seen.add(p.id); let e = pl.get(p.id);
      if (!e) { e = { pg: createPingo(), yaw: cam.yaw, lx: p.x, ly: p.y, y: 0, idle: 0, seed: hash(p.id | 0, 5, 5) * 40 }; e.y = standY(p.x / 16, p.y / 16); dynG.add(e.pg.root); pl.set(p.id, e); }
      const tx = p.x / 16, tz = p.y / 16, dxm = p.x - e.lx, dym = p.y - e.ly, mv = Math.hypot(dxm, dym); e.lx = p.x; e.ly = p.y;
      const em = p.emo, kind = em ? em.kind : '', et = em ? now - em.t0 : 99;
      e.pg.setLook(p.look, { mood: p.mood || 'calm', blink: ((now + e.seed) % 3.6) < .11 });
      if (mv > .12) { e.idle = 0; e.yaw += angDiff(e.yaw, Math.atan2(dxm, dym)) * Math.min(1, dt * 11); } else { e.idle += dt; if (e.idle > .5) e.yaw += angDiff(e.yaw, cam.yaw) * Math.min(1, dt * 3.5); }
      const gy = standY(tx, tz); e.y += (gy - e.y) * Math.min(1, dt * 16); const r = e.pg;
      let hop = 0, sq = 1, lean = 0, spin = 0, wob = 0;
      if (p.moving) { const s = Math.abs(Math.sin(p.phase * .55)); hop = s * .2; sq = 1 + (.5 - s) * .1; lean = .13; }
      else { sq = 1 + Math.sin(now * 2.1 + e.seed) * .012; }
      if (em && et < 2.4) {
        if (kind === 'dancar') { hop = Math.abs(Math.sin(now * 9)) * .26; spin = now * 5; lean = Math.sin(now * 9) * .12; wob = Math.sin(now * 9) * .12; }
        else if (kind === 'risada' || kind === 'feliz' || kind === 'festa' || kind === 'ola') hop = Math.abs(Math.sin(et * 11)) * .22 * (1 - et / 2.6);
        else if (kind === 'bravo') wob = Math.sin(et * 38) * .09;
        else if (kind === 'chorar') { wob = Math.sin(et * 20) * .05; sq = .96; }
        else if (kind === 'sono') { sq = 1 + Math.sin(now * 2.2) * .04; lean = .12; }
        else if (kind === 'surpreso') hop = Math.max(0, .3 - et * .6) * Math.abs(Math.cos(et * 12));
      }
      r.root.position.set(tx, e.y, tz); r.root.rotation.y = e.yaw + spin; r.tilt.rotation.x = lean; r.tilt.rotation.z = wob; r.body.position.y = hop; r.body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
      r.shadow.scale.setScalar(1 - hop * 1.2); r.shadow.material.opacity = 1 - hop * 1.5; r.shadow.rotation.z = -r.root.rotation.y;
      p.hop3 = hop;
    }
    for (const [id, e] of pl) if (!seen.has(id)) { e.pg.dispose(); pl.delete(id); }
  }
  function updateNpcs(me, now, dt, nowMap) {
    for (const n0 of NPCS) {
      const st = nowMap?.get(n0.id), n = st ? { ...n0, x: st.x, y: st.y } : n0;
      let e = npcs.get(n.id); if (!e) { const pg = createPingo(), look = NPC_LOOK[n.id] || NPC_LOOK.bolota; pg.setLook({ skin: look.skin, appearance: look.appearance, wear: look.wear }, { mood: 'joy' }); dynG.add(pg.root); const st = new THREE.Mesh(objs.starGeo, objs.starMat); dynG.add(st); e = { pg, st, yaw: 0 }; npcs.set(n.id, e); }
      const x = n.x + .5, z = n.y + .94, dx = me.x / 16 - x, dz = me.y / 16 - z, near = Math.hypot(dx, dz) < 7;
      e.yaw += angDiff(e.yaw, near ? Math.atan2(dx, dz) : (n.id === 'linus' ? -.6 : .35)) * Math.min(1, dt * 4);
      const hid = !!st?.hidden; e.pg.root.visible = !hid; e.st.visible = !hid; const mv = st?.moving, face = mv ? (st.f > 0 ? 1.57 : -1.57) : null; if (face != null) e.yaw += angDiff(e.yaw, face) * Math.min(1, dt * 6);
      const y = standY(x, z), b = Math.abs(Math.sin(now * (mv ? 9 : 2) + n.x)) * (mv ? .09 : .05); e.pg.root.position.set(x, y, z); e.pg.root.rotation.y = e.yaw; e.pg.body.position.y = b;
      e.st.position.set(x, y + 2.35 + Math.sin(now * 2.4) * .1, z); e.st.rotation.y = now * 1.6;
    }
  }
  const aniM = new Map();
  function updateAnimals(map, now, dt) {
    if (!map) return;
    for (const [id, e] of aniM) if (!map.has(id)) { dynG.remove(e.m); aniM.delete(id); }
    for (const [id, st] of map) {
      const def = ANI[ANI_SPAWNS[id].sp]; let e = aniM.get(id);
      if (!e) { const m = new THREE.Mesh(objs.animalGeo(def), objMatShared); m.castShadow = true; dynG.add(m); e = { m, yaw: st.f > 0 ? 1.57 : -1.57 }; aniM.set(id, e); }
      const x = st.x + .5, z = st.y + .5, air = (def.sh === 'bug' || def.sh === 'bat' || (def.sh === 'bird' && def.day)) ? .55 + Math.sin(now * 3 + id) * .12 : 0;
      e.yaw += angDiff(e.yaw, st.f > 0 ? 1.57 : -1.57) * Math.min(1, dt * 6); e.m.position.set(x, standY(x, z) + air + Math.abs(Math.sin(now * (st.run ? 14 : 6) + id)) * (air ? 0 : .03), z); e.m.rotation.y = e.yaw;
    }
  }
  function updateChests(me, daily, now) {
    const mx = me.x / 16, mz = me.y / 16;
    for (const c of world.chests) {
      if (!world.gen[regionIdx(c.x, c.y)]) continue; const near = Math.hypot(c.x - mx, c.y - mz) < 70; let e = chestM.get(c.id);
      if (!near) { if (e) { e.m.visible = false; e.s.visible = false; } continue; }
      const open = daily.includes(c.id);
      if (!e) { const m = new THREE.Mesh(objs.chestGeo(open), objMat()); m.castShadow = true; m.position.set(c.x + .5, standY(c.x + .5, c.y + .5) - .02, c.y + .5); const s = new THREE.Mesh(objs.starGeo, objs.starMat); dynG.add(m, s); e = { m, s, open }; chestM.set(c.id, e); }
      e.m.visible = true; if (e.open !== open) { e.open = open; e.m.geometry = objs.chestGeo(open); }
      e.s.visible = !open; e.s.position.set(c.x + .5, standY(c.x + .5, c.y + .5) + 1.25 + Math.sin(now * 2.6 + c.x) * .12, c.y + .5); e.s.rotation.y = now * 1.8;
    }
  }
  const objMatShared = new THREE.MeshLambertMaterial({ vertexColors: true }); const objMat = () => objMatShared;
  function updateFlags(list, now) {
    const seen = new Set();
    for (const f of list) {
      const k = f.x + ',' + f.y + f.col; seen.add(k); let m = flagM.get(k); if (!m) { m = new THREE.Mesh(objs.flagG(f.col), objMat()); m.castShadow = true; dynG.add(m); flagM.set(k, m); }
      m.position.set(f.x + .5, standY(f.x + .5, f.y + .5) - .02, f.y + .5); m.rotation.y = Math.sin(now * 1.5 + f.x) * .15;
    }
    for (const [k, m] of flagM) if (!seen.has(k)) { m.removeFromParent(); m.geometry = null; flagM.delete(k); }
  }
  const boatGeo = (() => { const g = new THREE.SphereGeometry(.09, 8, 6); return g; })();
  function updateFish(list, now) {
    const seen = new Set();
    for (const f of list) {
      seen.add(f.id); let e = fishM.get(f.id);
      if (!e) { const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]); const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xf4f4ff, transparent: true, opacity: .85 })), bob = new THREE.Group(), top = new THREE.Mesh(boatGeo, new THREE.MeshBasicMaterial({ color: 0xe8505b })), bot = new THREE.Mesh(boatGeo, new THREE.MeshBasicMaterial({ color: 0xffffff })); bot.position.y = -.1; bob.add(top, bot); line.frustumCulled = false; dynG.add(line, bob); e = { line, bob }; fishM.set(f.id, e); }
      const ph = f.fx.phase, bx = f.fx.bx / 16, bz = f.fx.by / 16, bite = ph === 'bite', fight = ph === 'fight', sy = bite ? Math.sin(now * 30) * .09 - .07 : fight ? Math.sin(now * 14) * .08 : Math.sin(now * 2 + bx) * .02, wy = WATER_Y + .05 + sy;
      const hx = f.x / 16 + (f.dir || 1) * .55, hy = f.gy + 1.35, hz = f.y / 16; e.bob.position.set(bx + (fight ? Math.sin(now * 9) * .25 : 0), wy, bz + (fight ? Math.cos(now * 8) * .25 : 0));
      const a = e.line.geometry.attributes.position; a.setXYZ(0, hx, hy, hz); a.setXYZ(1, e.bob.position.x, e.bob.position.y + .04, e.bob.position.z); a.needsUpdate = true; e.line.geometry.computeBoundingSphere(); e.line.visible = e.bob.visible = true;
    }
    for (const [id, e] of fishM) if (!seen.has(id)) { e.line.removeFromParent(); e.bob.removeFromParent(); e.line.geometry.dispose(); fishM.delete(id); }
  }

  /* ───── a cada quadro ───── */
  const env = { hour: 12, clima: 'limpo', storm: null }, tmp = new THREE.Vector3(), skyHor = new THREE.Color(), skyTop = new THREE.Color(), atmK = { k: 0, c: C('#ffffff'), nf: 1 };
  let nodeAt = 0, lastTile = '', flash = 0, flashAt = 0;
  function render(dt, now, E, me) {
    Object.assign(env, { hour: E.hour, clima: E.clima, storm: E.storm });
    const px = me.x / 16, pz = me.y / 16;
    // câmera segue o Pingo
    const gy = standY(px, pz); if (!cam.init) { cam.tx = px; cam.ty = gy; cam.tz = pz; cam.init = true; }
    const k = Math.min(1, dt * 9); cam.tx += (px - cam.tx) * k; cam.ty += (gy - cam.ty) * Math.min(1, dt * 5); cam.tz += (pz - cam.tz) * k;
    const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch); let cx = cam.tx + Math.sin(cam.yaw) * cp * cam.dist, cz = cam.tz + Math.cos(cam.yaw) * cp * cam.dist, cy = cam.ty + 1.0 + sp * cam.dist;
    const floor = terrain.heightAt(cx, cz) + .7; if (cy < floor) cy = floor;
    camera.position.set(cx, cy, cz); camera.lookAt(cam.tx, cam.ty + .85, cam.tz);
    pumpChunks(px, pz, dt);
    // hora, sol e lua
    const h = ((env.hour % 24) + 24) % 24, ang = (h - 6) / 12 * Math.PI, sunDir = new THREE.Vector3(Math.cos(ang), Math.sin(ang), .34).normalize(), moonDir = sunDir.clone().multiplyScalar(-1);
    const [top, hor, sc] = sky3(h), wx = WX[env.clima] || WX.limpo, elev = sunDir.y, day = smooth(-.08, .22, elev), night = 1 - smooth(-.2, .08, elev);
    const reg = regionIdx(Math.floor(px), Math.floor(pz)), a = ATM[reg]; atmK.k += ((a ? a[1] : 0) - atmK.k) * Math.min(1, dt * .8); if (a) atmK.c.set(a[0]); atmK.nf += ((a ? a[2] : 1) - atmK.nf) * Math.min(1, dt * .8);
    skyTop.copy(top); skyHor.copy(hor); const grey = new THREE.Color().setScalar((skyHor.r + skyHor.g + skyHor.b) / 3 * .9); skyTop.lerp(new THREE.Color(.34, .4, .5).multiplyScalar(.4 + day * .8), wx.grey * .8); skyHor.lerp(grey, wx.grey * .75);
    const su = skyMat.uniforms; su.uTop.value.copy(skyTop); su.uHor.value.copy(skyHor); su.uSunDir.value.copy(sunDir); su.uSunCol.value.copy(sc); su.uMoonDir.value.copy(moonDir); su.uTime.value = now;
    su.uStars.value = night * (1 - wx.grey * .9); su.uCloud.value = wx.cloud; su.uCloudCol.value.set('#ffffff').lerp(new THREE.Color(.42, .46, .54), wx.grey * .9).multiplyScalar(.35 + day * .75 + (1 - day) * .1);
    skyMesh.position.copy(camera.position);
    const fogC = skyHor.clone().lerp(atmK.c, atmK.k * .6); scene.fog.color.copy(fogC); scene.fog.near = wx.fogN * atmK.nf; scene.fog.far = wx.fogF * (.7 + .3 * atmK.nf);
    // luzes
    const sunI = smooth(-.02, .3, elev) * 2.4 * wx.sun, moonI = night * .95 * (1 - wx.grey * .4);
    const L = elev > -.04 ? sunDir : moonDir; sun.color.copy(elev > -.04 ? new THREE.Color('#ffd7a0').lerp(new THREE.Color('#fff4de'), smooth(.05, .5, elev)) : new THREE.Color('#8aa6ff'));
    sun.intensity = Math.max(sunI, moonI) * (shadowsOn ? 1 : 1); const ld = L.clone(); ld.y = Math.max(ld.y, .22); ld.normalize();
    const tpx = Math.round(cam.tx * 4) / 4, tpz = Math.round(cam.tz * 4) / 4; sun.target.position.set(tpx, cam.ty, tpz); sun.position.set(tpx + ld.x * 60, cam.ty + ld.y * 60, tpz + ld.z * 60); sun.target.updateMatrixWorld();
    hemi.color.copy(skyTop).lerp(skyHor, .5).lerp(new THREE.Color('#6f86d8'), night * .6); hemi.groundColor.set('#5c7a48').lerp(new THREE.Color('#2a3a66'), night * .75); hemi.intensity = lerp(.95, 1.25, day) * (1 - wx.grey * .1);
    // relâmpago
    if (env.storm && now > flashAt) { flashAt = now + 2.5 + Math.random() * 6; flash = 1; } flash = Math.max(0, flash - dt * 4.5); hemi.intensity += flash * 2.4; su.uHor.value.lerp(new THREE.Color('#ffffff'), flash * .6);
    renderer.toneMappingExposure = 1.05 - wx.grey * .22 + flash * .25;
    glowMat.opacity = clamp(night * 1.15, 0, 1);
    // água
    const wu = terrain.water.uniforms; wu.uTime.value = now; wu.uSunDir.value.copy(L); wu.uSunCol.value.copy(sc); wu.uSky.value.copy(skyHor); wu.uStrength.value = clamp(sunI / 2 + moonI * .3, 0, 1.1);
    wu.uShallow.value.set('#5fd0e8').multiplyScalar(.28 + day * .72); wu.uDeep.value.set('#1c63b8').multiplyScalar(.2 + day * .8); wu.uIce.value = reg === 5 ? .55 : 0;
    // chuva, neve, vagalumes
    wxU.uTime.value = now; wxU.uC.value.set(cam.tx, cam.ty + 8, cam.tz); const rainOn = env.clima === 'chuva', snowing = rainOn && reg === 5;
    rain.visible = rainOn && !snowing; rain.material.uniforms.uOp.value = env.storm ? 1 : .8; snow.visible = snowing; wxU.uSpeed.value = env.storm ? 30 : 22; wxU.uWind.value.set(env.storm ? 7 : 3, 1.5); wxU.uOp.value = env.storm ? 1 : .8; wxU.uCol.value.set(day > .3 ? '#b7d4ff' : '#7f9ad0');
    const ffOn = night > .35 && !rainOn && reg !== 5 && reg !== 4; flies.p.visible = ffOn; flies.m.uniforms.uOp.value = night;
    if (ffOn) { const P = flies.pos; flies.ph.forEach((f, i) => { f.a += dt * f.s; let x = f.x + Math.sin(f.a * 1.3 + i) * 1.6, z = f.z + Math.cos(f.a * 1.1 + i * 2) * 1.6; const wx0 = px + ((((x - px + 26) % 52) + 52) % 52 - 26), wz0 = pz + ((((z - pz + 26) % 52) + 52) % 52 - 26); P[i * 3] = wx0; P[i * 3 + 2] = wz0; P[i * 3 + 1] = terrain.heightAt(wx0, wz0) + .6 + Math.sin(f.a * 2 + i) * .35; f.x += (Math.random() - .5) * .01; }); flies.p.geometry.attributes.position.needsUpdate = true; }
    // coisas do mapa
    const tk = Math.floor(px) + ',' + Math.floor(pz);
    if (now - nodeAt > .4 || tk !== lastTile) { nodeAt = now; lastTile = tk; objs.updateNodes(Math.floor(px), Math.floor(pz), 46, E.ready, Date.now()); }
    syncHouses(E.houses, px, pz, now); updatePlayers(E.players, now, dt); updateNpcs(me, now, dt, E.npcNow); updateAnimals(E.aniNow, now, dt); updateChests(me, E.chests, now); updateFlags(E.flags, now); updateFish(E.fishers.map(f => ({ ...f, gy: pl.get(f.id)?.y ?? standY(f.x / 16, f.y / 16) })), now);
    renderer.render(scene, camera);
  }

  /* ───── tela e toques ───── */
  let W = 2, Hh = 2;
  function resize(w, h, pr) { W = Math.max(2, w); Hh = Math.max(2, h); renderer.setPixelRatio(pr || 1); renderer.setSize(W, Hh, false); camera.aspect = W / Hh; camera.fov = W / Hh < .8 ? 58 : 46; camera.updateProjectionMatrix(); }
  const pv = new THREE.Vector3();
  function project(wx, wy, lift = 0, VW = W, VH = Hh) { // ponto do mundo em pixels (wx, wy em pixels do mapa) → pixels do desenho por cima
    pv.set(wx / 16, standY(wx / 16, wy / 16) + lift, wy / 16).project(camera); return { x: (pv.x * .5 + .5) * VW, y: (-pv.y * .5 + .5) * VH, vis: pv.z < 1 && Math.abs(pv.x) < 1.2 && Math.abs(pv.y) < 1.2 };
  }
  const ray = new THREE.Raycaster(), nd = new THREE.Vector2();
  function pick(clientX, clientY) { // onde no chão (em pixels do mapa) a pessoa tocou
    const r = canvas.getBoundingClientRect(); nd.set((clientX - r.left) / r.width * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(nd, camera);
    const o = ray.ray.origin, d = ray.ray.direction; let t = .5, prevT = 0;
    for (let i = 0; i < 260; i++) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y < terrain.heightAt(x, z)) { let a = prevT, b = t; for (let k = 0; k < 8; k++) { const m = (a + b) / 2; if (o.y + d.y * m < terrain.heightAt(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; } const x2 = o.x + d.x * b, z2 = o.z + d.z * b; return { x: x2 * 16, y: z2 * 16 }; } prevT = t; t += .4 + t * .02; if (t > 200) break; }
    return null;
  }
  function attach(el, h) { // arrastar = girar a câmera; tocar = andar; roda do mouse ou dois dedos = aproximar
    const ps = new Map(); let moved = 0, pinch = 0, down = null;
    const dn = e => { h.down?.(e); ps.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ps.size === 1) { moved = 0; down = { x: e.clientX, y: e.clientY, id: e.pointerId, btn: e.button }; } if (ps.size === 2) { const [a, b] = [...ps.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); moved = 99; } try { el.setPointerCapture(e.pointerId); } catch { /* sem captura */ } };
    const mv = e => { const p = ps.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (ps.size >= 2) { const [a, b] = [...ps.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) zoom(pinch / d); pinch = d; return; }
      moved += Math.abs(dx) + Math.abs(dy); if (moved > 7) { orbit(-dx * .0065, dy * .0045); } };
    const up = e => { const had = ps.delete(e.pointerId); if (!had) return; if (!ps.size && down && moved <= 7 && e.pointerId === down.id && e.type === 'pointerup') h.tap?.(e); if (!ps.size) pinch = 0; };
    const wh = e => { e.preventDefault(); zoom(Math.exp(e.deltaY * .0012)); };
    el.addEventListener('pointerdown', dn); el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('wheel', wh, { passive: false });
    return () => { el.removeEventListener('pointerdown', dn); el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('wheel', wh); };
  }
  function dispose() {
    for (const c of chunks.values()) disposeChunk(c); chunks.clear(); for (const e of pl.values()) e.pg.dispose(); for (const h of houseMap.values()) h.group.userData.dispose?.();
    renderer.dispose(); renderer.forceContextLoss?.(); canvas.remove();
  }
  void GB; void starsBob; void lastBuild; void tmp; void REGIONS;
  return { canvas, camera, render, resize, project, pick, attach, orbit, zoom, reset, fwd, dispose, get yaw() { return cam.yaw; }, get ready() { return chunks.size > 0; }, get stats() { return { chunks: chunks.size, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; }, scene, terrain: () => terrain };
}
