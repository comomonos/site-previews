import * as THREE from 'three';
import { boot } from '/site-previews/pr-20/assets/player/emulator.js';
import { readPreference } from '/site-previews/pr-20/assets/player/panels.js';
import { SCALE, createConsole, listGames } from './consoles.js';
import { createCourier } from './courier.js';
import { createInput } from './input.js';
import { createComputer } from './computer.js';
import { lines } from './lines.js';
import { aimThroughGlass, createPicture, crisp, fade, pc } from './retro.js';
import { createRoom } from './room.js';
import { createTreehouse } from './treehouse.js';
import { createLibrary, playAdventure } from './library.js';
import { createSound } from './sound.js';
import { createSpeech, createChatter } from './speech.js';

const FOV = 45;
const SPEED = 92;     // units per second
const RADIUS = 10;    // of the courier
const REACH = 80;     // distance at which a key press uses a thing

const view = document.querySelector('#view');
const back = document.querySelector('#back');
const status = document.querySelector('#status');
const things = document.querySelector('#things');
const floor = document.querySelector('#floor');
const shortcuts = document.querySelector('#shortcuts');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const coarse = matchMedia('(pointer: coarse)');

export async function start(dos) {
  const sound = createSound();
  let audio, gain;
  // Capture the gesture even when the DOS loading screen consumes it.
  for (const type of ['pointerdown','pointerup','keydown']) addEventListener(type,() => {
    if (audio?.state !== 'running') wakeAudio();
  },true);
  const options = new URLSearchParams(location.search);
  // Firefox 155 can crash as a whole in its WebGPU code: "Cannot get non-existent resource QueueId". A page cannot catch
  // that. WebGL 2 draws the same picture.
  const unsafe = /Firefox\//.test(navigator.userAgent) && !options.has('webgpu');
  const renderer = new THREE.WebGPURenderer({canvas:view, antialias:false, forceWebGL:unsafe || options.has('webgl')});
  await renderer.init();

  const games = await listGames();
  const basement = games.filter(game => game.section === 'experiments');
  // Number the devices on each floor independently, including the colors mixed by the flask.
  async function devices(entries) {
    const results = await Promise.allSettled(entries.map(async (game,i) => {
      const item = await createConsole(game,i);
      dos.report((game.rom?.split('/').pop() || game.slug).toUpperCase(),'OK');
      return item;
    }));
    return results.filter(result => {
      if (result.status === 'rejected') console.error(result.reason);
      return result.status === 'fulfilled';
    }).map(result => result.value);
  }
  const [lab, courier, releases, experiments] = await Promise.all([
    createRoom(basement.length,SCALE), createCourier(), devices(games.filter(game => game.section === 'games')), devices(basement)
  ]);
  await document.fonts.load('18.67px Jersey');
  const caption = document.querySelector('#caption');
  const speech = createSpeech(text => {
    caption.textContent = text;
    if (room === treehouse && !active) back.setAttribute('aria-label',speakerShot() ? 'Back to the treehouse' : 'Back to the website');
  },sound);
  /* Each list plays in order. The last remark about a thing has to be a while ago. */
  const said = new Map();
  let hush = 0; // The boss gets a remark before everything else.
  function remark(key, list, pause = 40) {
    const past = said.get(key) || {count:0, time:-Infinity};
    if (speech.busy || active || intro || leaving || dos.open || (key !== 'boss' && clock.time < hush) || clock.time-past.time < pause) return;
    said.set(key,{count:past.count+1, time:clock.time});
    speech.play([list[past.count % list.length]]);
  }
  const camera = new THREE.PerspectiveCamera(FOV,1,1,1400);
  const input = createInput();
  const position = courier.model.position;
  const treehouse = await createTreehouse(releases.length);
  const deckTalk = createChatter(lines.workshop), monitorTalk = createChatter(lines.upstairs);
  const shadow = lab.shadow(courier.model,17);
  let room, bounds, interactive;
  for (const place of [lab,treehouse]) place.things = [];

  /* `spot` is the place on the floor where the courier stands to use the thing. */
  function addThing(place, label, spot, size, center, turn, use, bounce) {
    const hit = new THREE.Mesh(new THREE.BoxGeometry(...size));
    hit.position.copy(center);
    hit.rotation.y = turn;
    hit.visible = false; // The raycaster still finds the box.
    place.scene.add(hit);
    const button = document.createElement('button');
    const thing = {spot, hit, use, bounce, rest:bounce?.position.y, button};
    hit.userData.thing = thing;
    place.things.push(thing);
    button.type = 'button';
    button.textContent = label;
    button.onclick = () => { if (!active && !leaving) use(); };
    button.onfocus = () => { focused = thing; };
    button.onblur = () => { focused = null; };
    return thing;
  }
  let focused = null, hovered = null;

  function exhibit(place, item, i) {
    const slot = place.slot(i), {game} = item;
    const w = item.width*SCALE, h = item.height*SCALE;
    const y = place.plinth(slot,w+6);
    item.group.position.set(slot.x,y,slot.z);
    item.group.rotation.y = slot.turn;
    item.body.position.z = 6;
    item.body.rotation.x = -.05;
    place.scene.add(item.group);
    item.group.updateMatrixWorld(true);
    const forward = new THREE.Vector3(Math.sin(slot.turn),0,Math.cos(slot.turn));
    const center = new THREE.Vector3(slot.x,y+h/2,slot.z).addScaledVector(forward,6);
    place.wallGlow(slot,item.glow,center.y);
    const label = 'Play ' + game.title + (game.warning ? ' (' + game.warning + ')' : '');
    addThing(place,label,new THREE.Vector3(slot.x,0,slot.z).addScaledVector(forward,64),
      [w,h,20],center,slot.turn,() => open(item),item.body).item = item;
  }
  experiments.forEach((item,i) => exhibit(lab,item,i));
  releases.forEach((item,i) => exhibit(treehouse,item,i));
  addThing(lab,'Mix the colors',new THREE.Vector3(lab.table.x-30,0,lab.table.z-22),[34,56,34],
    new THREE.Vector3(lab.table.x,28,lab.table.z),0,mix,lab.flask);
  {
    const {x, y, z} = lab.watch.monitor.position;
    addThing(lab,'Watch the camera',new THREE.Vector3(x-42,0,z-24),[48,40,34],new THREE.Vector3(x,y+19,z-2),0,() => open(lab.watch)).item = lab.watch;
  }
  addThing(lab,'Switch the lights',new THREE.Vector3(lab.lever.x,0,lab.lever.z-32),[24,34,14],lab.lever,0,() => sound.play('click',lab.switchLamps()));
  const terminal = document.querySelector('#terminal');
  const computer = createComputer(lab.desk,SCALE,(...options) => sound.play('beep',...options),text => { terminal.textContent = text; });
  {
    const {x, y, z} = computer.body.getWorldPosition(new THREE.Vector3());
    addThing(lab,'Use the PC',new THREE.Vector3(x,0,z-34),[62,50,34],new THREE.Vector3(x,y,z+12),0,() => open(computer)).item = computer;
  }
  const ladder = addThing(lab,'Climb up to the treehouse',new THREE.Vector3(lab.ladder.x+16,0,lab.ladder.z),[24,lab.bounds.height,30],
    new THREE.Vector3(lab.ladder.x,lab.bounds.height/2,lab.ladder.z),0,changeFloor);
  ladder.reach = 24;
  for (const {name,model} of treehouse.monkeys) {
    const {x,y,z} = model.position;
    const spot = new THREE.Vector3(x,0,z+34);
    addThing(treehouse,'Listen to ' + name[0].toUpperCase()+name.slice(1),spot,[42,64,32],new THREE.Vector3(x,y+32,z),0,() => {
      if (intro || speakerShot()) return;
      walk = hovered = null;
      view.style.cursor = '';
      const scene = lines.workshop.find(scene => scene[0].who === name);
      deckTalk.heard(scene);
      speech.play(scene,{closeUp:true});
    }).reach = 42;
  }
  const speakerShot = () => !speech.ambient && room.portraits?.[speech.view];
  const hatch = treehouse.ladder;
  addThing(treehouse,'Climb down to Room 2',new THREE.Vector3(hatch.x,0,hatch.z+44),[62,44,56],
    new THREE.Vector3(hatch.x,22,hatch.z),0,changeFloor).reach = 45;
  // The courier needs one pass through bakeLight for the PSX triangle depths before changing scenes.
  lab.scene.add(courier.model);
  lab.bake();
  treehouse.bake();

  async function mix() {
    sound.play('mix');
    const colors = experiments.map(item => item.color);
    await Promise.all(experiments.map((item,i) => item.setColor(colors[(i+1) % colors.length])));
    remark('flask',lines.flask,12);
  }

  // Emulator. The last cartridge stays in memory, paused, until another cartridge starts.
  let machine, loaded, active, request = 0, abort, adventure;
  function wakeAudio() {
    if (!window.AudioContext) return;
    if (!audio) {
      audio = new AudioContext();
      gain = audio.createGain();
      gain.connect(audio.destination);
      sound.connect(audio,gain);
    }
    const saved = readPreference('player/audio');
    gain.gain.value = saved?.muted ? 0 : (saved?.volume ?? 100)/100;
    audio.resume().catch(() => {});
  }
  function open(item, fromList = false) {
    if (active || leaving) return;
    const {game} = item;
    const isAdventure = game.url && new URL(game.url,location.href).href === new URL('../',location.href).href;
    if (!item.sit && !item.playable && !isAdventure) {
      location.assign(game.url || game.itch);
      return;
    }
    speech.stop();
    caught = false;
    skipIntro();
    wakeAudio();
    sound.play('open');
    sound.quiet(true);
    resetInput();
    active = item;
    things.inert = shortcuts.hidden = true;
    if (item === lab.watch) monitorTalk.reset(.5);
    armed = false;
    const spot = interactive.find(thing => thing.item === item).spot;
    if (fromList) {
      // Start the zoom on the correct side of the room even if the player was on another floor.
      walk = shot = null;
      position.copy(spot);
      facing = item.group.rotation.y+Math.PI;
      cutToRoom();
    } else walk = {to:spot, stuck:0};
    back.setAttribute('aria-label',room === lab ? 'Back to Room 2' : 'Back to the treehouse');
    status.textContent = '';
    if (item.sit) return item.sit();
    if (isAdventure) {
      adventure = playAdventure(game,close);
      return;
    }
    if (loaded === item) return;
    machine?.destroy();
    loaded?.showCover();
    machine = loaded = null;
    abort?.abort();
    abort = new AbortController();
    const id = ++request;
    const loading = 'Loading ' + game.title + '…';
    status.textContent = loading;
    boot({slug:game.slug, rom:'/site-previews/pr-20/games/' + game.slug + '/' + game.rom},gain,abort.signal,
      message => { status.textContent = message; }).then(cartridge => {
      if (!cartridge) return;
      if (id !== request) return cartridge.destroy();
      if (status.textContent === loading) status.textContent = '';
      machine = cartridge;
      loaded = item;
    }).catch(error => {
      if (error.name === 'AbortError') return;
      console.error(error);
      close();
      status.textContent = 'Could not load ' + game.title + '.';
    });
  }
  // The format scene can start at the volume label prompt and continue as the player steps away.
  let caught = false;
  function confess() {
    if (caught || !computer.disk.formatted || computer.disk.told) return;
    speech.play(lines.formatted);
    caught = true;
  }
  function close() {
    if (!active) return;
    left = loaded === active || !!adventure;
    if (adventure) {
      adventure.remove();
      adventure = null;
      wakeAudio();
    }
    things.inert = shortcuts.hidden = false;
    active.press(new Set());
    active.stand?.();
    if (active === computer) confess();
    if (active === lab.watch) speech.stop();
    machine?.flush();
    if (active.playable && loaded !== active) {
      abort?.abort();
      request++;
    }
    active = null;
    walk = null;
    input.clear();
    armed = false;
    status.textContent = '';
    back.setAttribute('aria-label','Back to the website');
    sound.play('close');
    sound.quiet(false);
  }
  addEventListener('pagehide',() => machine?.flush());
  document.addEventListener('visibilitychange',() => {
    if (document.hidden) {
      machine?.flush();
      audio?.suspend().catch(() => {});
    } else if (audio) wakeAudio();
  });
  back.addEventListener('click',event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (speakerShot()) {
      event.preventDefault();
      speech.stop();
      return;
    }
    if (!active) {
      try { sessionStorage.setItem('room2/left','1'); } catch { /* Leave without the zoom. */ }
      return;
    }
    event.preventDefault();
    close();
    back.blur();
  });

  // Walking
  let heading = null, walk = null, facing = 0, yaw = 0, pitch = .3, reach = 150;
  const free = (x, z) => Math.abs(x) < bounds.x-RADIUS && z > bounds.back+RADIUS && z < bounds.z-RADIUS &&
    !room.colliders.some(([x0,z0,x1,z1]) => x > x0-RADIUS && x < x1+RADIUS && z > z0-RADIUS && z < z1+RADIUS);
  function step(direction, dt) {
    const {x, z} = position, dx = direction.x*SPEED*dt, dz = direction.z*SPEED*dt;
    if (free(x+dx,z)) position.x += dx;
    if (free(position.x,z+dz)) position.z += dz;
    const moved = Math.hypot(position.x-x,position.z-z);
    // Test the actual stride, including sliding around a corner, between footfalls.
    if (moved && room === treehouse && !active && !calm.matches &&
        room.kickLeaves(position,(position.x-x)/moved,(position.z-z)/moved,free)) {
      courier.kick();
      sound.play('rustle');
    }
    return moved;
  }
  /* The nearest place where the courier can stand */
  function spotNear({x, z}) {
    const wide = bounds.x-RADIUS-1, deep = bounds.z-RADIUS-1, {clamp} = THREE.MathUtils;
    for (let radius=0; radius<120; radius+=6) for (let i=0; i<(radius ? 16 : 1); i++) {
      const a = clamp(x+Math.cos(i*Math.PI/8)*radius,-wide,wide), b = clamp(z+Math.sin(i*Math.PI/8)*radius,bounds.back+RADIUS+1,deep);
      if (free(a,b)) return new THREE.Vector3(a,0,b);
    }
    return null;
  }
  function turn(to, dt) {
    const difference = Math.atan2(Math.sin(to-facing),Math.cos(to-facing));
    facing += difference*Math.min(1,dt*12);
  }

  let intro, leaving;
  function skipIntro() {
    if (!intro) return;
    intro = null;
    position.copy(interactive.at(-1).spot);
    walk = {to:room.entrance, stuck:0, face:room.facing};
  }
  function enter(place, climb = false) {
    // Only the first descent through the lab PC starts with a zoom. A floor change
    // or a visit to the troop must not interpolate from the previous device.
    if (room || place === treehouse) {
      last = active;
      travel = 1;
      blend = 0;
    }
    room = place;
    bounds = room.bounds;
    room.scene.add(courier.model,shadow);
    interactive = room.things;
    things.replaceChildren(...interactive.map(thing => thing.button));
    const upstairs = room === treehouse;
    sound.deck(upstairs);
    if (upstairs) deckTalk.reset(1.2);
    setResolution();
    document.documentElement.dataset.room = upstairs ? 'treehouse' : 'lab';
    things.setAttribute('aria-label',upstairs ? 'Treehouse' : 'Room 2');
    floor.querySelector('span').textContent = upstairs ? 'Room 2' : 'Treehouse';
    document.title = (upstairs ? 'Treehouse' : 'Room 2') + ' · Comomonos';
    history.replaceState(null,'',location.pathname+location.search+(upstairs ? '#treehouse' : ''));
    resetInput();
    speech.stop();
    back.setAttribute('aria-label','Back to the website');
    status.textContent = '';
    noticed?.button.classList.remove('target');
    shot = noticed = walk = leaving = null;
    caught = left = roaming = settled = false;
    shake = 0;
    intro = climb && !calm.matches ? {time:0} : null;
    if (intro) {
      position.copy(interactive.at(-1).spot);
      facing = upstairs ? Math.PI : -Math.PI/2;
    } else {
      position.copy(room.entrance);
      facing = room.facing;
    }
  }
  function resetInput() {
    document.activeElement?.blur();
    fingers.clear();
    input.clear();
    heading = focused = hovered = null;
    view.style.cursor = '';
  }
  function changeFloor(shortcut = false) {
    if (active) return;
    const destination = room === lab ? treehouse : lab;
    if (leaving || calm.matches) return enter(destination);
    if (shortcut) return enter(destination,true);
    speech.stop();
    caught = false;
    intro = null;
    position.y = 0;
    resetInput();
    leaving = {time:0};
    walk = {to:interactive.at(-1).spot, stuck:0};
  }
  floor.onclick = () => changeFloor(true);
  const library = createLibrary([releases,experiments],item => {
    const place = releases.includes(item) ? treehouse : lab;
    if (place !== room) enter(place);
    open(item,true);
  },() => {
    enter(treehouse);
    position.copy(treehouse.visit);
    facing = Math.PI;
  },sound);
  function showLibrary() {
    if (active || dos.open) return;
    if (room === treehouse) speech.stop();
    if (leaving) changeFloor();
    resetInput();
    library.show(room === treehouse);
  }
  document.querySelector('#games').onclick = showLibrary;
  addEventListener('hashchange',() => {
    if (active) close();
    enter(location.hash === '#treehouse' ? treehouse : lab);
  });
  function setStyle(psx) {
    pc.value = psx ? 0 : 1;
    document.documentElement.dataset.graphics = psx ? 'psx' : 'pc';
    lab.setStyle(psx);
    for (const item of [...experiments,...releases]) item.setStyle(psx);
    resize();
  }
  function toggleStyle() {
    if (!active && !leaving) setStyle(!!pc.value);
  }

  // Pointers: a tap uses a thing or walks, a drag turns the camera, and fingers press the buttons of an open console.
  const raycaster = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0,1,0),0);
  const fingers = new Map();
  function aim(event) {
    // The picture is always in the middle of the window.
    const point = new THREE.Vector2((event.clientX*2-innerWidth)/shown.width,(innerHeight-event.clientY*2)/shown.height);
    if (pixel === 0 && !aimThroughGlass(point)) return false;
    raycaster.setFromCamera(point,camera);
    return true;
  }
  function thingAtPointer() {
    return raycaster.intersectObjects(interactive.map(thing => thing.hit))[0]?.object.userData.thing;
  }
  function buttonsAt(event) {
    if (!aim(event)) return [];
    const {body, buttons, height, width} = active;
    const local = raycaster.ray.clone().applyMatrix4(body.matrixWorld.clone().invert());
    const point = local.intersectPlane(new THREE.Plane(new THREE.Vector3(0,0,1),0),new THREE.Vector3());
    if (!point) return [];
    const x = point.x+width/2, y = height-point.y;
    let best, distance = 9; // sprite pixels around a button that still count
    for (const [key,{rect:[left,top,w,h]}] of Object.entries(buttons)) {
      const gap = Math.max(left-x,x-left-w,top-y,y-top-h);
      if (gap < distance) { distance = gap; best = key; }
    }
    if (best !== 'pad') return best ? [best] : [];
    const [left,top,w,h] = buttons.pad.rect, dx = x-left-w/2, dy = y-top-h/2, size = Math.hypot(dx,dy), names = [];
    if (size < 2) return [];
    if (Math.abs(dx) > size*.4) names.push(dx < 0 ? 'left' : 'right');
    if (Math.abs(dy) > size*.4) names.push(dy < 0 ? 'up' : 'down');
    return names;
  }
  view.addEventListener('pointerdown',event => {
    if (event.button || !aim(event)) return;
    if (!active) status.textContent = '';
    hovered = null;
    view.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId,{x:event.clientX, y:event.clientY, drag:false, game:!!active});
    if (active) {
      if (audio?.state === 'suspended') wakeAudio();
      input.set('pointer' + event.pointerId,buttonsAt(event));
      if (active === computer) computer.focus();
    }
  });
  view.addEventListener('pointermove',event => {
    const finger = fingers.get(event.pointerId);
    if (!finger) {
      if (speakerShot()) return;
      if (event.pointerType === 'mouse') {
        hovered = !active && aim(event) ? thingAtPointer() : null;
        view.style.cursor = hovered ? 'pointer' : '';
      }
      return;
    }
    if (finger.game) {
      if (active) input.set('pointer' + event.pointerId,buttonsAt(event));
      return;
    }
    const dx = event.clientX-finger.x, dy = event.clientY-finger.y;
    if (!finger.drag && Math.hypot(dx,dy) < 8) return;
    finger.drag = true;
    finger.x = event.clientX;
    finger.y = event.clientY;
    if (active || intro || leaving) return;
    if (speakerShot()) speech.stop();
    lookFreely();
    yaw -= dx*.006;
    pitch = THREE.MathUtils.clamp(pitch+dy*.004,.02,.8);
  });
  function lift(event) {
    const finger = fingers.get(event.pointerId);
    fingers.delete(event.pointerId);
    input.set('pointer' + event.pointerId,[]);
    if (leaving || !finger || finger.game || finger.drag || active || event.type === 'pointercancel') return;
    if (!aim(event)) return;
    if (intro) return skipIntro();
    if (speakerShot()) return speech.stop();
    const thing = thingAtPointer();
    if (thing) return thing.use();
    const point = raycaster.ray.intersectPlane(ground,new THREE.Vector3());
    const outside = !point || Math.abs(point.x) > bounds.x || point.z < bounds.back || point.z > bounds.z;
    const {origin, direction} = raycaster.ray;
    // On a wall, the target is the floor below the point.
    const reach = Math.min(...['x','z'].map(axis => ((direction[axis] > 0 ? bounds[axis] : axis === 'z' ? bounds.back : -bounds.x)-origin[axis])/direction[axis])
      .filter(distance => distance > 0));
    const to = spotNear(outside ? raycaster.ray.at(reach,new THREE.Vector3()) : point);
    if (to) walk = {to, stuck:0, wall:outside};
  }
  view.addEventListener('pointerup',lift);
  view.addEventListener('pointerleave',event => {
    if (event.relatedTarget !== hovered?.button) hovered = null;
  });
  view.addEventListener('pointercancel',lift);
  view.addEventListener('contextmenu',event => event.preventDefault());

  const nearest = () => interactive.map(thing => ({thing, gap:Math.hypot(thing.spot.x-position.x,thing.spot.z-position.z)}))
    .filter(({thing, gap}) => gap < (thing.reach || REACH)).sort((a,b) => a.gap-b.gap)[0]?.thing;
  addEventListener('keydown',event => {
    if (event.code === 'Escape' && active) return close();
    if (event.code === 'Escape' && speakerShot()) return speech.stop();
    if (!active && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey) {
      if (event.code === 'KeyG') return showLibrary();
      if (event.code === 'KeyL') return changeFloor(true);
    }
    if (event.code === 'KeyV' && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey) return toggleStyle();
    if (event.repeat || active || leaving || event.target.closest?.('button,a')) return;
    if (['KeyE','Enter','Space','KeyX'].includes(event.code)) {
      if (intro) return skipIntro();
      if (speakerShot()) return speech.stop();
      (hovered || nearest())?.use();
    }
  });

  // Camera
  const from = {position:new THREE.Vector3(), rotation:new THREE.Quaternion()}, goal = new THREE.PerspectiveCamera();
  let blend = 0; // 0 in the room, 1 in front of the open console
  let last = null, travel = 1, settled = false;
  function frameConsole(item) {
    const whole = coarse.matches || innerWidth < innerHeight;
    const [x,y,w,h] = whole ? item.touch : item.screen;
    const middle = item.body.localToWorld(item.toLocal(x+w/2,y+h/2));
    const normal = new THREE.Vector3(0,0,1).transformDirection(item.body.matrixWorld);
    const slope = Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
    const distance = Math.max(h/2/slope,w/2/slope/camera.aspect)*SCALE*(item.margin || (whole ? 1.03 : 1.12));
    goal.position.copy(middle).addScaledVector(normal,distance);
    // The keyboard of a phone covers the lower part of the page.
    const covered = item === computer && window.visualViewport ? innerHeight-visualViewport.height*visualViewport.scale : 0;
    const shift = covered > 80 ? covered/innerHeight*distance*slope : 0;
    goal.position.y -= shift;
    middle.y -= shift;
    goal.up.set(0,1,0);
    goal.lookAt(middle);
  }
  /* A drag turns a free camera around the courier. Keep that angle across close-ups or the camera can
     return inside the desk. The fixed cameras return when the courier walks to another area. */
  let shot = null, roaming = false;
  function lookFreely() {
    if (roaming) return;
    roaming = true;
    yaw = Math.atan2(camera.position.x-position.x,camera.position.z-position.z);
    pitch = .3;
  }
  const inside = ([x0,z0,x1,z1], margin) =>
    position.x > x0-margin && position.x < x1+margin && position.z > z0-margin && position.z < z1+margin;
  function frameRoom() {
    // Cut on each line. Keep the walking camera intact so a step returns to the same view.
    const close = speakerShot();
    if (close) {
      goal.position.set(...close.from);
      goal.lookAt(...close.look);
      goal.rotateZ(close.roll);
      settled = false;
      return;
    }
    // The margin stops a camera from cutting back and forth at a border.
    if (!shot || !inside(shot.area,14)) {
      const next = room.shots.find(({area}) => inside(area,0)) || shot || room.shots[0];
      if (next !== shot) {
        shot = next;
        roaming = settled = false;
      }
    }
    if (!roaming) {
      const angle = !pc.value && shot.psx ? shot.psx : shot;
      const [x,y,z] = angle.look;
      goal.position.set(...angle.from);
      // The low cameras in the middle have to tilt down when the courier walks towards the desk.
      const near = shot.psx ? THREE.MathUtils.smoothstep(position.z,bounds.z-145,bounds.z-90) : 0;
      const weight = room === treehouse
        ? .4+.55*THREE.MathUtils.smoothstep(Math.max(Math.abs(position.x),245-Math.abs(position.z-angle.from[2])),70,125)
        : Math.max(.5+.45*near,innerHeight > innerWidth ? .8 : 0);
      goal.lookAt(THREE.MathUtils.lerp(x,position.x,weight),THREE.MathUtils.lerp(y,position.y+34,weight),THREE.MathUtils.lerp(z,position.z,weight));
      goal.rotateZ(angle.roll);
      return;
    }
    const target = new THREE.Vector3(position.x,54,position.z);
    const direction = new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
    let distance = reach;
    for (const [axis,low,high] of [['x',-bounds.x+16,bounds.x-16],['y',8,bounds.height-14],['z',bounds.back+16,bounds.z-16]]) {
      if (Math.abs(direction[axis]) < 1e-4) continue;
      distance = Math.min(distance,((direction[axis] > 0 ? high : low)-target[axis])/direction[axis]);
    }
    goal.position.copy(target).addScaledVector(direction,Math.max(4,distance));
    goal.lookAt(target);
  }
  function cutToRoom() {
    frameRoom();
    camera.position.copy(goal.position);
    camera.quaternion.copy(goal.quaternion);
  }
  const picture = createPicture(renderer,camera,speech.page);
  let pixel, lastFrame;
  const shown = {width:1, height:1}; // size of the picture without the case of the monitor
  function resize() {
    pixel = null;
    lastFrame = -1;
    setResolution();
  }
  addEventListener('resize',resize);
  setStyle(options.get('style') !== 'pc');
  /* Open the 4:3 picture out to the full window on the way to a device. In portrait, the room fits the width of the phone.
     The PC has 200 rows of tall VGA pixels, and the case of its monitor stands beside the picture. */
  function setResolution() {
    const portrait = innerHeight > innerWidth, vga = !!pc.value;
    const lines = vga ? portrait ? 270 : 200 : portrait ? 320 : 240;
    // Both looks share one rectangle, so the room keeps its size when the player switches.
    const roomWidth = portrait ? innerWidth : Math.min(innerWidth,innerHeight*4/3);
    const roomHeight = portrait ? innerHeight : Math.min(innerHeight,innerWidth*.75);
    // The picture sharpens in whole steps, from the room grid (0) to full resolution (-1).
    let next = Math.max(1,Math.round(THREE.MathUtils.lerp(roomHeight/lines,1,blend)));
    if (blend > .98) next = -1;
    else if (blend === 0) next = 0;
    const zoom = next < 0 ? 1 : blend;
    const width = shown.width = THREE.MathUtils.lerp(roomWidth,innerWidth,zoom);
    const height = shown.height = THREE.MathUtils.lerp(roomHeight,innerHeight,zoom);
    camera.aspect = width/height;
    // Keep all four consoles in the opening shot on a phone. Narrow the lens for the close-up.
    const fov = THREE.MathUtils.lerp(53,FOV,zoom);
    const angle = room === treehouse && portrait ? THREE.MathUtils.lerp(33,22,zoom) : 22;
    camera.fov = Math.max(fov,THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(angle))/camera.aspect)));
    camera.updateProjectionMatrix();
    // The case of the monitor needs the whole window.
    const canvasWidth = vga ? innerWidth : width, canvasHeight = vga ? innerHeight : height;
    document.body.style.setProperty('--picture-width',canvasWidth+'px');
    document.body.style.setProperty('--picture-height',canvasHeight+'px');
    if (next !== pixel) {
      pixel = next;
      view.style.imageRendering = next === 0 || (vga && next > 0) ? 'auto' : 'pixelated';
      const tall = vga ? 1.2 : 1; // The pixels of 320 x 200 on a 4:3 monitor were taller than wide.
      // The PC fills the window, but its captions still fit one 320-pixel texture.
      const scale = Math.max(width,height)/320;
      const columns = next === 0 ? Math.round(lines*camera.aspect*tall) : Math.round(width/scale);
      const rows = next === 0 ? lines : Math.round(height/scale);
      const clearance = Math.ceil((back.getBoundingClientRect().bottom+4-(innerHeight-height)/2)*rows/height);
      speech.resize(columns,rows,clearance,next !== 0);
      picture.captionSize.set(columns,rows);
      if (next === 0 || (vga && next > 0)) {
        // Limit the cost on high-density screens. Only the glass needs more pixels than the native image.
        const ratio = Math.min(devicePixelRatio,(vga ? 7 : 6)*lines/roomHeight);
        renderer.setDrawingBufferSize(Math.round(canvasWidth*ratio),Math.round(canvasHeight*ratio),1);
      }
      if (next === 0) {
        picture.resize(columns,lines,vga ? 'monitor' : 'tv');
      } else if (vga && next > 0) {
        picture.resize(Math.round(width/next),Math.round(height/next/tall),'monitor');
      } else {
        renderer.setDrawingBufferSize(width,height,next < 0 ? Math.min(2,devicePixelRatio) : 1/next);
        picture.resize(view.width,view.height);
      }
    }
    picture.place(width/canvasWidth,height/canvasHeight,1-zoom);
  }

  const ceiling = new THREE.Vector3(lab.ladder.x,lab.bounds.height,lab.ladder.z);
  let noticed = null, noticedAt = 0, idleSince = 0, arrived = false, left = false, shake = 0;
  lab.scurry = () => sound.play('scurry');
  lab.bang = () => {
    if (active) return;
    sound.play('bang');
    courier.startle();
    shake = calm.matches ? 0 : 1;
    hush = clock.time+2;
    setTimeout(() => { if (room === lab) remark('boss',lines.boss,0); },900);
  };
  let armed = false; // Keys that were down when the console opened do not reach the game.
  const clock = {last:performance.now(), time:0};
  function tick() {
    const now = performance.now(), ms = now-clock.last, dt = Math.min(.05,ms/1000);
    clock.last = now;
    clock.time += dt;
    const {held, pressed, axes} = input.read();
    if (library.open) return library.control(pressed,axes);
    if (adventure && !adventure.hidden) {
      if (pressed.has('leave')) close();
      return;
    }
    let mode = 'idle';

    if (!active && !leaving) {
      if (pressed.has('start')) return showLibrary();
      if (pressed.has('L') || pressed.has('R')) return changeFloor(true);
      if (pressed.has('select')) toggleStyle();
      const x = held.has('right')-held.has('left') + axes[0], z = held.has('down')-held.has('up') + axes[1];
      if (speakerShot() && (x || z || axes[2] || axes[3] || pressed.has('A') || pressed.has('B') || pressed.has('leave'))) speech.stop();
      else if (intro && (x || z || pressed.size)) skipIntro();
      else if (pressed.has('A')) nearest()?.use();
      if (axes[2] || axes[3]) lookFreely();
      yaw -= axes[2]*dt*2.4;
      pitch = THREE.MathUtils.clamp(pitch+axes[3]*dt*1.4,.02,.8);
      const strength = Math.min(1,Math.hypot(x,z));
      if (strength > .1 && !active) {
        hovered = null;
        walk = null;
        // After a cut the old direction stays valid until the player changes it.
        const stick = Math.atan2(x,z);
        if (!heading || Math.abs(Math.sin((stick-heading.stick)/2)) > .2) {
          const ahead = new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion);
          heading = {stick, yaw:Math.atan2(-ahead.x,-ahead.z)};
        }
        if (roaming) heading.yaw = yaw;
        const angle = stick+heading.yaw;
        step({x:Math.sin(angle)*strength, z:Math.cos(angle)*strength},dt);
        turn(angle,dt);
        if (roaming) yaw -= THREE.MathUtils.clamp(x,-1,1)*dt*.5;
        mode = 'walk';
      } else heading = null;
    }
    if (leaving && !walk) {
      leaving.time += dt;
      position.copy(interactive.at(-1).spot);
      const up = room === lab;
      turn(up ? -Math.PI/2 : Math.PI,dt);
      mode = 'climb';
      if (up) position.y = Math.min(150,Math.max(0,leaving.time-.25)*72);
      else {
        position.z = hatch.z+Math.max(0,44-leaving.time*88);
        position.y = -Math.max(0,leaving.time-.5)*68;
      }
      if (leaving.time > (up ? 2.2 : 1.45)) enter(up ? treehouse : lab,true);
    } else if (intro) {
      intro.time += dt;
      mode = 'climb';
      if (room === lab) {
        position.y = Math.max(0,120-intro.time*52);
        if (position.y === 0) skipIntro();
      } else {
        position.y = Math.min(0,-54+intro.time*68);
        position.z = hatch.z+Math.min(44,Math.max(0,intro.time-.8)*88);
        if (intro.time >= 1.3) skipIntro();
      }
    } else if (walk) {
      const dx = walk.to.x-position.x, dz = walk.to.z-position.z, gap = Math.hypot(dx,dz);
      // Give up when the distance does not shrink, for example behind a crate.
      walk.stuck = gap < (walk.best ?? Infinity)-2 ? 0 : walk.stuck+dt;
      if (walk.stuck === 0) walk.best = gap;
      if (gap < 3 || walk.stuck > .7) {
        if (walk.wall) remark('wall',lines.wall,90);
        if (walk.face !== undefined && Math.abs(Math.sin((walk.face-facing)/2)) > .02) turn(walk.face,dt);
        else walk = null;
      }
      else {
        const pace = Math.min(1,gap/(SPEED*dt)), moved = step({x:dx/gap*pace, z:dz/gap*pace},dt);
        // Slide around a corner when an obstacle stops the straight way.
        if (moved < SPEED*dt*.3 && gap > 5) {
          const side = walk.side ||= Math.abs(dx) > Math.abs(dz) ? {x:0,z:position.z > 0 ? -1 : 1} : {x:position.x > 0 ? -1 : 1,z:0};
          step(side,dt);
        }
        turn(Math.atan2(dx,dz),dt);
        mode = 'walk';
      }
    } else if (active) turn(active.group.rotation.y+Math.PI,dt);
    courier.model.rotation.y = facing;
    const thingNear = active || intro || leaving || speakerShot() ? null : focused || hovered || nearest();
    if (thingNear !== noticed) {
      noticed?.button.classList.remove('target');
      noticed = thingNear;
      noticedAt = clock.time;
      if (thingNear?.bounce) sound.play('near');
    }
    if (mode !== 'idle' || speech.busy) idleSince = clock.time;
    if (!active && !intro && !leaving) {
      const close = point => Math.hypot(point.x-position.x,point.z-position.z);
      const item = thingNear?.item;
      if (room === lab && !arrived) {
        if (!walk) {
          arrived = true;
          remark('arrive',lines.arrive);
        }
      } else if (left) {
        if (travel === 1) {
          left = false;
          remark('played',lines.played,20);
        }
      } else if (room === treehouse) {
        // Background voices never take the camera or the controls from the courier.
        if (!speech.busy && !document.hidden && travel === 1) {
          const scene = deckTalk.next(dt);
          if (scene) speech.play(scene,{background:true});
          else if (clock.time-noticedAt > 1.4 && item) remark(item.game.slug,lines.consoles[item.game.slug] || lines.consoles.other,100);
          else if (clock.time-noticedAt > 1.8 && thingNear === interactive.at(-1)) remark('deckHatch',lines.deckHatch,120);
          else if (clock.time-idleSince > 18) remark('deckIdle',lines.deckIdle,100);
        }
      } else if (clock.time-noticedAt > .8 && item?.game.slug) {
        remark(item.game.slug,lines.consoles[item.game.slug] || lines.consoles.other,120);
      } else if (clock.time-noticedAt > .8 && thingNear?.item === lab.watch) remark('camera',lines.camera,45);
      else if (clock.time-noticedAt > .8 && thingNear === interactive.at(-1)) remark('ladder',lines.ladder,120);
      else if (close(room.crab) < 30) remark('crab',lines.crab,150);
      else if (close(room.gopher) < 45) remark('gopher',lines.gopher,150);
      else if (clock.time-idleSince > 16) remark('idle',lines.idle,16);
    }
    if (active && !walk) mode = 'use';
    if (active === last && travel === 1) {
      if (active === computer) confess();
      if (active === lab.watch && !speech.busy && !document.hidden) {
        const scene = monitorTalk.next(dt);
        if (scene) speech.play(scene,{screen:lab.watch.captions});
      }
    }
    // He looks up at the hatch, where the voice comes from.
    if (caught && mode === 'idle' && speech.busy && speech.speaker !== 'courier') turn(Math.atan2(room.ladder.x-position.x,room.ladder.z-position.z),dt*.6);
    const stepped = courier.animate(dt,mode,clock.time,active || leaving ? null : caught ? ceiling : thingNear?.hit.position,speech.talking);
    if (stepped) sound.play(mode === 'climb' ? 'rung' : room === treehouse ? 'board' : 'step');
    room.tint(courier.material,position);
    shadow.position.set(position.x,2,position.z);
    courier.model.visible = !speakerShot() && !(active && blend > .5);
    shadow.visible = courier.model.visible && position.y === 0;

    if (active) {
      if (!held.size) armed = true;
      if (pressed.has('leave')) close();
      else {
        const names = armed ? held : new Set();
        active.press(names);
        if (machine && loaded === active && !document.hidden) {
          for (const name of ['A','B','L','R','select','start','up','down','left','right']) machine.key(name,names.has(name));
          const frame = machine.step(ms);
          if (frame) active.draw(frame,!machine.nativeColor && !/\.gba$/i.test(active.game.rom));
        }
      }
    }

    for (const thing of interactive) {
      if (!thing.bounce) continue;
      const lift = thing === thingNear && !calm.matches ? 1.5+Math.round(Math.sin(clock.time*5)*1.5) : 0;
      thing.bounce.position.y = thing.rest+lift;
    }

    if (last !== active) {
      from.position.copy(camera.position);
      from.rotation.copy(camera.quaternion);
      last = active;
      travel = calm.matches ? 1 : 0;
    }
    travel = Math.min(1,travel+dt/.9);
    const ease = travel*travel*(3-2*travel);
    const zoom = active ? ease : 1-ease;
    if (blend !== zoom) {
      blend = zoom;
      setResolution();
    }
    if (active) frameConsole(active);
    else frameRoom();
    if (travel < 1) {
      camera.position.lerpVectors(from.position,goal.position,ease);
      camera.quaternion.slerpQuaternions(from.rotation,goal.quaternion,ease);
    } else if (active || calm.matches || !settled || intro) {
      camera.position.copy(goal.position);
      camera.quaternion.copy(goal.quaternion);
      settled = !speakerShot();
    } else {
      const follow = 1-Math.exp(-dt*(intro ? 30 : 7));
      camera.position.lerp(goal.position,follow);
      camera.quaternion.slerp(goal.quaternion,follow);
    }
    const eye = active || travel < 1 || speakerShot() ? null : camera.position;
    room.update(clock.time,dt,position,Math.atan2(camera.position.x-position.x,camera.position.z-position.z),speech,eye);
    if (room === treehouse) sound.outdoors(room.airship.position.distanceTo(position),room.fan.position.distanceTo(position),room.wind,speech.busy);
    shake = Math.max(0,shake-dt*1.8);
    if (shake) camera.position.y += Math.sin(clock.time*60)*shake*2.5;
    crisp.value = active || travel < 1 ? Math.max(0,blend*2-1) : 0;
    fade.value = leaving ? Math.max(0,Math.min(1,Math.ceil(((room === lab ? 2 : 1.4)-leaving.time)*10)/8)) : intro ? Math.min(1,Math.floor(intro.time*12)/8) : 1;
    computer.update(clock.time);
    speech.update(dt);
    noticed?.button.classList.toggle('target',(!speech.busy || speech.ambient) && !walk);
    if (caught && !speech.busy) {
      computer.disk.told = true;
      caught = false;
    }
    // Two pictures per courier pose. Keep input, camera travel and the emulator at their usual rates.
    const frame = Math.floor(clock.time*30);
    if (pixel !== 0 || frame !== lastFrame) {
      room.prepare?.(renderer,camera,pixel === -1);
      picture.render(room.scene);
    }
    lastFrame = pixel === 0 ? frame : -1;
    if (adventure && travel === 1) {
      adventure.hidden = false;
      adventure.focus();
    }
  }
  const upstairs = location.hash === '#treehouse';
  enter(upstairs ? treehouse : lab,!upstairs);
  document.documentElement.dataset.renderer = renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl';
  cutToRoom();
  courier.model.rotation.y = facing;
  room.update(0,0,position,0);
  room.prepare?.(renderer,camera,false);
  picture.render(room.scene); // Compiles the shaders while the old screen still covers the canvas.
  dos.report('BOSS.EXE','awake');
  dos.print('');
  dos.print(upstairs ? 'Opening the treehouse.' : 'Starting Room 2. Mind the ladder.',300);
  // Browsers can allow the opening line after the player clicked the PC on the homepage.
  const fromSite = document.referrer.startsWith(location.origin+'/');
  if (!audio && !document.hidden && (navigator.userActivation?.hasBeenActive || fromSite)) wakeAudio();
  await dos.finish();
  if (dos.switchVideo) toggleStyle();
  clock.last = performance.now();
  renderer.setAnimationLoop(tick);
}
