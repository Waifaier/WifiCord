// App real, uma aba sem GPU, banco descartável e encerramento garantido.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),http=require('http');
const {spawn}=require('child_process'),{DatabaseSync}=require('node:sqlite');
const {chromium}=require(path.resolve('.codex/call-test-tools/node_modules/playwright-core'));
const dir=path.resolve('tmp-cosmetic-tests',Date.now()+'-'+process.pid);fs.mkdirSync(dir,{recursive:true});
const wait=ms=>new Promise(r=>setTimeout(r,ms));let child,browser,logs='',stage='initializing';
const events=[],pages=[];
function step(name){stage=name;console.log('[STEP]',name);fs.appendFileSync(path.join(dir,'steps.log'),new Date().toISOString()+' '+name+'\n');}
function observe(page,label){pages.push({page,label});page.on('pageerror',e=>events.push({label,type:'pageerror',message:e.stack}));page.on('console',m=>{if(m.type()==='error')events.push({label,type:'console',message:m.text()});});page.on('requestfailed',r=>events.push({label,type:'requestfailed',url:r.url(),error:r.failure()}));page.on('response',r=>{if(r.status()>=400)events.push({label,type:'http',url:r.url(),status:r.status()});});}
async function diagnose(error){
 const report={stage,error:error.stack,events,pages:[]};
 for(const {page,label} of pages){
  try{await page.screenshot({path:path.join(dir,'failure-'+label+'.png'),timeout:5000});}catch(e){report.screenshotError=String(e);}
  try{report.pages.push({label,...await page.evaluate(()=>({url:location.href,ready:document.readyState,reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,app:typeof App,auth:typeof Auth,socket:{defined:typeof ChatSocket,connected:window.ChatSocket?.socket?.connected,id:window.ChatSocket?.socket?.id,transport:window.ChatSocket?.socket?.io?.engine?.transport?.name},state:window.App?.getState?.(),shop:{open:document.querySelector('.wc-shop')?.open,status:document.querySelector('#wc-shop-status')?.textContent,detail:document.querySelector('#wc-shop-detail')?.innerText,buttons:[...document.querySelectorAll('button')].filter(b=>b.getClientRects().length).map(b=>b.textContent)},players:[...(window.WifiCordMotion?.players?.values()||[])].map(p=>p.getState())}))});}catch(e){report.pages.push({label,error:String(e)});}
 }
 fs.writeFileSync(path.join(dir,'failure.json'),JSON.stringify(report,null,2));fs.writeFileSync(path.join(dir,'error.txt'),error.stack);console.error('[FAILED]',stage,'artifacts:',dir);
}

