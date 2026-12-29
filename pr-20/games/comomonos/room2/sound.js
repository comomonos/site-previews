/* Recorded dialogue and the short sounds of an old sound chip share the player's volume. */
export function createSound() {
  let context, out, upstairs, hum, noise;
  function burst({at = 0, length = .1, volume = .2, low = 100, high = 2000, type = 'bandpass'}) {
    const source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
    const time = context.currentTime+at;
    source.buffer = noise;
    filter.type = type;
    filter.frequency.setValueAtTime(high,time);
    filter.frequency.exponentialRampToValueAtTime(low,time+length);
    gain.gain.setValueAtTime(volume,time);
    gain.gain.exponentialRampToValueAtTime(.001,time+length);
    source.connect(filter).connect(gain).connect(out);
    source.start(time,Math.random()*.5,length);
  }
  function tone({at = 0, length = .15, volume = .1, from = 440, to = from, type = 'square'}) {
    const source = context.createOscillator(), gain = context.createGain(), time = context.currentTime+at;
    source.type = type;
    source.frequency.setValueAtTime(from,time);
    source.frequency.exponentialRampToValueAtTime(to,time+length);
    gain.gain.setValueAtTime(volume,time);
    gain.gain.exponentialRampToValueAtTime(.001,time+length);
    source.connect(gain).connect(out);
    source.start(time);
    source.stop(time+length);
  }
  const sounds = {
    step: () => burst({length:.07, volume:.16, high:900+Math.random()*300, low:200}),
    rung() {
      tone({length:.16, volume:.035, from:620+Math.random()*90, to:480, type:'triangle'});
      burst({length:.05, volume:.1, high:2600, low:900});
    },
    open: () => [220,330,440,660].forEach((from,i) => tone({at:i*.06, from, length:.18, volume:.045})),
    close: () => [440,330,220].forEach((from,i) => tone({at:i*.06, from, length:.16, volume:.04})),
    near: () => tone({from:880, to:1175, length:.06, volume:.025}),
    mix: () => [523,659,784,1047,1319].forEach((from,i) => tone({at:i*.045, from, length:.12, volume:.035, type:'triangle'})),
    bang() {
      for (const at of [0,.24]) {
        burst({at, length:.35, volume:.7, high:420, low:50, type:'lowpass'});
        tone({at, length:.4, volume:.3, from:95, to:38, type:'sawtooth'});
      }
    },
    beep: (from = 800, length = .2) => tone({from, length, volume:.04}),
    click(on) {
      burst({length:.04, volume:.5, high:on ? 2600 : 1800, low:500});
      tone({at:.01, length:.07, volume:.12, from:on ? 210 : 150, to:70});
    },
    scurry: () => [0,.05,.1].forEach(at => burst({at, length:.025, volume:.08, high:3800, low:2400}))
  };
  return {
    connect(audio, output) {
      if (context) return;
      context = audio;
      out = output;
      // The wooden floor takes the edge off the voices upstairs. The courier is in the room with us.
      upstairs = context.createBiquadFilter();
      upstairs.type = 'lowpass';
      upstairs.frequency.value = 1350;
      upstairs.Q.value = -3;
      const distance = context.createGain();
      distance.gain.value = .78;
      upstairs.connect(distance).connect(out);
      // 8 kHz noise keeps the grain of old samples.
      noise = context.createBuffer(1,8000,8000);
      const data = noise.getChannelData(0);
      for (let i=0; i<data.length; i++) data[i] = Math.round((Math.random()*2-1)*8)/8;
      hum = context.createGain();
      hum.gain.value = .008;
      for (const [frequency,type] of [[50,'sawtooth'],[100.6,'triangle']]) {
        const source = context.createOscillator();
        source.type = type;
        source.frequency.value = frequency;
        source.connect(hum);
        source.start();
      }
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 240;
      hum.connect(filter).connect(out);
    },
    play(name, ...options) { if (context?.state === 'running') sounds[name](...options); },
    voice(clip, above) {
      if (!clip || context?.state !== 'running' || !out.gain.value) return;
      const request = new AbortController();
      const requested = context.currentTime;
      let source, start;
      async function load() {
        const response = await fetch(new URL('./voice/' + clip + '.mp3',import.meta.url),{signal:request.signal});
        if (!response.ok) return;
        const buffer = await context.decodeAudioData(await response.arrayBuffer());
        // A slow download must not start speaking halfway through a caption or after a device opens.
        if (request.signal.aborted || context.currentTime-requested > 1) return;
        source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(above ? upstairs : out);
        start = context.currentTime;
        source.start();
      }
      load().catch(() => {}); // The caption still works offline or without an MP3 decoder.
      return {
        get elapsed() { return source && context.currentTime-start; },
        get duration() { return source?.buffer.duration; },
        stop() {
          request.abort();
          source?.stop();
        }
      };
    },
    /* The room falls silent while a game plays. */
    quiet(on) { if (context) hum.gain.setTargetAtTime(on ? 0 : .008,context.currentTime,.2); }
  };
}
