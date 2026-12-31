/* The screen of the old PC: it runs the program while the room loads. This module has no imports, so the screen appears
   before the renderer has arrived. */
const PAPER = '#000', INK = '#c8fff4';
const CELL = 8, LINE = 15, MARGIN = 14;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const screen = document.querySelector('#dos'), ctx = screen.getContext('2d');
const lines = ['C:\\> comomonos'], queue = [];
let scale = 1, last = performance.now(), finished, skipped = false, ready = false, font = false;

// A direct visit upstairs starts outside at dusk. The PC on the homepage still boots from DOS.
const title = location.hash === '#treehouse';
const dusk = new Image(), logo = new Image();
if (title) {
  dusk.src = '/site-previews/pr-20/assets/heroes/dusk.png';
  logo.src = '/site-previews/pr-20/assets/wordmark.png';
}
function drawTitle() {
  const x = Math.floor(screen.width/2), y = Math.floor(screen.height/2);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#0c0c1d';
  ctx.fillRect(0,0,screen.width,screen.height);
  if (dusk.naturalWidth) ctx.drawImage(dusk,160,6,320,140,x-160,y-58,320,140);
  if (logo.naturalWidth) ctx.drawImage(logo,x-99,y-105,198,33);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff4d6';
  ctx.font = '18.67px Jersey';
  ctx.fillText('Small games for old machines.',x,y-63);
  ctx.fillStyle = '#ffd84f';
  ctx.fillText('Loading the treehouse' + '.'.repeat(calm.matches ? 3 : 1+Math.floor(performance.now()/300)%3),x,y+99);
}

function resize() {
  const ratio = devicePixelRatio || 1;
  const fit = Math.min(innerHeight/230,innerWidth/290)*ratio;
  scale = Math.max(1,title ? Math.floor(fit) : Math.round(fit))/ratio;
  screen.width = Math.ceil(innerWidth/scale);
  screen.height = Math.ceil(innerHeight/scale);
  screen.style.width = screen.width*scale + 'px';
  screen.style.height = screen.height*scale + 'px';
  draw();
}
function draw() {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0,0,screen.width,screen.height);
  if (!font) return;
  if (title) return drawTitle();
  ctx.fillStyle = INK;
  ctx.font = '18.67px Jersey';
  const columns = Math.floor((screen.width-2*MARGIN)/CELL), rows = [];
  for (const line of lines) {
    let row = '';
    for (const word of line.split(' ')) {
      if (row && row.length+1+word.length > columns) {
        rows.push(row);
        row = word;
      } else row += (row ? ' ' : '') + word;
    }
    rows.push(row);
  }
  const visible = rows.slice(-Math.floor((screen.height-2*MARGIN)/LINE));
  // Every letter gets a cell of the same width, as in text mode.
  visible.forEach((row,y) => [...row].forEach((letter,x) => {
    const gap = Math.floor((CELL-Math.min(CELL,ctx.measureText(letter).width))/2);
    ctx.fillText(letter,MARGIN+x*CELL+gap,MARGIN+11+y*LINE,CELL);
  }));
  if (Math.floor(performance.now()/530) % 2 === 0) {
    const end = visible.at(-1) || '';
    ctx.fillRect(MARGIN+end.length*CELL,MARGIN+1+(visible.length-1)*LINE,CELL-1,11);
  }
}
function tick() {
  if (!dos.open) return;
  const now = performance.now();
  if (queue.length && (skipped || calm.matches || now-last > queue[0].wait)) {
    lines.push(queue.shift().text);
    last = now;
  }
  draw();
  if (ready && !queue.length && (skipped || now-last > 900)) return close();
  requestAnimationFrame(tick);
}
function close() {
  dos.open = false;
  removeEventListener('resize',resize);
  removeEventListener('keydown',skip,true);
  // A change of the video mode: the monitor goes dark for a moment.
  screen.style.visibility = 'hidden';
  document.body.style.background = '#000';
  setTimeout(() => {
    screen.remove();
    finished?.();
  },calm.matches ? 0 : 260);
}
function skip(event) {
  if (event.ctrlKey || event.altKey || event.metaKey || event.key === 'Tab') return;
  // Keep a mode change requested while the room is loading.
  if (event.code === 'KeyV' && !event.repeat) dos.switchVideo = !dos.switchVideo;
  event.preventDefault();
  event.stopPropagation();
  skipped = true;
}
export const dos = {
  open: true,
  switchVideo: false,
  print(text, wait = 130) { if (!title) queue.push({text, wait}); },
  /* A program line: the name, dots and the result */
  report(name, result) { this.print(name + ' ' + '.'.repeat(Math.max(2,17-name.length)) + ' ' + result); },
  /* Resolves when everything is on the screen and the screen is gone. */
  finish() {
    ready = true;
    if (title) last = performance.now();
    return dos.open ? new Promise(done => { finished = done; }) : Promise.resolve();
  },
  close
};
addEventListener('resize',resize);
addEventListener('keydown',skip,true);
screen.addEventListener('pointerdown',skip);
document.fonts.load('18.67px Jersey').finally(() => { font = true; });
resize();
tick();
dos.print('',450);
dos.print('COMOMONOS Room 2');
dos.print('640K of memory, 4 monkeys upstairs',260);
dos.print('');
dos.report('CRAB.SYS','sideways');
