import { dismissOutside, preferenceSwitch } from './panels.js';
import { deleteState, exportState, importState, listStates, openStateStore, readState, renameState, writeState } from './state-store.js';

const date = new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'});

function showPreview(container, entry) {
  container.querySelector('img').src = entry.image;
  container.querySelector('h4').textContent = entry.name;
  const time = container.querySelector('time');
  time.dateTime = new Date(entry.time).toISOString();
  time.textContent = date.format(entry.time);
}

function failure(error) {
  if (error?.name === 'QuotaExceededError') return 'Storage full. Export and delete older saves to make room.';
  if (error instanceof DOMException || !error?.message) return 'Save storage is unavailable in this browser.';
  return error.message;
}

export function saveStates(root, game, video, signal, warn) {
  const choice = root.querySelector('#continue-game');
  choice.querySelector('h3').textContent = game.title;
  dismissOutside(choice,signal);
  const section = root.querySelector('#states');
  const dialog = section.closest('dialog');
  const find = selector => section.querySelector(selector);
  const list = find('#state-list');
  const status = find('#state-status');
  const file = find('#state-file');
  const create = find('#new-state');
  const tools = find('.state-tools');
  let machine, entries = [], session = 0;
  let elapsed = 0, played = false, dirty = false, reported = false;
  const automatic = preferenceSwitch(find('#autosave'),'player/autosave',true,() => {
    elapsed = 0;
    reported = false;
  },signal);

  async function saves() {
    const records = await listStates(machine.filename);
    return records.sort((a,b) => b.time - a.time);
  }

  function restore(bytes) {
    video.draw(machine.loadState(bytes));
    elapsed = 0;
    played = true;
    dirty = false;
  }

  function ask(panel) {
    panel.returnValue = '';
    panel.showModal();
    if (panel === dialog) find('.back-to-choice').focus({preventScroll:true});
    panel.querySelector('.panel-body').scrollTo(0,0);
    return new Promise(resolve => panel.addEventListener('close',() => resolve(panel.returnValue),{once:true}));
  }

  // The player waits here before running any frames. A confirmed restart
  // has already made the choice to boot the cartridge from the beginning.
  async function start(emulator, restart) {
    machine = emulator;
    elapsed = 0;
    played = dirty = false;
    if (!machine.revision) return;
    if (restart) {
      // Opening the database from pagehide can be too late on a quick reload.
      if (automatic()) openStateStore().catch(() => {});
      return;
    }
    try {
      const [latest,...others] = (await saves()).filter(entry => entry.revision === emulator.revision);
      if (signal.aborted || !latest) return;
      // A toolbar section can already be open when the cartridge finishes loading.
      if (dialog.open) await new Promise(resolve => dialog.addEventListener('close',resolve,{once:true}));
      if (signal.aborted) return;
      showPreview(choice,latest);
      choice.querySelector('[value="other"]').hidden = !others.length;
      while (!signal.aborted) {
        const answer = await ask(choice);
        if (signal.aborted) return;
        if (answer === 'continue') break;
        if (answer !== 'other') return; // Dismissing the preview also starts over.
        section.classList.add('picking');
        section.hidden = false;
        list.replaceChildren(...others.map(row));
        if (await ask(dialog) === 'loaded') return 'continue';
      }
      if (signal.aborted) return;
      const bytes = await readState(latest);
      if (signal.aborted) return;
      restore(bytes);
      return 'continue';
    } catch (error) {
      if (!signal.aborted) warn('Could not continue. ' + failure(error));
    }
  }

  function store(bytes,name,{auto = false,replacing} = {}) {
    const {filename,revision,stateBytes} = machine;
    const image = video.preview(bytes.subarray(stateBytes));
    const id = auto ? 'auto/' + filename + '/' + revision
      : replacing?.id ?? crypto.getRandomValues(new Uint32Array(4)).join('-');
    return writeState({id,game:filename,revision,name,auto,image,time:Date.now()},bytes,replacing);
  }

  // A visit to the title screen must never erase the last play session.
  // Capture before teardown so the IndexedDB write can outlive the emulator.
  async function autosave() {
    if (!dirty || !automatic() || !machine?.revision) return;
    dirty = false;
    elapsed = 0;
    try {
      await store(machine.saveState(),'Autosave',{auto:true});
      reported = false;
    } catch (error) {
      const message = 'Autosave failed. ' + failure(error);
      if (!reported && !signal.aborted && section.hidden) warn(message);
      reported = true;
      return message;
    }
  }

  function nextName(original) {
    const names = new Set(entries.map(entry => entry.name));
    if (original && !names.has(original)) return original;
    for (let n = original ? 2 : 1; ; n++) {
      const suffix = ' (' + n + ')';
      const name = original ? original.slice(0,40-suffix.length) + suffix : 'Save ' + n;
      if (!names.has(name)) return name;
    }
  }

  // A delayed read from a dismissed dialog cannot restore over live play.
  async function run(action) {
    if (list.inert) return;
    const current = session;
    const active = () => current === session && dialog.open && !section.hidden && !signal.aborted;
    list.inert = tools.inert = true;
    status.textContent = '';
    try {
      const message = await action?.(active);
      if (!active()) return;
      const records = await saves();
      if (!active()) return;
      entries = records;
      list.replaceChildren(...entries.map(row));
      status.textContent = message || (entries.length ? '' : 'No saves for this game yet.');
    } catch (error) {
      if (active()) status.textContent = failure(error);
    } finally {
      if (current === session) {
        list.inert = tools.inert = false;
        if (active() && status.textContent) status.scrollIntoView({block:'nearest'});
      }
    }
  }

  function row(entry) {
    const item = find('#state-row').content.firstElementChild.cloneNode(true);
    const get = selector => item.querySelector(selector);
    const action = name => get('[data-action="' + name + '"]');
    const compatible = entry.revision === machine.revision;
    const manage = action('manage');
    const actions = get('.state-actions');
    const edit = get('form');
    const input = get('input');
    const submit = get('[type="submit"]');
    showPreview(item,entry);
    get('small').hidden = compatible;
    item.classList.toggle('automatic',entry.auto);
    action('load').setAttribute('aria-label','Load ' + entry.name);
    async function load(active) {
      const bytes = await readState(entry);
      if (!active()) return;
      restore(bytes);
      dialog.close('loaded');
    }
    // At startup there's no running game to overwrite or save.
    if (section.classList.contains('picking')) {
      manage.hidden = true;
      action('load').onclick = () => run(load);
      return item;
    }
    manage.setAttribute('aria-label','Manage ' + entry.name);
    action('load').disabled = !compatible;
    action('copy').hidden = !entry.auto || !compatible;
    action('replace').hidden = entry.auto || !compatible;
    action('rename').hidden = entry.auto;

    function expand(open) {
      edit.hidden = true;
      actions.hidden = !open;
      manage.setAttribute('aria-expanded',open);
      if (open) actions.scrollIntoView({block:'nearest'});
    }
    manage.onclick = () => expand(actions.hidden && edit.hidden);
    action('cancel').onclick = () => {
      expand(false);
      manage.focus();
    };
    action('export').onclick = () => run(() => exportState(entry));
    action('copy').onclick = () => run(async active => {
      const bytes = await readState(entry);
      if (active()) await store(bytes,nextName());
      return 'Autosave copied to a new save.';
    });
    function confirm(name, prompt, apply) {
      const trigger = action(name);
      trigger.onclick = () => {
        actions.hidden = true;
        edit.hidden = false;
        manage.setAttribute('aria-expanded',true);
        edit.querySelector('span').textContent = prompt;
        input.hidden = input.disabled = name !== 'rename';
        input.value = entry.name;
        submit.textContent = trigger.textContent;
        edit.onsubmit = event => {
          event.preventDefault();
          run(apply);
        };
        if (input.hidden) action('cancel').focus({preventScroll:true});
        else { input.focus({preventScroll:true}); input.select(); }
        edit.scrollIntoView({block:'nearest'});
      };
    }
    confirm('rename','Save name',async () => {
      const name = input.value.trim();
      if (!name) throw Error('Enter a name for this save.');
      await renameState(entry,name);
      return 'Save renamed.';
    });
    confirm('delete','Delete this save permanently?',async () => {
      await deleteState(entry);
      if (entry.auto && compatible) dirty = false;
      return 'Save deleted.';
    });
    confirm('replace','Replace this save with your current game?',async () => {
      await store(machine.saveState(),entry.name,{replacing:entry});
      return 'Save replaced.';
    });
    confirm('load','Load this save? Unsaved progress will be lost.',load);
    return item;
  }

  create.addEventListener('click',() => run(async () => {
    const name = nextName();
    await store(machine.saveState(),name);
    return name + ' created.';
  }),{signal});
  find('#import-state').addEventListener('click',() => file.click(),{signal});
  file.addEventListener('change',() => {
    const selected = file.files[0];
    file.value = '';
    if (!selected) return;
    run(async active => {
      const {bytes,name} = await importState(selected,machine);
      if (active()) await store(bytes,nextName(name));
      return 'Save imported.';
    });
  },{signal});
  function clear() {
    session++;
    section.classList.remove('picking');
    section.hidden = true;
    list.inert = tools.inert = false;
    list.replaceChildren();
    entries = [];
    status.textContent = '';
  }
  dialog.addEventListener('close',() => {
    if (section.classList.contains('picking')) clear();
  },{signal});
  signal.addEventListener('abort',clear,{once:true});
  return {
    start,
    stop() {
      autosave();
      choice.close();
      if (section.classList.contains('picking')) dialog.close();
      machine = null;
    },
    open() { run(); },
    clear,
    input() { played = true; },
    frame(ms) {
      if (!played || !automatic()) return;
      dirty = true;
      elapsed += ms;
      if (elapsed >= 30000) autosave();
    },
    autosave
  };
}
