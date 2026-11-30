// Catálogo ampliado do Pingo Life 2: roupas, rostos, estampas, quarto e comidas em grande quantidade.
// Tudo é original (formas e cores genéricas com clima geek, pop, esporte e fantasia): nada copia
// personagens, logos ou obras de terceiros. Dados puros: o desenho fica em js/extra-look.mjs e
// js/extra-room.mjs, e o servidor só usa as linhas do catálogo.

const rows = [];            // [id, nome, preço, espaço, nível mínimo]
export const EXTRA_SPEC = {}; // id -> { slot, shape, c: [cores] }

// Cada lista: [chave, nome, cor1, cor2, cor3, preço, nível]
function add(slot, shape, list) {
  for (const [key, name, c1, c2, c3, price, lvl] of list) {
    const id = `x-${shape}-${key}`;
    rows.push([id, name, price, slot, lvl]);
    EXTRA_SPEC[id] = { slot, shape, c: [c1, c2 || c1, c3 || c2 || c1] };
  }
}

/* ───────── CABEÇA ───────── */
add('head', 'beanie', [
  ['neve', 'Gorro neve', '#eef3ff', '#9fb2e8', '#ff6f91', 14, 1], ['cereja', 'Gorro cereja', '#e8505b', '#ffd3d3', '#fff', 14, 1],
  ['oceano', 'Gorro oceano', '#2f7bff', '#bfe0ff', '#fff', 16, 2], ['floresta', 'Gorro floresta', '#2f9a68', '#c9f5df', '#ffe36e', 16, 2],
  ['neon', 'Gorro neon', '#ff3dcb', '#37e3d0', '#fff', 22, 4], ['carvao', 'Gorro carvão', '#2b2f55', '#7f86c8', '#ffd34d', 18, 3],
]);
add('head', 'wizard', [
  ['estelar', 'Chapéu de mago estelar', '#5b3bc4', '#ffd34d', '#8f6bff', 40, 6], ['aurora', 'Chapéu de mago aurora', '#1fb8a6', '#e8fff8', '#37e3d0', 46, 8],
  ['cosmico', 'Chapéu de mago cósmico', '#1c2466', '#c3a8ff', '#ff8fd0', 52, 10], ['carmim', 'Chapéu de mago carmim', '#b3243a', '#ffd34d', '#ff8f9c', 44, 7],
]);
add('head', 'cap', [
  ['retro', 'Boné retrô', '#e8505b', '#fff', '#262b52', 16, 2], ['marinho', 'Boné marinho', '#243a8a', '#fff', '#ffd34d', 16, 2],
  ['lima', 'Boné lima', '#9be83f', '#262b52', '#fff', 18, 3], ['rosa', 'Boné rosa', '#ff8fb0', '#fff', '#c93f78', 18, 3],
  ['grafite', 'Boné grafite', '#3a4256', '#9fb3ff', '#fff', 20, 4],
]);
add('head', 'tophat', [
  ['classica', 'Cartola clássica', '#262b52', '#ff6fa3', '#33396c', 30, 5], ['dourada', 'Cartola dourada', '#e8b028', '#fff2b0', '#b8870b', 60, 12],
  ['xadrez', 'Cartola xadrez', '#fff', '#262b52', '#8f95b8', 36, 8], ['magica', 'Cartola mágica', '#5b3bc4', '#ffd34d', '#2a1f66', 44, 9],
]);
add('head', 'crown', [
  ['ouro', 'Coroa de ouro', '#ffc83d', '#e8505b', '#fff2b0', 70, 12], ['prata', 'Coroa de prata', '#cfd6ee', '#5fb0ff', '#fff', 64, 11],
  ['cristal', 'Coroa de cristal', '#9fe8ff', '#fff', '#37b8e8', 80, 15], ['rubi', 'Coroa de rubi', '#ffc83d', '#e8305b', '#fff2b0', 76, 14],
  ['esmeralda', 'Coroa de esmeralda', '#ffc83d', '#2fd18c', '#fff2b0', 76, 14],
]);
add('head', 'spacehelm', [
  ['branco', 'Capacete astronauta', '#f4f6ff', '#5fb0ff', '#c9cde8', 50, 8], ['laranja', 'Capacete laranja', '#ff9a3d', '#8fe0ff', '#ffd9a8', 52, 9],
  ['neon', 'Capacete neon', '#8f6bff', '#37e3d0', '#e8dcff', 58, 11],
]);
add('head', 'knight', [
  ['aco', 'Elmo de aço', '#aab4c8', '#e8ecff', '#6f7a96', 44, 8], ['ouro', 'Elmo dourado', '#ffc83d', '#fff2b0', '#b8870b', 70, 13], ['obsidiana', 'Elmo obsidiana', '#2b2f55', '#8f6bff', '#171a3a', 62, 12],
]);
add('head', 'pirate', [
  ['classico', 'Chapéu pirata', '#262b52', '#ffd34d', '#fff', 30, 5], ['rosa', 'Chapéu pirata rosa', '#ff6fa3', '#fff', '#c93f78', 34, 6], ['fantasma', 'Chapéu pirata fantasma', '#9fb3ff', '#e8ecff', '#5b6bd1', 40, 9],
]);
add('head', 'cowboy', [
  ['couro', 'Chapéu de vaqueiro', '#c8924f', '#7a4a22', '#ffd34d', 26, 4], ['branco', 'Chapéu de vaqueiro branco', '#f4ecd8', '#b8955a', '#e8505b', 28, 5], ['preto', 'Chapéu de vaqueiro preto', '#2b2f55', '#8f95b8', '#ffd34d', 30, 6],
]);
add('head', 'party', [
  ['roxo', 'Chapéu de festa roxo', '#a58bff', '#ffe36e', '#fff', 10, 1], ['rosa', 'Chapéu de festa rosa', '#ff8fb0', '#fff', '#ffe36e', 10, 1], ['verde', 'Chapéu de festa verde', '#4fe3a8', '#ff6fa3', '#fff', 10, 1],
  ['dourado', 'Chapéu de festa dourado', '#ffc83d', '#e8505b', '#fff', 18, 3], ['arco', 'Chapéu de festa arco-íris', '#ff6fa3', '#37e3d0', '#ffe36e', 22, 5],
]);
add('head', 'ninja', [
  ['vermelha', 'Faixa ninja vermelha', '#e8505b', '#262b52', '#fff', 14, 2], ['azul', 'Faixa ninja azul', '#2f7bff', '#262b52', '#fff', 14, 2], ['preta', 'Faixa ninja preta', '#262b52', '#8f95b8', '#fff', 16, 3],
  ['verde', 'Faixa ninja verde', '#2f9a68', '#262b52', '#fff', 14, 2], ['dourada', 'Faixa ninja dourada', '#ffc83d', '#262b52', '#fff', 24, 6],
]);
add('head', 'catears', [
  ['preta', 'Orelhas de gato pretas', '#262b52', '#ff8fb0', '#fff', 22, 3], ['branca', 'Orelhas de gato brancas', '#f4f6ff', '#ffb4c8', '#fff', 22, 3], ['laranja', 'Orelhas de gato laranja', '#ff9a3d', '#ffd3b0', '#fff', 22, 3],
  ['rosa', 'Orelhas de gato rosa', '#ff8fb0', '#fff', '#fff', 24, 4], ['galaxia', 'Orelhas de gato galáxia', '#5b3bc4', '#ff8fd0', '#fff', 34, 8],
]);
add('head', 'bunnyears', [
  ['branca', 'Orelhas de coelho brancas', '#f4f6ff', '#ffb4c8', '#fff', 22, 3], ['rosa', 'Orelhas de coelho rosa', '#ff8fb0', '#ffd3e0', '#fff', 22, 3],
  ['marrom', 'Orelhas de coelho marrom', '#b8865a', '#ffd3b0', '#fff', 22, 3], ['azul', 'Orelhas de coelho azul', '#7fb8ff', '#e0f0ff', '#fff', 24, 4],
]);
add('head', 'horns', [
  ['demonio', 'Chifrinhos vermelhos', '#e8305b', '#7a1230', '#fff', 20, 3], ['dourados', 'Chifres dourados', '#ffc83d', '#b8870b', '#fff', 30, 7], ['gelo', 'Chifres de gelo', '#9fe8ff', '#37b8e8', '#fff', 30, 7],
]);
add('head', 'unicorn', [
  ['arco', 'Chifre de unicórnio', '#fff', '#ff6fa3', '#37e3d0', 44, 9], ['ouro', 'Chifre de unicórnio dourado', '#ffe27a', '#ffc83d', '#fff', 54, 11], ['gelo', 'Chifre de unicórnio gelado', '#e0f6ff', '#5fb0ff', '#fff', 50, 10],
]);
add('head', 'antlers', [
  ['marrom', 'Galhada', '#8a5a44', '#c89a74', '#fff', 26, 4], ['dourada', 'Galhada dourada', '#ffc83d', '#fff2b0', '#fff', 44, 10], ['gelo', 'Galhada congelada', '#bfe8ff', '#fff', '#fff', 40, 9],
]);
add('head', 'flowers', [
  ['primavera', 'Coroa de flores', '#ff8fb0', '#ffe36e', '#4fe3a8', 20, 2], ['girassol', 'Coroa de girassóis', '#ffd34d', '#8a5a44', '#4fe3a8', 22, 3],
  ['lavanda', 'Coroa de lavanda', '#a58bff', '#e8dcff', '#4fe3a8', 22, 3], ['sakura', 'Coroa de cerejeira', '#ffc4dc', '#fff', '#8a5a44', 26, 5],
]);
add('head', 'sprout', [
  ['verde', 'Brotinho', '#4fe3a8', '#2f9a68', '#fff', 8, 1], ['vermelho', 'Brotinho vermelho', '#ff6f91', '#c93f78', '#fff', 10, 2], ['dourado', 'Brotinho dourado', '#ffd34d', '#e8a028', '#fff', 16, 4],
]);
add('head', 'propeller', [
  ['vermelho', 'Boné de hélice vermelho', '#e8505b', '#ffd34d', '#2f7bff', 18, 3], ['azul', 'Boné de hélice azul', '#2f7bff', '#ffd34d', '#e8505b', 18, 3],
  ['arco', 'Boné de hélice arco-íris', '#ff6fa3', '#37e3d0', '#ffd34d', 26, 6], ['verde', 'Boné de hélice verde', '#4fe3a8', '#ffd34d', '#e8505b', 18, 3],
]);
add('head', 'viking', [
  ['classico', 'Capacete viking', '#aab4c8', '#f4ecd8', '#6f7a96', 40, 7], ['dourado', 'Capacete viking dourado', '#ffc83d', '#fff', '#b8870b', 60, 12], ['gelo', 'Capacete viking de gelo', '#bfe8ff', '#fff', '#5fb0ff', 52, 10],
]);
add('head', 'headset', [
  ['neon', 'Headset gamer neon', '#37e3d0', '#ff3dcb', '#262b52', 32, 5], ['rosa', 'Headset gamer rosa', '#ff6fa3', '#fff', '#262b52', 32, 5], ['lima', 'Headset gamer lima', '#b6ff4d', '#262b52', '#fff', 32, 5],
  ['branco', 'Headset gamer branco', '#f4f6ff', '#5fb0ff', '#8f95b8', 32, 5], ['ouro', 'Headset gamer dourado', '#ffc83d', '#262b52', '#fff', 50, 10],
]);
add('head', 'chef', [['branco', 'Gorro de chef', '#fff', '#dfe6ff', '#fff', 16, 2], ['vermelho', 'Gorro de chef vermelho', '#e8505b', '#ffd3d3', '#fff', 20, 3]]);
add('head', 'mushroom', [
  ['vermelho', 'Chapéu de cogumelo', '#e8505b', '#fff', '#f4ecd8', 22, 3], ['azul', 'Chapéu de cogumelo azul', '#5fb0ff', '#fff', '#f4ecd8', 24, 4], ['roxo', 'Chapéu de cogumelo roxo', '#8f6bff', '#ffe36e', '#f4ecd8', 26, 5],
]);
add('head', 'samurai', [
  ['vermelho', 'Elmo samurai', '#b3243a', '#ffc83d', '#262b52', 50, 9], ['preto', 'Elmo samurai negro', '#262b52', '#ffc83d', '#8f95b8', 54, 10],
]);
add('head', 'pharaoh', [['dourado', 'Adorno do faraó', '#ffc83d', '#2f7bff', '#fff', 48, 9], ['safira', 'Adorno do faraó safira', '#2f7bff', '#ffc83d', '#fff', 54, 10]]);
add('head', 'beret', [['vermelha', 'Boina vermelha', '#e8505b', '#b3243a', '#fff', 14, 2], ['preta', 'Boina preta', '#262b52', '#7f86c8', '#fff', 14, 2], ['verde', 'Boina verde', '#2f9a68', '#1a6a44', '#fff', 14, 2]]);
add('head', 'santa', [['festivo', 'Gorro festivo', '#e8505b', '#fff', '#fff', 18, 3], ['azul', 'Gorro festivo azul', '#2f7bff', '#fff', '#fff', 18, 3]]);
add('head', 'pumpkin', [['laranja', 'Chapéu de abóbora', '#ff9a3d', '#2f9a68', '#262b52', 24, 4], ['roxa', 'Chapéu de abóbora roxa', '#8f6bff', '#2f9a68', '#262b52', 26, 5]]);
add('head', 'straw', [['palha', 'Chapéu de palha', '#e8c878', '#e8505b', '#b8955a', 18, 2], ['praia', 'Chapéu de praia', '#f4ecd8', '#37e3d0', '#b8955a', 20, 3]]);
add('head', 'grad', [['preto', 'Capelo de formatura', '#262b52', '#ffd34d', '#fff', 26, 4], ['azul', 'Capelo azul', '#243a8a', '#ffd34d', '#fff', 26, 4]]);
add('head', 'tiara', [['prata', 'Tiara de prata', '#cfd6ee', '#ff8fd0', '#fff', 40, 7], ['rosa', 'Tiara rosa', '#ff8fb0', '#fff', '#ffd34d', 40, 7], ['ouro', 'Tiara de ouro', '#ffc83d', '#5fb0ff', '#fff', 56, 10]]);
add('head', 'laurel', [['ouro', 'Coroa de louros', '#ffc83d', '#e8a028', '#fff', 36, 7], ['verde', 'Coroa de louros verde', '#4fe3a8', '#2f9a68', '#fff', 30, 6]]);

