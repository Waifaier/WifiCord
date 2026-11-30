// Contrato do seletor: descrições e execução continuam em pingoCommands.
// Cada campo abaixo representa um argumento que o comando já aceita.
const field = (id, label, type = 'text', required = true, extra = {}) => ({ id, label, type, required, ...extra });
const user = (id = 'user', required = true) => field(id, 'Pessoa', 'user', required);
const text = (label, required = true, extra = {}) => field('text', label, 'text', required, extra);
const integer = (id, label, required, min, max) => field(id, label, 'integer', required, { min, max });
const choice = (id, label, options, required = true) => field(id, label, 'choice', required, { options });
const SCHEMAS = {
  avatar: [user('user', false)], perfil: [user('user', false)],
  apelido: [text('Novo apelido (vazio remove)', false, { maxLength: 32 })],
  calc: [text('Expressão', true, { hint: 'Exemplo: (12 + 3) / 5' })],
  dado: [text('Dados', false, { pattern: '^\\d{0,2}d\\d{1,4}$', hint: 'Exemplo: 2d20. Vazio usa 1d6.' })],
  numero: [field('min','Mínimo','decimal'), field('max','Máximo','decimal')],
  escolher: [text('Opções separadas por vírgula', true, { hint: 'Exemplo: pizza, sushi' })],
  '8bola': [text('Pergunta')], ppt: [choice('choice','Jogada',['pedra','papel','tesoura'])],
  shipar: [user('user'), { ...user('other', false), label: 'Outra pessoa (vazio usa você)' }],
  pingo: [choice('action','Ação',['dormir','dançar','festa','investigar'])],
  gritar: [text('Texto')], sussurrar: [text('Texto')], senha: [integer('length','Tamanho',false,4,64)],
  tocar: [text('Música ou URL', true, { hint: 'Nome da música ou link do YouTube.' })],
  criarcanal: [text('Nome do canal',true,{maxLength:64}), choice('type','Tipo',['texto','voz'],false)],
  apagarcanal: [field('channel','Canal','channel')], renomearservidor: [text('Novo nome',true,{maxLength:64})],
  definircargo: [user(), field('role','Cargo','role')], removercargo: [user(),field('role','Cargo','role')],
  limpar: [integer('count','Quantidade',true,1,50)], darpontos: [user(),integer('amount','Pontos (negativo retira)',true,-100000,100000)],
  transferirservidor: [user()], amigo: [user()], 'abraçar': [user('user',false)], bloquear: [user()], desbloquear: [user()],
  denunciar: [user(),text('Motivo',false,{maxLength:500})],
};
const CATEGORIES = { utilidades: 'Utilidades', diversao: 'Diversão', musica: 'Música', social: 'Social', servidor: 'Servidor', administracao: 'Administração', zoeira: 'Zoeira' };
const CONFIRM = new Set(['apagarcanal','limpar','transferirservidor']);
module.exports = { SCHEMAS, CATEGORIES, CONFIRM };
