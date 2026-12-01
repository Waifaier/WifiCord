// Mundo do Pingo — lote 7 "Mares e Profundezas": mar aberto com ilhas só de barco, terras novas ao sul,
// cavernas imensas (uma camada inteira embaixo do mundo), interiores dos prédios, barcos, portais,
// bancada portátil, 20 chefões com itens raros, bichos e ovos novos.
// Dados e regras puras (sem desenho). Servidor e navegador chamam installExpansion(W) com o módulo
// shared/world.mjs que já carregaram — este arquivo não importa nada para não criar uma segunda cópia do mundo.

import { WEAPONS, POWERS, weaponItem, weaponOfItem, installWeapons, KIND_NAME, TIER_COL } from './weapons-x.mjs?v=20261201-mobile9';
export { WEAPONS, POWERS, weaponItem, weaponOfItem, KIND_NAME, TIER_COL };
let W = null; // módulo do mundo (preenchido na instalação)

/* ═════════ regiões novas (índices 12–40; a posição na grade fica em REG_POS do world.mjs) ═════════ */
export const NEW_REGIONS = [
  { id: 'altomar', name: 'Alto-Mar do Norte', sub: 'Mar aberto, o Farol e o Polvo Gigante', tree: 'palm', col: '#2a6fb8', layer: 'sea' },
  { id: 'esmeralda', name: 'Arquipélago Esmeralda', sub: 'Ilhas de selva, só de barco', tree: 'jungle', col: '#2fae8a', layer: 'sea' },
  { id: 'recife', name: 'Recife de Coral', sub: 'Corais, pérolas e o Caranguejo Colossal', tree: 'palm', col: '#3fd0d8', layer: 'sea' },
  { id: 'vulcao', name: 'Ilha Vulcânica', sub: 'Lava, obsidiana e o Dragão de Magma', tree: 'dead', col: '#c2492f', layer: 'sea' },
  { id: 'nevoa', name: 'Ilha da Névoa', sub: 'Ruínas assombradas e catacumbas', tree: 'swamp', col: '#7a7fa8', layer: 'sea' },
  { id: 'abismo', name: 'Fossa Abissal', sub: 'Redemoinhos e o Leviatã', tree: 'palm', col: '#173a6b', layer: 'sea' },
  { id: 'porto', name: 'Porto da Aurora', sub: 'Cais, estaleiro de barcos e taverna', tree: 'v', col: '#d8b070', layer: 'surface' },
  { id: 'tartaruga', name: 'Ilha Tartaruga', sub: 'Uma ilha que respira', tree: 'palm', col: '#58b94f', layer: 'sea' },
  { id: 'encantada', name: 'Floresta Encantada', sub: 'Cogumelos que brilham e o Ent Ancião', tree: 'magic', col: '#7a5ad8', layer: 'surface' },
  { id: 'canion', name: 'Cânion Vermelho', sub: 'Paredões, minas e o Escorpião Rei', tree: 'cactus', col: '#c8643a', layer: 'surface' },
  { id: 'selva', name: 'Selva Tropical', sub: 'Templo perdido e a Serpente Esmeralda', tree: 'jungle', col: '#2f9a4a', layer: 'surface' },
  { id: 'mangue', name: 'Manguezal', sub: 'Raízes, canais e o Jacaré-Rei', tree: 'swamp', col: '#5c7a4a', layer: 'surface' },
  { id: 'celeste', name: 'Ilha Celeste', sub: 'O templo do fim do mundo', tree: 'magic', col: '#bfa8ff', layer: 'sea' },
  // cavernas (camada de baixo): 5 × 3 regiões ligadas entre si
  ...[
    ['Grutas de Pedra', 'Túneis largos e a Aranha Rainha', 'stone'], ['Minas Esquecidas', 'Trilhos velhos e o Verme Colossal', 'mine'], ['Grutas Cintilantes', 'Cristais que cantam e o Golem Rei', 'crystal'],
    ['Lago Subterrâneo', 'Água parada e peixes cegos', 'lake'], ['Catacumbas', 'Ossos, velas e o Lich', 'crypt'], ['Bosque de Raízes', 'Raízes luminosas e o Cogumelo Primordial', 'root'],
    ['Jardim de Cogumelos Gigantes', 'Esporos que brilham no escuro', 'shroom'], ['Abismo Profundo', 'Pontes de pedra sobre o nada', 'deep'], ['Ruínas Afundadas', 'Um reino esquecido e a Hidra', 'ruin'],
    ['Rio de Lava', 'Calor, obsidiana e a Salamandra', 'lava'], ['Catedral de Cristal', 'Colunas de cristal do tamanho de prédios', 'crystal'], ['Ninho das Aranhas', 'Teias por todo lado', 'web'],
    ['Mar Subterrâneo', 'Um mar inteiro debaixo da terra', 'lake'], ['Forja Anciã', 'Bigornas de pedra e metal raro', 'forge'], ['Coração do Mundo', 'O fim das profundezas e o Devorador', 'heart'],
  ].map(([name, sub, theme]) => ({ id: 'cav-' + theme, name, sub, tree: 'cave', col: '#3a3560', layer: 'cave', theme })),
  { id: 'interior', name: 'Lá dentro', sub: 'Interiores dos prédios', tree: 'v', col: '#c9a070', layer: 'room' },
  // 41–48: mar vazio de verdade (o caminho longo até a ilha); 49–50: a Ilha dos Girassóis
  ...Array.from({ length: 8 }, () => ({ id: 'semfim', name: 'Oceano Sem Fim', sub: 'Só água até onde a vista alcança', tree: 'palm', col: '#0f2f5a', layer: 'sea' })),
  { id: 'girassois', name: 'Ilha dos Girassóis', sub: 'Uma ilha imensa e isolada, coberta de girassóis', tree: 'sunflower', col: '#ffd23a', layer: 'sea' },
  { id: 'girassois', name: 'Ilha dos Girassóis', sub: 'O sul da ilha: campos sem fim e o moinho', tree: 'sunflower', col: '#ffd23a', layer: 'sea' },
];

/* ═════════ itens, recursos e receitas novos ═════════ */
export const NEW_ITEMS = {
  // recursos das regiões novas
  coral: ['Coral', '#ff7a8a'], obsidiana: ['Obsidiana', '#3a2a5a'], enxofre: ['Enxofre', '#e8e04a'], rubi: ['Rubi', '#ff3a5a'], safira: ['Safira', '#3a6aff'], esmeraldag: ['Esmeralda', '#2fd07a'],
  mitril: ['Minério de mitril', '#bfe8ff'], cogubrilho: ['Cogumelo luminoso', '#7affd8'], florlua: ['Flor-da-lua', '#d8c8ff'], cacau: ['Cacau', '#8a5a3a'], banana: ['Banana', '#ffe14a'], abacaxi: ['Abacaxi', '#ffcf3d'],
  raiz: ['Raiz brilhante', '#b0ff7a'], teia: ['Seda de teia', '#f4f4ff'], ossoantigo: ['Osso antigo', '#d8ccb2'], velacera: ['Cera de vela', '#fff0c0'], cristalazul: ['Cristal azul', '#6ab8ff'], perolanegra: ['Pérola negra', '#3a3a4a'],
  // feitos na bancada
  bancadap: ['Bancada portátil', '#c08a50'], portal: ['Pedra de portal', '#a070ff'], lanterna: ['Lanterna de caverna', '#ffd36e'], barramitril: ['Barra de mitril', '#d8f4ff'], vela: ['Vela', '#ffe9b0'],
  // ovos de região
  ovo_mar: ['Ovo do mar', '#5ad0ff'], ovo_selva: ['Ovo da selva', '#3fc06a'], ovo_vulcao: ['Ovo vulcânico', '#ff6a3a'], ovo_cristal: ['Ovo de cristal', '#bfe8ff'], ovo_nevoa: ['Ovo da névoa', '#b0b4d8'], ovo_lenda: ['Ovo de chefão', '#ffd34d'],
};
export const NEW_PRICE = {
  coral: 14, obsidiana: 26, enxofre: 10, rubi: 60, safira: 60, esmeraldag: 60, mitril: 40, cogubrilho: 12, florlua: 16, cacau: 9, banana: 6, abacaxi: 12, raiz: 10, teia: 14, ossoantigo: 12, velacera: 8, cristalazul: 35, perolanegra: 120,
  bancadap: 180, portal: 400, lanterna: 60, barramitril: 140, vela: 14,
};
// recursos novos (mesmo formato do NODE do world.mjs; skill decide a habilidade que sobe)
export const NEW_NODES = {
  coral: { item: 'coral', n: [1, 2], re: 120, solid: false, name: 'Coral', skill: 'coleta' },
  obsidiana: { item: 'obsidiana', n: [1, 2], re: 200, solid: true, name: 'Rocha de obsidiana', tool: ['picareta', 3], skill: 'mineracao' },
  enxofre: { item: 'enxofre', n: [1, 3], re: 140, solid: false, name: 'Cristais de enxofre', skill: 'mineracao' },
  rubi: { item: 'rubi', n: [1, 1], re: 420, solid: true, name: 'Veio de rubi', tool: ['picareta', 3], skill: 'mineracao' },
  safira: { item: 'safira', n: [1, 1], re: 420, solid: true, name: 'Veio de safira', tool: ['picareta', 3], skill: 'mineracao' },
  esmeraldag: { item: 'esmeraldag', n: [1, 1], re: 420, solid: true, name: 'Veio de esmeralda', tool: ['picareta', 3], skill: 'mineracao' },
  mitril: { item: 'mitril', n: [1, 2], re: 300, solid: true, name: 'Veio de mitril', tool: ['picareta', 4], skill: 'mineracao' },
  cristalazul: { item: 'cristalazul', n: [1, 2], re: 260, solid: true, name: 'Cristal azul', tool: ['picareta', 2], skill: 'mineracao' },
  cogubrilho: { item: 'cogubrilho', n: [1, 3], re: 90, solid: false, name: 'Cogumelos luminosos', skill: 'coleta' },
  florlua: { item: 'florlua', n: [1, 2], re: 110, solid: false, name: 'Flor-da-lua', skill: 'coleta' },
  cacaueiro: { item: 'cacau', n: [2, 3], re: 120, solid: true, name: 'Cacaueiro', skill: 'coleta' },
  bananeira: { item: 'banana', n: [2, 4], re: 110, solid: true, name: 'Bananeira', skill: 'coleta' },
  abacaxi: { item: 'abacaxi', n: [1, 2], re: 120, solid: false, name: 'Pé de abacaxi', skill: 'coleta' },
  raiz: { item: 'raiz', n: [1, 3], re: 100, solid: false, name: 'Raiz brilhante', skill: 'coleta' },
  teia: { item: 'teia', n: [1, 2], re: 90, solid: false, name: 'Teia grossa', skill: 'coleta' },
  ossada: { item: 'ossoantigo', n: [1, 2], re: 160, solid: false, name: 'Ossada antiga', skill: 'coleta' },
  velas: { item: 'velacera', n: [1, 2], re: 120, solid: false, name: 'Velas derretidas', skill: 'coleta' },
  ostranegra: { item: 'perolanegra', n: [1, 1], re: 900, solid: false, name: 'Ostra negra', skill: 'coleta' },
  ninhomar: { item: 'ovo_mar', n: [1, 1], re: 1500, solid: false, name: 'Ninho de tartaruga', skill: 'coleta' },
  ninhoselva: { item: 'ovo_selva', n: [1, 1], re: 1500, solid: false, name: 'Ninho na selva', skill: 'coleta' },
  ninhovulcao: { item: 'ovo_vulcao', n: [1, 1], re: 1800, solid: false, name: 'Ninho de brasas', skill: 'coleta' },
  ninhocristal: { item: 'ovo_cristal', n: [1, 1], re: 1800, solid: false, name: 'Geodo com um ovo', skill: 'coleta' },
  ninhonevoa: { item: 'ovo_nevoa', n: [1, 1], re: 1800, solid: false, name: 'Ninho de névoa', skill: 'coleta' },
};
export const NEW_HITS = { obsidiana: 9, rubi: 8, safira: 8, esmeraldag: 8, mitril: 10, cristalazul: 6, cacaueiro: 4, bananeira: 3 };
export const NEW_HIT_TOOL = { obsidiana: 'picareta', rubi: 'picareta', safira: 'picareta', esmeraldag: 'picareta', mitril: 'picareta', cristalazul: 'picareta', cacaueiro: 'machado', bananeira: 'machado' };
export const NEW_RECIPES = [
  { id: 'bancadap', at: 'bancada', skill: 'artesanato', name: 'Bancada portátil', cost: { tabua: 10, barraferro: 2, corda: 3 }, give: { bancadap: 1 }, lvl: 1, note: 'abre a bancada em qualquer lugar (aperte T)' },
  { id: 'lanterna', at: 'bancada', skill: 'artesanato', name: 'Lanterna de caverna', cost: { barraferro: 1, tocha: 2, cristal: 1 }, give: { lanterna: 1 }, note: 'enxerga bem mais longe nas cavernas' },
  { id: 'vela', at: 'bancada', skill: 'artesanato', name: 'Velas', cost: { velacera: 2, corda: 1 }, give: { vela: 2 } },
  { id: 'barramitril', at: 'bancada', skill: 'artesanato', name: 'Barra de mitril', cost: { mitril: 3, carvao: 2 }, give: { barramitril: 1 }, lvl: 4 },
  { id: 'portal', at: 'bancada', skill: 'artesanato', name: 'Pedra de portal', cost: { cristal: 6, essencia: 2, estrela: 1, barraferro: 2 }, give: { portal: 1 }, lvl: 2, note: 'coloque no chão e viaje entre os seus portais' },
];
// ferramentas lendárias (grau 5): só com itens de chefão
export const TIER5 = {
  machado: { seiva: 1, barramitril: 6, esmeraldag: 3 }, picareta: { dentedeverme: 1, barramitril: 8, rubi: 2 }, espada: { coracaomagma: 1, barramitril: 8, safira: 3 },
  vara: { tintaabissal: 1, barramitril: 4, perolanegra: 1 }, regador: { cascoantigo: 1, barramitril: 4, coral: 6 }, foice: { ferraoreal: 1, barramitril: 5, cobre: 10 },
};