/* ───────── ROSTO ───────── */
add('face', 'round', [
  ['preto', 'Óculos redondos', '#262b52', '#bfe0ff', '#fff', 14, 1], ['dourado', 'Óculos redondos dourados', '#ffc83d', '#fff2b0', '#fff', 22, 3], ['rosa', 'Óculos redondos rosa', '#ff6fa3', '#ffd3e0', '#fff', 16, 2],
  ['neon', 'Óculos redondos neon', '#37e3d0', '#bffff4', '#fff', 20, 4],
]);
add('face', 'square', [
  ['preto', 'Óculos quadrados', '#262b52', '#bfe0ff', '#fff', 14, 1], ['vermelho', 'Óculos quadrados vermelhos', '#e8505b', '#ffd3d3', '#fff', 16, 2], ['azul', 'Óculos quadrados azuis', '#2f7bff', '#bfe0ff', '#fff', 16, 2],
  ['transparente', 'Óculos de armação clara', '#e8ecff', '#fff', '#fff', 16, 2],
]);
add('face', 'shades', [
  ['preto', 'Óculos escuros', '#0b0e24', '#37e3d0', '#fff', 16, 2], ['espelhado', 'Óculos espelhados', '#9fb3ff', '#ff8fd0', '#fff', 24, 5], ['dourado', 'Óculos escuros dourados', '#3a2a1a', '#ffc83d', '#fff', 30, 7],
  ['rosa', 'Óculos escuros rosa', '#c93f78', '#ff8fb0', '#fff', 18, 3],
]);
add('face', 'hearts', [['rosa', 'Óculos de coração', '#ff6fa3', '#ffd3e0', '#fff', 20, 3], ['roxo', 'Óculos de coração roxo', '#8f6bff', '#e8dcff', '#fff', 20, 3]]);
add('face', 'stars', [['dourado', 'Óculos de estrela dourada', '#ffc83d', '#fff2b0', '#fff', 22, 4], ['azul', 'Óculos de estrela azul', '#5fb0ff', '#e0f0ff', '#fff', 22, 4]]);
add('face', 'goggles', [['piloto', 'Óculos de piloto', '#8a5a44', '#bfe0ff', '#c8924f', 30, 6], ['aviador', 'Óculos de aviador', '#aab4c8', '#ffd34d', '#6f7a96', 30, 6], ['steampunk', 'Óculos steampunk', '#b8870b', '#7fe8c8', '#7a4a22', 42, 9]]);
add('face', 'visor', [['neon', 'Visor virtual', '#262b52', '#37e3d0', '#ff3dcb', 54, 10], ['branco', 'Visor virtual branco', '#f4f6ff', '#5fb0ff', '#fff', 54, 10], ['ciber', 'Visor ciber', '#171a3a', '#ff3dcb', '#37e3d0', 64, 12]]);
add('face', 'monocle', [['dourado', 'Monóculo', '#ffc83d', '#fff', '#b8870b', 24, 5], ['prata', 'Monóculo prata', '#cfd6ee', '#fff', '#8f95b8', 22, 5]]);
add('face', 'eyepatch', [['preto', 'Tapa-olho pirata', '#262b52', '#8f95b8', '#fff', 14, 2], ['vermelho', 'Tapa-olho vermelho', '#e8505b', '#ffd3d3', '#fff', 14, 2]]);
add('face', 'domino', [
  ['vermelha', 'Máscara de herói vermelha', '#e8505b', '#fff', '#fff', 20, 3], ['azul', 'Máscara de herói azul', '#2f7bff', '#fff', '#fff', 20, 3], ['preta', 'Máscara de herói preta', '#262b52', '#8f95b8', '#fff', 22, 4],
  ['verde', 'Máscara de herói verde', '#2f9a68', '#fff', '#fff', 20, 3], ['dourada', 'Máscara de herói dourada', '#ffc83d', '#fff2b0', '#fff', 40, 9],
]);
add('face', 'anaglyph', [['3d', 'Óculos 3D', '#e8505b', '#37b8e8', '#fff', 16, 2]]);
add('face', 'mustache', [['classico', 'Bigodão', '#4a3126', '#7a5a46', '#fff', 14, 1], ['fino', 'Bigode fino', '#262b52', '#7f86c8', '#fff', 14, 1], ['ruivo', 'Bigode ruivo', '#c8602a', '#ff9a5a', '#fff', 14, 1], ['branco', 'Bigode branco', '#f4f6ff', '#c9cde8', '#fff', 16, 2]]);
add('face', 'beard', [['marrom', 'Barba', '#6a4630', '#a0785a', '#fff', 20, 3], ['branca', 'Barba branca', '#f4f6ff', '#c9cde8', '#fff', 22, 4], ['ruiva', 'Barba ruiva', '#c8602a', '#ff9a5a', '#fff', 22, 4]]);
add('face', 'clown', [['vermelho', 'Nariz de palhaço', '#e8305b', '#ffa0b0', '#fff', 8, 1], ['azul', 'Nariz de palhaço azul', '#2f7bff', '#bfe0ff', '#fff', 8, 1]]);
add('face', 'warpaint', [['azul', 'Pintura de guerra azul', '#2f7bff', '#fff', '#fff', 16, 3], ['vermelha', 'Pintura de guerra vermelha', '#e8305b', '#fff', '#fff', 16, 3], ['neon', 'Pintura de guerra neon', '#37e3d0', '#ff3dcb', '#fff', 22, 5]]);
add('face', 'surgical', [['azul', 'Máscara de proteção', '#bfe0ff', '#fff', '#8fb8e8', 8, 1], ['preta', 'Máscara preta', '#262b52', '#7f86c8', '#fff', 10, 2]]);
add('face', 'nosecat', [['rosa', 'Focinho de gato', '#ff8fb0', '#fff', '#262b52', 14, 2], ['preto', 'Focinho de gatinho preto', '#262b52', '#ff8fb0', '#fff', 14, 2]]);

