import * as THREE from 'three';
import { WIDTH as DESK_WIDTH, DEPTH as DESK_DEPTH, createDesk } from './desk.js';
import { createLab } from './lab.js';
import { canvas, crop, extrude, filter, loadImage, texture } from './pixels.js';
import { bakeLight, flicker, lightAt, pc, retro } from './retro.js';

export const WIDTH = 600, HEIGHT = 172;
const FIRST = 3;      // consoles on the back wall
const SPACING = 124;  // between two consoles on a side wall
const TEAL = '#63e6c4';
const DESK_X = -6;

const CELL = 28;      // Target face size for corner lighting. The lab floor uses larger faces for visible warp.
function random(seed) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647;
}

function floorArt() {
  const out = canvas(160,160), ctx = out.getContext('2d'), rnd = random(7);
  for (let y=0; y<4; y++) for (let x=0; x<4; x++) {
    ctx.fillStyle = ['#1f1d38','#211f3c','#1d1b34','#232140'][Math.floor(rnd()*4)];
    ctx.fillRect(x*40,y*40,40,40);
    ctx.fillStyle = '#2d2b4d';
    ctx.fillRect(x*40+1,y*40+1,38,1);
    ctx.fillRect(x*40+1,y*40+1,1,38);
    ctx.fillStyle = '#100f20';
    ctx.fillRect(x*40,y*40,40,1);
    ctx.fillRect(x*40,y*40,1,40);
    for (let i=0; i<7; i++) {
      ctx.fillStyle = rnd() > .5 ? '#282647' : '#181630';
      ctx.fillRect(x*40+3+Math.floor(rnd()*32),y*40+3+Math.floor(rnd()*34),1+Math.floor(rnd()*4),1);
    }
  }
  return out;
}

/* The picture has too few colours for a smooth fade, so the dither of the whole picture draws the dots. */
function haloArt() {
  const out = canvas(64,64), ctx = out.getContext('2d'), fall = ctx.createRadialGradient(32,32,0,32,32,32);
  for (let i=0; i<=8; i++) fall.addColorStop(i/8,`rgba(255,255,255,${(1-i/8)**2})`);
  ctx.fillStyle = fall;
  ctx.fillRect(0,0,64,64);
  return out;
}

