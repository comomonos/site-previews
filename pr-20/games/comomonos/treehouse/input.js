/* Keys, controller, mouse and fingers in the treehouse. A drag, a trackpad, Shift with the arrows and the right stick look
   around. The wheel, two fingers, + and - and the shoulder buttons zoom. A click or a tap is a place to go to. */
const keys = {
  ArrowUp:'up', ArrowDown:'down', ArrowLeft:'left', ArrowRight:'right', KeyW:'up', KeyS:'down', KeyA:'left', KeyD:'right',
  Space:'jump', KeyX:'jump', KeyZ:'jump', KeyC:'dash', Enter:'open', KeyE:'open', ShiftLeft:'look', ShiftRight:'look'
};
// By their sign, because keyboards have them in different places
const zooms = {'+':'closer', '=':'closer', '-':'farther', '_':'farther'};
const buttons = {0:'jump', 1:'dash', 2:'open', 9:'open', 3:'leave', 4:'farther', 5:'closer', 6:'farther', 7:'closer', 12:'up', 13:'down', 14:'left', 15:'right'};
const STICK = .35;
const SLOP = 7;         // CSS pixels. A finger that moves less than this is a tap.
const LOOK_SPEED = 10;  // world pixels per step in the usual view
const NOTCH = 50;       // CSS pixels of the wheel for one step of the zoom
const PAUSE = 140;      // ms without a change end a zoom on a trackpad.

export function readController() {
  let list = [];
  try { list = navigator.getGamepads?.() || []; } catch { /* a permissions policy can forbid controllers */ }
  return [...list].find(item => item?.connected);
}

