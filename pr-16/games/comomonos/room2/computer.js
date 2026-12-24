import * as THREE from 'three';
import { createDisk } from './disk.js';
import { retro } from './retro.js';
import { runShell } from './shell.js';
import { createTerminal, rowsFor } from './terminal.js';

/* The PC on the desk. It has the shape of a console from consoles.js, so main.js can open it in the same way.
   `desk` comes from createDesk(), `scale` is the size of a console pixel in the world. */
export function createComputer(desk, scale, beep, announce) {
  const {width, height, position} = desk.glass, aspect = width/height;
  const columns = innerWidth < innerHeight ? 40 : 80; // An upright phone has no room for 80.
  const canvas = Object.assign(document.createElement('canvas'),{aspect});
  const terminal = createTerminal({columns, rows:rowsFor(columns,aspect), canvas, beep});
  let map = null;
  const material = retro({color:'#000000', map:new THREE.CanvasTexture(document.createElement('canvas')), light:'none', warp:false, fogged:false});
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(width,height),material);
  glass.position.copy(position);
  glass.visible = false;
  desk.group.add(glass);
  const lights = desk.lights;
  const body = new THREE.Group();
  body.position.copy(position);
  desk.group.add(body);

  // A hidden field collects the letters, so that the keyboard of a phone and pasted text work.
  const field = document.querySelector('#keys');
  let before = '';
  const reset = () => { field.value = before = ' '; field.setSelectionRange(1,1); };
  field.addEventListener('input',event => {
    const now = field.value;
    let same = 0;
    while (same < before.length && before[same] === now[same]) same++;
    for (let i=same; i<before.length; i++) terminal.key('Backspace');
    terminal.insert(now.slice(same));
    before = now;
    if (!event.isComposing) reset();
  });
  field.addEventListener('compositionend',reset);
  field.addEventListener('keydown',event => {
    const {key} = event;
    if (event.ctrlKey && key.toLowerCase() === 'c' && field.selectionStart === field.selectionEnd) terminal.key('Break');
    else if (key === 'F6' || (event.ctrlKey && key.toLowerCase() === 'z')) terminal.insert('^Z');
    else if (event.ctrlKey || event.altKey || event.metaKey) return;
    else if (['Enter','Backspace','Delete','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(key)) terminal.key(key);
    else return;
    event.preventDefault();
  });
  field.addEventListener('blur',() => { if (item.open) setTimeout(() => { if (item.open && document.hasFocus() && document.activeElement === document.body) field.focus({preventScroll:true}); }); });

  let on = false, halted = true, disk;
  const item = {
    group:desk.group, body, game:{title:'the PC'}, buttons:{}, width:width/scale, height:height/scale, open:false, terminal,
    screen:[0,0,width/scale,height/scale], touch:[0,0,width/scale,height/scale],
    toLocal:(x, y) => new THREE.Vector3(x*scale-width/2,height/2-y*scale,0),
    press() {},
    get disk() { return disk; },
    focus() { field.focus({preventScroll:true}); },
    sit() {
      item.open = true;
      terminal.awake = true;
      reset();
      field.focus({preventScroll:true});
      if (!halted) return;
      // A halted PC starts again when the player comes back to it.
      on = true;
      halted = false;
      glass.visible = lights.visible = true;
      disk ||= createDisk(readStorage(),new URLSearchParams(location.search).get('disk') === 'new');
      terminal.clear();
      runShell(terminal,disk).then(() => { halted = true; },error => console.error(error));
    },
    stand() {
      item.open = false;
      terminal.awake = false;
      field.blur();
    },
    update(time) {
      if (!on || !terminal.draw(!item.open || time % 1.06 < .53)) return;
      if (!map || map.image.width !== canvas.width) {
        map?.dispose();
        map = new THREE.CanvasTexture(canvas);
        map.colorSpace = THREE.SRGBColorSpace;
        material.image.value = map;
        material.base.set('#ffffff');
      }
      map.needsUpdate = true;
      const text = terminal.takeLog().trim();
      if (text && item.open) announce(text);
    }
  };
  return item;
}
function readStorage() { try { return localStorage; } catch { return null; } }