/* ───────── PESCOÇO ───────── */
add('neck', 'scarf', [
  ['listrado', 'Cachecol listrado', '#e8505b', '#fff', '#2f7bff', 18, 2], ['verde', 'Cachecol verde', '#2f9a68', '#c9f5df', '#ffd34d', 18, 2], ['roxo', 'Cachecol roxo', '#8f6bff', '#e8dcff', '#fff', 20, 3],
  ['aurora', 'Cachecol aurora', '#37e3d0', '#ff8fd0', '#fff', 26, 6], ['dourado', 'Cachecol dourado', '#ffc83d', '#fff2b0', '#e8505b', 28, 7],
]);
add('neck', 'bowtie', [['vermelha', 'Gravata-borboleta vermelha', '#e8505b', '#fff', '#fff', 12, 1], ['azul', 'Gravata-borboleta azul', '#2f7bff', '#fff', '#fff', 12, 1], ['preta', 'Gravata-borboleta preta', '#262b52', '#8f95b8', '#fff', 14, 2], ['bolinhas', 'Gravata-borboleta de bolinhas', '#ff6fa3', '#fff', '#fff', 14, 2]]);
add('neck', 'tie', [['vermelha', 'Gravata vermelha', '#e8505b', '#fff', '#fff', 14, 2], ['azul', 'Gravata azul', '#243a8a', '#bfe0ff', '#fff', 14, 2], ['listrada', 'Gravata listrada', '#262b52', '#ffd34d', '#fff', 16, 3]]);
add('neck', 'pendant', [
  ['coracao', 'Colar de coração', '#ff6fa3', '#ffd3e0', '#fff', 16, 2], ['estrela', 'Colar de estrela', '#ffc83d', '#fff2b0', '#fff', 16, 2], ['lua', 'Colar de lua', '#cfd6ee', '#fff', '#fff', 18, 3],
  ['gema', 'Colar de gema', '#5fb0ff', '#e0f0ff', '#fff', 26, 6], ['chave', 'Colar de chave', '#ffc83d', '#b8870b', '#fff', 22, 5], ['cristal', 'Colar de cristal', '#a58bff', '#e8dcff', '#fff', 28, 7],
]);
add('neck', 'dogtag', [['prata', 'Plaquinha de prata', '#cfd6ee', '#8f95b8', '#fff', 14, 2], ['ouro', 'Plaquinha de ouro', '#ffc83d', '#b8870b', '#fff', 24, 5]]);
add('neck', 'bandana', [['vermelha', 'Lenço vermelho', '#e8505b', '#fff', '#fff', 12, 1], ['azul', 'Lenço azul', '#2f7bff', '#fff', '#fff', 12, 1], ['verde', 'Lenço verde', '#2f9a68', '#fff', '#fff', 12, 1], ['preto', 'Lenço preto', '#262b52', '#ff6fa3', '#fff', 14, 2]]);
add('neck', 'lei', [['tropical', 'Colar havaiano', '#ff6fa3', '#ffd34d', '#4fe3a8', 20, 3], ['azul', 'Colar havaiano azul', '#5fb0ff', '#fff', '#4fe3a8', 20, 3]]);
add('neck', 'headphonesneck', [['preto', 'Fone no pescoço', '#262b52', '#37e3d0', '#fff', 22, 3], ['branco', 'Fone branco no pescoço', '#f4f6ff', '#ff6fa3', '#fff', 22, 3], ['ouro', 'Fone dourado no pescoço', '#ffc83d', '#262b52', '#fff', 36, 8]]);
add('neck', 'ruff', [['branco', 'Gola real', '#fff', '#dfe6ff', '#fff', 30, 6], ['rosa', 'Gola rosa', '#ffc4dc', '#fff', '#fff', 30, 6]]);
add('neck', 'boa', [['rosa', 'Boá de plumas rosa', '#ff8fd0', '#fff', '#fff', 24, 4], ['azul', 'Boá de plumas azul', '#7fb8ff', '#fff', '#fff', 24, 4], ['arco', 'Boá de plumas arco-íris', '#ff6fa3', '#37e3d0', '#ffd34d', 34, 8]]);
add('neck', 'champion', [['ouro', 'Medalha campeã', '#ffc83d', '#e8505b', '#fff', 28, 6], ['prata', 'Medalha de prata', '#cfd6ee', '#2f7bff', '#fff', 22, 4], ['bronze', 'Medalha de bronze', '#c8814a', '#2f9a68', '#fff', 18, 3]]);

/* ───────── COSTAS ───────── */
add('back', 'cape', [
  ['heroi', 'Capa de herói vermelha', '#e8505b', '#ffd34d', '#fff', 30, 4], ['azul', 'Capa de herói azul', '#2f7bff', '#ffd34d', '#fff', 30, 4], ['roxa', 'Capa roxa', '#8f6bff', '#ffd34d', '#fff', 32, 5],
  ['real', 'Capa real', '#b3243a', '#fff', '#ffc83d', 54, 10], ['sombra', 'Capa das sombras', '#262b52', '#8f6bff', '#fff', 46, 9], ['estelar', 'Capa estelar', '#1c2466', '#ffd34d', '#c3a8ff', 60, 12],
]);
add('back', 'wings', [
  ['fada', 'Asas de fada', '#bfe8ff', '#ff8fd0', '#fff', 40, 6], ['dragao', 'Asas de dragão', '#2f9a68', '#7fe8c8', '#1a6a44', 60, 11], ['dourado', 'Asas douradas', '#ffe27a', '#ffc83d', '#fff', 70, 13],
  ['neon', 'Asas neon', '#37e3d0', '#ff3dcb', '#fff', 64, 12], ['sombra', 'Asas sombrias', '#262b52', '#8f6bff', '#171a3a', 50, 10], ['libelula', 'Asas de libélula', '#9fe8ff', '#fff', '#37b8e8', 44, 7],
]);
add('back', 'pack', [
  ['escolar', 'Mochila escolar', '#2f7bff', '#ffd34d', '#243a8a', 20, 2], ['rosa', 'Mochila rosa', '#ff6fa3', '#fff', '#c93f78', 20, 2], ['verde', 'Mochila verde', '#2f9a68', '#ffd34d', '#1a6a44', 20, 2],
  ['aventura', 'Mochila de aventura', '#c8924f', '#2f9a68', '#7a4a22', 30, 5],
]);
add('back', 'jetpack', [['laranja', 'Mochila a jato', '#ff9a3d', '#e8505b', '#cfd6ee', 56, 11], ['neon', 'Mochila a jato neon', '#8f6bff', '#37e3d0', '#cfd6ee', 62, 12], ['prata', 'Mochila a jato prata', '#cfd6ee', '#5fb0ff', '#8f95b8', 58, 11]]);
add('back', 'guitar', [['vermelha', 'Guitarra nas costas', '#e8505b', '#ffd3d3', '#7a4a22', 40, 7], ['azul', 'Guitarra azul nas costas', '#2f7bff', '#bfe0ff', '#7a4a22', 40, 7], ['preta', 'Guitarra preta nas costas', '#262b52', '#ffd34d', '#7a4a22', 44, 8]]);
add('back', 'swordback', [['aco', 'Espada nas costas', '#cfd6ee', '#7a4a22', '#ffd34d', 36, 6], ['energia', 'Espada de energia nas costas', '#37e3d0', '#e8fff8', '#262b52', 52, 10], ['rubi', 'Espada rubi nas costas', '#e8305b', '#ffa0b0', '#262b52', 52, 10]]);
add('back', 'balloons', [['festa', 'Balões de festa', '#ff6fa3', '#ffd34d', '#37e3d0', 20, 2], ['arco', 'Balões arco-íris', '#e8505b', '#2f7bff', '#4fe3a8', 22, 3]]);
add('back', 'quiver', [['marrom', 'Aljava com flechas', '#8a5a44', '#e8505b', '#ffd34d', 28, 5], ['verde', 'Aljava verde', '#2f9a68', '#ffd34d', '#8a5a44', 28, 5]]);
add('back', 'surf', [['azul', 'Prancha de surfe', '#37b8e8', '#fff', '#ffd34d', 26, 4], ['rosa', 'Prancha rosa', '#ff6fa3', '#fff', '#ffd34d', 26, 4], ['neon', 'Prancha neon', '#b6ff4d', '#ff3dcb', '#fff', 30, 6]]);
add('back', 'shell', [['verde', 'Casco de tartaruga', '#2f9a68', '#c9f5df', '#7a4a22', 24, 4], ['dourado', 'Casco dourado', '#ffc83d', '#fff2b0', '#b8870b', 40, 8]]);
add('back', 'tail', [['gato', 'Rabinho de gato', '#262b52', '#ff8fb0', '#fff', 16, 2], ['raposa', 'Rabo de raposa', '#ff9a3d', '#fff', '#fff', 22, 4], ['dragao', 'Cauda de dragão', '#2f9a68', '#ffd34d', '#fff', 36, 8]]);

