import * as THREE from 'three';
import { Quads, canvas, loadImage, texture } from './pixels.js';
import { findMiddles, pc, retro } from './retro.js';

const WIDTH = 41, HEIGHT = 60;
const FRAMES = {front:0, back:26, side:36}; // frames of courier.png
const VIEWS = Object.keys(FRAMES);
const SPRITE_WIDTH = WIDTH*VIEWS.length;
const HIP = 26, KNEE = 14, SHOULDER = 47, ELBOW = 36, NECK = 48;

/* The three frames side by side. Transparent pixels take the colour of the nearest pixel in the row, because the corners
   of the model do not follow the outline of the sprite. */
function atlas(sheet, eyesClosed) {
  const page = canvas(SPRITE_WIDTH+80,HEIGHT), ctx = page.getContext('2d');
  VIEWS.forEach((name,i) => ctx.drawImage(sheet,FRAMES[name]*WIDTH,0,WIDTH,HEIGHT,i*WIDTH,0,WIDTH,HEIGHT));
  // The front view reaches around the corner of the head, so the side view must not show a second eye.
  ctx.fillStyle = '#cd8a63';
  ctx.fillRect(2*WIDTH+21,6,2,1);
  // The sprite has eyes of one pixel. Larger eyes read from the far cameras.
  for (const [pupil,white] of [[18,17],[23,24]]) {
    ctx.fillStyle = eyesClosed ? '#cd8a63' : '#fff4e0';
    ctx.fillRect(white,6,1,2);
    ctx.fillStyle = eyesClosed ? '#cd8a63' : '#0b0f1c';
    ctx.fillRect(pupil,6,1,2);
    ctx.fillStyle = '#6e3a34';
    if (eyesClosed) ctx.fillRect(Math.min(pupil,white),7,2,1);
  }
  const image = ctx.getImageData(0,0,SPRITE_WIDTH,HEIGHT), source = image.data.slice();
  for (let y=0; y<HEIGHT; y++) for (let x=0; x<SPRITE_WIDTH; x++) {
    const start = Math.floor(x/WIDTH)*WIDTH;
    const offset = column => (y*SPRITE_WIDTH+column)*4;
    for (let d=0; d<WIDTH; d++) {
      const c = [x-d,x+d].find(at => at >= start && at < start+WIDTH && source[offset(at)+3] > 127);
      if (c === undefined) continue;
      image.data.set(source.subarray(offset(c),offset(c)+4),offset(x));
      break;
    }
  }
  ctx.putImageData(image,0,0);
  // Fit the painted polygon faces beside the three sprites on one texture page.
  ctx.translate(SPRITE_WIDTH,0);
  const rect = (color,x,y,w,h) => {
    ctx.fillStyle = color;
    ctx.fillRect(x,y,w,h);
  };
  uniform(rect);
  portrait(rect,eyesClosed);
  return page;
}

function uniform(rect) {
  // Yellow delivery case. The corners wrap over the webbing. The lid has its own shipping label.
  for (const [x,w] of [[0,32],[32,20]]) {
    rect('#803e1f',x,0,w,32);
    rect('#e59027',x+1,1,w-2,29);
    rect('#ffc639',x+2,2,w-4,25);
    rect('#ffdf56',x+3,4,w-6,13);
    rect('#8d4a20',x,6,w,2);
    rect('#fff391',x,1,w,2);
    rect('#ffdc3d',x+2,28,w-4,1);
    for (const u of [x+4,x+w-7]) {
      rect('#452e2c',u,0,3,32);
      rect('#745449',u,1,1,29);
      rect('#222033',u-1,6,5,7);
      rect('#d5b078',u-1,7,5,2);
      rect('#ac8565',u,10,3,1);
    }
  }
  rect('#c47523',0,32,32,20);
  rect('#ffdb52',1,33,30,18);
  for (const u of [4,25]) rect('#543d35',u,32,3,20);
  rect('#fff2c4',10,37,12,8);
  for (const u of [11,12,14,16,19,20]) rect('#564754',u,40,1,4);
  // Envelope mark
  rect('#422f34',9,12,14,10);
  rect('#fff3bc',10,13,12,8);
  for (let i=0; i<12; i++) rect('#74452c',10+i,18-Math.floor(Math.abs(5.5-i)*.8),1,1);
  // Jacket with a folded collar and shoulder straps
  rect('#213963',32,32,28,28);
  rect('#345487',33,34,26,12);
  rect('#101932',45,33,2,26);
  rect('#6884aa',47,40,1,16);
  for (const u of [35,54]) {
    rect('#18162d',u,32,3,28);
    rect('#bd7f38',u,33,1,24);
    rect('#f1c96a',u,43,3,2);
  }
  for (let i=0; i<6; i++) {
    rect('#c97850',40+i,32+i,12-i*2,1);
    rect('#6786ac',38+i,33+i,3,2);
    rect('#6786ac',51-i,33+i,3,2);
  }
  rect('#ffd158',48,41,5,3);
  rect('#131932',39,46,5,5);
  rect('#446795',39,46,5,1);
  rect('#151423',32,56,28,4);
  rect('#d3a360',43,56,6,3);
}

