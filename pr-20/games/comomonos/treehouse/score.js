/* The banana hunt: how many bananas are left, the clock, and at the end a popup with the time. main.js counts the steps. */
import { HEIGHT, measure, write } from './letters.js';

const SIZE = 2;             // CSS pixels for one pixel of a letter, as in labels.js
const DIGIT = 4;            // All digits get the same room, so the clock does not shake.
const INK = '#0c1424', LIGHT = '#fff4d6', GOLD = '#f8c818';

/* 60 steps are a second. */
export function timeOf(steps) {
  const tenths = Math.floor(steps/6);
  return `${Math.floor(tenths/600)}:${String(Math.floor(tenths/10) % 60).padStart(2,'0')}.${tenths % 10}`;
}
const roomOf = letter => letter >= '0' && letter <= '9' ? DIGIT : measure(letter);
const wide = text => [...text].reduce((sum,letter) => sum+roomOf(letter)+1,-1);
function writeDigits(context, text, x, y) {
  for (const letter of text) {
    write(context,letter,x+Math.ceil((roomOf(letter)-measure(letter))/2),y);
    x += roomOf(letter)+1;
  }
}

/* sprite draws the banana. again starts a new hunt. */
export function createScore(sprite, again) {
  const add = (parent, name, looks) => parent.appendChild(Object.assign(document.createElement(name),looks));
  const box = add(document.body,'div',{id:'score'}), clock = add(box,'div',{className:'clock', hidden:true}), popup = add(box,'div',{className:'popup', hidden:true});
  const said = add(box,'p',{className:'said'});
  said.setAttribute('aria-live','polite');
  const pictures = {clock:add(clock,'canvas'), title:add(popup,'canvas'), time:add(popup,'canvas')}, button = add(popup,'button',{type:'button'});
  pictures.again = add(button,'canvas');
  for (const canvas of Object.values(pictures)) canvas.setAttribute('aria-hidden','true');
  button.setAttribute('aria-label','Try again');
  button.onclick = () => {
    button.blur();      // The keys belong to the courier again.
    again();
  };
  let look = '', rect = null, dot = SIZE;

  function draw(canvas, width, height, large, paint) {
    canvas.width = width;
    canvas.height = height;
    canvas.style.width = width*dot*large + 'px';
    canvas.style.height = height*dot*large + 'px';
    paint(canvas.getContext('2d'));
  }
  // Digits and most words need no room below the line.
  const line = (canvas, text, color, large = 1, high = HEIGHT-2) => draw(canvas,wide(text),high,large,context => {
    context.fillStyle = color;
    writeDigits(context,text,0,0);
  });
  function resize() {
    const ratio = devicePixelRatio || 1;
    dot = Math.max(1,Math.round(SIZE*ratio))/ratio;
    box.style.setProperty('--dot',dot + 'px');
    look = '';
  }
  return {
    resize,
    /* Its place on the page, which the names and the balloons leave free */
    get rects() { return rect ? [rect] : []; },
    get open() { return !popup.hidden; },
    hide(on) { box.classList.toggle('away',on); },
    /* hunt: {left, all, steps, done}, or null before the first banana */
    show(hunt) {
      const next = hunt ? [hunt.done,hunt.left,timeOf(hunt.steps),dot].join() : 'none';
      if (next === look) return;
      look = next;
      clock.hidden = !hunt || hunt.done;
      popup.hidden = !hunt?.done;
      rect = null;
      if (!hunt) {
        said.textContent = '';
        return;
      }
      const time = timeOf(hunt.steps);
      if (hunt.done) {
        const title = hunt.all === 1 ? '1 banana' : `${hunt.all} bananas`;
        line(pictures.title,title,LIGHT);
        line(pictures.time,time,GOLD,3);
        line(pictures.again,'Try again',INK,1,HEIGHT);
        said.textContent = `${title}, ${time}`;
      } else {
        const left = String(hunt.left), room = wide(String(hunt.all)), start = 9;
        draw(pictures.clock,start+room+7+wide(time),HEIGHT-1,1,context => {
          sprite(context,'banana',3,HEIGHT-1);
          context.fillStyle = GOLD;
          writeDigits(context,left,start+room-wide(left),1);
          context.fillStyle = LIGHT;
          writeDigits(context,time,start+room+7,1);
        });
      }
      const {left:x, top:y, width:w, height:h} = (hunt.done ? popup : clock).getBoundingClientRect();
      rect = {x, y, w, h};
    }
  };
}
