import * as THREE from 'three';
import { Quads, canvas, texture } from './pixels.js';
import { pc, retro } from './retro.js';

// Cut the uniforms to the courier's scale. Each member has a different profile,
// a hand-painted face and a little business to attend to between deliveries.
const wardrobe = {
  samu:     {fur:'#8b4430', shade:'#512737', coat:'#267379', trim:'#6ce3c2', dark:'#153550', eyes:'#176584', hip:25},
  dago:     {fur:'#ad5532', shade:'#622638', coat:'#c53735', trim:'#ffb848', dark:'#661e34', eyes:'#82402c', hip:24},
  lobo:     {fur:'#50405c', shade:'#271f3d', coat:'#634aa3', trim:'#93bcff', dark:'#2a254d', eyes:'#42317e', hip:15},
  kartones: {fur:'#a05c31', shade:'#60352d', coat:'#ce7331', trim:'#ffda6d', dark:'#67372d', eyes:'#1b6661', hip:28}
};
const ink = '#16152b', white = '#fff3ce', skin = '#f1a66b', shadow = '#bf664c';
const edge = '#39465c', chrome = '#98c5ce', gold = '#ffb633';
const W = 128, H = 96;

// One page per expression. Only the eyelids and the mouth change, so the mesh and
// triangle ordering stay put. Solid facets sample individual swatches down the right.
function atlas(name,swatches,blink,talking) {
  const {fur,shade,coat,trim,dark,eyes} = wardrobe[name];
  const page = canvas(W,H), ctx = page.getContext('2d');
  const r = (color,x,y,w,h) => {
    ctx.fillStyle = color;
    ctx.fillRect(x,y,w,h);
  };
  swatches.forEach((y,color) => r(color,126,y,2,1));
  // Face. The two pale patches meet at the nose. The brow belongs to the expression.
  r(fur,0,0,32,24);
  r(shade,0,19,32,5);
  for (const right of [false,true]) {
    const x = right ? 16 : 3;
    r(shade,x-1,6,15,12);
    r(shadow,x,6,13,14);
    r(skin,x+1,7,11,12);
    r('#ffcb80',x+2,8,9,10);
    const u = x+(right ? 1 : 4), v = name === 'lobo' ? 11 : 10;
    r(shadow,u,17,8,1);
    if (!blink) {
      r(white,u,v,8,17-v);
      const pupil = u+(right ? 1 : 3)+(name === 'dago' ? 1 : 0);
      r(eyes,pupil,v,4,17-v);
      r(ink,pupil,v,4,16-v);
      r('#ffffff',pupil+2,v+1,1,1);
    } else r(shade,u,15,8,2);
    const slope = name === 'lobo' ? 1 : name === 'dago' ? -1 : right ? 0 : 1;
    const brow = name === 'samu' && right ? 7 : v-2;
    for (let i=0; i<10; i++) r(shade,u-1+i,brow+slope*Math.floor(((right ? 9-i : i)-2)/4),1,2);
    r('#d47750',right ? 25 : 4,17,3,2);
    if (name === 'kartones') {
      r(ink,x,10,13,2);
      r(ink,x+1,17,11,2);
      for (const at of [x,x+11]) r(ink,at,11,2,7);
      r('#83e1d7',x+2,12,2,1);
      r('#b7f4df',x+2,13,1,2);
    }
  }
  if (name === 'kartones') r(ink,14,12,4,2);
  // The muzzle wraps round a separate wedge which protrudes below the eyes.
  r(shadow,32,0,24,12);
  r(skin,33,1,22,9);
  r('#ffcb83',34,1,20,5);
  for (const x of [40,45]) r('#713638',x,2,3,2);
  const smile = name === 'dago' || name === 'samu';
  r('#642a33',38,7,12,talking ? 3 : 1);
  if (smile) {
    r('#642a33',49,6,2,1);
    r('#642a33',50,5,2,1);
    r(white,47,7,2,2);
  }
  if (talking) {
    r('#361a2b',39,7,10,2);
    r('#fa7760',41,9,6,1);
  }
  // Bomber jackets, zip, contrasting yoke, belt, brass teeth and breast pocket.
  r(dark,0,24,32,32);
  r(coat,1,25,30,26);
  r(trim,1,29,30,3);
  r(dark,14,24,3,27);
  r('#e2bd88',16,29,1,22);
  for (let i=0; i<7; i++) {
    r(dark,5+i,24+i,4,2);
    r(dark,23-i,24+i,4,2);
    r(trim,6+i,24+i,2,1);
    r(trim,23-i,24+i,2,1);
  }
  r(ink,3,36,9,10); r(coat,4,38,7,7); r(trim,4,36,7,2); r(gold,7,38,2,2);
  r(ink,1,50,30,5); r('#daa14c',12,50,8,5); r(edge,14,51,4,2);
  if (name === 'samu') {
    for (const x of [21,25]) { r(ink,x,36,3,11); r(gold,x,36,2,6); }
  } else if (name === 'lobo') {
    r(white,20,35,9,2); r(white,27,36,2,9); r(white,20,39,9,2); r(white,20,40,2,5); r(white,20,44,9,2);
  } else {
    for (let i=0; i<27; i++) {
      r('#391f2c',27-i,24+i,5,1);
      r('#9b5736',28-i,24+i,2,1);
    }
    r('#ffcb55',10,42,6,4); r(ink,12,43,2,2);
  }
  // A pair of battered, brass-rimmed goggles.
  r(ink,32,12,32,12);
  for (const x of [33,49]) {
    r('#ce6537',x,13,14,10); r('#ffcb57',x+1,13,12,8);
    r(ink,x+2,14,10,7); r('#186281',x+3,15,8,5);
    r('#87ebee',x+4,15,6,2); r(white,x+4,16,2,2);
  }
  // A paper map with a trail and a suspiciously convenient X.
  r('#925332',32,24,32,24); r('#f3c477',33,25,30,22);
  for (let i=0; i<9; i++) {
    r('#69874d',36+i,29+Math.floor(i/2),5,7);
    r('#39807b',53+i,39-i,2,5);
    r('#984532',38+i*2,41-Math.round(3*Math.sin(i*.65)),1,2);
  }
  for (let i=0; i<5; i++) {
    r('#b82d30',53+i,29+i,2,1); r('#b82d30',57-i,29+i,2,1);
  }
  r('#cd9554',47,25,1,22); r('#ffe29a',48,25,1,22);
  return texture(page);
}

