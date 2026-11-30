// Comandos de texto do Pingo (prefixo "/") — catálogo Remaster.
//
// Cada comando é { usage, description, category, args?, perm?, confirm?, panel?, run(ctx) }:
//   perm:  'admin' (admin da plataforma + autenticador), 'manage' (gerenciar servidor), 'owner' (dono)
//   panel: true = também roda pela aba Comandos do painel de administração, sem canal
//   args:  esquema de argumentos (ver commands/kit.js) usado pelo seletor "/" e pelo painel
// run(ctx) devolve string, array de strings (várias mensagens) ou Promise deles.
//
// Módulos (cada um exporta { nome: comando }):
//   commands/admin.js   Administração · commands/zoeira.js  Zoeira (efeitos na tela da vítima)
//   commands/fun.js     Diversão nova · commands/legacy.js  Música, servidor, social e utilidades mantidas
const shared = require('./commands/shared');
const { fail, formatPermissions, PREFIX } = shared;

const CATEGORY_LABELS = {
  administracao: '🛡️ Administração (só admins da plataforma)',
  zoeira: '😈 Zoeira (só admins da plataforma)',
  diversao: '🎉 Diversão',
  utilidades: '🧰 Utilidades',
  musica: '🎵 Música',
  servidor: '🛠️ Servidor (precisa gerenciar o servidor)',
  social: '🤝 Social',
};
const CATEGORY_ORDER = ['utilidades', 'diversao', 'musica', 'social', 'servidor', 'administracao', 'zoeira'];
const ADMIN_ONLY = new Set(['administracao', 'zoeira']);

const COMMANDS = {
  ajuda: {
    usage: '/ajuda [categoria]', description: 'Lista os comandos (ou os de uma categoria).', category: 'utilidades',
    args: [{ id: 'category', label: 'Categoria', type: 'choice', required: false, options: ['utilidades', 'diversao', 'musica', 'social', 'servidor', 'administracao', 'zoeira', 'tudo'] }],
    async run(ctx) {
      const me = ctx.User.findById(ctx.userId);
      const isAdmin = me?.role === 'admin';
      const visible = (cat) => isAdmin || !ADMIN_ONLY.has(cat);
      const cats = CATEGORY_ORDER.filter(visible);
      const arg = String(ctx.values?.category || ctx.args || '').trim().toLowerCase();
      const count = (cat) => Object.values(COMMANDS).filter((c) => c.category === cat).length;
      if (!arg) {
        const lines = ['**Comandos do Pingo** 🩵 (' + cats.reduce((n, c) => n + count(c), 0) + ' no total)', 'Use **/ajuda <categoria>**:', ''];
        for (const key of cats) lines.push(CATEGORY_LABELS[key] + ' — `/ajuda ' + key + '` (' + count(key) + ')');
        lines.push('', 'Ou **/ajuda tudo** para ver todos.');
        return lines.join('\n');
      }
      const all = ['tudo', 'todos', 'todas'].includes(arg);
      if (!all && !(CATEGORY_LABELS[arg] && visible(arg))) return fail(ctx, '❓ Categoria desconhecida. Use: ' + cats.join(', ') + ' ou `tudo`.');
      const lines = [];
      for (const cat of all ? cats : [arg]) {
        lines.push('__' + CATEGORY_LABELS[cat] + '__');
        for (const k of Object.keys(COMMANDS).filter((n) => COMMANDS[n].category === cat).sort()) lines.push(COMMANDS[k].usage + ' — ' + COMMANDS[k].description);
        lines.push('');
      }
      return lines.join('\n').trim();
    },
  },
  ping: {
    usage: '/ping', description: 'Testa se o Pingo está te ouvindo.', category: 'utilidades',
    async run() { return '🏓 Pong! (' + (8 + Math.round(Math.random() * 42)) + 'ms)'; },
  },
};

function register(mod) {
  for (const [name, def] of Object.entries(mod)) {
    if (!def || typeof def.run !== 'function') continue;
    if (Object.hasOwn(COMMANDS, name)) throw new Error('Comando duplicado: ' + name);
    COMMANDS[name] = def;
  }
}
register(require('./commands/legacy'));
register(require('./commands/fun'));
register(require('./commands/admin'));
register(require('./commands/zoeira'));

// Permissões padrão por categoria (o seletor "/" e o painel usam isto para esconder o que não cabe).
for (const [name, def] of Object.entries(COMMANDS)) {
  def.name = name;
  if (!def.perm) {
    if (def.category === 'servidor') def.perm = name === 'transferirservidor' ? 'owner' : 'manage';
    if (ADMIN_ONLY.has(def.category)) def.perm = 'admin';
  }
}

function parseCommand(content) {
  const raw = String(content || '').trim();
  if (!raw.startsWith(PREFIX)) return null;
  const spaceIdx = raw.search(/\s/);
  const name = (spaceIdx === -1 ? raw.slice(1) : raw.slice(1, spaceIdx)).toLowerCase();
  const args = spaceIdx === -1 ? '' : raw.slice(spaceIdx + 1).trim();
  if (!name) return null;
  return { name, args };
}
const isCommand = (content) => parseCommand(content) !== null;

async function dispatch(ctx) {
  const parsed = parseCommand(ctx.content);
  if (!parsed) return null;
  const cmd = Object.hasOwn(COMMANDS, parsed.name) ? COMMANDS[parsed.name] : null;
  ctx.args = parsed.args;
  if (!cmd) return fail(ctx, '❓ Não conheço o comando **/' + parsed.name + '**. Manda **/ajuda** pra ver a lista.');
  try { return await cmd.run(ctx); }
  catch (err) {
    console.error('Erro no comando /' + parsed.name + ':', err);
    return fail(ctx, '⚠️ Deu ruim tentando rodar esse comando. Tenta de novo daqui a pouco.');
  }
}

// Execução direta pelo painel (sem canal): values já vêm tipados do formulário.
async function runPanel(name, ctx, values) {
  const cmd = Object.hasOwn(COMMANDS, name) ? COMMANDS[name] : null;
  if (!cmd || !cmd.panel) return { ok: false, message: 'Comando indisponível no painel.' };
  ctx.values = values || {}; ctx.args = ''; ctx.content = '/' + name; ctx.panel = true;
  const result = await cmd.run(ctx);
  const text = Array.isArray(result) ? result.filter(Boolean).join('\n') : String(result || '');
  return { ok: !ctx.commandError, message: text || (ctx.commandError || 'Feito.') };
}

module.exports = { COMMANDS, CATEGORY_LABELS, CATEGORY_ORDER, isCommand, parseCommand, dispatch, runPanel, formatPermissions };
