// Use the same D-pad geometry and screen gestures in play and in the
// Controls dialog. The caller decides where a press goes.
function direction(pad, event) {
  const r = pad.getBoundingClientRect();
  const x = (event.clientX - r.left) / r.width - .5;
  const y = (event.clientY - r.top) / r.height - .5;
  const result = [];
  if (Math.abs(x) > Math.max(.075, .52 * Math.abs(y))) result.push(x < 0 ? 'left' : 'right');
  if (Math.abs(y) > Math.max(.075, .52 * Math.abs(x))) result.push(y < 0 ? 'up' : 'down');
  return result;
}

export function bindPointers(area, screen, signal, {enabled, press, move, release, tap}) {
  const gestures = new Map();
  area.addEventListener('contextmenu', event => event.preventDefault(), {signal});
  area.addEventListener('pointerdown', event => {
    if (!enabled()) return;
    const cross = event.target.closest('.pad,.directions,.touch-pad');
    const onScreen = screen.contains(event.target);
    const button = event.target.closest('[data-key],[data-virtual],[data-action]');
    if (!cross && !onScreen && !button) return;
    event.preventDefault();
    screen.focus({preventScroll:true});
    const id = event.pointerId;
    if (cross) {
      cross.setPointerCapture(id);
      press(id, direction(cross,event));
    } else if (onScreen) {
      screen.setPointerCapture(id);
      gestures.set(id,{x:event.clientX, y:event.clientY, key:event.button === 2 ? 'B' : 'A'});
    } else {
      button.setPointerCapture(id);
      press(id, [action(button)]);
    }
  }, {signal});
  screen.addEventListener('pointermove', event => {
    const start = gestures.get(event.pointerId);
    if (!start || !enabled()) return;
    const x = event.clientX - start.x, y = event.clientY - start.y;
    if (Math.hypot(x,y) < 10) {
      move(event.pointerId,[]);
      return;
    }
    start.key = null;
    const directions = [];
    if (Math.abs(x) > .52 * Math.abs(y)) directions.push(x < 0 ? 'left' : 'right');
    if (Math.abs(y) > .52 * Math.abs(x)) directions.push(y < 0 ? 'up' : 'down');
    move(event.pointerId,directions);
  }, {signal});
  for (const cross of area.querySelectorAll('.pad,.directions,.touch-pad')) {
    cross.addEventListener('pointermove', event => {
      if (enabled() && cross.hasPointerCapture(event.pointerId)) {
        move(event.pointerId,direction(cross,event));
      }
    }, {signal});
  }
  for (const name of ['pointerup','pointercancel','lostpointercapture']) {
    area.addEventListener(name, event => {
      const key = gestures.get(event.pointerId)?.key;
      if (key && name === 'pointerup' && enabled()) tap(key);
      gestures.delete(event.pointerId);
      release(event.pointerId);
    }, {signal});
  }
  // Keyboard and assistive activation of the buttons.
  function action(button) {
    return button.dataset.key || button.dataset.virtual || button.dataset.action;
  }
  area.addEventListener('click', event => {
    if (event.detail !== 0 || !enabled()) return;
    const key = event.target === screen ? 'A' : action(event.target);
    if (key) tap(key);
  }, {signal});
  return () => gestures.clear();
}