(async()=>{
 const reservation=http.createServer();await new Promise(r=>reservation.listen(0,'127.0.0.1',r));const port=reservation.address().port;await new Promise(r=>reservation.close(r));
 const base='http://127.0.0.1:'+port, dbPath=path.join(dir,'chat.sqlite');
 const env={...process.env,PORT:String(port),NODE_ENV:'development',SESSION_SECRET:'cosmetic-test-exclusive-session',SQLITE_PATH:dbPath,UPLOAD_DIR:path.join(dir,'uploads'),NODE_PATH:path.resolve('.codex/call-test-tools/node_modules')};delete env.TURSO_DATABASE_URL;delete env.TURSO_AUTH_TOKEN;
 try{
  step('server:start');child=spawn(process.execPath,['--experimental-sqlite','-e',"require('dotenv').config=()=>({});if(process.env.WC_COSMETIC_TEST_RELEASE)require('./tmp-cosmetic-release/release-loader.cjs');if(process.env.WC_COSMETICS_V2_RELEASE)require('./tmp-cosmetics-v2-release/loader.cjs');const voice=require.resolve('./server/services/pingoVoice.js');require.cache[voice]={id:voice,filename:voice,loaded:true,exports:{getMusicState:()=>null,getBotParticipantIds:()=>[]}};require('./server/server.js')"],{env,stdio:['ignore','pipe','pipe']});
  child.stdout.on('data',b=>{logs=(logs+b).slice(-15000);});child.stderr.on('data',b=>{logs=(logs+b).slice(-15000);});
  let ready=false;for(let i=0;i<160;i++){if(child.exitCode!==null)throw Error(logs);try{if((await fetch(base,{signal:AbortSignal.timeout(500)})).ok){ready=true;break;}}catch{}await wait(100);}assert.ok(ready,'servidor iniciou em tempo limitado');
  browser=await chromium.launch({channel:'chrome',headless:true,timeout:15000,args:['--disable-gpu','--disable-extensions']});
  const context=await browser.newContext({viewport:{width:1280,height:900}});
  step('A:register');const register=await context.request.post(base+'/api/auth/register',{data:{username:'cosmetic_a',email:'cosmetic_a@test.invalid',password:'test-pass-123'}});assert.ok(register.ok(),await register.text());const uid=(await register.json()).user.id;
  const fixture=new DatabaseSync(dbPath);fixture.prepare('UPDATE users SET points=20000 WHERE id=?').run(uid);fixture.close();
  const made=await context.request.post(base+'/api/servers',{data:{name:'Coleções de teste'}});assert.ok(made.ok());const serverData=(await made.json()).server;const serverId=serverData.id;
  const page=await context.newPage();observe(page,'A');page.setDefaultTimeout(30000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  step('A:navigate');await page.goto(base,{waitUntil:'domcontentloaded'});step('A:authenticated');await page.waitForFunction(()=>window.App?.getState()?.currentUser);step('A:socket-connected');await page.waitForFunction(()=>window.ChatSocket?.socket?.connected);
  step('A:open-channel');await page.evaluate(id=>App.openServer(id),serverId);await page.waitForFunction(()=>App.getState().activeChannelId);
  const socket=(event,data)=>page.evaluate(({event,data})=>new Promise(resolve=>ChatSocket.socket.timeout(3000).emit(event,data,(err,result)=>resolve(err?{error:'timeout'}:result))),{event,data});
  const denied=await socket('channel:message',{channelId:await page.evaluate(()=>App.getState().activeChannelId),content:'__COSMETIC_STICKER__:jardim-noturno-sticker'});assert.ok(denied.error,'sem posse é rejeitado sem derrubar servidor');

  const other=await browser.newContext({viewport:{width:390,height:844}});
  step('B:register');const rb=await other.request.post(base+'/api/auth/register',{data:{username:'cosmetic_b',email:'cosmetic_b@test.invalid',password:'test-pass-123'}});assert.ok(rb.ok());const uidB=(await rb.json()).user.id;
  const join=await other.request.post(base+'/api/servers/join',{data:{inviteCode:serverData.inviteCode}});assert.ok(join.ok(),await join.text());
  const pageB=await other.newPage();observe(pageB,'B');step('B:navigate-and-connect');pageB.setDefaultTimeout(30000);pageB.on('pageerror',e=>errors.push(e.message));await pageB.goto(base,{waitUntil:'domcontentloaded'});await pageB.waitForFunction(()=>App?.getState()?.currentUser&&ChatSocket?.socket?.connected);await pageB.evaluate(id=>App.openServer(id),serverId);await pageB.waitForFunction(()=>App.getState().activeChannelId);
  step('store:open-and-load');await page.evaluate(()=>WCFeatures.store());await page.locator('.wc-product').first().waitFor();assert.equal(await page.locator('.wc-product').count(),47);
  const quoteState=await (await context.request.get(base+'/api/economy/cosmetics')).json();
  const quote=quoteState.bundles.find(b=>b.id==='jardim-noturno-completo');assert(quote&&quote.available&&!quote.complete);
  step('store:review-bundle');await page.locator('#wc-shop-collection').selectOption('jardim-noturno');await page.getByRole('button',{name:'Revisar conjunto',exact:true}).click();
  step('store:buy-bundle:'+quote.price);await page.getByRole('button',{name:'Comprar conjunto \u00b7 '+quote.price+' pontos',exact:true}).click();await page.getByRole('button',{name:'Confirmar conjunto \u00b7 '+quote.price+' pontos',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.wc-bundle')?.textContent.includes('Cole\u00e7\u00e3o completa'));
  const bootstrap=await (await context.request.get(base+'/api/economy/cosmetics')).json();assert.equal(bootstrap.inventory.length,quote.missing.length);assert.equal(bootstrap.balance,20000-quote.price);
  const post=async(route,body)=>{const r=await context.request.post(base+'/api/economy/cosmetics'+route,{headers:{'X-Cosmetics-Token':bootstrap.csrfToken},data:body});assert.ok(r.ok(),await r.text());return r.json();};
  await post('/loadout',{slots:{avatarFrame:{productId:'jardim-noturno-moldura',variantId:'tinta'},avatarDecoration:{productId:'jardim-noturno-acessorio-avatar',variantId:'alternativa'},profileBorder:{productId:'jardim-noturno-borda-perfil',variantId:'tinta'},profileEffect:null,banner:{productId:'jardim-noturno-banner',variantId:'original'},nameplate:{productId:'jardim-noturno-faixa-nome',variantId:'tinta'}}});
  await post('/favorite/jardim-noturno-faixa-nome',{favorite:true});
  step('stickers:selector-and-send');await page.evaluate(()=>WCCosmeticShop.back());await page.locator('#sticker-btn').click();await page.locator('.wc-owned-stickers .wc-sticker-grid button').first().waitFor();assert.equal(await page.locator('.wc-sticker-grid button').count(),1,'item já comprado aparece pelo clique real, sem chamar loader manualmente');
  await page.locator('.wc-owned-stickers select').selectOption('tinta');await page.screenshot({path:path.join(dir,'stickers-owned.png')});await page.locator('.wc-sticker-grid button').click();
  for(const p of [page,pageB])await p.locator('.sticker-message img[data-cosmetic-variant=tinta]').waitFor();
  const cid=await page.evaluate(()=>App.getState().activeChannelId);
  step('stickers:reject-forgery');const forged=await pageB.evaluate(channelId=>new Promise(resolve=>ChatSocket.socket.emit('channel:message',{channelId,type:'sticker',cosmeticProductId:'jardim-noturno-sticker',cosmeticVariantId:'tinta',assetUrl:'https://invalid.example/x.png',userId:1},resolve)),cid);assert.ok(forged.error,'B não pode usar posse de A');
  const invalid=await socket('channel:message',{channelId:cid,type:'sticker',cosmeticProductId:'jardim-noturno-sticker',cosmeticVariantId:'forjada'});assert.ok(invalid.error);
  const messageDb=new DatabaseSync(dbPath);const stored=messageDb.prepare('SELECT cosmetic_product_id,cosmetic_variant_id FROM messages WHERE cosmetic_product_id IS NOT NULL ORDER BY id DESC LIMIT 1').get();assert.equal(stored.cosmetic_variant_id,'tinta');assert.equal(stored.cosmetic_product_id,'jardim-noturno-sticker');messageDb.close();
  step('stickers:reload-history-both-accounts');for(const p of [page,pageB]){await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>App?.getState()?.currentUser&&ChatSocket?.socket?.connected);await p.evaluate(id=>App.openServer(id),serverId);await p.locator('.sticker-message img[data-cosmetic-variant=tinta]').waitFor();}

  for(const id of ['vigilia-de-breu','atelier-da-lua','lamina-de-nanquim','observatorio-vivo']){
   step('effect:'+id+':purchase-and-mount');await post('/buy/'+id+'-efeito-perfil',{requestKey:'episodes_buy_'+id,expectedPrice:400});
   await post('/loadout',{slots:{profileEffect:id+'-efeito-perfil',profileBorder:null,avatarFrame:null,avatarDecoration:null}});
   await page.evaluate(id=>WCFeatures.profile(id),uid);
   const host=page.locator('#profile-card .wc-episode-host.wc-profile-art');await host.waitFor();
   await page.waitForFunction(()=>[...WifiCordMotion.players.values()].some(p=>p.getState().state==='playing'));
   await page.waitForTimeout(1300);await page.screenshot({path:path.join(dir,id+'-pose1.png')});
   const size=await page.locator('#profile-card').boundingBox();
   step('effect:'+id+':transparent-gap');await page.waitForFunction(()=>[...WifiCordMotion.players.values()].some(p=>p.getState().state==='gap'));
   const transparent=await host.locator('canvas').evaluate(c=>!c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v));assert(transparent);
   await page.screenshot({path:path.join(dir,id+'-gap.png')});
   step('effect:'+id+':pose2');await page.waitForFunction(()=>[...WifiCordMotion.players.values()].some(p=>p.getState().state==='playing'&&p.getState().pose===1),{},{timeout:12000});
   await page.waitForTimeout(1300);await page.screenshot({path:path.join(dir,id+'-pose2.png')});
   step('effect:'+id+':reduced-motion-and-cleanup');await page.emulateMedia({reducedMotion:'reduce'});await page.waitForFunction(()=>matchMedia('(prefers-reduced-motion: reduce)').matches&&[...WifiCordMotion.players.values()].every(p=>p.getState().state==='disabled'&&p.getState().requests===0&&p.getState().images===0));
   assert(await host.locator('canvas').evaluate(c=>!c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v)));
   await page.emulateMedia({reducedMotion:'no-preference'});
   await page.keyboard.press('Escape');await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>WifiCordMotion.players.size),0);
   await post('/loadout',{slots:{profileEffect:null}});await page.evaluate(id=>WCFeatures.profile(id),uid);
   const plain=await page.locator('#profile-card').boundingBox();assert.equal(size.width,plain.width);assert.equal(size.height,plain.height);
   await page.keyboard.press('Escape');
  }
  await post('/loadout',{slots:{profileBorder:'jardim-noturno-borda-perfil'}});
  for(const width of [1366,390]){await page.setViewportSize({width,height:900});await page.evaluate(id=>WCFeatures.profile(id),uid);await page.screenshot({path:path.join(dir,'frame-'+width+'.png')});await page.keyboard.press('Escape');}
  assert.deepEqual(errors,[]);step('complete');const summary={ok:true,dir,checks:['sticker purchase selector realtime reload forgery','four effects two poses transparent gaps','reduced motion','identical geometry','destroy','desktop mobile frame']};fs.writeFileSync(path.join(dir,'results.json'),JSON.stringify(summary,null,2));console.log(JSON.stringify(summary));
 }catch(e){await diagnose(e);throw e;}finally{fs.writeFileSync(path.join(dir,'browser-events.json'),JSON.stringify(events,null,2));await browser?.close();if(child&&child.exitCode===null){child.kill();await Promise.race([new Promise(r=>child.once('exit',r)),wait(4000)]);}fs.writeFileSync(path.join(dir,'server.log'),logs);}
})().catch(e=>{console.error(e);process.exitCode=1;});
