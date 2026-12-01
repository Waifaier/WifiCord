// Arsenal do Mundo do Pingo (lote 8): armas de curta, média e longa distância, cada uma com o seu jeito de bater,
// alcance, ritmo e, algumas, um poder especial (tecla I). Dados puros: servidor e navegador usam a mesma tabela.
// kind: curta (golpe em arco), media (estocada longa), longa (projétil). range em px. cd em ms. power: poder especial.
// proj: desenho do projétil. fx: cor principal. tier: 1 comum … 5 lendária (só com troféus de chefão).
const R = (id, name, kind, tier, dmg, range, cd, fx, cost, extra = {}) => ({ id, name, kind, tier, dmg, range, cd, fx, cost, ...extra });
export const WEAPONS = Object.fromEntries([
  // ── curta distância ──
  R('adaga', 'Adaga', 'curta', 1, 9, 34, 260, '#d8dce8', { lenha: 4, pedra: 6 }),
  R('porrete', 'Porrete de carvalho', 'curta', 1, 12, 34, 420, '#a0703a', { tora: 3, corda: 1 }),
  R('sabre', 'Sabre de pirata', 'curta', 2, 16, 38, 340, '#e8e0c0', { barraferro: 3, corda: 2, perola: 1 }),
  R('katana', 'Katana', 'curta', 3, 24, 40, 300, '#e8eeff', { barraferro: 6, cristal: 2, corda: 2 }, { power: 'corte', note: 'Corte giratório: acerta tudo em volta' }),
  R('martelo', 'Martelo de guerra', 'curta', 3, 34, 36, 620, '#9aa0b8', { barraferro: 8, tora: 4 }, { power: 'terremoto', note: 'Terremoto: onda de choque no chão' }),
  R('garras', 'Garras de cristal', 'curta', 3, 14, 30, 160, '#8be9ff', { cristalazul: 4, barraferro: 2 }),
  R('flamejante', 'Espada flamejante', 'curta', 4, 34, 42, 340, '#ff7a2a', { barramitril: 3, rubi: 2, enxofre: 6 }, { power: 'chamas', note: 'Leque de chamas na frente' }),
  R('espectral', 'Lâmina espectral', 'curta', 4, 30, 42, 280, '#c8b8ff', { barramitril: 3, essencia: 6, veuespectral: 1 }, { power: 'fantasmas', note: 'Três espíritos perseguem os inimigos' }),
  R('celestial', 'Espada celestial', 'curta', 5, 52, 46, 300, '#ffe36e', { barramitril: 8, nucleoceleste: 1, estrela: 6 }, { power: 'meteoro', note: 'Chuva de estrelas' }),
  // ── média distância ──
  R('lanca', 'Lança', 'media', 1, 13, 58, 420, '#c8ccd8', { lenha: 6, pedra: 4, corda: 1 }),
  R('bastao', 'Bastão de bambu', 'media', 1, 10, 54, 300, '#c8d86a', { junco: 10, corda: 2 }),
  R('chicote', 'Chicote', 'media', 2, 15, 70, 380, '#8a5a3a', { corda: 5, presa: 2 }),
  R('tridente', 'Tridente', 'media', 3, 26, 64, 420, '#6ae8ff', { barraferro: 6, coral: 6, perola: 2 }, { power: 'onda', note: 'Onda do mar que empurra e machuca' }),
  R('alabarda', 'Alabarda', 'media', 3, 30, 62, 520, '#b8bfd0', { barraferro: 8, tabua: 4, cobre: 6 }),
  R('foiceceifa', 'Foice ceifadora', 'media', 4, 36, 60, 460, '#9a6aff', { barramitril: 4, essencia: 4, ossoantigo: 6 }, { power: 'corte', note: 'Corte giratório enorme' }),
  R('lancadragao', 'Lança do dragão', 'media', 5, 48, 72, 420, '#ff5a2a', { barramitril: 8, coracaomagma: 1, obsidiana: 8 }, { power: 'chamas', note: 'Sopro de dragão' }),
  R('tridentefundo', 'Tridente abissal', 'media', 5, 50, 70, 400, '#3a8ad8', { barramitril: 8, escamaabissal: 1, perolanegra: 2 }, { power: 'onda', note: 'Maremoto' }),
  // ── longa distância ──
  R('estilingue', 'Estilingue', 'longa', 1, 6, 150, 420, '#c8a070', { lenha: 3, corda: 2 }, { proj: 'pedra' }),
  R('arco', 'Arco de caça', 'longa', 1, 11, 190, 560, '#a0703a', { tabua: 4, corda: 3 }, { proj: 'flecha' }),
  R('besta', 'Besta', 'longa', 2, 18, 210, 760, '#8a8ea0', { barraferro: 4, tabua: 4, corda: 3 }, { proj: 'virote' }),
  R('arpao', 'Arpão', 'longa', 2, 20, 160, 820, '#6ac0e8', { barraferro: 3, corda: 4, coral: 2 }, { proj: 'arpao' }),
  R('cajadofogo', 'Cajado de fogo', 'longa', 3, 22, 180, 600, '#ff7a2a', { tabua: 4, rubi: 1, enxofre: 6 }, { proj: 'fogo', power: 'chamas', note: 'Bola de fogo que explode' }),
  R('cajadogelo', 'Cajado de gelo', 'longa', 3, 18, 180, 520, '#9ae8ff', { tabua: 4, gelo: 10, safira: 1 }, { proj: 'gelo', power: 'gelo', note: 'Nova de gelo que congela' }),
  R('varinha', 'Varinha do trovão', 'longa', 3, 20, 200, 560, '#ffe36e', { tabua: 2, cristal: 4, cobre: 6 }, { proj: 'raio', power: 'raio', note: 'Raio em corrente: salta entre inimigos' }),
  R('canhao', 'Canhão de mão', 'longa', 4, 40, 200, 1100, '#5a5e70', { barramitril: 4, carvao: 12, barraferro: 6 }, { proj: 'bala', power: 'terremoto', note: 'Disparo que explode no chão' }),
  R('arcoestelar', 'Arco estelar', 'longa', 4, 28, 240, 480, '#c78bff', { barramitril: 3, estrela: 4, corda: 4 }, { proj: 'estrela', power: 'meteoro', note: 'Chuva de flechas de estrela' }),
  R('orbe', 'Orbe abissal', 'longa', 5, 40, 220, 520, '#6a5aff', { barramitril: 6, grimorio: 1, essencia: 10 }, { proj: 'orbe', power: 'fantasmas', note: 'Espíritos que caçam sozinhos' }),
  R('arcoceleste', 'Arco do Coração', 'longa', 5, 60, 260, 520, '#ff2a5a', { barramitril: 10, coracaodomundo: 1, estrela: 8 }, { proj: 'estrela', power: 'raio', note: 'Raios do fim do mundo' }),
].map(w => [w.id, w]));
// poderes: raio (px), dano (× dano da arma), recarga (ms), alvos máximos
export const POWERS = {
  corte: { name: 'Corte giratório', r: 70, mul: 1.6, cd: 7000, max: 8 }, terremoto: { name: 'Terremoto', r: 96, mul: 1.8, cd: 9000, max: 10 },
  chamas: { name: 'Chamas', r: 90, mul: 2.0, cd: 8000, max: 8 }, fantasmas: { name: 'Espíritos', r: 160, mul: 1.5, cd: 10000, max: 6 },
  meteoro: { name: 'Chuva de estrelas', r: 130, mul: 2.4, cd: 12000, max: 10 }, onda: { name: 'Onda', r: 110, mul: 1.7, cd: 8000, max: 8 },
  gelo: { name: 'Nova de gelo', r: 100, mul: 1.4, cd: 8000, max: 10 }, raio: { name: 'Raio em corrente', r: 170, mul: 2.0, cd: 9000, max: 6 },
};
export const weaponItem = id => 'arma_' + id;
export const weaponOfItem = k => (typeof k === 'string' && k.startsWith('arma_') && WEAPONS[k.slice(5)] ? k.slice(5) : null);
export const KIND_NAME = { curta: 'Curta distância', media: 'Média distância', longa: 'Longa distância' };
export const TIER_COL = ['', '#c8ccd8', '#6ff0b8', '#6ec9ff', '#c78bff', '#ffd34d'];
export function installWeapons(W) {
  for (const w of Object.values(WEAPONS)) {
    W.ITEMS[weaponItem(w.id)] = [w.name, w.fx];
    W.PRICE[weaponItem(w.id)] = Math.round(Object.entries(w.cost).reduce((a, [k, n]) => a + (W.PRICE[k] || 6) * n, 0) * .6);
    W.RECIPES.push({ id: 'arma_' + w.id, at: 'bancada', skill: 'artesanato', name: w.name, cost: { ...w.cost }, give: { [weaponItem(w.id)]: 1 }, lvl: Math.max(0, w.tier - 1), weapon: true });
  }
}
