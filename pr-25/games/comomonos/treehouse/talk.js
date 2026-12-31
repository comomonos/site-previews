/* Who talks, when, and the balloon over the head. One balloon at a time, as in Room 2. */
import { chatter, remarks, talks } from './lines.js';
import { HEIGHT, measure, write } from './letters.js';

const LINE = HEIGHT+2, PAD = 5, TIP = 4;
const WIDEST = 168;             // world pixels of text in one row
const BODY = 30;                // world pixels from the head of a speaker to below the feet
const LETTERS = 13;             // CSS pixels. The capitals are about this high from far away.
const COLORS = {courier:'#fff4d6', samu:'#7ed4ae', dago:'#fbe46a', kartones:'#f08252', lobo:'#a9c4f0'}; // as in Room 2
const INK = '#080818';
const QUIET = [10*60,18*60];    // steps between two talks of the troop
const names = {courier:'Courier', samu:'Samu', dago:'Dago', kartones:'Kartones', lobo:'Lobo'};

/* The narrowest balloon with the same number of rows, so that no word stays alone */
function wrap(text, limit) {
  const rows = width => {
    const list = [''];
    for (const word of text.split(' ')) {
      const longer = list.at(-1) ? list.at(-1) + ' ' + word : word;
      if (list.at(-1) && measure(longer) > width) list.push(word);
      else list[list.length-1] = longer;
    }
    return list;
  };
  const count = rows(limit).length;
  let width = limit;
  while (width > 30 && rows(width-2).length === count && rows(width-2).every(row => measure(row) <= limit)) width -= 2;
  return rows(width);
}
function drawBalloon(text, color, limit) {
  const rows = wrap(text,limit), canvas = document.createElement('canvas'), context = canvas.getContext('2d');
  const width = Math.max(...rows.map(measure))+PAD*2, height = rows.length*LINE+PAD*2-3;
  canvas.width = width;
  canvas.height = height;
  context.fillStyle = color;
  context.fillRect(1,0,width-2,height);
  context.fillRect(0,1,width,height-2);
  context.fillStyle = INK;
  context.fillRect(1,1,width-2,height-2);
  context.fillStyle = color;
  rows.forEach((row,i) => write(context,row,Math.round((width-measure(row))/2),PAD+i*LINE));
  return canvas;
}

/* announce tells the line to a screen reader. */
export function createTalk(announce) {
  let queue = [], line = null, age = 0, time = 0, wait = 9*60, order = [];
  const said = new Map();
  const rest = () => { wait = QUIET[0]+Math.random()*(QUIET[1]-QUIET[0]); };

  function show([who,text]) {
    line = {who, text, talk:text.length*2.7, end:80+text.length*3.7, drawn:null};
    age = 0;
    announce(names[who] + ': ' + text);
  }
  function play(list) {
    queue = [...list];
    show(queue.shift());
    rest();
  }
  /* The next entry of a list, unless the last one was a short while ago */
  function next(key, list, pause) {
    const past = said.get(key) || {count:0, time:-Infinity};
    if (line || time-past.time < pause*60) return null;
    said.set(key,{count:past.count+1, time});
    return list[past.count % list.length];
  }
  return {
    get line() { return line && {who:line.who, text:line.text, rect:line.rect}; },
    get busy() { return !!line; },
    /* Who moves the mouth right now */
    get mouth() { return line && age < line.talk && Math.floor(age/6) % 2 ? line.who : null; },
    get speaker() { return line?.who; },
    /* The courier says something about a thing. The last remark about it was at least pause seconds ago. */
    remark(key, pause = 40) {
      const text = next(key,remarks[key],pause);
      if (text) play([['courier',text]]);
    },
    /* The courier talks to somebody. A click always gets an answer. */
    ask(who, pause = 0) {
      if (!pause) this.stop();
      const list = next('ask ' + who,talks[who],pause);
      if (list) play(list);
      return !!list;
    },
    stop() {
      queue = [];
      line = null;
      announce('');
    },
    /* sees(who): somebody is in the view. close: the courier is with the troop. */
    step(sees, close) {
      time++;
      if (line) {
        if (++age < line.end) return;
        if (queue.length) show(queue.shift());
        else this.stop();
        return;
      }
      if (--wait > 0) return;
      if (!order.length) order = chatter.map((_,i) => i).sort(() => Math.random()-.5);
      const at = order.findIndex(i => chatter[i].every(([who]) => who === 'courier' ? close : sees(who)));
      if (at < 0) wait = 60;
      else play(chatter[order.splice(at,1)[0]]);
    },
    /* hx and hy: the head of the speaker. x and y move world coordinates to the canvas. The balloon stays beside the blocks. */
    draw(context, view, [hx,hy], x, y, fixed, names) {
      if (!line) return;
      const large = Math.max(1,Math.ceil(LETTERS/7/view.size-.25)), limit = Math.min(WIDEST,Math.floor(view.width/large)-PAD*2-8);
      if (line.drawn?.limit !== limit) line.drawn = {limit, canvas:drawBalloon(line.text,COLORS[line.who],limit)};
      const {canvas} = line.drawn, width = canvas.width*large, height = canvas.height*large;
      const place = ([aside,up,under]) => [Math.round(Math.max(4,Math.min(view.width-width-4,x+hx-width/2+aside))),
        Math.round(under ? y+hy+BODY+TIP*large+up : Math.max(4,Math.min(view.height-height-TIP*large-4,y+hy-height-TIP*large-up)))];
      const free = blocks => shift => {
        const [a,b] = place(shift);
        return b >= 0 && b+height+4 <= view.height && blocks.every(({x:c, y:d, w, h}) => a+width+2 <= c || c+w+2 <= a || b+height+2 <= d || d+h+2 <= b);
      };
      if (!line.shift || !free(fixed)(line.shift)) {
        // To the side as far as the tip still points at the head, and then higher. Below the speaker only if nothing else is free
        const options = [[0,0]], most = width/2-8*large;
        for (let up=0; up<=72*large; up+=6*large) for (let aside=0; aside<=most; aside+=4) options.push([aside,up],[-aside,up]);
        options.sort(([a,b],[c,d]) => Math.abs(a)+b*2-Math.abs(c)-d*2);
        // On a small screen the names can make room. The clock and the controls cannot.
        const both = options.concat(options.map(([aside,up]) => [aside,up,true]));
        line.shift = both.find(free([...fixed,...names])) || both.find(free(fixed)) || [0,0];
      }
      const [left,top] = place(line.shift);
      const tip = Math.round(Math.max(left+6*large,Math.min(left+width-6*large,x+hx)));
      const [, far, under] = line.shift, row0 = under ? top : top+height-large, on = under ? -large : large;
      if (far) {
        context.fillStyle = COLORS[line.who];
        context.fillRect(tip,under ? top-far-TIP*large+2 : top+height,large,far+TIP*large-2);
      }
      line.rect = {x:left, y:top, w:width, h:height};
      context.drawImage(canvas,left,top,width,height);
      for (let row=0; row<TIP; row++) {
        const half = TIP-1-row;
        context.fillStyle = COLORS[line.who];
        context.fillRect(tip-half*large,row0+row*on,(half*2+1)*large,large);
        if (half < 1) continue;
        context.fillStyle = INK;
        context.fillRect(tip-(half-1)*large,row0+row*on,(half*2-1)*large,large);
      }
    }
  };
}
