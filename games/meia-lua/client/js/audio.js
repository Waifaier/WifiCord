// Sistema de áudio 100% sintetizado (Web Audio API) — sons originais, sem arquivos externos.
import { settings, onSettings } from './settings.js';
import { AREA_AMBIENCE_LOOPS } from '/jogos/meia-lua/shared/areaProfiles.js';
import { installSamples } from './audio-samples.js?v=20261116-s1';
import { installRemaster } from './audio-remaster.js?v=20261116-r1';

// Timbre de grito por animatrônico (jumpscare): cada um tem uma "voz"
// diferente — grave e gutural, agudo e insetóide, metálico, etc. — pra não
// soar todo mundo igual (ver AudioSystem.play('jumpscare', { variant })).
// "growl"/"growl2" são as taxas (Hz) do modulador em anel de cada voz —
// é isso que dá o timbre metálico/inumano ao grito (ver ringMod()).
const JUMPSCARE_VOICES = {
  tonho: { base: 130, harsh: 85, top: 1300, growl: 38, growl2: 61 }, // rosnado grave de bicho grande
  marola: { base: 230, harsh: 190, top: 2500, growl: 55, growl2: 84 }, // grito molhado, gorgolejante
  lume: { base: 720, harsh: 520, top: 5400, growl: 90, growl2: 140 }, // guincho agudo de inseto
  gregorio: { base: 75, harsh: 50, top: 1400, growl: 24, growl2: 41 }, // rugido metálico pesado
  maestro: { base: 200, harsh: 300, top: 2200, growl: 47, growl2: 73 }, // acorde dissonante, quase musical
  alto: { base: 51, harsh: 96, top: 740, growl: 19, growl2: 31 }, // contrapeso e cabo tensionado
};

class AudioSystem {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.loops = new Map();
    // Funções chamadas a cada frame (ver update() lá embaixo) pros loops
    // de ambiente que têm um "evento" esparso e irregular dentro deles —
    // faísca da sala elétrica, pingo do porão, tilintar da cozinha (ver
    // createLoop) — de propósito NÃO usam um LFO regular, porque um
    // padrão regular vira previsível/mecânico rápido demais pro ouvido.
    this.ambientTickers = [];
    this.heartbeatUntil = 0;
    this.nextBeat = 0;
    this.nextCreak = 0;
    this.sampleBuffers = new Map();
    this.sampleLoads = new Map();
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain();
    this.musicBus = ctx.createGain();
    this.sfxBus = ctx.createGain();
    this.musicBus.connect(this.master);
    this.sfxBus.connect(this.master);
    // leve compressão para evitar estouro nos jumpscares
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 8;
    comp.knee.value = 12; comp.attack.value = .008; comp.release.value = .18;
    this.master.connect(comp);
    comp.connect(ctx.destination);
    this.applyVolumes();
    onSettings(() => this.applyVolumes());

