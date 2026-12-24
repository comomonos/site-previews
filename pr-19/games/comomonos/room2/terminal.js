/* The text screen and the keyboard of the PC */
export class Break extends Error {}
const PAPER = '#000', INK = '#c8fff4';
const CELL = 8, LINE = 13, SHARP = 2; // SHARP: canvas pixels for each pixel of the screen
const QUEUE = 16;
// The lines of TREE: the directions left, right, up, down
const STROKES = {'─':'lr', '│':'ud', '└':'ru', '├':'rud'};

export function createTerminal({columns, rows, canvas, beep = () => {}}) {
  let chars, x = 0, y = 0;
  let line = null, waiting = null, keys = [], broken = false, awake = true, wake = [], log = '';
  const terminal = {columns, rows, dirty:true, write, clear, readLine, readKey, sleep, key, insert,
    get column() { return x; },
    get awake() { return awake; },
    set awake(on) {
      awake = on;
      if (on) for (const done of wake.splice(0)) done();
    },
    get text() { return Array.from({length:terminal.rows},(_,i) => chars.slice(i*terminal.columns,(i+1)*terminal.columns).join('').trimEnd()).join('\n').trimEnd(); },
    /* The output since the last call, for screen readers */
    takeLog() { const out = log; log = ''; return out; },
    draw
  };
  function clear() {
    chars = Array(terminal.columns*terminal.rows).fill(' ');
    x = y = 0;
    terminal.dirty = true;
  }
  function scroll() {
    chars = [...chars.slice(terminal.columns),...Array(terminal.columns).fill(' ')];
    y--;
    if (line) line.y--;
  }
  function put(letter) {
    if (x >= terminal.columns) { x = 0; y++; }
    while (y >= terminal.rows) scroll();
    chars[y*terminal.columns+x++] = letter;
  }
  function write(text) {
    text = String(text);
    if (log.length < 2000) log += text;
    for (const letter of text) {
      if (letter === '\n') { x = 0; y++; while (y >= terminal.rows) scroll(); }
      else if (letter === '\r') x = 0;
      else if (letter === '\t') do put(' '); while (x % 8 && x < terminal.columns);
      else if (letter === '\x07') beep();
      else put(letter < ' ' ? '·' : letter);
    }
    terminal.dirty = true;
  }
  // Editing a line
  function refresh() {
    x = line.x;
    y = line.y;
    for (const letter of line.text + ' '.repeat(Math.max(0,line.drawn-line.text.length))) put(letter);
    line.drawn = line.text.length;
    const at = line.y*terminal.columns+line.x+line.at;
    y = Math.floor(at/terminal.columns);
    x = at % terminal.columns;
    while (y >= terminal.rows) scroll();
    terminal.dirty = true;
  }
  /* Resolves with the text after Enter. `past` is a list for the arrow keys. Ctrl+C rejects with a Break. */
  function readLine(past = []) {
    return new Promise((resolve,reject) => {
      if (x >= terminal.columns) write('\n');
      line = {text:'', at:0, x, y, drawn:0, resolve, reject, past, index:past.length};
      for (const item of keys.splice(0)) key(item);
    });
  }
  function readKey() {
    if (keys.length) return Promise.resolve(keys.shift());
    return new Promise((resolve,reject) => { waiting = {resolve, reject}; });
  }
  /* name: one character, or Enter, Backspace, Delete, ArrowLeft and so on, or Break */
  function key(name) {
    terminal.dirty = true;
    if (name === 'Break') {
      keys = [];
      const reader = line || waiting;
      if (line) { line.at = line.text.length; refresh(); write('^C\n'); }
      line = waiting = null;
      if (reader) reader.reject(new Break());
      else broken = true;
      return;
    }
    if (waiting) {
      const {resolve} = waiting;
      waiting = null;
      return resolve(name);
    }
    if (!line) {
      if (keys.length < QUEUE) keys.push(name);
      return;
    }
    const {text, at, past} = line;
    if ([...name].length === 1) {
      if (text.length >= 250) return beep();
      line.text = text.slice(0,at) + name + text.slice(at);
      line.at++;
    } else if (name === 'Enter') {
      const {resolve} = line;
      line.at = text.length;
      refresh();
      line = null;
      write('\n');
      return resolve(text);
    } else if (name === 'Backspace' && at) {
      line.text = text.slice(0,at-1) + text.slice(at);
      line.at--;
    } else if (name === 'Delete') line.text = text.slice(0,at) + text.slice(at+1);
    else if (name === 'ArrowLeft') line.at = Math.max(0,at-1);
    else if (name === 'ArrowRight') line.at = Math.min(text.length,at+1);
    else if (name === 'Home') line.at = 0;
    else if (name === 'End') line.at = text.length;
    else if (name === 'ArrowUp' || name === 'ArrowDown') {
      line.index = Math.max(0,Math.min(past.length,line.index+(name === 'ArrowUp' ? -1 : 1)));
      line.text = past[line.index] || '';
      line.at = line.text.length;
    }
    refresh();
  }
  function insert(text) { for (const letter of text.replace(/\r\n?/g,'\n')) key(letter === '\n' ? 'Enter' : letter); }

  /* The next picture. The PC waits here while nobody sits at it. */
  async function frame() {
    await new Promise(done => requestAnimationFrame(done));
    while (!awake) await new Promise(done => wake.push(done));
    if (broken) { broken = false; throw new Break(); }
  }
  async function sleep(ms) {
    const end = performance.now()+ms;
    while (performance.now() < end) await frame();
  }

  // Drawing
  const glyphs = new Map();
  function glyph(letter) {
    if (glyphs.has(letter)) return glyphs.get(letter);
    const item = document.createElement('canvas');
    item.width = CELL;
    item.height = LINE;
    const ctx = item.getContext('2d',{willReadFrequently:true});
    ctx.fillStyle = INK;
    if (STROKES[letter]) {
      const has = side => STROKES[letter].includes(side);
      if (has('l')) ctx.fillRect(0,6,4,1);
      if (has('r')) ctx.fillRect(3,6,5,1);
      if (has('u')) ctx.fillRect(3,0,1,7);
      if (has('d')) ctx.fillRect(3,6,1,7);
    } else {
      ctx.font = '18.67px Jersey';
      const width = Math.round(ctx.measureText(letter).width);
      ctx.fillText(letter,Math.max(0,Math.floor((CELL-width)/2)),10,CELL);
      const image = ctx.getImageData(0,0,CELL,LINE);
      for (let i=3; i<image.data.length; i+=4) image.data[i] = image.data[i] > 110 ? 255 : 0;
      ctx.putImageData(image,0,0);
    }
    glyphs.set(letter,item);
    return item;
  }
  /* Returns true when the picture changed. `cursor` is off for half of each blink. */
  let shown;
  function draw(cursor) {
    const on = cursor && !!(line || waiting);
    if (!terminal.dirty && on === shown) return false;
    terminal.dirty = false;
    shown = on;
    const {columns, rows} = terminal, ctx = canvas.getContext('2d');
    const width = columns*CELL+16, height = Math.round(width/canvas.aspect);
    if (canvas.width !== width*SHARP || canvas.height !== height*SHARP) Object.assign(canvas,{width:width*SHARP, height:height*SHARP});
    ctx.setTransform(SHARP,0,0,SHARP,0,0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = PAPER;
    ctx.fillRect(0,0,width,height);
    const top = Math.floor((height-rows*LINE)/2);
    for (let i=0; i<chars.length; i++) {
      if (chars[i] !== ' ') ctx.drawImage(glyph(chars[i]),8+i%columns*CELL,top+Math.floor(i/columns)*LINE);
    }
    if (on) {
      ctx.fillStyle = INK;
      ctx.fillRect(8+Math.min(x,columns-1)*CELL,top+y*LINE+10,CELL-1,2);
    }
    return true;
  }
  clear();
  return terminal;
}
export const rowsFor = (columns, aspect) => Math.floor(((columns*CELL+16)/aspect-4)/LINE);
