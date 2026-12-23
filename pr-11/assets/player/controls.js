import { layouts, detectLayout, drawController } from './controller.js';
import { setupDeviceMap } from './device-map.js';
import { readPreference, setupTabs, writePreference } from './panels.js';
import { bindPointers } from './pointers.js';

// The keycap positions and the leaders in #controls share a 32-unit key pitch.
// Only local key legends go into this drawing. Device names use textContent.
function drawKeyboard(root, bindings) {
  const caps = [];
  const labels = new Map();
  function key(x, y, width, label, code) {
    const bound = bindings[code] || code === 'KeyP' || code === 'KeyM' || code === 'KeyO';
    const arrow = ['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].indexOf(code);
    if (arrow >= 0) labels.set(code,code.slice(5) + ' arrow');
    else if (label === 'SHIFT') labels.set(code,code.slice(5) + ' Shift');
    else labels.set(code,label);
    const legend = arrow < 0
      ? `<text y="7">${label}</text>`
      : `<path transform="rotate(${90*arrow})" d="M-2 8V-2H-7L0-10 7-2H2V8Z"/>`;
    caps.push(`<g data-input="${code}" transform="translate(${x} ${y})" class="${bound ? 'bound' : 'spare'}">
      <rect x="${2-width/2}" y="-14" width="${width-4}" height="28"/>${legend}</g>`);
  }
  function row(y, items) {
    let x = 10;
    for (const [label, units = 1, code = 'Key'+label] of items) {
      const width = 32 * units;
      key(x + width/2,y,width,label,code);
      x += width;
    }
  }
  row(59, [['TAB',1.5,'Tab'], ...'QWERTYUIOP', ['[',1,'BracketLeft'], [']',1,'BracketRight'], ['\\',1.5,'Backslash']]);
  row(93, [['CAPS',1.75,'CapsLock'], ...'ASDFGHJKL', [';',1,'Semicolon'], ["'",1,'Quote'], ['ENTER',2.25,'Enter']]);
  row(127, [['SHIFT',2.25,'ShiftLeft'], ...'ZXCVBNM', [',',1,'Comma'], ['.',1,'Period'], ['/',1,'Slash'], ['SHIFT',2.75,'ShiftRight']]);
  key(222,162,112,'SPACE','Space');
  key(570,93,32,'','ArrowUp');
  key(538,127,32,'','ArrowLeft');
  key(570,127,32,'','ArrowDown');
  key(602,127,32,'','ArrowRight');
  root.querySelector('.keyboard-map .keys').innerHTML = caps.join('');
  return labels;
}

// Keep the arrows mounted when the option list or the selection changes.
// Switching a controller should leave keyboard focus on the same arrow.
export function setupPicker(group, label, signal, change) {
  const current = document.createElement('span');
  current.setAttribute('role','status');
  let options = [], index = -1;
  function select(value, items = options) {
    options = items;
    index = options.findIndex(([key]) => key === value);
    const text = options[index]?.[1] || '';
    if (current.textContent !== text) current.textContent = text;
    current.title = text;
  }
  function step(delta) {
    if (options.length < 2) return;
    const [value] = options[(index + delta + options.length) % options.length];
    select(value);
    change(value);
  }
  function arrow(delta) {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label',(delta < 0 ? 'Previous ' : 'Next ') + label);
    button.innerHTML = '<svg aria-hidden="true"><use href="/site-previews/pr-11/assets/icons.svg#back"/></svg>';
    button.addEventListener('click',() => step(delta),{signal});
    button.addEventListener('keydown',event => {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      step(event.key === 'ArrowLeft' ? -1 : 1);
    },{signal});
    return button;
  }
  group.setAttribute('role','group');
  group.setAttribute('aria-label',label);
  group.replaceChildren(arrow(-1),current,arrow(1));
  return select;
}

// Keep preview input separate from the paused emulator. A short tap should
// remain visible long enough to follow the line from the key to its action.
export function setupDiagrams(root, bindings, signal, readController) {
  const minPressMs = 220;
  const tabList = root.querySelector('.control-tabs');
  const [keyboardTab,controllerTab,touchTab] = tabList.querySelectorAll('[role="tab"]');
  const body = root.querySelector('.panel-body');
  const message = root.querySelector('.input-message');
  const menu = root.closest('dialog');
  const test = root.querySelector('#test-pad');
  const isTesting = () => test.getAttribute('aria-pressed') === 'true';
  function testing(enabled) {
    test.setAttribute('aria-pressed',enabled);
    test.textContent = enabled ? 'Finish test with ' + padLabels.north + ' or Esc' : 'Test buttons';
  }
  test.addEventListener('click',() => testing(!isTesting()),{signal});
  const visible = () => menu.open && !root.hidden;
  let current, unavailable;
  function showAvailability() {
    const hint = unavailable[current];
    const panel = root.querySelector('#' + current);
    if (hint && message.parentElement !== panel) panel.prepend(message);
    if (hint && panel.contains(document.activeElement)) tabList.querySelector('[aria-selected="true"]').focus();
    body.classList.toggle('unavailable',!!hint);
    message.hidden = !hint;
    if (message.textContent !== hint) message.textContent = hint;
  }
  const select = setupTabs(tabList,signal,(id,previous) => {
    testing(false);
    if (previous) resetTouch();
    current = id;
    showAvailability();
    body.scrollTop = 0;
  });
  // Pointer users can try the arrow keys immediately. Keep focus on the
  // selected tab when navigating either tab list with the keyboard.
  root.closest('#player').addEventListener('click',event => {
    if (event.detail && visible() && event.target.closest('[role="tab"],#show-controls')) {
      root.focus({preventScroll:true});
    }
  },{signal});
  const showActions = setupDeviceMap(root);
  const labels = drawKeyboard(root,bindings);
  const readout = root.querySelector('#pressed-keys');
  const padReadout = root.querySelector('#pressed-buttons');
  let layout = 'auto';
  const layoutOptions = Object.entries(layouts).map(([id,layout]) => [id,layout.title]);
  const selectLayout = setupPicker(root.querySelector('#pad-layout'),'controller layout',signal,value => {
    layout = value;
    writePreference('player/layout/' + slot,value === 'auto' ? null : value);
    showLayout();
    paint();
  });
  const extraInputs = root.querySelector('.extra-inputs');
  const rearPickers = new Map();
  const rearLabels = new Map();
  let rear = new Map();
  let model, detected, slot, markers = [], leftStick, rightStick;
  const keys = new Set();
  const shown = new Map();
  let frame, controllerIndex, padLabels = {};

  const touchPanel = root.querySelector('#touch-panel');
  const preview = touchPanel.querySelector('.touch-preview');
  const touchButtons = preview.querySelectorAll('[data-action]');
  const fingers = new Map();
  let touchActions = new Set();
  let clearTimer, tapTimer;
  function showTouches() {
    clearTimeout(clearTimer);
    touchActions = new Set([...fingers.values()].flat());
    for (const button of touchButtons) {
      button.classList.toggle('lit',touchActions.has(button.dataset.action));
    }
    touchTab.classList.toggle('receiving',touchActions.size > 0);
    paint();
  }
  function press(id,actions) {
    fingers.set(id,actions);
    showTouches();
  }
  function release(id) {
    if (!fingers.delete(id)) return;
    if (fingers.size) showTouches();
    else clearTimer = setTimeout(showTouches,minPressMs);
  }
  function resetTouch() {
    clearGestures();
    clearTimeout(tapTimer);
    fingers.clear();
    showTouches();
  }
  const clearGestures = bindPointers(preview,preview.querySelector('.touch-screen'),signal,{
    enabled: () => visible() && !touchPanel.hidden && !unavailable[current],
    press, move:press, release,
    tap(key) {
      clearTimeout(tapTimer);
      press('tap',[key]);
      tapTimer = setTimeout(() => {
        fingers.delete('tap');
        showTouches();
      },minPressMs);
    }
  });

  function tilt(stick, prefix) {
    const x = Number(shown.has(prefix + 'right')) - Number(shown.has(prefix + 'left'));
    const y = Number(shown.has(prefix + 'down')) - Number(shown.has(prefix + 'up'));
    stick.style.translate = `${6*x}px ${6*y}px`;
  }
  // Extra button numbers aren't standardized. Only offer a diagram label
  // when the browser actually supplies an independent input for this slot.
  function showExtra(code,layout = model) {
    const row = document.createElement('div');
    const picker = document.createElement('div');
    picker.className = 'picker';
    const button = code.replace('extra-','button ');
    const select = setupPicker(picker,'label for ' + button,signal,value => {
      for (const [other,assigned] of rear) {
        if (value && other !== code && assigned === value) {
          rear.set(other,'');
          rearPickers.get(other)('');
        }
      }
      rear.set(code,value);
      writePreference('player/labels/' + slot + ':' + model,Object.fromEntries(rear));
      paint();
    });
    rearPickers.set(code,select);
    select(rear.get(code),[['','Unlabelled'],...layouts[layout].rear.map(name => [name,name])]);
    row.append('Show ' + button + ' as',picker);
    extraInputs.append(row);
  }
  function paint() {
    if (!model) return;
    const keyboard = [], pad = [];
    const active = new Set();
    const actions = new Set(touchActions);
    for (const code of shown.keys()) {
      if (layouts[model].rear && code.startsWith('extra-') && !padLabels[code] && !rear.has(code)) {
        rear.set(code,'');
        showExtra(code);
      }
      const input = rear.get(code) || code;
      active.add(input);
      actions.add(bindings[code] || code.replace(/^stick-/, ''));
      if (labels.has(code)) keyboard.push(labels.get(code));
      else pad.push(padLabels[code] || input.replace('extra-','Button '));
    }
    showActions(actions);
    if (readout.textContent !== keyboard.join(' + ')) readout.textContent = keyboard.join(' + ');
    if (padReadout.textContent !== pad.join(' + ')) padReadout.textContent = pad.join(' + ');
    keyboardTab.classList.toggle('receiving',keyboard.length > 0);
    controllerTab.classList.toggle('receiving',pad.length > 0);
    for (const [node, inputs] of markers) {
      node.classList.toggle('lit',inputs.some(input => active.has(input)));
    }
    tilt(leftStick,'stick-');
    tilt(rightStick,'right-stick-');
  }
  function schedule() {
    if (!frame && visible() && (controllerIndex !== undefined || shown.size > keys.size)) {
      frame = requestAnimationFrame(update);
    }
  }
  function update(now) {
    frame = null;
    if (!visible()) return;
    const pad = controllerIndex === undefined ? [] : readController();
    let changed = false;
    for (const input of pad) {
      if (shown.has(input)) continue;
      shown.set(input,now + minPressMs);
      changed = true;
    }
    for (const [input,until] of shown) {
      if (keys.has(input) || pad.includes(input) || now < until) continue;
      shown.delete(input);
      changed = true;
    }
    if (changed) paint();
    schedule();
  }
  function clear() {
    testing(false);
    cancelAnimationFrame(frame);
    frame = null;
    keys.clear();
    shown.clear();
    resetTouch();
  }
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape' && (isTesting() || event.repeat)) {
      event.preventDefault();
      testing(false);
      return;
    }
    const code = event.code;
    if (!visible() || event.defaultPrevented || !labels.has(code) || event.ctrlKey || event.altKey || event.metaKey) return;
    const activate = (code === 'Enter' || code === 'Space') && event.target.closest('button,a');
    if (activate && event.target.closest('header,#touch-panel,.picker')) return;
    if (!activate && (bindings[code] || code === 'Space')) event.preventDefault();
    if (event.repeat) return;
    // Two quick successive taps should only look like a chord if they overlap.
    for (const input of shown.keys()) {
      if (labels.has(input) && !keys.has(input)) shown.delete(input);
    }
    keys.add(code);
    shown.set(code,performance.now() + minPressMs);
    paint();
  }, {signal});
  window.addEventListener('keyup', event => {
    if (keys.delete(event.code)) schedule();
  }, {signal});
  window.addEventListener('blur',clear,{signal});
  window.addEventListener('focus',schedule,{signal});
  signal.addEventListener('abort',clear,{once:true});
  function showLayout() {
    const next = layout === 'auto' ? detected : layout;
    const key = slot + ':' + next;
    if (!rearLabels.has(key)) {
      const saved = readPreference('player/labels/' + key);
      const labels = Object.entries(saved || {}).filter(([code,label]) =>
        /^extra-\d+$/.test(code) && layouts[next].rear?.includes(label));
      rearLabels.set(key,new Map(labels));
    }
    const nextRear = rearLabels.get(key);
    if (rear !== nextRear) {
      rear = nextRear;
      rearPickers.clear();
      extraInputs.replaceChildren();
      for (const code of rear.keys()) showExtra(code,next);
    }
    if (model === next) return;
    model = next;
    padLabels = drawController(root,model);
    if (isTesting()) testing(true);
    markers = Array.from(root.querySelectorAll('.binding-map [data-input]'),
      node => [node,node.dataset.input.split(' ')]);
    leftStick = root.querySelector('.left-stick');
    rightStick = root.querySelector('.right-stick');
  }
  function report(pad,messages) {
    unavailable = messages;
    if (!current) {
      const first = !messages['keyboard-panel'] ? 'keyboard-panel' : pad ? 'controller-panel' : 'touch-panel';
      select(first);
    } else showAvailability();
    const nextSlot = pad ? pad.index + ':' + pad.id : '';
    if (slot !== nextSlot) {
      testing(false);
      slot = nextSlot;
      const saved = readPreference('player/layout/' + slot);
      layout = Object.hasOwn(layouts,saved) ? saved : 'auto';
      controllerIndex = pad?.index;
      for (const input of shown.keys()) if (!labels.has(input)) shown.delete(input);
    }
    detected = detectLayout(pad);
    selectLayout(layout,[['auto','Auto · ' + layouts[detected].title],...layoutOptions]);
    showLayout();
    paint();
    schedule();
  }
  return {report,clear};
}