/* ═════════ chefões: 20 lugares, 20 troféus ═════════ */
// [id, nome, região, x, y (na região), forma base, cor, cor 2, escala, vida, dano, troféu [id, nome, cor], preço do troféu]
const BOSS_ROWS = [
  ['entanciao', 'Ent Ancião', 20, 64, 22, 'golempedra', '#5a8a3a', '#b0ff7a', 3, 900, 22, ['seiva', 'Seiva ancestral', '#b0ff7a'], 600],
  ['escorpiaorei', 'Escorpião Rei', 21, 96, 66, 'escorpiao', '#c8643a', '#ffd34d', 3, 1100, 26, ['ferraoreal', 'Ferrão real', '#ffb13b'], 650],
  ['serpente', 'Serpente Esmeralda', 22, 98, 26, 'cobra', '#2fd07a', '#ffe14a', 3, 1300, 28, ['escamaverde', 'Escama esmeralda', '#2fd07a'], 700],
  ['jacarerei', 'Jacaré-Rei do Mangue', 23, 40, 70, 'jacare', '#3a6a2a', '#ffd34d', 2, 1500, 30, ['dentereal', 'Dente do Jacaré-Rei', '#f4ead2'], 700],
  ['polvo', 'Polvo Gigante', 12, 64, 60, 'gosma', '#c04a8a', '#ffb0e0', 3, 1600, 30, ['tintaabissal', 'Tinta abissal', '#3a2a5a'], 750],
  ['reimacaco', 'Rei Macaco', 13, 60, 50, 'gatinho', '#8a5a3a', '#ffd34d', 3, 1400, 28, ['bananadourada', 'Banana dourada', '#ffe14a'], 700],
  ['caranguejo', 'Caranguejo Colossal', 14, 64, 48, 'caranguejo', '#ff4a3a', '#ffd0a0', 4, 1800, 32, ['carapaca', 'Carapaça colossal', '#ff6a5a'], 800],
  ['dragaomagma', 'Dragão de Magma', 15, 64, 47, 'lobosombrio', '#ff5a2a', '#ffe14a', 3, 2600, 40, ['coracaomagma', 'Coração de magma', '#ff5a2a'], 1200],
  ['rainhafantasma', 'Rainha Fantasma', 16, 64, 40, 'fantasma', '#d8d0ff', '#8a5aff', 3, 2000, 34, ['veuespectral', 'Véu espectral', '#d8d0ff'], 900],
  ['leviata', 'Leviatã', 17, 64, 48, 'jacare', '#1a4a8a', '#6ae8ff', 4, 3200, 44, ['escamaabissal', 'Escama abissal', '#3a8ad8'], 1500],
  ['tartarugaanciã', 'Tartaruga Ancestral', 19, 64, 34, 'tartaruga', '#4a8a3a', '#d8c08a', 4, 2400, 30, ['cascoantigo', 'Casco ancestral', '#8a6a3a'], 1000],
  ['guardiao', 'Guardião Celeste', 24, 64, 30, 'golempedra', '#bfa8ff', '#ffffff', 3, 3600, 46, ['nucleoceleste', 'Núcleo celeste', '#e8dcff'], 1800],
  ['aranharainha', 'Aranha Rainha', 25, 24, 20, 'aranha', '#3a2450', '#ff4a8a', 3, 1500, 30, ['sedaaranha', 'Seda da rainha', '#ffe0ff'], 700],
  ['vermecolossal', 'Verme Colossal', 26, 100, 76, 'cobra', '#c08a6a', '#ffd0b0', 4, 2000, 34, ['dentedeverme', 'Dente de verme', '#f4ead2'], 900],
  ['golemrei', 'Golem de Cristal Rei', 27, 100, 20, 'golempedra', '#8be9ff', '#ffffff', 3, 2400, 36, ['cristalpuro', 'Cristal puro', '#e0faff'], 1000],
  ['lich', 'Lich das Catacumbas', 29, 100, 76, 'esqueleto', '#c8c0e8', '#7a4dff', 3, 2600, 38, ['grimorio', 'Grimório proibido', '#7a4dff'], 1100],
  ['cogumeloprimordial', 'Cogumelo Primordial', 30, 24, 76, 'cogumonstro', '#7affd8', '#ff6ad0', 4, 2400, 34, ['esporoprimordial', 'Esporo primordial', '#7affd8'], 1000],
  ['salamandra', 'Salamandra de Lava', 34, 100, 20, 'cobra', '#ff7a2a', '#ffe14a', 3, 3000, 42, ['escamadefogo', 'Escama de fogo', '#ff7a2a'], 1300],
  ['hidra', 'Hidra das Ruínas', 33, 24, 20, 'jacare', '#2a8a7a', '#b0ffe0', 3, 3400, 44, ['cabecahidra', 'Presa da Hidra', '#b0ffe0'], 1400],
  ['devorador', 'Devorador do Coração', 39, 64, 48, 'reigosma', '#ff2a5a', '#ffd34d', 2, 6000, 55, ['coracaodomundo', 'Coração do Mundo', '#ff2a5a'], 5000],
];
export const BOSSES_X = BOSS_ROWS.map(([id, name, reg, x, y, base, col, acc, sc, hp, atk, trophy, price]) => ({ id, name, reg, x, y, base, col, acc, sc, hp, atk, trophy: trophy[0], trophyName: trophy[1], trophyCol: trophy[2], price }));
// bichos novos (base = desenho de um bicho que já existe, pintado com outras cores)
// [id, nome, tipo, base, cor, cor 2, escala, extra]
const ANI_ROWS = [
  ['cervoluz', 'Cervo-de-luz', 'dom', 'cabra', '#e8e0ff', '#7affd8', 1, { food: 'florlua', pet: 'cervoluz', chance: .2, night: 1 }],
  ['fada', 'Fadinha', 'neu', 'borboleta', '#ffb0f0', '#7affd8', 1, { fact: 'Fadinhas só aparecem para quem anda devagar.' }],
  ['coiote', 'Coiote', 'hos', 'lobinho', '#c89a6a', '#fff0d0', 1, { drop: 'osso', n: 1 }],
  ['tatu', 'Tatu', 'dom', 'tartaruga', '#a88a6a', '#e8d0b0', 1, { food: 'cacto', pet: 'tatu', chance: .25 }],
  ['urubu', 'Urubu', 'neu', 'pombo', '#2a2a3a', '#ff9a8a', 1, { fact: 'O urubu limpa o cânion de tudo que sobra.' }],
  ['macaco', 'Macaquinho', 'dom', 'gatinho', '#a0703a', '#f0c8a0', 1, { food: 'banana', pet: 'macaco', chance: .25 }],
  ['arara', 'Arara', 'dom', 'passarinho', '#ff3a3a', '#3a8aff', 1.2, { food: 'cacau', pet: 'arara', chance: .2 }],
  ['onca', 'Onça-pintada', 'hos', 'tigre', '#ffb13b', '#3a2a1a', 1.2, { drop: 'presa', n: 1 }],
  ['sapodardo', 'Sapo-dardo', 'hos', 'sapinho', '#3a8aff', '#ffe14a', 1, { drop: 'gosma', n: 1 }],
  ['garca', 'Garça', 'neu', 'gaivota', '#ffffff', '#ffd34d', 1.3, { fact: 'A garça fica parada horas esperando o peixe.' }],
  ['guaxinim', 'Guaxinim', 'dom', 'raposinha', '#8a8a9a', '#2a2a3a', 1, { food: 'peixe', pet: 'guaxinim', chance: .22 }],
  ['papagaio', 'Papagaio', 'dom', 'passarinho', '#3fd05a', '#ffe14a', 1.1, { food: 'fruta', pet: 'papagaio', chance: .25 }],
  ['foca', 'Foca', 'dom', 'gosma', '#8a9ab0', '#f0f4ff', 1.3, { food: 'sardinha', pet: 'foca', chance: .2 }],
  ['golfinho', 'Golfinho', 'neu', 'jacare', '#6ab0e8', '#ffffff', 1, { fact: 'Golfinhos dormem com metade do cérebro de cada vez.' }],
  ['salamandrinha', 'Salamandra', 'hos', 'cobra', '#ff7a2a', '#ffe14a', 1, { drop: 'enxofre', n: 1 }],
  ['brasa', 'Espírito de brasa', 'hos', 'fantasma', '#ff6a2a', '#ffe14a', 1, { drop: 'essencia', n: 1 }],
  ['corvo', 'Corvo', 'neu', 'pombo', '#1a1a2a', '#8a5aff', 1, { fact: 'Corvos lembram do rosto de quem foi gentil.' }],
  ['vagalume', 'Vaga-lume', 'neu', 'libelula', '#ffe36e', '#b0ff7a', .8, { fact: 'O vaga-lume acende para conversar com os amigos.' }],
  ['toupeira', 'Toupeira', 'dom', 'coelhinho', '#5a4a4a', '#ffb0c8', 1, { food: 'raiz', pet: 'toupeira', chance: .25 }],
  ['cristalino', 'Golem de cristal', 'hos', 'golempedra', '#8be9ff', '#ffffff', 1, { drop: 'cristalazul', n: 1 }],
  ['larva', 'Larva das minas', 'hos', 'cobra', '#e0b090', '#7a4a3a', 1, { drop: 'teia', n: 1 }],
  ['aranhaceg', 'Aranha das cavernas', 'hos', 'aranha', '#6a5a8a', '#ff4a8a', 1.2, { drop: 'teia', n: 1 }],
  ['mumia', 'Múmia', 'hos', 'esqueleto', '#e8d8b0', '#c8a060', 1, { drop: 'ossoantigo', n: 1 }],
  ['peixecego', 'Peixe-cego', 'neu', 'sapinho', '#d8e0f0', '#ff9ab0', 1, { fact: 'No escuro total, ele enxerga pelo tato.' }],
  ['abelha', 'Abelha', 'neu', 'borboleta', '#ffd23a', '#2a2a3a', .9, { fact: 'Numa ilha de girassóis, as abelhas nunca ficam sem trabalho.' }],
  ['tubarao', 'Tubarão', 'hos', 'jacare', '#6a7a8a', '#e8eef8', 1.6, { drop: 'presa', n: 2, swim: 1 }],
  ['aguaviva', 'Água-viva', 'hos', 'fantasma', '#ff9ad8', '#8be9ff', 1, { drop: 'gosma', n: 1, swim: 1 }],
  ['orca', 'Orca', 'hos', 'jacare', '#1a1a2a', '#ffffff', 2, { drop: 'presa', n: 2, swim: 1 }],
  ['baleia', 'Baleia', 'neu', 'jacare', '#3a5a8a', '#c8d8f0', 3, { fact: 'A baleia canta músicas que viajam quilômetros debaixo d\'água.', swim: 1 }],
  ['polvinho', 'Polvinho', 'neu', 'gosma', '#e85a4a', '#ffc0b0', 1, { fact: 'O polvo tem três corações e sangue azul.', swim: 1 }],
  ['peixeespada', 'Peixe-espada', 'neu', 'cobra', '#5a8ae8', '#e8f0ff', 1.3, { fact: 'O peixe-espada nada a mais de 90 km/h.', swim: 1 }],
  ['cavalomarinho', 'Cavalo-marinho', 'dom', 'sapinho', '#ffcf3d', '#ff9a3d', 1, { food: 'coral', pet: 'cavalomarinho', chance: .25, swim: 1 }],
  ['tartamar2', 'Tartaruga-marinha', 'neu', 'tartaruga', '#3fb0a0', '#c8e8b0', 1.4, { fact: 'Ela volta para a mesma praia onde nasceu para botar ovos.', swim: 1 }],
  ['anjinho', 'Anjinho celeste', 'neu', 'passarinho', '#ffffff', '#ffd34d', 1.1, { fact: 'Dizem que ele guarda o caminho para o Coração do Mundo.' }],
];
export const NEW_ANI = ANI_ROWS.map(([id, name, kind, base, col, acc, sc, extra]) => ({ id, name, kind, base, col, acc, sc, ...extra }));
// espécies hostis novas: vida, dano, xp, bolotas, volta em s, itens
export const NEW_FOE = {
  tubarao: { hp: 110, atk: 20, xp: 30, bol: 16, re: 140, drops: [['presa', .9, 1, 3], ['perola', .2, 1, 1]] }, aguaviva: { hp: 40, atk: 14, xp: 14, bol: 7, re: 90, drops: [['gosma', .8, 1, 2]] }, orca: { hp: 220, atk: 28, xp: 60, bol: 30, re: 240, drops: [['presa', 1, 2, 4], ['perolanegra', .1, 1, 1]] },
  coiote: { hp: 46, atk: 12, xp: 14, bol: 6, re: 90, drops: [['presa', .4, 1, 1]] },
  onca: { hp: 84, atk: 18, xp: 26, bol: 14, re: 140, drops: [['presa', .8, 1, 2]] },
  sapodardo: { hp: 30, atk: 10, xp: 10, bol: 5, re: 80, drops: [['gosma', .6, 1, 2]] },
  salamandrinha: { hp: 70, atk: 18, xp: 24, bol: 12, re: 120, drops: [['enxofre', .8, 1, 2], ['obsidiana', .2, 1, 1]] },
  brasa: { hp: 60, atk: 17, xp: 22, bol: 12, re: 120, drops: [['essencia', .4, 1, 1], ['carvao', .8, 1, 3]] },
  cristalino: { hp: 120, atk: 20, xp: 34, bol: 18, re: 160, drops: [['cristalazul', .9, 1, 2], ['cristal', .4, 1, 1]] },
  larva: { hp: 54, atk: 14, xp: 18, bol: 8, re: 100, drops: [['teia', .7, 1, 2]] },
  aranhaceg: { hp: 64, atk: 16, xp: 20, bol: 10, re: 110, drops: [['teia', .9, 1, 2], ['gosma', .3, 1, 1]] },
  mumia: { hp: 96, atk: 18, xp: 30, bol: 15, re: 150, drops: [['ossoantigo', .9, 1, 2], ['velacera', .5, 1, 2]] },
};
export const FOE_SPD = { tubarao: 2.6, aguaviva: 1.2, orca: 2.4, coiote: 2.4, onca: 2.6, sapodardo: 1.8, salamandrinha: 1.9, brasa: 1.7, cristalino: 1.1, larva: 1.5, aranhaceg: 2.1, mumia: 1.3 };
// salões das cavernas (coordenadas na região): o centro (64,48) é o salão de entrada; os outros viram salas ligadas por túneis
export const CAVE_HUB = { x: 64, y: 48 };
export const CAVE_ROOMS = [[24, 20], [100, 20], [24, 76], [100, 76], [64, 18], [64, 78], [22, 48], [106, 48]];
// onde cada bicho mora: [espécie, região, x, y, raio]
const SPAWN_ROWS = [
  ['cervoluz', 20, 30, 30, 3], ['cervoluz', 20, 96, 70, 3], ['fada', 20, 44, 60, 3], ['fada', 20, 84, 30, 3], ['fada', 20, 20, 80, 2], ['cogumonstro', 20, 100, 44, 3], ['lobosombrio', 20, 30, 70, 3], ['cogumonstro', 20, 60, 80, 2],
  ['coiote', 21, 30, 30, 3], ['coiote', 21, 80, 24, 3], ['tatu', 21, 50, 70, 2], ['tatu', 21, 110, 40, 2], ['urubu', 21, 64, 40, 3], ['escorpiao', 21, 20, 60, 2], ['escorpiao', 21, 70, 80, 2],
  ['macaco', 22, 30, 30, 3], ['macaco', 22, 70, 70, 3], ['arara', 22, 50, 22, 2], ['arara', 22, 100, 60, 2], ['onca', 22, 24, 70, 3], ['onca', 22, 110, 80, 3], ['sapodardo', 22, 80, 40, 2], ['cobra', 22, 60, 50, 2],
  ['garca', 23, 30, 30, 2], ['garca', 23, 90, 60, 2], ['guaxinim', 23, 60, 40, 2], ['caranguejo', 23, 80, 80, 2], ['jacare', 23, 100, 30, 3], ['caranguejo', 23, 20, 50, 2],
  ['gaivota', 18, 30, 30, 3], ['gatinho', 18, 40, 60, 2], ['garca', 18, 70, 80, 2],
  ['papagaio', 13, 30, 30, 2], ['macaco', 13, 96, 66, 2], ['papagaio', 13, 96, 26, 2], ['foca', 12, 48, 38, 2], ['gaivota', 12, 70, 40, 3], ['golfinho', 14, 40, 70, 3], ['foca', 14, 90, 24, 2], ['caranguejo', 14, 100, 70, 2],
  ['salamandrinha', 15, 40, 60, 2], ['brasa', 15, 90, 60, 2], ['salamandrinha', 15, 84, 30, 2], ['corvo', 16, 34, 48, 2], ['fantasma', 16, 90, 30, 2], ['esqueleto', 16, 90, 66, 2], ['golfinho', 17, 40, 40, 3],
  ['tartaruga', 19, 40, 60, 2], ['tartaruga', 19, 88, 60, 2], ['caranguejo', 19, 64, 70, 2], ['anjinho', 24, 40, 50, 2], ['anjinho', 24, 90, 60, 2], ['cristalino', 24, 64, 66, 2],
  ...[[12, 90, 70], [12, 20, 80], [13, 64, 90], [14, 20, 50], [14, 110, 40], [16, 110, 80], [17, 30, 80], [17, 100, 20], [19, 20, 20], [19, 110, 86], [24, 16, 86], [41, 70, 70], [42, 70, 20], [43, 20, 70], [44, 60, 40], [45, 40, 60], [46, 80, 80], [47, 30, 20], [48, 64, 48], [2, 64, 90], [2, 110, 10]].flatMap(([r, x, y], k) => [[['baleia', 'tubarao', 'aguaviva', 'polvinho', 'peixeespada', 'cavalomarinho', 'tartamar2', 'orca', 'golfinho'][k % 9], r, x, y, 4], [['aguaviva', 'peixeespada', 'polvinho', 'tubarao', 'cavalomarinho'][k % 5], r, (x + 30) % 120 + 4, (y + 22) % 88 + 4, 3]]),
  ['abelha', 49, 50, 50, 3], ['abelha', 49, 80, 30, 3], ['borboleta', 49, 64, 60, 3], ['passarinho', 49, 40, 80, 2], ['abelha', 50, 50, 20, 3], ['abelha', 50, 84, 50, 3], ['borboleta', 50, 64, 16, 3], ['coelhinho', 50, 40, 30, 2], ['passarinho', 50, 90, 24, 2],
  // cavernas: cada uma com os seus moradores
  ...[25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39].flatMap((r, k) => {
    const set = [['morcego', 'aranhaceg', 'gosma', 'vagalume', 'toupeira'], ['larva', 'morcego', 'esqueleto', 'toupeira', 'vagalume'], ['cristalino', 'morcego', 'vagalume', 'gosma', 'toupeira'], ['peixecego', 'gosma', 'morcego', 'vagalume', 'aranhaceg'],
      ['esqueleto', 'mumia', 'fantasma', 'morcego', 'vagalume'], ['cogumonstro', 'vagalume', 'toupeira', 'gosma', 'larva'], ['cogumonstro', 'gosma', 'vagalume', 'toupeira', 'aranhaceg'], ['lobosombrio', 'morcego', 'fantasma', 'cristalino', 'vagalume'],
      ['mumia', 'esqueleto', 'peixecego', 'gosma', 'vagalume'], ['salamandrinha', 'brasa', 'golempedra', 'morcego', 'vagalume'], ['cristalino', 'golempedra', 'vagalume', 'morcego', 'toupeira'], ['aranhaceg', 'aranha', 'larva', 'aranhaceg', 'vagalume'],
      ['peixecego', 'gosma', 'morcego', 'cristalino', 'vagalume'], ['golempedra', 'brasa', 'esqueleto', 'cristalino', 'vagalume'], ['brasa', 'lobosombrio', 'cristalino', 'mumia', 'fantasma']][k];
    return CAVE_ROOMS.slice(0, 5).map(([x, y], i) => [set[i], r, x, y, 2]);
  }),
];
export const SPAWNS_X = SPAWN_ROWS;