/* ───────── MÃOS ───────── */
add('hand', 'energysword', [['ciano', 'Espada de energia ciano', '#37e3d0', '#e8fff8', '#262b52', 44, 8], ['rosa', 'Espada de energia rosa', '#ff3dcb', '#ffd3f4', '#262b52', 44, 8], ['verde', 'Espada de energia verde', '#b6ff4d', '#f0ffd0', '#262b52', 44, 8], ['dourada', 'Espada de energia dourada', '#ffd34d', '#fff6c0', '#262b52', 50, 10]]);
add('hand', 'sword', [['aco', 'Espada de aço', '#cfd6ee', '#7a4a22', '#ffd34d', 32, 5], ['ouro', 'Espada dourada', '#ffc83d', '#7a4a22', '#e8505b', 56, 11], ['gelo', 'Espada de gelo', '#bfe8ff', '#5fb0ff', '#fff', 48, 9]]);
add('hand', 'wand', [['estrela', 'Varinha de estrela', '#ffd34d', '#4a3b7a', '#fff', 20, 3], ['coracao', 'Varinha de coração', '#ff6fa3', '#4a3b7a', '#fff', 20, 3], ['lua', 'Varinha de lua', '#cfd6ee', '#4a3b7a', '#fff', 24, 4], ['cristal', 'Varinha de cristal', '#9fe8ff', '#4a3b7a', '#fff', 30, 6]]);
add('hand', 'staff', [['mago', 'Cajado de mago', '#8f6bff', '#7a4a22', '#e8dcff', 38, 7], ['natureza', 'Cajado da natureza', '#4fe3a8', '#7a4a22', '#c9f5df', 38, 7], ['fogo', 'Cajado de fogo', '#ff9a3d', '#7a4a22', '#ffe27a', 42, 8]]);
add('hand', 'mic', [['dourado', 'Microfone dourado', '#ffc83d', '#262b52', '#fff', 26, 4], ['rosa', 'Microfone rosa', '#ff6fa3', '#262b52', '#fff', 22, 3], ['retro', 'Microfone retrô', '#cfd6ee', '#262b52', '#e8505b', 28, 5]]);
add('hand', 'guitarhand', [['vermelha', 'Guitarra elétrica', '#e8505b', '#7a4a22', '#fff', 40, 7], ['azul', 'Guitarra azul', '#2f7bff', '#7a4a22', '#fff', 40, 7], ['neon', 'Guitarra neon', '#ff3dcb', '#37e3d0', '#fff', 50, 10]]);
add('hand', 'pad', [['retro', 'Controle retrô', '#3a3f78', '#e8505b', '#ffd34d', 18, 2], ['neon', 'Controle neon', '#171a3a', '#37e3d0', '#ff3dcb', 24, 4], ['branco', 'Controle branco', '#f4f6ff', '#5fb0ff', '#e8505b', 20, 3], ['ouro', 'Controle dourado', '#ffc83d', '#262b52', '#fff', 40, 9]]);
add('hand', 'balloon', [['vermelho', 'Balão vermelho', '#e8505b', '#fff', '#fff', 8, 1], ['azul', 'Balão azul', '#2f7bff', '#fff', '#fff', 8, 1], ['coracao', 'Balão de coração', '#ff6fa3', '#fff', '#fff', 12, 2], ['estrela', 'Balão de estrela', '#ffd34d', '#fff', '#fff', 12, 2]]);
add('hand', 'icecream', [['morango', 'Sorvete de morango', '#ff9fc8', '#e8b36a', '#fff', 10, 1], ['chocolate', 'Sorvete de chocolate', '#8a5a44', '#e8b36a', '#fff', 10, 1], ['menta', 'Sorvete de menta', '#7fe8c8', '#e8b36a', '#fff', 10, 1], ['tripla', 'Sorvete de três bolas', '#ffd34d', '#e8b36a', '#ff9fc8', 18, 4]]);
add('hand', 'flag', [['vermelha', 'Bandeirinha vermelha', '#e8505b', '#7a4a22', '#fff', 8, 1], ['azul', 'Bandeirinha azul', '#2f7bff', '#7a4a22', '#fff', 8, 1], ['pirata', 'Bandeira pirata', '#262b52', '#7a4a22', '#fff', 16, 3], ['xadrez', 'Bandeira de corrida', '#fff', '#262b52', '#7a4a22', 16, 3]]);
add('hand', 'umbrella', [['vermelho', 'Guarda-chuva vermelho', '#e8505b', '#7a4a22', '#fff', 16, 2], ['azul', 'Guarda-chuva azul', '#2f7bff', '#7a4a22', '#fff', 16, 2], ['arco', 'Guarda-chuva arco-íris', '#ff6fa3', '#7a4a22', '#37e3d0', 26, 5]]);
add('hand', 'lantern', [['dourada', 'Lanterna', '#ffd34d', '#7a4a22', '#fff6c0', 22, 3], ['azul', 'Lanterna azul', '#7fe8ff', '#4a5a7a', '#e8fcff', 24, 4], ['espiritos', 'Lanterna de espíritos', '#c3a8ff', '#4a3b7a', '#f0e8ff', 30, 6]]);
add('hand', 'book', [['magico', 'Livro mágico', '#8f6bff', '#ffd34d', '#fff', 22, 3], ['aventura', 'Diário de aventura', '#8a5a44', '#ffd34d', '#fff', 20, 2], ['quadrinhos', 'Gibi', '#e8505b', '#ffd34d', '#2f7bff', 18, 2]]);
add('hand', 'potion', [['rosa', 'Poção rosa', '#ff6fa3', '#cfd6ee', '#fff', 20, 3], ['verde', 'Poção verde', '#4fe3a8', '#cfd6ee', '#fff', 20, 3], ['azul', 'Poção azul', '#5fb0ff', '#cfd6ee', '#fff', 20, 3], ['dourada', 'Poção dourada', '#ffd34d', '#cfd6ee', '#fff', 32, 7]]);
add('hand', 'magnifier', [['detetive', 'Lupa de detetive', '#cfd6ee', '#7a4a22', '#bfe0ff', 18, 2]]);
add('hand', 'trophy', [['ouro', 'Troféu de ouro', '#ffc83d', '#b8870b', '#fff', 40, 8], ['prata', 'Troféu de prata', '#cfd6ee', '#8f95b8', '#fff', 30, 6], ['bronze', 'Troféu de bronze', '#c8814a', '#7a4a22', '#fff', 22, 4]]);
add('hand', 'boombox', [['neon', 'Caixa de som neon', '#171a3a', '#37e3d0', '#ff3dcb', 34, 6], ['retro', 'Radinho retrô', '#e8505b', '#cfd6ee', '#262b52', 30, 5]]);
add('hand', 'pizza', [['queijo', 'Fatia de pizza', '#ffd34d', '#e8505b', '#c8924f', 12, 1], ['calabresa', 'Pizza de calabresa', '#ffc83d', '#c8302b', '#c8924f', 14, 2]]);
add('hand', 'popcorn', [['classico', 'Balde de pipoca', '#e8505b', '#fff', '#ffe27a', 14, 2], ['azul', 'Balde de pipoca azul', '#2f7bff', '#fff', '#ffe27a', 14, 2]]);
add('hand', 'shield', [['aco', 'Escudo de aço', '#cfd6ee', '#8f95b8', '#ffd34d', 30, 5], ['heroi', 'Escudo de herói', '#2f7bff', '#e8505b', '#fff', 36, 7], ['dourado', 'Escudo dourado', '#ffc83d', '#b8870b', '#fff', 56, 11]]);
add('hand', 'camera', [['retro', 'Câmera retrô', '#262b52', '#cfd6ee', '#e8505b', 24, 3], ['instantanea', 'Câmera instantânea', '#ff8fb0', '#fff', '#262b52', 26, 4]]);
add('hand', 'telescope', [['latao', 'Luneta', '#c8924f', '#ffd34d', '#8a5a44', 24, 4], ['espacial', 'Telescópio', '#cfd6ee', '#5fb0ff', '#262b52', 34, 7]]);
add('hand', 'cupcake', [['morango', 'Cupcake', '#ff9fc8', '#c8924f', '#e8505b', 10, 1], ['chocolate', 'Cupcake de chocolate', '#8a5a44', '#c8924f', '#ffd34d', 12, 1]]);
add('hand', 'brush', [['arte', 'Pincel de artista', '#ff6fa3', '#7a4a22', '#fff', 16, 2], ['neon', 'Pincel neon', '#37e3d0', '#262b52', '#ff3dcb', 24, 4]]);
add('hand', 'fan', [['rosa', 'Leque rosa', '#ff8fb0', '#7a4a22', '#fff', 14, 2], ['azul', 'Leque azul', '#5fb0ff', '#7a4a22', '#fff', 14, 2]]);
add('hand', 'hammer', [['brinquedo', 'Martelo de brinquedo', '#ffd34d', '#e8505b', '#7a4a22', 12, 1], ['guerra', 'Martelo de guerra', '#8f95b8', '#7a4a22', '#cfd6ee', 36, 8]]);
add('hand', 'bubble', [['sabao', 'Varinha de bolhas', '#9fe8ff', '#ff8fd0', '#fff', 10, 1]]);

/* ───────── ESTAMPAS, EFEITOS, ROSTO (corpo) ───────── */
const PAT = [
  ['diagonal', 'Listras diagonais', 14, 2], ['bolonas', 'Bolonas', 16, 2], ['camuflagem', 'Camuflagem', 22, 4], ['espiral', 'Espiral', 20, 3], ['chamas', 'Chamas', 30, 7], ['circuito', 'Circuito', 32, 8],
  ['tigre', 'Listras de tigre', 26, 5], ['vaca', 'Manchas de vaquinha', 18, 3], ['faixas', 'Faixas arco-íris', 40, 10], ['pixel', 'Pixels', 30, 6], ['gibi', 'Meio-tom de gibi', 28, 6],
  ['favo', 'Favo de mel', 24, 5], ['escamas', 'Escamas', 28, 6], ['onca', 'Pintas de onça', 26, 5], ['zigzag', 'Zigue-zague', 20, 3], ['losangos', 'Losangos', 22, 4], ['nuvens', 'Nuvens', 20, 3],
  ['neve', 'Flocos de neve', 24, 5], ['lava', 'Rachaduras de lava', 36, 9], ['grama', 'Grama', 16, 2], ['constelacao', 'Constelações', 34, 8], ['ondas2', 'Ondas largas', 18, 3], ['listras-v', 'Listras verticais', 14, 2], ['patinhas', 'Patinhas', 20, 3],
];
for (const [k, name, price, lvl] of PAT) { const id = `x-pat-${k}`; rows.push([id, name, price, 'pattern', lvl]); EXTRA_SPEC[id] = { slot: 'pattern', shape: k, c: [] }; }
const AUR = [['faiscas', 'Faíscas', 30, 5], ['brasa', 'Chamas', 46, 10], ['cristais', 'Cristais de gelo', 42, 9], ['raios', 'Raios elétricos', 50, 11], ['petalas', 'Pétalas de cerejeira', 36, 7], ['pixels', 'Pixels flutuantes', 38, 8],
  ['cometas', 'Cometas', 52, 12], ['aneis', 'Anéis de energia', 44, 10], ['fantasmas', 'Fantasminhas', 34, 7], ['arcoiris', 'Rastro arco-íris', 60, 14], ['luzes', 'Luzes de festa', 32, 6], ['orbes', 'Orbes mágicos', 40, 9]];
for (const [k, name, price, lvl] of AUR) { const id = `x-aura-${k}`; rows.push([id, name, price, 'aura', lvl]); EXTRA_SPEC[id] = { slot: 'aura', shape: k, c: [] }; }
const TIPS = [['nota', 'Nota musical', 16, 3], ['orbe', 'Orbe brilhante', 18, 4], ['cristal', 'Cristal', 22, 5], ['laco', 'Laço', 14, 2], ['cereja', 'Cereja', 14, 2], ['antenaparab', 'Antena parabólica', 24, 5], ['bandeira', 'Bandeirinha', 14, 2],
  ['vela', 'Chama de vela', 18, 4], ['lua', 'Lua crescente', 20, 4], ['sol', 'Solzinho', 20, 4], ['sino', 'Sininho', 14, 2], ['faisca', 'Faísca', 22, 5], ['pirulito', 'Pirulito', 16, 3], ['trevo', 'Trevo', 18, 3]];
for (const [k, name, price, lvl] of TIPS) { const id = `x-tip-${k}`; rows.push([id, name, price, 'tip', lvl]); EXTRA_SPEC[id] = { slot: 'tip', shape: k, c: [] }; }
const EYES = [['x', 'Olhos de X', 12, 2], ['anime', 'Olhos brilhantes grandes', 26, 5], ['piscada', 'Piscadinha', 14, 2], ['espiral', 'Olhos em espiral', 16, 3], ['robo', 'Olhos de robô', 24, 5], ['laser', 'Olhos laser', 34, 9],
  ['choro', 'Olhos chorosos', 16, 3], ['bravo', 'Olhos bravos', 14, 2], ['decidido', 'Olhos decididos', 16, 3], ['pixel', 'Olhos de pixel', 22, 4], ['cifrao', 'Olhos de cifrão', 30, 7], ['gatinho', 'Olhos de gatinho fofo', 24, 5], ['sono', 'Olhos fechadinhos', 8, 1], ['luna', 'Olhos de lua', 26, 6]];
