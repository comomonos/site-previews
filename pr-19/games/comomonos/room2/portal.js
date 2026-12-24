/* Zooms into the old PC in the basement of the homepage to open Room 2, and back out on return. */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const link = document.querySelector('.room2-desk a'), glass = link.querySelector('i');

/* Moves into the screen until it fills the window, or back out. */
async function zoom(inwards) {
  const {x, y, width, height} = glass.getBoundingClientRect(), dark = document.createElement('div');
  dark.className = 'room2-dark';
  document.documentElement.append(dark);
  document.documentElement.style.overflow = 'hidden';
  const middle = [x+width/2,y+height/2], scale = Math.max(innerWidth/width,innerHeight/height)*1.1;
  document.body.style.transformOrigin = `${middle[0]+scrollX}px ${middle[1]+scrollY}px`;
  const timing = {fill:'both', direction:inwards ? 'normal' : 'reverse', duration:1000};
  const frames = Array.from({length:15},(_,i) => {
    const t = (i/14)**1.6; // equal steps of the exponent feel like a steady move
    return {transform:`translate(${(innerWidth/2-middle[0])*t}px,${(innerHeight/2-middle[1])*t}px) scale(${scale**t})`, easing:'steps(1)'};
  });
  frames[0] = {transform:'none', easing:'steps(1)'};
  const moves = [
    document.body.animate(frames,timing),
    dark.animate([{opacity:0},{opacity:0,offset:.6},{opacity:1}],{...timing, easing:'steps(16)'})
  ];
  await Promise.all(moves.map(move => move.finished));
  return () => {
    for (const move of moves) move.cancel();
    dark.remove();
    link.classList.remove('run');
    document.documentElement.style.overflow = document.body.style.transformOrigin = '';
  };
}

let restore;
link.addEventListener('click',async event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || calm.matches || restore) return;
  event.preventDefault();
  restore = () => {};
  link.classList.add('run'); // The command runs: the cursor drops to the next line.
  await new Promise(done => setTimeout(done,380));
  restore = await zoom(true);
  location.assign(link.href);
});
// The browser can bring back the page as it was: inside the screen.
addEventListener('pageshow',event => {
  if (!event.persisted || !restore) return;
  restore();
  restore = null;
});

async function comeBack() {
  let left = null;
  try {
    left = sessionStorage.getItem('room2/left');
    sessionStorage.removeItem('room2/left');
  } catch { /* no storage, no effect */ }
  if (!left) return;
  // The galleries grow after this script on a local server, so wait before measuring.
  await document.fonts.ready;
  await new Promise(done => setTimeout(done,document.querySelector('.game') ? 0 : 500));
  link.scrollIntoView({block:'center', behavior:'instant'});
  if (!calm.matches) (await zoom(false))();
  // The focus stays here for the keyboard, but its outline waits for the next key.
  link.classList.add('back');
  for (const type of ['keydown','blur']) addEventListener(type,() => link.classList.remove('back'),{once:true, capture:true});
  link.focus({preventScroll:true});
}
comeBack();