/* ═════════ pets e ovos novos ═════════ */
export const NEW_PETS = {
  cavalomarinho: ['Cavalo-marinho', '#ffcf3d', 3], cervoluz: ['Cervo-de-luz', '#e8e0ff', 4], tatu: ['Tatu', '#a88a6a', 2], macaco: ['Macaquinho', '#a0703a', 3], arara: ['Arara', '#ff3a3a', 3], guaxinim: ['Guaxinim', '#8a8a9a', 3], papagaio: ['Papagaio', '#3fd05a', 2],
  foca: ['Foca', '#8a9ab0', 3], toupeira: ['Toupeira', '#5a4a4a', 2], tartamar: ['Tartaruga-marinha', '#3fb0a0', 4], dragaomagma: ['Dragãozinho de magma', '#ff5a2a', 7], krakenzinho: ['Krakenzinho', '#c04a8a', 7],
  entbebe: ['Ent bebê', '#5a8a3a', 6], fenixceleste: ['Fênix celeste', '#bfa8ff', 8], hidrinha: ['Hidrinha', '#2a8a7a', 7], espectro: ['Espectrinho', '#d8d0ff', 6], golemcristal: ['Golenzinho de cristal', '#8be9ff', 6],
};
export const NEW_PET_INFO = {
  cavalomarinho: { r: 'r', b: 'pesca', v: .08 }, tatu: { r: 'c', b: 'mina', v: .03 }, papagaio: { r: 'c', b: 'venda', v: .03 }, toupeira: { r: 'c', b: 'mina', v: .04 },
  macaco: { r: 'i', b: 'coleta', v: .06 }, guaxinim: { r: 'i', b: 'tesouro', v: .05 }, foca: { r: 'i', b: 'pesca', v: .06 },
  arara: { r: 'r', b: 'venda', v: .06 }, cervoluz: { r: 'r', b: 'luz', v: .12 }, tartamar: { r: 'r', b: 'sede', v: .1 },
  golemcristal: { r: 'e', b: 'desconto', v: .06 }, espectro: { r: 'e', b: 'escudo', v: .14 }, entbebe: { r: 'e', b: 'lenha', v: .14 },
  dragaomagma: { r: 'l', b: 'mina', v: .16 }, krakenzinho: { r: 'l', b: 'pesca', v: .16 }, hidrinha: { r: 'l', b: 'cacada', v: .16 }, fenixceleste: { r: 'l', b: 'vel', v: .12 },
};
// ovos de região: nunca saem dos arbustos (w: 0), só de ninhos especiais e de chefões
export const REGION_EGGS = [
  { id: 'mar', name: 'do mar', col: '#5ad0ff', w: 0, prizes: [{ k: 'pet', id: 'tartamar', w: 18 }, { k: 'pet', id: 'foca', w: 20 }, { k: 'item', id: 'perola', n: 3, w: 20 }, { k: 'item', id: 'coral', n: 6, w: 20 }, { k: 'bol', n: 400, w: 18 }, { k: 'pet', id: 'krakenzinho', w: 2 }] },
  { id: 'selva', name: 'da selva', col: '#3fc06a', w: 0, prizes: [{ k: 'pet', id: 'arara', w: 20 }, { k: 'pet', id: 'macaco', w: 22 }, { k: 'item', id: 'cacau', n: 8, w: 18 }, { k: 'item', id: 'esmeraldag', n: 1, w: 12 }, { k: 'bol', n: 400, w: 18 }, { k: 'pet', id: 'hidrinha', w: 2 }] },
  { id: 'vulcao', name: 'vulcânico', col: '#ff6a3a', w: 0, prizes: [{ k: 'item', id: 'obsidiana', n: 4, w: 20 }, { k: 'item', id: 'rubi', n: 1, w: 16 }, { k: 'bol', n: 700, w: 22 }, { k: 'pet', id: 'dragaozinho', w: 16 }, { k: 'pet', id: 'dragaomagma', w: 4 }] },
  { id: 'cristal', name: 'de cristal', col: '#bfe8ff', w: 0, prizes: [{ k: 'item', id: 'cristalazul', n: 4, w: 22 }, { k: 'item', id: 'safira', n: 1, w: 16 }, { k: 'pet', id: 'golem', w: 16 }, { k: 'pet', id: 'golemcristal', w: 8 }, { k: 'bol', n: 700, w: 20 }, { k: 'pet', id: 'toupeira', w: 18 }] },
  { id: 'nevoa', name: 'da névoa', col: '#b0b4d8', w: 0, prizes: [{ k: 'pet', id: 'espectro', w: 10 }, { k: 'item', id: 'essencia', n: 4, w: 24 }, { k: 'item', id: 'perolanegra', n: 1, w: 8 }, { k: 'bol', n: 700, w: 22 }, { k: 'pet', id: 'coruja', w: 20 }] },
  { id: 'lenda', name: 'de chefão', col: '#ffd34d', w: 0, prizes: [{ k: 'pet', id: 'dragaomagma', w: 12 }, { k: 'pet', id: 'krakenzinho', w: 12 }, { k: 'pet', id: 'entbebe', w: 14 }, { k: 'pet', id: 'fenixceleste', w: 8 }, { k: 'pet', id: 'hidrinha', w: 12 }, { k: 'pet', id: 'espectro', w: 14 }, { k: 'pet', id: 'golemcristal', w: 14 }, { k: 'item', id: 'estrela', n: 10, w: 14 }] },
];

