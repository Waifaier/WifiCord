// Mundo do Pingo 3D — o Pingo de cada pessoa em 3D de verdade.
// O corpo é uma peça revolucionada com a MESMA silhueta do corpo em pixel art; a carinha, as bochechas, as estampas e as roupas
// são projetadas por cima dela (então cada Pingo é fiel ao visual que a pessoa montou). O que sai do corpo (chapéus, antenas,
// asas, itens nas mãos) vira "voxels" com espessura, também com as cores do desenho original.
import { THREE, GB } from './pingo3d-geo.mjs?v=20261126-3d';
import { pixelPingoSprite, inBody, TOP } from './pingo-pixel.mjs?v=20261118-pixel1';

const WIDTHS = [2, 4, 6, 6, 8, 10, 12, 14, 14, 16, 18, 18, 20, 22, 22, 24, 24, 24, 24, 24, 22, 22, 20, 14];
export const PX = 1 / 16; // um pixel do desenho = 1/16 de quadradinho do mundo
const FEET_Y = 57;
let bodyGeo = null, shadowTex = null;

function getBodyGeo() {
  if (bodyGeo) return bodyGeo;
  const pts = [new THREE.Vector2(0, 0)];
  for (let r = WIDTHS.length - 1; r >= 0; r--) {
    const y = FEET_Y - (TOP + r) - .5, w = WIDTHS[r] / 2;
    pts.push(new THREE.Vector2(Math.max(.2, r === WIDTHS.length - 1 ? w * .86 : w), y + (r === WIDTHS.length - 1 ? .3 : 0)));
  }
  pts.push(new THREE.Vector2(.01, WIDTHS.length));
  bodyGeo = new THREE.LatheGeometry(pts, 36);
  // um pouco menos fundo que largo: parece mais um bichinho do que uma bola
  const p = bodyGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * .9);
  bodyGeo.computeVertexNormals();
  return bodyGeo;
}
function getShadowTex() {
  if (shadowTex) return shadowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(10,12,40,.55)'); g.addColorStop(.6, 'rgba(10,12,40,.3)'); g.addColorStop(1, 'rgba(10,12,40,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  shadowTex = new THREE.CanvasTexture(c); shadowTex.colorSpace = THREE.SRGBColorSpace; return shadowTex;
}

const lookKey = look => JSON.stringify([look.skin, look.custom || '', look.appearance || {}, look.wear || {}]);
const extraCache = new Map(); // desenho de cada visual -> geometria dos voxels
const hex = n => '#' + n.toString(16).padStart(6, '0');
function buildExtras(look) {
  const key = lookKey(look); let ex = extraCache.get(key); if (ex) { extraCache.delete(key); extraCache.set(key, ex); return ex; }
  const sp = pixelPingoSprite(look, { mood: 'calm' }, 0), gb = new GB(), seen = new Set();
  for (const [layer, cv] of [['back', sp.back], ['front', sp.front]]) {
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) {
      const i = (y * cv.width + x) * 4; if (d[i + 3] < 180) continue; if (inBody(x, y)) continue;
      const k = layer + x + ',' + y; if (seen.has(k)) continue; seen.add(k);
      const above = y < TOP + 3, thick = layer === 'front' ? (above ? 8 : 5) : 5, z = layer === 'front' ? (above ? 0 : 1.6) : -3.4;
      gb.box(1, 1, thick, x + .5 - 32, FEET_Y - (y + .5), z, hex((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]), { g: [.8, 1.05] });
    }
  }
  ex = { geo: gb.pos.length ? gb.build() : null }; extraCache.set(key, ex); if (extraCache.size > 70) { const [k0, v0] = extraCache.entries().next().value; v0.geo?.dispose(); extraCache.delete(k0); }
  return ex;
}

const texCache = new Map(); // desenho + estado (olhos, boca) -> textura
function getTex(look, st) {
  const sp = pixelPingoSprite(look, st, 0), key = lookKey(look) + '|' + (st.mood || '') + '|' + (st.blink ? 1 : 0) + '|' + (look.eyesState || '') + '|' + (look.mouthState || '');
  let t = texCache.get(key); if (t) { texCache.delete(key); texCache.set(key, t); return t; }
  t = { tex: new THREE.CanvasTexture(sp.front), sk: sp.sk }; t.tex.colorSpace = THREE.SRGBColorSpace; t.tex.magFilter = THREE.NearestFilter; t.tex.minFilter = THREE.NearestFilter; t.tex.generateMipmaps = false; t.tex.anisotropy = 1;
  texCache.set(key, t); if (texCache.size > 120) { const [k0, v0] = texCache.entries().next().value; v0.tex.dispose(); texCache.delete(k0); }
  return t;
}

const SHADER_TAG = '/*pingo3d*/';
function bodyMaterial(tex, back) {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
  m.userData.u = { pmap: { value: tex }, pback: { value: back } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, m.userData.u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D pmap; uniform vec3 pback; varying vec3 vOP; varying vec3 vON;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec4 tx = texture2D(pmap, vec2((32.0 + vOP.x) / 64.0, (7.0 + vOP.y) / 64.0));
        float fr = smoothstep(-0.18, 0.22, vON.z);
        vec3 baseC = mix(pback, tx.rgb, tx.a);
        diffuseColor.rgb = mix(pback * 0.92, baseC, fr);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.16;');
  };
  m.customProgramCacheKey = () => SHADER_TAG;
  return m;
}
const extraMat = new THREE.MeshLambertMaterial({ vertexColors: true });

// cria um Pingo (grupo pronto para a cena)
export function createPingo() {
  const root = new THREE.Group(), tilt = new THREE.Group(), body = new THREE.Group(), scaleG = new THREE.Group();
  root.add(tilt); tilt.add(body); body.add(scaleG); scaleG.scale.setScalar(PX);
  const st = { key: '', look: null, mesh: null, extras: null, mat: null };
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshBasicMaterial({ map: getShadowTex(), transparent: true, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = .03; sh.renderOrder = 2; root.add(sh);
  const api = {
    root, tilt, body, shadow: sh, yawNow: 0, hop: 0,
    setLook(look, state = {}) {
      const key = lookKey(look) + '|' + (state.mood || '') + '|' + (state.blink ? 1 : 0) + '|' + (look.eyesState || '') + '|' + (look.mouthState || '');
      if (key === st.key) return; st.key = key;
      const t = getTex(look, state), back = new THREE.Color(t.sk.c1);
      if (!st.mesh) {
        st.mat = bodyMaterial(t.tex, back); st.mesh = new THREE.Mesh(getBodyGeo(), st.mat); st.mesh.castShadow = true; scaleG.add(st.mesh);
      } else { st.mat.userData.u.pmap.value = t.tex; st.mat.userData.u.pback.value = back; }
      const lk = lookKey(look); if (lk !== st.look) {
        st.look = lk; if (st.extras) { scaleG.remove(st.extras); st.extras = null; }
        const ex = buildExtras(look); if (ex.geo) { st.extras = new THREE.Mesh(ex.geo, extraMat); st.extras.castShadow = true; scaleG.add(st.extras); }
      }
    },
    dispose() { root.removeFromParent(); },
  };
  return api;
}
