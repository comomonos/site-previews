import * as THREE from 'three';
import * as paint from './cabin-art.js';
import { painter } from './cellar.js';
import { texture } from './pixels.js';
import { CELL, FRAMES, NAMES, createTroop } from './troop.js';

const { attribute, min, mix, positionView, positionWorld, texture:sampler, uniform, uv, vec2 } = THREE.TSL;
const HEIGHT = 164, STEP = 12, BACK = -130, FRONT = 156, SIDE = 200;
export const CAMERA = new THREE.Vector3(0,132,150); // the security camera, below the ceiling and opposite the window
const HATCH = {x:-10, z:14, w:50, d:36, deep:64};

/* The walls from the left to the right, each from its left end to its right end as seen from the room */
const WALLS = {
  left:[[-SIDE,FRONT],[-SIDE,-30]], entry:[[-SIDE,-30],[-130,BACK]], back:[[-130,BACK],[130,BACK]],
  corner:[[130,BACK],[SIDE,-30]], right:[[SIDE,-30],[SIDE,FRONT]]
};

/* The light on the floor. A map maker cut the floor into sectors and gave each its own shade, so pools and shadows have hard
   edges. Red, green and blue differ where a coloured light falls. */
function floorLight() {
  const scale = .5, {art, ctx} = painter(SIDE*2*scale,(FRONT-BACK)*scale,1);
  const area = (color, points) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [x,z] of points) ctx.lineTo((x+SIDE)*scale,(z-BACK)*scale);
    ctx.fill();
  };
  const pool = (color, x, z, r, sides = 8) => area(color,Array.from({length:sides},(_,i) => {
    const a = (i+.5)/sides*Math.PI*2;
    return [x+Math.cos(a)*r,z+Math.sin(a)*r*.8];
  }));
  const all = [[-SIDE,BACK],[SIDE,BACK],[SIDE,FRONT],[-SIDE,FRONT]];
  area('#5c5458',all);
  for (const [r,color] of [[112,'#7c7068'],[82,'#a89880'],[52,'#d8c4a0']]) for (const x of [-70,66]) pool(color,x,-38,r);
  pool('#dc9858',-108,-88,50);
  pool('#ffc070',-108,-94,30);
  area('#8494cc',[[-20,BACK],[36,BACK],[26,-78],[-44,-78]]);
  area('#a4b4ec',[[-12,BACK],[28,BACK],[18,-84],[-32,-84]]);
  pool('#80948c',HATCH.x,HATCH.z,42);
  // Shadows of the furniture, away from the lanterns
  const shadow = (...points) => area('rgba(16,8,20,.55)',points);
  shadow([-134,4],[-84,-14],[-70,16],[-124,46]);
  shadow([36,-10],[70,-14],[82,22],[44,34]);
  shadow([72,-14],[118,-14],[128,26],[80,30]);
  shadow([62,-126],[122,-126],[126,-92],[70,-88]);
  shadow([-98,-126],[-46,-126],[-42,-106],[-94,-104]);
  shadow([126,-126],[196,-34],[176,-26],[112,-106]);
  shadow([-160,-86],[-124,-100],[-112,-76],[-150,-58]);
  return texture(art);
}

/* The treehouse above Room 2 as a level of 1996: walls and floors in a few hard shades that get darker with the distance,
   small dirty textures and flat figures. It is a scene of its own that only the security camera sees. */