/* ═════════ portais ═════════ */
export const PORTAL = { max: 6, nameMax: 18, near: 34 }; // até 6 portais por jogador; px para usar

/* ═════════ interiores ═════════ */
// cada sala ocupa uma célula de 25×19 da região 40; a porta de saída fica no meio da parede de baixo
export const ROOM = { w: 25, h: 19 };
export const roomOrigin = i => ({ x: 0 * 128 + (i % 5) * ROOM.w + 1, y: 9 * 96 + Math.floor(i / 5) * ROOM.h + 1 });
// [id do prédio, piso, tema]; os da Aurora vêm de BUILDINGS (city.mjs); os do Porto ficam no Porto
const ROOM_THEMES = {
  padaria: ['TL', 'bakery'], restaurante: ['WD', 'dine'], hotel: ['WD', 'hotel'], banco: ['TL', 'bank'], correios: ['WD', 'post'], biblioteca: ['WD', 'library'], hospital: ['TL', 'hospital'],
  escola: ['WD', 'school'], bombeiros: ['TL', 'garage'], delegacia: ['TL', 'office'], teatro: ['WD', 'stage'], estudio: ['WD', 'studio'], oficina: ['TL', 'garage'], rodoviaria: ['TL', 'office'],
  construtora: ['WD', 'workshop'], laboratorio: ['TL', 'lab'], floricultura: ['WD', 'flowers'], lojaveiculos: ['TL', 'garage'],
  taverna: ['WD', 'tavern'], estaleiro: ['WD', 'workshop'], capitania: ['WD', 'office'], museu: ['TL', 'museum'],
};
export const PORTO_ROOMS = [
  { id: 'taverna', name: 'Taverna do Polvo', x: 14, y: 24, shop: 'taverna' }, { id: 'estaleiro', name: 'Estaleiro do Porto', x: 32, y: 52, shop: 'estaleiro' },
  { id: 'capitania', name: 'Capitania dos Portos', x: 14, y: 52, shop: 'porto1' }, { id: 'museu', name: 'Museu das Profundezas', x: 32, y: 24, museum: 1 },
];

/* ═════════ geração das regiões novas ═════════ */
const sq = (x, y, a, b) => (x - a) * (x - a) + (y - b) * (y - b);
// mar aberto com ilhas: cada ilha = água rasa em volta, praia e o chão dela
function seaGen(c, isl, opt = {}) {
  const { T } = W, { rect, blob, set, at, nz } = c;
  rect(0, 0, 128, 96, T.O);
  for (let y = 0; y < 96; y++) for (let x = 0; x < 128; x++) if (nz(x, y, 61, .05) > .74) set(x, y, T.W); // bancos de areia e mar mais claro
  for (const o of isl) { blob(o.x, o.y, o.rx + 4, o.ry + 4, T.W, [T.O, T.W], o.x + 1, .3); if (o.reef) blob(o.x, o.y, o.rx + 7, o.ry + 6, T.CO, [T.O], o.x + 9, .5); }
  for (const o of isl) { blob(o.x, o.y, o.rx + 1.5, o.ry + 1.5, o.beach ?? T.S, null, o.x + 2, .35); blob(o.x, o.y, o.rx, o.ry, o.ground ?? T.G, [o.beach ?? T.S], o.x + 3, .4); }
  void at; void opt;
}
const clearRing = (c, x, y, r, v) => c.blob(x, y, r, r * .8, v, null, x * 7 + y, .2);
const warp = (c, x, y, id, dest, label, kind = 'escada', extra = {}) => c.prop({ k: 'warp', x, y, w: 2, h: 1, solid: false, warp: id, dest, label, kind, ...extra });

