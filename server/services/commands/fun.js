// Diversão nova (para todo mundo, dentro dos servidores onde o Pingo está).
const { A } = require('./kit');
const { fail, pick, resolveMentionedUser } = require('./shared');

const dayKey = () => new Date().toISOString().slice(0, 10);
function seeded(str) { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; }
const nm = (u) => '**' + (u.display_name || u.username) + '**';

module.exports = {
  roleta: {
    usage: '/roleta', description: 'Sorteia uma pessoa aleatória do servidor.', category: 'diversao',
    async run(ctx) {
      const members = ctx.ServerModel.listMembers(ctx.serverId).filter((m) => !m.is_bot);
      if (!members.length) return fail(ctx, 'Não achei ninguém no servidor.');
      const u = pick(members);
      return '🎰 A roleta girou, girou… e parou em **' + (u.display_name || u.displayName || u.username) + '**!';
    },
  },
  duelo: {
    usage: '/duelo @pessoa', description: 'Desafia alguém para um duelo (a sorte decide).', category: 'diversao', args: [A.user('Oponente')],
    async run(ctx) {
      const other = resolveMentionedUser(ctx, false), me = ctx.User.findById(ctx.userId);
      if (!other) return fail(ctx, '⚔️ Marque quem você quer desafiar: `/duelo @pessoa`.');
      if (other.id === me.id) return fail(ctx, '⚔️ Duelar contra si mesmo é só briga interna.');
      const win = Math.random() < 0.5 ? me : other, lose = win === me ? other : me;
      const how = pick(['com uma chinelada certeira', 'num pedra-papel-tesoura de 17 rodadas', 'no grito', 'após uma partida épica de damas', 'com um olhar fulminante', 'por desistência estratégica']);
      return '⚔️ ' + nm(me) + ' vs ' + nm(other) + '\n🏆 ' + nm(win) + ' venceu ' + how + ' e deixou ' + nm(lose) + ' no chão.';
    },
  },
  nota: {
    usage: '/nota [@pessoa]', description: 'Dá a nota do dia de alguém (muda a cada dia).', category: 'diversao', args: [A.user('Pessoa', false)],
    async run(ctx) {
      const u = resolveMentionedUser(ctx, true);
      if (!u) return fail(ctx, 'Não achei essa pessoa neste servidor.');
      const n = Math.round(seeded(u.id + dayKey()) * 100) / 10;
      const m = n >= 9 ? 'lendário(a)' : n >= 7 ? 'muito bom' : n >= 5 ? 'aceitável' : n >= 3 ? 'precisa melhorar' : 'tá difícil hoje';
      return '📝 Nota do dia de ' + nm(u) + ': **' + n.toFixed(1) + '/10** — ' + m + '.';
    },
  },
};