export function createCabin() {
  const scene = new THREE.Scene(), figures = [], changes = [];
  scene.background = new THREE.Color('#08060a');
  const lamps = [new THREE.Vector3(-86,130,-62),new THREE.Vector3(86,130,-62)], stove = new THREE.Vector3(-110,24,-108);
  const room = uniform(1); // dims all but the troop in the small picture, where only shapes can be read
  const distance = positionView.z.div(900).add(1.2).clamp(.4,1).mul(16).floor().div(16);
  const shade = attribute('level','float').mul(9).add(.5).floor().div(9).mul(distance);
  function solid({map, color = '#ffffff', glow = false, cut = false, tile} = {}) {
    const material = new THREE.MeshBasicNodeMaterial(), base = uniform(new THREE.Color(color));
    let plain = base;
    if (map) {
      const page = texture(map,tile);
      if (tile) { // Boards that run away from the camera would flicker without smaller copies.
        page.minFilter = THREE.NearestMipmapNearestFilter;
        page.generateMipmaps = true;
      }
      const image = sampler(page);
      plain = base.mul(image.rgb);
      if (cut) {
        material.opacityNode = image.a;
        material.alphaTest = .5;
        material.side = THREE.DoubleSide;
      }
    }
    material.colorNode = plain.mul(glow ? room : shade.mul(room));
    material.base = base.value;
    material.shaded = !glow;
    return material;
  }
  const add = (geometry, material, x, y, z, turn = 0, tip = 0) => {
    const mesh = new THREE.Mesh(geometry,material);
    mesh.position.set(x,y,z);
    mesh.rotation.set(tip,turn,0,'YXZ');
    scene.add(mesh);
    return mesh;
  };
  const cells = size => Math.max(1,Math.round(size/STEP));
  const plane = (w, h, tile, from = 0) => {
    const geometry = new THREE.PlaneGeometry(w,h,cells(w),cells(h)), at = geometry.attributes.uv;
    if (tile) for (let i=0; i<at.count; i++) at.setXY(i,(at.getX(i)*w+from)/tile,at.getY(i)*h/tile);
    return geometry;
  };
  const box = (material, x, y, z, w, h, d, turn) => add(new THREE.BoxGeometry(w,h,d,cells(w),cells(h),cells(d)),material,x,y+h/2,z,turn);
  const ball = (material, x, y, z, w, h = w, d = w) => {
    const mesh = add(new THREE.SphereGeometry(1,10,7),material,x,y,z);
    mesh.scale.set(w,h,d);
    return mesh;
  };
  const tube = (material, x, y, z, r, h, top = r) => add(new THREE.CylinderGeometry(top,r,h,10,cells(h)),material,x,y+h/2,z);
  /* A rod between two points */
  const rod = (material, from, to, r) => {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    const mesh = add(new THREE.CylinderGeometry(r,r,a.distanceTo(b),5),material,...a.clone().add(b).divideScalar(2).toArray());
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),b.sub(a).normalize());
    return mesh;
  };
  /* Places by wall: `along` from its left end, `out` into the room */
  const spot = (name, along, out = 0) => {
    const [[ax,az],[bx,bz]] = WALLS[name], long = Math.hypot(bx-ax,bz-az), dx = (bx-ax)/long, dz = (bz-az)/long;
    return {x:ax+dx*along-dz*out, z:az+dz*along+dx*out, turn:Math.atan2(-dz,dx), long};
  };
  const hang = (name, material, along, y, w, h, out = 1) => {
    const {x, z, turn} = spot(name,along,out);
    return add(plane(w,h),material,x,y,z,turn);
  };
  const mount = (name, material, along, y, w, h, d) => {
    const {x, z, turn} = spot(name,along,d/2);
    return box(material,x,y,z,w,h,d,turn);
  };

  const boards = solid({map:paint.planks(3,['#80502c','#704424','#8c5a34','#784a28']), tile:true});
  const wood = solid({map:paint.planks(21,['#a4703c','#986434','#ac7840','#9c6838'],true)});
  const beam = solid({map:paint.planks(12,['#583620','#4c2e1a','#603c24','#50321c'],true)});
  const bark = solid({map:paint.bark()}), crate = solid({map:paint.crate()});
  const iron = solid({map:paint.metal('#585c6c')}), black = solid({map:paint.metal('#34323c',16)});
  const dark = solid({color:'#2c1a14'}), brass = solid({color:'#d8a040'}), paper = solid({color:'#dcd8c8'});
  const red = solid({color:'#b02c24'}), yellow = solid({color:'#e8b828'}), teal = solid({color:'#28786c'}), green = solid({color:'#4c7c30'});

  // Walls with a skirting board and a rail, ceiling and beams
  let run = 0;
  for (const name of Object.keys(WALLS)) {
    const {long, turn} = spot(name,0), {x, z} = spot(name,long/2);
    add(plane(long,HEIGHT,112,run),boards,x,HEIGHT/2,z,turn);
    run += long;
    mount(name,beam,long/2,0,long,8,3);
    mount(name,beam,long/2,HEIGHT-10,long,10,6);
  }
  add(plane(SIDE*2,FRONT-BACK,112),boards,0,HEIGHT,(FRONT+BACK)/2,0,Math.PI/2);
  for (const x of [-124,-42,42,124]) box(beam,x,HEIGHT-11,(FRONT+BACK)/2,9,11,FRONT-BACK);
  for (const x of [-130,130]) box(beam,x,0,BACK+2,9,HEIGHT,9,Math.PI/4);

  // The floor, with a hole for the hatch
  const shape = new THREE.Shape(Object.values(WALLS).flat().map(([x,z]) => new THREE.Vector2(x,-z)));
  const {x:hx, z:hz, w:hw, d:hd, deep} = HATCH;
  shape.holes.push(new THREE.Path([[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v]) => new THREE.Vector2(hx+u*hw/2,-hz+v*hd/2))));
  const deck = new THREE.MeshBasicNodeMaterial(), ground = positionWorld.xz;
  deck.colorNode = sampler(texture(paint.planks(8,['#94602c','#845424','#a06a34','#8c5a2a'],true),true),ground.div(96)).rgb
    .mul(sampler(floorLight(),vec2(ground.x.add(SIDE).div(SIDE*2),ground.y.sub(FRONT).negate().div(FRONT-BACK))).rgb).mul(1.25).mul(distance).mul(room);
  add(new THREE.ShapeGeometry(shape),deck,0,0,0,0,-Math.PI/2);

  // The hatch: an iron frame, the shaft with the light of Room 2, the ladder and the open lid
  const shaft = solid({map:paint.shaft(), glow:true}), steel = solid({color:'#7ca8a8', glow:true}), rail = solid({color:'#8c90a0'});
  add(new THREE.PlaneGeometry(hw,deep),shaft,hx,-deep/2,hz-hd/2);
  for (const side of [-1,1]) add(new THREE.PlaneGeometry(hd,deep),shaft,hx+side*hw/2,-deep/2,hz,-side*Math.PI/2);
  add(new THREE.PlaneGeometry(hw,hd),solid({color:'#58d8c0', glow:true}),hx,-deep,hz,0,-Math.PI/2);
  for (const v of [-1,1]) {
    box(iron,hx,0,hz+v*(hd/2+3),hw+12,3,6);
    box(iron,hx+v*(hw/2+3),0,hz,6,3,hd);
    const x = hx+v*8, z = hz-hd/2+3;
    box(steel,x,-deep,z,2.4,deep,2.4);
    box(rail,x,0,z,2.4,20,2.4);
  }
  for (let y=-56; y<0; y+=9) box(steel,hx,y,hz-hd/2+3,16,2,2);
  for (const y of [5,14]) box(rail,hx,y,hz-hd/2+3,16,2,2);
  const lid = add(new THREE.BoxGeometry(hw+4,hd+2,3,4,3,1),solid({map:paint.lid()}),hx,21,hz-hd/2-13,0,-.32);
  for (const side of [-1,1]) rod(rail,[hx+side*(hw/2-1),30,hz-hd/2-13],[hx+side*(hw/2+3),3,hz+2],.8);
  lid.renderOrder = 1;

  // The entry: the main door in its frame, the carving above it, a mat, and the boxes of the courier
  const gate = 54, frame = name => (along, y, w, h) => mount(name,beam,along,y,w,h,7);
  hang('entry',solid({map:paint.door()}),gate,54,54,106,2);
  frame('entry')(gate-30,0,7,112);
  frame('entry')(gate+30,0,7,112);
  frame('entry')(gate,107,67,7);
  hang('entry',solid({map:paint.carving()}),gate,127,52,21,3);
  const mat = spot('entry',gate,24);
  add(plane(50,26),solid({map:paint.rug('#7c2018','#3c1014','#c89038')}),mat.x,.5,mat.z,mat.turn,-Math.PI/2);
  const boot = spot('entry',gate+42,14);
  box(crate,boot.x,0,boot.z,24,22,22,.5);
  box(crate,boot.x+2,22,boot.z,17,15,16,.2);
  for (let i=0; i<4; i++) add(new THREE.TorusGeometry(7,2,5,7,2),yellow,boot.x+2,37,boot.z-3+i*2.4,i*.3,.2);

  // The stove, with a kettle on it and a pipe to the roof
  const flames = paint.fire(), blaze = solid({map:flames, glow:true}), hearth = new THREE.PlaneGeometry(17,12);
  for (const [dx,dz] of [[-9,-9],[9,-9],[-9,9],[9,9]]) box(black,stove.x+dx,0,stove.z+dz,3,8,3);
  tube(black,stove.x,8,stove.z,15,34,13);
  tube(iron,stove.x,42,stove.z,16.5,3);
  tube(black,stove.x,45,stove.z-3,4.5,HEIGHT-45);
  tube(iron,stove.x,92,stove.z-3,6,4);
  const mouth = Math.atan2(CAMERA.x-stove.x,CAMERA.z-stove.z);
  box(iron,stove.x+Math.sin(mouth)*13,14,stove.z+Math.cos(mouth)*13,22,18,4,mouth);
  add(hearth,blaze,stove.x+Math.sin(mouth)*15.4,23,stove.z+Math.cos(mouth)*15.4,mouth);
  changes.push(time => {
    const frame = Math.floor(time*7)%3;
    for (let i=0; i<4; i++) hearth.attributes.uv.setX(i,(frame+i%2)/3);
    hearth.attributes.uv.needsUpdate = true;
  });
  ball(red,stove.x+4,51,stove.z+5,6.5,6,6.5);
  ball(brass,stove.x+4,57,stove.z+5,1.6);

  // Shelf with the games, and the posters of three adventures
  box(wood,-70,0,BACK+9,48,66,16);
  hang('back',solid({map:paint.books()}),60,33,44,62,17.4);
  box(teal,-82,66,BACK+9,16,5,11);
  box(solid({color:'#744098'}),-81,71,BACK+9,14,4,10);
  tube(red,-56,66,BACK+9,4,7,5);
  ball(green,-56,79,BACK+9,3,7,3);
  [paint.poster('#14284c','#28487c','#f0e0a0',{sun:12,dark:[[1,15,16,4],[4,8,1,8],[2,9,6,4]]}),
    paint.poster('#c84820','#f0a030','#ffe070',{sun:9,dark:[[7,8,5,8],[5,9,9,1],[1,16,16,3]]})]
    .forEach((map,i) => hang('back',solid({map}),40+i*26,104-i*4,24,33,1+i*.2));

  // The window to the sea with its curtains, and the sign
  const window = 10;
  hang('back',solid({map:paint.sea(), glow:true}),130+window,82,98,62);
  const ray = new THREE.Shape([[-19,101],[57,113],[57,90]].map(([x,y]) => new THREE.Vector2(x,y)));
  const flash = add(new THREE.ShapeGeometry(ray),new THREE.MeshBasicMaterial({color:'#fff0b0', transparent:true, opacity:.3, depthWrite:false}),0,0,BACK+1.6);
  changes.push(time => { flash.visible = time%4 < .6; });
  for (const dx of [-51,0,51]) box(wood,window+dx,50,BACK+3,dx ? 6 : 2.4,64,6);
  box(wood,window,112,BACK+4,112,5,8);
  box(wood,window,82,BACK+3,98,2.4,4);
  box(wood,window,45,BACK+10,118,5,20);
  rod(brass,[window-66,112,BACK+10],[window+66,112,BACK+10],1.6);
  for (const side of [-1,1]) add(plane(18,66),solid({map:paint.curtain(), color:'#ffffff'}),window+side*53,79,BACK+11,side*-.2);
  hang('back',solid({map:paint.sign()}),130+window,131,142,32,8);
  box(iron,-10,50,BACK+13,18,1.5,11);
  hang('back',solid({map:paint.code(), glow:true}),120,58,18,13,10);
  tube(red,window-34,50,BACK+13,3.4,7);

  // The television, the map of the expedition above it, and the tree that carries the house
  box(crate,92,0,BACK+17,50,22,26);
  box(wood,92,22,BACK+16,56,44,28);
  const show = solid({map:paint.beach(), glow:true}), game = solid({map:paint.gate(), glow:true});
  box(black,87,26,BACK+30,40,36,1.4);
  add(plane(35,31),show,87,44,BACK+31);
  for (const y of [54,46]) ball(brass,113,y,BACK+31,2.6);
  for (const side of [-1,1]) rod(rail,[92,66,BACK+14],[92+side*16,88,BACK+12],.9);
  hang('back',solid({map:paint.chart()}),130+96,108,50,32,1.4);
  changes.push(time => show.base.setScalar(Math.floor(time*6)%5 ? 1 : .8), time => game.base.setScalar([1,.88,1,.76][Math.floor(time*3)%4]));
  tube(bark,140,0,BACK+22,17,HEIGHT,14);
  for (const [dx,dz,turn] of [[-12,10,.4],[10,12,-.4]]) rod(bark,[140,16,BACK+22],[140+dx*1.7,0,BACK+22+dz*1.7],5).rotation.y += turn;
  const hanging = solid({map:paint.leaves(7,true), cut:true}), bush = solid({map:paint.leaves(11), cut:true});
  for (const [x,z,w] of [[140,BACK+42,62],[112,BACK+34,40],[-150,-84,46],[-22,BACK+16,34]]) add(plane(w,w*.6),hanging,x,HEIGHT-8-w*.3,z);

  // The giant Game Boy
  mount('corner',solid({color:'#4c2880'}),53,0,66,128,16);
  hang('corner',solid({map:paint.handheld()}),53,64,66,128,16.6);
  hang('corner',game,53,93,48,50,17);

  // Samu's monitor on two books, with the duck that reviews his code
  const beige = solid({map:paint.metal('#b0a078',10)});
  const desk = {x:-108, z:2, turn:.7}, ahead = (out, side = 0) => [desk.x+out*Math.sin(desk.turn)+side*Math.cos(desk.turn),desk.z+out*Math.cos(desk.turn)-side*Math.sin(desk.turn)];
  box(teal,desk.x,0,desk.z,40,3,30,desk.turn);
  box(red,desk.x,3,desk.z,37,3,28,desk.turn+.06);
  box(beige,desk.x,6,desk.z,36,34,26,desk.turn);
  const [bx,bz] = ahead(13.2), [cx,cz] = ahead(13.6);
  add(plane(30,24),black,bx,25,bz,desk.turn);
  add(plane(26,20),solid({map:paint.code(), glow:true}),cx,25,cz,desk.turn);
  ball(yellow,desk.x,44,desk.z,6.5,5,5);
  ball(yellow,desk.x+4,51,desk.z+1,4);
  box(solid({color:'#e07020'}),desk.x+8.5,49,desk.z+2,4,2,3,.2);
  tube(red,-52,0,-14,3.6,8);

  // Lobo's rug, with cartridges and an old console
  const rugs = add(new THREE.CircleGeometry(1,20),solid({map:paint.rug('#8c1c18','#c8482c','#d89c38',true)}),36,.5,-52,0,-Math.PI/2);
  rugs.scale.set(62,44,1);
  for (let i=0; i<6; i++) box([paper,red,yellow,teal][i%4],108,i*3.6,-62,13,3.4,10,i*.35);

  // Kartones's camp: a crate as a desk, and a gopher that looks at his Game Boy
  box(crate,58,0,6,30,32,28,.12);
  box(iron,60,32,6,16,1.6,12,.12);
  add(plane(17,13),solid({map:paint.code(), glow:true}),52,40,6,.7);
  tube(red,48,32,16,3,6);
  box(solid({color:'#a8a8b0'}),67,32,17,8,12,3,-.2);
  box(solid({color:'#88a028', glow:true}),67,38,18.8,5.5,4.5,.4,-.2);
  const [gx,gz] = [84,-86], blue = solid({color:'#3890b8'}), white = solid({color:'#f0ece0'});
  ball(blue,gx,15,gz,10,16,9);
  for (const side of [-1,1]) {
    ball(white,gx+side*4.6,22,gz+7,4,4.4,2.4);
    ball(dark,gx+side*4.2,22,gz+9.4,1.6,1.8,.8);
    ball(blue,gx+side*8,30,gz,3);
  }
  box(white,gx,13,gz+9,3.4,4,1);

  // The bed of the troop and the task board on the left, more crates on the right. They come into view when the camera turns.
  box(wood,-176,0,34,44,20,96);
  box(solid({map:paint.plaid()}),-176,20,40,42,7,80);
  box(paper,-176,20,-6,34,9,16);
  hang('left',solid({map:paint.notes()}),124,96,66,42,1.4);
  for (const [x,y,z,s,turn] of [[176,0,-4,34,.1],[178,0,38,38,-.1],[174,34,0,26,.4]]) box(crate,x,y,z,s,s,s,turn);
  hang('right',solid({map:paint.poster('#44207c','#241040','#b0a8c8',{sun:9,dark:[[1,16,16,3],[4,9,10,1]]})}),54,100,38,51,1.4);
  for (const [x,z,w] of [[-160,-14,50],[158,-40,46],[-46,BACK+22,24]]) {
    tube(solid({color:'#a05030'}),x,0,z,w*.16,w*.26,w*.2);
    add(plane(w,w*.7),bush,x,w*.55,z);
  }

  // Lanterns, and a string of small lights from beam to beam
  const flame = solid({color:'#ffc860', glow:true}), core = solid({color:'#fff4c0', glow:true});
  for (const {x,y,z} of lamps) {
    rod(dark,[x,HEIGHT,z],[x,y+8,z],.9);
    tube(black,x,y+6,z,7,5,2);
    tube(flame,x,y-7,z,5,13);
    box(core,x,y-5,z+4.6,3.4,8,1);
    for (const side of [-1,1]) box(black,x+side*5.4,y-7,z+2,1.4,13,1.4);
    tube(black,x,y-10,z,7,3);
  }
  const bulbs = ['#ff5030','#ffc838','#50d868','#50a8ff'].map(color => solid({color, glow:true}));
  const wire = u => [u*170,HEIGHT-9-Math.sin(((u+1)*2%1)*Math.PI)*6,-96+Math.abs(u)*20];
  for (let i=0; i<32; i++) {
    const at = wire(i/16-1);
    rod(dark,at,wire((i+1)/16-1),.7);
    if (i%2) ball(bulbs[(i-1)/2%4],at[0],at[1]-2.5,at[2],2.2,2.8,2.2);
  }
  changes.push(time => bulbs.forEach((bulb,i) => bulb.base.setStyle(['#ff5030','#ffc838','#50d868','#50a8ff'][i]).multiplyScalar(Math.floor(time*1.5)%4 === i ? .35 : 1)));

  // One value of light for each corner
  const point = new THREE.Vector3(), normal = new THREE.Vector3(), way = new THREE.Vector3();
  const lights = [...lamps.map(at => ({at, power:1.35, radius:230})),{at:stove.clone().add(new THREE.Vector3(12,4,26)), power:.8, radius:90},
    {at:new THREE.Vector3(10,100,120), power:.62, radius:260},{at:new THREE.Vector3(hx,8,hz), power:.5, radius:70}];
  const level = facing => lights.reduce((sum,{at, power, radius}) => {
    way.copy(at).sub(point);
    const far = way.length();
    const angle = facing ? Math.max(0,way.dot(normal)/(far || 1))*.8+.2 : .8;
    return sum+power*angle*Math.max(0,1-far/radius)**1.4;
  },.2);
  scene.updateMatrixWorld(true);
  scene.traverse(mesh => {
    if (!mesh.material?.shaded) return;
    const {position, normal:normals} = mesh.geometry.attributes, values = new Float32Array(position.count);
    for (let i=0; i<position.count; i++) {
      point.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);
      normal.fromBufferAttribute(normals,i).transformDirection(mesh.matrixWorld);
      values[i] = Math.min(1.3,level(true));
    }
    mesh.geometry.setAttribute('level',new THREE.BufferAttribute(values,1));
  });

  // The troop, as flat sprites with a dark outline on a dark spot
  const troop = createTroop(), under = new THREE.MeshBasicMaterial({color:'#000000', transparent:true, opacity:.45, depthWrite:false});
  const beat = {samu:time => Math.floor(time*7)%4, lobo:time => Math.floor(time*4)%4,
    dago:time => time%6 > 5.2 ? 3 : Math.floor(time*1.5)%2, kartones:time => Math.floor(time*.8)%4};
  const texel = [1/(CELL.width*FRAMES),1/(CELL.height*NAMES.length)];
  for (const [name,x,y,z,size] of [['samu',-68,0,8,1.08],['lobo',36,1,-54,1.15],['dago',42,34,BACK+22,1.1],['kartones',98,0,8,1.08]]) {
    const row = NAMES.indexOf(name), geometry = new THREE.PlaneGeometry(CELL.width*size,CELL.height*size).translate(0,(CELL.height/2-7)*size,0);
    const image = sampler(troop.texture), light = uniform(1), material = new THREE.MeshBasicNodeMaterial({alphaTest:.5});
    const beside = (u, v) => sampler(troop.texture,uv().add(vec2(u*texel[0],v*texel[1]))).a;
    const inside = min(min(beside(1,0),beside(-1,0)),min(beside(0,1),beside(0,-1)));
    point.set(x,y+40,z);
    light.value = THREE.MathUtils.clamp(Math.round(level(false)*9)/9+.2,.85,1.2);
    material.colorNode = image.rgb.mul(light).mul(mix(.22,1,inside));
    material.opacityNode = image.a;
    add(geometry,material,x,y,z,y > 9 ? 0 : Math.atan2(CAMERA.x-x,CAMERA.z-z)*.6);
    if (y < 9) add(new THREE.CircleGeometry(23*size,10),under,x,y+.8,z,0,-Math.PI/2).scale.y = .6;
    figures.push({name, at:new THREE.Vector3(x,y+34*size,z), show(time) {
      const column = beat[name](time), at = geometry.attributes.uv;
      // The first row of a render target is at the top.
      for (let i=0; i<4; i++) at.setXY(i,(column+i%2)/FRAMES,(row+(i > 1 ? 1 : 0))/NAMES.length);
      at.needsUpdate = true;
    }});
  }
  let drawn = false;
  return {
    scene, figures,
    update(renderer, time, near) {
      room.value = near ? 1 : .22;
      if (!drawn) troop.render(renderer);
      drawn = true;
      for (const figure of figures) figure.show(time);
      for (const change of changes) change(time);
    }
  };
}