const GEN = {
  // 12 · Alto-Mar do Norte: Ilha do Farol e o Polvo Gigante
  12(c) { const { T } = W; seaGen(c, [{ x: 40, y: 34, rx: 10, ry: 7 }, { x: 64, y: 62, rx: 7, ry: 5, ground: T.S }, { x: 100, y: 30, rx: 4, ry: 3 }]);
    c.rect(37, 29, 6, 6, T.Z); c.prop({ k: 'farol', x: 38, y: 27, w: 3, h: 6, solid: true }); c.chest('farol', 46, 36, T.G);
    return { base: T.O, hub: { x: 40, y: 36 }, sail: true, land: T.G, nodes: () => { c.spaced('pesca', 14, [T.S], T.W, 6); c.spread('coqueiro', 6, [T.G, T.S]); c.spread('concha', 14, [T.S]); c.spaced('ostranegra', 2, [T.S], T.W, 20); c.spread('flor', 8, [T.G]); } }; },
  // 13 · Arquipélago Esmeralda: cinco ilhas de selva
  13(c) { const { T } = W, isl = [{ x: 30, y: 30, rx: 12, ry: 9 }, { x: 60, y: 50, rx: 11, ry: 9 }, { x: 96, y: 26, rx: 9, ry: 7 }, { x: 96, y: 68, rx: 11, ry: 8 }, { x: 28, y: 74, rx: 9, ry: 6 }].map(o => ({ ...o, ground: T.JG }));
    seaGen(c, isl); for (const o of isl) for (let y = o.y - o.ry; y <= o.y + o.ry; y++) for (let x = o.x - o.rx; x <= o.x + o.rx; x++) if (c.at(x, y) === T.JG && W.hash(x + 1536, y, 31) < .16 && sq(x, y, o.x, o.y) > 9) c.set(x, y, T.TR);
    c.chest('esmeralda', 96, 70, T.JG);
    return { base: T.O, hub: { x: 30, y: 30 }, sail: true, land: T.JG, nodes: () => { c.spread('bananeira', 14, [T.JG]); c.spread('abacaxi', 10, [T.JG]); c.spread('cacaueiro', 8, [T.JG]); c.spread('coqueiro', 10, [T.S, T.JG]); c.spaced('pesca', 12, [T.S], T.W, 6); c.spread('ninhoselva', 3, [T.JG]); c.spread('arbusto', 8, [T.JG]); } }; },
  // 14 · Recife de Coral: recifes rasos, bancos de areia
  14(c) { const { T } = W, isl = [{ x: 64, y: 48, rx: 10, ry: 7, ground: T.S, reef: true }, { x: 26, y: 24, rx: 5, ry: 4, ground: T.S, reef: true }, { x: 100, y: 72, rx: 6, ry: 4, ground: T.S, reef: true }, { x: 30, y: 74, rx: 4, ry: 3, ground: T.G, reef: true }, { x: 96, y: 22, rx: 5, ry: 4, ground: T.G, reef: true }];
    seaGen(c, isl); c.chest('recife', 30, 74, T.G);
    return { base: T.O, hub: { x: 64, y: 48 }, sail: true, land: T.S, nodes: () => { c.spaced('coral', 26, [T.S], T.CO, 3); c.spaced('coral', 10, [T.S], T.W, 4); c.spaced('perola', 8, [T.S], T.W, 8); c.spread('concha', 20, [T.S]); c.spaced('pesca', 14, [T.S], T.W, 6); c.spread('ninhomar', 3, [T.S]); c.spaced('ostranegra', 2, [T.S], T.W, 20); } }; },
  // 15 · Ilha Vulcânica: cinzas, lago de lava, obsidiana; entrada para o Rio de Lava
  15(c) { const { T } = W; seaGen(c, [{ x: 64, y: 48, rx: 34, ry: 26, ground: T.AS, beach: T.S }]);
    c.blob(64, 30, 11, 7, T.OB, [T.AS], 3, .3); c.blob(64, 30, 8, 5, T.V, null, 4, .3);
    for (const i of [0, 2]) c.line(64 + (i - 1) * 6, 36, 40 + i * 24, 64, 2, T.V, [T.AS]);
    for (let y = 22; y < 76; y++) for (let x = 30; x < 98; x++) if (c.at(x, y) === T.AS && W.hash(x + 1920, y + 96, 41) < .05) c.set(x, y, T.TR);
    c.rect(86, 52, 6, 5, T.AS); warp(c, 88, 52, 'vulcao-cv', 'cv34', 'Descer pelo túnel de lava', 'caverna'); c.chest('vulcao', 40, 40, T.AS);
    return { base: T.O, hub: { x: 64, y: 66 }, sail: true, land: T.AS, keep: [T.V, T.OB], nodes: () => { c.spread('obsidiana', 18, [T.AS]); c.spread('enxofre', 16, [T.AS]); c.spread('pedra', 10, [T.AS]); c.spread('ninhovulcao', 3, [T.AS]); c.spaced('pesca', 8, [T.S], T.W, 6); c.spread('carvao', 8, [T.AS]); } }; },
  // 16 · Ilha da Névoa: ruínas, túmulos; entrada das Catacumbas
  16(c) { const { T } = W; seaGen(c, [{ x: 64, y: 48, rx: 32, ry: 24, ground: T.Y, beach: T.S }]);
    for (let y = 24; y < 72; y++) for (let x = 32; x < 96; x++) { const t = c.at(x, y); if (t === T.Y && c.nz(x, y, 71, .1) > .6) c.set(x, y, T.D); if ((t === T.Y || t === T.D) && W.hash(x + 2048, y, 43) < .06) c.set(x, y, T.TR); }
    c.rect(54, 34, 20, 14, T.RU); for (let i = 0; i < 20; i++) { if (i % 5) { c.set(54 + i, 34, T.C); } } for (let j = 0; j < 14; j++) { if (j % 4) { c.set(54, 34 + j, T.C); c.set(73, 34 + j, T.C); } }
    for (let k = 0; k < 10; k++) c.prop({ k: 'tumulo', x: 40 + (k % 5) * 4, y: 56 + Math.floor(k / 5) * 4, w: 1, h: 1, solid: true });
    warp(c, 63, 40, 'nevoa-cv', 'cv29', 'Descer para as Catacumbas', 'caverna'); c.chest('nevoa', 70, 44, T.RU);
    return { base: T.O, hub: { x: 64, y: 62 }, sail: true, land: T.Y, nodes: () => { c.spread('ossada', 14, [T.Y, T.D]); c.spread('velas', 10, [T.RU, T.Y]); c.spread('cogumelo', 12, [T.D]); c.spread('ninhonevoa', 3, [T.Y, T.D]); c.spaced('pesca', 8, [T.S], T.W, 6); c.spread('lodo', 10, [T.Y]); } }; },
  // 17 · Fossa Abissal: quase só mar fundo e redemoinhos; um rochedo com altar
  17(c) { const { T } = W; seaGen(c, [{ x: 64, y: 48, rx: 8, ry: 6, ground: T.M, beach: T.S }, { x: 24, y: 20, rx: 3, ry: 2, ground: T.M }, { x: 104, y: 78, rx: 3, ry: 2, ground: T.M }]);
    for (let y = 0; y < 96; y++) for (let x = 0; x < 128; x++) if (c.at(x, y) === T.W && c.nz(x, y, 81, .05) < .55) c.set(x, y, T.O);
    for (const [x, y] of [[30, 60], [96, 30], [90, 66], [34, 34]]) c.prop({ k: 'redemoinho', x, y, w: 3, h: 3, solid: false });
    c.rect(62, 44, 4, 3, T.Z); c.prop({ k: 'altar', x: 63, y: 44, w: 2, h: 2, solid: true }); c.chest('abismo', 66, 50, T.M);
    return { base: T.O, hub: { x: 64, y: 50 }, sail: true, land: T.M, nodes: () => { c.spaced('pesca', 10, [T.S, T.M], T.W, 5); c.spaced('ostranegra', 3, [T.S, T.M], T.W, 6); c.spread('pedra', 6, [T.M]); } }; },
  // 18 · Porto da Aurora: cidade do cais, toda calçada
  18(c) { const { T } = W, { rect, set, prop } = c;
    rect(0, 0, 128, 96, T.K);
    for (let y = 0; y < 96; y++) { const sh = 64 + Math.round((c.nz(64, y, 91, .06) - .5) * 10); for (let x = sh; x < 128; x++) set(x, y, x < sh + 3 ? T.S : x < sh + 18 ? T.W : T.O); }
    rect(0, 43, 66, 5, T.A); rect(24, 0, 4, 96, T.A); rect(46, 0, 4, 96, T.A); for (const x of [24, 46]) rect(x, 43, 4, 5, T.X);
    // cais: três píeres de madeira
    for (const py of [20, 46, 72]) { rect(62, py, 30, 3, T.B); rect(88, py - 3, 3, 9, T.B); }
    rect(2, 2, 18, 12, T.Z); rect(52, 2, 10, 12, T.Z);
    for (const R of PORTO_ROOMS) { rect(R.x - 1, R.y - 1, 10, 10, T.K); prop({ k: 'predioX', id: R.id, name: R.name, x: R.x, y: R.y, w: 8, h: 6, solid: true }); c.reserve(R.x + 4, R.y + 4, 6); }
    prop({ k: 'barraca', x: 54, y: 30, w: 4, h: 3, solid: true, shop: 'estaleiro' }); prop({ k: 'barraca', x: 54, y: 58, w: 4, h: 3, solid: true, shop: 'porto1' });
    prop({ k: 'bancada', x: 8, y: 30, w: 3, h: 2, solid: true }); prop({ k: 'fogao', x: 8, y: 36, w: 2, h: 2, solid: true });
    prop({ k: 'farol', x: 110, y: 6, w: 3, h: 6, solid: true }); rect(104, 4, 14, 10, T.S); rect(108, 12, 6, 2, T.S);
    for (const [x, y] of [[20, 40], [44, 40], [20, 50], [44, 50], [10, 20], [36, 20], [10, 70], [36, 70]]) prop({ k: 'poste', x, y, w: 1, h: 1, solid: false });
    prop({ k: 'placa', x: 30, y: 40, w: 1, h: 1, solid: false, text: 'Porto da Aurora: compre ou fabrique um barco no estaleiro e navegue até as ilhas. Mar escuro é fundo: só barco de alto-mar.' });
    return { base: T.K, hub: { x: 26, y: 45 }, mat: T.A, roadW: 4, nodes: () => { c.spaced('pesca', 12, [T.B, T.S], T.W, 5); c.spread('flor', 10, [T.K]); } }; },
  // 19 · Ilha Tartaruga: uma ilha com forma de tartaruga
  19(c) { const { T } = W, isl = [{ x: 64, y: 44, rx: 22, ry: 15 }, { x: 64, y: 66, rx: 5, ry: 5 }, { x: 44, y: 30, rx: 5, ry: 4 }, { x: 84, y: 30, rx: 5, ry: 4 }, { x: 44, y: 58, rx: 5, ry: 4 }, { x: 84, y: 58, rx: 5, ry: 4 }];
    seaGen(c, isl); for (let y = 30; y < 60; y++) for (let x = 44; x < 86; x++) if (c.at(x, y) === T.G && ((x + y) % 9 === 0 || (x - y + 99) % 9 === 0) && sq(x, y, 64, 44) < 160) c.set(x, y, T.D);
    c.chest('tartaruga', 64, 68, T.G);
    return { base: T.O, hub: { x: 64, y: 52 }, sail: true, land: T.G, nodes: () => { c.spread('ninhomar', 5, [T.S]); c.spread('coqueiro', 10, [T.G, T.S]); c.spread('arbusto', 10, [T.G]); c.spread('flor', 10, [T.G]); c.spaced('pesca', 10, [T.S], T.W, 6); c.spread('concha', 14, [T.S]); } }; },
  // 20 · Floresta Encantada
  20(c) { const { T } = W; c.rect(0, 0, 128, 96, T.EN);
    for (let y = 0; y < 96; y++) for (let x = 0; x < 128; x++) if (c.nz(x, y, 101, .08) > .55 && W.hash(x, y + 384, 51) < .6) c.set(x, y, T.TR);
    c.blob(80, 56, 10, 7, T.S, null, 1, .3); c.blob(80, 56, 7, 4, T.W, null, 2, .3);
    for (const [cx, cy] of [[40, 30], [96, 26], [30, 60]]) { c.blob(cx, cy, 6, 5, T.EN, null, cx, .1); for (let a = 0; a < 12; a++) c.prop({ k: 'cogugigante', x: Math.round(cx + Math.cos(a / 12 * 6.283) * 5), y: Math.round(cy + Math.sin(a / 12 * 6.283) * 4), w: 1, h: 1, solid: true }); }
    c.rect(14, 82, 6, 5, T.EN); warp(c, 16, 82, 'encantada-cv', 'cv30', 'Entrar no Bosque de Raízes', 'caverna'); c.chest('encantada', 96, 26, T.EN);
    return { base: T.EN, hub: { x: 62, y: 46 }, mat: T.P, nodes: () => { c.spread('cogubrilho', 30, [T.EN]); c.spread('florlua', 22, [T.EN]); c.spread('arvore', 16, [T.EN]); c.spread('cogumelo', 16, [T.EN]); c.spread('raiz', 10, [T.EN]); c.spaced('pesca', 4, [T.S], T.W, 5); c.spread('arbusto', 10, [T.EN]); } }; },
  // 21 · Cânion Vermelho
  21(c) { const { T } = W; c.rect(0, 0, 128, 96, T.RS);
    for (let y = 0; y < 96; y++) for (let x = 0; x < 128; x++) { const n = c.nz(x, y, 111, .07); if (n > .62) c.set(x, y, T.C); else if (n < .3 && W.hash(x, y, 53) < .04) c.set(x, y, T.R); else if (W.hash(x + 3, y, 54) < .008) c.set(x, y, T.TR); }
    c.rect(100, 14, 7, 5, T.RS); warp(c, 102, 14, 'canion-cv', 'cv26', 'Descer para as Minas Esquecidas', 'caverna'); c.chest('canion', 20, 20, T.RS);
    for (let i = 0; i < 8; i++) c.prop({ k: 'trilho', x: 96 + i, y: 19, w: 1, h: 1, solid: false });
    return { base: T.RS, hub: { x: 62, y: 46 }, mat: T.P, nodes: () => { c.spread('cobre', 16, [T.RS]); c.spread('ferro', 12, [T.RS]); c.spread('rubi', 5, [T.RS]); c.spread('cacto', 18, [T.RS]); c.spread('osso', 12, [T.RS]); c.spread('pedra', 14, [T.RS]); c.spread('carvao', 8, [T.RS]); } }; },
  // 22 · Selva Tropical
  22(c) { const { T } = W; c.rect(0, 0, 128, 96, T.JG);
    for (let y = 0; y < 96; y++) for (let x = 0; x < 128; x++) if (c.nz(x, y, 121, .09) > .45 && W.hash(x, y + 384, 55) < .55) c.set(x, y, T.TR);
    c.line(0, 60, 128, 50, 4, T.W); c.wcost.v = 8;
    c.rect(24, 12, 24, 16, T.RU); c.rect(24, 12, 24, 1, T.C); c.rect(24, 12, 1, 16, T.C); c.rect(47, 12, 1, 16, T.C); for (const [x, y] of [[28, 16], [43, 16], [28, 24], [43, 24]]) c.set(x, y, T.R);
    c.rect(34, 27, 4, 2, T.RU); warp(c, 35, 18, 'selva-cv', 'cv33', 'Descer às Ruínas Afundadas', 'caverna'); c.chest('selva', 40, 22, T.RU);
    return { base: T.JG, hub: { x: 62, y: 40 }, mat: T.P, bridge: T.B, nodes: () => { c.spread('bananeira', 16, [T.JG]); c.spread('cacaueiro', 12, [T.JG]); c.spread('abacaxi', 12, [T.JG]); c.spread('esmeraldag', 4, [T.RU, T.JG]); c.spread('ninhoselva', 4, [T.JG]); c.spread('cogumelo', 10, [T.JG]); c.spaced('pesca', 8, [T.JG], T.W, 6); c.spread('arbusto', 12, [T.JG]); } }; },
  // 23 · Manguezal
  23(c) { const { T } = W; c.rect(0, 0, 128, 96, T.MG);
    for (let y = 0; y < 96; y++) for (let x = 0; x < 128; x++) { const n = c.nz(x, y, 131, .08); if (n > .6) c.set(x, y, T.W); else if (W.hash(x, y, 57) < .07) c.set(x, y, T.TR); }
    for (let y = 0; y < 96; y++) for (let x = 110; x < 128; x++) c.set(x, y, x > 118 ? T.O : T.W);
    c.chest('mangue', 64, 20, T.MG);
    return { base: T.MG, hub: { x: 60, y: 48 }, mat: T.B, bridge: T.B, roadW: 2, nodes: () => { c.spaced('junco', 24, [T.MG], T.W, 3); c.spread('lodo', 16, [T.MG]); c.spaced('perola', 6, [T.MG], T.W, 10); c.spaced('pesca', 16, [T.MG, T.B], T.W, 6); c.spread('cogumelo', 8, [T.MG]); c.spaced('ostranegra', 2, [T.MG], T.W, 20); } }; },
  // 24 · Ilha Celeste: o templo do fim
  24(c) { const { T } = W; seaGen(c, [{ x: 64, y: 48, rx: 28, ry: 22, ground: T.EN, beach: T.CR }]);
    c.rect(52, 22, 24, 18, T.RU); for (let i = 0; i < 24; i += 3) { c.set(52 + i, 22, T.C); } c.prop({ k: 'altar', x: 63, y: 26, w: 2, h: 2, solid: true });
    c.rect(60, 34, 8, 4, T.RU); warp(c, 63, 36, 'celeste-cv', 'cv39', 'Descer ao Coração do Mundo', 'caverna', { need: { item: 'nucleoceleste', text: 'O portal pede o Núcleo celeste (derrote o Guardião Celeste).' } }); c.chest('celeste', 76, 60, T.EN);
    return { base: T.O, hub: { x: 64, y: 62 }, sail: true, land: T.EN, nodes: () => { c.spread('cristal', 14, [T.EN, T.CR]); c.spread('cristalazul', 8, [T.EN]); c.spread('florlua', 16, [T.EN]); c.spread('cogubrilho', 12, [T.EN]); c.spaced('pesca', 8, [T.CR], T.W, 6); } }; },
  // 41–48 · Oceano Sem Fim: mar fundo, só uns rochedos e redemoinhos para quem atravessa
  ...Object.fromEntries([41, 42, 43, 44, 45, 46, 47, 48].map(i => [i, c => { const { T } = W; c.rect(0, 0, 128, 96, T.O); const h = W.hash(i, 7, 77);
    // ilhas pequenas espalhadas (as vizinhas da Ilha dos Girassóis ficam vazias de propósito)
    const ISL = { 41: [[34, 30, 9, 6, 'G'], [92, 64, 7, 5, 'N']], 42: [[30, 62, 10, 7, 'JG'], [96, 26, 6, 4, 'S']], 43: [[64, 44, 12, 8, 'Q'], [22, 18, 5, 4, 'G']], 46: [[40, 48, 11, 8, 'CR'], [100, 20, 6, 4, 'G']], 47: [[70, 36, 10, 7, 'Y'], [26, 74, 6, 5, 'G']] }[i];
    if (ISL) { seaGen(c, ISL.map(([x, y, rx, ry, g]) => ({ x, y, rx, ry, ground: T[g] }))); for (const [x, y, rx, ry] of ISL) for (let yy = y - ry; yy <= y + ry; yy++) for (let xx = x - rx; xx <= x + rx; xx++) if (W.hash(xx + i * 128, yy, 33) < .07 && (xx - x) ** 2 + (yy - y) ** 2 > 6 && ![T.O, T.W, T.S].includes(c.at(xx, yy))) c.set(xx, yy, T.TR); c.chest('ilha' + i, ISL[0][0], ISL[0][1], T[ISL[0][4]]);
      return { base: T.O, hub: { x: ISL[0][0], y: ISL[0][1] }, sail: true, land: T.G, nodes: () => { c.spread('coqueiro', 8, [T.S, T.G, T.JG]); c.spread('concha', 12, [T.S]); c.spaced('pesca', 8, [T.S], T.W, 6); c.spread('arbusto', 6, [T.G, T.JG]); c.spread('cristal', 4, [T.CR]); c.spread('gelo', 4, [T.N]); c.spread('cacto', 4, [T.Q]); c.spaced('ostranegra', 1, [T.S], T.W, 20); c.spread('ninhomar', 1, [T.S]); } }; }
    if (h < .6) { const x = 20 + Math.floor(h * 80), y = 20 + Math.floor(W.hash(i, 8, 77) * 50); c.blob(x, y, 3, 2, T.W, null, i, .3); c.blob(x, y, 1.6, 1.2, T.R, null, i + 1, .2); }
    if (W.hash(i, 9, 77) < .5) c.prop({ k: 'redemoinho', x: 30 + Math.floor(W.hash(i, 10, 77) * 60), y: 20 + Math.floor(W.hash(i, 11, 77) * 50), w: 3, h: 3, solid: false });
    return { base: T.O, hub: { x: 64, y: 48 }, sail: true }; }])),
  // 49–50 · Ilha dos Girassóis: uma ilha só, cortada ao meio pela borda das duas regiões (centro na emenda)
  49(c) { return sunflowerIsland(c, 49); },
  50(c) { return sunflowerIsland(c, 50); },
};
// a ilha imensa: ~110 × 150 quadradinhos de campos de girassol em fileiras, trilhas, colmeias, um moinho e o Girassol Gigante no meio
function sunflowerIsland(c, idx) {
  const { T } = W, top = idx === 49, cy = top ? 96 : 0, inIsle = (x, y, k = 0) => (x - 64) ** 2 / (54 + k) ** 2 + (y - cy) ** 2 / (78 + k) ** 2 + (c.nz(x, y, 141, .05) - .5) * .35 <= 1;
  for (let y = 0; y < 96; y++) for (let x = 0; x < 128; x++) c.set(x, y, inIsle(x, y) ? T.G : inIsle(x, y, 2) ? T.S : inIsle(x, y, 7) ? T.W : T.O);
  // campos: fileiras de girassóis gigantes (árvores) com corredores entre elas
  for (let y = 0; y < 96; y++) for (let x = 0; x < 128; x++) if (c.at(x, y) === T.G && inIsle(x, y, -6) && (y % 4 === 1 || y % 4 === 2) && (x + Math.floor(y / 4) * 3) % 11 > 1 && W.hash(x + 4000, y + idx, 9) < .82) c.set(x, y, T.TR);
  // trilhas em cruz e uma praça
  c.line(64, 0, 64, 96, 3, T.P, [T.G, T.TR]); c.line(14, top ? 70 : 26, 114, top ? 70 : 26, 3, T.P, [T.G, T.TR]);
  if (top) { c.blob(64, 84, 9, 7, T.Z, null, 3, .15); c.prop({ k: 'girassolgigante', x: 63, y: 82, w: 3, h: 3, solid: true }); c.chest('girassois', 70, 86, T.Z); }
  else { c.blob(64, 30, 7, 5, T.G, null, 5, .15); c.prop({ k: 'moinho', x: 62, y: 26, w: 4, h: 4, solid: true }); c.chest('girassois2', 58, 32, T.G); }
  for (const [x, y] of top ? [[40, 60], [88, 60], [52, 40], [76, 40]] : [[40, 40], [88, 40], [52, 60], [76, 60]]) c.prop({ k: 'colmeiax', x, y, w: 1, h: 1, solid: true });
  return { base: T.O, hub: { x: 64, y: top ? 90 : 6 }, sail: true, land: T.G, nodes: () => { c.spread('girassol', 140, [T.G]); c.spread('colmeia', 10, [T.G]); c.spread('flor', 40, [T.G]); c.spread('arbusto', 14, [T.G]); c.spaced('pesca', 10, [T.S], T.W, 7); c.spread('ninho', 8, [T.G]); } };
}
// 40 · interiores (gerados em roomsGen)

