// Itens secretos do Pingo Life 2: não aparecem na loja; só entram por código (ver server/services/pingoCodes.js)
// ou como prêmio de um segredo. Dados puros — o desenho fica em js/secret-look.mjs / extra-room.mjs.
import { EXTRA_SPEC } from './extra.mjs?v=20261116-life2f';

// [id, nome, espaço, forma/cores]
const S = (id, name, slot, shape, c = []) => { EXTRA_SPEC[id] = { slot, shape, c }; return [id, name, 0, slot, 1]; };

export const SECRET_ROWS = [
  S('x-secret-lanterna', 'Lanterna do Duto', 'hand', 'secret', ['#ffe9a0', '#2b2f55', '#8f95b8']),
  S('x-secret-coroabiscoito', 'Coroa de Biscoito', 'head', 'secret', ['#d8a05a', '#5a3318', '#ffd34d']),
  S('x-secret-halo', 'Halo Caído', 'head', 'secret', ['#9fe8ff', '#ff3dcb', '#fff']),
  S('x-secret-asasglitch', 'Asas de Glitch', 'back', 'secret', ['#37e3d0', '#ff3dcb', '#ffffff']),
  S('x-secret-cachecolarco', 'Cachecol Arco-íris Vivo', 'neck', 'secret', ['#ff6fa3', '#ffd34d', '#5fb0ff']),
  S('x-secret-grade', 'Máscara de Grade', 'face', 'secret', ['#8f95b8', '#2b2f55', '#ffe9a0']),
  S('x-aura-meialua', 'Meia-lua em Órbita', 'aura', 'meialua'),
  S('x-eyes-vazio', 'Olhos do Vazio', 'eyes', 'vazio'),
  S('x-mouth-ziper', 'Boca de Zíper', 'mouth', 'ziper'),
  S('x-pat-codigo', 'Chuva de Código', 'pattern', 'codigo'),
  S('x-tip-cometa', 'Antena Cometa', 'tip', 'cometa'),
  S('x-poster-naoabra', 'Pôster: Não Abra', 'wall', 'poster', ['#1a1020', '#c8203a', '#8f95b8']),
  S('x-skin-fantasma', 'Pingo Fantasma', 'skin', 'fantasma'),
  S('x-out-prisma', 'Contorno Prisma', 'outline', 'prisma'),
  S('x-skin-tita', 'Pingo Titã', 'skin', 'tita'),
];
export const SECRET_IDS = new Set(SECRET_ROWS.map(r => r[0]));
export const SECRET_SKINS = {
  'x-skin-fantasma': ['#dfe8ff', { body0: '#ffffff', body1: '#a8b8e8', line: '#ffffff', glow: '#cfe0ff' }],
  'x-skin-tita': ['#2a0f2e', { dark: true, body0: '#4a1a44', body1: '#0a0310', line: '#ff3a4f', glow: '#c8102e' }],
};
export const SECRET_OUTLINES = { 'x-out-prisma': { anim: true } };
