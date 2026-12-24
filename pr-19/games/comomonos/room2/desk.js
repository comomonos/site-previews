import * as THREE from 'three';
import { crop, extrude, loadImage, texture } from './pixels.js';
import { retro } from './retro.js';

/* The regions of desk-parts.png */
const PARTS = {
  monitor:[0,0,84,50],
  poster:[84,0,30,38],
  wood:[0,50,64,32],
  drawers:[64,50,52,28],
  speaker:[116,50,15,28],
  games:[0,82,30,22],
  woofer:[30,82,24,20],
  keys:[54,82,66,20],
  trophy:[120,82,12,14],
  case:[0,104,80,14],
  console:[80,104,34,8],
  pad:[114,104,16,7]
};
export const WIDTH = 148, DEPTH = 40, TOP = 31;

/* The desk of the website as a solid. The wall is at z = 0 and the front looks along +z. The PC is off
   until computer.js switches it on. */
export async function createDesk() {
  const image = await loadImage(new URL('desk-parts.png',import.meta.url).href);
  const art = Object.fromEntries(Object.entries(PARTS).map(([name,rect]) => [name,crop(image,...rect)]));
  const group = new THREE.Group();
  const paint = (color, strength = 1) => {
    const material = retro({color});
    material.base.multiplyScalar(strength);
    return material;
  };
  const skin = (name, repeat) => {
    const material = retro({map:texture(art[name],repeat), cut:!repeat});
    material.base.setScalar(1.7);
    return material;
  };
  const put = (mesh, x, y, z, turn = 0) => {
    mesh.position.set(x,y,z);
    mesh.rotation.y = turn;
    group.add(mesh);
    return mesh;
  };
  const cells = size => Math.max(1,Math.round(size/14));
  /* x, z: the middle, y: the underside */
  const box = (w, h, d, material, x, y, z, turn) =>
    put(new THREE.Mesh(new THREE.BoxGeometry(w,h,d,cells(w),cells(h),cells(d)),material),x,y+h/2,z,turn);
  const faced = (name, side) => [side,side,side,side,skin(name),side];

  const wood = skin('wood',true), beam = paint('#6e4248',1.5), dark = paint('#3a3862',1.4), plastic = paint('#6f6884',1.5), black = paint('#1a1833');
  // The table
  box(WIDTH,4,DEPTH,[beam,beam,wood,beam,beam,beam],0,TOP-4,DEPTH/2+2);
  for (const z of [6,DEPTH-2]) box(5,TOP-4,5,beam,-WIDTH/2+5,0,z);
  box(WIDTH-58,5,2,beam,-24,TOP-9,DEPTH-6);
  box(48,TOP-4,DEPTH-6,faced('drawers',beam),WIDTH/2-27,0,DEPTH/2+2);
  // The PC: the case lies flat below the monitor.
  box(60,10,30,faced('case',plastic),2,TOP,18);
  box(26,3,18,plastic,2,TOP+10,17);
  box(58,35,8,faced('monitor',plastic),2,TOP+13,28);
  // The tube gets narrower towards the wall.
  const tube = new THREE.CylinderGeometry(24,39,20,4,2);
  tube.rotateY(Math.PI/4);
  tube.rotateX(-Math.PI/2);
  tube.scale(1,.6,1);
  put(new THREE.Mesh(tube.toNonIndexed(),plastic),2,TOP+30.5,14).rotation.set(0,Math.PI,0);
  for (const x of [-39,43]) box(13,24,13,faced('speaker',plastic),x,TOP,20,x < 0 ? .22 : -.22);
  box(46,2.5,13,[plastic,plastic,skin('keys'),plastic,plastic,plastic],0,TOP,34).rotation.x = .07;
  box(5,2.5,7,plastic,31,TOP,35,-.2);
  // Floppy disks and a mug
  for (const [i,color] of ['#7a2f42','#3a3862','#2f5f74'].entries()) box(9,1,9,paint(color,1.6),57+(i%2),TOP+i,19,i*.3);
  put(new THREE.Mesh(new THREE.CylinderGeometry(3.2,2.8,7,7),paint('#a83c50',1.6)),63,TOP+3.5,33);
  // Below the table
  box(24,20,18,faced('woofer',dark),-50,0,18);
  box(32,7,20,faced('console',plastic),-12,0,24);
  box(14,3,8,faced('pad',plastic),10,0,36,.4);

  // The lamp
  const steel = paint('#8a86b8',1.5), red = paint('#b84a50',1.8);
  put(new THREE.Mesh(new THREE.CylinderGeometry(7,7.5,2,8),red),-60,TOP+1,17);
  function arm(from, to) {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), bar = new THREE.Mesh(new THREE.BoxGeometry(1.6,a.distanceTo(b),1.6),steel);
    bar.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),b.clone().sub(a).normalize());
    bar.position.copy(a.add(b).divideScalar(2));
    group.add(bar);
  }
  const elbow = [-66,TOP+18,15], head = [-56,TOP+33,20];
  arm([-60,TOP+2,17],elbow);
  arm(elbow,head);
  const shade = put(new THREE.Mesh(new THREE.CylinderGeometry(2.5,9,9,8,1),red),-54,TOP+31,22);
  shade.rotation.z = .3;
  const bulb = put(new THREE.Mesh(new THREE.SphereGeometry(4.5,6,4),retro({color:'#fff0b8', light:'none'})),-53,TOP+26.5,22);

  // On the wall
  put(new THREE.Mesh(new THREE.BoxGeometry(36,45,1),faced('poster',black)),-52,103,.6);
  box(52,3,16,wood,50,98,8);
  for (const x of [32,68]) box(2,6,10,beam,x,92,6);
  put(new THREE.Mesh(extrude(art.games,11,{inset:2}),skin('games')),42,101,14);
  put(new THREE.Mesh(extrude(art.trophy,4,{inset:1}),skin('trophy')),67,101,11);
  // The lights of the running PC
  const lights = new THREE.Group();
  for (const [x,y,z,w,h] of [[24.4,TOP+15.8,32.2,2.1,1.4],[-23.5,TOP+2,33.2,3,1.4]]) {
    const light = new THREE.Mesh(new THREE.PlaneGeometry(w,h),retro({color:'#63e6c4', light:'none'}));
    light.position.set(x,y,z);
    lights.add(light);
  }
  lights.visible = false;
  group.add(lights);
  // The glass covers the pixels 7 to 77 and 6 to 40 of the art, which has 84 x 50.
  const glass = {width:58*70/84, height:35*34/50, position:new THREE.Vector3(2,TOP+13+35*27/50,32.3)};
  return {group, lights, glass, lamp:bulb.position};
}
