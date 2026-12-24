import * as THREE from 'three';
import { Quads, canvas, crop, loadImage, pixelsOf, texture } from './pixels.js';
import { findMiddles, pc, retro } from './retro.js';

const WIDTH = 41, HEIGHT = 60;
const FRAMES = {front:0, back:26, side:36}; // frames of courier.png
const VIEWS = Object.keys(FRAMES);
const HIP = 26, KNEE = 14, SHOULDER = 47, ELBOW = 36, NECK = 48;

/* The three frames side by side. Transparent pixels take the colour of the nearest pixel in the row, because the corners
   of the model do not follow the outline of the sprite. */
function atlas(sheet, eyesClosed) {
  const out = canvas(WIDTH*3,HEIGHT), ctx = out.getContext('2d');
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
  const image = pixelsOf(out), source = image.data.slice();
  for (let y=0; y<HEIGHT; y++) for (let x=0; x<WIDTH*3; x++) {
    const start = Math.floor(x/WIDTH)*WIDTH;
    for (let d=0; d<WIDTH; d++) {
      const c = [x-d,x+d].find(at => at >= start && at < start+WIDTH && source[(y*WIDTH*3+at)*4+3] > 127);
      if (c === undefined) continue;
      image.data.set(source.subarray((y*WIDTH*3+c)*4,(y*WIDTH*3+c)*4+4),(y*WIDTH*3+x)*4);
      break;
    }
  }
  ctx.putImageData(image,0,0);
  return out;
}

export async function createCourier() {
  const sheet = await loadImage('/site-previews/pr-16/assets/rooms/courier.png');
  const open = texture(atlas(sheet)), closed = texture(atlas(sheet,true));
  const material = retro({map:open, light:'tint', cut:true, plainFaces:true});
  const uv = (view, column, row) => [(VIEWS.indexOf(view)*WIDTH+Math.max(.5,Math.min(WIDTH-.5,column)))/(WIDTH*3),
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

  let nervous = false;
  let phase = 0, frame = -1, scare = 0, fidget = 0, idle = 0, foot = 0;
  let headTurn = 0, headTilt = 0;
  const local = new THREE.Vector3();
  /* mode: 'idle', 'walk', 'climb' or 'use'. `target` is a point to look at, or null. Poses change 15 times per second.
     Returns true when a foot touches the ground. */
  function animate(dt, mode, time, target, talking) {
    phase = mode === 'walk' || mode === 'climb' ? (phase + dt*(mode === 'walk' ? 1.55 : 1.1)) % 1 : 0;
    idle = mode === 'idle' ? idle+dt : 0;
    scare = Math.max(0,scare-dt);
    const next = Math.floor(time*(pc.value ? 9 : 15));
    if (next === frame) return false;
    frame = next;
    const wave = Math.sin(phase*Math.PI*2), wave2 = Math.cos(phase*Math.PI*2);
    const swing = [wave,-wave], lift = [Math.max(0,wave2),Math.max(0,-wave2)];
    // After a few idle seconds he looks at his watch, taps a foot or scratches his cap, in turn.
    const cycle = idle % 7, busy = idle > 3 && cycle > 4.6;
    fidget = nervous ? 0 : busy ? 1+Math.floor(idle/7) % 3 : 0;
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
    if (nervous) turn = turn*.4+(Math.floor(time*1.7) % 2 ? .6 : -.6);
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
      // He wrings his hands.
      else if (nervous) { a = [-.85+(frame+i & 1)*.09,0,-side*.3]; b = -1.35; }
      if (scare > .25) { a = [-2.6,0,side*.5]; b = -.3; }
      upper.rotation.set(...a);
      lower.rotation.x = b;
      thighs[i].upper.rotation.x = c;
      thighs[i].lower.rotation.x = d;
    }
    if (nervous && mode === 'idle') thighs[1].upper.rotation.x = frame % 4 < 2 ? -.2 : 0;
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
  return {model, material, animate, startle() { scare = .8; }, worry(on) { nervous = on; }};
}
