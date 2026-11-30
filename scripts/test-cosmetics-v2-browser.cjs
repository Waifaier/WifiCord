const decodeArt=require('./decode-cosmetic.cjs');
// App real, uma aba sem GPU, banco descartável e encerramento garantido.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),http=require('http');
const {spawn}=require('child_process'),{DatabaseSync}=require('node:sqlite');
const {chromium}=require(path.resolve('.codex/call-test-tools/node_modules/playwright-core'));
const dir=path.resolve('tmp-cosmetic-tests',Date.now()+'-'+process.pid);fs.mkdirSync(dir,{recursive:true});
const wait=ms=>new Promise(r=>setTimeout(r,ms));let child,browser,logs='';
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
  const page=await context.newPage();page.setDefaultTimeout(8000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base);await page.waitForFunction(()=>window.App?.getState()?.currentUser&&window.ChatSocket?.socket?.connected);
  await page.evaluate(id=>App.openServer(id),serverId);await page.waitForFunction(()=>App.getState().activeChannelId);
  const socket=(event,data)=>page.evaluate(({event,data})=>new Promise(resolve=>ChatSocket.socket.timeout(3000).emit(event,data,(err,result)=>resolve(err?{error:'timeout'}:result))),{event,data});
  const denied=await socket('channel:message',{channelId:await page.evaluate(()=>App.getState().activeChannelId),content:'__COSMETIC_STICKER__:jardim-noturno-sticker'});assert.ok(denied.error,'sem posse é rejeitado sem derrubar servidor');

  const other=await browser.newContext({viewport:{width:390,height:844}});
  const rb=await other.request.post(base+'/api/auth/register',{data:{username:'cosmetic_b',email:'cosmetic_b@test.invalid',password:'test-pass-123'}});assert.ok(rb.ok());const uidB=(await rb.json()).user.id;
  const join=await other.request.post(base+'/api/servers/join',{data:{inviteCode:serverData.inviteCode}});assert.ok(join.ok(),await join.text());
  const pageB=await other.newPage();pageB.setDefaultTimeout(8000);pageB.on('pageerror',e=>errors.push(e.message));await pageB.goto(base);await pageB.waitForFunction(()=>App?.getState()?.currentUser&&ChatSocket?.socket?.connected);await pageB.evaluate(id=>App.openServer(id),serverId);await pageB.waitForFunction(()=>App.getState().activeChannelId);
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
  await page.screenshot({path:path.join(dir,'nameplate-members-desktop.png')});
  console.log('[STEP] profile-mobile');await page.setViewportSize({width:390,height:844});await page.evaluate(id=>WCFeatures.profile(id),uid);
  await page.locator('#profile-card').scrollIntoViewIfNeeded();await page.locator('#profile-card .wc-profile-art[src*="/animated/"]').waitFor();await decodeArt(page.locator('#profile-card .wc-profile-border'));console.log('[STEP] decode-effect');await decodeArt(page.locator('#profile-card .wc-profile-art'));
  assert.equal(await page.locator('#profile-card img[src*="/animated/"]').count(),1,'só uma camada animada por cartão');
  assert.equal(await page.locator('#profile-card .wc-profile-art').evaluate(e=>getComputedStyle(e).position),'absolute');
  assert.ok(await page.locator('#profile-card .wc-profile-frame').evaluate(e=>getComputedStyle(e,'::before').filter.includes('saturate(0)')));
  for(const width of [360,390,414]){
    await page.setViewportSize({width,height:844});
    const fit=await page.locator('#profile-card').evaluate(card=>{const r=card.getBoundingClientRect(),a=card.querySelector('.wc-profile-frame').getBoundingClientRect();return {left:r.left,right:r.right,artLeft:a.left,artRight:a.right,width:r.width,artWidth:a.width,viewport:innerWidth};});
    assert.ok(Math.abs(fit.artLeft-fit.left)<=2&&Math.abs(fit.artRight-fit.right)<=2,'aro atravessa a borda do cartão: '+JSON.stringify(fit));
    assert.ok(Math.abs((fit.left-fit.artLeft)-(fit.artRight-fit.right))<1,'parte externa centralizada');
    assert.ok(fit.artLeft>=0&&fit.artRight<=width,'parte externa não é cortada pela tela');
  }
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:path.join(dir,'profile-v2-art-region.png')});await page.locator('#modal-profile').evaluate(e=>e.scrollTop=0);await page.screenshot({path:path.join(dir,'profile-v2-mobile.png')});await page.locator('#profile-card').scrollIntoViewIfNeeded();
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});await page.waitForFunction(()=>!document.querySelector('#profile-card img[src*="/animated/"]'));
  await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});await page.locator('#profile-card .wc-profile-art[src*="/animated/"]').waitFor();
  await page.emulateMedia({reducedMotion:'reduce'});await page.waitForFunction(()=>!document.querySelector('#profile-card img[src*="/animated/"]'));await page.screenshot({path:path.join(dir,'profile-v2-reduced.png')});
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!document.querySelector('#profile-card img[src*="/animated/"]'),'perfil oculto pausa WebP');
  for(const c of ['jardim-noturno','mare-de-vidro','oficina-lunar','radio-fantasma','festival-de-papel']){
    if(c!=='jardim-noturno'){const inventory=await (await context.request.get(base+'/api/economy/cosmetics/inventory')).json();const q=inventory.bundles.find(b=>b.id===c+'-completo');await post('/bundle/'+q.id,{requestKey:'visual_'+c+'_bundle',expectedPrice:q.price});}
    const legacyDb=new DatabaseSync(dbPath);legacyDb.prepare('INSERT OR IGNORE INTO user_inventory(user_id,item_id,item_type) VALUES (?,?,?)').run(uid,c+'-efeito-ilustrado','effect');legacyDb.close();
    await post('/loadout',{slots:{avatarFrame:{productId:c+'-moldura',variantId:'original'},avatarDecoration:{productId:c+'-acessorio-avatar',variantId:'original'},profileBorder:{productId:c+'-borda-perfil',variantId:'original'},profileEffect:{productId:c+'-efeito-ilustrado',variantId:'original'},banner:{productId:c+'-banner',variantId:'original'},nameplate:{productId:c+'-faixa-nome',variantId:'original'}}});
    await page.evaluate(id=>WCFeatures.profile(id),uid);console.log('[STEP] decode-border');await decodeArt(page.locator('#profile-card .wc-profile-border'));console.log('[STEP] decode-effect');await decodeArt(page.locator('#profile-card .wc-profile-art'));
    const size=await page.locator('#profile-card').evaluate(e=>{const r=e.getBoundingClientRect();return {width:r.width,height:r.height};});assert.ok(size.height>300&&size.width<=390,'cartão fluido sem forçar uma proporção que corte o conteúdo');assert.equal(await page.locator('#profile-card .profile-card-body').evaluate(e=>getComputedStyle(e).overflowY),'visible','conteúdo sem rolagem dentro de outra rolagem');
    await page.locator('#profile-card .profile-card-banner').evaluate(async e=>{const url=e.style.backgroundImage.match(/url\(["']?(.*?)["']?\)/)?.[1];if(url){const image=new Image();image.src=url;await image.decode();}});
    await page.screenshot({path:path.join(dir,c+'-profile-real.png')});await page.keyboard.press('Escape');
  }
  for(const [url,mime]of [['/assets/cosmetics/assets/jardim-noturno-faixa-nome.png','image/png'],['/assets/cosmetics/animated/jardim-noturno-faixa-nome.webp','image/webp'],['/assets/cosmetics/assets/jardim-noturno-efeito-1-static.svg','image/svg+xml']]){const response=await context.request.head(base+url);assert.ok(response.ok());assert.ok(response.headers()['content-type'].startsWith(mime));}
  await page.evaluate(()=>WCFeatures.store());await page.locator('.wc-product').first().waitFor();
  await page.locator('.wc-filter-toggle').click();await page.locator('#wc-shop-collection').selectOption('');
  for(const width of [360,390,414,1280]){await page.setViewportSize({width,height:844});const r=await page.locator('#wc-cosmetic-shop').evaluate(e=>({client:e.clientWidth,scroll:e.scrollWidth}));assert.ok(r.scroll<=r.client+1);}
  await page.setViewportSize({width:390,height:844});await page.locator('#wc-shop-ownership').selectOption('favorites');assert.equal(await page.locator('.wc-product').count(),1);await page.screenshot({path:path.join(dir,'favorites-v2-mobile.png')});

  await page.locator('#wc-shop-ownership').selectOption('');await page.locator('.wc-filter-toggle').click();
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.locator('#wc-shop-tabs button[data-tab=inventory]').click();
  for(const category of ['acessorio-avatar','borda-perfil','efeito-ilustrado','faixa-nome']){
    await page.locator('[data-product="jardim-noturno-'+category+'"]').click();await page.getByRole('button',{name:'Experimentar',exact:true}).click();
    if(category==='faixa-nome')assert.equal(await page.locator('#wc-live-preview .wc-nameplate-art').count(),1,'faixa de nome usa seu slot próprio no preview');else assert.equal(await page.locator('#wc-live-preview [data-motion-product]').count(),1,'prévia isolada sem arte de outra coleção');
    const geometry=await page.locator('#wc-live-preview .wc-avatar-anchor').evaluate(e=>{const root=e.closest('.wc-composed-profile').getBoundingClientRect(),a=e.getBoundingClientRect(),photo=e.querySelector('.avatar-fallback,.avatar-img').getBoundingClientRect();return {relative:a.width/root.width,photo:photo.width/a.width};});assert.ok(geometry.relative>.17&&geometry.relative<.29&&Math.abs(geometry.photo-1)<.02,'mesma âncora e foto no provador: '+JSON.stringify(geometry));
    await page.locator('#wc-live-preview .wc-preview-card').scrollIntoViewIfNeeded();
    if(category==='borda-perfil'){assert.ok(await page.locator('#wc-live-preview .wc-preview-card').evaluate(e=>getComputedStyle(e,'::after').backgroundImage.includes('/assets/')),'prévia da loja renderiza a arte da borda');}else if(category==='faixa-nome'){assert.ok((await page.locator('#wc-live-preview .wc-nameplate-art').getAttribute('src')).includes('jardim-noturno-faixa-nome'),'faixa usa o asset estático próprio do slot');}else{await page.waitForFunction(id=>document.querySelector('#wc-live-preview img[src*="/animated/"]')?.src.includes(id),'jardim-noturno-'+category);assert.equal(await page.locator('#wc-live-preview img[src*="/animated/"]').count(),1);}
    await page.getByRole('button',{name:'Tinta',exact:true}).click();await page.locator('#wc-live-preview .wc-preview-card').scrollIntoViewIfNeeded();await page.locator('#wc-live-preview img').evaluateAll(images=>Promise.all(images.map(img=>img.decode().catch(()=>{}))));
    await page.screenshot({path:path.join(dir,category+'-preview-real.png')});
    await page.getByRole('button',{name:'Voltar aos itens',exact:true}).click();
  }
  assert.deepEqual(errors,[]);console.log(JSON.stringify({ok:true,dir,checks:['compra de conjunto via UI','11 itens concedidos','seis slots e variantes','favorito','clique real no seletor','A envia Tinta e B recebe','B sem posse bloqueado','histórico em A e B','nameplate em membros','um WebP ativo','reduced-motion troca src','360/390/414/1280'],errors}));
 }finally{await browser?.close();if(child&&child.exitCode===null){child.kill();await Promise.race([new Promise(r=>child.once('exit',r)),wait(4000)]);}fs.writeFileSync(path.join(dir,'server.log'),logs);}
})().catch(e=>{console.error(e);process.exitCode=1;});