for (const [k, name, price, lvl] of EYES) { const id = `x-eyes-${k}`; rows.push([id, name, price, 'eyes', lvl]); EXTRA_SPEC[id] = { slot: 'eyes', shape: k, c: [] }; }
const MOUTH = [['vampiro', 'Presinhas de vampiro', 14, 3], ['maroto', 'Sorriso maroto', 12, 2], ['gargalhada', 'Gargalhada', 16, 3], ['assobio', 'Assobio', 10, 2], ['bico', 'Biquinho', 12, 2], ['aparelho', 'Aparelho', 14, 3], ['w', 'Boquinha em W', 10, 1], ['tubarao', 'Dentes de tubarão', 20, 5]];
for (const [k, name, price, lvl] of MOUTH) { const id = `x-mouth-${k}`; rows.push([id, name, price, 'mouth', lvl]); EXTRA_SPEC[id] = { slot: 'mouth', shape: k, c: [] }; }
const CHEEK = [['coracoes', 'Bochechas de coração', 14, 2], ['sakura', 'Bochechas de flor', 16, 3], ['tres', 'Três risquinhos', 12, 2], ['grandes', 'Blush grandão', 10, 1], ['glitter', 'Glitter', 22, 5], ['raios', 'Bochechas elétricas', 20, 4], ['lua', 'Bochechas de lua', 18, 4], ['gotas', 'Gotinhas', 14, 2]];
for (const [k, name, price, lvl] of CHEEK) { const id = `x-cheek-${k}`; rows.push([id, name, price, 'cheeks', lvl]); EXTRA_SPEC[id] = { slot: 'cheeks', shape: k, c: [] }; }
const OUT = [['neon-azul', 'Neon azul', 14, 2], ['neon-roxo', 'Neon roxo', 14, 2], ['neon-laranja', 'Neon laranja', 14, 2], ['vermelho', 'Vermelho vivo', 12, 2], ['preto', 'Preto profundo', 10, 1], ['ciano', 'Ciano gelado', 12, 2], ['prata', 'Prata', 18, 4], ['rubi', 'Rubi', 24, 6]];
export const EXTRA_OUTLINES = { 'x-out-neon-azul': { line: '#6fb2ff', glow: '#2f7bff' }, 'x-out-neon-roxo': { line: '#c9a8ff', glow: '#8f4bff' }, 'x-out-neon-laranja': { line: '#ffcf8a', glow: '#ff8a1f' }, 'x-out-vermelho': { line: '#ff8f9c', glow: '#e8305b' },
  'x-out-preto': { line: '#0a0e22', glow: '#1a2050' }, 'x-out-ciano': { line: '#bffff4', glow: '#37e3d0' }, 'x-out-prata': { line: '#e8ecff', glow: '#9fb3ff' }, 'x-out-rubi': { line: '#ff5a7a', glow: '#b3103a' } };
for (const [k, name, price, lvl] of OUT) rows.push([`x-out-${k}`, name, price, 'outline', lvl]);

/* ───────── CORES (corpo) ───────── */
const SK = [
  ['menta-gelada', 'Menta gelada', '#a8f0d8', { line: '#fff', glow: '#7fe8c8' }, 20, 4], ['oceano', 'Oceano profundo', '#1f5fd8', { dark: true, line: '#7fb8ff', glow: '#2f7bff', body0: '#2f7bff', body1: '#0a2a7a' }, 24, 5],
  ['nebulosa', 'Nebulosa', '#8f4bff', { dark: true, body0: '#c04bff', body1: '#2a1a7a', line: '#e8b8ff', glow: '#b04bff', stars: true }, 70, 14], ['lava', 'Lava', '#ff6a1f', { body0: '#ffd34d', body1: '#c8201f', line: '#ffe0a0', glow: '#ff5a1f' }, 44, 9],
  ['floresta', 'Floresta', '#2f9a68', { body0: '#7fe8a0', body1: '#145a3a', line: '#c9f5df', glow: '#4fe3a8' }, 22, 4], ['algodao', 'Algodão-doce', '#ff9fd8', { body0: '#ffd0f0', body1: '#8fd0ff', line: '#fff', glow: '#ff9fd8' }, 36, 7],
  ['rose', 'Ouro rosé', '#f0a89a', { body0: '#ffd8c8', body1: '#c8786a', line: '#fff0e8', glow: '#ffb8a8' }, 60, 11], ['prata', 'Prata', '#cfd6ee', { body0: '#f4f6ff', body1: '#8f95b8', line: '#fff', glow: '#cfd6ee' }, 54, 10],
  ['obsidiana', 'Obsidiana', '#1a1f3a', { dark: true, line: '#8f6bff', glow: '#6f4bff', body0: '#3a4070', body1: '#0a0d20' }, 40, 8], ['aurora', 'Aurora', '#37e3d0', { body0: '#7fffd8', body1: '#8f6bff', line: '#e8fff8', glow: '#37e3d0' }, 56, 12],
  ['cereja', 'Cereja', '#c8203a', { body0: '#ff6f8a', body1: '#8a0a28', line: '#ffc4d0', glow: '#ff4f6a' }, 22, 4], ['limonada', 'Limonada', '#f0e83f', { body0: '#fffa8a', body1: '#c8c81f', line: '#fffff0', glow: '#fff04f' }, 20, 3],
  ['uva', 'Uva', '#6a3fb8', { body0: '#a87fe8', body1: '#3a1a7a', line: '#d8c4ff', glow: '#8f5bff' }, 22, 4], ['neon-rosa', 'Neon rosa', '#ff3dcb', { dark: true, body0: '#ff6fe0', body1: '#8a0a7a', line: '#ffc4f4', glow: '#ff3dcb' }, 34, 7],
  ['neon-verde', 'Neon verde', '#7dff2e', { body0: '#d0ff8a', body1: '#2f9a1f', line: '#f0ffd0', glow: '#7dff2e' }, 34, 7], ['abismo', 'Abismo', '#0a1f5a', { dark: true, body0: '#1a3a9a', body1: '#030a24', line: '#4fa8ff', glow: '#1f6fff' }, 44, 10],
  ['ametista', 'Ametista', '#a06bd8', { body0: '#d8b8ff', body1: '#5a2a9a', line: '#f0e0ff', glow: '#b88bff' }, 40, 8], ['ambar', 'Âmbar', '#f0a01f', { body0: '#ffd070', body1: '#a05a0a', line: '#ffe8b0', glow: '#ffb82f' }, 30, 6],
  ['coral', 'Coral', '#ff7f6a', { body0: '#ffb8a8', body1: '#d8403a', line: '#ffe0d8', glow: '#ff8f7a' }, 24, 4], ['jade', 'Jade', '#2fb88a', { body0: '#7fe8c0', body1: '#0a6a4a', line: '#d0fff0', glow: '#4fe8b0' }, 32, 6],
  ['safira', 'Safira', '#2f4fd8', { dark: true, body0: '#6f8fff', body1: '#0a1a7a', line: '#bfd0ff', glow: '#4f6fff' }, 38, 8], ['rubi', 'Rubi', '#d8103a', { dark: true, body0: '#ff5a7a', body1: '#7a0a22', line: '#ffc0cc', glow: '#ff2f55' }, 38, 8],
  ['esmeralda', 'Esmeralda', '#10b868', { dark: true, body0: '#5ff0a0', body1: '#055a30', line: '#c0ffe0', glow: '#2fe88a' }, 38, 8], ['verao', 'Céu de verão', '#5fc8ff', { body0: '#bfeaff', body1: '#2f8ae8', line: '#fff', glow: '#7fd0ff' }, 18, 2],
  ['crepusculo', 'Crepúsculo', '#7a4fc8', { body0: '#ff9a7a', body1: '#4a2a9a', line: '#ffd0c0', glow: '#c06fff' }, 46, 9], ['magma', 'Magma', '#b81f0a', { dark: true, body0: '#ff8a2f', body1: '#5a0a05', line: '#ffd070', glow: '#ff5a1f' }, 54, 12],
  ['vidro', 'Vidro', '#bfe8ff', { body0: '#e8f8ff', body1: '#8fc8f0', line: '#fff', glow: '#bfe8ff' }, 40, 8], ['holo', 'Holográfico', '#ff6fa3', { anim: true }, 90, 20], ['areia', 'Areia', '#e8c890', { body0: '#fff0c8', body1: '#c8a060', line: '#fff8e0', glow: '#ffe0a0' }, 14, 2],
  ['marshmallow', 'Marshmallow', '#fff0f4', { body0: '#ffffff', body1: '#f0c8d8', line: '#fff', glow: '#ffd8e8' }, 16, 2], ['petroleo', 'Petróleo', '#1f4a5a', { dark: true, body0: '#3a8aa0', body1: '#0a2030', line: '#8fe0f0', glow: '#2fa8c8' }, 30, 6],
];
export const EXTRA_SKINS = {};
for (const [k, name, hex, o, price, lvl] of SK) { const id = `x-skin-${k}`; EXTRA_SKINS[id] = [hex, o]; rows.push([id, name, price, 'skin', lvl]); }

