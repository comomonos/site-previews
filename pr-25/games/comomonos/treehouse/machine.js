/* Playing on a machine: its cabinet fills the window, with the screen and the buttons of the machine in them.
   The emulator, the game files and the saves are those of the website's own player. */
import { loadImage } from './view.js';
import { readController } from './input.js';
import { savedVolume } from './sound.js';

const NATIVE = [160,144], ADVANCE = [240,160], PC = [320,200];
const CLASSIC = [[29,45,34,255],[73,94,55,255],[142,161,78,255],[193,207,111,255]];
const TILE = 96, RING = 12;
/* Places on the sheets of panels.py: x, y, width, height. The pressed picture is this much lower. */
const PRESSED = 56;
const pictures = {cross:[290,0,53,53], round:[350,0,28,29], small:[413,3,28,13], L:[403,22,38,15], R:[403,38,38,15]};
const keys = {
  ArrowUp:'up', ArrowDown:'down', ArrowLeft:'left', ArrowRight:'right', KeyW:'up', KeyS:'down', KeyA:'left', KeyD:'right',
  KeyX:'A', KeyZ:'B', Space:'A', KeyQ:'L', KeyE:'R', Enter:'start', ShiftLeft:'select', ShiftRight:'select'
};
const controller = {0:'A', 1:'B', 4:'L', 5:'R', 8:'select', 9:'start', 12:'up', 13:'down', 14:'left', 15:'right'};
const LEAVE = 3;            // the same button as in Room 2
const SHORTEST = 55;        // ms. A shorter press can fall between two frames of the game.
const NEAR = 9;             // A finger this far beside a button still presses it.
const shade = [[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]];

