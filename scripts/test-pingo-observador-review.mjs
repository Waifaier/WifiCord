import {trackGame,playGarden} from './lib/pingo-review-flow.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';

// Historical filename: the Observador was retired. This now reviews the live Garden-to-shop flow.
const require=createRequire(import.meta.url);
const {chromium}=require(path.resolve('.codex/call-test-tools/node_modules/playwright-core'));
const dir=path.resolve('tmp-platform-tests/pingo-app-'+Date.now());fs.mkdirSync(dir,{recursive:true});
const env={...process.env,PORT:'3967',NODE_ENV:'development',SESSION_SECRET:'pingo-life-local-test-only',SQLITE_PATH:path.join(dir,'chat.db'),UPLOAD_DIR:path.join(dir,'uploads'),NODE_PATH:path.resolve('.codex/call-test-tools/node_modules')};
delete env.TURSO_DATABASE_URL;delete env.TURSO_AUTH_TOKEN;
const proc=spawn(process.execPath,['--experimental-sqlite','-e',"require('dotenv').config=()=>({});require('./server/server.js')"],{env,stdio:['ignore','pipe','pipe']});
let browser,output='';proc.stdout.on('data',v=>output+=v);proc.stderr.on('data',v=>output+=v);
try{
  for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:3967')).ok)break}catch{}if(proc.exitCode!==null)throw Error('Servidor local não iniciou: '+output.slice(-2000));await new Promise(r=>setTimeout(r,100));}
  browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  const out=path.resolve('tmp-platform-tests/pingo-observador');fs.mkdirSync(out,{recursive:true});
  const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const base='http://127.0.0.1:3967';
  const signup=await ctx.request.post(base+'/api/auth/register',{data:{username:'jardim_review',email:'jardim_review@example.test',password:'test-password-123'}});assert.equal(signup.status(),200,await signup.text());
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));const tracker=trackGame(page);
  await page.route('https://cdnjs.cloudflare.com/ajax/libs/socket.io/**',async route=>route.fulfill({response:await page.request.get(base+'/socket.io/socket.io.js')}));
  await page.goto(base);await page.waitForFunction(()=>window.App?.getState()?.currentUser);
  await page.evaluate(()=>window.WCGames.open());await page.locator('[data-open-game="pingo-life"]').click();
  const frame=page.frameLocator('#pingo-life-frame');await frame.locator('#pingo:not([disabled])').waitFor();
  assert.equal((await(await ctx.request.post(base+'/api/pingo-life/minigame/start',{data:{}})).status()),410);
  assert.equal(await frame.locator('#coin-balance').textContent(),'0');
  const firstId=await playGarden(page,frame,tracker,{onStart:()=>page.screenshot({path:path.join(out,'jardim.png')})});
  assert.equal(await frame.locator('#coin-balance').textContent(),'6');
  const duplicate=await ctx.request.post(base+'/api/pingo-life/garden/finish',{data:{gameId:firstId}});assert.equal(duplicate.status(),200);assert.deepEqual(await duplicate.json(),{reward:6,balance:6});
  const other=await browser.newContext();const otherSignup=await other.request.post(base+'/api/auth/register',{data:{username:'jardim_outro',email:'jardim_outro@example.test',password:'test-password-123'}});assert.equal(otherSignup.status(),200);const forbidden=await other.request.post(base+'/api/pingo-life/garden/finish',{data:{gameId:firstId}});assert.equal(forbidden.status(),404);await other.close();
  await frame.getByRole('button',{name:'Ir à loja'}).click();const cactus=frame.locator('[data-item=vaso-cacto]');await cactus.getByText('Faltam 2 moedas').waitFor();await page.screenshot({path:path.join(out,'saldo-insuficiente.png')});await cactus.getByRole('button',{name:'Comprar · 8'}).click();await frame.locator('#economy-message').filter({hasText:'Moedas insuficientes'}).waitFor();assert.equal(await frame.locator('#coin-balance').textContent(),'6');
  const flower=frame.locator('[data-item=vaso-flor]');await flower.getByRole('button',{name:'Pré-visualizar'}).click();assert.equal(await frame.locator('.house .preview-note').count(),0);assert.equal(await frame.locator('#economy-content .preview-note').count(),1);await page.screenshot({path:path.join(out,'previa.png')});await frame.getByRole('button',{name:'Cancelar prévia'}).click();assert.equal(await frame.locator('#coin-balance').textContent(),'6');
  await playGarden(page,frame,tracker);assert.equal(await frame.locator('#coin-balance').textContent(),'12');await frame.getByRole('button',{name:'Ir à loja'}).click();
  await frame.locator('[data-item=vaso-flor]').getByRole('button',{name:'Comprar · 6'}).click();await frame.locator('[data-item=vaso-flor]').getByRole('button',{name:'Usar no quarto'}).waitFor();await frame.locator('[data-item=tapete-listrado]').getByRole('button',{name:'Comprar · 6'}).click();await frame.locator('#coin-balance').filter({hasText:/^0$/}).waitFor();assert.equal(await frame.locator('#coin-balance').textContent(),'0');
  await frame.locator('#open-decor').click();await frame.locator('[data-item=vaso-flor]').getByRole('button',{name:'Usar no quarto'}).click();await frame.locator('.plant[src$="vaso-florido.webp"]').waitFor();await frame.locator('[data-item=tapete-listrado]').getByRole('button',{name:'Usar no quarto'}).click();await frame.locator('.rug[src$="tapete-listrado.svg"]').waitFor();
  await frame.locator('[data-restore=rug]').click();await frame.locator('.rug[src$="tapete.webp"]').waitFor();await frame.locator('[data-item=tapete-listrado]').getByRole('button',{name:'Usar no quarto'}).click();await frame.locator('.rug[src$="tapete-listrado.svg"]').waitFor();await frame.locator('[data-item=vaso-flor]').getByRole('button',{name:'Remover',exact:true}).click();await frame.locator('.plant[src$="vaso.webp"]').waitFor();await frame.locator('[data-item=vaso-flor]').getByRole('button',{name:'Usar no quarto'}).click();await frame.locator('.plant[src$="vaso-florido.webp"]').waitFor();
  await page.locator('#game-panel-pingo-life [data-back-to-games]').click();await page.locator('[data-open-game="pingo-life"]').click();await frame.locator('#pingo:not([disabled])').waitFor();await frame.locator('.plant[src$="vaso-florido.webp"]').waitFor();await frame.locator('.rug[src$="tapete-listrado.svg"]').waitFor();assert.equal(await frame.locator('#coin-balance').textContent(),'0');await page.screenshot({path:path.join(out,'reaberto.png')});assert.deepEqual(errors,[]);
  console.log(JSON.stringify({ok:true,gardenWins:2,duplicateReward:6,isolated:true,insufficient:true,owned:2,finalBalance:0}));await ctx.close();
}finally{await browser?.close();proc.kill();}
