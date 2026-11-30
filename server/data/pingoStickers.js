// server/data/pingoStickers.js
//
// Catálogo oficial do "Pingo Pack" — as figurinhas animadas feitas a
// partir dos GIFs/WebPs originais do mascote (client/assets/pingo/*, mesmos
// arquivos usados pelo Pingo Companion — ver ANIM em client/js/pingo.js e
// client/assets/pingo/manifest.json).
//
// Por que isso existe no servidor (e não só no cliente): uma mensagem de
// figurinha do Pingo Pack grava no banco só um IDENTIFICADOR estável
// (ex.: "pingo_found"), nunca o GIF/WebP inteiro nem um caminho de arquivo.
// Quem decide pra qual arquivo esse identificador aponta é SEMPRE este
// catálogo fixo do servidor — o cliente nunca manda um caminho, só o id, e
// o servidor rejeita (ver validação em server/sockets/index.js) qualquer
// coisa que não esteja aqui. Isso é o que impede alguém de mandar
// "__PINGOSTICKER__:../../qualquer/arquivo" ou um id inventado e fazer o
// app tentar resolver isso como se fosse uma figurinha oficial.
const PINGO_PACK = {
  pingo_idle: { file: 'idle.gif', name: 'Pingo' },
  pingo_thinking: { file: 'thinking.gif', name: 'Pingo pensativo' },
  pingo_speaking: { file: 'speaking.gif', name: 'Pingo falando' },
  pingo_elastic: { file: 'elastic.gif', name: 'Pingo elástico' },
  pingo_found: { file: 'found.gif', name: 'Pingo!' },
  // Pingo Animation Pack 2.2 — mesma ideia, mas com um .webp preferencial
  // (bordas/transparência melhores) e o .gif original como alternativa;
  // ver client/js/pingo.js (ANIM) e client/js/app.js (WC_PINGO_PACK), que
  // usam exatamente este mesmo par arquivo/fallback.
  pingo_sleeping: { file: 'sleeping.webp', fallback: 'sleeping.gif', name: 'Pingo dormindo' },
  pingo_laughing: { file: 'laughing.webp', fallback: 'laughing.gif', name: 'Pingo rindo' },
  pingo_angry: { file: 'angry.webp', fallback: 'angry.gif', name: 'Pingo bravo' },
  pingo_surprised: { file: 'surprised.webp', fallback: 'surprised.gif', name: 'Pingo surpreso' },
  pingo_dancing: { file: 'dancing.webp', fallback: 'dancing.gif', name: 'Pingo dançando' },
  pingo_hug: { file: 'hug.webp', fallback: 'hug.gif', name: 'Pingo abraço' },
};

const PINGO_PACK_IDS = new Set(Object.keys(PINGO_PACK));

module.exports = { PINGO_PACK, PINGO_PACK_IDS };
