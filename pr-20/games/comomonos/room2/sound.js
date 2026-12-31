/* Recorded dialogue and the short sounds of an old sound chip share the player's volume. */
export function createSound() {
  let context, out, upstairs, hum, noise, motor, fan, canopy;
  let deck = false, quiet = false;
  function ambience() {
    if (!context) return;
    hum.gain.setTargetAtTime(quiet || deck ? 0 : .008,context.currentTime,.2);
    if (quiet || !deck) {
      canopy?.hush();
      motor.gain.setTargetAtTime(0,context.currentTime,.15);
      fan.gain.setTargetAtTime(0,context.currentTime,.15);
    }
  }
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
  // Bake a few low-rate footfalls once. The heel hits first, then the sole.
  // Some planks creak as the weight shifts over them.
  function plank(_, index) {
    const rate = 16000, sample = context.createBuffer(1,rate*.28,rate);
    const data = sample.getChannelData(0), strike = new Float32Array(data.length);
    const toe = Math.floor(rate*(.046+Math.random()*.025));
    let scuff = 0;
    for (let i=0; i<data.length; i++) {
      const t = i/rate, after = Math.abs(i-toe)/rate;
      const grain = .17*Math.exp(-t/.005)+.08*Math.exp(-after/.004)+.042*Math.exp(-after/.037);
      strike[i] = grain*(Math.random()*2-1);
      scuff = .61*scuff+.39*strike[i];
      data[i] = scuff;
    }
    strike[0] += .64;
    strike[toe] += .27+Math.random()*.13;
    if (index%3 === 0) {
      let gap = 48+Math.random()*25;
      for (let i=toe; i<rate*.21; i+=Math.round(gap)) {
        strike[i] += .15*Math.random()*Math.sin((i-toe)/rate*19);
        gap *= .94+Math.random()*.16;
      }
    }
    // Damped resonances of the hollow deck and the board above it.
    // Each row gives the frequency, decay in seconds and relative strength.
    const size = .92+Math.random()*.16;
    for (const [pitch,decay,level] of [[77,.044,.038],[131,.03,.032],[248,.022,.03],
      [386,.016,.036],[620,.012,.034],[986,.009,.026],[1502,.006,.02],[2278,.004,.018]]) {
      const w = 2*Math.PI*pitch*size/rate, r = Math.exp(-1/(decay*rate));
      const feedback = 2*r*Math.cos(w), input = level*Math.sin(w);
      let last = 0, older = 0;
      for (let i=0; i<data.length; i++) {
        const y = strike[i]*input + feedback*last - r*r*older;
        data[i] += y;
        older = last;
        last = y;
      }
    }
    return sample;
  }
  let boards, previous;
  const sounds = {
    step: () => burst({length:.07, volume:.16, high:900+Math.random()*300, low:200}),
    board() {
      boards ??= Array.from({length:8},plank);
      const foot = context.createBufferSource();
      let pick = Math.floor(Math.random()*boards.length);
      if (pick === previous) pick = (pick+1)%boards.length;
      previous = pick;
      foot.buffer = boards[pick];
      foot.playbackRate.value = .96+Math.random()*.08;
      foot.connect(out);
      foot.start(context.currentTime);
    },
    rustle() {
      // The dry edges catch on the sole, then flutter free.
      const rate = 16000, sample = context.createBuffer(1,.26*rate,rate);
      const data = sample.getChannelData(0);
      let low = 0, high = 0, crackle = 0;
      for (let i=0; i<data.length; i++) {
        const t = i/rate, grain = Math.random()*2-1;
        high += .74*(grain-high);
        low += .32*(grain-low);
        if (Math.random() < .018) crackle = Math.random()**2;
        crackle *= .977;
        const scrape = Math.sin(t*56+.5)**2;
        const fade = Math.min(1,t*75)*Math.exp(-t*10)*(1-t/.26);
        data[i] = (high-low)*(.026+.054*scrape+.15*crackle)*fade;
      }
      const source = context.createBufferSource();
      source.buffer = sample;
      source.playbackRate.value = .89+Math.random()*.2;
      source.connect(out);
      source.start();
    },
    wrench() {
      for (const at of [0,.16]) {
        burst({at,length:.036,volume:.15,high:3500,low:1500});
        for (const from of [1540,2430,3200]) tone({at,from,length:.21,volume:.026,type:'sine'});
      }
    },
    shutter() {
      for (const at of [0,.074]) {
        burst({at,length:.06,volume:.39,high:3600,low:460});
        tone({at,length:.046,volume:.075,from:420,to:120});
      }
      tone({at:.14,length:.49,volume:.018,from:320,to:790,type:'sawtooth'});
    },
    buttons() {
      for (const at of [0,.1,.18,.38,.49,.59]) {
        burst({at,length:.033,volume:.17,high:3000,low:1150});
        tone({at,length:.042,volume:.048,from:580,to:280,type:'triangle'});
      }
    },
    knockout() {
      burst({length:.28,volume:.22,high:1500,low:80});
      tone({length:.3,volume:.055,from:280,to:48,type:'sawtooth'});
    },
    unfold() {
      for (const at of [0,.08,.28,.32]) burst({at,length:.18,volume:.1,high:3300,low:780});
    },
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
      hum.gain.value = 0;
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

      // The slow beat between the two propellers follows the airship around the deck.
      motor = context.createGain();
      motor.gain.value = 0;
      for (const frequency of [76,81.4,152.3]) {
        const prop = context.createOscillator();
        prop.type = 'triangle';
        prop.frequency.value = frequency;
        prop.connect(motor);
        prop.start();
      }
      motor.connect(out);
      fan = context.createGain();
      fan.gain.value = 0;
      const blades = context.createBufferSource(), vent = context.createBiquadFilter();
      blades.buffer = noise;
      blades.loop = true;
      vent.type = 'lowpass';
      vent.frequency.value = 580;
      blades.connect(vent).connect(fan).connect(out);
      blades.start();
      ambience();
    },
    play(name, ...options) { if (context?.state === 'running') sounds[name](...options); },
    voice(clip, above, ambient) {
      if (!clip || context?.state !== 'running' || !out.gain.value) return;
      const request = new AbortController();
      const requested = context.currentTime;
      // Keep close-ups centred. Out on the deck the voice follows the speaker.
      const level = ambient && context.createGain();
      const stereo = ambient && context.createStereoPanner?.();
      if (level) {
        if (stereo) level.connect(stereo).connect(out);
        else level.connect(out);
      }
      let source, start;
      async function load() {
        const response = await fetch(new URL('./voice/' + clip + '.mp3',import.meta.url),{signal:request.signal});
        if (!response.ok) return;
        const buffer = await context.decodeAudioData(await response.arrayBuffer());
        // A slow download must not start speaking halfway through a caption or after a device opens.
        if (request.signal.aborted || context.currentTime-requested > 1) return;
        source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(level || (above ? upstairs : out));
        start = context.currentTime;
        source.start();
      }
      load().catch(() => {}); // The caption still works offline or without an MP3 decoder.
      return {
        locate(side, distance) {
          const time = context.currentTime;
          level.gain.setTargetAtTime(1-.35*Math.min(1,distance/250),time,.08);
          stereo?.pan.setTargetAtTime(.57*side/Math.max(distance,70),time,.08);
        },
        get elapsed() { return source && context.currentTime-start; },
        get duration() { return source?.buffer.duration; },
        // Read a short window of the mono performance at the current pose.
        // Leave the jaw still in pauses without needing separate animation files.
        get voiced() {
          if (!source) return;
          const {sampleRate} = source.buffer, samples = source.buffer.getChannelData(0);
          const first = Math.floor(this.elapsed*sampleRate);
          if (first >= samples.length) return false;
          const end = Math.min(samples.length,first+sampleRate*.045);
          let power = 0;
          for (let i=first;i<end;i+=8) power += samples[i]*samples[i];
          return power*8 > .001*(end-first);
        },
        stop() {
          request.abort();
          source?.stop();
        }
      };
    },
    deck(on) { deck = on; ambience(); },
    outdoors(distance, relay, wind, speaking) {
      if (context?.state !== 'running' || quiet || !deck || !out.gain.value) return;
      canopy ??= createCanopy(context,out);
      canopy.update(wind,speaking);
      const volume = speaking ? .3 : 1;
      motor.gain.setTargetAtTime(volume*.018*Math.min(1,(250/distance)**2),context.currentTime,.18);
      fan.gain.setTargetAtTime(volume*.063*Math.min(1,(70/relay)**2),context.currentTime,.18);
    },
    quiet(on) { quiet = on; ambience(); }
  };
}

