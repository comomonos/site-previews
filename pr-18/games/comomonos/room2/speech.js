import { HEIGHT, measure, write } from './letters.js';
import { canvas, texture } from './pixels.js';

const LINE = HEIGHT+2, FOOT = 12;
const TOGETHER = 50; // Short sentences appear together up to this number of letters.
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

/* The PC uses a finer overlay. The PSX draws into a single texture page large enough for both
   orientations, with one texel per room pixel. Only upload it when a line changes or reflows. */
export function createSpeech(screen, announce) {
  const page = texture(canvas(320,320));
  page.flipY = false; // Screen coordinates start at the top, like the lettering canvas.
  let width, height, topMargin;
  let queue = [], line = null, age = 0;

  function draw() {
    const target = screen.hidden ? page.image : screen;
    const ctx = target.getContext('2d');
    ctx.clearRect(0,0,target.width,target.height);
    if (screen.hidden) page.needsUpdate = true;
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
    const top = above ? topMargin : height-FOOT-rows.length*LINE;
    const each = paint => rows.forEach((row,i) => write(row,Math.round((width-measure(row))/2),top+i*LINE,paint));
    ctx.fillStyle = '#08060f';
    each((x,y) => ctx.fillRect(x-1,y-1,3,4)); // the outline and a shadow below
    each((x,y,row) => {
      ctx.fillStyle = colors[row];
      ctx.fillRect(x,y,1,1);
    });
  }
  function show({text, who = 'courier'}) {
    age = 0;
    const name = who[0].toUpperCase() + who.slice(1), above = who in RAMPS;
    line = {text:above ? `<${name}> ${text}` : text, who, talk:text.length*.045, end:1.3+text.length*.062};
    announce(above ? name + ': ' + text : text);
    draw();
  }
  return {
    page,
    get busy() { return !!line; },
    get talking() { return !!line && line.who === 'courier' && age < line.talk; },
    get speaker() { return line?.who; },
    /* list: {who, text}. One after the other. */
    play(list) { queue = [...list]; show(queue.shift()); },
    say(text) {
      queue = [];
      for (const part of text.match(/[^.!?]+[.!?]+/g)?.map(item => item.trim()) || [text]) {
        const joined = queue.length ? queue.at(-1).text + ' ' + part : part;
        if (queue.length && joined.length <= TOGETHER) queue[queue.length-1] = {text:joined};
        else queue.push({text:part});
      }
      show(queue.shift());
    },
    stop() {
      queue = [];
      if (line) announce('');
      line = null;
      draw();
    },
    resize(columns, lines, clearance) {
      screen.hidden = !!columns;
      if (screen.hidden) {
        width = columns;
        height = lines;
        topMargin = Math.max(FOOT,clearance);
      } else {
        const ratio = devicePixelRatio || 1;
        const scale = Math.max(1,Math.round(Math.min(innerHeight/330,innerWidth/190)*ratio))/ratio;
        width = screen.width = Math.floor(innerWidth/scale);
        height = screen.height = Math.floor(innerHeight/scale);
        topMargin = width < 260 ? 36 : FOOT;
        screen.style.width = width*scale + 'px';
        screen.style.height = height*scale + 'px';
      }
      draw();
    },
    update(dt) {
      if (!line) return;
      age += dt;
      if (age < line.end) return;
      if (queue.length) show(queue.shift());
      else this.stop();
    }
  };
}
