import { audioControls } from './audio.js';
import { availability, displayOptions, setupFullscreen } from './display.js';
import { boot } from './emulator.js';
import { inputs } from './input.js';
import { dismissOutside, playerMenu } from './panels.js';
import { screenScale } from './scale.js';
import { screen } from './screen.js';
import { saveStates } from './states.js';

const root = document.querySelector('#player');
const find = selector => root.querySelector(selector);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

function zoom(game, returning) {
  if (reduced.matches || !root.animate) return;
  const target = find('.housing');
  const from = game.artwork.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  if (!from.width || !to.width || from.bottom < 0 || from.top > innerHeight) return;
  const x = from.left + from.width/2 - to.left - to.width/2;
  const y = from.top + from.height/2 - to.top - to.height/2;
  const frames = [
    {transform: 'translate('+x+'px,'+y+'px) scale('+from.width/to.width+')'},
    {transform: 'none'}
  ];
  return target.animate(frames, {
    duration: returning ? 190 : 350, easing:'cubic-bezier(.2,.8,.2,1)',
    direction: returning ? 'reverse' : 'normal', fill: 'both'
  });
}

function icon(button, name, label) {
  button.querySelector('use').setAttribute('href','/site-previews/pr-4/assets/icons.svg#'+name);
  button.title = label;
  button.setAttribute('aria-label',label);
}

const palette = ['paper','ink','accent','trim','border','shade','toolbar','highlight','button','button-ink'];