// Two sides of the crown move in the same gust at slightly different times.
// The breeze and the birds share a separate fader under the voices.
function createCanopy(context,out) {
  const outside = context.createGain();
  outside.gain.value = 0;
  outside.connect(out);
  function place(source,pan) {
    if (!context.createStereoPanner) return source.connect(outside);
    const stereo = context.createStereoPanner();
    stereo.pan.value = pan;
    source.connect(stereo).connect(outside);
  }

  function foliage(side) {
    // Unequal lengths prevent the two sets of rustles from repeating together.
    const buffer = context.createBuffer(1,side < 0 ? 74003 : 97157,16000);
    const data = buffer.getChannelData(0);
    // Air rushing through the branches, with little flurries of dry leaf tips.
    let air = 0, low = 0, tips = 0, flutter = 0;
    for (let i=0; i<data.length; i++) {
      const noise = Math.random()*2-1;
      air += .115*(noise-air);
      low += .027*(air-low);
      tips += .71*(noise-tips);
      if (Math.random() < .00082) flutter = Math.random()**2;
      flutter *= .9985;
      data[i] = (air-low)*.61 + (tips-air)*(.018+flutter*.117);
    }
    const source = context.createBufferSource(), gain = context.createGain();
    source.buffer = buffer;
    source.loop = true;
    source.connect(gain);
    place(gain,side*.77);
    source.start();
    return gain.gain;
  }
  const left = foliage(-1), right = foliage(1);

  // Short, curved whistles, sometimes answered from the far side of the valley.
  function call(side,reply) {
    const rate = 22050, buffer = context.createBuffer(1,rate,rate);
    const data = buffer.getChannelData(0);
    const trill = reply || Math.random()<.33;
    const pitch = (trill ? 2710 : 2080)*(.87+Math.random()*.26);
    const count = (trill ? 3 : 2)+Math.floor(Math.random()*2);
    let at = 0;
    for (let i=0; i<count; i++) {
      const duration = rate*(trill ? .059 : .098)*(.73+Math.random()*.64);
      const bend = Math.random()*.52-.22, fall = i === count-1;
      const base = pitch*(.92+Math.random()*.16);
      let phase = 0;
      for (let j=0; j<duration; j++) {
        const u = j/duration, arc = Math.sin(Math.PI*u);
        const sweep = fall ? 1.26-.6*u*u : .74+.4*u;
        phase += 2*Math.PI*base/rate*(sweep+bend*arc+.032*Math.sin(j*.016));
        data[at+j] = arc*arc*(Math.sin(phase)+.11*Math.sin(2*phase));
      }
      at += Math.round(duration+rate*(trill ? .018+Math.random()*.018 : .036+Math.random()*.087));
    }
    // A soft reflection in the trees beyond the platform.
    const near = rate/15, far = rate*.12;
    for (let i=data.length-1;i>=near;i--) {
      data[i] += .15*data[i-near];
      if (i>=far) data[i] += .066*data[i-far];
    }
    const bird = context.createBufferSource(), gain = context.createGain();
    bird.buffer = buffer;
    gain.gain.value = reply ? .013 : .022;
    bird.connect(gain);
    place(gain,side*(.35+Math.random()*.45));
    bird.start(context.currentTime);
  }

  let next = context.currentTime+1, side = Math.random()<.5 ? -1 : 1, reply = false;
  return {
    update(wind,speaking) {
      const now = context.currentTime;
      outside.gain.setTargetAtTime(speaking ? .52 : 1,now,.22);
      left.setTargetAtTime(.052+.19*wind.left**2,now,.15);
      right.setTargetAtTime(.052+.19*wind.right**2,now,.15);
      if (now < next) return;
      call(side,reply);
      side *= -1;
      reply = !reply && Math.random()<.55;
      next = now + (reply ? 1.2+Math.random() : 5+Math.random()*8);
    },
    hush() {
      outside.gain.setTargetAtTime(0,context.currentTime,.075);
      next = context.currentTime+1.5;
      reply = false;
    }
  };
}
