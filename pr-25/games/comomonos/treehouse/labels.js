/* The names of the games. All of them are on the page all the time: a name stands on its machine, and a machine outside the
   view has its name at the edge, with an arrow to it. Each one is a button, so the keyboard and screen readers have them too.
   The canvas gets the clicks, so a drag can start on a name. */
import { HEIGHT, measure, write } from './letters.js';

const SIZE = 2;             // CSS pixels for one pixel of a letter
const TIP = 4, PAD = 4;     // in pixels of a letter
const EDGE = 8, GAP = 4;    // CSS pixels
const INK = '#0c1424';
const STAY = 60;            // world pixels. The other way around the loop must be this much shorter.
const GLIDE = 70;           // ms

function paint(canvas, name, color, side, bright, scale, ratio) {
  const context = canvas.getContext('2d'), width = measure(name)+PAD*2+1, height = HEIGHT+4;
  canvas.width = width+TIP*2;
  canvas.height = height+TIP*2;
  canvas.style.width = canvas.width*scale/ratio + 'px';
  canvas.style.height = canvas.height*scale/ratio + 'px';
  context.fillStyle = color;
  context.fillRect(TIP,TIP,width,height);
  for (let i=0; i<TIP; i++) {
    const half = TIP-i, x = TIP+Math.floor(width/2), y = TIP+Math.floor(height/2);
    if (side === 'left') context.fillRect(TIP-1-i,y-half,1,half*2);
    if (side === 'right') context.fillRect(TIP+width+i,y-half,1,half*2);
    if (side === 'up') context.fillRect(x-half,TIP-1-i,half*2,1);
    if (side === 'down') context.fillRect(x-half,TIP+height+i,half*2,1);
  }
  if (!bright) {
    context.fillStyle = INK;
    context.fillRect(TIP+1,TIP+1,width-2,height-2);
  }
  context.fillStyle = bright ? INK : '#ffffff';
  write(context,name,TIP+PAD+1,TIP+3);
}
const apart = (a, b) => a.x+a.w+GAP <= b.x || b.x+b.w+GAP <= a.x || a.y+a.h+GAP <= b.y || b.y+b.h+GAP <= a.y;

