import * as THREE from 'three';
import { createSign } from './lab.js';
import { createCrewMember } from './crew.js';
import { boss } from './canopy.js';
import { texture } from './pixels.js';
import { retro } from './retro.js';

const PI = Math.PI;
export function createWorkshop({scene,back,hatch,add,box,plane,rod,light,glow,shadow,block,cable,
  dark,steel,teal,iron,brass,wings,warning,gold,red,changes,bough}) {
  // A freight lift collar. The rails and controls stay outside the courier's climb.
  const yellow = retro({color:'#ffc12f'});
  for (const s of [-1,1]) {
    plane(steel,s*25,-32,hatch,36,64,-s*PI/2);
    plane(steel,0,-32,hatch+s*18,50,64,s === -1 ? 0 : PI);
    box(iron,s*28,1,hatch,7,4,43);
    box(iron,0,1,hatch+s*21,62,4,6);
    box(teal,s*28,3.3,hatch,3,1,26);
    for (const t of [-1,1]) box(warning,s*21,3.1,hatch+t*21,15,1,6);
    box(brass,s*13,-24,hatch-10,3,78,4);
    box(gold,s*13,15,hatch-10,3,3,4);
  }
  for (let y=10;y>-63;y-=10) box(iron,0,y,hatch-10,25,2.4,3);
  box(teal,0,-62,hatch,50,2,36);
  box(steel,0,13,hatch-23,57,26,6);
  const sign = createSign();
  sign.scale.setScalar(.68);
  sign.position.set(0,14,hatch-19);
  scene.add(sign);
  light(0,9,hatch,'#44e8ff',2.4,113);
  glow(0,7,hatch,68,'#2cbaff',.23);
  light(0,-29,hatch,'#60ebff',4,80);
  block(0,hatch,62,54);

  // The sorting line runs out from the tree through the open back of the station.
  box(dark,0,18,back+8,430,33,12);
  box(brass,0,39,back+9,420,4,5);
  for (let x=-189;x<200;x+=42) {
    box(iron,x,28,back+9,5,45,5);
    box(gold,x,52,back+9,4,4,4);
  }
  block(0,back+22,380,44);
  function parcel(x,y,z,size,turn) {
    box(brass,x,y+size/2,z,size,size,size,turn);
    box(yellow,x,y+size*.81,z,size+1,size*.21,size+1,turn);
    box(dark,x,y+size/2,z,4,size+2,size+2,turn);
    plane(wings,x+Math.sin(turn)*(size*.5+1.5),y+size*.48,z+Math.cos(turn)*(size*.5+1.5),size*.86,size*.43,turn);
  }
  // An old hoist cradles the photographer above the flight path.
  box(dark,-49,39,-100,85,11,33);
  box(steel,-49,46,-100,90,4,34);
  box(warning,-71,39,-82,28,10,3);
  for (const x of [-89,-9]) {
    rod(iron,[x,42,-101],[x,181,-100],2);
    box(brass,x,48,-100,6,9,6);
    box(red,x,54,-100,3,3,3);
  }
  cable([-89,139,-104],[-51,116,-90],[-9,142,-102]);
  bough(-106,173,-113,.43);
  light(-35,95,-56,'#ffb35f',2.5,128);
  block(-49,-99,92,34);

  // The relay cabinet with its exposed fan and hand-set indicator lamps.
  box(steel,-148,53,-77,62,106,38);
  box(dark,-148,75,-56,53,51,6);
  const fan = new THREE.Group();
  scene.add(fan);
  fan.position.set(-148,75,-51);
  for (let i=0;i<5;i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(8,19,3).translate(0,11,0),iron);
    blade.rotation.z = i*PI*.4;
    fan.add(blade);
  }
  add(new THREE.CylinderGeometry(6,6,7,8),brass,-148,75,-48,0,PI/2);
  for (let i=-2;i<=2;i++) box(dark,-148+i*10,75,-44,1.3,48,3);
  for (let i=0;i<6;i++) box(i===1 ? red : teal,-167+8*i,38,-56,5,3,5);
  changes.push(time => fan.rotation.z = Math.floor(time*15)*-.08);
  cable([-145,109,-66],[-99,126,-68],[-84,176,-79]);
  cable([-162,34,-53],[-165,6,-21],[-126,3,14],[-101,6,-3]);
  light(-152,54,-32,'#409fff',3,115);
  block(-148,-77,62,42);

  // Senior staff supervise repairs.
  box(steel,-148,14,-4,40,28,35,.21);
  box(dark,-148,28,-4,43,4,38,.21);
  box(teal,-148,21,14,24,2,3,.21);
  add(new THREE.CylinderGeometry(8,11,5,8),brass,-146,33,-2);
  box(yellow,-146,40,-2,15,10,14,.45);
  box(yellow,-144,47,1,10,10,10,.45);
  box(retro({color:'#e45923'}),-141,45.5,7,10,3,6,.45);
  for (const side of [-1,1]) box(dark,-141.7+side*2.9,49,5.6-side*1.4,1.7,2,1.5,.45);
  block(-148,-4,44,37);
  shadow(-144,-23,106,124);
  light(-118,71,16,'#ffc075',2.4,106);

  // A stack of games doubles as a seat. The pad is still wired to a portable CRT.
  box(steel,32,8,-53,37,16,30,.19);
  box(dark,32,17,-53,40,3,31,.19);
  for (let i=0;i<4;i++) {
    const t = i*.22;
    box(iron,62,4+i*5,-52,17,5,18,t);
    box(i === 3 ? teal : brass,62+Math.sin(t)*9,4+i*5,-52+Math.cos(t)*9,11,2,1,t);
  }
  cable([34,29,-39],[31,2,-29],[73,2,-25],[80,2,-48],[65,27,-53]);
  const frames = [0,1,2].map(n => texture(boss(n)));
  const screen = retro({map:frames[0],light:'none',warp:false});
  box(steel,66,35,-52,32,28,21,-.47);
  box(dark,61,36,-42,30,23,3,-.47);
  plane(screen,60,36,-40,26,19.5,-.47);
  box(teal,69,23,-39,3,1,1,-.47);
  glow(56,35,-34,41,'#9465ff',.18);
  changes.push((time,view) => {
    screen.image.value = view === 'boss' ? frames[2] : frames[Math.floor(time*3)%2];
  });
  light(42,43,-17,'#638fff',2.2,110);
  block(47,-51,47,26);

  // Triangulation mast and dishes. Parcels wait for the next flight.
  for (const x of [126,156]) rod(iron,[x,0,-106],[141,201,-106],4);
  for (let i=0;i<5;i++) {
    const dx = (i%2 ? 1 : -1)*(15-i*2.7);
    rod(brass,[141+dx,i*36,-106],[141-dx,36+i*36,-106],2);
  }
  const dish = add(new THREE.CylinderGeometry(34,11,16,10,2),iron,137,123,-93,.56,.98);
  const axis = new THREE.Vector3(0,1,0).applyQuaternion(dish.quaternion);
  rod(steel,dish.position.toArray(),dish.position.clone().addScaledVector(axis,25).toArray(),2);
  box(red,142,171,-106,6,8,6);
  cable([140,134,-108],[112,96,-110],[111,38,-97],[151,6,-76]);
  parcel(148,0,-46,36,-.17);
  parcel(158,36,-48,23,.19);
  parcel(135,0,-81,29,.13);
  block(147,-65,56,94);
  shadow(143,-55,103,112);
  light(87,87,-6,'#ff9850',2.5,123);

  for (const x of [-103,88]) {
    const z = x < 0 ? -31 : -71;
    for (const s of [-1,1]) rod(dark,[x+s*23,133,z],[x+s*23,182,z-4],1.3);
    box(steel,x,132,z,62,8,12);
    box(teal,x,128,z+3,54,4,9);
    glow(x,126,z+7,85,'#45bddd',.28);
    light(x,117,z+5,'#5edaf4',2.2,129);
  }
  const monkeys = [];
  function crew(name,x,y,z,turn) {
    const actor = createCrewMember(name);
    actor.model.position.set(x,y,z);
    actor.model.rotation.y = turn;
    scene.add(actor.model);
    monkeys.push(actor);
    shadow(x,z,54,38);
    block(x,z,32,26);
  }
  crew('samu',-98,0,-24,.30);
  crew('dago',-48,26,-88,.12);
  crew('lobo',33,6,-51,.12);
  crew('kartones',106,0,-28,-.48);
  const portraits = {
    samu:{from:[-70,48,39],look:[-104,45,-19],roll:-.045},
    dago:{from:[-21,78,-25],look:[-45,72,-84],roll:.04},
    lobo:{from:[27,38,12],look:[34,39,-45],roll:-.055},
    kartones:{from:[73,51,31],look:[105,49,-22],roll:.045},
    duck:{from:[-100,51,26],look:[-145,41,-2],roll:.045},
    group:{from:[30,88,193],look:[0,51,-51],roll:-.02},
    boss:{from:[30,45,11],look:[53,37,-40],roll:.04},
    paper:{from:[89,55,14],look:[100,37,-15],roll:-.035}
  };
  return {monkeys, portraits, fan};
}
