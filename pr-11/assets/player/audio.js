import { readPreference, writePreference } from './panels.js';

// Both players deliver a stereo mix. Keep the last audible level when muted.
export function audioControls(player, signal) {
  const preference = 'player/audio';
  const button = player.querySelector('#show-audio');
  const icons = player.querySelectorAll('#show-audio use, #audio-tab use, .volume-row use');
  const slider = player.querySelector('#volume');
  const value = player.querySelector('#audio output');
  const mute = player.querySelector('#mute');
  const saved = readPreference(preference);
  let muted = saved?.muted === true;
  let volume = Number.isInteger(saved?.volume) && saved.volume > 0 && saved.volume <= 100 ? saved.volume : 100;
  let output;

  function update() {
    const level = muted ? 0 : volume;
    const icon = muted ? 'mute' : level <= 33 ? 'sound-low' : level <= 66 ? 'sound-medium' : 'sound';
    mute.setAttribute('aria-checked',muted);
    button.title = muted ? 'Audio (muted)' : 'Audio (' + level + '%)';
    button.setAttribute('aria-label',button.title);
    for (const use of icons) use.setAttribute('href','/site-previews/pr-11/assets/icons.svg#' + icon);
    slider.value = level;
    value.textContent = level + '%';
    slider.setAttribute('aria-valuetext',value.textContent);
    slider.style.setProperty('--level',value.textContent);
    if (output) {
      const {gain,context} = output;
      // Smooth live mute changes. Apply menu changes before playback resumes.
      if (context.state === 'running') gain.setTargetAtTime(level / 100,context.currentTime,.008);
      else {
        gain.cancelScheduledValues(0);
        gain.value = level / 100;
      }
    }
  }
  function save() {
    writePreference(preference,{muted,volume});
  }
  function toggleMute() {
    muted = !muted;
    update();
    save();
  }
  mute.addEventListener('click',toggleMute,{signal});
  slider.addEventListener('input',() => {
    muted = slider.valueAsNumber === 0;
    if (!muted) volume = slider.valueAsNumber;
    update();
  },{signal});
  slider.addEventListener('change',save,{signal});
  update();

  function connect(context) {
    output?.disconnect();
    output = context.createGain();
    output.gain.value = muted ? 0 : volume / 100;
    output.connect(context.destination);
    return output;
  }
  return {connect,toggleMute};
}