// cavernas: túneis de verdade. Paredes por todo lado, salões ligados ao salão de entrada, lagos, lava, cristais, musgo que brilha.
const CAVE_THEME = {
  stone: { floor: 'J', ores: [['pedra', 30], ['carvao', 18], ['ferro', 14], ['cristal', 6], ['cobre', 8]], deco: 'R', glow: 0 },
  mine: { floor: 'J', ores: [['ferro', 20], ['cobre', 18], ['carvao', 20], ['mitril', 6], ['ossada', 8]], deco: 'R', rails: 1 },
  crystal: { floor: 'CR', ores: [['cristal', 18], ['cristalazul', 16], ['safira', 4], ['ninhocristal', 2], ['pedra', 10]], deco: 'R', glow: 1 },
  lake: { floor: 'J', ores: [['pedra', 14], ['cristal', 6], ['perola', 6], ['cogubrilho', 10]], water: 9, deco: 'R' },
  crypt: { floor: 'RU', ores: [['ossada', 18], ['velas', 16], ['pedra', 8], ['ninhonevoa', 2]], deco: 'R', tombs: 1 },
  root: { floor: 'MS', ores: [['raiz', 24], ['cogubrilho', 18], ['cogumelo', 12], ['esmeraldag', 3]], deco: 'R', glow: 1 },
  shroom: { floor: 'MS', ores: [['cogubrilho', 26], ['cogumelo', 20], ['raiz', 8]], deco: 'R', glow: 1, giant: 1 },
  deep: { floor: 'J', ores: [['mitril', 10], ['ferro', 12], ['cristalazul', 8], ['ambar', 4]], chasm: 1, deco: 'R' },
  ruin: { floor: 'RU', ores: [['esmeraldag', 5], ['ossada', 10], ['velas', 10], ['cristal', 8]], water: 4, deco: 'R' },
  lava: { floor: 'AS', ores: [['obsidiana', 18], ['enxofre', 16], ['rubi', 5], ['ninhovulcao', 2], ['carvao', 10]], lava: 1, deco: 'OB' },
  web: { floor: 'J', ores: [['teia', 30], ['ossada', 8], ['pedra', 10]], deco: 'R', webs: 1 },
  forge: { floor: 'J', ores: [['mitril', 16], ['ferro', 16], ['carvao', 16], ['rubi', 3], ['safira', 3]], deco: 'OB', anvils: 1 },
  heart: { floor: 'CR', ores: [['mitril', 10], ['rubi', 5], ['safira', 5], ['esmeraldag', 5], ['cristalazul', 10]], lava: 1, deco: 'OB', glow: 1 },
};
// entradas: id da passagem na superfície → caverna (o par é criado aqui; a saída fica no salão de entrada)
export const CAVE_LINKS = { cv25: 'caverna0', cv27: 'caverna1', cv32: 'caverna2', cv26: 'canion-cv', cv29: 'nevoa-cv', cv30: 'encantada-cv', cv33: 'selva-cv', cv34: 'vulcao-cv', cv39: 'celeste-cv' };
function caveGen(c, idx) {
  const { T } = W, R = NEW_REGIONS[idx - 12], th = CAVE_THEME[R.theme], F = T[th.floor];
  c.rect(0, 0, 128, 96, T.JW);
  // cavernas "naturais": ruído
  for (let y = 2; y < 94; y++) for (let x = 2; x < 126; x++) if (c.nz(x, y, 200 + idx, .085) > .56) c.set(x, y, F);
  // salões: o de entrada no meio e oito ao redor (um deles é a arena do chefão, maior)
  const boss = BOSSES_X.find(b => b.reg === idx);
  c.blob(CAVE_HUB.x, CAVE_HUB.y, 8, 6, F, null, idx, .3);
  for (const [x, y] of CAVE_ROOMS) { const big = boss && Math.abs(boss.x - x) < 4 && Math.abs(boss.y - y) < 4; c.blob(x, y, big ? 12 : 6 + (W.hash(x, y, idx) * 4 | 0), big ? 9 : 5, F, null, x + y + idx, .35); }
  return { base: F, hub: { ...CAVE_HUB }, mat: F, roadW: 3, keep: [T.V, T.W],
    after: () => {
      for (const [x, y] of CAVE_ROOMS) c.road(CAVE_HUB.x, CAVE_HUB.y, x, y, 3, F);
      if (th.water) for (let i = 0; i < th.water; i++) { const x = 14 + Math.floor(c.rnd() * 100), y = 10 + Math.floor(c.rnd() * 76); if (Math.abs(x - 64) + Math.abs(y - 48) > 14) c.blob(x, y, 4 + c.rnd() * 6, 3 + c.rnd() * 4, T.W, [F], x, .4); }
      if (th.lava) for (let i = 0; i < 4; i++) { const x = 14 + Math.floor(c.rnd() * 100), y = 10 + Math.floor(c.rnd() * 76); if (Math.abs(x - 64) + Math.abs(y - 48) > 16) c.blob(x, y, 3 + c.rnd() * 4, 2 + c.rnd() * 3, T.V, [F], x, .4); }
      if (th.chasm) for (let i = 0; i < 5; i++) { const x = 14 + Math.floor(c.rnd() * 100), y = 10 + Math.floor(c.rnd() * 76); if (Math.abs(x - 64) + Math.abs(y - 48) > 16) c.blob(x, y, 3 + c.rnd() * 5, 2 + c.rnd() * 3, T.OB, [F], x, .5); }
      for (let y = 2; y < 94; y++) for (let x = 2; x < 126; x++) { const t = c.at(x, y); if (t !== F) continue; const h = W.hash(x + 4096, y + idx * 97, 61); if (h < .025) c.set(x, y, T[th.deco] ?? T.R); else if (th.floor !== 'MS' && h > .93) c.set(x, y, T.MS); else if (th.glow && h > .9) c.set(x, y, T.CR); }
      c.blob(CAVE_HUB.x, CAVE_HUB.y, 5, 4, F, null, idx + 3, .1);
      const surf = Object.entries(CAVE_LINKS).find(([k]) => k === 'cv' + idx); if (surf) warp(c, CAVE_HUB.x - 1, CAVE_HUB.y - 3, 'cv' + idx, surf[1], 'Subir para a superfície', 'escada');
      if (th.tombs) for (let k = 0; k < 14; k++) { const [x, y] = CAVE_ROOMS[k % 8]; c.prop({ k: 'tumulo', x: x - 3 + (k % 4) * 2, y: y + 3, w: 1, h: 1, solid: true }); }
      if (th.anvils) for (const [x, y] of CAVE_ROOMS.slice(0, 4)) c.prop({ k: 'bigorna', x: x + 2, y: y - 2, w: 2, h: 1, solid: true });
      if (th.rails) for (let i = -10; i <= 10; i++) c.prop({ k: 'trilho', x: CAVE_HUB.x + i, y: CAVE_HUB.y + 3, w: 1, h: 1, solid: false });
      if (th.giant) for (const [x, y] of CAVE_ROOMS) c.prop({ k: 'cogugigante', x: x + 4, y: y - 3, w: 1, h: 1, solid: true });
      for (const [x, y] of CAVE_ROOMS) if (W.hash(x, y, idx + 7) < .5) c.prop({ k: 'cristalluz', x: x - 4, y: y + 2, w: 1, h: 1, solid: true });
      if (idx === 39) c.prop({ k: 'altar', x: 63, y: 40, w: 2, h: 2, solid: true });
      c.chest('cv' + idx, CAVE_ROOMS[idx % 8][0] + 3, CAVE_ROOMS[idx % 8][1] + 1, F);
    },
    nodes: () => { for (const [type, n] of th.ores) c.spread(type, n, [F, T.MS, T.CR]); c.spread('cogumelo', 6, [F, T.MS]); if (th.water) c.spaced('pesca', 6, [F], T.W, 6); if (th.webs) c.spread('teia', 12, [F]); } };
}
// interiores: uma sala por prédio, com paredes, piso, móveis, balcão e a porta de saída
function roomsGen(c) {
  const { T } = W; c.rect(0, 0, 128, 96, T.WL);
  ROOM_LIST.forEach((R, i) => {
    const o = roomOrigin(i), ox = o.x, oy = o.y - 9 * 96, w = ROOM.w - 2, h = ROOM.h - 2, [fl, theme] = ROOM_THEMES[R.id] || ['WD', 'office'];
    c.rect(ox + 1, oy + 2, w - 2, h - 3, T[fl]); c.rect(ox + Math.floor(w / 2) - 1, oy + h - 1, 2, 1, T[fl]);
    warp(c, ox + Math.floor(w / 2) - 1, oy + h - 1, 'out-' + R.id, 'in-' + R.id, 'Sair', 'porta');
    furnish(c, theme, ox + 1, oy + 2, w - 2, h - 3, R);
  });
  return { base: T.WL, hub: { x: roomOrigin(0).x + 11, y: roomOrigin(0).y - 9 * 96 + 10 }, allReach: true };
}
// móveis de cada tema (props que o desenho conhece); tudo encostado nas paredes para sobrar corredor
function furnish(c, theme, x, y, w, h, R) {
  const P = (k, dx, dy, ww = 1, hh = 1, solid = true, extra = {}) => c.prop({ k: 'movel', m: k, x: x + dx, y: y + dy, w: ww, h: hh, solid, ...extra });
  P('balcao', Math.floor(w / 2) - 3, 3, 6, 1, true, { bld: R.id, ...(R.shop ? { shop: R.shop } : {}), ...(R.museum ? { museum: 1 } : {}) });
  P('tapete', Math.floor(w / 2) - 2, h - 5, 4, 3, false); P('planta', 0, 0); P('planta', w - 1, 0); P('quadro', 4, -1, 2, 1, false); P('quadro', w - 6, -1, 2, 1, false);
  const T2 = {
    bakery: () => { P('forno', 1, 0, 2, 2); P('forno', 4, 0, 2, 2); P('vitrine', w - 6, 0, 5, 1); P('mesa', 2, 7, 2, 1); P('mesa', w - 4, 7, 2, 1); },
    dine: () => { for (let k = 0; k < 6; k++) P('mesa', 2 + (k % 3) * 6, 6 + Math.floor(k / 3) * 4, 2, 1); P('fogaoind', 1, 0, 3, 1); },
    hotel: () => { for (let k = 0; k < 4; k++) P('cama', 1 + k * 5, 6, 2, 3); P('sofa', w - 5, 0, 4, 1); },
    bank: () => { P('cofre', 1, 0, 3, 2); P('cofre', w - 4, 0, 3, 2); P('fila', 4, 7, 1, 4, false); P('fila', w - 5, 7, 1, 4, false); },
    post: () => { P('estante', 1, 0, 4, 1); P('caixas', w - 5, 0, 4, 2); P('caixas', 1, 8, 2, 2); },
    library: () => { for (let k = 0; k < 4; k++) P('estante', 1 + k * 5, 6, 3, 1); P('estante', 1, 0, 4, 1); P('mesa', w - 4, 8, 2, 1); },
    hospital: () => { for (let k = 0; k < 3; k++) P('maca', 1 + k * 6, 7, 2, 3); P('armario', w - 4, 0, 3, 1); },
    school: () => { for (let k = 0; k < 6; k++) P('carteira', 3 + (k % 3) * 6, 6 + Math.floor(k / 3) * 3, 2, 1); P('lousa', 1, -1, 5, 1, false); },
    garage: () => { P('carro', 2, 6, 4, 3); P('ferramentas', 1, 0, 4, 1); P('pneus', w - 3, 6, 2, 2); },
    office: () => { P('mesa', 2, 6, 3, 1); P('mesa', w - 6, 6, 3, 1); P('armario', 1, 0, 3, 1); P('sofa', w - 6, 10, 4, 1); },
    stage: () => { P('palco', 2, 0, w - 4, 2); for (let k = 0; k < 8; k++) P('cadeira', 3 + (k % 4) * 4, 7 + Math.floor(k / 4) * 3, 1, 1); },
    studio: () => { P('camera', 3, 6, 1, 1); P('luzes', 1, 0, 2, 1); P('fundo', w - 7, 0, 5, 1); },
    workshop: () => { P('bancadaint', 1, 0, 4, 1); P('serra', w - 4, 6, 2, 2); P('toras', 1, 8, 3, 2); P('barcomod', w - 9, 8, 5, 2); },
    lab: () => { P('tubos', 1, 0, 4, 1); P('maquina', w - 4, 0, 3, 2); P('mesa', 4, 7, 4, 1); },
    flowers: () => { for (let k = 0; k < 6; k++) P('vaso', 1 + k * 3, 7, 1, 1); P('vitrine', w - 6, 0, 5, 1); },
    tavern: () => { for (let k = 0; k < 4; k++) P('mesa', 2 + (k % 2) * 10, 6 + Math.floor(k / 2) * 4, 3, 1); P('barril', 1, 0, 2, 2); P('barril', 4, 0, 2, 2); P('lareira', w - 5, -1, 4, 2); },
    museum: () => { for (let k = 0; k < 5; k++) P('expositor', 1 + k * 4, 7, 2, 1); P('fossil', w - 8, 0, 6, 2); },
  };
  (T2[theme] || T2.office)();
}
export let ROOM_LIST = []; // preenchido na instalação (prédios da Aurora + do Porto)

