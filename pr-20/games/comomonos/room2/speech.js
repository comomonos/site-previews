import { HEIGHT, measure, write } from './letters.js';
import { canvas, texture } from './pixels.js';

const LINE = HEIGHT+2, FOOT = 12;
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

/* Draws into a single texture page large enough for every orientation, with one texel per room pixel. Only upload it
   when a line changes or reflows. */
export function createSpeech(announce, sound) {
  const page = texture(canvas(320,320));
  page.flipY = false; // Screen coordinates start at the top, like the lettering canvas.
  let width, height, topMargin;
  let queue = [], line = null, voice, age = 0;

  function draw() {
    const ctx = page.image.getContext('2d');
    ctx.clearRect(0,0,page.image.width,page.image.height);
    page.needsUpdate = true;
    if (!line) return;
    const limit = Math.min(300,width-24), words = line.text.split(' ');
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
    const rows = wrap(span), above = line.who in RAMPS, colors = RAMPS[line.who] || COURIER;
    const top = above && topMargin !== null ? topMargin : height-FOOT-rows.length*LINE;
    const each = paint => rows.forEach((row,i) => write(row,Math.round((width-measure(row))/2),top+i*LINE,paint));
    ctx.fillStyle = '#08060f';
    each((x,y) => ctx.fillRect(x-1,y-1,3,4)); // the outline and a shadow below
    each((x,y,row) => {
      ctx.fillStyle = colors[row];
      ctx.fillRect(x,y,1,1);
    });
  }
  function show({text, who = 'courier', at, rest}) {
    age = 0;
    const name = who[0].toUpperCase() + who.slice(1), above = who in RAMPS;
    line = {text:above ? `<${name}> ${text}` : text, who, at, rest, talk:text.length*.045, end:1.3+text.length*.062};
    announce(above ? name + ': ' + text : text);
    draw();
  }
  function advance() {
    voice?.stop();
    const next = queue.shift();
    if (next) {
      voice = sound.voice(next.clip,next.who in TROOP);
      show(next);
    } else {
      voice = line = null;
      announce('');
      draw();
    }
  }
  return {
    page,
    get busy() { return !!line; },
    get talking() {
      return line?.who === 'courier' && (voice?.duration ? voice.elapsed < voice.duration : age < line.talk);
    },
    get speaker() { return line?.who; },
    play(list) { queue = [...list]; advance(); },
    stop() {
      queue = [];
      if (line) advance();
    },
    resize(columns, lines, clearance, closeUp) {
      width = columns;
      height = lines;
      // In landscape close-ups leave the top clear for the monkeys' faces and the DOS prompt.
      topMargin = closeUp && columns > lines ? null : Math.max(FOOT,clearance);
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
      if (line.rest) show({text:line.rest, who:line.who});
      else advance();
    }
  };
}