export async function createRoom(count) {
  const [desk, bricks, lab, boss, switches, crabSheet, gopherSheet, icons] = await Promise.all(
    [createDesk(), ...['bricks','lab','boss','switches','crab','gopher'].map(name => loadImage('/site-previews/pr-18/assets/rooms/' + name + '.png')),
      fetch('/site-previews/pr-18/assets/icons.svg').then(response => response.text())]);
  const rows = Math.max(2,Math.ceil((count-FIRST)/2));
  const depth = 236 + (rows-1)*SPACING;
  const x1 = WIDTH/2, z1 = depth/2;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0b0a18');
  const colliders = [], updates = [];
  const add = (mesh, x, y, z, turn = 0) => {
    mesh.position.set(x,y,z);
    mesh.rotation.y = turn;
    scene.add(mesh);
    return mesh;
  };
  const cells = size => Math.max(1,Math.round(size/CELL));
  const lights = [];
  const shine = (color, power, radius, x, y, z, loose, psx) =>
    lights.push({color:new THREE.Color(color), power, radius, position:new THREE.Vector3(x,y,z), loose, psx});
  /* `tile` is the size of the repeated texture. */
  function plane(width, height, material, tile) {
    const geometry = new THREE.PlaneGeometry(width,height,cells(width),cells(height));
    const uv = geometry.attributes.uv;
    if (tile) for (let i=0; i<uv.count; i++) uv.setXY(i,uv.getX(i)*width/tile[0],uv.getY(i)*height/tile[1]);
    return new THREE.Mesh(geometry,material);
  }
  const box = (w, h, d, material) => new THREE.Mesh(new THREE.BoxGeometry(w,h,d,cells(w),cells(h),cells(d)),
    typeof material === 'string' ? retro({color:material}) : material);
  const block = (x, z, w, d) => colliders.push([x-w/2,z-d/2,x+w/2,z+d/2]);

  // Shell of the room
  const floor = plane(WIDTH,depth,retro({map:texture(floorArt(),true)}),[160,160]);
  floor.material.base.setScalar(2.4);
  floor.rotation.x = -Math.PI/2;
  scene.add(floor);
  const ceiling = plane(WIDTH,depth,retro({color:'#3a2f4c'}));
  ceiling.rotation.x = Math.PI/2;
  ceiling.position.y = HEIGHT;
  scene.add(ceiling);
  const brick = retro({map:texture(crop(bricks),true), color:'#ffffff'});
  brick.base.setScalar(2.6); // The art is already dark.
  const shell = [floor,ceiling], stands = [];
  for (const [length,x,z,turn] of [[WIDTH,0,-z1,0],[WIDTH,0,z1,Math.PI],[depth,-x1,0,Math.PI/2],[depth,x1,0,-Math.PI/2]]) {
    shell.push(add(plane(length,HEIGHT,brick,[160,120]),x,HEIGHT/2,z,turn));
    add(box(length,7,3,'#5a4a68'),x+Math.sin(turn)*1.5,3.5,z+Math.cos(turn)*1.5,turn);
  }

  // Pipes
  const steel = retro({color:'#7a78a8'}), ring = retro({color:'#a06a4a', sortFaces:true});
  function pipe(from, to, radius = 4) {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), length = a.distanceTo(b);
    const group = new THREE.Group();
    group.add(new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,length,6,cells(length)),steel));
    for (let at=30; at<length; at+=60) {
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(radius+1.5,radius+1.5,4,6),ring);
      collar.position.y = at-length/2;
      group.add(collar);
    }
    group.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),b.clone().sub(a).normalize());
    group.position.copy(a.add(b).divideScalar(2));
    scene.add(group);
  }
  pipe([-x1,160,-z1+7],[x1,160,-z1+7]);
  pipe([-x1,149,-z1+6],[x1,149,-z1+6],3);
  pipe([-x1+7,160,-z1],[-x1+7,160,z1]);
  pipe([x1-7,160,-z1],[x1-7,160,z1]);
  pipe([-x1,160,z1-7],[x1,160,z1-7]);
  for (const x of [-x1+12,x1-12]) pipe([x,0,-z1+8],[x,HEIGHT,-z1+8]);
  for (const x of [-70,70]) pipe([x,0,-z1+6],[x,149,-z1+6],3);

  // Blueprints
  for (const [rect,x,y,z,turn] of [
    [[45,47,54,38],-72,124,-z1+1,0],[[200,23,55,36],72,122,-z1+1,0],
    [[200,23,55,36],-x1+1,118,z1-52,Math.PI/2],[[45,47,54,38],-236,96,z1-1,Math.PI],[[200,23,55,36],222,96,z1-1,Math.PI]
  ]) {
    const map = texture(crop(lab,...rect));
    add(new THREE.Mesh(new THREE.PlaneGeometry(rect[2],rect[3]),retro({map, light:'none', cut:true})),x,y,z,turn);
  }

  // A cabinet with its sprite on the front. The pixels that `lit` selects glow and blink.
  function cabinet(sprite, rect, deep, lit) {
    const [,,w,h] = rect, art = crop(sprite,...rect), dark = retro({color:'#2c2648'});
    const group = new THREE.Group();
    const front = retro({map:texture(art)});
    front.base.setScalar(2);
    group.add(box(w,h,deep,[dark,dark,dark,dark,front,dark]));
    const glow = retro({map:texture(filter(art,lit)), light:'none', cut:true, warp:false});
    const lights = new THREE.Mesh(new THREE.PlaneGeometry(w,h),glow);
    lights.position.z = deep/2+.4;
    group.add(lights);
    return {group, glow, lights};
  }
  const fridge = cabinet(boss,[6,19,50,98],34,(r,g) => r > 140 && r > g*1.4);
  add(fridge.group,252,49,-z1+19);
  block(252,-z1+19,54,38);
  shine('#ff2a48',2.2,150,250,62,-z1+58);
  let anger = 0, calm = 0;
  updates.push((time, dt, courier) => {
    // The boss follows the courier with its eyes. Now and then it hits the glass when somebody comes close.
    const near = Math.hypot(courier.x-252,courier.z+z1-19) < 118;
    calm = near ? calm : Math.max(0,calm-dt);
    if (near && calm === 0) {
      calm = 14;
      anger = 1;
      room.bang();
    }
    anger = Math.max(0,anger-dt*1.6);
    const shake = anger > 0 ? Math.round(Math.sin(time*70)*anger*3) : 0;
    fridge.group.position.x = 252+shake;
    fridge.lights.visible = anger > 0 || time % 7 > .16;
    fridge.lights.position.x = THREE.MathUtils.clamp((courier.x-252)/70,-1.6,1);
    fridge.glow.base.setScalar(1+.25*Math.sin(time*1.7)+anger*2);
  });
  const isLed = (r,g,b) => (g > 130 && g > r*1.4) || (r > 140 && r > g*1.4);
  for (const [rect,x,y] of [[[4,24,40,49],-256,92],[[4,77,32,28],-256,48],[[4,24,40,49],-208,25]]) {
    const rack = cabinet(switches,rect,18,isLed);
    add(rack.group,x,y,-z1+10);
    const offset = x*.37+y;
    updates.push(time => { rack.lights.visible = (time*3+offset) % 2.3 > .5; });
  }
  block(-232,-z1+10,96,24);

  // Lamps
  const halo = texture(haloArt());
  const addHalo = (color, size, x, y, z, opacity = .3) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map:halo, color, opacity, transparent:true,
      blending:THREE.AdditiveBlending, depthWrite:false}));
    sprite.scale.setScalar(size);
    sprite.position.set(x,y,z);
    scene.add(sprite);
    return sprite;
  };
  for (const [i,x] of [-112,112].entries()) {
    add(box(38,4,10,'#2a2440'),x,141,-12);
    const tube = retro({color:'#c8fff4', light:'none'});
    add(new THREE.Mesh(new THREE.BoxGeometry(32,2,4),tube),x,138.4,-12);
    for (const dx of [-14,14]) add(box(1,HEIGHT-142,1,'#2a2440'),x+dx,(HEIGHT+142)/2,-12);
    // Narrow the pools of light on the steel deck, leaving a dark strip between them.
    shine('#7ae8d8',5.2,300,x,128,-12,!!i,{power:11,radius:207});
    const glow = addHalo('#3fb8b4',72,x,137,-6);
    if (i) updates.push(time => {
      const off = time % 9 > 8.2 && Math.floor(time*20) % 3 !== 0;
      flicker.value = off ? .25 : 1;
      if (psxLab) psxLab.loose.visible = !off;
      tube.base.set(off ? '#3f7f7c' : '#c8fff4');
      glow.visible = !off;
    });
  }
  // A bare bulb warms the corner of the crate.
  add(box(1,34,1,'#1a1428'),176,HEIGHT-17,z1-84);
  add(new THREE.Mesh(new THREE.OctahedronGeometry(3.5),retro({color:'#ffd890', light:'none'})),176,HEIGHT-37,z1-84);
  addHalo('#c8702c',60,176,HEIGHT-37,z1-84);
  shine('#ff9a3c',3.2,210,176,HEIGHT-46,z1-84);
  shine('#ff7a3c',1.6,130,-232,70,-z1+70);

  /* The light that a console throws on the wall behind it */
  function wallGlow({x, z, turn}, color, y) {
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(170,150),new THREE.MeshBasicMaterial({map:halo, color, opacity:.5,
      transparent:true, blending:THREE.AdditiveBlending, depthWrite:false}));
    add(glow,x-Math.sin(turn)*15,y,z-Math.cos(turn)*15,turn);
    shine(color,1.5,120,x+Math.sin(turn)*46,y,z+Math.cos(turn)*46);
  }

  // Ladder below the hatch. The courier climbs on the side that faces the middle of the room.
  const ladder = new THREE.Vector3(-150,0,z1-62);
  const iron = retro({color:'#8d86b8', sortFaces:true});
  for (const dz of [-9,9]) add(box(3,HEIGHT,3,iron),ladder.x,HEIGHT/2,ladder.z+dz);
  for (let y=8; y<HEIGHT; y+=10) add(box(2,2,16,iron),ladder.x,y,ladder.z);
  block(ladder.x,ladder.z,6,24);
  const hatch = new THREE.Mesh(new THREE.PlaneGeometry(50,36),retro({color:'#3f8fb0', light:'none'}));
  hatch.rotation.x = Math.PI/2;
  add(hatch,ladder.x+12,HEIGHT-.5,ladder.z);
  for (const [w,d,dx,dz] of [[56,3,0,-19],[56,3,0,19],[3,36,-26,0],[3,36,26,0]]) {
    add(box(w,4,d,'#55313c'),ladder.x+12+dx,HEIGHT-2,ladder.z+dz);
  }
  shine('#5a9cff',3,230,ladder.x+22,HEIGHT-34,ladder.z);

  // Flask on a crate
  const crate = canvas(32,32), ctx = crate.getContext('2d');
  for (const [style,...rect] of [['#4a2c38',0,0,32,32],['#5c3640',2,2,28,28],['#4a2c38',9,2,1,28],['#4a2c38',16,2,1,28],
    ['#4a2c38',23,2,1,28],['#744550',0,0,32,2],['#744550',0,30,32,2]]) {
    ctx.fillStyle = style;
    ctx.fillRect(...rect);
  }
  const table = new THREE.Vector3(150,0,z1-60);
  add(box(32,32,32,retro({map:texture(crate), color:'#ffffff'})),table.x,16,table.z,.2);
  block(table.x,table.z,36,36);
  const symbol = new DOMParser().parseFromString(icons,'image/svg+xml').getElementById('flask');
  const url = URL.createObjectURL(new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" ' +
    `shape-rendering="crispEdges" fill="${TEAL}">${symbol.innerHTML}</svg>`],{type:'image/svg+xml'}));
  const flaskArt = crop(await loadImage(url));
  URL.revokeObjectURL(url);
  const flask = new THREE.Mesh(extrude(flaskArt,8),retro({map:texture(flaskArt), light:'none', cut:true, sortFaces:true}));
  add(flask,table.x,33,table.z);
  updates.push(time => { flask.rotation.y = Math.sin(Math.floor(time*8)/8*1.3)*.9; });
  shine('#2fe8b0',1.6,90,table.x,46,table.z);
  addHalo('#2fae93',56,table.x,43,table.z,.22);

  // The desk between the ladder and the crate
  add(desk.group,DESK_X,0,z1,Math.PI);
  block(DESK_X,z1-DESK_DEPTH/2-1,DESK_WIDTH,DESK_DEPTH+2);
  const lamp = desk.lamp.clone().applyEuler(desk.group.rotation).add(desk.group.position);
  shine('#ffb050',3.4,120,lamp.x,lamp.y-3,lamp.z-3);
  addHalo('#d08030',58,lamp.x,lamp.y-3,lamp.z-3,.4);

  // Moving objects take one light for the whole body and stand on a dark spot instead of a real shadow.
  const ambient = new THREE.Color('#56467a');
  let psxLights;
  function tint(material, at) {
    const point = new THREE.Vector3(at.x,at.y+30,at.z);
    const light = lightAt(pc.value ? lights : psxLights,point,null,material.tint).add(ambient);
    // A strong lamp colour would turn the yellow of the parcel box green.
    light.lerp(new THREE.Color().setScalar((light.r+light.g+light.b)/3),.55);
  }
  // Two rings of translucent ink make a small, hard-edged shadow on the PSX floor.
  const mask = canvas(24,24), ink = mask.getContext('2d');
  for (let y=0; y<24; y++) for (let x=0; x<24; x++) {
    const r = Math.hypot(x-11.5,y-11.5);
    if (r > 11) continue;
    ink.fillStyle = r < 8 ? '#ffffffbf' : '#ffffff66';
    ink.fillRect(x,y,1,1);
  }
  const blob = texture(mask);
  const shade = new THREE.MeshBasicMaterial({map:halo, color:'#05030c', transparent:true, depthWrite:false});
  updates.push(() => { shade.map = pc.value ? halo : blob; });
  function shadow(object, size) {
    const spot = new THREE.Mesh(new THREE.PlaneGeometry(size*2,size*2),shade);
    spot.rotation.x = -Math.PI/2;
    scene.add(spot);
    updates.push(() => spot.position.set(object.position.x,.4,object.position.z));
    return spot;
  }

  // Crab and gopher
  function critter(sheet, frames, width, rect, deep) {
    const map = texture(crop(sheet));
    const shapes = Array.from({length:frames},(_,i) => extrude(sheet,deep,{x:i*width, ...rect}));
    const material = retro({map, light:'tint', cut:true});
    const mesh = new THREE.Mesh(shapes[0],material);
    scene.add(mesh);
    shadow(mesh,width*.7);
    updates.push(() => tint(material,mesh.position));
    return {mesh, show(i) { mesh.geometry = shapes[i]; }};
  }
  const crab = critter(crabSheet,4,18,{y:15,width:18,height:16},7);
  const gopher = critter(gopherSheet,12,14,{y:0,width:14,height:16},7);
  gopher.mesh.position.set(-160,0,-z1+34);
  crab.mesh.position.set(60,0,z1-60);
  const goal = crab.mesh.position.clone(), rnd = random(Date.now() % 1e6 + 1);
  let rest = 1;
  updates.push((time, dt, courier, yaw) => {
    crab.mesh.rotation.y = gopher.mesh.rotation.y = yaw;
    const greet = gopher.mesh.position.distanceTo(courier) < 110;
    gopher.show(greet ? 2+Math.floor(time*8) % 8 : time % 4 < .15 ? 1 : 0);
    const at = crab.mesh.position, scared = at.distanceTo(courier) < 38;
    if (scared && at.distanceTo(goal) < 4 && rest > 0) {
      rest = 0;
      room.scurry();
    }
    rest -= dt;
    if (at.distanceTo(goal) < 2) {
      crab.show(0);
      if (rest > 0) return;
      // Stay in the middle of the room, clear of the furniture.
      for (let i=0; i<8; i++) {
        goal.set((rnd()-.5)*WIDTH*.62,0,(rnd()-.4)*depth*.4);
        if (goal.distanceTo(courier) > 90 && Math.abs(goal.x-ladder.x) > 25) break;
      }
      rest = 1+rnd()*4;
      return;
    }
    at.add(goal.clone().sub(at).clampLength(0,dt*(scared ? 90 : 34)));
    crab.show(Math.floor(time*(scared ? 16 : 8)) % 4);
  });

  // Dust in the light
  const specks = new Float32Array(90*3);
  for (let i=0; i<specks.length; i+=3) specks.set([(rnd()-.5)*WIDTH*.8,10+rnd()*120,(rnd()-.5)*depth*.8],i);
  const cloud = new THREE.BufferGeometry();
  cloud.setAttribute('position',new THREE.BufferAttribute(specks,3));
  const dust = new THREE.Points(cloud,new THREE.PointsMaterial({color:'#5f9ea8', transparent:true, opacity:.6}));
  scene.add(dust);
  updates.push(time => dust.position.set(Math.sin(time*.11)*14,Math.sin(time*.17)*6,Math.cos(time*.09)*14));

  /* Position, direction and floor spot of console n: the back wall, then the left and right walls in turn. */
  function slot(n) {
    if (n < FIRST) return {x:[-130,0,130][n], z:-z1+16, turn:0};
    const side = (n-FIRST) % 2, row = Math.floor((n-FIRST)/2);
    return {x:side ? x1-16 : -x1+16, z:-z1+112+row*SPACING, turn:side ? -Math.PI/2 : Math.PI/2};
  }
  const plinthTop = retro({color:'#7a6e94'}), plinthSide = retro({color:'#564a72'});
  function plinth({x, z, turn}, width) {
    add(box(width,12,24,[plinthSide,plinthSide,plinthTop,plinthSide,plinthSide,plinthSide]),x,6,z,turn);
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(width-8,1),retro({color:'#3fd0c0', light:'none'}));
    add(strip,x+Math.sin(turn)*13,8,z+Math.cos(turn)*13,turn);
    shell.push(strip);
    stands.push({x,z,turn,width});
    block(x,z,turn ? 26 : width,turn ? width : 26);
  }
  /* Fixed cameras. Each one covers `area` [x0, z0, x1, z1] and leans towards the courier. The angles alternate between
     high and low, as in the adventures of the time, so that a cut is always visible. */
  const shots = [
    {area:[-x1,0,-70,z1], from:[34,26,2], look:[-176,62,z1-76], roll:.05},
    {area:[-x1,-z1,-70,0], from:[-54,146,z1-74], look:[-196,34,-z1+82], roll:0},
    {area:[-84,z1-104,84,z1], from:[-58,58,z1-214], look:[-2,52,z1-20], roll:-.04},
    {area:[-70,10,70,z1-104], from:[50,136,z1-34], look:[0,40,-10], roll:0,
      psx:{from:[56,100,z1-34], look:[-12,63,-42], roll:-.035}},
    {area:[-70,-z1,70,10], from:[-108,20,64], look:[26,60,-z1+24], roll:-.06},
    {area:[70,0,x1,z1], from:[44,132,-z1+66], look:[190,26,z1-66], roll:0},
    {area:[70,-z1,x1,0], from:[92,22,62], look:[232,58,-z1+34], roll:.07}
  ];
  let psxLab;
  const room = {
    crab:crab.mesh.position, gopher:gopher.mesh.position,
    scene, colliders, shots, tint, shadow, bang() {}, scurry() {}, ladder, table, flask, desk, slot, plinth, wallGlow,
    bounds: {x:x1, z:z1, height:HEIGHT},
    /* Call this once, after the consoles are in place. */
    bake() { bakeLight(scene,lights,ambient); },
    setStyle(psx) {
      if (psx && !psxLab) {
        psxLab = createLab(WIDTH,HEIGHT,depth,stands);
        psxLights = lights.map(light => light.psx ? {...light,...light.psx} : light);
        bakeLight(psxLab.group,psxLights,new THREE.Color('#303055'));
        scene.add(psxLab.group);
      }
      if (psxLab) psxLab.group.visible = psx;
      for (const mesh of shell) mesh.visible = !psx;
    },
    update(time, dt, courier, yaw) { for (const run of updates) run(time,dt,courier,yaw); }
  };
  return room;
}
