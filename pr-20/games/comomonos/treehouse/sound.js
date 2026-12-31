/* The sounds of the treehouse, made while they play like those of an old sound chip. There are no sound files. The browser
   allows sound only after a key, a click or a tap. */
import { readPreference, writePreference } from '/site-previews/pr-20/assets/player/panels.js';

const AUDIO = 'player/audio';   // the volume and mute of the website's own player
export function savedVolume() {
  const saved = readPreference(AUDIO);
  return saved?.muted ? 0 : (Number.isInteger(saved?.volume) ? saved.volume : 100)/100;
}
export function toggleMute() {
  const saved = readPreference(AUDIO);
  writePreference(AUDIO,{volume:100, ...saved, muted:!saved?.muted});
}

/* The sounds on any audio context, so the check can play them into a file. */
export function createChip(context, out) {
  // 11 kHz noise in 16 steps keeps the grain of old samples.
  const noise = context.createBuffer(1,11025,11025), data = noise.getChannelData(0);
  for (let i=0; i<data.length; i++) data[i] = Math.round((Math.random()*2-1)*8)/8;
  const about = value => value*(.93+Math.random()*.14);

  function shape(source, time, length, volume) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(.0001,time);
    gain.gain.exponentialRampToValueAtTime(volume,time+.004);
    gain.gain.exponentialRampToValueAtTime(.0001,time+length);
    source.connect(gain).connect(out);
  }
  function burst({at = 0, length = .08, volume = .1, from = 2000, to = from, type = 'bandpass', sharp = .8}) {
    const source = context.createBufferSource(), filter = context.createBiquadFilter(), time = context.currentTime+at;
    source.buffer = noise;
    source.loop = true;
    filter.type = type;
    filter.Q.value = sharp;
    filter.frequency.setValueAtTime(from,time);
    filter.frequency.exponentialRampToValueAtTime(to,time+length);
    source.connect(filter);
    shape(filter,time,length,volume);
    source.start(time,Math.random()*.9);
    source.stop(time+length);
  }
  function tone({at = 0, length = .1, volume = .05, from = 440, to = from, type = 'square'}) {
    const source = context.createOscillator(), time = context.currentTime+at;
    source.type = type;
    source.frequency.setValueAtTime(from,time);
    source.frequency.exponentialRampToValueAtTime(to,time+length);
    shape(source,time,length,volume);
    source.start(time);
    source.stop(time+length);
  }
  const tune = (notes, gap, more) => notes.forEach((from,i) => tone({at:i*gap, from, ...more}));

  const feet = {
    wood(force) {
      tone({type:'sine', from:about(210), to:110, length:.06, volume:.16*force});
      burst({from:about(1100), to:500, length:.045, volume:.14*force});
    },
    grass: force => burst({from:about(3000), to:1300, length:.09, volume:.32*force, sharp:.5}),
    stone(force) {
      burst({from:about(2200), to:1200, length:.055, volume:.36*force, sharp:1.2});
      tone({type:'triangle', from:about(340), to:200, length:.05, volume:.1*force});
    }
  };
  return {
    step: ground => feet[ground](.55),
    jump: () => tone({from:about(250), to:560, length:.13, volume:.045}),
    double() {
      tone({from:480, to:1060, length:.14, volume:.045});
      burst({from:1100, to:3800, length:.1, volume:.14});
    },
    dash() {
      burst({from:4100, to:420, length:.23, volume:.38, sharp:.6});
      tone({type:'triangle', from:320, to:65, length:.15, volume:.14});
    },
    land(ground, speed) {
      const force = Math.min(1.5,.6+speed*.16);
      feet[ground](force);
      tone({type:'sine', from:130, to:55, length:.11, volume:.2*force});
    },
    rung(up) {
      tone({type:'triangle', from:about(up ? 520 : 430), to:360, length:.06, volume:.07});
      burst({from:1500, to:700, length:.035, volume:.07});
    },
    banana(chain = 0) {
      const pitch = 1+chain*.1;
      tone({from:988*pitch, length:.07, volume:.04});
      tone({at:.04, from:1319*pitch, length:.16, volume:.045});
    },
    all: () => tune([784,988,1175,1568,1175,1568,1976],.09,{length:.2, volume:.045}),
    splash() {
      burst({type:'lowpass', from:3800, to:350, length:.55, volume:.42});
      burst({at:.05, from:900, to:2600, length:.3, volume:.1});
      for (let i=0; i<4; i++) tone({at:.22+i*.09, type:'sine', from:about(300+i*60), to:760, length:.07, volume:.07});
    },
    abyss() {
      tone({type:'triangle', from:640, to:80, length:.8, volume:.16});
      burst({type:'lowpass', from:1400, to:160, length:.8, volume:.22});
    },
    spring(high) {
      tone({type:'sine', from:170, to:high ? 760 : 560, length:.2, volume:.2});
      tone({at:.03, from:340, to:high ? 1500 : 1100, length:.16, volume:.03});
    },
    kick() {
      burst({from:1600, to:500, length:.06, volume:.3});
      tone({at:.01, from:about(380), to:820, length:.12, volume:.045});
    },
    chute() {
      burst({type:'lowpass', from:500, to:2600, length:.16, volume:.3});
      tone({at:.05, type:'triangle', from:420, to:620, length:.1, volume:.06});
    },
    cannon() {
      burst({type:'lowpass', from:1800, to:70, length:.5, volume:.42});
      tone({type:'sine', from:190, to:36, length:.42, volume:.26});
      tone({at:.12, from:300, to:1400, length:.42, volume:.025});
    },
    grab() {
      burst({from:900, to:1700, length:.05, volume:.2});
      tone({type:'triangle', from:about(300), to:400, length:.07, volume:.1});
    },
    zip: pace => burst({from:900+pace*340, to:1100+pace*380, length:.07, volume:.05+pace*.012, sharp:5}),
    skid: () => burst({from:2600, to:1500, length:.14, volume:.16, sharp:3}),
    scrape: () => burst({from:about(1900), to:1300, length:.07, volume:.07, sharp:2}),
    boing(force) { tone({type:'sine', from:about(260), to:430, length:.09, volume:.05+.1*force}); },
    chirp() { for (let i=0; i<3; i++) tone({at:i*.07, type:'triangle', from:about(2300), to:3100, length:.045, volume:.035}); },
    plop() { tone({type:'sine', from:240, to:620, length:.09, volume:.12}); },
    stroke: () => burst({type:'lowpass', from:about(700), to:1500, length:.16, volume:.09}),
    near() {
      tone({from:1175, length:.04, volume:.022});
      tone({at:.045, from:1568, length:.08, volume:.022});
    },
    go: () => tone({type:'triangle', from:660, to:880, length:.05, volume:.06}),
    open: () => tune([262,392,523,784,1047],.055,{length:.14, volume:.04}),
    close: () => tune([784,523,392,262],.055,{length:.13, volume:.036}),
    scurry: () => { for (let i=0; i<5; i++) burst({at:i*.055, from:about(4200), to:2600, length:.025, volume:.1, sharp:2}); }
  };
}

export function createSound() {
  let context, gain, chip;
  const sound = {
    /* Call it from a key, a click or a tap. */
    wake() {
      if (!context) {
        context = new AudioContext();
        gain = context.createGain();
        gain.gain.value = savedVolume();
        gain.connect(context.destination);
        chip = createChip(context,gain);
      }
      if (context.state !== 'running') context.resume().catch(() => {});
    },
    play(name, ...options) { if (context?.state === 'running') chip[name](...options); },
    /* The volume may have changed in a game. */
    volume() { gain?.gain.setTargetAtTime(savedVolume(),context.currentTime,.02); }
  };
  for (const type of ['pointerdown','pointerup','keydown']) addEventListener(type,sound.wake,{capture:true});
  return sound;
}