const corners = [[1,.48],[.58,1],[-.58,1],[-1,.48],[-1,-.48],[-.58,-1],[.58,-1],[1,-.48]];
const down = new THREE.Vector3(0,-1,0);
export function createCrewMember(name) {
  const {fur,shade,coat,trim,dark,hip} = wardrobe[name];
  const material = retro({map:texture(canvas(W,H)),light:'tint',sortFaces:true});
  material.side = THREE.DoubleSide;
  const swatches = new Map(), parts = [];
  const uv = (x,y) => [x/W,1-y/H];
  // Each rigid part is a single batch of bevelled solids, as on the courier.
  function part(parent,x=0,y=0,z=0) {
    const quads = new Quads(), mesh = new THREE.Mesh(undefined,material);
    mesh.position.set(x,y,z);
    parent.add(mesh);
    parts.push({mesh,quads});
    // Rings are [height, half width, half depth, horizontal offset, depth offset].
    function shape(color,rings,print) {
      if (!swatches.has(color)) swatches.set(color,swatches.size);
      const solid = [uv(126.5,swatches.get(color)+.5)];
      const row = ([v,w,d,u=0,t=0]) => corners.map(([a,b]) => [u+w*a,v,t+d*b]);
      const top = rings[0][0], bottom = rings.at(-1)[0];
      let a = row(rings[0]);
      const lid = (ring,sign) => {
        for (const indices of [[0,1,2,3],[0,3,4,7],[4,5,6,7]]) quads.add(indices.map(i => ring[i]),[0,sign,0],solid);
      };
      lid(a,1);
      for (const ring of rings.slice(1)) {
        const b = row(ring);
        for (let i=0; i<8; i++) {
          const j = (i+1)%8, face = [b[j],b[i],a[i],a[j]];
          const normal = new THREE.Vector3().subVectors(new THREE.Vector3(...a[i]),new THREE.Vector3(...b[i]))
            .cross(new THREE.Vector3(b[j][0]-b[i][0],0,b[j][2]-b[i][2])).normalize();
          let coords = solid;
          if (print && i < 3) {
            const [u,v,w,h] = print;
            coords = face.map(([,y],n) => uv(u+.5+(w-1)*(.5+corners[n === 0 || n === 3 ? j : i][0]*.5),
              v+.5+(h-1)*(top-y)/(top-bottom)));
          }
          quads.add(face,normal.toArray(),coords);
        }
        a = b;
      }
      lid(a,-1);
    }
    function block(color,x,y,z,w,h,d,print) {
      shape(color,[[y+h/2,w/2,d/2,x,z],[y-h/2,w/2,d/2,x,z]],print);
    }
    return {mesh,shape,block};
  }

  const model = new THREE.Group(), body = part(model,0,hip), head = part(body.mesh,0,19,.4);
  const size = name === 'lobo' ? 1.12 : name === 'kartones' ? .93 : 1;
  body.shape(coat,[[20,5,4],[17,8*size,5],[6,6*size,5,0,.4],[0,7*size,5]], [0,24,32,32]);
  body.block(dark,0,0,0,14,5,10);
  body.block(fur,0,20,0,8,5,7);
  head.shape(fur,[[18,4,5,0,-1],[16,8,8],[10,9,8],[5,8,7.6],[1,5,5,0,1]], [0,0,32,24]);
  head.shape(skin,[[7,5.4,2.7,0,8.7],[5.3,6.6,3.8,0,9],[2.5,6,3.6,0,9],[.7,4.2,2.4,0,8]], [32,0,24,12]);
  for (const s of [-1,1]) {
    head.shape(shade,[[13,1.9,1.2,s*10],[11,3.8,2.3,s*10],[7,3.2,2,s*10],[5,1.5,1.3,s*10]]);
    head.block(shadow,s*10.4,9.3,1.9,4.5,5,1.4);
    head.block(skin,s*11,9.8,2.7,2,2,.7);
    head.shape(fur,[[9,2,2,s*7,4],[6,2.3,2.6,s*7.5,4],[3,.25,.25,s*10,3]]);
  }
  // A mechanic, a daredevil photographer, a very sore loser and an intrepid cartographer.
  const prop = part(body.mesh);
  if (name === 'samu') {
    for (const [x,v,lean] of [[-5,21,-4],[0,24,-3],[5,22,0]]) {
      head.shape(fur,[[v,.4,.6,x+lean,-5],[18,3.5,5,x,-.4],[15,4,5,x]]);
    }
    head.block(dark,0,14,0,18.3,3,16);
    head.block(ink,0,15,7,18,6,5,[32,12,32,12]);
    body.block(trim,0,19,0,14,3,12);
    body.shape(coat,[[18,2,1,-5,5],[12,2,1,-4,6],[9,.3,.3,-6,6]]);
    // Open-ended spanner. The grip pivots in his palm.
    prop.block(edge,0,3,0,2.8,19,2);
    prop.block(chrome,0,4,.9,1.7,16,.6);
    prop.block(chrome,0,12,0,6,3,2);
    for (const s of [-1,1]) prop.block(chrome,s*2.7,14,0,1.7,4,2);
  } else if (name === 'dago') {
    head.shape(coat,[[20,4,4],[18,8,8],[14,9.4,8.6]]);
    head.block(dark,0,14,0,19,2,18);
    head.block(coat,0,13,-10,16,1.5,14);
    head.block(gold,0,14,9,6,1.6,1);
    head.block(trim,0,20,0,3,1,3);
    body.block(trim,0,19,0,14,3,12);
    prop.block(ink,0,0,0,13,7.5,5);
    prop.block(chrome,0,2.5,0,13,1.5,5.4);
    prop.block(edge,1,0,3,6.4,6.4,3);
    prop.block(ink,1,0,5,5.2,5.2,1.4);
    prop.block('#4bcbd6',1,0,6,3,3,1);
    prop.block(white,1.6,.6,6.5,1.5,1.5,1);
    prop.block(gold,-4.5,4,0,2,1,2);
  } else if (name === 'lobo') {
    head.shape(shade,[[22,4,3,4,1],[19,8,7,1,2],[16,9,8,0,1],[14,7,7,0,1]]);
    for (const s of [-1,1]) {
      head.block(edge,s*10,15,-2,2,9,4);
      head.block(ink,s*12,9,0,4,11,9);
      head.block('#e95b37',s*13,9,0,4.6,8,7);
      head.block(gold,s*15.3,9,0,1,4,3);
    }
    head.block(edge,0,19,-2,21,2.5,4);
    body.block(dark,0,18,-5,17,6,10);
    prop.block('#bdb9ac',0,0,0,14,5.5,5);
    for (const [w,h] of [[1,3.5],[3.5,1]]) prop.block(ink,-3.6,0,2.6,w,h,.7);
    for (const s of [-1,1]) prop.block('#b53331',3.3+s,s*.6,2.6,1.6,1.6,.7);
  } else {
    head.shape(shade,[[23,1,1,7,-4],[20,5,5,3,-3],[17,8,7],[15,8.5,7.6]]);
    head.block('#246866',0,14,0,18.5,3,17);
    head.block(gold,0,14,8.7,4,3,1);
    body.block('#318688',0,19,0,16,4,14);
    body.block('#73422e',0,10,-7,17,22,8);
    for (const s of [-1,1]) body.block(gold,s*5,10,-11,2,20,1);
    body.block('#f7cb7b',0,21,-9,23,5,6);
    prop.block('#dda460',0,0,0,21,14,1,[32,24,32,24]);
    for (const s of [-1,1]) prop.block('#edc16e',s*10,0,0,2,15,2);
  }

  // Pose from elbows and hands. Independent forearms keep both thumbs on the pad
  // when Lobo banks, and keep the viewfinder at Dago's eye when he takes a shot.
  const sides = [-1,1];
  const limbs = sides.map(s => {
    const sleeve = part(body.mesh,s*8,16,0), forearm = part(body.mesh), hand = part(body.mesh);
    sleeve.shape(coat,[[2,2,2],[-1,3.8,4],[-8,3.1,3.3],[-10,2.4,2.6]]);
    sleeve.block(trim,0,-4,0,7.3,1.8,7.5);
    sleeve.block(dark,0,-9,0,6.6,2.5,6.6);
    forearm.shape(fur,[[1,2.8,3],[-8,2,2.2],[-10,2,2]]);
    forearm.block(name === 'samu' ? gold : dark,0,-8,0,5,3,5);
    hand.block(name === 'samu' ? '#b6753e' : skin,0,0,0,5,5.7,5.8);
    hand.block(shadow,-s*2,.7,1,1.8,3.2,3);
    const thigh = part(model,s*3.8,hip,0), shin = part(model), shoe = part(model);
    thigh.shape(edge,[[1,3.4,4],[-8,3.5,3.8],[-10,2.9,3.4]]);
    thigh.block(ink,s*3,-5,0,2,5,5);
    shin.shape('#29334c',[[.5,3,3.6],[-8,2.3,2.8],[-10,2.6,3]]);
    shin.block(dark,0,-9,0,6,3,7);
    shoe.block(ink,0,1.1,1.8,7.4,2,12.5);
    shoe.block(coat,0,3.1,1.4,7,3,11);
    shoe.block('#e3d6ae',0,2.9,6.4,6,2.4,2.4);
    shoe.block(trim,0,4.7,3,5,1,2);
    return {s,sleeve,forearm,hand,thigh,shin,shoe};
  });
  const tail = Array.from({length:7},(_,i) => {
    const link = part(model);
    link.shape(i === 6 ? skin : fur,[[.8,1.6,1.6],[-11,1.4,1.4]]);
    return link.mesh;
  });
  for (const {mesh,quads} of parts) mesh.geometry = quads.build();
  const faces = [0,1,2,3].map(i => atlas(name,swatches,i&1,i&2));
  material.image.value = faces[0];
  const delta = new THREE.Vector3();
  function join(mesh,from,to) {
    mesh.position.copy(from);
    delta.subVectors(to,from);
    mesh.scale.y = delta.length()/10;
    mesh.quaternion.setFromUnitVectors(down,delta.normalize());
  }
  const start = new THREE.Vector3(), middle = new THREE.Vector3(), end = new THREE.Vector3();
  let last = -1;
  function animate(seconds,look,speech,other) {
    const rate = pc.value ? 9 : 15, frame = Math.floor(seconds*rate);
    if (frame === last && seconds) return;
    last = frame;
    const t = frame/rate, wave = Math.sin(t*2.7), beat = Math.sin(t*5.4);
    const busy = Math.max(0,Math.sin(t*1.14-1.6)), breath = wave*.4;
    const blink = (t+hip*.1)%3.7 < .13;
    const speaking = speech?.speaker === name;
    const cue = seconds && speech?.cue;
    material.image.value = faces[Number(blink)+(frame && speaking && speech.mouth ? 2 : 0)];
    let turn = .16*wave, pitch = 0, roll = 0;
    const p = prop.mesh;
    body.mesh.position.y = hip+breath;
    if (name === 'samu') {
      // Inspect a loose nut, then give the wrench a twirl.
      const tap = cue === 'wrench' && speech.age < .32 ? Math.abs(Math.sin(speech.age*Math.PI/.16)) : 0;
      p.position.set(13,10+beat+tap*3,10);
      p.rotation.z = -.27+(speaking ? tap*.65 : busy*2*Math.PI);
      pitch = .17; turn = .25+wave*.15;
      body.mesh.rotation.z = .07;
    } else if (name === 'dago') {
      let photo = speaking ? 0 : THREE.MathUtils.smoothstep(busy,.15,.65);
      if (speech?.view === 'group') photo = 1;
      if (cue === 'shutter') photo = 1-THREE.MathUtils.smoothstep(speech.age,.08,.42);
      p.position.set(1,11+17*photo,11+5*photo);
      p.rotation.x = -.3+.3*photo;
      roll = -.14*(1-photo);
      turn *= 1-photo;
      body.mesh.rotation.y = Math.sin(t*1.4)*.16;
    } else if (name === 'lobo') {
      const mash = cue === 'buttons' && speech.age < .65 ? Math.sin(speech.age*31) : 0;
      p.position.set(0,9+beat*.55+mash*.9,14);
      p.rotation.z = wave*.23+mash*.11;
      roll = .18*wave; pitch = .22;
      body.mesh.rotation.z = .13*wave;
    } else {
      const lift = cue === 'unfold' ? THREE.MathUtils.smoothstep(speech.age,0,.4) : busy;
      p.position.set(0,9+lift*5,14);
      p.rotation.x = -.53;
      p.rotation.z = -.09+wave*.07;
      pitch = .25+busy*.12; turn = Math.sin(t*3)*.36;
      body.mesh.rotation.y = -.12;
    }
    const attention = speaking || other ? 1 : look;
    let gaze = turn*(1-attention);
    if (other) {
      // Trade glances across the deck but keep each character's hands on their work.
      const angle = Math.atan2(other.x-model.position.x,other.z-model.position.z);
      gaze = THREE.MathUtils.clamp(angle-model.rotation.y,-.75,.75);
    }
    head.mesh.rotation.set(pitch*(1-attention)+(speaking ? .085*beat : 0),gaze,roll+(speaking ? .08*wave : 0),'YXZ');
    for (const {s,sleeve,forearm,hand,thigh,shin,shoe} of limbs) {
      start.set(s*8,16,0);
      if (name === 'samu') {
        if (s > 0) { middle.set(13,6,1); end.copy(p.position); }
        else { middle.set(-15,8,0); end.set(-8,4,5); }
      } else {
        const grip = name === 'lobo' ? 7 : name === 'dago' ? 6 : 10;
        end.set(s*grip,0,0).applyEuler(p.rotation).add(p.position);
        middle.set(s*(name === 'dago' ? 14 : 12),end.y*.82-2,5);
      }
      join(sleeve.mesh,start,middle);
      join(forearm.mesh,middle,end);
      hand.mesh.position.copy(end);
      start.set(s*3.8,hip,0);
      if (name === 'lobo') {
        middle.set(s*9,13,12); end.set(s*9,0,17+s*4);
      } else if (name === 'dago') {
        middle.set(s*6,23,11); end.set(s*6,9,13+s*wave*6);
      } else {
        middle.set(s*4.4,hip*.55,1+s*2); end.set(s*5,0,s*3);
      }
      shoe.mesh.position.copy(end);
      shoe.mesh.rotation.y = .12*s;
      end.y += 4;
      join(thigh.mesh,start,middle);
      join(shin.mesh,middle,end);
    }
    start.set(0,hip+1,-4);
    for (let i=0; i<tail.length; i++) {
      const angle = -1+i*.84, curl = .28*Math.sin(t*2.6+i*.5);
      end.set(Math.cos(angle+curl)*6,Math.sin(angle+curl)*6,i ? -1 : -7).add(start);
      join(tail[i],start,end);
      start.copy(end);
    }
  }
  return {name,model,material,animate};
}