export function createInput(canvas, view, {tap, look, zoom, busy}) {
  const held = new Set(), pressed = new Set(), fingers = new Map();
  let pad = new Set(), drag, pinch;

  addEventListener('keydown',event => {
    const name = keys[event.code] || zooms[event.key];
    if (!name || busy() || event.ctrlKey || event.altKey || event.metaKey || event.target.closest?.('button,a')) return;
    event.preventDefault();
    if (!event.repeat || zooms[event.key]) pressed.add(name);
    if (keys[event.code]) held.add(event.code);
  });
  addEventListener('keyup',event => held.delete(event.code));
  // Each thumb owns its own press. Keep the centre of the screen free for tapping and looking around.
  const controls = document.querySelector('#controls'), touches = new Map();
  let swipe, pendingAim;
  const clear = () => {
    swipe = null;
    pendingAim = 0;
    held.clear();
    pressed.clear();
    touches.clear();
    for (const button of controls.children) button.classList.remove('held');
  };
  addEventListener('blur',clear);
  const release = event => {
    if (swipe?.id === event.pointerId) swipe = null;
    const old = touches.get(event.pointerId);
    touches.delete(event.pointerId);
    if (old && ![...touches.values()].includes(old)) old.classList.remove('held');
  };
  function hold(event) {
    const button = document.elementFromPoint(event.clientX,event.clientY)?.closest('#controls button');
    if (swipe?.id === event.pointerId && button?.dataset.action !== 'jump') {
      const dy = event.clientY-swipe.y;
      if (Math.abs(dy) >= 13 && swipe.aim !== Math.sign(dy)) {
        // A short flick still counts if the finger is gone before the next frame.
        pendingAim = swipe.aim = Math.sign(dy);
        pressed.add('dash');
      }
      return;
    }
    if (button === touches.get(event.pointerId)) return;
    release(event);
    if (!button || busy()) return;
    touches.set(event.pointerId,button);
    if (button.dataset.action === 'dash') swipe = {id:event.pointerId, y:event.clientY, aim:0};
    pressed.add(button.dataset.action);
    button.classList.add('held');
  }
  controls.addEventListener('pointerdown',event => {
    event.preventDefault();
    document.activeElement?.blur?.();
    controls.setPointerCapture(event.pointerId);
    hold(event);
  });
  controls.addEventListener('pointermove',event => { if (controls.hasPointerCapture(event.pointerId)) hold(event); });
  controls.addEventListener('click',event => {
    if (!event.detail && !busy() && event.target.dataset.action) {
      pressed.add(event.target.dataset.action);
      event.target.blur();
    }
  });
  controls.addEventListener('lostpointercapture',release);
  controls.addEventListener('contextmenu',event => event.preventDefault());

  /* Two fingers: the distance between them is the zoom, and their middle moves the view. */
  function spread() {
    const [a,b] = [...fingers.values()];
    return {distance:Math.max(20,Math.hypot(a.x-b.x,a.y-b.y)), x:(a.x+b.x)/2, y:(a.y+b.y)/2};
  }
  canvas.addEventListener('pointerdown',event => {
    if (event.button > 1 || fingers.size === 2) return;
    canvas.setPointerCapture(event.pointerId);
    document.activeElement?.blur?.();
    view.throwBy(0,0);
    fingers.set(event.pointerId,{x:event.clientX, y:event.clientY});
    if (fingers.size === 2) {
      drag = null;
      pinch = spread();
      return;
    }
    drag = {id:event.pointerId, x:event.clientX, y:event.clientY, startX:event.clientX, startY:event.clientY, moved:false,
      button:event.button, trail:[]};
  });
  canvas.addEventListener('pointermove',event => {
    if (pinch && fingers.has(event.pointerId)) {
      fingers.set(event.pointerId,{x:event.clientX, y:event.clientY});
      const now = spread();
      zoom.by(now.distance/pinch.distance,now);
      look(view.toLength(pinch.x-now.x),view.toLength(pinch.y-now.y));
      pinch = now;
      return;
    }
    if (event.pointerId !== drag?.id) return;
    if (!drag.moved && Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY) < SLOP) return;
    if (!drag.moved) {
      drag.moved = true;
      canvas.classList.add('drag');
    }
    const x = view.toLength(drag.x-event.clientX), y = view.toLength(drag.y-event.clientY);
    look(x,y);
    drag.trail.push({x, y, time:event.timeStamp});
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  const end = event => {
    if (!fingers.delete(event.pointerId)) return;
    if (pinch) {
      pinch = null;
      zoom.settle();
      // The finger that stays goes on moving the view.
      const [[id,{x,y}]] = fingers;
      drag = {id, x, y, moved:true, trail:[]};
      return;
    }
    if (event.pointerId !== drag?.id) return;
    const {moved, trail, button} = drag;
    drag = null;
    canvas.classList.remove('drag');
    if (event.type === 'pointercancel') return;
    if (!moved) {
      if (!button) tap(event.clientX,event.clientY,event.pointerType);
      return;
    }
    // A quick swipe keeps going for a moment.
    const recent = trail.filter(item => event.timeStamp-item.time < 90);
    const sum = axis => recent.reduce((total,item) => total+item[axis],0) / 90 * 1000/60;
    view.throwBy(sum('x'),sum('y'));
  };
  canvas.addEventListener('pointerup',end);
  canvas.addEventListener('pointercancel',end);
  canvas.addEventListener('contextmenu',event => event.preventDefault());
  let turned = 0, lastPad = -1e9, settling;
  const soon = () => {
    clearTimeout(settling);
    settling = setTimeout(zoom.settle,PAUSE);
  };
  canvas.addEventListener('wheel',event => {
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 24 : event.deltaMode === 2 ? innerHeight : 1;
    // The wheel of a mouse turns in notches. A trackpad has small steps in both directions, and Ctrl when it zooms.
    const notches = event.deltaMode === 1 || event.wheelDelta % 120 === 0 && !(event.deltaX && event.deltaY);
    const wheel = notches && event.timeStamp-lastPad > 300, point = {x:event.clientX, y:event.clientY};
    if (!wheel) {
      lastPad = event.timeStamp;
      if (!event.ctrlKey) return look(view.toLength(event.deltaX*unit),view.toLength(event.deltaY*unit));
      zoom.by(Math.exp(-event.deltaY*unit*.01),point);
      return soon();
    }
    const turn = (event.deltaX || event.deltaY)*unit;
    if (event.shiftKey) return look(view.toLength(turn),0);
    turned = turned*turn < 0 ? turn : turned+turn;
    if (Math.abs(turned) < NOTCH) return;
    // The browser puts quick notches together.
    for (let i=Math.max(1,Math.round(Math.abs(turned)/120)); i>0; i--) zoom.step(-Math.sign(turned),point);
    turned = 0;
  },{passive:false});
  // Safari has its own events for two fingers on a trackpad.
  let gesture = 1;
  const safari = (type, action) => addEventListener(type,event => {
    event.preventDefault();
    if (!fingers.size && !busy()) action(event);
  },{passive:false});
  safari('gesturestart',() => { gesture = 1; });
  safari('gesturechange',event => {
    zoom.by(event.scale/gesture,{x:event.clientX, y:event.clientY});
    gesture = event.scale;
    soon();
  });
  safari('gestureend',() => {});

  return {
    clear,
    /* Call once per step. */
    read() {
      // A press that is already over still counts for one step.
      const fresh = new Set(pressed), names = new Set([...held].map(code => keys[code]).concat(...pressed));
      for (const button of touches.values()) names.add(button.dataset.action);
      pressed.clear();
      const controller = readController(), next = new Set();
      controller?.buttons.forEach((button,i) => { if (button.pressed && buttons[i]) next.add(buttons[i]); });
      const [x = 0, y = 0, lookX = 0, lookY = 0] = controller?.axes || [];
      if (x < -STICK) next.add('left');
      if (x > STICK) next.add('right');
      if (y < -.6) next.add('up');
      if (y > .6) next.add('down');
      for (const name of next) {
        if (!pad.has(name)) fresh.add(name);
        names.add(name);
      }
      pad = next;
      const axis = (less, more) => names.has(more)-names.has(less);
      const speed = LOOK_SPEED*view.far;
      const result = {fresh, controller:next.size > 0, x:axis('left','right'), up:names.has('up'), down:names.has('down'), jump:names.has('jump'), dash:names.has('dash'),
        lookX:Math.abs(lookX) > .2 ? lookX*speed : 0, lookY:Math.abs(lookY) > .2 ? lookY*speed : 0};
      if (names.has('look')) {
        // Shift and the arrows move the view, and the courier stays.
        result.lookX += result.x*speed;
        result.lookY += axis('up','down')*speed;
        Object.assign(result,{x:0, up:false, down:false});
        for (const name of ['up','down']) fresh.delete(name);
      }
      result.aim = pendingAim || swipe?.aim || +result.down - +result.up;
      pendingAim = 0;
      return result;
    }
  };
}
