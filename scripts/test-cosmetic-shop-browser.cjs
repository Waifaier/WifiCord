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
  child=spawn(process.execPath,['--experimental-sqlite','-e',"require('dotenv').config=()=>({});if(process.env.WC_COSMETIC_TEST_RELEASE)require('./tmp-cosmetic-release/release-loader.cjs');const voice=require.resolve('./server/services/pingoVoice.js');require.cache[voice]={id:voice,filename:voice,loaded:true,exports:{getMusicState:()=>null,getBotParticipantIds:()=>[]}};require('./server/server.js')"],{env,stdio:['ignore','pipe','pipe']});
  child.stdout.on('data',b=>{logs=(logs+b).slice(-15000);});child.stderr.on('data',b=>{logs=(logs+b).slice(-15000);});
  let ready=false;for(let i=0;i<160;i++){if(child.exitCode!==null)throw Error(logs);try{if((await fetch(base,{signal:AbortSignal.timeout(500)})).ok){ready=true;break;}}catch{}await wait(100);}assert.ok(ready,'servidor iniciou em tempo limitado');
  browser=await chromium.launch({channel:'chrome',headless:true,timeout:15000,args:['--disable-gpu','--disable-extensions']});
  const context=await browser.newContext({viewport:{width:1280,height:900}});
  const register=await context.request.post(base+'/api/auth/register',{data:{username:'cosmetic_a',email:'cosmetic_a@test.invalid',password:'test-pass-123'}});assert.ok(register.ok(),await register.text());const uid=(await register.json()).user.id;
  const fixture=new DatabaseSync(dbPath);fixture.prepare('UPDATE users SET points=5000 WHERE id=?').run(uid);fixture.close();
  const made=await context.request.post(base+'/api/servers',{data:{name:'Coleções de teste'}});assert.ok(made.ok());const serverId=(await made.json()).server.id;
  const page=await context.newPage();page.setDefaultTimeout(8000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base);await page.waitForFunction(()=>window.App?.getState()?.currentUser&&window.ChatSocket?.socket?.connected);
  await page.evaluate(id=>App.openServer(id),serverId);await page.waitForFunction(()=>App.getState().activeChannelId);
  const socket=(event,data)=>page.evaluate(({event,data})=>new Promise(resolve=>ChatSocket.socket.timeout(3000).emit(event,data,(err,result)=>resolve(err?{error:'timeout'}:result))),{event,data});
  const denied=await socket('channel:message',{channelId:await page.evaluate(()=>App.getState().activeChannelId),content:'__COSMETIC_STICKER__:jardim-noturno-sticker'});assert.ok(denied.error,'sem posse é rejeitado sem derrubar servidor');
  await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>document.querySelector('#app-screen').dataset.mobileRoute==='conversation');await page.evaluate(()=>WCMobileNavigation.back());await page.waitForFunction(()=>document.querySelector('#app-screen').dataset.mobileRoute!=='conversation');
  for(const destination of ['friends','servers','chat']){await page.locator('[data-mobile-destination="'+destination+'"]').click();assert.equal(await page.locator('[data-mobile-destination="'+destination+'"]').getAttribute('aria-current'),'page');}
  await page.locator('[data-mobile-destination=more]').click();assert.ok(await page.locator('#mobile-more-sheet').evaluate(e=>e.classList.contains('is-open')));await page.evaluate(()=>WCMobileNavigation.back());assert.equal(await page.locator('#mobile-more-sheet').getAttribute('aria-hidden'),'true');
  await page.setViewportSize({width:1280,height:900});
  await page.locator('#store-btn').focus();await page.evaluate(()=>WCFeatures.store());await page.locator('.wc-product').first().waitFor();
  assert.equal(await page.locator('.wc-product').count(),47);
  const alignments=await page.evaluate(()=>WCCosmeticCatalog.products.filter(p=>['frame','decoration'].includes(p.type)).map(p=>{const root=document.querySelector('[data-product="'+p.id+'"] .wc-art-avatar'),base=root.getBoundingClientRect(),art=root.querySelector('.wc-art-ornament').getBoundingClientRect();return {id:p.id,ratio:art.width/base.width,expected:p.render.avatarFit?.scale||1.22};}));assert.equal(alignments.length,19);for(const fit of alignments)assert.ok(Math.abs(fit.ratio-fit.expected)<.02,fit.id);
  await page.locator('[data-product="jardim-noturno-moldura"]').click();await page.getByRole('button',{name:'Experimentar',exact:true}).click();
  const initial=await context.request.get(base+'/api/economy/cosmetics/inventory');assert.deepEqual((await initial.json()).loadout,{drawingId:null,drawingRevision:0},'experimentar não grava');
  await page.screenshot({path:path.join(dir,'desktop.png')});
  await page.getByRole('button',{name:'Comprar · 300 pontos',exact:true}).click();await page.getByRole('button',{name:'Confirmar compra · 300 pontos',exact:true}).click();
  await page.getByRole('button',{name:'Equipar este item',exact:true}).waitFor();await page.getByRole('button',{name:'Equipar este item',exact:true}).click();await page.getByRole('button',{name:'Remover item',exact:true}).waitFor();
  const bought=await context.request.get(base+'/api/economy/cosmetics/inventory');const owned=await bought.json();assert.equal(owned.balance,4700);assert.equal(owned.loadout.frame,'jardim-noturno-moldura');
  for(const [id,cost]of [['jardim-noturno-banner',250],['vigilia-de-breu-efeito-perfil',400]]){
   await page.locator('[data-product="'+id+'"]').click();await page.getByRole('button',{name:'Experimentar',exact:true}).click();
   assert.equal((await (await context.request.get(base+'/api/economy/cosmetics/inventory')).json()).loadout[id.includes('banner')?'banner':'effect'],undefined,'prévia de outro slot também não grava');
   await page.getByRole('button',{name:'Comprar · '+cost+' pontos',exact:true}).click();await page.getByRole('button',{name:'Confirmar compra · '+cost+' pontos',exact:true}).click();await page.getByRole('button',{name:'Equipar este item',exact:true}).waitFor();await page.getByRole('button',{name:'Equipar este item',exact:true}).click();await page.getByRole('button',{name:'Remover item',exact:true}).waitFor();
  }
  await page.locator('#wc-shop-search').fill('maré');assert.equal(await page.locator('.wc-product').count(),7);await page.locator('#wc-shop-search').fill('');
  await page.locator('#wc-shop-category').selectOption('sticker');assert.equal(await page.locator('.wc-product').count(),5);
  await page.locator('[data-product="jardim-noturno-sticker"]').click();await page.getByRole('button',{name:'Comprar · 100 pontos',exact:true}).click();await page.getByRole('button',{name:'Confirmar compra · 100 pontos',exact:true}).click();await page.getByText('Figurinha desbloqueada no seletor de mensagens.',{exact:true}).waitFor();
  await page.locator('#wc-shop-category').selectOption('');
  await page.locator('#wc-shop-search').fill('não existe');assert.equal(await page.locator('.wc-product').count(),0);await page.locator('#wc-shop-search').fill('');
  await page.locator('#wc-shop-tabs button[data-tab=inventory]').click();assert.equal(await page.locator('.wc-product').count(),4);
  for(const width of [360,390,414]){await page.setViewportSize({width,height:844});if(await page.getByRole('button',{name:'Voltar aos itens',exact:true}).isVisible())await page.getByRole('button',{name:'Voltar aos itens',exact:true}).click();await page.locator('[data-product="jardim-noturno-moldura"]').click();await page.getByRole('button',{name:'Claro / escuro',exact:true}).click();
   const bounds=await page.locator('#wc-cosmetic-shop').evaluate(e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,overflow:e.scrollWidth>e.clientWidth+1};});assert.equal(await page.locator('.wc-shop-tools').evaluate(e=>e.scrollWidth>e.clientWidth+1),false,'filtros sem sobreposição horizontal');assert.ok(bounds.left>=0&&bounds.right<=width+1&&!bounds.overflow,JSON.stringify(bounds));await page.screenshot({path:path.join(dir,'mobile-'+width+'.png')});}
  await page.emulateMedia({reducedMotion:'reduce'});await page.getByRole('button',{name:'Voltar aos itens',exact:true}).click();await page.locator('[data-product="jardim-noturno-moldura"]').click();assert.equal(await page.locator('#wc-shop-motion').isDisabled(),true);assert.equal(await page.locator('.wc-art-ornament').first().evaluate(e=>getComputedStyle(e).animationName),'none');
  await page.keyboard.press('Escape');if(await page.locator('#wc-cosmetic-shop').evaluate(e=>e.open))await page.keyboard.press('Escape');assert.equal(await page.locator('#wc-cosmetic-shop').evaluate(e=>e.open),false);await page.waitForFunction(()=>document.activeElement!==document.body&&!document.querySelector('#wc-cosmetic-shop').contains(document.activeElement));
  const channelId=await page.evaluate(()=>App.getState().activeChannelId);
  const sent=await socket('channel:message',{channelId,content:'__COSMETIC_STICKER__:jardim-noturno-sticker'});assert.ok(sent.message&&!sent.error);await page.locator('.sticker-message img[src*="jardim-noturno-sticker.png"]').waitFor();
  await page.reload();await page.waitForFunction(()=>App.getState().currentUser?.cosmetics?.frame==='jardim-noturno-moldura');
  await page.evaluate(id=>WCFeatures.profile(id),uid);await page.locator('#profile-avatar-view .wc-art-ornament').waitFor();await decodeArt(page.locator('#profile-avatar-view .wc-art-ornament'));await page.emulateMedia({reducedMotion:'no-preference'});await page.waitForFunction(()=>[...WifiCordMotion.players.values()].some(p=>p.getState().state==='playing'));assert.ok(await page.locator('#profile-card .profile-card-banner').evaluate(e=>e.style.backgroundImage.includes('jardim-noturno-banner')));assert.equal(await page.locator('#profile-card .profile-card-banner').evaluate(e=>getComputedStyle(e).boxShadow),'none');assert.ok(await page.locator('#profile-avatar-view .avatar-fallback').isVisible());const fit=await page.locator('#profile-avatar-view .wc-art-avatar').evaluate(e=>{const a=e.getBoundingClientRect(),b=e.querySelector('.wc-art-ornament').getBoundingClientRect();return {base:a.width,art:b.width,left:b.left-a.left};});assert.ok(Math.abs(fit.art/fit.base-1.262)<.02&&Math.abs(fit.left/fit.base+.131)<.02,'circunferência da foto deve atravessar o meio do aro: '+JSON.stringify(fit));await page.screenshot({path:path.join(dir,'profile-mobile.png')});
  assert.equal(await page.locator('#modal-profile').evaluate(e=>Math.round(e.getBoundingClientRect().width)),await page.evaluate(()=>Math.min(390,innerWidth-24)),'perfil respeita as margens e o limite do layout mobile');
  await page.locator('#modal-profile .wcp-close').click();assert.ok(await page.locator('#modal-overlay').evaluate(e=>e.classList.contains('hidden')),'voltar fecha perfil');
  await page.evaluate(()=>WCFeatures.store());await page.locator('.wc-product').first().waitFor();await page.locator('[data-product="jardim-noturno-moldura"]').click();await page.getByRole('button',{name:'Remover item',exact:true}).click();await page.getByRole('button',{name:'Equipar este item',exact:true}).waitFor();
  assert.equal((await (await context.request.get(base+'/api/economy/cosmetics/inventory')).json()).loadout.frame,undefined);
  await page.keyboard.press('Escape');if(await page.locator('#wc-cosmetic-shop').evaluate(e=>e.open))await page.keyboard.press('Escape');await page.route('**/api/economy/cosmetics',route=>route.abort());await page.evaluate(()=>WCFeatures.store());await page.getByRole('button',{name:'Tentar novamente',exact:true}).waitFor();await page.unroute('**/api/economy/cosmetics');await page.getByRole('button',{name:'Tentar novamente',exact:true}).click();await page.locator('.wc-product').first().waitFor();await page.screenshot({path:path.join(dir,'catalog-mobile.png')});await page.keyboard.press('Escape');if(await page.locator('#wc-cosmetic-shop').evaluate(e=>e.open))await page.keyboard.press('Escape');
  assert.deepEqual(errors,[]);console.log(JSON.stringify({ok:true,dir,widths:[360,390,414,1280],checks:['app real','experimentar sem persistir','compra e saldo','equipar','busca/filtros/inventário','Escape e foco','movimento reduzido','sticker rejeitado/autorizado no Socket.IO','recarregar e perfil'],errors}));
 }finally{await browser?.close();if(child&&child.exitCode===null){child.kill();await Promise.race([new Promise(r=>child.once('exit',r)),wait(4000)]);}fs.writeFileSync(path.join(dir,'server.log'),logs);}
})().catch(e=>{console.error(e);process.exitCode=1;});


