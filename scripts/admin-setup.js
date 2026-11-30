#!/usr/bin/env node
// Carrega o .env ANTES de abrir o banco — sem isso, se SQLITE_PATH estiver
// customizado no .env (produção, por exemplo), este script abre um banco
// diferente do que o servidor de verdade usa (mesma causa raiz do bug do
// avatar do Pingo "usuário não encontrado", ver scripts/set-pingo-avatar.js).
require('dotenv').config();
const db=require('../server/database/db');
const User=require('../server/models/User');
const username=process.argv[2];
if(!username){console.error('Uso: npm run admin:setup -- <username>');process.exit(1)}
const admins=db.prepare("SELECT id,username FROM users WHERE role='admin'").all();
if(admins.length){console.error('Já existe um administrador:',admins.map(x=>x.username).join(', '));process.exit(1)}
const user=User.findByUsername(username);
if(!user){console.error('Usuário não encontrado:',username);process.exit(1)}
User.setRole(user.id,'admin');
console.log(`Administrador ativado: ${user.username} (id ${user.id})`);
