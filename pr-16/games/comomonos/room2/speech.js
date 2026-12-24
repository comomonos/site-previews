import { HEIGHT, measure, write } from './letters.js';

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

/* What the courier says, at the bottom of the picture without a box, as in the adventures of 1992. A voice from the room
   above appears at the top. The text has its own canvas with finer pixels than the room. */
export function createSpeech(screen, announce) {
  const ctx = screen.getContext('2d');
  let queue = [], line = null, age = 0;

  function draw() {
    ctx.clearRect(0,0,screen.width,screen.height);
    if (!line) return;
    const limit = Math.min(300,screen.width-24), words = line.text.split(' ');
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
    let width = limit;
    while (width > 40 && wrap(width-4).length === count && wrap(width-4).every(row => measure(row) <= limit)) width -= 4;
    const rows = wrap(width), above = line.who in RAMPS, colors = RAMPS[line.who] || COURIER;
    // Below the button in the corner on a narrow screen
    const top = above ? (screen.width < 260 ? 36 : FOOT) : screen.height-FOOT-rows.length*LINE;
    const each = paint => rows.forEach((row,i) => write(row,Math.round((screen.width-measure(row))/2),top+i*LINE,paint));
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
    resize() {
      const ratio = devicePixelRatio || 1;
      const scale = Math.max(1,Math.round(Math.min(innerHeight/330,innerWidth/190)*ratio))/ratio;
      screen.width = Math.floor(innerWidth/scale);
      screen.height = Math.floor(innerHeight/scale);
      screen.style.width = screen.width*scale + 'px';
      screen.style.height = screen.height*scale + 'px';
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
