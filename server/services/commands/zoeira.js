// Zoeira: pegadinhas que rodam NA TELA da vítima (motor em client/js/prank-engine.js).
// Só administrador dispara. Todo efeito termina sozinho e a vítima pode sair a qualquer
// momento apertando Esc 3 vezes. A conta precisa estar online (senão a piada se perde).
const { A, readArgs, adminGate, isOnline, emitUser, audited, tag } = require('./kit');
const { fail } = require('./shared');
const crypto = require('crypto');

const FACES = ['aleatorio', 'lume', 'tonho', 'marola', 'gregorio', 'maestro'];
const PERSONAS = ['padrao', 'meialua', 'duende', 'robo', 'sussurro', 'narrador'];
const SOUNDS = ['buzina', 'pum', 'vuvuzela', 'grilo', 'risada', 'alarme'];

// id, ícone+título, descrição, duração (ms), argumento extra opcional, resposta do Pingo
const PRANKS = [
  ['jumpscare', '👁️ Jumpscare do Meia-Lua', 'Um rosto do Meia-Lua aparece do nada, seco, com o som de susto do jogo. Sem aviso, sem crescendo.', 2400, A.choice('quem', 'Quem aparece', FACES, false), 'Ele só olhou.'],
  ['telaquebrada', '💥 Tela quebrada', 'A tela racha como no duto do Pingo Life: vidro estilhaçado, impacto e glitch.', 9000, null, 'A tela não aguentou.'],
  ['encolher', '🔬 Tela encolhendo', 'A interface vai encolhendo aos poucos, sem aviso, até quase sumir no canto. Depois volta de uma vez.', 16000, null, 'Aos poucos, sem ninguém perceber.'],
  ['botoessumindo', '🫥 Botões sumindo', 'Cada botão que a pessoa clica evapora em fumaça e só volta depois de um tempo.', 22000, null, 'Clicou? Sumiu.'],
  ['botaofugitivo', '🏃 Botão fugitivo', 'Os botões fogem do cursor sempre que ele chega perto.', 20000, null, 'Os botões estão com medo.'],
  ['gravidade', '🍎 Gravidade', 'Pedaços da interface se soltam e despencam até o rodapé. Depois sobem de volta.', 14000, null, 'A gravidade foi ativada.'],
  ['girar', '🌀 Mundo girando', 'A tela gira devagar em torno do próprio eixo.', 14000, A.choice('modo', 'Modo', ['giro', 'cabecabaixo', 'tombado'], false), 'Tudo gira.'],
  ['espelho', '🪞 Espelho', 'A tela vira do avesso: tudo espelhado, inclusive o cursor mental.', 16000, null, 'Agora tudo é ao contrário.'],
  ['terremoto', '🌋 Terremoto', 'Tremor forte na tela inteira, com direito a pedras caindo.', 8000, null, 'Tremeu.'],
  ['inclinando', '📐 Torto', 'A tela vai entortando um grauzinho de cada vez, como se o prédio estivesse afundando.', 18000, null, 'Está meio torto, né?'],
  ['moscas', '🪰 Moscas', 'Moscas passeiam pela tela. Clicar em uma faz ela fugir.', 18000, null, 'Fecharam a janela errada.'],
  ['barata', '🪳 Barata', 'Uma barata corre pela tela e some debaixo da interface.', 16000, null, 'Tem uma barata aí.'],
  ['lagfalso', '🐌 Lag fantasma', 'A tela trava em quadros, o som engasga e aparece "Reconectando…". Era só susto.', 12000, null, 'Parece lag. Não é.'],
  ['atualizando', '⬇️ Atualização falsa', 'Tela cheia "Instalando atualização" que empaca em 99%. No fim: brincadeira.', 17000, null, 'Atualização obrigatória.'],
  ['naorespondendo', '🪟 Não está respondendo', 'Janela falsa de erro; fechar abre outra, mais outra… até o fim da brincadeira.', 20000, null, 'Parou de funcionar.'],
  ['letrasmisturadas', '🔤 Letras trocadas', 'Todos os textos da tela têm as letras do meio embaralhadas. O cérebro ainda lê. Quase.', 16000, null, 'Ninguém lê isso direito.'],
  ['comicsans', '🎈 Fonte do mal', 'Tudo muda para Comic Sans (ou algo pior).', 20000, null, 'Sinto muito pelos olhos.'],
  ['desfoque', '🌫️ Visão embaçada', 'A tela vai desfocando até virar borrão, e então foca de novo.', 14000, null, 'Perdeu os óculos?'],
  ['negativo', '🎞️ Negativo', 'As cores invertem e giram de matiz.', 14000, null, 'Revelando o filme.'],
  ['pretoebranco', '📺 Preto e branco', 'A cor escorre da tela até tudo ficar cinza, como TV antiga.', 18000, null, 'Retrô.'],
  ['lanterna', '🔦 Lanterna', 'Apagão: só dá para enxergar um círculo ao redor do mouse.', 18000, null, 'Cadê a luz?'],
  ['teclabugada', '⌨️ Teclado bugado', 'Letras digitadas saem repetidas, trocadas ou travam por um instante.', 20000, null, 'O teclado está com sono.'],
  ['corretor', '🤖 Corretor maluco', 'O corretor "ajuda": certas palavras viram outras ao digitar (banana, sapo, meia-lua…).', 20000, null, 'Corretor ativado.'],
  ['buzina', '📯 Barulhinho', 'Toca um som bobo do nada: buzina, pum, vuvuzela, grilo, risada ou alarme.', 5000, A.choice('som', 'Som', SOUNDS, false), 'Você ouviu isso?'],
  ['olhos', '👀 Olhos observando', 'Olhos enormes aparecem em um canto e seguem o cursor o tempo todo.', 14000, null, 'Estão te vendo.'],
  ['fantasma', '👻 Fantasma', 'Uma silhueta espia pelo canto da tela e some. Sem barulho, sem susto — só medo.', 9000, null, 'Alguém está aí.'],
  ['mensagemfalsa', '💬 Mensagem fantasma', 'Aparece uma mensagem falsa do Meia-Lua só na tela da pessoa. Ela some sozinha.', 6000, A.text('Texto', false, { maxLength: 120 }), 'Mensagem fantasma enviada.'],
  ['mensagenssumindo', '🫧 Mensagens sumindo', 'As mensagens da conversa vão apagando uma a uma. Depois voltam. Ou não (voltam).', 16000, null, 'Cadê a conversa?'],
  ['chuvadepingos', '🐧 Chuva de Pingos', 'Pingos caem do céu, quicam e se empilham no chão da tela.', 14000, null, 'Choveu Pingo.'],
  ['zoom', '🔍 Zoom infinito', 'A tela dá zoom devagar no cursor até só aparecer um pedaço de nada.', 14000, null, 'Chegando mais perto…'],
  ['cursorgigante', '🖱️ Cursor gigante', 'Um cursor enorme persegue o mouse com atraso.', 20000, null, 'Esse cursor cresceu.'],
  ['popups', '🪧 Chuva de pop-ups', 'Pop-ups de "prêmio" brotam pela tela. Fechar um abre dois. Todos somem no fim.', 20000, null, 'Você é o visitante 1.000.000!'],
  ['falar', '🗣️ Voz misteriosa', 'O navegador da pessoa fala um texto em voz alta. Escolha um personagem (Meia-Lua, duende, robô, sussurro, narrador) ou ajuste tom, velocidade e volume.', 14000, [
    A.text('O que falar', true, { maxLength: 140 }),
    A.choice('personagem', 'Personagem', PERSONAS, false),
    A.int('tom', 'Tom (0 = grave, 100 = fino)', false, 0, 100),
    A.int('velocidade', 'Velocidade (0 = lenta, 100 = rápida)', false, 0, 100),
    A.int('volume', 'Volume (0 a 100)', false, 0, 100),
    { id: 'voz', label: 'Voz do navegador (parte do nome)', type: 'text', required: false, maxLength: 40 },
  ], 'Alguém falou.'],
  ['camaleao', '🦎 Camaleão', 'As cores do site mudam o tempo todo, suavemente.', 16000, null, 'Mudando de cor.'],
  ['glitch', '📡 Glitch', 'A tela rasga, treme e chia como sinal ruim.', 8000, null, 'Sinal ruim.'],
  // ---- Leva 2 ----
  ['cambalhota', '🤸 Cambalhota', 'A tela dá três cambalhotas completas, uma atrás da outra.', 11000, null, 'Que ginástica.'],
  ['bebado', '🥴 Tela bêbada', 'A tela balança, escorrega e fica meio embaçada, como depois de muito suco de uva.', 16000, null, 'Foi só suco.'],
  ['montanharussa', '🎢 Montanha-russa', 'A tela sobe e desce com altos e baixos, enjoando de leve.', 14000, null, 'Segura a pipoca.'],
  ['superpop', '🌈 Cores radioativas', 'As cores explodem em saturação e ficam girando de matiz.', 14000, null, 'Vivo demais.'],
  ['fotoantiga', '📷 Foto antiga', 'A tela vira uma fotografia sépia com grão e vinheta. Legenda: 1923.', 14000, null, 'Direto do museu.'],
  ['tvvelha', '📺 TV de tubo', 'Linhas de varredura, barra rolando, chiado e tremida: uma TV antiga mal sintonizada.', 16000, null, 'Ajusta a antena.'],
  ['legendas', '🎬 Legendas de documentário', 'Legendas narram a vida da pessoa como se fosse um documentário de natureza.', 15000, null, 'Em um canal perto de você.'],
  ['cinema', '🍿 Modo cinema', 'Barras pretas de cinema descem na tela e surge um título de filme.', 14000, null, 'Silêncio, vai começar.'],
  ['aranha', '🕷️ Aranha', 'Uma aranha anda pela tela e persegue o cursor. Dá para esmagar clicando nela.', 18000, null, 'Calma, é só uma aranha.'],
  ['formigas', '🐜 Fila de formigas', 'Uma fileira de formigas atravessa a tela em zigue-zague.', 12000, null, 'Elas sabem para onde vão.'],
  ['lesma', '🐌 Lesma veloz', 'Uma lesma cruza a tela deixando um rastro de gosma brilhante.', 16000, null, 'Chegando… devagar.'],
  ['bolhas', '🫧 Bolhas de sabão', 'Bolhas sobem pela tela. Clicar nelas estoura.', 16000, null, 'Estoura todas!'],
  ['gotejando', '🟣 Tinta escorrendo', 'Tinta roxa escorre do topo da tela e depois recolhe.', 14000, null, 'Alguém deixou o pote aberto.'],
  ['nevasca', '❄️ Nevasca', 'Neve cai e vai se acumulando no pé da tela.', 14000, null, 'Fez frio de repente.'],
  ['fogos', '🎆 Fogos de artifício', 'Fogos coloridos estouram na tela, com estalinhos.', 12000, null, 'Feliz ano novo (de novo).'],
  ['disco', '🪩 Balada', 'Luzes coloridas passeiam pela tela e uma bola de espelhos balança no topo, no ritmo de um grave.', 16000, null, 'Abriu a pista.'],
  ['matrix', '🟩 Chuva de código', 'Código verde despenca pela tela como em filme de hacker.', 14000, null, 'Estou dentro.'],
  ['portal', '🕳️ Buraco negro', 'Um vórtice abre no meio e suga todos os botões, que voltam depois.', 12000, null, 'Nada escapa.'],
  ['elevador', '🛗 Música de elevador', 'Toca uma musiquinha suave de elevador com legenda de andar.', 14000, null, 'Subindo.'],
  ['telefone', '📞 Telefone tocando', 'Um telefone gigante toca e balança na tela: "atende aí, é pra você".', 10000, null, 'Trrrrim.'],
  ['tempestade', '⛈️ Tempestade', 'Chuva forte, céu escuro e dois trovões distantes.', 14000, null, 'Levou guarda-chuva?'],
  ['contagem', '⏳ Contagem regressiva', 'Uma contagem de 5 a 1 termina em… nada. Era brincadeira.', 9000, null, 'Tensão.'],
  ['provepingo', '🧩 Prove que é Pingo', 'Uma janelinha pede para selecionar Pingos. Nunca aceita a resposta.', 18000, null, 'Você é um robô?'],
  ['termos', '📜 Termos de uso eternos', 'Uma janela com termos de uso absurdos e um botão de aceitar que quer leitura até o fim.', 20000, null, 'Li e concordo (não li).'],
  ['tutorial', '🧭 Tutorial exagerado', 'Setas e balões explicam os botões da tela com dicas completamente inúteis.', 14000, null, 'Bem-vindo ao tutorial.'],
  ['chuvadecomida', '🍕 Chuva de comida', 'Pizzas, hambúrgueres e rosquinhas despencam, quicam e se acumulam.', 12000, null, 'Cardápio do dia.'],
  ['chuvadebichos', '🐸 Chuva de bichos', 'Sapos, patos, polvos e dinossauros caem do céu.', 12000, null, 'Chuva de sapo, literalmente.'],
  ['chuvadedinheiro', '💸 Chuva de dinheiro', 'Notas e moedas caem e quicam pela tela. (De mentirinha.)', 12000, null, 'Faz chover.'],
  ['aviaozinho', '✈️ Avião com faixa', 'Um avião atravessa o céu puxando uma faixa com a mensagem que você quiser.', 11000, A.text('Texto da faixa', false, { maxLength: 60 }), 'Mensagem aérea.'],
  ['ovni', '🛸 Abdução', 'Um OVNI sequestra um botão da tela e devolve depois com um tranco.', 9000, null, 'Eles levaram um botão.'],
  ['dvd', '💿 Logo quicando', 'Um logo do WifiCord quica pela tela mudando de cor, esperando bater certinho no canto.', 18000, null, 'Quase no canto…'],
  ['rastro', '✨ Rastro de estrelas', 'O mouse deixa um rastro de estrelinhas que caem e somem.', 18000, null, 'Brilha, brilha.'],
  ['gelatina', '🍮 Botões de gelatina', 'Todos os botões ficam balançando como gelatina.', 16000, null, 'Tremeliques.'],
  ['escalaloka', '🔭 Escala maluca', 'Os botões ficam gigantes ou minúsculos e mudam de tamanho de tempos em tempos.', 16000, null, 'Qual é o tamanho certo?'],
  ['tomatada', '🍅 Tomatada', 'Tomates voam para a tela e estouram, escorrendo devagar.', 12000, null, 'Foi sem querer.'],
  ['tortanacara', '🥧 Torta na cara', 'Uma torta de chantilly gigante bate na tela e escorre devagar.', 9000, null, 'Clássico.'],
  ['carimbo', '🔏 Carimbo oficial', 'Carimbos gigantes (APROVADO, REPROVADO, URGENTE…) batem em lugares aleatórios.', 11000, A.choice('selo', 'Selo', ['APROVADO', 'REPROVADO', 'CONFIDENCIAL', 'URGENTE', 'CANCELADO'], false), 'Documento carimbado.'],
  ['postit', '📝 Post-its', 'Notinhas adesivas brotam pela tela com lembretes inúteis (ou com o texto que você escolher). Clicar tira.', 16000, A.text('Texto das notas', false, { maxLength: 80 }), 'Não esquece.'],
  ['piadapingo', '🤡 Piada do Pingo', 'O Pingo aparece no canto, conta uma piada ruim e sai ao som de bateria.', 10000, null, 'Pa-dum-tss.'],
  ['pingopassando', '🐧 Pingo passeando', 'O Pingo atravessa a tela caminhando e volta.', 9000, null, 'Só passeando.'],
];

