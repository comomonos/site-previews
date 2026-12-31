import { regular, small } from './letters.js';
import { canvas, texture } from './pixels.js';

const FOOT = 12;
// From the top of the capitals to below the line
const COURIER = ['#fffbe8','#fff6d2','#ffeeb8','#ffe49c','#fbd680','#f2c468','#e6b054','#d89c46','#c8883c','#b87634','#a8662e','#985828'];
// The voices from the room above, with their colours from room.commo
const TROOP = {samu:'#7ed4ae', dago:'#fbe46a', kartones:'#f08252', lobo:'#a9c4f0'};
/* The same fall from light to dark in the colour of a voice */
const ramp = color => COURIER.map((_,row) => {
  const part = row < 5 ? (5-row)*.16 : (5-row)*.09, end = part > 0 ? 255 : 0;
  return 'rgb(' + [1,3,5].map(i => parseInt(color.slice(i,i+2),16)).map(value => Math.round(value+(end-value)*Math.abs(part))) + ')';
});
const RAMPS = Object.fromEntries(Object.entries(TROOP).map(([who,color]) => [who,ramp(color)]));

// Each room keeps a separate shuffled set. Interrupting a conversation discards
// its remaining replies, so returning never starts in the middle of a joke.
export function createChatter(scenes) {
  let remaining, previous, delay;
  function reset(wait) {
    remaining = [...scenes];
    delay = wait;
  }
  function heard(scene) {
    previous = scene;
    remaining = remaining.filter(other => other !== scene);
    delay = 8+Math.random()*6;
  }
  function next(dt) {
    delay -= dt;
    if (delay > 0 || !remaining.length) return;
    const choices = remaining.filter(scene => scene !== previous);
    const scene = choices[Math.floor(Math.random()*choices.length)] || remaining[0];
    heard(scene);
    return scene;
  }
  return {reset,heard,next};
}

/* Draw on the room grid or directly on the security monitor. Only upload when a line changes or reflows. */
export function createSpeech(announce, sound) {
  const page = texture(canvas(320,320));
  page.flipY = false; // Screen coordinates start at the top, like the lettering canvas.
  let columns, rows, topMargin, monitor, nearby, ambient, partner;
  let queue = [], line = null, voice, age = 0;

  function draw() {
    const target = monitor || page;
    const ctx = target.image.getContext('2d');
    ctx.clearRect(0,0,target.image.width,target.image.height);
    target.needsUpdate = true;
    if (!line) return;
    const width = monitor ? target.image.width : columns, height = monitor ? target.image.height : rows;
    const above = line.who in RAMPS, colors = RAMPS[line.who] || COURIER;
    // On a phone the 4:3 camera can have fewer than two display pixels per scanline.
    const smallTV = monitor && Math.min(innerWidth*.75,innerHeight) < 2*height;
    const {measure,write,height:ink} = above && !smallTV ? small : regular;
    const step = ink+2;
    const limit = monitor ? width-48 : Math.min(300,width-24), words = line.text.split(' ');
    const wrap = width => {
      const rows = [''];
      for (const word of words) {
        const longer = rows.at(-1) ? rows.at(-1) + ' ' + word : word;
        if (rows.at(-1) && measure(longer) > width) rows.push(word);
        else rows[rows.length-1] = longer;
      }
      return rows;
    };
    // The narrowest width with the same number of rows, so that no word stays alone.
    const count = wrap(limit).length;
    let span = limit;
    while (span > 40 && wrap(span-4).length === count && wrap(span-4).every(row => measure(row) <= limit)) span -= 4;
    const wrapped = wrap(span);
    const top = above && !monitor && topMargin !== null ? topMargin : height-FOOT-wrapped.length*step;
    const each = paint => wrapped.forEach((row,i) => write(row,Math.round((width-measure(row))/2),top+i*step,paint));
    ctx.fillStyle = '#08060f';
    each((x,y) => ctx.fillRect(x-1,y-1,3,4)); // the outline and a shadow below
    each((x,y,row) => {
      ctx.fillStyle = colors[Math.round(row*(colors.length-1)/(ink-1))];
      ctx.fillRect(x,y,1,1);
    });
  }
  function show({text, who = 'courier', at, rest, cue, view = who}) {
    age = 0;
    const name = who[0].toUpperCase() + who.slice(1), above = who in RAMPS;
    line = {text:above ? `<${name}> ${text}` : text, who, view, cue, at, rest, talk:text.length*.045, end:1.3+text.length*.062};
    announce(above ? name + ': ' + text : text);
    draw();
  }
  function advance() {
    voice?.stop();
    const next = queue.shift();
    if (next) {
      partner = queue[0]?.who || line?.who;
      if (next.cue) sound.play(next.cue);
      voice = sound.voice(next.clip,!nearby && next.who in TROOP,ambient);
      show(next);
    } else {
      voice = line = null;
      announce('');
      draw();
      monitor = null;
    }
  }
  return {
    page,
    get busy() { return !!line; },
    get talking() {
      return line?.who === 'courier' && (voice?.duration ? voice.elapsed < voice.duration : age < line.talk);
    },
    get mouth() { return voice?.voiced ?? (age < line?.talk && age*9%2 < 1); },
    // The effect and the gesture both start with the first card, even on mute.
    get cue() { return line?.cue; },
    get age() { return age; },
    get speaker() { return line?.who; },
    get view() { return nearby ? line?.view : null; },
    get ambient() { return ambient && !!line; },
    get partner() { return this.ambient ? partner : null; },
    locate(side, distance) { if (this.ambient) voice?.locate(side,distance); },
    play(list, {screen, closeUp = false, background = false} = {}) {
      monitor = screen;
      ambient = background;
      nearby = closeUp || ambient;
      queue = [...list];
      advance();
    },
    stop() {
      queue = [];
      if (line) advance();
    },
    resize(width, height, clearance, closeUp) {
      columns = width;
      rows = height;
      // In landscape close-ups leave the top clear for the DOS prompt.
      topMargin = closeUp && width > height ? null : Math.max(FOOT,clearance);
      draw();
    },
    update(dt) {
      if (!line) return;
      age += dt;
      // The audio clock runs independently of the frame rate. Leave a beat between speakers.
      if (voice?.duration) {
        const end = line.rest ? line.at : voice.duration+.45;
        if (voice.elapsed < end) return;
      } else if (age < line.end) return;
      if (line.rest) show({text:line.rest, who:line.who, view:line.view});
      else advance();
    }
  };
}
