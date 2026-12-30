import { readPreference, writePreference } from './panels.js';

// A narrow desktop window can be portrait too. Use the platform and primary
// pointing device to choose defaults, then the actual player size for layout.
export function isMobile(device, touchFirst) {
  return device.userAgentData?.mobile || device.userAgentData?.platform === 'Android' ||
    /Android|iPhone|iPad|iPod/.test(device.userAgent) ||
    (device.platform === 'MacIntel' && device.maxTouchPoints > 1) || touchFirst;
}

// Keep the reason readable without hovering or focusing a disabled control.
export function availability(button, reason) {
  const hint = button.querySelector('small');
  button.disabled = !!reason;
  hint.hidden = !reason;
  hint.textContent = reason;
}

// A modal dialog can't itself enter fullscreen. Keep the player and its
// nested dialogs together by requesting fullscreen on the document root.
export function setupFullscreen(button, signal) {
  const page = document.documentElement;
  const hint = button.querySelector('small');
  let owned = false;
  function sync() {
    const active = document.fullscreenElement === page;
    if (!active) owned = false;
    button.setAttribute('aria-checked',active);
    const supported = document.fullscreenEnabled && page.requestFullscreen;
    availability(button,active || supported ? '' : 'This browser or page doesn’t allow fullscreen.');
  }
  sync();
  document.addEventListener('fullscreenchange',sync,{signal});
  button.addEventListener('click',async event => {
    try {
      if (document.fullscreenElement === page) await document.exitFullscreen();
      else {
        await page.requestFullscreen();
        owned = true;
        if (signal.aborted) exit();
      }
    } catch {
      if (signal.aborted) return;
      sync();
      hint.textContent = event.isTrusted ? 'The browser blocked fullscreen. Check site permissions.'
        : 'Your browser needs a click, tap or Enter to start fullscreen.';
      hint.hidden = false;
    }
  },{signal});
  function exit() {
    if (owned && document.fullscreenElement === page) document.exitFullscreen().catch(() => {});
  }
  signal.addEventListener('abort',exit,{once:true});
}

export function displayOptions(player, refresh, signal) {
  const mobile = isMobile(navigator,matchMedia('(pointer: coarse) and (hover: none)').matches);
  const shader = player.querySelector('#lcd-shader, #crt-filter');
  const crt = shader.id === 'crt-filter';
  const defaults = {device:mobile && !crt,integer:!mobile,shader:!crt,orientation:null,model:null};
  const key = 'player/display';
  const settings = {...defaults};
  let overrides = {};
  const saved = readPreference(key);
  for (const name of ['device','integer','shader']) {
    if (typeof saved?.[name] === 'boolean') overrides[name] = saved[name];
  }
  if (['portrait','landscape'].includes(saved?.orientation)) overrides.orientation = saved.orientation;
  if (['classic','color'].includes(saved?.model)) overrides.model = saved.model;
  Object.assign(settings,overrides);

  const device = player.querySelector('#toggle-device');
  const integer = player.querySelector('#integer-scaling');
  const hidden = () => player.classList.contains('screen-only');
  // Fullscreen can hide the monitor temporarily without saving a preference.
  function setHidden(value) {
    player.classList.toggle('screen-only',value);
    device.setAttribute('aria-checked',!value);
  }
  function apply() {
    setHidden(!settings.device);
    integer.setAttribute('aria-checked',settings.integer);
  }
  apply();

  function set(name,value) {
    if (settings[name] === value && name !== 'device') return;
    settings[name] = value;
    if (value === null) delete overrides[name];
    else overrides[name] = value;
    writePreference(key,overrides);
    if (name === 'device') setHidden(!value);
    integer.setAttribute('aria-checked',settings.integer);
    refresh();
  }
  device.addEventListener('click',() => set('device',hidden()),{signal});
  integer.addEventListener('click',() => set('integer',!settings.integer),{signal});
  shader.addEventListener('click',() => set('shader',!settings.shader),{signal});
  player.querySelector('#reset-display').addEventListener('click',() => {
    overrides = {};
    Object.assign(settings,defaults);
    writePreference(key,null);
    apply();
    refresh();
  },{signal});

  // Both RGB masks need three physical samples per game pixel. Leave the
  // stored preference alone when a resize temporarily removes that space.
  function useShader(enoughPixels, unavailable = '') {
    availability(shader,unavailable || (enoughPixels ? '' : 'Needs at least 3× scale'));
    const enabled = !shader.disabled && settings.shader;
    shader.setAttribute('aria-checked',enabled);
    return enabled;
  }
  return {mobile,settings,set,hidden,setHidden,useShader};
}
