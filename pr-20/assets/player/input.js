import { setupDiagrams, setupPicker } from './controls.js';
import { menuInput } from './menu-input.js';
import { preferenceSwitch, readPreference, writePreference } from './panels.js';
import { bindPointers } from './pointers.js';

const keys = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
  KeyX: 'A', KeyZ: 'B', Enter: 'start', ShiftLeft: 'select', ShiftRight: 'select'
};

function controllers() {
  try {
    return navigator.getGamepads?.() || null;
  } catch {
    return null; // A host page can disable Gamepad access.
  }
}

function controllerName(pad) {
  return pad.id.replace(/\s*\((?:STANDARD GAMEPAD|Vendor:).*$/i,'') || 'Controller';
}

function isXbox(pad) {
  return /x-?box|0?45e.*0?b4[ef]/i.test(pad.id);
}

// Physical button order from the Gamepad API and the unconverted Xbox HID
// layout. The latter reports triggers and the D-pad on axes instead.
const standardButtons = ['A','B','west','north','L','R','LT','RT','select','start','LS','RS','up','down','left','right','home'];
const xboxButtons = ['A','B',null,'west','north',null,'L','R',null,null,'select','start','home','LS','RS'];
const reversedXY = ['A','B','north','west',...standardButtons.slice(4)];
// Firefox corrects X/Y for some Linux drivers already (Mozilla bug 2076157).
// Match the exact xone and generic HID names, leaving xpad and raw HID alone.
function buttonOrder(pad) {
  if (pad.mapping !== 'standard' && isXbox(pad) && pad.buttons.length >= 15 && pad.axes.length >= 8) {
    return xboxButtons;
  }
  if (pad.mapping === 'standard' && /^045e-(0b12|0b4e)-Microsoft Xbox Controller$/i.test(pad.id) &&
      /X11; Linux .*Firefox\//.test(navigator.userAgent)) return reversedXY;
  return standardButtons;
}

const directions = ['up','down','left','right'];
const handheld = new Set(['A','B','select','start',...directions]);
const shortcuts = ['north'];
const commands = [...shortcuts,'A','L','R',...directions];

function readPad(pad, diagram = false) {
  const held = [];
  if (!pad) return held;
  const buttons = buttonOrder(pad);
  const rawXbox = buttons === xboxButtons;
  for (let i = 0; i < pad.buttons.length; i++) {
    if (!pad.buttons[i]?.pressed) continue;
    const name = buttons[i];
    if (diagram) held.push(name || 'extra-' + i);
    else if (name) held.push(name);
  }
  // Only the diagram distinguishes left stick movement from the D-pad.
  function directions(x, y, prefix) {
    if (y < -.45) held.push(prefix + 'up');
    if (y > .45) held.push(prefix + 'down');
    if (x < -.45) held.push(prefix + 'left');
    if (x > .45) held.push(prefix + 'right');
  }
  directions(pad.axes[0],pad.axes[1],diagram ? 'stick-' : '');
  if (rawXbox) directions(pad.axes[6],pad.axes[7],'');
  if (diagram) {
    directions(pad.axes[2],pad.axes[3],'right-stick-');
    if (rawXbox && pad.axes[5] > 0) held.push('LT');
    if (rawXbox && pad.axes[4] > 0) held.push('RT');
  }
  return held;
}

// A physical key press is stronger evidence than the pointer type on hybrids.
let keyboardUsed = false;

export function inputs(root, signal, mobile, playing, change) {
  const advance = root.dataset.device === 'advance';
  const bindings = advance ? {...keys,KeyQ:'L',KeyE:'R',Space:'A'} : keys;
  const controls = root.querySelector('#controls');
  let controllerIndex;
  let preferredPad = readPreference('player/controller');
  const preview = setupDiagrams(controls, bindings, signal, () => readPad(selectedController(),true));
  const navigate = menuInput(root,signal);
  const hint = root.querySelector('#pad-hint');
  const pad = root.querySelector('.pad');
  const overlay = root.querySelector('.touch-overlay');
  const buttons = root.querySelectorAll('[data-key],[data-virtual]');
  const buttonKey = button => button.dataset.key || button.dataset.virtual;
  // Browsers don't enumerate physical keyboards. Start with the primary
  // pointer and stop offering touch buttons once a keyboard is used.
  const touch = matchMedia('(pointer: coarse)');
  const anyTouch = matchMedia('(any-pointer: coarse)');
  let touchUsed = false;
  const canTouch = () => touchUsed || navigator.maxTouchPoints > 0 || anyTouch.matches || touch.matches;
  const alwaysTouch = preferenceSwitch(controls.querySelector('#always-touch'),'player/touch/always',false,
    () => updateOverlay(selectedController()),signal);
  function updateOverlay(controller) {
    const hide = !canTouch() || (!alwaysTouch() && (!touch.matches || keyboardUsed || !!controller));
    if (overlay.hidden !== hide) overlay.hidden = hide;
  }
  const screen = root.querySelector('.lcd');
  const sources = new Map();
  const taps = new Map();
  let active = new Set();
  let previous = new Set(), blocked = new Set();
  let repeating, repeatAt;

  // A separate source per finger/key lets two thumbs press A and move
  // together. Latch fast taps through at least one emulated frame.
  function press(id, names) {
    sources.set(id, names);
    for (const name of names) taps.set(name, performance.now() + 55);
    // Move the keys immediately, even between emulator frames.
    poll();
  }
  function apply(next) {
    if (active.size === next.size && [...active].every(key => next.has(key))) return;
    for (const button of buttons) button.classList.toggle('held', next.has(buttonKey(button)));
    const x = Number(next.has('right')) - Number(next.has('left'));
    const y = Number(next.has('down')) - Number(next.has('up'));
    pad.style.setProperty('--x', x);
    pad.style.setProperty('--y', y);
    pad.classList.toggle('tilted', !!(x || y));
    change(next, active);
    active = next;
  }
  function release() {
    blocked = previous;
    repeating = null;
    clearGestures();
    taps.clear();
    sources.clear();
    apply(new Set());
  }
  function selectedController() {
    const pads = controllers();
    const selected = pads?.[controllerIndex];
    return selected?.connected ? selected : pads?.find(pad => pad?.connected);
  }
  function poll() {
    const controller = selectedController();
    updateOverlay(controller);
    const held = new Set(readPad(controller));
    const live = playing();
    // Buttons act once per press. Only movement repeats, and only inside a menu.
    const pressed = held.size && (live ? shortcuts : commands).find(key => held.has(key) && !previous.has(key));
    previous = held;
    const now = performance.now();
    if (pressed) {
      repeating = directions.includes(pressed) ? pressed : null;
      repeatAt = now + 380;
      navigate(pressed);
    } else if (repeating && !held.has(repeating)) {
      repeating = null;
    } else if (repeating && now >= repeatAt) {
      navigate(repeating);
      repeatAt = now + 100;
    }
    // Waiting for release prevents a menu confirmation from also pressing A
    // on the first frame of a restored or resumed game.
    if (!live || !playing()) {
      blocked = held;
      return false;
    }
    for (const key of blocked) if (!held.has(key)) blocked.delete(key);
    const next = new Set();
    for (const key of held) {
      if (blocked.has(key)) continue;
      if (handheld.has(key) || (advance && (key === 'L' || key === 'R'))) next.add(key);
      // Latch quick Start and Select taps through a cartridge frame.
      if ((key === 'select' || key === 'start') && !active.has(key)) taps.set(key,now+55);
    }
    for (const names of sources.values()) for (const name of names) next.add(name);
    for (const [name, until] of taps) {
      if (until >= now || !active.has(name)) next.add(name);
      if (until < now) taps.delete(name);
    }
    apply(next);
    return true;
  }
  const status = controls.querySelector('.pad-status span');
  const choice = controls.querySelector('#pad-choice');
  const selectPad = setupPicker(choice,'controller',signal,index => {
    controllerIndex = index;
    const pad = controllers()?.[index];
    if (pad) {
      preferredPad = {id:pad.id,index};
      writePreference('player/controller',preferredPad);
    }
    report();
  });
  function report() {
    // Gamepad slots can have holes. Keep the chosen slot until it disconnects.
    const slots = controllers();
    const pads = Array.from(slots || []).filter(pad => pad?.connected);
    const active = pads.find(pad => pad.index === preferredPad?.index && pad.id === preferredPad.id)
      || pads.find(pad => pad.id === preferredPad?.id)
      || pads.find(pad => pad.index === controllerIndex) || pads[0];
    updateOverlay(active);
    controllerIndex = active?.index;
    hint.hidden = !active;
    choice.hidden = pads.length < 2;
    selectPad(controllerIndex,pads.map(pad => [pad.index,`${pad.index+1} · ${controllerName(pad)}`]));
    preview.report(active,{
      'keyboard-panel': !mobile || keyboardUsed ? '' : 'No keyboard detected. Press a key on a physical keyboard to show its controls.',
      'controller-panel': active ? '' : !slots ? 'Controller access is unavailable in this browser.'
        : 'No controller detected. Connect a controller and press a button.',
      'touch-panel': canTouch() ? '' : 'No touchscreen detected on this device.'
    });
    status.textContent = active && choice.hidden ? 'Connected · ' + controllerName(active) : '';
  }
  window.addEventListener('gamepadconnected', report, {signal});
  window.addEventListener('gamepaddisconnected', report, {signal});
  touch.addEventListener('change',report,{signal});
  anyTouch.addEventListener('change',report,{signal});
  window.addEventListener('pointerdown',event => {
    if (!touchUsed && event.pointerType === 'touch') {
      touchUsed = true;
      report();
    }
  },{capture:true,signal});
  window.addEventListener('keydown',event => {
    if (!keyboardUsed && event.code && !event.isComposing && event.key !== 'Escape' &&
        !event.target.matches?.('input[type="text"], input:not([type]), textarea')) {
      keyboardUsed = true;
      report();
    }
  },{capture:true,signal});
  report();

  root.addEventListener('keydown', event => {
    const name = bindings[event.code];
    if (!name || !playing() || event.ctrlKey || event.altKey || event.metaKey) return;
    if ((event.code === 'Enter' || event.code === 'Space') && event.target.closest('button,a')) return;
    event.preventDefault();
    if (!event.repeat) press(event.code, [name]);
  }, {signal});
  window.addEventListener('keyup', event => sources.delete(event.code), {signal});
  window.addEventListener('blur', release, {signal});
  const clearGestures = bindPointers(root.querySelector('.play-space'),screen,signal,{
    enabled: playing,
    press,
    move: (id,names) => sources.set(id,names),
    release: id => sources.delete(id),
    tap: key => taps.set(key,performance.now()+70)
  });
  return {poll, release, report, connected:() => controllerIndex !== undefined, clearPreview:preview.clear};
}
