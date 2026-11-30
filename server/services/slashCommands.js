// Ponte tipada para os comandos existentes. Nenhuma implementação é duplicada.
const Commands = require('./pingoCommands');
const { SCHEMAS, CATEGORIES, CONFIRM } = require('./slashSchema');
const User = require('../models/User');
const ServerModel = require('../models/Server');
const Channel = require('../models/Channel');
const db = require('../database/db');
const Voice = require('./pingoVoice');
function context(userId, channelId, io) {
  const channel = Channel.findById(Number(channelId));
  if (!channel || !ServerModel.isMember(channel.server_id,userId) || !Channel.canView(channel,userId)) throw Error('Canal indisponível ou sem permissão.');
  if ((channel.channel_type || 'text') === 'voice') throw Error('Escolha um canal de texto.');
  const bot = User.findByUsername('pingo');
  if (!bot || !ServerModel.isMember(channel.server_id,bot.id)) throw Error('Adicione o Pingo ao servidor para usar os comandos.');
  return { userId, channel, serverId:channel.server_id, io, User, ServerModel, Channel };
}
function allowed(ctx,name) {
  const c=Commands.COMMANDS[name];
  if (!c) return false;
  if (c.perm==='admin') return User.findById(ctx.userId)?.role==='admin';
  if (c.perm==='owner') return ServerModel.isOwner(ctx.serverId,ctx.userId);
  if (c.perm==='manage') return ServerModel.canManage(ctx.serverId,ctx.userId);
  return true;
}
function definition(name) {
  const c=Object.hasOwn(Commands.COMMANDS,name)?Commands.COMMANDS[name]:null;
  if(!c) throw Error('Este comando não está mais disponível.');
  // Novas definições com argumentos precisam declarar o contrato antes de aparecer.
  const schema=c.args||SCHEMAS[name];
  if(!schema && /[<\[@]/.test(c.usage.replace(/^\/\S+/,''))) return null;
  const category=c.category;
  return {id:name,name,category,categoryLabel:CATEGORIES[category]||category,description:c.description,syntax:c.usage,
    arguments:schema||[],aliases:c.aliases||[],contexts:['server'],confirmation:!!c.confirm||CONFIRM.has(name),
    permission:c.perm==='admin'?'Administrador da plataforma':c.perm==='owner'?'Dono do servidor':c.perm==='manage'?'Gerenciar servidor':null,
    requiresVoice:c.category==='musica'};
}
function catalog(userId,channelId,io) {
  const ctx=context(userId,channelId,io);
  const voice=!!Voice.findUserVoiceChannel(io,ctx.serverId,userId);
  return {serverId:ctx.serverId,channelId:ctx.channel.id,commands:Object.keys(Commands.COMMANDS).filter(n=>allowed(ctx,n)).map(definition).filter(Boolean).map(c=>({...c,available:!c.requiresVoice||voice,unavailableReason:c.requiresVoice&&!voice?'Entre em um canal de voz deste servidor.':null}))};
}
function roles(ctx) {
  const all=ServerModel.listRoles(ctx.serverId);
  if(ServerModel.isOwner(ctx.serverId,ctx.userId))return all;
  const assigned=db.prepare('SELECT role_id FROM server_member_roles WHERE server_id=? AND user_id=?').all(ctx.serverId,ctx.userId).map(x=>Number(x.role_id));
  const top=Math.max(-Infinity,...all.filter(r=>assigned.includes(Number(r.id))).map(r=>Number(r.position)));
  return all.filter(r=>Number(r.position)<top);
}
function options(userId,data,io) {
  const ctx=context(userId,data.channelId,io),def=definition(String(data.command||''));
  if(!def||!allowed(ctx,def.id))throw Error('Comando indisponível ou sem permissão.');
  const arg=def.arguments.find(a=>a.id===data.argument);
  if(!arg||!['user','channel','role'].includes(arg.type))throw Error('Seletor inválido.');
  const q=String(data.query||'').slice(0,80).toLocaleLowerCase('pt-BR'), offset=Math.max(0,Math.min(100000,Math.floor(Number(data.offset))||0));
  let items;
  if(arg.type==='user') {
    // Busca paginada no banco: nunca baixa todos os membros para o celular.
    const like='%'+q.replace(/[\\%_]/g,'\\$&')+'%';
    if(Commands.COMMANDS[def.id]?.perm==='admin') items=db.prepare(`SELECT u.id,u.username,u.display_name,u.avatar_url,NULL nickname FROM users u WHERE u.is_deleted=0 AND (lower(u.username) LIKE ? ESCAPE '\\' OR lower(u.display_name) LIKE ? ESCAPE '\\') ORDER BY u.username,u.id LIMIT 31 OFFSET ?`).all(like,like,offset).map(u=>({id:u.id,name:u.display_name||u.username,detail:'@'+u.username+' · #'+u.id,avatar:u.avatar_url}));
    else items=db.prepare(`SELECT u.id,u.username,u.display_name,u.avatar_url,sn.nickname FROM server_members sm JOIN users u ON u.id=sm.user_id LEFT JOIN server_nicknames sn ON sn.server_id=sm.server_id AND sn.user_id=u.id WHERE sm.server_id=? AND (lower(u.username) LIKE ? ESCAPE '\\' OR lower(u.display_name) LIKE ? ESCAPE '\\' OR lower(sn.nickname) LIKE ? ESCAPE '\\') ORDER BY u.username,u.id LIMIT 31 OFFSET ?`).all(ctx.serverId,like,like,like,offset).map(u=>({id:u.id,name:u.nickname||u.display_name||u.username,detail:'@'+u.username+' · #'+u.id,avatar:u.avatar_url}));
  } else if(arg.type==='channel') items=Channel.listForUser(ctx.serverId,userId).filter(c=>c.name.toLocaleLowerCase('pt-BR').includes(q)).map(c=>({id:c.id,name:c.name,detail:(c.channel_type==='voice'?'Voz':'Texto')+' · #'+c.id})).slice(offset,offset+31);
  else items=roles(ctx).filter(r=>r.name.toLocaleLowerCase('pt-BR').includes(q)).map(r=>({id:r.id,name:r.name,detail:'Cargo #'+r.id,color:r.color})).slice(offset,offset+31);
  return {items:items.slice(0,30),nextOffset:items.length>30?offset+30:null};
}
function normalize(userId,channelId,payload,io) {
  const ctx=context(userId,channelId,io),name=String(payload?.command||''),def=definition(name);
  if(!def||!allowed(ctx,name))throw Error('Comando indisponível ou sem permissão.');
  if(def.requiresVoice&&!Voice.findUserVoiceChannel(io,ctx.serverId,userId))throw Error('Entre em um canal de voz deste servidor.');
  if(def.confirmation&&payload.confirmed!==true)throw Error('Confirme esta ação antes de executar.');
  const values=payload.values;
  if(!values||typeof values!=='object'||Array.isArray(values))throw Error('Argumentos inválidos.');
  if(Object.keys(values).some(k=>!def.arguments.some(a=>a.id===k)))throw Error('Argumento desconhecido.');
  const parts=[],entities={};
  for(const a of def.arguments){
    let v=values[a.id];
    if(v==null||v===''){if(a.required)throw Error(a.label+': preencha este campo.');continue;}
    if(['user','channel','role'].includes(a.type)){
      if(!['string','number'].includes(typeof v)||!Number.isSafeInteger(Number(v))||Number(v)<=0)throw Error(a.label+': seleção inválida.');
      let item;
      if(a.type==='user'){item=User.findById(Number(v));const adminCmd=Commands.COMMANDS[name]?.perm==='admin';if(!item||(!adminCmd&&!ServerModel.isMember(ctx.serverId,item.id)))throw Error(adminCmd?'Conta não encontrada.':'A pessoa não pertence mais a este servidor.');v=(name==='amigo'?'':'@')+item.username;}
      if(a.type==='channel'){item=Channel.findById(Number(v));if(!item||Number(item.server_id)!==Number(ctx.serverId)||!Channel.canView(item,userId))throw Error('Canal indisponível.');v=item.name;}
      if(a.type==='role'){item=roles(ctx).find(r=>Number(r.id)===Number(v));if(!item||!ServerModel.canManage(ctx.serverId,userId))throw Error('Cargo indisponível ou acima da sua hierarquia.');v=item.name;}
      entities[a.id]=item;
    } else {
      if(typeof v!=='string'&&typeof v!=='number'&&typeof v!=='boolean')throw Error(a.label+': valor inválido.');
      v=String(v).trim();if(!v&&a.required)throw Error(a.label+': preencha este campo.');
      if(v.length>(a.maxLength||1500)||/[\r\n\u0000]/.test(v))throw Error(a.label+': texto inválido ou muito longo.');
      if(['integer','decimal'].includes(a.type)){const n=Number(v);if(!Number.isFinite(n)||(a.type==='integer'&&!Number.isSafeInteger(n))||(a.min!=null&&n<a.min)||(a.max!=null&&n>a.max))throw Error(a.label+': número fora do intervalo permitido.');v=String(n);}
      if(a.type==='choice'&&!a.options.includes(v))throw Error(a.label+': escolha uma opção válida.');
      if(a.type==='boolean'&&!['true','false'].includes(v))throw Error(a.label+': escolha sim ou não.');
      if(a.type==='url'){try{const u=new URL(v);if(!['http:','https:'].includes(u.protocol))throw Error();}catch{throw Error(a.label+': URL inválida.');}}
      if(a.type==='duration'&&!/^\d+(?:ms|s|m|h|d)$/.test(v))throw Error(a.label+': duração inválida.');
      if(a.pattern&&!new RegExp(a.pattern,'i').test(v))throw Error(a.label+': formato inválido.');
    }
    if(name==='criarcanal'&&a.id==='type'&&v==='texto')continue;
    parts.push(v);
  }
  if(['definircargo','removercargo'].includes(name)&&!ServerModel.isOwner(ctx.serverId,userId)){
    const all=ServerModel.listRoles(ctx.serverId),top=id=>{const assigned=db.prepare('SELECT role_id FROM server_member_roles WHERE server_id=? AND user_id=?').all(ctx.serverId,id).map(r=>Number(r.role_id));return Math.max(-Infinity,...all.filter(r=>assigned.includes(Number(r.id))).map(r=>Number(r.position)));};
    if(ServerModel.isOwner(ctx.serverId,entities.user.id)||top(entities.user.id)>=top(userId))throw Error('Você só pode gerenciar membros abaixo do seu cargo.');
  }
  if(name==='darpontos'&&Number(values.amount)===0)throw Error('Informe uma quantidade diferente de zero.');
  if(name==='escolher'&&String(values.text).split(',').filter(x=>x.trim()).length<2)throw Error('Informe pelo menos duas opções separadas por vírgula.');
  if(name==='calc'&&!/^[0-9+\-*/().\s]+$/.test(String(values.text)))throw Error('Use apenas números e operadores aritméticos.');
  if(['transferirservidor','bloquear','denunciar'].includes(name)&&Number(entities.user?.id)===Number(userId))throw Error('Escolha outra pessoa.');
  if(name==='anunciar'&&String(values.title).includes('|'))throw Error('O título não pode conter |.');
  const args=parts.join(Commands.COMMANDS[name]?.join||' '), content='/'+name+(args?' '+args:'');
  if(content.length>2000)throw Error('Comando muito longo.');
  return {content,entities};
}
module.exports={context,catalog,options,normalize,definition};