const limiter = new Map(); // adminId -> timestamps
function tooFast(adminId) {
  const now = Date.now();
  const list = (limiter.get(adminId) || []).filter((t) => now - t < 60000);
  if (list.length >= 60) return true;
  list.push(now); limiter.set(adminId, list);
  return false;
}

const COMMANDS = {};
for (const [id, title, description, duration, extra, quip] of PRANKS) {
  const extras = Array.isArray(extra) ? extra : extra ? [extra] : [];
  const args = [A.user('Vítima')].concat(extras);
  const def = {
    name: id, category: 'zoeira', perm: 'admin', panel: true, title, duration, usage: '/' + id + ' @pessoa' + (extras.length ? ' [' + extras[0].label.toLowerCase() + ']' : ''),
    description, args, prank: true,
    async run(ctx) {
      const gate = adminGate(ctx);
      if (gate) return fail(ctx, gate);
      const { values: v, error } = readArgs(ctx, def);
      if (error) return fail(ctx, error);
      if (!isOnline(ctx.io, v.user.id)) return fail(ctx, '😴 ' + tag(v.user) + ' está offline, a zoeira se perderia.');
      if (tooFast(ctx.userId)) return fail(ctx, '⏳ Calma: no máximo 60 zoeiras por minuto.');
      let opt = null;
      if (extras.length === 1) opt = v[extras[0].id] ?? null;
      else if (extras.length > 1) { opt = {}; for (const x of extras) if (v[x.id] != null) opt[x.id] = v[x.id]; }
      const optLog = opt && typeof opt === 'object' ? JSON.stringify(opt).slice(0, 120) : typeof opt === 'string' ? opt.slice(0, 60) : opt;
      audited(ctx, v.user.id, 'prank', { effect: id, opt: optLog }, () => null);
      emitUser(ctx.io, v.user.id, 'prank:run', { effect: id, duration, opt, nonce: crypto.randomUUID() });
      return '😈 ' + title + ' → ' + tag(v.user) + '. ' + quip;
    },
  };
  COMMANDS[id] = def;
}

COMMANDS.pararzoeira = {
  name: 'pararzoeira', category: 'zoeira', perm: 'admin', panel: true, title: '🛑 Parar zoeira', duration: 0,
  usage: '/pararzoeira @pessoa', description: 'Encerra na hora qualquer zoeira rodando na tela da pessoa.', args: [A.user('Pessoa')],
  async run(ctx) {
    const gate = adminGate(ctx);
    if (gate) return fail(ctx, gate);
    const { values: v, error } = readArgs(ctx, COMMANDS.pararzoeira);
    if (error) return fail(ctx, error);
    emitUser(ctx.io, v.user.id, 'prank:stop', {});
    return '🛑 Zoeira encerrada na tela de ' + tag(v.user) + '.';
  },
};

module.exports = COMMANDS;
