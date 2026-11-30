// App real, uma aba sem GPU, banco descartável e encerramento garantido.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),http=require('http');
const {spawn}=require('child_process'),{DatabaseSync}=require('node:sqlite');
const {chromium}=require(path.resolve('.codex/call-test-tools/node_modules/playwright-core'));
const dir=path.resolve('tmp-cosmetic-tests',Date.now()+'-'+process.pid);fs.mkdirSync(dir,{recursive:true});
const wait=ms=>new Promise(r=>setTimeout(r,ms));let child,browser,activePage,logs='';
(async()=>{
 const reservation=http.createServer();await new Promise(r=>reservation.listen(0,'127.0.0.1',r));const port=reservation.address().port;await new Promise(r=>reservation.close(r));
 const base='http://127.0.0.1:'+port, dbPath=path.join(dir,'chat.sqlite');
 const env={...process.env,PORT:String(port),NODE_ENV:'development',SESSION_SECRET:'cosmetic-test-exclusive-session',SQLITE_PATH:dbPath,UPLOAD_DIR:path.join(dir,'uploads'),NODE_PATH:path.resolve('.codex/call-test-tools/node_modules')};delete env.TURSO_DATABASE_URL;delete env.TURSO_AUTH_TOKEN;
 try{
  child=spawn(process.execPath,['--experimental-sqlite','-e',"require('dotenv').config=()=>({});if(process.env.WC_COSMETIC_TEST_RELEASE)require('./tmp-cosmetic-release/release-loader.cjs');if(process.env.WC_COSMETICS_V2_RELEASE)require('./tmp-cosmetics-v2-release/loader.cjs');const voice=require.resolve('./server/services/pingoVoice.js');require.cache[voice]={id:voice,filename:voice,loaded:true,exports:{getMusicState:()=>null,getBotParticipantIds:()=>[]}};require('./server/server.js')"],{env,stdio:['ignore','pipe','pipe']});
  child.stdout.on('data',b=>{logs=(logs+b).slice(-15000);});child.stderr.on('data',b=>{logs=(logs+b).slice(-15000);});
  let ready=false;for(let i=0;i<160;i++){if(child.exitCode!==null)throw Error(logs);try{if((await fetch(base,{signal:AbortSignal.timeout(500)})).ok){ready=true;break;}}catch{}await wait(100);}assert.ok(ready,'servidor iniciou em tempo limitado');
  browser=await chromium.launch({channel:'chrome',headless:true,timeout:15000,args:['--disable-gpu','--disable-extensions']});
  const context=await browser.newContext({viewport:{width:1280,height:900}});
  const register=await context.request.post(base+'/api/auth/register',{data:{username:'cosmetic_a',email:'cosmetic_a@test.invalid',password:'test-pass-123'}});assert.ok(register.ok(),await register.text());const uid=(await register.json()).user.id;
  const fixture=new DatabaseSync(dbPath);fixture.prepare('UPDATE users SET points=20000 WHERE id=?').run(uid);fixture.close();
  const made=await context.request.post(base+'/api/servers',{data:{name:'Coleções de teste'}});assert.ok(made.ok());const serverData=(await made.json()).server;const serverId=serverData.id;
  const page=await context.newPage();activePage=page;page.setDefaultTimeout(8000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base,{waitUntil:"domcontentloaded"});await page.waitForFunction(()=>window.App?.getState()?.currentUser&&window.ChatSocket?.socket?.connected);
  await page.evaluate(id=>App.openServer(id),serverId);await page.waitForFunction(()=>App.getState().activeChannelId);
  const socket=(event,data)=>page.evaluate(({event,data})=>new Promise(resolve=>ChatSocket.socket.timeout(3000).emit(event,data,(err,result)=>resolve(err?{error:'timeout'}:result))),{event,data});
  const denied=await socket('channel:message',{channelId:await page.evaluate(()=>App.getState().activeChannelId),content:'__COSMETIC_STICKER__:jardim-noturno-sticker'});assert.ok(denied.error,'sem posse é rejeitado sem derrubar servidor');

  const other=await browser.newContext({viewport:{width:390,height:844}});
  const rb=await other.request.post(base+'/api/auth/register',{data:{username:'cosmetic_b',email:'cosmetic_b@test.invalid',password:'test-pass-123'}});assert.ok(rb.ok());const uidB=(await rb.json()).user.id;
  const join=await other.request.post(base+'/api/servers/join',{data:{inviteCode:serverData.inviteCode}});assert.ok(join.ok(),await join.text());
  const pageB=await other.newPage();pageB.setDefaultTimeout(8000);pageB.on('pageerror',e=>errors.push(e.message));await pageB.goto(base,{waitUntil:"domcontentloaded"});await pageB.waitForFunction(()=>App?.getState()?.currentUser&&ChatSocket?.socket?.connected);await pageB.evaluate(id=>App.openServer(id),serverId);await pageB.waitForFunction(()=>App.getState().activeChannelId);
  await page.evaluate(()=>WCFeatures.store());await page.locator('.wc-product').first().waitFor();assert.equal(await page.locator('.wc-product').count(),47);
  const quote=(await (await context.request.get(base+'/api/economy/cosmetics')).json()).bundles.find(b=>b.id==='jardim-noturno-completo');
  await page.locator('#wc-shop-collection').selectOption('jardim-noturno');await page.getByRole('button',{name:'Revisar conjunto',exact:true}).click();await page.getByRole('button',{name:'Comprar conjunto \u00b7 '+quote.price+' pontos',exact:true}).click();await page.getByRole('button',{name:'Confirmar conjunto \u00b7 '+quote.price+' pontos',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.wc-bundle')?.textContent.includes('Coleção completa'));
  const bootstrap=await (await context.request.get(base+'/api/economy/cosmetics')).json();assert.equal(bootstrap.inventory.length,quote.missing.length);assert.equal(bootstrap.balance,20000-quote.price);
  const post=async(route,body)=>{const r=await context.request.post(base+'/api/economy/cosmetics'+route,{headers:{'X-Cosmetics-Token':bootstrap.csrfToken},data:body});assert.ok(r.ok(),await r.text());return r.json();};
  const legacyFixture=new DatabaseSync(dbPath);legacyFixture.prepare('INSERT OR IGNORE INTO user_inventory(user_id,item_id,item_type) VALUES (?,?,?)').run(uid,'jardim-noturno-efeito-ilustrado','effect');legacyFixture.close();
  await post('/loadout',{slots:{avatarFrame:{productId:'jardim-noturno-moldura',variantId:'tinta'},avatarDecoration:{productId:'jardim-noturno-acessorio-avatar',variantId:'alternativa'},profileBorder:{productId:'jardim-noturno-borda-perfil',variantId:'tinta'},profileEffect:{productId:'jardim-noturno-efeito-ilustrado',variantId:'original'},banner:{productId:'jardim-noturno-banner',variantId:'original'},nameplate:{productId:'jardim-noturno-faixa-nome',variantId:'tinta'}}});
  await post('/favorite/jardim-noturno-faixa-nome',{favorite:true});
  await page.evaluate(()=>WCCosmeticShop.back());await page.locator('#sticker-btn').click();await page.locator('.wc-owned-stickers .wc-sticker-grid button').first().waitFor();assert.equal(await page.locator('.wc-sticker-grid button').count(),1,'item já comprado aparece pelo clique real, sem chamar loader manualmente');
  await page.locator('.wc-owned-stickers select').selectOption('tinta');await page.screenshot({path:path.join(dir,'stickers-owned.png')});await page.locator('.wc-sticker-grid button').click();
  for(const p of [page,pageB])await p.locator('.sticker-message img[data-cosmetic-variant=tinta]').waitFor();
  const cid=await page.evaluate(()=>App.getState().activeChannelId);
  const forged=await pageB.evaluate(channelId=>new Promise(resolve=>ChatSocket.socket.emit('channel:message',{channelId,type:'sticker',cosmeticProductId:'jardim-noturno-sticker',cosmeticVariantId:'tinta',assetUrl:'https://invalid.example/x.png',userId:1},resolve)),cid);assert.ok(forged.error,'B não pode usar posse de A');
  const invalid=await socket('channel:message',{channelId:cid,type:'sticker',cosmeticProductId:'jardim-noturno-sticker',cosmeticVariantId:'forjada'});assert.ok(invalid.error);
  const messageDb=new DatabaseSync(dbPath);const stored=messageDb.prepare('SELECT cosmetic_product_id,cosmetic_variant_id FROM messages WHERE cosmetic_product_id IS NOT NULL ORDER BY id DESC LIMIT 1').get();assert.equal(stored.cosmetic_variant_id,'tinta');assert.equal(stored.cosmetic_product_id,'jardim-noturno-sticker');messageDb.close();
  for(const p of [page,pageB]){await p.reload();await p.waitForFunction(()=>App?.getState()?.currentUser&&ChatSocket?.socket?.connected);await p.evaluate(id=>App.openServer(id),serverId);await p.locator('.sticker-message img[data-cosmetic-variant=tinta]').waitFor();}
  await page.waitForFunction(()=>document.querySelector('#server-members-list .wc-nameplate-art'));

  const petDb=new DatabaseSync(dbPath);petDb.prepare('UPDATE users SET settings_json=? WHERE id=?').run(JSON.stringify({profileCustomization:{avatarFx:'pet-cat',activity:{type:'coding',title:'WifiCord'}}}),uid);petDb.close();
  await page.reload();await page.waitForFunction(()=>App?.getState()?.currentUser&&ChatSocket?.socket?.connected);
  const request=await other.request.post(base+'/api/friends/request',{data:{username:'cosmetic_a'}});assert.ok(request.ok());const fid=(await request.json()).friendship.id;assert.ok((await context.request.post(base+'/api/friends/'+fid+'/respond',{data:{accept:true}})).ok());
  await pageB.reload();await pageB.waitForFunction(()=>App?.getState()?.friends?.length===1);await pageB.locator('#friend-list .wc-row-nameplate').waitFor();assert.equal(await pageB.locator('#friend-list .friend-name .wc-nameplate-art').count(),0);assert.equal(await pageB.locator('#friend-list .wc-row-nameplate > .wc-nameplate-art').count(),1);await pageB.waitForFunction(()=>!document.querySelector('#loading-screen'));await pageB.screenshot({path:path.join(dir,'friend-row-background.png')});
  await page.bringToFront();
  for(const c of ['jardim-noturno','mare-de-vidro','oficina-lunar','radio-fantasma','festival-de-papel']){
   if(c!=='jardim-noturno'){const inventory=await (await context.request.get(base+'/api/economy/cosmetics/inventory')).json();const b=inventory.bundles.find(b=>b.id===c+'-completo');await post('/bundle/'+b.id,{requestKey:'nine_'+c,expectedPrice:b.price});}
   await post('/loadout',{slots:{profileEffect:null,profileBorder:{productId:c+'-borda-perfil',variantId:'original'}}});
   await page.setViewportSize({width:1366,height:768});await page.evaluate(id=>WCFeatures.profile(id),uid);await page.waitForTimeout(180);
   const style=await page.locator('#profile-card').evaluate(e=>{const p=getComputedStyle(e.querySelector('.wc-profile-frame'),'::before'),m=getComputedStyle(document.querySelector('#modal-profile'));return {source:p.borderImageSource,slice:p.borderImageSlice,width:p.borderImageWidth,z:getComputedStyle(e.querySelector('.wc-profile-frame')).zIndex,bg:m.backgroundColor,rect:e.getBoundingClientRect().bottom};});assert.ok(style.source.includes('/assets/')&&style.slice!=='100%'&&Number(style.z)>=30,JSON.stringify(style));assert.equal(style.bg,'rgba(0, 0, 0, 0)');assert.ok(style.rect<768);assert.equal(await page.locator('.wc-profile-corners').count(),0);await page.screenshot({path:path.join(dir,c+'-nine-desktop.png')});
  }
  await page.locator('#profile-open-settings').click();await page.locator('#modal-settings:not(.hidden)').waitFor();const preview=await page.locator('#wc-profile-preview').boundingBox();assert.ok(preview.height<560,'prévia compacta: '+JSON.stringify(preview));await page.locator('.settings-content').evaluate(e=>e.scrollTop=e.scrollHeight);const heightAfter=await page.locator('#wc-profile-preview').boundingBox();assert.ok(heightAfter.height<560);await page.screenshot({path:path.join(dir,'editor-scrolled-preview.png')});await page.locator('#modal-settings-close').click();
  await page.evaluate(id=>WCFeatures.profile(id),uid);/* placeQuickProfile positions on the next animation frame; hover waits for stable geometry. */await page.locator('#profile-card').hover();await page.waitForFunction(()=>document.querySelector('.wc-pet-reactive')?.dataset.behavior==='pouncing');await page.mouse.move(1,1);await page.waitForFunction(()=>{const pet=document.querySelector('.wc-pet-reactive'),name=document.querySelector('#profile-name');return pet?.dataset.behavior==='idle'&&pet.getBoundingClientRect().bottom<name.getBoundingClientRect().top;},{},{timeout:8000});await page.screenshot({path:path.join(dir,'pet-parked-away-from-name.png')});
  await page.setViewportSize({width:390,height:844});await page.evaluate(id=>WCFeatures.profile(id),uid);await page.screenshot({path:path.join(dir,'nine-mobile.png')});
  assert.deepEqual(errors,[]);console.log(JSON.stringify({ok:true,dir,checks:['cinco nine-slices','sem painel externo','faixa na linha de amigos','editor sem altura mínima gigante','pet estaciona longe do nome','mobile'],errors}));
 }catch(error){
  const report={error:error.stack};
  if(activePage){
   try{report.state=await activePage.evaluate(()=>{const pet=document.querySelector('.wc-pet-reactive'),name=document.querySelector('#profile-name');return {ready:document.readyState,hidden:document.hidden,reduced:matchMedia('(prefers-reduced-motion:reduce)').matches,behavior:pet?.dataset.behavior,pet:pet?.getBoundingClientRect().toJSON(),name:name?.getBoundingClientRect().toJSON()};});}catch(e){report.diagnosticError=String(e);}
   try{await activePage.screenshot({path:path.join(dir,'failure.png'),timeout:5000});}catch{}
  }
  fs.writeFileSync(path.join(dir,'failure.json'),JSON.stringify(report,null,2));throw error;
 }finally{await browser?.close();if(child&&child.exitCode===null){child.kill();await Promise.race([new Promise(r=>child.once('exit',r)),wait(4000)]);}fs.writeFileSync(path.join(dir,'server.log'),logs);}
})().catch(e=>{console.error(e);process.exitCode=1;});



