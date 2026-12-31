// The same devices as the room, in gallery order. No game code or ROM until a selection.
export function createLibrary(shelves, choose, visit, sound) {
  const panel = document.querySelector('#library');
  const sections = panel.querySelectorAll('section');
  const models = {pc:'PC', classic:'Game Boy', color:'Game Boy Color', advance:'Game Boy Advance'};
  let column = 0, row = 0, stick;
  const buttons = shelves.map((items,i) => items.map(item => {
    const {game} = item;
    const button = document.createElement('button');
    button.dataset.slug = game.slug;
    const label = document.createElement('span'), info = document.createElement('small');
    info.textContent = game.warning || models[game.device];
    label.append(game.title,info);
    button.append(item.thumbnail(),label);
    button.onclick = () => {
      panel.close();
      choose(item);
    };
    sections[i].append(button);
    return button;
  }));
  const troop = document.createElement('button');
  troop.id = 'troop';
  troop.textContent = 'Visit the troop';
  troop.onclick = () => {
    panel.close();
    visit();
  };
  sections[0].append(troop);
  buttons[0].push(troop);
  buttons.forEach((list,i) => list.forEach((button,j) => {
    button.onfocus = () => {
      column = i;
      row = j;
      sound.play('near');
    };
  }));
  function move(direction) {
    if (direction === 'left' || direction === 'right') {
      const other = buttons[1-column];
      other[Math.min(row,other.length-1)]?.focus();
    } else {
      const list = buttons[column];
      list[(row+list.length+(direction === 'up' ? -1 : 1))%list.length]?.focus();
    }
  }
  panel.querySelector('header button').onclick = () => panel.close();
  panel.onclick = event => {
    if (event.target !== panel) return;
    const r = panel.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) panel.close();
  };
  panel.onkeydown = event => {
    if (event.key.startsWith('Arrow')) {
      event.preventDefault();
      move(event.key.slice(5).toLowerCase());
    } else if (event.code === 'KeyG' && !event.repeat) panel.close();
    event.stopPropagation();
  };
  return {
    get open() { return panel.open; },
    show(upstairs) {
      stick = null;
      panel.showModal();
      (buttons[upstairs ? 0 : 1][0] || buttons.flat()[0])?.focus();
    },
    control(pressed,axes) {
      if (pressed.has('B') || pressed.has('leave') || pressed.has('start')) return panel.close();
      if (pressed.has('A')) return buttons[column][row]?.click();
      const direction = Math.abs(axes[0]) > .5 ? (axes[0] < 0 ? 'left' : 'right')
        : Math.abs(axes[1]) > .5 ? (axes[1] < 0 ? 'up' : 'down') : null;
      if (direction && direction !== stick) move(direction);
      stick = direction;
      for (const name of ['up','down','left','right']) if (pressed.has(name)) move(name);
    }
  };
}

// Keep the adventure's own player, monitor controls and native SDL pointer mapping. Its back
// button and Escape return to the same courier even after a click moved focus into the SDL frame.
export function playAdventure(game,close) {
  const frame = document.createElement('iframe');
  frame.id = 'adventure';
  frame.title = game.title;
  frame.hidden = true; // main.js reveals the player when the camera reaches the PC.
  frame.src = game.url;
  frame.allowFullscreen = true;
  frame.onload = () => {
    const doc = frame.contentDocument;
    const back = doc.querySelector('#leave-game');
    if (!back) return;
    back.title = 'Back to the treehouse';
    back.setAttribute('aria-label',back.title);
    back.querySelector('span').textContent = 'Treehouse';
    back.onclick = event => {
      event.preventDefault();
      close();
    };
    function escape(event) {
      if (event.key !== 'Escape' || event.repeat || doc.querySelector('dialog[open], .overlay:not([hidden])') || doc.fullscreenElement) return;
      event.stopPropagation();
      close();
    }
    doc.addEventListener('keydown',escape,true);
    const runtime = doc.querySelector('iframe');
    const listen = () => runtime.contentWindow.addEventListener('keydown',escape,true);
    runtime.addEventListener('load',listen);
    listen();
  };
  document.body.append(frame);
  return frame;
}