/* ───────── QUARTO ───────── */
add('bed', 'bed', [
  ['pirata', 'Cama de navio pirata', '#7a4a22', '#e8505b', '#fff', 50, 6], ['castelo', 'Cama de castelo', '#ffc4dc', '#ffd34d', '#ff6fa3', 56, 7], ['corrida', 'Cama de carro de corrida', '#e8505b', '#fff', '#262b52', 60, 8],
  ['nave', 'Cama de nave espacial', '#cfd6ee', '#37e3d0', '#5b6bd1', 70, 10], ['cogumelo', 'Cama de cogumelo', '#e8505b', '#fff', '#f4ecd8', 46, 5], ['gato', 'Cama de gatão', '#ff9a3d', '#fff', '#ffd3b0', 44, 5],
  ['retro', 'Cama pixel retrô', '#3a3f78', '#ff3dcb', '#37e3d0', 64, 9], ['floresta', 'Cama de floresta', '#2f9a68', '#ffe36e', '#7a4a22', 48, 6], ['neon', 'Cama neon', '#171a3a', '#ff3dcb', '#37e3d0', 80, 12], ['dourada', 'Cama real dourada', '#ffc83d', '#b3243a', '#fff', 110, 16],
]);
add('rug', 'rug', [
  ['coracao', 'Tapete de coração', '#ff8fb0', '#ffd3e0', '#fff', 16, 2], ['estrela', 'Tapete de estrela', '#ffd34d', '#fff2b0', '#e8a028', 20, 3], ['pixel', 'Tapete pixel', '#3a3f78', '#37e3d0', '#ff3dcb', 26, 5],
  ['nuvem', 'Tapete de nuvem', '#e8f2ff', '#bfe0ff', '#fff', 22, 4], ['gramado', 'Tapete de gramado', '#4fd18a', '#2f9a68', '#fff', 14, 2], ['arcoiris', 'Tapete arco-íris listrado', '#ff6fa3', '#37e3d0', '#ffd34d', 30, 6],
  ['xadrez', 'Tapete xadrez', '#262b52', '#e8ecff', '#8f95b8', 18, 3], ['vinil', 'Tapete de disco', '#171a3a', '#ff3dcb', '#ffd34d', 34, 7], ['galaxia', 'Tapete galáxia', '#1c2466', '#c3a8ff', '#ff8fd0', 44, 10], ['pelucia', 'Tapete de pelúcia', '#fff0f4', '#ffb4c8', '#fff', 24, 4],
  ['persa', 'Tapete persa', '#b3243a', '#ffc83d', '#fff', 40, 8], ['quadra', 'Tapete de quadra', '#e8a028', '#fff', '#8a5a44', 28, 6],
]);
add('plant', 'plant', [
  ['cacto', 'Cacto florido', '#4fe3a8', '#ff6fa3', '#c8814a', 14, 2], ['bambu', 'Bambu da sorte', '#7fe8a0', '#2f9a68', '#cfd6ee', 18, 3], ['monstera', 'Costela-de-adão', '#2f9a68', '#7fe8a0', '#c8814a', 24, 4],
  ['girassol', 'Girassol', '#ffd34d', '#8a5a44', '#c8814a', 20, 3], ['palmeira', 'Palmeirinha', '#4fe3a8', '#8a5a44', '#c8814a', 26, 5], ['carnivora', 'Planta carnívora', '#e8505b', '#2f9a68', '#c8814a', 30, 7],
  ['trevo', 'Trevo da sorte', '#4fe3a8', '#2f9a68', '#c8814a', 16, 2], ['lavanda', 'Lavanda', '#a58bff', '#4fe3a8', '#c8814a', 18, 3], ['cristal', 'Planta de cristal', '#9fe8ff', '#37b8e8', '#cfd6ee', 44, 10], ['cogumelos', 'Cogumelos brilhantes', '#ff6fa3', '#fff', '#c8814a', 34, 8],
]);
add('lamp', 'lamp', [
  ['neon-coracao', 'Neon de coração', '#ff3dcb', '#ffd3f4', '#fff', 34, 6], ['neon-estrela', 'Neon de estrela', '#ffd34d', '#fff6c0', '#fff', 34, 6], ['lanterna', 'Lanterna de papel', '#e8505b', '#ffd34d', '#7a4a22', 26, 4],
  ['disco', 'Globo de luz', '#cfd6ee', '#ff8fd0', '#37e3d0', 40, 8], ['vela', 'Velas', '#ffe27a', '#fff6c0', '#e8ecff', 16, 2], ['cristal', 'Luminária de cristal', '#9fe8ff', '#e8fcff', '#37b8e8', 46, 10],
  ['lua', 'Luminária de lua', '#fff0c0', '#ffd34d', '#cfd6ee', 38, 7], ['game', 'Letreiro GAME', '#37e3d0', '#ff3dcb', '#fff', 52, 11], ['estrelas', 'Projetor de estrelas', '#5b3bc4', '#ffd34d', '#c3a8ff', 56, 12], ['pendente', 'Pendente retrô', '#ffc83d', '#262b52', '#fff2b0', 28, 5],
]);
add('screen', 'screen', [
  ['crt', 'TV de tubo colorida', '#ff9a3d', '#37e3d0', '#262b52', 40, 5], ['console', 'Console retrô', '#cfd6ee', '#e8505b', '#262b52', 56, 8], ['aquario', 'Aquário', '#5fc8ff', '#ffd34d', '#ff6fa3', 60, 9],
  ['jukebox', 'Jukebox neon', '#ff3dcb', '#ffd34d', '#37e3d0', 90, 12], ['vitrola', 'Vitrola', '#8a5a44', '#262b52', '#ffd34d', 50, 7], ['notebook', 'Notebook', '#cfd6ee', '#5fb0ff', '#262b52', 48, 7],
  ['projetor', 'Telão de cinema', '#171a3a', '#e8ecff', '#ffd34d', 70, 11], ['arcade-neon', 'Fliperama neon', '#171a3a', '#37e3d0', '#ff3dcb', 110, 15],
]);
add('wall', 'poster', [
  ['espaco', 'Pôster de foguete', '#1c2466', '#ffd34d', '#ff6fa3', 12, 2], ['tesouro', 'Mapa do tesouro', '#e8d8a0', '#e8505b', '#7a4a22', 14, 2], ['pixelheroi', 'Pôster de herói pixel', '#3a3f78', '#ffd34d', '#37e3d0', 18, 3],
  ['rock', 'Pôster de show de rock', '#262b52', '#ff3dcb', '#ffd34d', 20, 4], ['sol', 'Paisagem ao amanhecer', '#ff9a7a', '#ffe27a', '#2f9a68', 18, 3], ['synth', 'Pôster de sol sintético', '#5b1a8a', '#ff3dcb', '#ffd34d', 24, 5],
  ['masmorra', 'Porta da masmorra', '#3a2a1a', '#ffd34d', '#8f95b8', 22, 4], ['dragao', 'Silhueta de dragão', '#1c2466', '#ff6a1f', '#ffd34d', 26, 6], ['skate', 'Pôster de skate', '#37e3d0', '#e8505b', '#262b52', 16, 2],
  ['constelacao', 'Mapa de constelações', '#0a1240', '#ffd34d', '#c3a8ff', 22, 4], ['disco', 'Disco de vinil', '#171a3a', '#ff6fa3', '#ffd34d', 18, 3], ['sakura', 'Cerejeira em flor', '#ffd8e8', '#ff8fb0', '#8a5a44', 20, 4],
  ['onda', 'Onda gigante', '#2f7bff', '#e8f4ff', '#ffd34d', 20, 4], ['montanha', 'Montanhas nevadas', '#7fb8ff', '#fff', '#2f9a68', 18, 3], ['robo', 'Pôster de robô', '#cfd6ee', '#37e3d0', '#e8505b', 20, 4],
  ['pocoes', 'Prateleira de poções', '#3a2a1a', '#ff6fa3', '#4fe3a8', 28, 6], ['trofeus', 'Prateleira de troféus', '#3a2a1a', '#ffc83d', '#cfd6ee', 36, 8], ['neon', 'Letreiro neon', '#171a3a', '#37e3d0', '#ff3dcb', 40, 9],
  ['luzinhas', 'Varal de luzinhas', '#fff6c0', '#ffd34d', '#ff8fb0', 16, 2], ['gato-peixe', 'Gato e peixinho', '#c3a8ff', '#ff9a3d', '#5fb0ff', 14, 2], ['retro-game', 'Pôster de jogo retrô', '#171a3a', '#e8505b', '#37e3d0', 24, 5],
]);

export const EXTRA_ROWS = rows;
export const EXTRA_BED_COVER = Object.fromEntries(Object.entries(EXTRA_SPEC).filter(([, s]) => s.shape === 'bed').map(([id, s]) => [id, s.c[1]]));