function applyTheme(game, video) {
  const theme = game.theme || {};
  for (const name of palette) {
    const color = theme[name];
    if (color && CSS.supports('color',color)) root.style.setProperty('--' + name,color);
  }
  const shades = game.colorPalette?.map(name => theme[name]);
  if (shades?.length === 4 && shades.every(hex => /^#[0-9a-f]{6}$/i.test(hex))) {
    video.setColorPalette(shades.map(hex => hex.slice(1).match(/../g).map(pair => parseInt(pair,16))));
  }
}

// Guides are trusted local fragments. Resolve their links from the game folder
// before inserting them into the homepage dialog.
async function loadGuide(instructions, signal) {
  const sheet = find('.instructions');
  if (sheet.querySelector('article') || sheet.getAttribute('aria-busy') === 'true') return;
  sheet.setAttribute('aria-busy','true');
  sheet.textContent = 'Loading instructions…';
  try {
    const response = await fetch(instructions, {signal, mode:'same-origin'});
    if (!response.ok) throw new Error('Cannot read ' + instructions);
    const template = document.createElement('template');
    template.innerHTML = await response.text();
    if (signal.aborted) return;
    const article = template.content.querySelector('article');
    if (!article) throw new Error('Missing guide article in ' + instructions);
    for (const el of article.querySelectorAll('img[src],a[href]')) {
      const attr = el.tagName === 'IMG' ? 'src' : 'href';
      el.setAttribute(attr,new URL(el.getAttribute(attr),response.url).href);
    }
    sheet.replaceChildren(article);
  } catch (error) {
    if (signal.aborted) return;
    console.error(error);
    sheet.textContent = 'Could not load the instructions. Close this panel and try again.';
  } finally {
    if (!signal.aborted) sheet.removeAttribute('aria-busy');
  }
}

function launch(game, leave) {
  const session = new AbortController();
  const {signal} = session;
  const sound = audioControls(root,signal);
  const lcd = find('.lcd');
  const restart = find('#restart');
  const download = find('#download');
  const message = find('.player-message');
  const pause = find('#pause');
  const showStates = find('#show-states');
  const statesTab = find('#states-tab');
  const statesHint = find('#states-hint');
  const pauseMenu = find('.pause-menu');
  const resume = find('#resume');
  const listen = (target, type, fn) => target.addEventListener(type,fn,{signal});
  let emulator, animation, last, audio, output;
  let paused = false, panel = null, fits = true;

  root.setAttribute('aria-label',game.title + ' player');
  const sectionName = game.card.closest('#experiments') ? 'Experiments' : 'Games';
  const back = find('#leave-game');
  back.querySelector('span').textContent = sectionName;
  back.title = 'Back to ' + sectionName.toLowerCase();
  back.setAttribute('aria-label',back.title);
  lcd.setAttribute('aria-label',game.title + ' game screen');
  download.href = game.rom;
  download.title = 'Download ' + game.title + ' ROM';
  download.setAttribute('aria-label',download.title);
  const itch = find('#game-itch');
  itch.hidden = !game.itch;
  if (game.itch) itch.href = game.itch;
  else itch.removeAttribute('href');
  // A monochrome cartridge can start in either shell shown in the gallery.
  const machine = game.artwork.parentElement;
  const defaultDevice = game.type === 'classic' && game.device === 'color' ? 'color' : game.type;
  const options = displayOptions(root,fit,signal);
  setupFullscreen(find('#fullscreen'),signal);
  const modelForGame = () => game.type === 'classic' ? options.settings.model || defaultDevice : game.type;
  root.dataset.device = modelForGame();
  // The plastic follows the gallery device, independently of the LCD palette.
  const model = getComputedStyle(machine);
  root.style.setProperty('--shell',game.shell || model.color);
  message.hidden = true;
  pauseMenu.hidden = true;
  lcd.classList.add('starting');

  const playing = () => emulator && fits && !paused && !panel && !document.hidden && !signal.aborted;
  const input = inputs(root,signal,options.mobile,playing,(active,previous) => {
    if (!emulator) return;
    if (active.size) states.input();
    for (const key of previous) if (!active.has(key)) emulator.key(key,false);
    for (const key of active) if (!previous.has(key)) emulator.key(key,true);
  });
  root.showModal();
  document.documentElement.classList.add('playing');
  const stage = find('.play-space');
  const device = find('.handheld');
  const rotate = find('#rotate');
  const advance = game.type === 'advance';
  const [nativeWidth,nativeHeight] = advance ? [240,160] : [160,144];
  const housing = find('.housing');
  const upright = advance ? 'fold' : 'portrait';
  const horizontal = advance ? 'wide' : 'landscape';
  for (const element of root.querySelectorAll('.advance-only')) element.hidden = !advance;
  const scale = screenScale(nativeWidth,nativeHeight,fit,options,signal);
  const video = screen(lcd,game.type,signal);
  const switchDevice = find('#switch-device');
  switchDevice.hidden = game.type !== 'classic';
  function setDevice(type) {
    root.dataset.device = type;
    const classic = type === 'classic';
    switchDevice.querySelector('use').setAttribute('href','/site-previews/pr-4/assets/icons.svg#switch-' + (classic ? 'color' : 'classic'));
    switchDevice.querySelector('span').textContent = classic ? 'Switch to Game Boy Color' : 'Switch to Game Boy Classic';
    video.setDevice(type);
  }
  if (!switchDevice.hidden) {
    setDevice(root.dataset.device);
    listen(switchDevice,'click',() => options.set('model',root.dataset.device === 'classic' ? 'color' : 'classic'));
  }
  const portrait = () => stage.clientHeight >= stage.clientWidth;
  function fit() {
    // A save preview always maps one game pixel to one display pixel,
    // independently of the scale chosen for live play.
    root.style.setProperty('--save-width',nativeWidth / devicePixelRatio + 'px');
    root.style.setProperty('--save-height',nativeHeight / devicePixelRatio + 'px');
    if (root.dataset.device !== modelForGame()) setDevice(modelForGame());
    const width = stage.clientWidth, height = stage.clientHeight;
    const tall = options.mobile ? portrait() : advance ? width < height && width < 760
      : height >= 920 || width < (height < 500 ? height : height * 1.2);
    const previous = device.dataset.layout;
    const layouts = tall ? [upright,horizontal] : [horizontal,upright];
    const orientation = options.settings.orientation;
    const preferred = orientation ? (orientation === 'portrait' ? upright : horizontal)
      : options.mobile ? layouts[0] : null;
    const size = scale.fit(housing,layouts,preferred);
    video.resize(size,options.useShader(size.enoughPixels));
    if (fits !== size.fits) {
      fits = size.fits;
      if (emulator) update();
      if (fits && !panel) (paused ? resume : lcd).focus({preventScroll:true});
    }
    if (previous !== size.layout && panel && !find('#controls').hidden) input.report();
    availability(rotate,size.canRotate ? '' : options.hidden()
      ? 'Turn on Show device to rotate it.'
      : 'Enlarge the window or turn off integer scaling to fit the other orientation.');
    const next = size.layout === upright ? 'landscape' : 'portrait';
    rotate.querySelector('.rotate-label').textContent = 'Rotate to ' + next;
  }
  fit();
  const size = new ResizeObserver(fit);
  size.observe(stage);
  signal.addEventListener('abort', () => size.disconnect(), {once:true});
  listen(rotate,'click',() => {
    const vertical = device.dataset.layout !== upright;
    const followScreen = options.mobile && vertical === portrait();
    options.set('orientation',followScreen ? null : vertical ? 'portrait' : 'landscape');
  });
  const transition = zoom(game,false);
  transition?.finished.then(() => transition.cancel(),()=>{});
  lcd.focus({preventScroll:true});

  const states = saveStates(root,game,video,signal,warn);
  applyTheme(game,video);
  function notice(text) {
    message.hidden = false;
    message.textContent = text;
  }
  function saveAvailability(reason) {
    statesTab.disabled = showStates.disabled = !!reason;
    showStates.title = reason || 'Save states';
    statesHint.hidden = !reason;
    statesHint.textContent = reason;
  }
  function ready() {
    lcd.classList.remove('starting');
    pause.disabled = false;
    pause.title = 'Pause';
    saveAvailability(emulator.revision ? '' : 'The emulator couldn’t create a save state for this game.');
  }
  function tick(now) {
    // Keep reading a connected pad while the emulation is paused, including
    // at the startup save prompt. A menu action can reschedule this frame.
    animation = requestAnimationFrame(tick);
    if (!input.poll()) return;
    const ms = now - last;
    const pixels = emulator.step(ms);
    if (pixels) {
      video.draw(pixels);
      if (pause.disabled) ready();
    }
    states.frame(ms);
    last = now;
  }
  function soundState() {
    if (!audio) return;
    if (paused || panel || !fits) audio.suspend().catch(()=>{});
    else unlock();
  }
  function unlock() {
    if (navigator.userActivation?.hasBeenActive === false) return;
    if (audio?.state === 'suspended' && fits && !paused && !panel) {
      audio.resume().catch(()=>{});
    }
  }
  function schedule() {
    cancelAnimationFrame(animation);
    if (!document.hidden && (playing() || input.connected())) animation = requestAnimationFrame(tick);
  }
  function update() {
    input.release();
    soundState();
    icon(pause,paused ? 'play' : 'pause',paused ? 'Resume' : 'Pause');
    if (pause.disabled) pause.title = 'Pause is available when the game starts.';
    pauseMenu.hidden = !paused || !!panel;
    if (playing()) last = performance.now();
    else emulator?.flush();
    schedule();
  }
  function toggle() {
    paused = !paused;
    if (paused) states.autosave();
    update();
    (paused ? resume : lcd).focus();
  }
  listen(pause,'click',toggle);
  listen(resume,'click',toggle);
  listen(window,'gamepadconnected',schedule);
  listen(window,'gamepaddisconnected',schedule);
  listen(stage,'click',event => {
    if (!pauseMenu.hidden && !pauseMenu.contains(event.target)) toggle();
  });
  listen(find('#leave-game'),'click',leave);
  listen(root,'cancel',event => {
    if (event.target !== root) return;
    event.preventDefault();
    leave();
  });
  listen(root,'keydown',event => {
    if (panel || event.target.closest('dialog') !== root || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key === 'Escape' || event.code === 'KeyO') {
      event.preventDefault();
      if (!event.repeat) find('#show-display').click();
      return;
    }
    if (event.repeat) return;
    if (event.code === 'KeyP') pause.click();
    if (event.code === 'KeyM') sound.toggleMute();
  });
  function openPanel(dialog) {
    panel = dialog;
    update();
  }
  function closePanel(dialog) {
    if (panel !== dialog) return; // The startup save picker handles its own dismissal.
    panel = null;
    if (dialog.returnValue === 'loaded') paused = false;
    if (dialog.returnValue === 'restart') start(true);
    else update();
    if (fits) (paused ? resume : lcd).focus({preventScroll:true});
    else find('#show-display').focus({preventScroll:true});
  }
  playerMenu(root,{
    signal, open:openPanel, close:closePanel,
    enter(id) {
      if (id === 'states') states.open();
      if (id === 'controls') input.report();
      if (id === 'guide') loadGuide(game.instructions,signal);
    },
    leave(id) {
      if (id === 'states') states.clear();
      if (id === 'controls') input.clearPreview();
    }
  });
  const confirmation = find('#confirm-restart');
  dismissOutside(confirmation,signal);
  listen(restart,'click',() => {
    openPanel(confirmation);
    confirmation.returnValue = '';
    confirmation.showModal();
  });
  listen(confirmation,'close',() => closePanel(confirmation));
  listen(document,'visibilitychange',() => {
    if (document.hidden && emulator && !paused) {
      states.autosave();
      paused = true;
    }
    update();
  });
  listen(window,'pagehide',() => {
    states.autosave();
    emulator?.flush();
  });

  // Unlock audio inside the original click. A deep link may need a gesture.
  try {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    output = sound.connect(audio);
  } catch { /* Keep playing without audio. */ }
  find('#audio-tab').hidden = find('#show-audio').hidden = !output;
  listen(root,'pointerdown',unlock);
  listen(root,'keydown',unlock);
  let loading, warning;
  function warn(text) {
    notice(text);
    clearTimeout(warning);
    warning = setTimeout(() => {
      warning = null;
      message.hidden = true;
    },4000);
  }
  async function start(restarting = false) {
    pause.disabled = true;
    saveAvailability('Save states are available once the game starts.');
    input.release();
    states.stop();
    emulator?.destroy();
    emulator = null;
    paused = false;
    update();
    lcd.classList.add('starting');
    message.hidden = true;
    loading = setTimeout(()=>notice('Loading cartridge…'),600);
    try {
      const machine = await boot(game,output,signal,warn);
      if (!machine || signal.aborted) return;
      clearTimeout(loading);
      if (!warning) message.hidden = true;
      video.setNativeColor(machine.nativeColor);
      const choice = await states.start(machine,restarting);
      if (signal.aborted) {
        machine.destroy();
        return;
      }
      emulator = machine;
      if (choice === 'continue') ready();
      update();
    } catch (error) {
      if (signal.aborted) return;
      console.error(error);
      pause.disabled = false;
      pause.title = 'Pause';
      saveAvailability('Save states are unavailable because the cartridge didn’t load.');
      notice('Could not load the cartridge. Pause and choose Restart to retry.');
    } finally {
      clearTimeout(loading);
    }
  }
  start();

  return async function close() {
    states.stop();
    session.abort();
    clearTimeout(loading);
    clearTimeout(warning);
    cancelAnimationFrame(animation);
    panel?.close();
    emulator?.destroy();
    audio?.close().catch(()=>{});
    emulator = null;
    input.release();
    transition?.cancel();
    const reverse = zoom(game,true);
    await reverse?.finished.catch(()=>{});
    reverse?.cancel();
    root.close();
    root.style.removeProperty('--shell');
    for (const name of palette) root.style.removeProperty('--' + name);
    find('.instructions').replaceChildren();
    find('.instructions').removeAttribute('aria-busy');
    document.documentElement.classList.remove('playing');
    game.card.focus({preventScroll:true});
  };
}

export function connectPlayer(library) {
  if (!root.showModal) {
    for (const game of library.values()) game.card.href = game.itch || game.rom;
    return;
  }
  let current, close, closing;
  function leave() {
    if (history.state?.cartridge) history.back();
    else {
      const section = current.card.closest('section');
      history.replaceState(null,'','#' + section.id);
      route();
      section.scrollIntoView();
    }
  }
  async function route() {
    if (closing || current?.card.hash === location.hash) return;
    if (close) {
      closing = close();
      current = null;
      close = null;
      await closing;
      closing = null;
    }
    current = library.get(location.hash.split('#play/')[1]);
    if (current) close = launch(current,leave);
  }
  // The gallery cancels clicks after a drag before they bubble here.
  document.addEventListener('click',event => {
    const card = event.target.closest('[data-cartridge]');
    if (!card || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    if (root.open) return;
    history.pushState({cartridge:card.dataset.cartridge},'',card.hash);
    route();
  });
  window.addEventListener('hashchange',route);
  route();
}
