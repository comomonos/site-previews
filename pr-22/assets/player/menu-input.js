// Use the same buttons, focus and dialog actions as keyboard and touch.
// The gamepad has no native focus indicator after the last input was a tap.
export function menuInput(root, signal) {
  const menu = root.querySelector('#player-menu');
  const tabs = menu.querySelector('.menu-tabs');
  const pause = root.querySelector('.pause-menu');
  const test = menu.querySelector('#test-pad');
  const show = root.querySelector('#show-display');
  const visible = node => node.offsetWidth && !node.closest('[inert]');
  const stop = () => root.classList.remove('pad-focus');
  root.addEventListener('pointerdown',stop,{signal,capture:true});
  root.addEventListener('keydown',stop,{signal,capture:true});
  signal.addEventListener('abort',stop,{once:true});

  function focus(node) {
    node.focus({preventScroll:true});
    node.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  function cycle(list,step) {
    const choices = [...list.querySelectorAll('button:enabled')].filter(visible);
    if (!choices.length) return;
    const index = choices.findIndex(node => node.getAttribute('aria-selected') === 'true');
    const next = choices[(index + step + choices.length) % choices.length];
    next.click();
    focus(next);
  }
  function move(panel, active, step) {
    const items = [...panel.querySelectorAll('button:enabled, input:enabled, a[href]')]
      .filter(node => visible(node) && !node.closest('.touch-preview,.close-panel,[aria-selected="false"]'));
    const index = items.indexOf(active);
    const next = items[index < 0 ? 0 : (index + step + items.length) % items.length];
    // Read through long instructions and diagrams before jumping to the next link.
    const body = [...panel.querySelectorAll('.panel-body')].find(visible);
    if (body && body.scrollHeight > body.clientHeight &&
        (body.contains(active) || body.contains(next) || next === active)) {
      const bounds = body.getBoundingClientRect();
      const target = next?.getBoundingClientRect();
      const away = !next || !body.contains(next) || next === active;
      const scroll = step > 0
        ? body.scrollTop + body.clientHeight < body.scrollHeight - 1 && (away || target.top > bounds.bottom)
        : body.scrollTop > 0 && (away || target.bottom < bounds.top);
      if (scroll) {
        body.scrollBy(0,step * Math.min(120,body.clientHeight * .7));
        return;
      }
    }
    if (next) focus(next);
  }
  return key => {
    const dialog = root.querySelector('dialog[open]');
    if (test.getAttribute('aria-pressed') === 'true') {
      if (key === 'north') test.click();
      return;
    }
    if (key === 'north') {
      root.classList.add('pad-focus');
      if (dialog) dialog.close();
      else show.click();
      return;
    }
    const panel = dialog || (!pause.hidden && pause);
    if (!panel) return;
    root.classList.add('pad-focus');
    const active = document.activeElement;
    if (key === 'L' || key === 'R') {
      if (dialog === menu && visible(tabs)) cycle(tabs,key === 'L' ? -1 : 1);
      return;
    }
    if (key === 'A') {
      if (panel.contains(active) && active.matches('button:enabled:not([role="tab"]),a[href]')) active.click();
      else move(panel,active,1);
      return;
    }
    const step = key === 'left' || key === 'up' ? -1 : 1;
    if (key === 'left' || key === 'right') {
      const list = active.closest('[role="tablist"]');
      const picker = active.closest('.picker');
      if (list) return cycle(list,step);
      if (picker) {
        const button = picker.querySelector(step < 0 ? 'button:first-child' : 'button:last-child');
        focus(button);
        button.click();
        return;
      }
      if (active.type === 'range') {
        active.stepUp(5 * step);
        active.dispatchEvent(new Event('input',{bubbles:true}));
        active.dispatchEvent(new Event('change',{bubbles:true}));
        return;
      }
      if (dialog === menu && visible(tabs) && !active.closest('#states')) return cycle(tabs,step);
    }
    move(panel,active,step);
  };
}