function portrait(rect, closed) {
  // Cap, brim shadow and sideburns wrap around the three forward-facing facets.
  rect('#622f28',52,0,24,24);
  rect('#bd7153',54,9,20,13);
  rect('#e29763',56,11,16,10);
  rect('#f6b778',57,11,14,6);
  rect('#2b2029',52,0,24,12);
  rect('#17325a',52,0,24,10);
  rect('#2e578a',54,1,20,7);
  rect('#5383a8',55,1,18,2);
  rect('#ffcd54',61,4,6,3);
  rect('#ffe28a',60,4,8,1);
  for (const x of [57,67]) {
    rect('#502928',x,11,4,1);
    if (closed) rect('#61322c',x,15,4,1);
    else {
      rect('#fff4da',x,12,4,4);
      rect('#221932',x < 64 ? x+2 : x,12,2,4);
    }
  }
  rect('#6c3430',61,18,6,1);
  rect('#7c4138',67,17,1,1);
  rect('#f6af75',62,19,4,1);
}

export async function createCourier() {
  const sheet = await loadImage('/site-previews/pr-20/assets/rooms/courier.png');
  const open = texture(atlas(sheet)), closed = texture(atlas(sheet,true));
  const material = retro({map:open, light:'tint', cut:true, plainFaces:true, sortFaces:true});
  const uv = (view, column, row) => [(VIEWS.indexOf(view)*WIDTH+Math.max(.5,Math.min(WIDTH-.5,column)))/open.image.width,
    1-Math.max(.5,Math.min(HEIGHT-.5,row))/HEIGHT];

  /* Joins rings into a limb. A ring is [height, centre x, centre z, radius x, radius z, row of the sprite]. Heights and
     centres are relative to the joint. `columns` maps a corner to a column: the sprite shows the limb at another size. */
  function limb(rings, columns, caps = true) {
    const quads = new Quads();
    const corners = ([y,cx,cz,rx,rz,row]) => [[1,.5],[.5,1],[-.5,1],[-1,.5],[-1,-.5],[-.5,-1],[.5,-1],[1,-.5]]
      .map(([x,z]) => ({at:[cx+x*rx,y,cz+z*rz], x, z, row}));
    const quad = (points, normal, view) => quads.add(points.map(p => p.at),normal,points.map(p => uv(view,...columns(view,p.x,p.z,p.row))));
    for (let i=0; i<rings.length-1; i++) {
      const top = corners(rings[i]), bottom = corners(rings[i+1]);
      for (let k=0; k<8; k++) {
        const n = (k+1) % 8, x = top[k].x+top[n].x, z = top[k].z+top[n].z, length = Math.hypot(x,z);
        quad([bottom[n],bottom[k],top[k],top[n]],[x/length,0,z/length],Math.abs(x) > Math.abs(z)*1.01 ? 'side' : z > 0 ? 'front' : 'back');
      }
    }
    if (caps) for (const [ring,up] of [[rings[0],1],[rings.at(-1),-1]]) {
      const c = corners(ring);
      for (const [a,b,d,e] of [[0,1,2,3],[0,3,4,7],[4,5,6,7]]) {
        const points = [c[a],c[b],c[d],c[e]];
        quad(up > 0 ? points.reverse() : points,[0,up,0],'front');
      }
    }
    const mesh = new THREE.Mesh(quads.build(),material);
    mesh.material.side = THREE.DoubleSide;
    return mesh;
  }
  const spread = (center, half, sideCenter, sideHalf) => (view, x, z, row) =>
    [view === 'side' ? sideCenter+z*sideHalf : view === 'back' ? 41-center-x*half : center+x*half, row];
  const at = (mesh, x, y, z = 0) => {
    mesh.position.set(x,y,z);
    return mesh;
  };

  const model = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group();
  // The head is a third larger than in the sprite. A small picture needs a face that reads.
  const face = spread(20.5,4.6,20.5,4.4);
  head.add(limb([[14.5,0,-.5,4,4.5,1.2],[12.8,0,0,6.8,7,2],[9,0,0,7.4,7.4,4.4],[8.6,0,0,7,7,5.2],[4,0,.3,7,7,8.6],[0,0,.8,4.6,5.4,11]],face));
  head.add(limb([[9.9,0,10,5.6,4.4,4.4],[8.9,0,10,5.6,4.6,4.5]],() => [17,4.5]));     // visor
  head.add(limb([[6.4,0,7.4,1,1,6.5],[3.8,0,8,1.8,1.9,8]],() => [21,7.5]));           // nose
  for (const side of [-1,1]) head.add(limb([[7,side*7.3,-.5,.9,1.6,6.5],[3.6,side*7.3,-.5,.7,1.2,8]],() => [19.5,8.4]));
  at(head,0,NECK);
  head.rotation.order = 'YXZ';

  const torso = at(limb([[48.6,0,0,3.4,3,11.2],[47.4,0,0,7,4.6,12.4],[42,0,.2,7.4,5.4,18],[33,0,0,6,4.6,27],[25.4,0,0,6.6,4.8,33.6]],
    (view, x, z, row) => view === 'side' ? [x > 0 ? 17 : 16.4,row] : spread(20.5,5.2,20.5,4)(view,x,z,row)),0,0);
  const parcel = limb([[48,0,-9.6,7.6,5,13.4],[31,0,-9.6,7.6,5,28]],(view, x, z, row) =>
    view === 'side' ? [12.5-z*3.2,Math.min(26,row)] : [20.5+x*6.2,row]);
  // The front view of the box is hidden behind the body, and the sprite has no picture of the lid.
  const uvs = parcel.geometry.attributes.uv, normals = parcel.geometry.attributes.normal;
  for (let i=0; i<uvs.count; i++) if (normals.getZ(i) > .3 || Math.abs(normals.getY(i)) > .9) uvs.setXY(i,...uv('back',18,normals.getY(i) > .9 ? 13.5 : 18));
  body.add(torso,parcel,head);

  const arms = [], thighs = [];
  for (const side of [-1,1]) {
    const column = side < 0 ? 12.3 : 28;
    const sleeve = at(limb([[1.6,0,0,2.2,2.6,11.5],[-1,side*.6,0,3.3,3.5,14],[-9,side*.9,0,3.2,3.4,20.4],[-11,side*.9,0,2.2,2.4,22.4]],spread(column,1.6,20,2.6)),side*8.4,SHOULDER);
    const hand = at(limb([[.8,0,0,2,2.2,22.4],[-6,0,0,1.9,2.1,27],[-8,0,.3,2.9,3,29],[-12,0,.6,2.8,2.9,32],[-14,0,.6,1.6,1.8,33.4]],
      spread(side < 0 ? 12 : 28.4,1.3,22.4,1.2)),side*.9,ELBOW-SHOULDER);
    sleeve.add(hand);
    arms.push({upper:sleeve, lower:hand, side});
    body.add(sleeve);
    const thigh = at(limb([[1.5,0,0,3.2,4,33.8],[-5,0,0,3.3,3.8,40],[-12,0,0,2.7,3.2,46]],spread(side < 0 ? 17 : 24,2.4,19.5,2.8)),side*3.5,HIP);
    const shin = at(limb([[.6,0,0,2.7,3.2,46],[-5,0,-.3,2.9,3.1,50],[-11,0,0,2.4,2.7,55.6]],spread(side < 0 ? 17 : 24,2.4,19.5,2.8)),0,KNEE-HIP);
    shin.add(limb([[-10,0,0,2.8,3.4,57.4],[-12,0,1.6,3.5,5.8,58],[-14,0,2,3.7,6.4,59.4]],spread(side < 0 ? 17 : 24,2,21,4)));
    thigh.add(shin);
    thighs.push({upper:thigh, lower:shin});
    model.add(thigh);
  }
  model.add(body);
  // Plain polygons everywhere, except for the front of the face.
  model.traverse(part => {
    if (part.isMesh) findMiddles(part.geometry,part === head.children[0] ? (normal,i) => normal.getZ(i) > .5 : undefined);
  });
  // The PC samples 'middle', already taken from the sprite. Only the textured faces use these UVs.
  const skull = head.children[0];
  for (const mesh of [parcel,torso,skull]) {
    const {position,normal,uv} = mesh.geometry.attributes;
    for (let i=0; i<position.count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
      let u,v;
      if (mesh === skull) {
        if (normal.getZ(i) < .5) continue;
        u = 64+x*1.52;
        v = 23.5-y*1.58;
      } else if (mesh === torso) {
        if (normal.getZ(i) < .5) continue;
        u = 46+x*1.83;
        v = 32.5+(48.6-y)*1.15;
      } else if (Math.abs(normal.getY(i)) > .5) {
        u = 16-x*2;
        v = 42+(z+9.6)*1.9;
      } else {
        u = Math.abs(normal.getX(i)) > .9 ? 42+(z+9.6)*1.9 : 16-x*2;
        v = .5+(48-y)*31/17;
      }
      uv.setXY(i,(SPRITE_WIDTH+u)/open.image.width,1-v/HEIGHT);
    }
  }

  let phase = 0, frame = -1, scare = 0, fidget = 0, idle = 0, foot = 0;
  const kickDuration = .23;
  let kicking = 0, boot = 0;
  function kick() {
    // Extend the boot that's swinging forward on the next pose.
    boot = Math.floor(((phase+.08)%1)*2);
    kicking = kickDuration;
  }
  let headTurn = 0, headTilt = 0;
  const local = new THREE.Vector3();
  /* mode: 'idle', 'walk', 'climb' or 'use'. `target` is a point to look at, or null.
     Returns true when a foot touches the ground. */
  function animate(dt, mode, time, target, talking) {
    phase = mode === 'walk' || mode === 'climb' ? (phase + dt*(mode === 'walk' ? 1.55 : 1.1)) % 1 : 0;
    idle = mode === 'idle' ? idle+dt : 0;
    scare = Math.max(0,scare-dt);
    kicking = Math.max(0,kicking-dt);
    const next = Math.floor(time*(pc.value ? 9 : 15));
    if (next === frame) return false;
    frame = next;
    const wave = Math.sin(phase*Math.PI*2), wave2 = Math.cos(phase*Math.PI*2);
    const swing = [wave,-wave], lift = [Math.max(0,wave2),Math.max(0,-wave2)];
    // After a few idle seconds he looks at his watch, taps a foot or scratches his cap, in turn.
    const cycle = idle % 7, busy = idle > 3 && cycle > 4.6;
    fidget = busy ? 1+Math.floor(idle/7) % 3 : 0;
    let turn = 0, tilt = 0;
    if (target) {
      local.copy(target);
      model.worldToLocal(local);
      const angle = Math.atan2(local.x,local.z);
      if (Math.abs(angle) < 1.9) {
        turn = THREE.MathUtils.clamp(angle,-1.15,1.15);
        tilt = THREE.MathUtils.clamp(-Math.atan2(local.y-NECK-8,Math.hypot(local.x,local.z)),-.6,.5);
      }
    }
    if (fidget === 1) { turn = -.35; tilt = .45; }
    headTurn += (turn-headTurn)*.35;
    headTilt += (tilt-headTilt)*.35;
    head.rotation.set(headTilt+(talking && frame % 3 ? .09 : 0),headTurn,mode === 'walk' ? wave*.06 : 0);
    material.image.value = scare === 0 && time % 3.7 < .14 ? closed : open;

    for (const i of [0,1]) {
      const {upper, lower, side} = arms[i];
      let a = [0,0,side*.1], b = -.15, c = 0, d = 0;
      if (mode === 'walk') { a = [.75*swing[i],0,side*.12]; b = -.55-.3*lift[i]; c = -.7*swing[i]; d = 1.15*lift[i]; }
      else if (mode === 'climb') { a = [-2.5+.45*swing[i],0,side*.05]; b = -.6-.3*swing[i]; c = -.75-.5*swing[i]; d = 1.1+.6*swing[i]; }
      else if (mode === 'use') { a = [-1,0,-side*.15]; b = -.75+(Math.sin(time*9+i*2) > .4 ? .2 : 0); }
      else if (fidget === 1 && i === 0) { a = [-.75,.5,-.2]; b = -1.5; }
      else if (fidget === 3 && i === 1) { a = [-2.5,0,-.1+(frame % 4 < 2 ? .14 : 0)]; b = -1.1; }
      if (scare > .25) { a = [-2.6,0,side*.5]; b = -.3; }
      if (kicking && i === boot && (mode === 'walk' || mode === 'idle')) {
        const flick = Math.sin(Math.PI*kicking/kickDuration);
        c += (-.92-c)*flick*.8;
        d *= 1-flick*.94;
      }
      upper.rotation.set(...a);
      lower.rotation.x = b;
      thighs[i].upper.rotation.x = c;
      thighs[i].lower.rotation.x = d;
    }
    if (fidget === 2) thighs[1].upper.rotation.x = frame % 6 < 3 ? -.16 : 0;
    const breath = Math.sin(time*2.4)*.012;
    body.scale.set(1,1+breath,1);
    body.position.y = mode === 'walk' ? Math.abs(wave)*-1.4 : 0;
    body.rotation.set(mode === 'walk' ? .09 : 0,mode === 'walk' ? wave*.12 : 0,0);
    model.children.forEach(part => { part.position.y = part === body ? body.position.y : HIP; });
    const hop = scare > .3 ? Math.sin((scare-.3)/.5*Math.PI)*9 : 0;
    for (const part of model.children) part.position.y += Math.max(0,hop);
    const half = Math.floor(phase*2);
    if (half === foot || phase === 0) return false;
    foot = half;
    return true;
  }
  return {model, material, animate, kick, startle() { scare = .8; }};
}
