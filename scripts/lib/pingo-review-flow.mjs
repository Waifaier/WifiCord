import assert from 'node:assert/strict';
export function trackGame(page){const tracker={game:null};page.on('response',async response=>{if(/\/api\/pingo-life\/(?:minigame\/(?:start|turn|resume)|garden\/start)$/.test(response.url())&&response.ok()){try{const data=await response.json();if(data.gameId)tracker.game=data}catch{}}});return tracker;}
export async function playGarden(page,frame,tracker,{onStart}={}){
 await frame.locator('#open-mini').click();
 await frame.locator('.play-card').filter({hasText:'Jardim de Vagalumes'}).getByRole('button',{name:'Jogar'}).click();
 const canvas=frame.locator('canvas');await canvas.waitFor();await canvas.focus();
 await page.waitForTimeout(500);await page.keyboard.press('e');await frame.getByText(/Flores 1\/3/).waitFor();
 if(onStart)await onStart();
 await page.keyboard.press('e');await page.keyboard.down('ArrowRight');await page.keyboard.down('ArrowUp');await page.waitForTimeout(800);await page.keyboard.up('ArrowUp');await page.waitForTimeout(600);await page.keyboard.up('ArrowRight');await page.waitForTimeout(500);await page.keyboard.press('e');await frame.getByText(/Flores 2\/3/).waitFor();
 await page.keyboard.press('e');await page.keyboard.down('ArrowRight');await page.keyboard.down('ArrowDown');await page.waitForTimeout(550);await page.keyboard.up('ArrowDown');await page.waitForTimeout(850);await page.keyboard.up('ArrowRight');await page.waitForTimeout(600);await page.keyboard.press('e');
 await frame.getByText('Jardim aceso!',{exact:false}).first().waitFor();
 assert.ok(tracker.game?.gameId,'O servidor não iniciou o Jardim.');
 return tracker.game.gameId;
}
export async function playMemory(frame,tracker,{onRound}={}){
 await frame.locator('#open-mini').click();await frame.getByRole('button',{name:'Começar',exact:true}).click();
 for(let step=0;step<5;step++){
  await frame.locator('.round-label').filter({hasText:`Rodada ${step+1} de`}).waitFor();
  const first=frame.locator('[data-choice="0"]');await first.waitFor({state:'visible'});await first.evaluate(async el=>{while(el.disabled)await new Promise(r=>setTimeout(r,30))});
  assert.equal(tracker.game.step,step);const sequence=tracker.game.sequence;assert.equal(sequence.length,step+2);if(onRound)await onRound(step,sequence);
  for(const choice of sequence)await frame.locator(`[data-choice="${choice}"]`).click();
 }
}
export async function roomFits(frame){
 const geometry=await frame.locator('body').evaluate(()=>{
  const rect=s=>document.querySelector(s).getBoundingClientRect();const p=rect('#pingo'),r=rect('#room'),a=rect('.actions');
  return {horizontal:document.documentElement.scrollWidth<=innerWidth,vertical:document.body.scrollHeight<=innerHeight+1,contained:r.height>=60&&p.height>=40&&p.top>=r.top&&p.bottom<=r.bottom&&p.left>=r.left&&p.right<=r.right,actionsVisible:a.bottom<=innerHeight&&a.top>=0};
 });assert.deepEqual(geometry,{horizontal:true,vertical:true,contained:true,actionsVisible:true});return geometry;
}
