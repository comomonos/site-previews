// Load mGBA only on first play. Each cartridge gets a fresh WASM instance.
let runtime;
function loadRuntime() {
  if (!runtime) {
    runtime = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL('./mgba/mgba.js',import.meta.url);
      script.onload = () => resolve(window.createMgbaModule);
      script.onerror = () => {
        runtime = null;
        reject(new Error('Cannot load mGBA'));
      };
      document.head.append(script);
    });
  }
  return runtime;
}

export async function boot(game, output, signal, warn) {
  const [m, rom] = await Promise.all([
    loadRuntime().then(create => create()),
    fetch(game.rom, {signal}).then(response => {
      if (!response.ok) throw new Error('Cannot read ' + game.rom);
      return response.arrayBuffer();
    })
  ]);
  if (signal.aborted) return;
  // Keep the original <slug>.<extension> save keys even if a new build
  // ships under a different filename or multiple projects use game.gb.
  const filename = game.slug + game.rom.slice(game.rom.lastIndexOf('.'));
  return cartridge(m,filename,new Uint8Array(rom),output,warn);
}

const keys = {A:1, B:2, select:4, start:8, right:16, left:32, up:64, down:128, R:256, L:512};
const samples = 4096;

export function cartridge(m, path, rom, output, warn) {
  const audio = output?.context;
  function copy(bytes) {
    const ptr = m._malloc(bytes.length);
    m.HEAPU8.set(bytes,ptr);
    return ptr;
  }
  m._mgbawasm_init();
  const ptr = copy(rom);
  // mPlatform is 0 for GBA, 1 for GB. mGBA reads the Color flag from the ROM.
  const advance = /\.gba$/i.test(path);
  const loaded = m._mgbawasm_load(ptr,rom.length,0,0,advance ? 0 : 1,0,1);
  m._free(ptr);
  if (!loaded) throw Error('Cannot load ' + path);
  const frameBytes = m._mgbawasm_video_width() * m._mgbawasm_video_height() * 4;
  const stateBytes = m._mgbawasm_state_size();
  const state = m._malloc(stateBytes);
  m._mgbawasm_set_idle_optimization(1);
  const period = 1e9 / m._mgbawasm_framerate_micro();
  const sound = m._malloc(samples * 4);
  const filename = path.split('/').pop();
  const storageKey = filename + '/sram';
  let mask = 0, elapsed = 0, nextSound = 0, sinceSave = 0;
  const queued = new Set();
  let previous, writable = true;

  function storageError() {
    writable = false;
    warn('Browser storage unavailable. Saves may not persist.');
  }
  function restore() {
    try {
      const size = m._mgbawasm_sram_save();
      if (!size) return;
      let encoded = localStorage.getItem(storageKey);
      if (!encoded && advance) {
        // The old standalone player stored only the used prefix under
        // <slug>.<revision>.sram. Leave that copy intact for older clients.
        const prefix = filename.slice(0,-3);
        const old = Object.keys(localStorage).find(k => k.startsWith(prefix) && k.endsWith('.sram'));
        if (old) encoded = localStorage.getItem(old);
      }
      // Earlier GB and GBC players saved a JSON byte array. Import it once
      // into the same battery format as GBA, leaving the original untouched.
      const data = encoded ? Uint8Array.from(atob(encoded),c => c.charCodeAt(0))
        : JSON.parse(localStorage.getItem(filename + '/extram'));
      if (!data) return;
      if (data.length !== size && !(advance && data.length < size)) {
        writable = false;
        warn('Save size mismatch. The original save was left untouched.');
        return;
      }
      const bytes = new Uint8Array(size).fill(255);
      bytes.set(data);
      const ptr = copy(bytes);
      m._mgbawasm_sram_load(ptr,bytes.length);
      m._free(ptr);
    } catch { storageError(); }
  }
  function flush() {
    if (!writable) return;
    const size = m._mgbawasm_sram_save();
    const ptr = m._mgbawasm_sram_ptr();
    if (!size || !ptr) return;
    const data = m.HEAPU8.subarray(ptr,ptr+size);
    if (previous?.length === size && data.every((v,i) => v === previous[i])) return;
    previous = data.slice();
    let binary = '';
    for (let i=0; i<size; i+=8192) binary += String.fromCharCode(...data.subarray(i,i+8192));
    try { localStorage.setItem(storageKey,btoa(binary)); } catch { storageError(); }
  }
  function drainSound() {
    const count = m._mgbawasm_read_audio(sound,samples);
    if (!count || audio?.state !== 'running') return;
    const now = audio.currentTime;
    if (nextSound < now + .002) nextSound = now + .046;
    if (nextSound > now + .12) return;
    // The GB core outputs 131072 Hz. Average groups of four for browsers
    // with lower AudioBuffer limits. GBA can change its rate during play.
    const rate = m._mgbawasm_sample_rate();
    const stride = rate > 96000 ? 4 : 1;
    const buffer = audio.createBuffer(2,Math.floor(count/stride),rate/stride);
    for (let channel=0; channel<2; channel++) {
      const out = buffer.getChannelData(channel);
      let i = (sound >> 1) + channel;
      for (let j=0; j<out.length; j++) {
        let sum = 0;
        for (let k=0; k<stride; k++, i+=2) sum += m.HEAP16[i];
        out[j] = sum * .68 / (32768 * stride);
      }
    }
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(output);
    queued.add(source);
    source.onended = () => queued.delete(source);
    source.start(nextSound);
    nextSound += buffer.duration;
  }

  // Advance save hardware is detected at runtime. GB declares it in the header.
  if (advance) for (let i=0; i<6; i++) m._mgbawasm_run_frame();
  restore();
  if (advance) m._mgbawasm_reset();

  // The first 12 bytes of both bundled mGBA formats identify the state
  // version, cartridge CRC and machine (or GBA BIOS). A ROM update can
  // keep its battery save while needing a different set of snapshots.
  const header = state && m._mgbawasm_state_save(state) ? m.HEAPU8.slice(state,state+12) : null;
  const revision = header && Array.from(header,b => b.toString(16).padStart(2,'0')).join('');
  function pixels() {
    const ptr = m._mgbawasm_video_ptr();
    return m.HEAPU8.subarray(ptr,ptr+frameBytes);
  }
  function saveState() {
    if (!revision || !m._mgbawasm_state_save(state)) throw Error('Could not capture this game.');
    // The core restores registers and RAM, but the last displayed frame
    // is external to it. Keep a copy to redraw immediately, even on pause.
    const bytes = new Uint8Array(stateBytes+frameBytes);
    bytes.set(m.HEAPU8.subarray(state,state+stateBytes));
    bytes.set(pixels(),stateBytes);
    return bytes;
  }
  function compatible(bytes) {
    return header && bytes instanceof Uint8Array && bytes.length === stateBytes+frameBytes &&
      header.every((byte,i) => bytes[i] === byte);
  }
  function loadState(bytes) {
    if (!compatible(bytes)) throw Error('This state needs a different game or version.');
    const backup = saveState();
    m.HEAPU8.set(bytes.subarray(0,stateBytes),state);
    if (!m._mgbawasm_state_load(state)) {
      m.HEAPU8.set(backup.subarray(0,stateBytes),state);
      m._mgbawasm_state_load(state);
      pixels().set(backup.subarray(stateBytes));
      throw Error('The emulator could not load this state.');
    }
    mask = elapsed = nextSound = 0;
    m._mgbawasm_set_keys(0);
    for (const source of queued) source.stop();
    queued.clear();
    const frame = pixels();
    frame.set(bytes.subarray(stateBytes));
    return frame;
  }
  return {
    filename, revision, stateBytes, saveState, loadState, compatible,
    // A dual-mode cartridge can ship as .gb and share saves across shells.
    nativeColor: !advance && (rom[0x143] === 0x80 || rom[0x143] === 0xc0),
    key(name, pressed) {
      if (pressed) mask |= keys[name];
      else mask &= ~keys[name];
    },
    step(ms) {
      elapsed += Math.min(ms,period * 5);
      if (elapsed < period) return;
      m._mgbawasm_set_keys(mask);
      while (elapsed >= period) {
        m._mgbawasm_run_frame();
        drainSound();
        elapsed -= period;
        sinceSave += period;
      }
      if (sinceSave >= 1000) { flush(); sinceSave = 0; }
      return pixels();
    },
    flush,
    destroy() {
      flush();
      m._free(state);
      m._free(sound);
      m._mgbawasm_unload();
    }
  };
}