export function createMachine(canvas, {status, left}) {
  const context = canvas.getContext('2d',{alpha:false});
  let current = null; // the open game

  function layout() {
    const {sheet, native} = current, ratio = devicePixelRatio || 1;
    const w = Math.round(innerWidth*ratio), h = Math.round(innerHeight*ratio);
    const tall = h > w, pc = native === PC, advance = native === ADVANCE;
    const below = advance ? 142 : 114;
    const need = pc ? [native[0]+4,native[1]+4] : tall ? [native[0]+6,native[1]+below+8] : [native[0]+148,native[1]+8];
    const scale = Math.max(1,Math.floor(Math.min(w/need[0],h/need[1])));
    const width = Math.ceil(w/scale), height = Math.ceil(h/scale);
    canvas.width = width;
    canvas.height = height;
    canvas.style.width = width*scale/ratio + 'px';
    canvas.style.height = height*scale/ratio + 'px';
    const x = Math.floor((width-native[0])/2);
    const top = Math.ceil(58*ratio/scale); // below the arrow of the page
    const y = tall && !pc ? Math.min(Math.max(8,top),height-native[1]-below) : Math.floor((height-native[1])/2);
    const buttons = {};
    if (!pc) {
      const [,,cross] = pictures.cross, [,,round] = pictures.round, [,,small,low] = pictures.small;
      const side = tall ? width/2 : x-RING, middle = tall ? y+native[1]+RING+(height-y-native[1]-RING)*.42 : height*.56;
      const first = tall ? width*.25 : side/2, second = tall ? width*.75 : width-side/2;
      const place = (name, cx, cy, w, h) => { buttons[name] = {x:Math.round(cx-w/2), y:Math.round(cy-h/2), width:w, height:h}; };
      place('pad',first,middle,cross,cross);
      place('A',second+15,middle-8,round,round+1);
      place('B',second-15,middle+8,round,round+1);
      const under = tall ? Math.min(height-low,middle+44) : middle+44;
      place('select',tall ? width/2-18 : first,under,small,low);
      place('start',tall ? width/2+18 : second,under,small,low);
      if (advance) {
        place('L',first,middle-44,38,15);
        place('R',second,middle-44,38,15);
      }
    }
    Object.assign(current,{scale, ratio, x, y, buttons});

    // Everything that stands still
    const still = current.still = document.createElement('canvas');
    still.width = width;
    still.height = height;
    const paint = still.getContext('2d');
    for (let ty=(y%TILE)-TILE; ty<height; ty+=TILE) for (let tx=(x%TILE)-TILE; tx<width; tx+=TILE) {
      paint.drawImage(sheet,0,0,TILE,TILE,tx,ty,TILE,TILE);
    }
    // The cabinet gets darker away from the screen, in dithered steps.
    const dark = paint.createImageData(width,height);
    for (let py=0; py<height; py++) for (let px=0; px<width; px++) {
      const away = Math.hypot(Math.max(x-px,px-x-native[0],0),Math.max(y-py,py-y-native[1],0));
      const step = Math.min(4,Math.floor(away/26+(shade[py&3][px&3]+.5)/16));
      dark.data.set([4,2,12,step*42],(py*width+px)*4);
    }
    const veil = document.createElement('canvas');
    veil.width = width;
    veil.height = height;
    veil.getContext('2d').putImageData(dark,0,0);
    paint.drawImage(veil,0,0);
    const ring = [native[0]+2*RING,native[1]+2*RING];
    paint.drawImage(sheet,100,0,...ring,x-RING,y-RING,...ring);
    paint.fillStyle = '#000000';
    paint.fillRect(x,y,...native);
    if (current.frame) {
      const {style} = current.frame;
      style.left = x*scale/ratio + 'px';
      style.top = y*scale/ratio + 'px';
      // SDL puts the picture at a whole number of display pixels in the middle of the frame.
      current.frame.width = Math.ceil(native[0]*scale/ratio);
      current.frame.height = Math.ceil(native[1]*scale/ratio);
    }
  }

  const inside = event => {
    const {scale, ratio} = current;
    return [event.clientX*ratio/scale,event.clientY*ratio/scale];
  };
  const distance = (box, x, y) => Math.max(box.x-x,x-box.x-box.width,box.y-y,y-box.y-box.height,0);
  function under(x, y) {
    let name, nearest = NEAR;
    for (const [key,box] of Object.entries(current.buttons)) {
      const away = distance(box,x,y);
      if (away < nearest) [name,nearest] = [key,away];
    }
    if (name !== 'pad') return name ? [name] : [];
    const box = current.buttons.pad, dx = x-box.x-box.width/2, dy = y-box.y-box.height/2, longer = Math.max(Math.abs(dx),Math.abs(dy));
    if (longer < 3) return [];
    const names = [];
    if (Math.abs(dx) >= longer*.42) names.push(dx < 0 ? 'left' : 'right');
    if (Math.abs(dy) >= longer*.42) names.push(dy < 0 ? 'up' : 'down');
    return names;
  }

  /* Four greys of the original Game Boy become the colours of the game. */
  function color(frame) {
    const {image, shades} = current;
    if (!shades) return image.data.set(frame);
    for (let i=0; i<frame.length; i+=4) {
      const light = (frame[i]*.25+frame[i+1]*.625+frame[i+2]*.125)/255;
      image.data.set(shades[light < 1/6 ? 0 : light < .5 ? 1 : light < 5/6 ? 2 : 3],i);
    }
  }

  function draw(held, time) {
    const {still, sheet, buttons, x, y, native, game} = current;
    context.drawImage(still,0,0);
    if (game) context.drawImage(current.picture,x,y);
    else if (!current.frame) {
      // Three lamps while the game loads
      for (let i=0; i<3; i++) {
        context.fillStyle = Math.floor(time/260) % 3 === i ? '#f8c818' : '#3c1c08';
        context.fillRect(x+native[0]/2-14+i*11,y+native[1]/2-3,6,6);
      }
    }
    for (const [name,box] of Object.entries(buttons)) {
      const [source,sy,w,h] = pictures[name] || pictures[name === 'pad' ? 'cross' : name.length === 1 ? 'round' : 'small'];
      const sx = source+native[0]-NATIVE[0]; // wider frame on Advance sheets
      context.drawImage(sheet,sx,sy+(held.has(name) ? PRESSED : 0),w,h,box.x,box.y,w,h);
      if (name !== 'pad') continue;
      const third = 17;
      for (const [arm,ax,ay] of [['up',third,0],['down',third,h-third],['left',0,third],['right',w-third,third]]) {
        const size = arm === 'up' || arm === 'down' ? [w-2*third,third] : [third,h-2*third];
        if (held.has(arm)) context.drawImage(sheet,sx+ax,sy+PRESSED+ay,...size,box.x+ax,box.y+ay,...size);
      }
    }
  }

  function loop(time) {
    if (!current) return;
    current.request = requestAnimationFrame(loop);
    const {sources, game} = current, held = new Set(), device = readController();
    for (const names of sources.values()) for (const name of names) held.add(name);
    current.ending = current.ending.filter(item => item.until > time);
    for (const {names} of current.ending) for (const name of names) held.add(name);
    device?.buttons.forEach((button,i) => { if (button.pressed && controller[i]) held.add(controller[i]); });
    const [x = 0, y = 0] = device?.axes || [];
    if (x < -.45) held.add('left');
    if (x > .45) held.add('right');
    if (y < -.45) held.add('up');
    if (y > .45) held.add('down');
    const leave = !!device?.buttons[LEAVE]?.pressed;
    if (leave && current.leave === false) return left();
    current.leave = leave;
    if (game) {
      for (const name of Object.values(controller)) game.key(name,held.has(name));
      const frame = game.step(Math.max(0,time-(current.time ?? time)));
      if (frame) {
        color(frame);
        current.picture.getContext('2d').putImageData(current.image,0,0);
      }
    }
    current.time = time;
    draw(held,time);
  }

  function hold(id, names) {
    const {sources, ending} = current, old = sources.get(id);
    if (names.length) return sources.set(id,{names, since:old?.since ?? performance.now(), [Symbol.iterator]:() => names[Symbol.iterator]()});
    sources.delete(id);
    if (old) ending.push({names:old.names, until:old.since+SHORTEST});
  }
  addEventListener('keydown',event => {
    if (!current) return;
    if (event.code === 'Escape') return left();
    const name = keys[event.code];
    if (!name || !current.buttons.pad || event.ctrlKey || event.altKey || event.metaKey || event.target.closest?.('a,button')) return;
    event.preventDefault();
    current.audio?.resume(); // Safari starts the sound only from a key or a finger.
    if (!event.repeat) hold(event.code,[name]);
  });
  addEventListener('keyup',event => { if (current) hold(event.code,[]); });
  addEventListener('blur',() => current?.sources.clear());
  canvas.addEventListener('pointerdown',event => {
    if (!current || event.button) return;
    canvas.setPointerCapture(event.pointerId);
    current.audio?.resume();
    hold(event.pointerId,under(...inside(event)));
  });
  canvas.addEventListener('pointermove',event => {
    if (current?.sources.has(event.pointerId)) {
      const names = under(...inside(event));
      if (names.length) hold(event.pointerId,names);
    }
  });
  for (const type of ['pointerup','pointercancel']) {
    canvas.addEventListener(type,event => { if (current) hold(event.pointerId,[]); });
  }
  canvas.addEventListener('contextmenu',event => event.preventDefault());
  const flush = () => current?.game?.flush();
  addEventListener('pagehide',flush);
  document.addEventListener('visibilitychange',() => {
    flush();
    if (current) current.time = undefined;
    if (document.hidden) current?.audio?.suspend();
    else current?.audio?.resume();
  });

  async function boot(open, slug) {
    const folder = '/site-previews/pr-25/games/' + slug + '/';
    const [{boot}, metadata] = await Promise.all([
      import('/site-previews/pr-25/assets/player/emulator.js'),
      fetch(folder + 'metadata.json').then(response => {
        if (!response.ok) throw new Error('Cannot read ' + slug);
        return response.json();
      })
    ]);
    if (open.stop.signal.aborted) return;
    open.audio = new AudioContext();
    const gain = open.gain = open.audio.createGain();
    gain.gain.value = savedVolume();
    gain.connect(open.audio.destination);
    const game = await boot({slug, rom:folder + metadata.rom},gain,open.stop.signal,text => { status.textContent = text; });
    if (open.stop.signal.aborted) return game?.destroy();
    if (!game.nativeColor && open.native !== ADVANCE) {
      open.shades = metadata.colorPalette?.map(key => {
        const value = parseInt(metadata.theme[key].slice(1,7),16);
        return [value>>16,value>>8&255,value&255,255];
      }) || CLASSIC;
    }
    open.game = game;
  }

  return {
    resize() { if (current) layout(); },
    volume() { if (current?.gain) current.gain.gain.value = savedVolume(); },
    async open(slug, device) {
      const native = device === 'pc' ? PC : device === 'advance' ? ADVANCE : NATIVE;
      const open = {slug, native, buttons:{}, sources:new Map(), ending:[], stop:new AbortController()};
      open.sheet = await loadImage(`art/panel-${slug}.png`);
      open.picture = document.createElement('canvas');
      [open.picture.width,open.picture.height] = native;
      open.image = new ImageData(...native);
      current = open;
      if (native === PC) {
        open.frame = document.createElement('iframe');
        open.frame.title = 'Comomonos';
        open.frame.src = '../runtime.html';
        open.frame.onload = () => open.frame.contentWindow.focus();
        canvas.after(open.frame);
      }
      layout();
      canvas.hidden = false;
      open.request = requestAnimationFrame(loop);
      if (native !== PC) {
        boot(open,slug).catch(error => {
          if (open.stop.signal.aborted) return;
          console.error(error);
          status.textContent = 'Could not load the game.';
        });
      }
    },
    close() {
      if (!current) return;
      const open = current;
      current = null;
      cancelAnimationFrame(open.request);
      open.stop.abort();
      open.game?.destroy();
      open.audio?.close();
      open.frame?.remove();
      canvas.hidden = true;
      status.textContent = '';
    }
  };
}
