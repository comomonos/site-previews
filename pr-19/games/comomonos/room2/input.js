/* Same keys as assets/player/input.js */
const keys = {
  ArrowUp:'up', ArrowDown:'down', ArrowLeft:'left', ArrowRight:'right', KeyW:'up', KeyS:'down', KeyA:'left', KeyD:'right',
  KeyX:'A', KeyZ:'B', Space:'A', KeyQ:'L', KeyE:'R', Enter:'start', ShiftLeft:'select', ShiftRight:'select'
};
const padButtons = {0:'A', 1:'B', 3:'leave', 4:'L', 5:'R', 8:'select', 9:'start', 12:'up', 13:'down', 14:'left', 15:'right'};
const MIN_PRESS = 55; // ms. A shorter press can fall between two emulator frames.

export function createInput() {
  const sources = new Map();
  let ending = [], pad = new Set();

  function set(id, names) {
    if (names.length) {
      const old = sources.get(id);
      sources.set(id,{names, since:old?.since ?? performance.now()});
    } else {
      const old = sources.get(id);
      sources.delete(id);
      if (old) ending.push({names:old.names, until:old.since+MIN_PRESS});
    }
  }
  addEventListener('keydown',event => {
    if (event.ctrlKey || event.altKey || event.metaKey || !keys[event.code] || event.target.closest?.('button,a,textarea')) return;
    event.preventDefault();
    if (!event.repeat) set(event.code,[keys[event.code]]);
  });
  addEventListener('keyup',event => set(event.code,[]));
  const clear = () => {
    sources.clear();
    ending = [];
  };
  addEventListener('blur',clear);

  return {
    set, clear,
    /* Returns the held names, the controller buttons that went down since the last call, and the two sticks. */
    read() {
      const now = performance.now(), held = new Set();
      ending = ending.filter(entry => entry.until > now);
      for (const {names} of [...sources.values(),...ending]) for (const name of names) held.add(name);
      let gamepads = [];
      try { gamepads = navigator.getGamepads?.() || []; } catch { /* a permissions policy can forbid controllers */ }
      const controller = [...gamepads].find(item => item?.connected);
      const next = new Set(), axes = [0,0,0,0].map((_,i) => {
        const value = controller?.axes[i] || 0;
        return Math.abs(value) > .2 ? value : 0;
      });
      controller?.buttons.forEach((button,i) => { if (button.pressed && padButtons[i]) next.add(padButtons[i]); });
      const pressed = new Set([...next].filter(name => !pad.has(name)));
      pad = next;
      for (const name of next) held.add(name);
      return {held, pressed, axes};
    }
  };
}
