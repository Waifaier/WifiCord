import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Animator } from '../client/pingo-life/js/animation.mjs';
const manifest = JSON.parse(await readFile(new URL('../client/pingo-life/assets/manifesto.json', import.meta.url)));
const animator = new Animator(manifest.animations);
assert.equal(animator.name, 'respirar');
assert.equal(animator.play('piscar', 2), true);
assert.equal(animator.play('pular', 1), false);
for (let i = 0; i < 5; i++) animator.update(100);
assert.equal(animator.name, 'respirar');
assert.equal(animator.play('inexistente'), false);
for (const animation of Object.values(manifest.animations)) {
  for (const frame of animation.frames) {
    assert.ok(frame.durationMs > 0);
    await readFile(new URL('../client/pingo-life/assets/' + frame.file, import.meta.url));
  }
}
const pack = JSON.parse(await readFile(new URL('../client/pingo-life/assets-v5-parcial/manifesto.json', import.meta.url)));
const clips = Object.fromEntries(['idle','piscar','pulo'].map(name => {
  const clip=pack.animacoes[name];
  assert.deepEqual(clip.canvas,[128,208]); assert.deepEqual(clip.pivot,[64,199]);
  return [name,{loop:clip.loop,frames:clip.frames.map(file=>({file,durationMs:clip.frameMs}))}];
}));
assert.deepEqual([clips.idle.frames.length,clips.piscar.frames.length,clips.pulo.frames.length],[72,12,32]);
const actor=new Animator(clips,'idle'); actor.update(33*72+33*11); assert.equal(actor.index,11);
assert.equal(actor.play('pulo',2),true); actor.update(200); const jumped=actor.index;
assert.equal(actor.play('pulo',2),false); assert.equal(actor.index,jumped);
assert.equal(actor.play('piscar',1),false); actor.update(600); assert.equal(actor.name,'idle');
actor.play('piscar',1); actor.update(301); assert.equal(actor.name,'idle'); assert.equal(actor.elapsed,1);
console.log('Pingo Life: animações, prioridades, retorno ao idle e arquivos verificados.');