/* names: {key:{name, color, open}}. open is for the keyboard. */
export function createLabels(nav, names, level, view) {
  const items = Object.entries(names).map(([key,{name,color,title,open}]) => {
    const button = document.createElement('button'), canvas = document.createElement('canvas'), {x,label} = level.games[key];
    button.setAttribute('aria-label',title);
    button.onclick = () => {
      button.blur();      // The keys belong to the courier again.
      open();
    };
    button.append(canvas);
    nav.append(button);
    return {key, name, color, button, canvas, top:[x,label], at:null, slip:[0,0], look:''};
  });
  let hover = null, last = 0, scale = 1, ratio = 0, room = [0,0,0,0];
  const list = () => items.filter(item => item.rect);

  function resize() {
    const style = getComputedStyle(nav);
    ratio = devicePixelRatio || 1;
    scale = Math.max(1,Math.round((Math.min(innerWidth,innerHeight) < 500 ? 1.6 : SIZE)*ratio));
    room = ['Left','Top','Right','Bottom'].map(side => parseFloat(style['padding'+side])+EDGE);
    for (const item of items) {
      item.look = '';
      item.w = (measure(item.name)+PAD*2+1)*scale/ratio;
      item.h = (HEIGHT+4)*scale/ratio;
      item.slip = [0,0];
      item.goal = null;
    }
  }
  /* The copy of a machine that is the closest to the middle of the view, or one that is in the view */
  function closest(item) {
    const {camera, width, height} = view, x = camera.x+width/2, y = camera.y+height/2;
    item.at ||= [x+level.away(x,item.top[0]),y+level.awayY(y,item.top[1])];
    [[x,level.width,width/2],[y,level.height,height/2]].forEach(([middle,size,half],i) => {
      const far = item.at[i]-middle, rounds = Math.abs(far) > size/2+STAY || Math.abs(far) > half && size-Math.abs(far) < half-STAY ? Math.round(far/size) || Math.sign(far) : 0;
      if (!rounds) return;
      item.at[i] -= rounds*size;
      item.goal = null;     // The name jumps to the other copy.
    });
    return item.at;
  }
  return {
    resize,
    get rects() { return list().map(({key,side,rect}) => ({name:key, side, ...rect})); },
    set hover(name) { hover = name; },
    /* The last name drawn wins when a finger falls between two close buttons. */
    at: (x, y, slack = 0) => list().findLast(({rect}) => x >= rect.x-slack && x < rect.x+rect.w+slack && y >= rect.y-slack && y < rect.y+rect.h+slack)?.key,
    /* near: the machine that the courier can start. Its name jumps. blocks: other things on the page, as {x, y, w, h} */
    place(near, bounce, blocks) {
      const now = performance.now(), part = last ? 1-Math.exp(-Math.min(100,now-last)/GLIDE) : 1, done = [...blocks];
      last = now;
      const [least,top,right,bottom] = room, most = innerWidth-right, low = innerHeight-bottom;
      for (const item of items) {
        const [x,y] = view.shown(...closest(item)), size = scale/ratio;
        item.away = x < least || x > most || y < top || y > low+20;
        const {w,h} = item, tip = TIP*size, between = (value, from, to) => Math.max(from,Math.min(to,value));
        let side = 'down', goal;
        if (item.away) {
          // At the edge, at the height of the machine
          side = x < least ? 'left' : x > most ? 'right' : y < top ? 'up' : 'down';
          goal = [between(x-w/2,least+tip,most-tip-w),between(y-h/2,top+tip,low-tip-h)];
        } else goal = [between(x-w/2,least,most-w),between(y-h-tip,top,low-h)];
        // From one kind of place to the other it glides.
        if (item.goal && item.was !== item.away) item.slip = item.slip.map((slip,i) => slip+item.goal[i]-goal[i]);
        Object.assign(item,{side, goal, was:item.away});
      }
      // The names on machines come first. A name at the edge looks for a free place beside them.
      for (const item of [...items].sort((a,b) => a.away-b.away)) {
        const {goal:[x,y], w, h, side, slip} = item, free = (a, b) => a >= least && a+w <= most && b >= top && b+h <= low && done.every(other => apart({x:a, y:b, w, h},other));
        let move = [0,0];
        if (!free(x,y)) {
          // A nearest free place touches the edge of a previous name or the screen. Try only those
          // positions, keeping off-screen names on their edge whenever possible.
          const wide = side === 'up' || side === 'down', across = [x,least,most-w], down = [y,top,low-h];
          for (const box of done) {
            across.push(box.x-w-GAP,box.x+box.w+GAP);
            down.push(box.y-h-GAP,box.y+box.h+GAP);
          }
          let best = Infinity;
          for (const a of across) for (const b of down) {
            const dx = a-x, dy = b-y, inward = item.away ? Math.abs(wide ? dy : dx) : 0;
            const cost = Math.abs(dx)+Math.abs(dy)+inward*2+.15*(Math.abs(dx-slip[0])+Math.abs(dy-slip[1]));
            if (cost < best && free(a,b)) {
              move = [dx,dy];
              best = cost;
            }
          }
        }
        item.slip = slip.map((value,i) => Math.abs(move[i]-value) < .5 ? move[i] : value+(move[i]-value)*part);
        if (!free(x+item.slip[0],y+item.slip[1])) item.slip = move;
        item.rect = {x:x+item.slip[0], y:y+item.slip[1], w, h};
        done.push(item.rect);
        const bright = hover === item.key || near === item.key, look = [side,bright,scale].join();
        if (look !== item.look) paint(item.canvas,item.name,item.color,side,bright,scale,ratio);
        item.look = look;
        const round = value => Math.round(value*ratio)/ratio, tip = TIP*scale/ratio;
        item.button.style.transform = `translate(${round(item.rect.x-tip)}px,${round(item.rect.y-tip-(near === item.key ? bounce*scale/ratio : 0))}px)`;
      }
    }
  };
}