    const len = ctx.sampleRate * 2;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // distorção pesada para os jumpscares — drive bem mais forte que antes
    // e um pouco de assimetria (harmônicos pares), que é o que faz uma
    // distorção soar "errada"/hostil em vez de só "quente".
    this.dist = ctx.createWaveShaper();
    const curve = new Float32Array(2048);
    for (let i = 0; i < 2048; i++) {
      const x = (i / 1024) - 1;
      const s = Math.tanh(x * 16);
      curve[i] = Math.max(-1, Math.min(1, s + 0.18 * s * s * Math.sign(x))) * 0.92;
    }
    this.dist.curve = curve;
    this.distGain = ctx.createGain();
    this.distGain.gain.value = 0.95;
    this.dist.connect(this.distGain);
    this.distGain.connect(this.sfxBus);
    this.ready = true;
    // São seis arquivos curtos, carregados uma vez depois do gesto de áudio.
    // O jogo continua usando síntese imediatamente se a rede ou o decode falhar.
    void this.preloadScareSamples();
  }

  async preloadScareSamples() {
    if (!this.ready || !this.ctx) return;
    const files = ['tonho', 'marola', 'lume', 'gregorio', 'maestro'].map(kind => [`jumpscare_${kind}`, `jumpscare_${kind}.mp3`]);
    files.push(['fatalTail', 'fatalTail.mp3']);
    await Promise.all(files.map(async ([key, file]) => {
      if (this.sampleBuffers.has(key) || this.sampleLoads.has(key)) return this.sampleLoads.get(key);
      const task = (async () => {
        try {
          const response = await fetch(`/jogos/meia-lua/audio/jumpscare/${encodeURIComponent(file)}`);
          if (!response.ok) return null;
          const encoded = await response.arrayBuffer();
          const buffer = await this.ctx.decodeAudioData(encoded.slice(0));
          let peak = 0;
          for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
            const samples = buffer.getChannelData(channel);
            for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
          }
          this.sampleBuffers.set(key, { buffer, peak: peak || 1 });
          return buffer;
        } catch {
          return null;
        } finally {
          this.sampleLoads.delete(key);
        }
      })();
      this.sampleLoads.set(key, task);
      return task;
    }));
  }

  playSample(sample, when, vol, pan = 0, { peakTarget = 0.46, gainCap = 0.56 } = {}) {
    if (!this.ready || !sample?.buffer) return false;
    const source = this.ctx.createBufferSource();
    source.buffer = sample.buffer;
    const gain = this.ctx.createGain();
    let panner = null;
    // Normaliza picos e limita a saída da amostra antes do compressor mestre.
    gain.gain.value = Math.max(0, Math.min(gainCap, peakTarget / sample.peak) * Math.max(0, Math.min(1, vol)));
    source.connect(gain);
    if (pan && this.ctx.createStereoPanner) {
      panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      gain.connect(panner);
      panner.connect(this.sfxBus);
    } else gain.connect(this.sfxBus);
    source.start(Math.max(this.now, when));
    source.onended = () => { try { source.disconnect(); gain.disconnect(); panner?.disconnect(); } catch {} };
    return true;
  }

  duck(seconds = 0.12) {
    if (!this.ready) return;
    const t = this.now;
    for (const bus of [this.musicBus]) {
      bus.gain.cancelScheduledValues(t);
      bus.gain.setValueAtTime(0.0001, t);
      bus.gain.linearRampToValueAtTime(settings.music, t + seconds + 1.2);
    }
  }

  applyVolumes() {
    if (!this.ctx) return;
    this.master.gain.value = settings.master;
    this.musicBus.gain.value = settings.music;
    this.sfxBus.gain.value = settings.sfx;
  }

  get now() { return this.ctx.currentTime; }

  // ---------- blocos ----------
  out(vol = 1, pan = 0, bus = this.sfxBus) {
    const g = this.ctx.createGain();
    g.gain.value = vol;
    if (pan && this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(p); p.connect(bus);
    } else g.connect(bus);
    return g;
  }

  noise(dest, t, dur, { type = 'lowpass', freq = 1000, q = 1, vol = 1, attack = 0.005, freqEnd } = {}) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest);
    src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }

  tone(dest, t, dur, { type = 'sine', freq = 440, freqEnd, vol = 0.3, attack = 0.01, detune = 0 } = {}) {
    const o = this.ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.detune.value = detune;
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.05);
  }

  // Modulação em anel (AM verdadeira: portadora × modulador, ambas a taxa
  // de áudio). É o truque clássico de som de terror/ficção científica pra
  // timbre metálico e inumano — bem mais hostil que uma onda "limpa"
  // varrendo de frequência, que soa mais como sirene do que como grito.
  ringMod(dest, t, dur, { freq, freqEnd, mod, modEnd, type = 'sawtooth', vol = 0.5, attack = 0.002, detune = 0 } = {}) {
    const car = this.ctx.createOscillator();
    car.type = type; car.frequency.setValueAtTime(freq, t); car.detune.value = detune;
    if (freqEnd) car.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine'; lfo.frequency.setValueAtTime(mod, t);
    if (modEnd) lfo.frequency.exponentialRampToValueAtTime(modEnd, t + dur);
    const ring = this.ctx.createGain();
    ring.gain.setValueAtTime(0, t); // a saída do lfo (amplitude ±1) vira o próprio ganho -> multiplicação real
    lfo.connect(ring.gain);
    car.connect(ring);
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(vol, t + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    ring.connect(env); env.connect(dest);
    car.start(t); car.stop(t + dur + 0.05);
    lfo.start(t); lfo.stop(t + dur + 0.05);
  }

  // ---------- efeitos ----------
  play(name, { vol = 1, pan = 0, variant } = {}) {
    if (!this.ready || vol <= 0.01) return;
    const t = this.now;
    if (name === 'jumpscare' || name === 'jumpscareFatal') {
      const voiceFor = { alto: 'gregorio', marola: 'marola', lume: 'lume', pipoca: 'tonho' };
      const voice = this.sampleBuffers.has(`jumpscare_${variant}`) ? variant : (voiceFor[variant] || 'tonho');
      const sample = this.sampleBuffers.get(`jumpscare_${voice}`);
      if (sample) {
        const level = settings.intenseEffects ? vol : vol * 0.68;
        const scareGain = settings.intenseEffects ? { peakTarget: 0.72, gainCap: 0.78 } : {};
        this.playSample(sample, t, level, pan, scareGain);
        if (name === 'jumpscareFatal') {
          const tail = this.sampleBuffers.get('fatalTail');
          if (tail) this.playSample(tail, t + Math.min(0.62, sample.buffer.duration * 0.58), level * 0.56, pan, settings.intenseEffects ? { peakTarget: 0.64, gainCap: 0.7 } : {});
        }
        this.duck(0.4);
        return;
      }
      // Efeitos intensos desligados reduzem o ganho também no fallback sintetizado.
      if (!settings.intenseEffects) vol *= 0.68;
    }
    this.effectTimes ||= new Map();
    const quiet = ['whisper','metal','child','breathDistant','stepsBehind'].includes(name);
    if (quiet && t - (this.effectTimes.get(name) ?? -Infinity) < 1.2) return;
    if (quiet) this.effectTimes.set(name,t);
    const o = this.out(vol, pan);
    switch (name) {
      case 'woodTap': case 'pipeKnock': case 'handle': case 'chain': case 'utensils': case 'glass':
      case 'wetStep': case 'water': case 'drip': case 'paper': case 'curtain': case 'cartWheel': case 'vent':
      case 'motorStop': case 'motorStart': case 'buzzShort': case 'relayTick': {
        // Materiais do cenário, com envelopes curtos. Sem novos loops/timers.
        const materials = {
          woodTap:[180,.12,.8],pipeKnock:[420,.22,4],handle:[920,.18,2],chain:[2100,.32,3],
          utensils:[2800,.26,4],glass:[3700,.38,6],wetStep:[380,.28,.8],water:[2300,.8,.6],
          drip:[1400,.13,5],paper:[4200,.45,.7],curtain:[650,.85,.7],cartWheel:[310,.7,3],
          vent:[170,.6,2],motorStop:[110,.7,2],motorStart:[65,.8,2],buzzShort:[130,.4,3],relayTick:[1200,.08,1],
        };
        const [freq,duration,q] = materials[name];
        this.noise(o,t,duration,{type:'bandpass',freq,q,vol:.32,attack:duration>.4?.06:.006});
        if (['pipeKnock','glass','woodTap','drip'].includes(name)) this.tone(o,t,duration,{type:'sine',freq,freqEnd:freq*.83,vol:.12,attack:.004});
        if (name==='motorStop'||name==='motorStart') this.tone(o,t,duration,{type:'triangle',freq,freqEnd:name==='motorStop'?32:125,vol:.12,attack:.05});
        if (name==='chain'||name==='utensils') this.noise(o,t+.13,.1,{type:'bandpass',freq:freq*.7,q:4,vol:.2,attack:.004});
        break;
      }
      case 'step': this.noise(o, t, 0.09, { freq: 500 + Math.random() * 300, vol: 0.25 }); break;
      case 'animStep':
        this.noise(o, t, 0.16, { freq: 180, vol: 0.6 });
        this.tone(o, t, 0.12, { type: 'square', freq: 70 + Math.random() * 20, vol: 0.12 });
        break;
      case 'doorOpen': this.tone(o, t, 0.5, { type: 'sawtooth', freq: 180, freqEnd: 90, vol: 0.08 }); this.noise(o, t, 0.25, { freq: 900, vol: 0.2 }); break;
      case 'doorClose': case 'slam': this.noise(o, t, name === 'slam' ? 0.6 : 0.3, { freq: 220, vol: name === 'slam' ? 1 : 0.6 }); this.tone(o, t, 0.25, { freq: 60, vol: 0.5 }); break;
      case 'doorPower':
        this.tone(o, t, 0.35, { type: 'square', freq: 90, freqEnd: 40, vol: 0.2 });
        this.noise(o, t + 0.25, 0.35, { freq: 140, vol: 0.9 });
        break;
      case 'doorBreak': case 'bash':
        this.noise(o, t, 0.5, { freq: 300, vol: 1 });
        this.tone(o, t, 0.4, { type: 'square', freq: 55, vol: 0.4 });
        this.tone(o, t + 0.05, 0.3, { type: 'triangle', freq: 1200, freqEnd: 300, vol: 0.1 });
        break;
      case 'locked': this.tone(o, t, 0.08, { type: 'square', freq: 300, vol: 0.1 }); this.tone(o, t + 0.1, 0.08, { type: 'square', freq: 260, vol: 0.1 }); break;
      case 'click': this.tone(o, t, 0.03, { type: 'square', freq: 1800, vol: 0.12 }); break;
      case 'pickup': this.tone(o, t, 0.12, { freq: 660, vol: 0.2 }); this.tone(o, t + 0.08, 0.2, { freq: 990, vol: 0.2 }); break;
      case 'use': this.tone(o, t, 0.2, { type: 'triangle', freq: 440, freqEnd: 880, vol: 0.2 }); break;
      case 'search': for (let i = 0; i < 4; i++) this.noise(o, t + i * 0.12, 0.1, { type: 'bandpass', freq: 1500 + Math.random() * 1500, vol: 0.25 }); break;
      case 'repair': for (let i = 0; i < 3; i++) this.tone(o, t + i * 0.15, 0.06, { type: 'square', freq: 1400 + Math.random() * 600, vol: 0.06 }); break;
      case 'deliver': this.tone(o, t, 0.15, { type: 'square', freq: 220, vol: 0.12 }); this.tone(o, t + 0.12, 0.4, { freq: 523, vol: 0.18 }); break;
      case 'hide': this.noise(o, t, 0.35, { freq: 400, vol: 0.4 }); break;
      case 'breaker': this.noise(o, t, 0.1, { freq: 3000, vol: 0.6, type: 'highpass' }); this.tone(o, t, 0.6, { type: 'sawtooth', freq: 60, vol: 0.12 }); break;
      case 'quest': [523, 659, 784].forEach((f, i) => this.tone(o, t + i * 0.12, 0.5, { type: 'triangle', freq: f, vol: 0.2 })); break;
      case 'levelup': [392, 523, 659, 784, 1046].forEach((f, i) => this.tone(o, t + i * 0.09, 0.5, { type: 'triangle', freq: f, vol: 0.18 })); break;
      case 'laugh':
        for (let i = 0; i < 5; i++) {
          this.tone(o, t + i * 0.16, 0.13, { type: 'sawtooth', freq: 260 - i * 18, vol: 0.12, detune: Math.random() * 30 });
          this.noise(o, t + i * 0.16, 0.12, { type: 'bandpass', freq: 900, q: 4, vol: 0.12 });
        }
        break;
      case 'choir': {
        // evento "O Coro": vozes dissonantes cantando baixinho, bem longe
        // de qualquer melodia — um acorde errado sustentado, sem batida.
        const voices = [220, 233.08, 311.13, 415.3, 440 * Math.pow(2, 6 / 12)];
        for (let i = 0; i < voices.length; i++) {
          this.tone(o, t + i * 0.35, 3.2, {
            type: 'sine', freq: voices[i], vol: 0.05 + Math.random() * 0.02,
            attack: 0.9, detune: -20 + Math.random() * 40,
          });
          this.tone(o, t + i * 0.35 + 0.1, 3, {
            type: 'triangle', freq: voices[i] / 2, vol: 0.03, attack: 1.1,
          });
        }
        this.noise(o, t, 3.4, { type: 'bandpass', freq: 1800, q: 5, vol: 0.05, attack: 1.4 });
        break;
      }
      case 'music': case 'musicbox': {
        const scale = [0, 3, 5, 6, 7, 10, 12];
        let tt = t;
        for (let i = 0; i < 8; i++) {
          const f = 523 * Math.pow(2, scale[Math.floor(Math.random() * scale.length)] / 12);
          this.tone(o, tt, 0.7, { type: 'sine', freq: f, vol: 0.12, detune: -25 + Math.random() * 10 });
          this.tone(o, tt, 0.4, { type: 'triangle', freq: f * 2, vol: 0.03 });
          tt += 0.22 + (Math.random() < 0.2 ? 0.2 : 0);
        }
        break;
      }
      case 'child': [330, 294, 262, 294, 330].forEach((f, i) => this.tone(o, t + i * 0.35, 0.34, { freq: f, vol: 0.06, detune: Math.random() * 40 })); break;
      case 'metal': this.tone(o, t, 1.6, { type: 'triangle', freq: 180, vol: 0.2 }); this.tone(o, t, 1.2, { type: 'sine', freq: 731, vol: 0.12 }); this.noise(o, t, 0.15, { freq: 2000, vol: 0.4 }); break;
      case 'drag': this.noise(o, t, 1.1, { type: 'bandpass', freq: 300, q: 2, vol: 0.5, attack: 0.2 }); break;
      case 'steps': for (let i = 0; i < 6; i++) this.noise(o, t + i * 0.28, 0.14, { freq: 200, vol: 0.5 }); break;
      case 'phone':
        for (let r = 0; r < 3; r++) for (let i = 0; i < 10; i++) this.tone(o, t + r * 1.2 + i * 0.05, 0.045, { type: 'square', freq: i % 2 ? 800 : 950, vol: 0.06 });
        break;
      case 'phonePick': this.noise(o, t, 0.5, { type: 'highpass', freq: 2000, vol: 0.2 }); break;
      case 'bite':
        // Fechamento da mandíbula, peso e atrito; curto, sem música de aviso.
        this.noise(o, t, .12, { type: 'bandpass', freq: 1450, q: 1.1, vol: .62, attack: .002, freqEnd: 620 });
        this.tone(o, t, .24, { type: 'triangle', freq: 92, freqEnd: 34, vol: .52, attack: .004 });
        this.noise(o, t + .035, .2, { type: 'lowpass', freq: 430, vol: .42, attack: .006 });
        this.tone(o, t + .045, .11, { type: 'square', freq: 740, freqEnd: 180, vol: .13, attack: .002 });
        this.duck(.2);
        break;
      case 'scream':
        // O aviso ouvido pelos colegas é impacto físico, sem grito sintético.
        this.noise(o,t,.24,{type:'bandpass',freq:380,q:1.2,vol:.3,attack:.012}); break;
      case 'altoApproach':
        this.noise(o,t,.65,{type:'bandpass',freq:260,q:3,vol:.24,attack:.08});
        this.tone(o,t+.1,.5,{freq:67,freqEnd:49,vol:.16,attack:.06});
        this.noise(o,t+.8,.12,{type:'bandpass',freq:820,vol:.18,attack:.01}); break;
      case 'jumpscare': case 'jumpscareFatal': {
        // Massa, atrito e articulação: cada corpo tem uma resposta curta própria.
        const profiles = {
          tonho:[82,460,.48,.012], marola:[58,270,.7,.035], lume:[145,1150,.27,.006],
          gregorio:[43,330,.65,.015], maestro:[96,620,.8,.06], alto:[51,740,.56,.009],
        };
        const [base,metal,duration,attack] = profiles[variant] || profiles.tonho;
        o.gain.value *= .65;
        this.noise(o,t,duration,{type:'bandpass',freq:metal,q:1.6,vol:.42,attack,freqEnd:metal*.55});
        this.tone(o,t,.32,{type:'sine',freq:base,freqEnd:base*.6,vol:.3,attack:.012});
        this.noise(o,t+.09,.13,{type:'lowpass',freq:1300,vol:.2,attack:.008});
        if (variant==='maestro') this.tone(o,t+.12,.55,{freq:base*1.06,freqEnd:base*.8,vol:.12,attack:.05});
        if (variant==='alto') this.noise(o,t+.22,.16,{type:'bandpass',freq:360,q:4,vol:.22,attack:.01});
        this.duck(.4);
        break;
      }
      case 'teleportOut':
        // "sumiço" do animatrônico depois de atacar: estática subindo +
        // um tom grave escorregando pra baixo, cortando seco no final.
        this.noise(o, t, 0.5, { type: 'highpass', freq: 3200, vol: 0.6, attack: 0.002, freqEnd: 9500 });
        this.tone(o, t, 0.35, { type: 'sine', freq: 820, freqEnd: 55, vol: 0.32, attack: 0.002 });
        this.tone(o, t + 0.05, 0.18, { type: 'square', freq: 1700, vol: 0.08, attack: 0.001 });
        break;
      case 'notice': {
        // "ele percebeu": raspão metálico + inspiração reversa + um peso
        // grave no final. A versão antiga fechava com uma batida seca e
        // curtíssima em volume MÁXIMO (vol:1, attack quase instantâneo) —
        // bem mais alta que qualquer outro elemento do próprio som — e
        // ficava com cara de efeito de desenho animado ("tum"), quebrando
        // a tensão em vez de sustentar ela (pedido: tirar esse "tum"
        // ridículo). Trocado por um afundamento grave mais longo e com
        // ataque suave — ainda se sente no peito, mas não soa como uma
        // batida de caixa de som estourando.
        this.noise(o, t, 0.42, { type: 'bandpass', freq: 1150, q: 1.8, vol: 0.22, attack: 0.16, freqEnd: 2100 });
        this.tone(o, t + 0.12, 0.28, { type: 'sine', freq: 130, freqEnd: 92, vol: 0.11, attack: 0.08 });
        break;
      }
      case 'cymbals':
        for (let k = 0; k < 3; k++) {
          const tt = t + k * 0.22;
          this.noise(o, tt, 0.7, { type: 'highpass', freq: 5000, vol: 0.9, attack: 0.002 });
          this.noise(o, tt, 0.5, { type: 'bandpass', freq: 8000, q: 3, vol: 0.6, attack: 0.002 });
          this.tone(o, tt, 0.6, { type: 'square', freq: 3130, vol: 0.05, attack: 0.002 });
        }
        break;
      case 'radio':
        this.noise(o, t, 0.9, { type: 'bandpass', freq: 1800, q: 2, vol: 0.35, attack: 0.02 });
        this.tone(o, t + 0.1, 0.3, { type: 'square', freq: 440 + Math.random() * 300, vol: 0.05 });
        break;
      case 'gasp': this.noise(o, t, 0.6, { type: 'bandpass', freq: 1100, q: 1.5, vol: 0.9, attack: 0.03 }); break;
      case 'thunder':
        this.noise(o, t, 0.25, { type: 'highpass', freq: 2000, vol: 0.5 * vol, attack: 0.002 });
        this.noise(o, t + 0.15, 3.2, { type: 'lowpass', freq: 220, vol: 1, attack: 0.08, freqEnd: 60 });
        break;
      case 'heartbeatFast':
        this.tone(o, t, 0.1, { freq: 70, freqEnd: 40, vol: 1 });
        this.tone(o, t + 0.12, 0.1, { freq: 60, freqEnd: 36, vol: 0.7 });
        break;
      case 'stepNear':
        this.noise(o, t, 0.2, { freq: 120, vol: 1 });
        this.tone(o, t, 0.18, { type: 'square', freq: 48, vol: 0.35 });
        break;
      case 'chaseSting':
        this.tone(o, t, 1.4, { type: 'sawtooth', freq: 110, vol: 0.25 });
        this.tone(o, t, 1.4, { type: 'sawtooth', freq: 116, vol: 0.25 });
        this.noise(o, t, 0.6, { type: 'highpass', freq: 4000, vol: 0.3 });
        break;
      case 'blackout':
        this.tone(o, t, 2.5, { type: 'sawtooth', freq: 120, freqEnd: 30, vol: 0.4 });
        this.noise(o, t, 0.3, { freq: 5000, type: 'highpass', vol: 0.6 });
        break;
      case 'powerOn': this.tone(o, t, 1.2, { type: 'sawtooth', freq: 40, freqEnd: 120, vol: 0.3 }); break;
      // Evento "O Show": susto de abertura (pancadão de órgão distorcido +
      // ringMod, igual ao timbre usado nos jumpscares) seguido por uma
      // valsinha de calíope desafinada que o cliente refaz em loop
      // enquanto o show dura (ver onFx 'show' em game.js).
      case 'showtimeSting':
        this.ringMod(o, t, 1.3, { type: 'sawtooth', freq: 65, freqEnd: 48, mod: 38, modEnd: 30, vol: 0.55, attack: 0.005 });
        this.tone(o, t, 1.3, { type: 'sawtooth', freq: 130, vol: 0.3, detune: -12 });
        this.noise(o, t, 0.5, { type: 'highpass', freq: 3000, vol: 0.5, attack: 0.002 });
        this.tone(o, t + 0.05, 1.1, { type: 'square', freq: 196, vol: 0.18, detune: 18 });
        this.duck(1.2);
        break;
      case 'showtimeLoop': {
        // Valsa de caixinha de música torta — não é uma escala repetindo:
        // é um fraseado em compasso 3 (tema de aniversário desviado pro
        // modo frígio), com uma nota "errada" de vez em quando, um zumbido
        // grave contínuo por baixo segurando a tensão, e um harmônico em
        // trítono quase inaudível sustentado o tempo todo — é isso que
        // faz soar errado mesmo quando as notas acertam.
        const notes = [
          { f: 233.08, d: 0.42 }, { f: 277.18, d: 0.42 }, { f: 311.13, d: 0.58 },
          { f: 349.23, d: 0.42 }, { f: 311.13, d: 0.42 }, { f: 277.18, d: 0.58 },
          { f: 233.08, d: 0.42 }, { f: 220.0, d: 0.7 },
        ];
        let tt = t;
        for (const n of notes) {
          const wrong = Math.random() < 0.14;
          const f = n.f * (wrong ? 1.06 : 1);
          this.tone(o, tt, n.d * 0.92, { type: 'triangle', freq: f, vol: 0.16, attack: 0.03, detune: -10 + Math.random() * 20 });
          this.tone(o, tt, n.d * 0.6, { type: 'sine', freq: f * 2, vol: 0.04, detune: 6 });
          tt += n.d;
        }
        this.tone(o, t, tt - t, { type: 'sawtooth', freq: 55, vol: 0.07, detune: -6 });
        this.tone(o, t, tt - t, { type: 'sine', freq: 233.08 * Math.SQRT2, vol: 0.025 });
        break;
      }
      // Motivo vocal/instrumental de cada personagem durante "Hora do
      // Show" (ver o fx 'showPhase' phase:'atuacao' — Match.js escala o
      // holofote entre os animatrônicos do elenco, um de cada vez, e o
      // cliente toca o motivo correspondente aqui). Curto de propósito
      // (a "fala" de cada um no meio da música, não uma música inteira) e
      // no mesmo espírito tímbrico de JUMPSCARE_VOICES (grave e gutural /
      // molhado / agudo insetóide / metálico / dissonante-musical), só
      // que em registro de "cantando", não de "gritando".
      case 'showFeatureTonho':
        [98, 110, 87.3].forEach((f, i) => this.tone(o, t + i * 0.22, 0.5, { type: 'triangle', freq: f, vol: 0.22, attack: 0.04 }));
        break;
      case 'showFeatureMarola': {
        const lfo = this.ctx.createOscillator(); lfo.frequency.value = 5.5;
        const lg = this.ctx.createGain(); lg.gain.value = 8; lfo.connect(lg); lfo.start(t); lfo.stop(t + 0.9);
        [174.6, 196, 220].forEach((f, i) => {
          const oo = this.ctx.createOscillator(); oo.type = 'sine'; oo.frequency.setValueAtTime(f, t + i * 0.24);
          lg.connect(oo.detune);
          const gg = this.ctx.createGain(); gg.gain.setValueAtTime(0.0001, t + i * 0.24);
          gg.gain.exponentialRampToValueAtTime(0.2, t + i * 0.24 + 0.05);
          gg.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.24 + 0.3);
          oo.connect(gg); gg.connect(o); oo.start(t + i * 0.24); oo.stop(t + i * 0.24 + 0.35);
        });
        break;
      }
      case 'showFeatureLume':
        [880, 1046, 1318, 1046].forEach((f, i) => this.tone(o, t + i * 0.1, 0.14, { type: 'square', freq: f, vol: 0.1, attack: 0.005 }));
        break;
      case 'showFeatureGregorio':
        this.ringMod(o, t, 0.7, { type: 'sawtooth', freq: 78, mod: 24, vol: 0.28, attack: 0.02 });
        this.tone(o, t, 0.6, { type: 'square', freq: 78, vol: 0.12 });
        break;
      case 'showFeatureMaestro':
        // Um acorde só (ele é "o maestro" — não canta uma frase, marca o
        // compasso), quase musical mesmo sendo dissonante.
        [261.6, 311.1, 392, 466.2].forEach((f) => this.tone(o, t, 1.1, { type: 'sawtooth', freq: f, vol: 0.09, attack: 0.06 }));
        break;
      // Fase "estranho" (ver Match.js runShowEvent) — um soluço bem curto
      // no áudio, quase como se a faixa tivesse pulado um instante.
      case 'showGlitch':
        this.duck(0.18);
        this.noise(o, t, 0.15, { type: 'highpass', freq: 3500, vol: 0.2 });
        break;
      case 'static': this.noise(o, t, 0.4, { type: 'highpass', freq: 2500, vol: 0.4 }); break;
      case 'flare': this.noise(o, t, 1.4, { type: 'highpass', freq: 1500, vol: 0.6, attack: 0.05 }); this.tone(o, t, 0.2, { type: 'square', freq: 90, vol: 0.4 }); break;
      case 'tired': this.noise(o, t, 0.9, { type: 'bandpass', freq: 700, q: 3, vol: 0.4, attack: 0.2 }); break;
      case 'roll': for (let i = 0; i < 10; i++) this.noise(o, t + i * 0.07, 0.06, { freq: 250, vol: 0.5 }); break;
      case 'conduct': [262, 311, 370, 523].forEach((f, i) => this.tone(o, t + i * 0.18, 0.9, { type: 'sawtooth', freq: f / 2, vol: 0.1 })); break;
      case 'whisper': this.noise(o, t, 1.5, { type: 'bandpass', freq: 2500, q: 6, vol: 0.2, attack: 0.3 }); break;
      // "Presença" (ver o case 'presenca' em Match.js, server): uma
      // expiração grave e rouca que cresce devagar e corta de repente, sem
      // nenhum grito — bem diferente do timbre agudo/etéreo do 'whisper'
      // acima. O silêncio logo depois é a parte que assusta; não tem
      // nenhuma imagem acompanhando, só esse som bem perto do ouvido.
      case 'presence':
        this.noise(o, t, 1.15, { type: 'bandpass', freq: 220, q: 1.1, vol: 0.55, attack: 0.5 });
        this.noise(o, t + 0.08, 0.95, { type: 'lowpass', freq: 340, vol: 0.32, attack: 0.6 });
        this.tone(o, t, 1.2, { type: 'sine', freq: 62, freqEnd: 46, vol: 0.26, attack: 0.5 });
        break;
      // Passos atrás do jogador que somem quando ele vira (ver o case
      // 'passosAtras' em Match.js, server) — só 2-3 passadas curtas e
      // abafadas, nunca uma caminhada completa; ninguém está lá de verdade.
      case 'stepsBehind':
        for (let i = 0; i < 2 + Math.floor(Math.random() * 2); i++) {
          this.noise(o, t + i * (0.3 + Math.random() * 0.12), 0.12, { type: 'lowpass', freq: 260, vol: 0.4, attack: 0.01 });
        }
        break;
      // Respiração distante e ambígua (ver o case 'respiracaoDistante' em
      // Match.js) — parecida com 'presence' só que mais fraca e sem
      // crescimento/corte abrupto, porque dessa vez não é bem perto do
      // ouvido, é alguma coisa "lá longe".
      case 'breathDistant':
        this.noise(o, t, 1.4, { type: 'bandpass', freq: 180, q: 1, vol: 0.22, attack: 0.4 });
        this.tone(o, t, 1.4, { type: 'sine', freq: 55, vol: 0.1, attack: 0.4 });
        break;
      // Pulso de tensão de um susto falso (ver o case 'falsoAlarme' em
      // Match.js): a mesma "subida" sonora de um jumpscare de verdade, só
      // que cortada bem antes de explodir — o alívio de "não era nada" é
      // proposital (pedido #6).
      case 'tensionPulse':
        this.tone(o, t, 0.9, { type: 'sawtooth', freq: 70, freqEnd: 130, vol: 0.14, attack: 0.1 });
        this.noise(o, t + 0.15, 0.5, { type: 'highpass', freq: 1800, vol: 0.15, attack: 0.1 });
        break;
      case 'hurt': this.tone(o, t, 0.3, { type: 'square', freq: 150, freqEnd: 60, vol: 0.3 }); break;
      case 'wings': for (let i = 0; i < 8; i++) this.noise(o, t + i * 0.06, 0.05, { type: 'bandpass', freq: 400, q: 1, vol: 0.4 }); break;
      case 'final': this.play('conduct'); this.play('musicbox'); this.tone(o, t, 4, { type: 'sawtooth', freq: 55, vol: 0.3 }); break;
    }
  }

  // Reforço sensorial por ESTADO do animatrônico (ALERT/OBSERVE/CHASE) —
  // chamado pelo stateSting()/chaseStep() do cliente (ver game.js). Esse
  // método nunca tinha sido escrito de verdade: toda chamada a
  // `audio.stateSting(...)` estourava "audio.stateSting is not a
  // function" e, como ela acontece DENTRO do loop de buildEntities() em
  // game.js (sem try/catch), a exceção abortava aquela chamada inteira
  // ANTES de chegar em `S.players = players; S.anims = anims;` — o jogo
  // ficava com a última posição desenhada com sucesso "congelada" na tela
  // (o bicho parecia grudado no jogador, porque literalmente nada mais
  // era redesenhado dali pra frente, já que o mesmo estado ALERT
  // continuava "novo" pro animStateSeen — que também nunca chegava a ser
  // atualizado, por causa do mesmo erro — e estourava de novo todo
  // quadro seguinte). Esse é o bug real por trás do animatrônico "grudar"
  // relatado de novo mesmo depois do fix em avoidPlayerOverlap().
  stateSting(state, kind, { vol = 1, pan = 0 } = {}) {
    if (!this.ready || vol <= 0.01) return;
    const t = this.now;
    const o = this.out(vol, pan);
    const v = JUMPSCARE_VOICES[kind] || JUMPSCARE_VOICES.tonho;
    switch (state) {
      // OBSERVE: "um único toque bem curto" (ver o comentário do case
      // 'sighting' em game.js/onFx) — o mais discreto dos três de
      // propósito, pra manter a dúvida de "eu vi mesmo alguma coisa?".
      case 'observe':
        this.tone(o, t, 0.09, { type: 'sine', freq: v.base * 1.4, freqEnd: v.base * 0.9, vol: 0.5, attack: 0.01 });
        this.noise(o, t, 0.05, { type: 'bandpass', freq: v.top * 0.3, q: 3, vol: 0.3, attack: 0.005 });
        break;
      // ALERT: usado tanto JUNTO do 'notice' grande (é você quem foi
      // percebido — aqui é só um complemento, não repete a batida) quanto
      // SOZINHO (você vê ele notar outro jogador, mais abafado e
      // espacializado) — por isso precisa ser pequeno: um puxão curto de
      // tensão, nunca outra batida forte competindo com a de 'notice'.
      case 'alert':
        this.tone(o, t, 0.16, { type: 'sawtooth', freq: v.growl * 2.2, freqEnd: v.growl * 1.1, vol: 0.4, attack: 0.004 });
        this.noise(o, t, 0.08, { type: 'highpass', freq: 2200, vol: 0.25, attack: 0.002 });
        break;
      // CHASE: pulso curto casado com a cadência dos passos de
      // perseguição (ver chaseStep() em game.js) — o volume já vem maior
      // conforme a distância encurta, então aqui só dá o "corpo" do soco.
      case 'chase':
        this.tone(o, t, 0.12, { type: 'square', freq: v.harsh * 0.6, freqEnd: v.harsh * 0.3, vol: 0.5, attack: 0.002 });
        this.noise(o, t, 0.1, { type: 'bandpass', freq: v.top * 0.4, q: 2, vol: 0.35, attack: 0.002 });
        break;
    }
  }

  // ---------- loops contínuos ----------
  // Nomes de loop "ambiente" — o mundo ao redor, não pistas de perigo real
  // (diferente de 'chase'/'tension'/'breath'/'static', que carregam
  // informação de verdade pro jogador e por isso NÃO abafam durante o
  // evento "silêncio" — ver duckAmbient abaixo e o case 'silencio' em
  // Match.js). Isso é o que faz a diferença entre "abafar o clima" (bom)
  // e "abafar um aviso que a pessoa precisava ouvir" (ruim).
  static AMBIENT_LOOPS = new Set(['ambient', 'wind', 'rain', 'generator', 'freezer', ...AREA_AMBIENCE_LOOPS]);

  setLoop(name, vol) {
    if (!this.ready) return;
    const v = AudioSystem.AMBIENT_LOOPS.has(name) ? vol * this.ambientDuckFactor() : vol;
    let l = this.loops.get(name);
    if (!l) {
      if (v <= 0.001) return;
      l = this.createLoop(name);
      this.loops.set(name, l);
    }
    l.gain.gain.setTargetAtTime(Math.max(0, v), this.now, 0.15);
  }

  // Evento "silêncio" (ver o case 'silencio' em Match.js, server): abafa o
  // ambiente por `dur` segundos — fade rápido pro silêncio, um trecho
  // realmente mudo no meio, fade de volta no final — sem precisar tocar em
  // cada loop individualmente: como setLoop() já roda a cada frame com o
  // volume "certo" de cada loop (ver update de áudio em game.js), só
  // multiplicar esse volume por um fator 1→0→1 aqui já abafa e devolve
  // tudo de forma consistente, sem brigar com as automações normais.
  duckAmbient(dur = 5) {
    if (!this.ready) return;
    this._duckStart = this.now;
    this._duckDur = Math.max(1.8, dur);
  }

  ambientDuckFactor() {
    if (!this._duckDur) return 1;
    const elapsed = this.now - this._duckStart;
    if (elapsed >= this._duckDur) { this._duckDur = 0; return 1; }
    const fadeOut = 0.6, fadeIn = 1.0;
    if (elapsed < fadeOut) return 1 - elapsed / fadeOut;
    if (elapsed > this._duckDur - fadeIn) return Math.max(0, (this._duckDur - elapsed) / fadeIn);
    return 0;
  }

  createLoop(name) {
    const ctx = this.ctx;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const bus = name === 'ambient' || name === 'chase' ? this.musicBus : this.sfxBus;
    gain.connect(bus);
    const nodes = [];
    const osc = (type, freq, v, detune = 0) => {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; o.detune.value = detune;
      const g = ctx.createGain(); g.gain.value = v; o.connect(g); nodes.push(o); o.start(); return g;
    };
    const noise = (type, freq, v, q = 1) => {
      const s = ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = v; s.connect(f); f.connect(g); s.start(); nodes.push(s); return g;
    };
    if (name === 'ambient') {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220;
      osc('sawtooth', 43.65, 0.25).connect(lp);
      osc('sawtooth', 43.65, 0.25, 9).connect(lp);
      osc('sine', 65.4, 0.2, -6).connect(lp);
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
      const lg = ctx.createGain(); lg.gain.value = 90; lfo.connect(lg); lg.connect(lp.frequency); lfo.start(); nodes.push(lfo);
      lp.connect(gain);
      noise('lowpass', 300, 0.05).connect(gain);
    } else if (name === 'hum') {
      osc('sawtooth', 60, 0.05).connect(gain);
      osc('sine', 120, 0.06).connect(gain);
      noise('bandpass', 1200, 0.02, 5).connect(gain);
    } else if (name === 'generator') {
      osc('square', 38, 0.12).connect(gain);
      noise('lowpass', 180, 0.35).connect(gain);
    } else if (name === 'freezer') {
      osc('sine', 100, 0.1).connect(gain);
      noise('bandpass', 600, 0.08, 2).connect(gain);
    } else if (name === 'static') {
      noise('highpass', 1800, 0.4).connect(gain);
      noise('bandpass', 300, 0.15, 0.5).connect(gain);
    } else if (name === 'chase') {
      // Pressão grave e mecânica, sem acorde de sirene sobre os passos.
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 190;
      osc('sawtooth', 38, 0.12).connect(lp);
      osc('sine', 40, 0.14).connect(lp);
      noise('lowpass', 120, 0.12).connect(lp);
      lp.connect(gain);
    } else if (name === 'wind') {
      noise('bandpass', 500, 0.3, 0.7).connect(gain);
    } else if (name === 'tension') {
      // cluster dissonante agudo com tremolo — sobe quando alguém te encara
      const lp = ctx.createBiquadFilter(); lp.type = 'bandpass'; lp.frequency.value = 1400; lp.Q.value = 0.7;
      const trem = ctx.createGain(); trem.gain.value = 0.6;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 7;
      const lg = ctx.createGain(); lg.gain.value = 0.4;
      lfo.connect(lg); lg.connect(trem.gain); lfo.start(); nodes.push(lfo);
      noise('bandpass', 340, 0.08, 0.6).connect(lp);
      osc('sine', 46.25, 0.2).connect(trem);
      lp.connect(trem);
      noise('lowpass', 700, 0.025).connect(trem);
      trem.connect(gain);
    } else if (name === 'rain') {
      noise('highpass', 2500, 0.25, 0.5).connect(gain);
      noise('lowpass', 900, 0.12, 0.5).connect(gain);
    } else if (name === 'breath') {
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.45;
      const lg = ctx.createGain(); lg.gain.value = 0.25;
      const n = noise('bandpass', 800, 0.3, 1.2);
      const g2 = ctx.createGain(); g2.gain.value = 0.3;
      lfo.connect(lg); lg.connect(g2.gain); lfo.start(); nodes.push(lfo);
      n.connect(g2); g2.connect(gain);
    // ---- paisagens sonoras por área (ver shared/areaProfiles.js —
    // AREA_PROFILE.<id>.ambience aponta pra um desses nomes) — cada uma
    // com um timbre bem diferente das outras, de propósito (pedido: "não
    // use o mesmo loop de áudio em todas as salas").
    } else if (name === 'engine') {
      // Sala de Máquinas: motor pesado grave + batida mecânica irregular.
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
      osc('sawtooth', 41, 0.22).connect(lp);
      osc('square', 41.6, 0.1, 5).connect(lp);
      lp.connect(gain);
      const beatLfo = ctx.createOscillator(); beatLfo.type = 'square'; beatLfo.frequency.value = 2.1;
      const beatGain = ctx.createGain(); beatGain.gain.value = 0.06;
      beatLfo.connect(beatGain); beatGain.connect(gain); beatLfo.start(); nodes.push(beatLfo);
      noise('lowpass', 220, 0.08).connect(gain);
    } else if (name === 'buzz') {
      // Sala Elétrica: zumbido de 60Hz + faíscas de alta frequência que
      // entram e saem sem ritmo fixo (Math.random no lugar de um LFO
      // regular, pra não virar um padrão previsível).
      osc('sawtooth', 60, 0.09).connect(gain);
      osc('square', 120, 0.03).connect(gain);
      const spark = noise('highpass', 4200, 0.0001, 4);
      this.ambientTickers.push(() => {
        if (Math.random() < 0.02) spark.gain.setTargetAtTime(0.12, ctx.currentTime, 0.005);
        else spark.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
      });
      spark.connect(gain);
    } else if (name === 'drip') {
      // Porão/banheiros/manutenção: ressonância de água + pingos
      // espaçados de forma irregular (mesma técnica do 'buzz' acima).
      noise('bandpass', 900, 0.05, 3).connect(gain);
      const drop = noise('bandpass', 2200, 0.0001, 8);
      this.ambientTickers.push(() => {
        if (Math.random() < 0.012) drop.gain.setTargetAtTime(0.18, ctx.currentTime, 0.002);
        else drop.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.25);
      });
      drop.connect(gain);
    } else if (name === 'radio') {
      // Segurança/Sala de Controle/Sala Secreta: chiado de rádio com uma
      // portadora fraca por baixo — nunca chega a formar uma frase, só
      // sugere que "tem um sinal ali" (ambiguidade proposital).
      noise('bandpass', 2600, 0.06, 1.4).connect(gain);
      const carrier = ctx.createOscillator(); carrier.type = 'sine'; carrier.frequency.value = 1000;
      const cg = ctx.createGain(); cg.gain.value = 0.015;
      carrier.connect(cg); cg.connect(gain); carrier.start(); nodes.push(carrier);
    } else if (name === 'kitchen') {
      // Cozinha: zumbido de refrigeração + tilintar metálico esparso.
      osc('sine', 150, 0.07).connect(gain);
      noise('bandpass', 3000, 0.02, 2).connect(gain);
      const clink = noise('bandpass', 3800, 0.0001, 12);
      this.ambientTickers.push(() => {
        if (Math.random() < 0.008) clink.gain.setTargetAtTime(0.1, ctx.currentTime, 0.003);
        else clink.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.2);
      });
      clink.connect(gain);
    }
    return { gain, nodes };
  }

  /** Chamado a cada frame: batimentos cardíacos e rangidos ambientes */
  update(fear, inChase) {
    if (!this.ready) return;
    const t = this.now;
    const intensity = Math.max(fear / 100, inChase ? 1 : 0);
    if (intensity > 0.35 && t >= this.nextBeat) {
      if (!this.sampleBeat?.(intensity)) {
      const o = this.out(0.35 + intensity * 0.5, 0, this.musicBus);
      this.tone(o, t, 0.12, { freq: 60, freqEnd: 40, vol: 0.9 });
      this.tone(o, t + 0.16, 0.12, { freq: 55, freqEnd: 38, vol: 0.6 });
      }
      this.nextBeat = t + (1.1 - intensity * 0.6);
    }
    if (t >= this.nextCreak) {
      this.nextCreak = t + 8 + Math.random() * 16;
      if (this.sampleHouse?.()) { /* rangido em amostra */ } else {
      const o = this.out(0.15 + Math.random() * 0.2, Math.random() * 2 - 1, this.musicBus);
      if (Math.random() < 0.5) this.tone(o, t, 1.3, { type: 'sawtooth', freq: 300 + Math.random() * 200, freqEnd: 200, vol: 0.05 });
      else this.noise(o, t, 1.5, { type: 'bandpass', freq: 200 + Math.random() * 400, q: 8, vol: 0.3, attack: 0.4 });
      }
    }
    // só roda o ticker de um loop de ambiente se ele já foi criado (ver
    // createLoop) — senão é trabalho à toa pra um loop que está mudo/nem
    // existe ainda.
    for (const fn of this.ambientTickers) fn();
  }

  stopAll() {
    for (const l of this.loops.values()) l.gain.gain.setTargetAtTime(0, this.now, 0.2);
  }
}

export const audio = new AudioSystem();
// Camada Remaster: reverb, leito de tensão, sons distantes, novos efeitos, camadas de susto e música de menu.
installRemaster(audio, AudioSystem);
// Camada de amostras de terror (arquivos .ogg em audio/horror/), com o sintetizador como reserva.
installSamples(audio, AudioSystem);