/* ═════════ instalação ═════════ */
const done = new WeakSet();
export function installExpansion(Wm, C) {
  if (done.has(Wm.ITEMS)) return; done.add(Wm.ITEMS); W = Wm;
  const { ITEMS, PRICE, NODE, HITS, HIT_TOOL, RECIPES, REGIONS, CHESTS, PETS, PET_INFO, EGG, ANI, FOE, ANI_SPAWNS, TOOLS, TIER_NAME, WEAPON, HIT_MUL, HOOKS, SHOPS } = Wm;
  REGIONS.forEach(r => { r.layer ||= 'surface'; });
  if (REGIONS.length === 12) REGIONS.push(...NEW_REGIONS.map(r => ({ ...r })));
  Object.assign(ITEMS, NEW_ITEMS); Object.assign(PRICE, NEW_PRICE); Object.assign(NODE, NEW_NODES); Object.assign(HITS, NEW_HITS); Object.assign(HIT_TOOL, NEW_HIT_TOOL);
  for (const b of BOSSES_X) { ITEMS[b.trophy] = [b.trophyName, b.trophyCol]; PRICE[b.trophy] = b.price; }
  RECIPES.push(...NEW_RECIPES.map(r => ({ ...r })));
  installWeapons(Wm); // arsenal (lote 8)
  // ferramentas lendárias
  TIER_NAME[5] = 'Lendária'; HIT_MUL[5] = .3; WEAPON.espada[5] = 40; WEAPON.machado[5] = 15; WEAPON.picareta[5] = 11; WEAPON.foice[5] = 8;
  for (const [k, cost] of Object.entries(TIER5)) if (TOOLS[k]) TOOLS[k].cost[5] = cost;
  // baús novos (abrem uma vez por dia)
  const CH = { farol: { estrela: 1, perola: 1, corda: 3 }, esmeralda: { esmeraldag: 1, banana: 6, cacau: 4 }, recife: { coral: 6, perola: 2 }, vulcao: { obsidiana: 4, rubi: 1, enxofre: 4 }, nevoa: { essencia: 2, velacera: 4, ossoantigo: 3 },
    abismo: { perolanegra: 1, estrela: 1 }, girassois: { semente: 30, mel: 8, estrela: 2 }, girassois2: { semente: 30, mel: 6, cristal: 4 }, tartaruga: { ovo_mar: 1, coco: 4 }, encantada: { florlua: 4, cogubrilho: 6, cristal: 2 }, canion: { cobre: 6, rubi: 1, osso: 4 }, selva: { esmeraldag: 1, cacau: 6, banana: 6 }, mangue: { perola: 2, junco: 8 }, celeste: { estrela: 3, cristalazul: 4 } };
  const CN = { farol: 'Baú do farol', esmeralda: 'Baú do náufrago', recife: 'Baú do recife', vulcao: 'Baú de obsidiana', nevoa: 'Baú assombrado', abismo: 'Baú do altar abissal', girassois: 'Baú do Girassol Gigante', girassois2: 'Baú do moinho', tartaruga: 'Baú do casco', encantada: 'Baú das fadas', canion: 'Baú do minerador', selva: 'Baú do templo', mangue: 'Baú do mangue', celeste: 'Baú celeste' };
  for (const [id, give] of Object.entries(CH)) CHESTS.push({ id, name: CN[id], give });
  for (const i of [41, 42, 43, 46, 47]) CHESTS.push({ id: 'ilha' + i, name: 'Baú do náufrago perdido', give: { estrela: 1, perola: 2, perolanegra: i === 46 ? 1 : 0, cristal: 2 } });
  for (let i = 25; i < 40; i++) { const th = NEW_REGIONS[i - 12].theme, ores = CAVE_THEME[th].ores; CHESTS.push({ id: 'cv' + i, name: 'Baú de ' + NEW_REGIONS[i - 12].name, give: { [ores[0][0] === 'ninhocristal' ? 'cristal' : NEW_NODES[ores[0][0]]?.item || NODE[ores[0][0]]?.item || 'pedra']: 4, cristal: 2, estrela: i === 39 ? 3 : 1 } }); }
  // lojas novas: estaleiro (barcos) e peixaria do porto
  if (C?.VEH) { const sells = {}; for (const [id, v] of Object.entries(C.VEH)) if (v.kind === 'boat' && v.cost) sells[C.vehItem(id)] = v.price || 999; SHOPS.estaleiro = { name: 'Estaleiro do Porto', sells: { ...sells, corda: 21, tabua: 15 }, bonus: { tabua: 1.3, corda: 1.3, coral: 1.4 } }; }
  SHOPS.taverna = { name: 'Taverna do Polvo', sells: { suco: 42, cha: 54, sopa: 54, peixeassado: 60, pao: 32 }, bonus: { peixeassado: 1.5, sopa: 1.4, suco: 1.4, lula: 1.5, atum: 1.4 } };
  SHOPS.porto1 = { name: 'Mercado do Porto', sells: { garrafa: 10, corda: 21, tocha: 18, vela: 30, lanterna: 160 }, bonus: { peixe: 1.4, atum: 1.6, lula: 1.6, arraia: 1.6, perola: 1.4, perolanegra: 1.3, coral: 1.5, concha: 1.5 } };
  // pets e ovos
  Object.assign(PETS, NEW_PETS); Object.assign(PET_INFO, NEW_PET_INFO);
  for (const e of REGION_EGGS) { if (!EGG.rar.some(r => r.id === e.id)) EGG.rar.push({ id: e.id, name: e.name.charAt(0).toUpperCase() + e.name.slice(1), col: e.col, w: 0 }); EGG.prizes[e.id] = e.prizes; }
  // bichos e chefões
  for (const a of NEW_ANI) { const b = ANI[a.base] || {}; ANI[a.id] = { ...b, ...a, name: a.name, kind: a.kind, sz: (b.sz || 1) * a.sc, x: { base: a.base, col: a.col, acc: a.acc, sc: a.sc }, id: a.id }; if (a.kind !== 'hos') delete ANI[a.id].drop; }
  Object.assign(FOE, NEW_FOE); for (const b of BOSSES_X) FOE_SPD[b.id] = 1.35;
  for (const b of BOSSES_X) {
    const base = ANI[b.base] || {}; ANI[b.id] = { ...base, id: b.id, name: b.name, kind: 'hos', boss: 1, sz: Math.min(4, (base.sz || 1) * b.sc * .8), drop: b.trophy, n: 1, x: { base: b.base, col: b.col, acc: b.acc, sc: b.sc, boss: 1 } }; delete ANI[b.id].night; delete ANI[b.id].day;
    FOE[b.id] = { hp: b.hp, atk: Math.round(b.atk * .75), xp: Math.round(b.hp / 6), bol: Math.round(b.hp / 8), re: 1200, boss: 1, drops: [['ovo_lenda', .25, 1, 1], ['essencia', 1, 2, 5], ['estrela', .6, 1, 2], ['cristal', 1, 3, 6], ['barramitril', .35, 1, 2]] };
  }
  const base0 = ANI_SPAWNS.length, abs = (r, x, y) => { const o = Wm.regOrigin(r); return [o.x + x, o.y + y]; };
  if (!ANI_SPAWNS.some(a => a.x7)) {
    SPAWNS_X.forEach(([sp, r, x, y, rad], i) => { const [hx, hy] = abs(r, x, y), h = Wm.hash(hx, hy, 9); ANI_SPAWNS.push({ id: base0 + i, sp, hx, hy, rx: rad * (.7 + h * .5), ry: rad * (.6 + h * .4), w: .08 + h * .1, p1: h * 6.28, p2: (1 - h) * 6.28, x7: 1 }); });
    BOSSES_X.forEach(b => { const [hx, hy] = abs(b.reg, b.x, b.y); ANI_SPAWNS.push({ id: ANI_SPAWNS.length, sp: b.id, hx, hy, rx: 1.5, ry: 1.2, w: .12, p1: 0, p2: 1, x7: 1 }); });
  }
  // interiores: prédios da Aurora (BUILDINGS) + Porto
  const B = HOOKS.cityData?.BUILDINGS || C?.BUILDINGS || [];
  ROOM_LIST = [...B.map(b => ({ id: b.id, name: b.name, city: 1 })), ...PORTO_ROOMS.map(r => ({ ...r, porto: 1 }))].slice(0, 25);
  // geradores: o world.mjs pergunta aqui pelas regiões que não conhece
  HOOKS.biome = idx => (idx >= 25 && idx < 40 ? c => caveGen(c, idx) : idx === 40 ? roomsGen : GEN[idx] || null);
  HOOKS.barrier = idx => (idx >= 25 && idx < 40 ? Wm.T.JW : idx >= 20 && idx <= 22 ? Wm.T.TR : idx === 23 ? Wm.T.TR : null);
  // depois do bioma: limpa o chão onde moram bichos e chefões e liga ao centro (nas regiões de terra e nas cavernas)
  HOOKS.afterRegion = (c, idx, out) => {
    if (idx === 11) return paveCity(c, Wm);
    if (idx < 12 || idx === 40) return; const o = Wm.regOrigin(idx), sea = Wm.layerOf(idx) === 'sea';
    for (const a of ANI_SPAWNS) { if (!a.x7 || Wm.regionIdx(a.hx, a.hy) !== idx || ANI[a.sp]?.swim) continue; const x = a.hx - o.x, y = a.hy - o.y, r = Math.max(2, Math.ceil(Math.max(a.rx, a.ry)) + 2);
      if (sea) { const T = Wm.T; c.blob(x, y, r + 1, r, T.S, [T.O, T.W, T.CO], x + y, .2); c.blob(x, y, r, r - 1, out.land ?? T.G, [T.S, T.TR, T.R, T.G, T.Y, T.D, T.JG, T.AS, T.EN, T.M, T.CR], x + y + 1, .2); continue; }
      c.blob(x, y, r, r, out.base, null, x * 3 + y, .2); c.road(out.hub.x, out.hub.y, x, y, 2, out.base); }
    // portas dos prédios do Porto: passagens para os interiores
    if (idx === 18) for (const R of PORTO_ROOMS) { c.rect(R.x + 3, R.y + 6, 2, 2, Wm.T.K); warp(c, R.x + 3, R.y + 6, 'in-' + R.id, 'out-' + R.id, 'Entrar · ' + R.name, 'porta'); }
  };
  // portas dos prédios da Aurora
  const city0 = HOOKS.city;
  if (city0 && !city0.x7) { HOOKS.city = (c, TT) => { city0(c, TT); for (const b of B) warp(c, b.x + 2, b.y + b.h - 1, 'in-' + b.id, 'out-' + b.id, 'Entrar · ' + b.name, 'porta'); }; HOOKS.city.x7 = 1; }
}
// Cidade Aurora calçada: ruas viram asfalto com faixa, a grama perto das ruas vira calçada, faixas de pedestre nos cruzamentos
// das avenidas principais e postes de luz em fila. Os terrenos de plantio e o miolo verde dos quarteirões continuam verdes.
function paveCity(c, Wm) {
  const { T } = Wm, A = new Uint8Array(128 * 96);
  for (let y = 0; y < 96; y++) for (let x = 0; x < 128; x++) if (c.at(x, y) === T.P) { c.set(x, y, T.A); A[y * 128 + x] = 1; }
  const nearA = (x, y, r) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < 128 && Y < 96 && A[Y * 128 + X]) return true; } return false; };
  for (let y = 0; y < 96; y++) for (let x = 0; x < 128; x++) if (c.at(x, y) === T.G && nearA(x, y, 2) && !(y >= 69 && y <= 88 && (x <= 59 || x >= 67))) c.set(x, y, T.K);
  for (let x = 61; x <= 64; x++) for (const y of [42, 43, 48, 49]) if (A[y * 128 + x]) c.set(x, y, T.X);
  for (let y = 44; y <= 47; y++) for (const x of [58, 59, 66, 67]) if (A[y * 128 + x]) c.set(x, y, T.X);
  for (let k = 4; k < 124; k += 10) for (const y of [42, 49]) if (c.at(k, y) === T.K) c.prop({ k: 'poste', x: k, y, w: 1, h: 1, solid: false });
  for (let k = 6; k < 92; k += 10) for (const x of [59, 66]) if (c.at(x, k) === T.K && Math.abs(k - 45) > 4) c.prop({ k: 'poste', x, y: k, w: 1, h: 1, solid: false });
}
// para onde uma passagem leva: o ponto em frente à passagem-par (px). Devolve null se o par não existe.
export function warpTarget(world, id) {
  const p = world.warps.get(id); if (!p) return null; const q = world.warps.get(p.dest); if (!q) return null; const TS = W.TS;
  const down = q.kind === 'porta' && q.y % 96 > 10 && W.layerOf(W.regionIdx(q.x, q.y)) === 'room' ? -1 : 1; // saindo de uma sala, aparece na frente do prédio
  return { x: (q.x + q.w / 2) * TS, y: (q.y + (down > 0 ? q.h + 1.2 : -0.6)) * TS, reg: W.regionIdx(q.x, q.y) };
}
