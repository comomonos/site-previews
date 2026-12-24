// Let each dialog's close handler restore focus and playback as usual.
export function dismissOutside(dialog, signal) {
  if ('closedBy' in dialog) {
    dialog.closedBy = 'any';
    return;
  }
  // Older browsers target the dialog for both its padding and its backdrop.
  // A drag that starts inside (for example on a slider) must stay inside.
  function backdrop(event) {
    if (event.target !== dialog) return false;
    const r = dialog.getBoundingClientRect();
    return event.clientX < r.left || event.clientX >= r.right ||
      event.clientY < r.top || event.clientY >= r.bottom;
  }
  let outside = false;
  dialog.addEventListener('pointerdown',event => { outside = backdrop(event); },{signal});
  dialog.addEventListener('click',event => {
    if (outside && backdrop(event)) dialog.close();
    outside = false;
  },{signal});
}

// The main sections and the input tabs each have their own focus and selection.
export function setupTabs(list, signal, change) {
  const tabs = [...list.querySelectorAll('[role="tab"]')];
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  let current;
  function select(id) {
    if (current === id) return;
    const previous = current;
    current = id;
    tabs.forEach((tab,i) => {
      const selected = panels[i].id === id;
      tab.setAttribute('aria-selected',selected);
      tab.tabIndex = selected ? 0 : -1;
      panels[i].hidden = !selected;
    });
    change(id,previous);
  }
  tabs.forEach((tab,i) => {
    tab.addEventListener('click',() => select(panels[i].id),{signal});
    tab.addEventListener('keydown',event => {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      const {key} = event;
      if (!['ArrowLeft','ArrowRight','Home','End'].includes(key)) return;
      event.preventDefault();
      const available = tabs.filter(item => !item.disabled && !item.hidden);
      const step = key === 'ArrowLeft' ? -1 : 1;
      const index = key === 'Home' ? 0 : key === 'End' ? available.length-1 :
        (available.indexOf(tab)+step+available.length) % available.length;
      const next = available[index];
      select(next.getAttribute('aria-controls'));
      next.focus();
    },{signal});
  });
  return select;
}

export function playerMenu(player, {signal, open, enter, leave, close}) {
  const dialog = player.querySelector('#player-menu');
  dismissOutside(dialog,signal);
  const select = setupTabs(dialog.querySelector('.menu-tabs'),signal,(id,previous) => {
    if (previous) leave?.(previous);
    if (!id) return;
    const section = dialog.querySelector('#' + id);
    if (!dialog.open) {
      dialog.returnValue = '';
      dialog.showModal();
      open(dialog);
      dialog.querySelector('.menu-tabs [aria-selected="true"]').focus();
    }
    section.querySelector('.panel-body').scrollTo(0,0);
    enter?.(id);
  });
  select(null);
  for (const button of player.querySelectorAll('.player-bar [data-section]')) {
    button.addEventListener('click',() => select(button.dataset.section),{signal});
  }
  dialog.addEventListener('close',() => {
    select(null);
    close(dialog);
  },{signal});
  return dialog;
}

// Keep choices between cartridges even when the browser denies storage.
const temporary = new Map();
export function readPreference(key) {
  if (temporary.has(key)) return temporary.get(key);
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}

export function writePreference(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key,JSON.stringify(value));
    temporary.delete(key);
  } catch { temporary.set(key,value); }
}

export function preferenceSwitch(button, key, initial, change, signal) {
  const saved = readPreference(key);
  let enabled = typeof saved === 'boolean' ? saved : initial;
  button.setAttribute('aria-checked',enabled);
  button.addEventListener('click',() => {
    enabled = !enabled;
    button.setAttribute('aria-checked',enabled);
    writePreference(key,enabled);
    change(enabled);
  },{signal});
  return () => enabled;
}