/* ───────── COMIDAS E BEBIDAS ───────── */
// [id, nome, preço, fome, alegria, energia, nível, forma, cor1, cor2, cor3, categoria]
const FD = [];
const food = (cat, shape, list) => { for (const [k, name, price, hunger, happy, energy, lvl, c1, c2, c3] of list) FD.push([`f-${shape}-${k}`, name, price, hunger, happy, energy, lvl, shape, c1, c2 || c1, c3 || c2 || c1, cat]); };
food('lanches', 'burger', [['classico', 'Hambúrguer', 6, 34, 4, 0, 3, '#c8924f', '#7a4a22', '#4fe3a8'], ['queijo', 'Cheeseburger', 7, 36, 5, 0, 4, '#c8924f', '#ffd34d', '#7a4a22'], ['duplo', 'Hambúrguer duplo', 10, 48, 6, 0, 8, '#c8924f', '#7a4a22', '#ffd34d'], ['veggie', 'Hambúrguer vegetal', 7, 32, 5, 0, 5, '#d8a85a', '#4fe3a8', '#8a5a44']]);
food('lanches', 'hotdog', [['classico', 'Cachorro-quente', 5, 30, 4, 0, 2, '#e8b36a', '#e8505b', '#ffd34d'], ['completo', 'Cachorro-quente completo', 7, 38, 5, 0, 5, '#e8b36a', '#e8505b', '#4fe3a8']]);
food('lanches', 'sandwich', [['queijo', 'Misto-quente', 4, 26, 2, 0, 1, '#e8c070', '#ffd34d', '#e8505b'], ['natural', 'Sanduíche natural', 5, 28, 3, 0, 2, '#f4e0b0', '#4fe3a8', '#e8505b'], ['club', 'Sanduíche club', 8, 40, 4, 0, 6, '#e8c070', '#e8505b', '#4fe3a8']]);
food('lanches', 'pizza', [['queijo', 'Fatia de pizza', 5, 32, 5, 0, 2, '#ffd34d', '#e8505b', '#c8924f'], ['calabresa', 'Pizza de calabresa', 6, 34, 5, 0, 3, '#ffc83d', '#c8302b', '#c8924f'], ['veggie', 'Pizza de legumes', 6, 32, 5, 0, 4, '#ffd34d', '#4fe3a8', '#c8924f'], ['doce', 'Pizza de chocolate', 7, 28, 12, 0, 6, '#8a5a44', '#ff6fa3', '#c8924f']]);
food('lanches', 'taco', [['carne', 'Taco', 5, 30, 4, 0, 3, '#f0c060', '#e8505b', '#4fe3a8'], ['peixe', 'Taco de peixe', 6, 32, 4, 0, 5, '#f0c060', '#ffd0b0', '#9be83f']]);
food('lanches', 'fries', [['batata', 'Batata frita', 4, 22, 6, 0, 2, '#ffd34d', '#e8505b', '#fff'], ['grande', 'Batata frita grande', 6, 32, 8, 0, 5, '#ffd34d', '#e8505b', '#fff'], ['rustica', 'Batata rústica', 6, 30, 6, 0, 6, '#e8b028', '#c8302b', '#fff']]);
food('lanches', 'nuggets', [['frango', 'Nuggets', 5, 28, 5, 0, 3, '#e8a028', '#ffd34d', '#e8505b']]);
food('lanches', 'sushi', [['salmao', 'Sushi de salmão', 7, 30, 6, 0, 6, '#fff', '#ff8a6a', '#262b52'], ['atum', 'Sushi de atum', 7, 30, 6, 0, 6, '#fff', '#e8305b', '#262b52'], ['rolinho', 'Rolinho de sushi', 6, 28, 5, 0, 5, '#262b52', '#fff', '#ff8a6a']]);
food('lanches', 'dumpling', [['gyoza', 'Guioza', 6, 30, 5, 0, 5, '#f4e0b0', '#c8924f', '#e8505b'], ['bao', 'Pãozinho no vapor', 5, 28, 5, 0, 4, '#fff', '#f4e0b0', '#c8924f']]);
food('lanches', 'skewer', [['carne', 'Espetinho', 5, 28, 3, 0, 3, '#c8602a', '#e8505b', '#4fe3a8'], ['frango', 'Espetinho de frango', 5, 28, 3, 0, 3, '#e8a028', '#ffd34d', '#4fe3a8'], ['legumes', 'Espetinho de legumes', 5, 24, 4, 0, 3, '#4fe3a8', '#e8505b', '#ffd34d']]);
food('lanches', 'pretzel', [['classico', 'Pretzel', 4, 24, 4, 0, 3, '#c8814a', '#fff', '#8a5a44']]);
food('lanches', 'popcorn', [['manteiga', 'Pipoca', 4, 16, 10, 0, 2, '#e8505b', '#fff', '#ffe27a'], ['caramelo', 'Pipoca de caramelo', 5, 18, 12, 0, 4, '#2f7bff', '#fff', '#e8a028']]);
food('pratos', 'bowl', [['arroz', 'Arroz e feijão', 5, 36, 2, 0, 2, '#fff', '#8a5a44', '#fff'], ['ramen', 'Lámen', 8, 46, 8, 0, 6, '#fff', '#ffd34d', '#e8505b'], ['salada', 'Salada', 4, 22, 2, 0, 1, '#4fe3a8', '#e8505b', '#ffd34d'], ['sopa', 'Sopa', 4, 26, 3, 0, 2, '#ff9a3d', '#fff', '#4fe3a8'], ['curry', 'Curry', 8, 44, 6, 0, 7, '#e8a028', '#fff', '#c8602a'], ['acai', 'Açaí', 7, 24, 14, 0, 4, '#6a2a8a', '#ffd34d', '#fff'], ['cereal', 'Cereal com leite', 4, 24, 6, 0, 1, '#ffd34d', '#fff', '#ff6fa3'], ['miojo', 'Macarrão instantâneo', 4, 28, 4, 0, 2, '#ffd34d', '#e8505b', '#fff']]);
food('pratos', 'spaghetti', [['molho', 'Espaguete', 7, 44, 5, 0, 5, '#ffe27a', '#e8505b', '#fff'], ['alho', 'Espaguete ao alho', 7, 42, 5, 0, 5, '#fff0b0', '#ffd34d', '#4fe3a8']]);
food('pratos', 'omelet', [['simples', 'Omelete', 4, 28, 3, 0, 2, '#ffd34d', '#fff2b0', '#e8505b'], ['queijo', 'Omelete de queijo', 5, 32, 4, 0, 3, '#ffc83d', '#fff6c0', '#ffd34d']]);
food('pratos', 'steak', [['bife', 'Bife', 9, 52, 4, 0, 8, '#8a3a2a', '#ffd3b0', '#4fe3a8'], ['frango', 'Coxa de frango', 7, 40, 4, 0, 5, '#e8a028', '#ffd3b0', '#fff']]);
food('pratos', 'bento', [['bento', 'Marmita colorida', 9, 50, 8, 0, 9, '#e8505b', '#fff', '#4fe3a8']]);
food('doces', 'cupcake', [['morango', 'Cupcake de morango', 4, 14, 14, 0, 2, '#ff9fc8', '#c8924f', '#e8505b'], ['chocolate', 'Cupcake de chocolate', 4, 14, 14, 0, 2, '#8a5a44', '#c8924f', '#ffd34d'], ['baunilha', 'Cupcake de baunilha', 4, 14, 14, 0, 2, '#fff0c0', '#c8924f', '#ff6fa3'], ['arco', 'Cupcake arco-íris', 6, 16, 18, 0, 6, '#37e3d0', '#c8924f', '#ff6fa3']]);
food('doces', 'donut', [['rosa', 'Rosquinha rosa', 4, 14, 14, 0, 2, '#ff9fc8', '#e8b36a', '#fff'], ['chocolate', 'Rosquinha de chocolate', 4, 14, 14, 0, 2, '#8a5a44', '#e8b36a', '#fff'], ['confete', 'Rosquinha de confete', 5, 14, 16, 0, 4, '#fff0f4', '#e8b36a', '#ff6fa3'], ['azul', 'Rosquinha azul', 5, 14, 16, 0, 4, '#7fb8ff', '#e8b36a', '#fff']]);
food('doces', 'cakeslice', [['chocolate', 'Fatia de bolo de chocolate', 6, 20, 16, 0, 4, '#8a5a44', '#fff0c0', '#e8505b'], ['morango', 'Fatia de bolo de morango', 6, 20, 16, 0, 4, '#ffd0e0', '#fff', '#e8505b'], ['cenoura', 'Bolo de cenoura', 5, 20, 14, 0, 3, '#e8802a', '#8a5a44', '#fff'], ['red', 'Bolo veludo vermelho', 8, 22, 18, 0, 7, '#c8203a', '#fff', '#c8203a']]);
food('doces', 'cookie', [['gotas', 'Cookie de chocolate', 3, 12, 8, 0, 1, '#e5a95a', '#6b3d1f', '#fff'], ['aveia', 'Cookie de aveia', 3, 14, 6, 0, 1, '#d8a85a', '#8a5a44', '#fff'], ['confete', 'Cookie de confete', 4, 12, 12, 0, 3, '#f0c070', '#ff6fa3', '#37e3d0']]);
food('doces', 'candy', [['bala', 'Bala', 2, 4, 12, 0, 1, '#ff6fa3', '#fff', '#fff'], ['pirulito', 'Pirulito', 2, 4, 12, 0, 1, '#ff9a3d', '#fff', '#e8505b'], ['gominhas', 'Balinhas de goma', 3, 6, 14, 0, 2, '#4fe3a8', '#ff6fa3', '#ffd34d'], ['algodao', 'Algodão-doce', 4, 8, 18, 0, 3, '#ffb4d8', '#fff', '#8fd0ff']]);
food('doces', 'chocolate', [['ao-leite', 'Barra de chocolate', 4, 14, 14, 0, 2, '#7a4a32', '#e8505b', '#ffd34d'], ['branco', 'Chocolate branco', 4, 14, 14, 0, 3, '#fff0d8', '#e8505b', '#ffd34d'], ['amargo', 'Chocolate amargo', 4, 12, 12, 0, 3, '#3a2218', '#e8505b', '#ffd34d']]);
food('doces', 'pudding', [['caramelo', 'Pudim', 5, 18, 12, 0, 3, '#e8a028', '#8a5a1a', '#fff'], ['morango', 'Pudim de morango', 5, 18, 12, 0, 4, '#ff9fc8', '#e8505b', '#fff']]);
food('doces', 'waffle', [['mel', 'Waffle com mel', 6, 24, 12, 0, 4, '#e8b36a', '#e8802a', '#ffd34d'], ['panqueca', 'Panqueca', 5, 24, 10, 0, 3, '#e8b36a', '#8a5a1a', '#ffd34d']]);
food('doces', 'macaron', [['rosa', 'Macaron rosa', 5, 10, 16, 0, 5, '#ff9fc8', '#fff0f4', '#fff'], ['pistache', 'Macaron de pistache', 5, 10, 16, 0, 5, '#9fe8a0', '#fff0f4', '#fff'], ['azul', 'Macaron azul', 5, 10, 16, 0, 5, '#9fd0ff', '#fff0f4', '#fff']]);
food('doces', 'icecream', [['chocolate', 'Sorvete de chocolate', 5, 10, 16, 0, 3, '#8a5a44', '#e5a95a', '#fff'], ['menta', 'Sorvete de menta', 5, 10, 16, 0, 3, '#7fe8c8', '#e5a95a', '#fff'], ['tripla', 'Sorvete de três bolas', 8, 12, 22, 0, 8, '#ffd34d', '#e5a95a', '#ff9fc8'], ['picole', 'Picolé', 3, 8, 12, 0, 2, '#ff6fa3', '#e8b36a', '#fff'], ['casquinha', 'Casquinha mista', 5, 10, 16, 0, 3, '#fff0c0', '#e5a95a', '#8a5a44']]);
food('doces', 'brigadeiro', [['classico', 'Brigadeiro', 3, 8, 14, 0, 1, '#4a2a1a', '#fff', '#fff'], ['morango', 'Brigadeiro de morango', 3, 8, 14, 0, 2, '#ff9fc8', '#fff', '#fff'], ['coco', 'Beijinho', 3, 8, 14, 0, 2, '#fff', '#fff', '#fff']]);
food('doces', 'pie', [['maca', 'Torta de maçã', 6, 22, 12, 0, 5, '#d8a85a', '#e8505b', '#fff'], ['limao', 'Torta de limão', 6, 22, 12, 0, 5, '#f0e83f', '#fff', '#d8a85a']]);
food('doces', 'honey', [['pote', 'Pote de mel', 5, 14, 12, 0, 3, '#ffc83d', '#8a5a1a', '#fff']]);
food('frutas', 'apple', [['vermelha', 'Maçã', 2, 14, 2, 0, 1, '#e8305b', '#4fe3a8', '#7a4a22'], ['verde', 'Maçã verde', 2, 14, 2, 0, 1, '#9be83f', '#4fe3a8', '#7a4a22'], ['dourada', 'Maçã dourada', 8, 24, 16, 0, 12, '#ffd34d', '#4fe3a8', '#ffc83d']]);
food('frutas', 'banana', [['banana', 'Banana', 2, 16, 2, 0, 1, '#ffd34d', '#c8a020', '#7a4a22']]);
food('frutas', 'melon', [['melancia', 'Fatia de melancia', 3, 16, 5, 0, 2, '#e8305b', '#4fe3a8', '#262b52'], ['melao', 'Melão', 3, 16, 4, 0, 2, '#ffc070', '#9be83f', '#fff']]);
food('frutas', 'grapes', [['roxa', 'Uvas', 3, 14, 4, 0, 2, '#6a3fb8', '#4fe3a8', '#7a4a22'], ['verde', 'Uvas verdes', 3, 14, 4, 0, 2, '#9be83f', '#4fe3a8', '#7a4a22']]);
food('frutas', 'cherry', [['cereja', 'Cerejas', 3, 10, 6, 0, 2, '#c8203a', '#4fe3a8', '#7a4a22']]);
food('frutas', 'orange', [['laranja', 'Laranja', 2, 14, 2, 0, 1, '#ff9a3d', '#4fe3a8', '#fff'], ['limao', 'Limão', 2, 8, 2, 0, 1, '#f0e83f', '#4fe3a8', '#fff'], ['tangerina', 'Tangerina', 2, 14, 3, 0, 1, '#ff8a1f', '#4fe3a8', '#fff']]);
food('frutas', 'pineapple', [['abacaxi', 'Abacaxi', 4, 20, 5, 0, 3, '#ffc83d', '#2f9a68', '#c8802a']]);
food('frutas', 'peach', [['pessego', 'Pêssego', 3, 14, 3, 0, 2, '#ffb08a', '#4fe3a8', '#e8805a'], ['pera', 'Pera', 3, 14, 3, 0, 2, '#b6e83f', '#4fe3a8', '#7a4a22'], ['manga', 'Manga', 4, 18, 5, 0, 3, '#ffa02a', '#e8505b', '#4fe3a8']]);
food('frutas', 'kiwi', [['kiwi', 'Kiwi', 3, 12, 3, 0, 2, '#9be83f', '#5a8a1f', '#fff'], ['fruta-dragao', 'Fruta-dragão', 6, 16, 8, 0, 7, '#ff3dcb', '#fff', '#262b52']]);
food('frutas', 'coconut', [['coco', 'Coco', 4, 14, 4, 0, 3, '#8a5a44', '#fff', '#e8f4ff']]);
food('frutas', 'avocado', [['abacate', 'Abacate', 4, 20, 3, 0, 3, '#4a8a1f', '#d8f08a', '#7a4a22']]);
food('frutas', 'corn', [['milho', 'Espiga de milho', 3, 18, 3, 0, 2, '#ffd34d', '#4fe3a8', '#fff']]);
food('frutas', 'carrot', [['cenoura', 'Cenoura', 2, 14, 1, 0, 1, '#ff8a1f', '#4fe3a8', '#fff'], ['brocolis', 'Brócolis', 2, 14, 1, 0, 1, '#2f9a68', '#7fe8a0', '#fff'], ['tomate', 'Tomate', 2, 12, 2, 0, 1, '#e8305b', '#4fe3a8', '#fff']]);
food('bebidas', 'cup', [['refri-cola', 'Refrigerante de cola', 3, 4, 10, 8, 1, '#4a2a1a', '#e8505b', '#fff'], ['refri-laranja', 'Refrigerante de laranja', 3, 4, 10, 8, 1, '#ff9a3d', '#e8505b', '#fff'], ['refri-uva', 'Refrigerante de uva', 3, 4, 10, 8, 1, '#8f4bff', '#e8505b', '#fff'], ['refri-limao', 'Refrigerante de limão', 3, 4, 10, 8, 1, '#b6ff4d', '#e8505b', '#fff'],
  ['suco-laranja', 'Suco de laranja', 3, 8, 6, 8, 1, '#ff9a3d', '#4fe3a8', '#fff'], ['suco-uva', 'Suco de uva', 3, 8, 6, 8, 1, '#6a3fb8', '#4fe3a8', '#fff'], ['suco-morango', 'Suco de morango', 3, 8, 6, 8, 1, '#ff6f91', '#4fe3a8', '#fff'], ['suco-abacaxi', 'Suco de abacaxi', 3, 8, 6, 8, 2, '#ffd34d', '#4fe3a8', '#fff'],
  ['suco-melancia', 'Suco de melancia', 3, 8, 6, 8, 2, '#ff4f6a', '#4fe3a8', '#fff'], ['limonada', 'Limonada', 3, 6, 6, 10, 1, '#f0f060', '#fff', '#4fe3a8'], ['agua', 'Copo d’água', 1, 2, 0, 6, 1, '#9fe8ff', '#fff', '#fff'], ['leite', 'Copo de leite', 2, 6, 4, 6, 1, '#fff', '#dfe6ff', '#fff'],
  ['verde', 'Suco verde', 4, 8, 2, 14, 3, '#7fe8a0', '#4fe3a8', '#fff'], ['agua-coco', 'Água de coco', 3, 6, 4, 12, 2, '#e8f4ff', '#fff', '#4fe3a8']]);
