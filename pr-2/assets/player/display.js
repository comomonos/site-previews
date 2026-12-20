import { readPreference, writePreference } from './panels.js';

// A narrow desktop window can be portrait too. Use the platform and primary
// pointing device to choose defaults, then the actual player size for layout.
export function isMobile(device, touchFirst) {
  return device.userAgentData?.mobile || device.userAgentData?.platform === 'Android' ||
    /Android|iPhone|iPad|iPod/.test(device.userAgent) ||
    (device.platform === 'MacIntel' && device.maxTouchPoints > 1) || touchFirst;
}

export function displayOptions(player, refresh, signal) {
  const mobile = isMobile(navigator,matchMedia('(pointer: coarse) and (hover: none)').matches);
  const defaults = {device:mobile,integer:!mobile,shader:true,orientation:null,model:null};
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
  const shader = player.querySelector('#lcd-shader, #crt-filter');
  const hint = shader.querySelector('small');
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
  function useShader(enoughPixels, supported = true) {
    shader.disabled = !enoughPixels || !supported;
    const enabled = !shader.disabled && settings.shader;
    shader.setAttribute('aria-checked',enabled);
    hint.hidden = enoughPixels || !supported;
    return enabled;
  }
  return {mobile,settings,set,hidden,setHidden,useShader};
}