food('bebidas', 'milkshake', [['morango', 'Milkshake de morango', 5, 14, 14, 6, 3, '#ff9fc8', '#fff', '#e8505b'], ['chocolate', 'Milkshake de chocolate', 5, 14, 14, 6, 3, '#8a5a44', '#fff', '#e8505b'], ['baunilha', 'Milkshake de baunilha', 5, 14, 14, 6, 3, '#fff0c0', '#fff', '#e8505b'], ['azul', 'Milkshake azul', 6, 14, 16, 6, 5, '#7fb8ff', '#fff', '#ff6fa3']]);
food('bebidas', 'bubbletea', [['taro', 'Chá de bolhas de taro', 6, 10, 14, 10, 5, '#c3a8ff', '#262b52', '#fff'], ['matcha', 'Chá de bolhas matcha', 6, 10, 14, 10, 5, '#9be8a0', '#262b52', '#fff'], ['morango', 'Chá de bolhas de morango', 6, 10, 14, 10, 5, '#ff9fc8', '#262b52', '#fff'], ['leite', 'Chá de bolhas com leite', 6, 10, 14, 10, 5, '#e8c8a0', '#262b52', '#fff']]);
food('bebidas', 'mug', [['cafe', 'Café', 3, 4, 6, 24, 3, '#4a2a1a', '#fff', '#fff'], ['leite', 'Café com leite', 3, 6, 8, 20, 2, '#c8a070', '#fff', '#fff'], ['cha', 'Chá quentinho', 3, 4, 8, 14, 2, '#e8a028', '#fff', '#fff'], ['chocolate', 'Chocolate quente', 4, 8, 14, 12, 2, '#7a4a32', '#fff', '#fff'], ['capuccino', 'Capuccino', 4, 6, 12, 22, 4, '#c8a070', '#fff', '#fff']]);
food('bebidas', 'can', [['energia', 'Energético de frutas', 5, 2, 8, 34, 6, '#37e3d0', '#ff3dcb', '#fff'], ['energia-roxo', 'Energético roxo', 5, 2, 8, 34, 6, '#8f4bff', '#37e3d0', '#fff'], ['soda', 'Refri em lata', 3, 4, 10, 10, 2, '#e8505b', '#fff', '#fff'], ['soda-azul', 'Refri azul em lata', 3, 4, 10, 10, 2, '#2f7bff', '#fff', '#fff'], ['mate', 'Chá gelado em lata', 3, 4, 6, 16, 3, '#e8a028', '#fff', '#fff']]);
food('bebidas', 'smoothie', [['manga', 'Vitamina de manga', 5, 14, 8, 16, 4, '#ffa02a', '#fff', '#4fe3a8'], ['banana', 'Vitamina de banana', 4, 14, 6, 14, 3, '#ffe27a', '#fff', '#4fe3a8'], ['berry', 'Vitamina de frutas vermelhas', 6, 14, 10, 16, 5, '#c8203a', '#fff', '#4fe3a8'], ['tropical', 'Vitamina tropical', 6, 14, 10, 18, 6, '#ffd34d', '#ff6fa3', '#4fe3a8']]);
food('bebidas', 'bottle', [['sports', 'Bebida esportiva', 4, 2, 6, 28, 4, '#37e3d0', '#fff', '#2f7bff'], ['sports-laranja', 'Bebida esportiva laranja', 4, 2, 6, 28, 4, '#ff9a3d', '#fff', '#e8505b'], ['agua-gas', 'Água com gás', 2, 2, 4, 8, 2, '#bfe8ff', '#fff', '#fff'], ['guarana', 'Guaraná', 3, 4, 10, 12, 2, '#e8a028', '#e8505b', '#fff'], ['cha-gelado', 'Chá gelado de pêssego', 3, 4, 6, 14, 2, '#ffb08a', '#fff', '#fff']]);
food('bebidas', 'coctail', [['sem-alcool', 'Drink de frutas', 6, 8, 16, 10, 5, '#ff6fa3', '#ffd34d', '#4fe3a8'], ['azul', 'Drink azul', 6, 8, 16, 10, 5, '#37b8e8', '#ffd34d', '#4fe3a8'], ['pink', 'Drink rosa', 6, 8, 16, 10, 5, '#ff3dcb', '#ffd34d', '#4fe3a8'], ['sunset', 'Drink pôr do sol', 7, 8, 18, 12, 7, '#ff9a3d', '#e8305b', '#ffd34d']]);
food('bebidas', 'potionf', [['vida', 'Poção de vida', 10, 20, 12, 30, 10, '#e8305b', '#cfd6ee', '#fff'], ['energia', 'Poção de energia', 10, 10, 12, 40, 10, '#ffd34d', '#cfd6ee', '#fff'], ['alegria', 'Poção de alegria', 10, 10, 30, 12, 10, '#ff6fa3', '#cfd6ee', '#fff'], ['mana', 'Poção de mana', 10, 10, 14, 36, 10, '#5fb0ff', '#cfd6ee', '#fff']]);
food('doces', 'jelly', [['gelatina', 'Gelatina', 3, 10, 8, 0, 1, '#ff6f91', '#fff', '#fff'], ['uva', 'Gelatina de uva', 3, 10, 8, 0, 1, '#8f4bff', '#fff', '#fff'], ['limao', 'Gelatina de limão', 3, 10, 8, 0, 1, '#9be83f', '#fff', '#fff']]);
food('lanches', 'egg', [['cozido', 'Ovo cozido', 2, 14, 1, 0, 1, '#fff', '#ffd34d', '#fff'], ['frito', 'Ovo frito', 3, 18, 2, 0, 1, '#fff', '#ffd34d', '#fff']]);
food('lanches', 'cheese', [['queijo', 'Queijinho', 3, 16, 3, 0, 1, '#ffd34d', '#ffa02a', '#fff'], ['pao', 'Pão de queijo', 3, 18, 4, 0, 1, '#f0c060', '#ffd34d', '#fff']]);
food('lanches', 'croissant', [['manteiga', 'Croissant', 4, 22, 4, 0, 3, '#e8b050', '#c8802a', '#fff'], ['pao-frances', 'Pão francês', 2, 20, 2, 0, 1, '#e8b050', '#c8802a', '#fff']]);

export const EXTRA_FOODS = {};
export const FOOD_CATS = [['lanches', 'Lanches'], ['pratos', 'Pratos'], ['doces', 'Doces'], ['frutas', 'Frutas'], ['bebidas', 'Bebidas']];
for (const [id, name, price, hunger, happy, energy, minLevel, shape, c1, c2, c3, cat] of FD) {
  EXTRA_FOODS[id] = { id, name, price, hunger, happy, energy, minLevel, plural: name.toLowerCase(), shape, c: [c1, c2, c3], cat, drink: cat === 'bebidas' };
}
