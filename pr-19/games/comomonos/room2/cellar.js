import * as THREE from 'three';
import { canvas, texture } from './pixels.js';
import { createSign } from './lab.js';
import { CIRCUITS, lightAt, retro } from './retro.js';

const { float, floor, screenUV, sin, texture:sampler, uniform, uv, vec2, vec3 } = THREE.TSL;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const STEP = 10;      // Distance between two samples of the baked light, close to the light maps of 1996
const SLAB = 60;      // Size of a flagstone, 64 texels of the page

/* A canvas with the tools for pixel art in code */
export function painter(width, height, seed) {
  const art = canvas(width,height), ctx = art.getContext('2d');
  const random = () => (seed = seed*16807 % 2147483647)/2147483647;
  const rect = (color, x, y, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x),Math.round(y),w,h);
  };
  /* A crack or a trickle: single texels on a wandering path */
  const crawl = (color, x, y, steps, dx, dy) => {
    for (let i=0; i<steps; i++) {
      rect(color,x,y,1,1);
      x += dx+(random()-.5)*1.7;
      y += dy+(random()-.5)*1.7;
    }
  };
  /* Broad stains under fine grain */
  const wear = amount => {
    const image = ctx.getImageData(0,0,width,height);
    for (const size of [16,8,4,1]) for (let y=0; y<height; y+=size) for (let x=0; x<width; x+=size) {
      const gain = 1+(random()-.5)*amount;
      for (let j=y; j<Math.min(height,y+size); j++) for (let i=x; i<Math.min(width,x+size); i++) {
        for (let c=0; c<3; c++) image.data[(j*width+i)*4+c] *= gain;
      }
    }
    ctx.putImageData(image,0,0);
  };
  return {art, ctx, rect, crawl, wear, random};
}

// 16 slabs on one 256 × 256 page: plain, cracked, a drain, and small cobbles for the edge of the room
function stones() {
  const {art, rect, crawl, wear, random} = painter(256,256,29);
  rect('#17142a',0,0,256,256);
  const slab = (x, y, w, h, color) => {
    rect(color,x+1,y+1,w-2,h-2);
    rect('#8a86b4',x+1,y+1,w-3,1);
    rect('#77739f',x+1,y+2,1,h-4);
    rect('#322e50',x+2,y+h-2,w-3,1);
    rect('#38345a',x+w-2,y+2,1,h-3);
    for (const [u,v] of [[0,0],[w-3,0],[0,h-3],[w-3,h-3]]) if (random() > .4) rect('#26223f',x+u+1,y+v+1,1+Math.floor(random()*2),1);
  };
  const tones = ['#595580','#524e78','#605b86','#4d4a72','#585074'];
  for (let n=0; n<16; n++) {
    const x = n%4*64, y = Math.floor(n/4)*64, tone = () => tones[Math.floor(random()*tones.length)];
    if (n >= 12) for (let j=0; j<4; j++) for (let i=0, u=0; u<64; i++) {
      const w = Math.min(64-u,i || j%2 === 0 ? 16+(i+n)%3*4 : 10);
      slab(x+u,y+j*16,w < 6 ? 6 : w,16,tone());
      u += w;
    } else if (n === 4 || n === 9) {
      slab(x,y,38,64,tone());
      slab(x+38,y,26,30,tone());
      slab(x+38,y+30,26,34,tone());
    } else slab(x,y,64,64,tone());
    if (n < 12) for (let i=0; i<26; i++) rect(i%2 ? '#454169' : '#6b6791',x+3+random()*54,y+3+random()*56,1+Math.floor(random()*4),1);
    if ([2,5,9,10].includes(n)) crawl('#1d1933',x+8+random()*40,y+3,46,random()-.5,1.1);
    if (n === 11) {
      rect('#23203a',x+14,y+14,36,36);
      rect('#8f8ab0',x+14,y+14,36,1);
      for (let v=18; v<48; v+=5) {
        rect('#07060f',x+17,y+v,30,3);
        rect('#6d688f',x+17,y+v+3,30,1);
      }
    }
    // Moss in the joints
    if (n%3 === 0) for (let i=0; i<30; i++) rect(i%3 ? '#2f5a52' : '#47806a',x+random()*62,y+(random() > .5 ? 0 : 62),1+Math.floor(random()*3),1);
  }
  wear(.13);
  return texture(art);
}

/* One painting for each wall, one texel for each unit, from the brickwork of the website */
function wall(bricks, length, height, seed) {
  const {art, ctx, rect, crawl, wear, random} = painter(length,height,seed);
  for (let x=0; x<length; x+=bricks.width) for (let y=height-bricks.height; y>-bricks.height; y-=bricks.height) ctx.drawImage(bricks,x,y);
  // Bricks in other tones
  for (let i=0; i<length/7; i++) rect(['#ffffff12','#00000030','#8a4a5a26','#5a6ab020'][i%4],Math.floor(random()*length/16)*16+1,Math.floor(random()*height/8)*8+1,15,7);
  for (let i=0; i<length/90; i++) {
    // Missing bricks leave a dark hole with a lit edge below.
    const x = Math.floor(random()*length/16)*16, y = 24+Math.floor(random()*11)*8;
    rect('#0c0a18',x+1,y+1,15,7);
    rect('#4a4468',x+1,y+7,15,1);
    crawl('#141024',x+8,y+8,20,random()-.5,1);
  }
  // Water runs down from the pipes, and the damp rises from the floor.
  for (let i=0; i<length/26; i++) {
    const x = random()*length, long = 20+random()*70;
    for (let v=0; v<long; v++) rect(`rgba(9,8,20,${.34*(1-v/long)})`,x+Math.sin(v*.2)*.8,16+v,2+i%3,1);
  }
  for (let x=0; x<length; x++) {
    const rise = 12+Math.sin(x*.05)*5+Math.sin(x*.17)*3+random()*3;
    rect('#0b142266',x,height-rise,1,rise);
    if (random() > .72) rect(random() > .5 ? '#2c5a50' : '#1f443f',x,height-3-random()*rise*.7,2,1);
  }
  wear(.1);
  return texture(art);
}

function planks() {
  const {art, rect, crawl, wear, random} = painter(128,64,71);
  for (let y=0; y<64; y+=16) {
    rect(['#4a3445','#523a49','#442f40','#4e3847'][y/16],0,y,128,16);
    rect('#6a4c58',0,y,128,1);
    rect('#1f1526',0,y+15,128,1);
    for (let i=0; i<4; i++) crawl('#33222f',random()*120,y+3+random()*10,26,1.2,0);
    const joint = Math.floor(random()*120);
    rect('#1f1526',joint,y,1,16);
    for (const v of [4,11]) rect('#87707a',joint+3,y+v,1,1);
  }
  wear(.1);
  return texture(art,true);
}

/* Where water stands: puddles with a shallow edge */
function water(width, depth, pools) {
  const {art, ctx, random} = painter(width/2,depth/2,17);
  const waves = Array.from({length:9},() => [random()*.13-.065,random()*.13-.065,random()*6]);
  const image = ctx.createImageData(art.width,art.height);
  for (let y=0; y<art.height; y++) for (let x=0; x<art.width; x++) {
    const rough = waves.reduce((sum,[a,b,c]) => sum+Math.sin(x*a*2+y*b*2+c),0)/9;
    let deep = -1;
    for (const [px,pz,r] of pools) deep = Math.max(deep,1-Math.hypot((x*2-width/2-px)/r,(y*2-depth/2-pz)/r/.72)+rough*.55);
    image.data.set([255,255,255,deep > .06 ? 255 : deep > 0 ? 150 : 0],(y*art.width+x)*4);
  }
  ctx.putImageData(image,0,0);
  return texture(art);
}

function slabs(width, depth, map) {
  const columns = width/SLAB, rows = Math.round(depth/SLAB), n = SLAB/STEP;
  const geometry = new THREE.PlaneGeometry(width,depth,columns*n,rows*n).toNonIndexed(), {uv:at} = geometry.attributes;
  // The two triangles of a cell share the slab, so the texture can change from one slab to the next.
  for (let k=0; k<at.count; k+=6) {
    const cell = Math.floor(k/6), i = Math.floor(cell%(columns*n)/n), j = Math.floor(Math.floor(cell/(columns*n))/n);
    let slab = (i*5+j*7+i*j*3)%11;
    if (i === 0 || i === columns-1 || j === 0 || j === rows-1) slab = 12+(i+j*3)%4;
    else if ((i === 2 && j === 2) || (i === 7 && j === 3)) slab = 11;
    for (let v=k; v<k+6; v++) {
      const x = at.getX(v)*columns-i, y = (1-at.getY(v))*rows-j;
      at.setXY(v,(slab%4+x)/4,1-(Math.floor(slab/4)+y)/4);
    }
  }
  const mesh = new THREE.Mesh(geometry,retro({map}));
  mesh.rotation.x = -Math.PI/2;
  return mesh;
}

/* Light with shadows for the shell, computed once. `blocks` are boxes [x0, y0, z0, x1, y1, z1]. */
function bake(group, lights, ambient, blocks) {
  const point = new THREE.Vector3(), normal = new THREE.Vector3(), color = new THREE.Color(), around = new THREE.Color();
  const hidden = ({x,y,z}, to) => blocks.some(([x0,y0,z0,x1,y1,z1]) => {
    let near = .02, far = .98;
    for (const [a,b,low,high] of [[x,to.x,x0,x1],[y,to.y,y0,y1],[z,to.z,z0,z1]]) {
      const d = b-a;
      if (Math.abs(d) < 1e-6) {
        if (a < low || a > high) return false;
        continue;
      }
      const s = (low-a)/d, t = (high-a)/d;
      near = Math.max(near,Math.min(s,t));
      far = Math.min(far,Math.max(s,t));
    }
    return near < far;
  });
  group.updateMatrixWorld(true);
  group.traverse(mesh => {
    if (!mesh.isMesh || !mesh.material.baked) return;
    const {position, normal:normals} = mesh.geometry.attributes, known = new Map();
    const values = CIRCUITS.map(() => new Float32Array(position.count*3));
    for (let i=0; i<position.count; i++) {
      point.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);
      normal.fromBufferAttribute(normals,i).transformDirection(mesh.matrixWorld);
      const key = [point.x,point.y,point.z,normal.x,normal.y].map(value => value.toFixed(1)).join();
      let light = known.get(key);
      if (!light) {
        const seen = lights.filter(({position:at, radius}) => at.distanceTo(point) < radius && !hidden(point,at));
        // Little light reaches the foot of the furniture.
        let open = 1;
        for (const [x0,y0,z0,x1,y1,z1] of blocks) {
          const gap = Math.hypot(Math.max(x0-point.x,0,point.x-x1),Math.max(y0-point.y,0,point.y-y1),Math.max(z0-point.z,0,point.z-z1));
          open = Math.min(open,.35+gap/26);
        }
        light = CIRCUITS.map(name => {
          lightAt(seen,point,normal,color,name);
          // Half of the light from all sides comes from the lamps.
          if (name !== 'loose') color.add(around.copy(ambient).multiplyScalar(open/2));
          return color.toArray();
        });
        known.set(key,light);
      }
      light.forEach((rgb,n) => values[n].set(rgb,i*3));
    }
    CIRCUITS.forEach((name,n) => mesh.geometry.setAttribute(name,new THREE.BufferAttribute(values[n],3)));
  });
}

/* The cellar of the PC, in the manner of the games of 1996. It has the bounds of the lab in lab.js.
   `hatch` is the point below the opening in the ceiling. */
export function createCellar({width, height, depth, stands, blocks, lights, bricks, halo, hatch}) {
  const group = new THREE.Group(), updates = [];
  const add = (mesh, x, y, z, turn = 0) => {
    mesh.position.set(x,y,z);
    mesh.rotation.y = turn;
    group.add(mesh);
    return mesh;
  };
  const x1 = width/2, z1 = depth/2;
  const ground = slabs(width,depth,stones());
  group.add(ground);
  [[width,0,-z1,0],[width,0,z1,Math.PI],[depth,-x1,0,Math.PI/2],[depth,x1,0,-Math.PI/2]].forEach(([length,x,z,turn],i) => {
    const material = retro({map:wall(bricks,length,height,101+i*37)});
    material.base.setScalar(2.9); // The art is already dark.
    add(new THREE.Mesh(new THREE.PlaneGeometry(length,height,Math.round(length/STEP),Math.round(height/STEP)),material),x,height/2,z,turn);
  });

  // Boards and beams below the treehouse
  const wood = planks(), boards = new THREE.PlaneGeometry(width,depth,width/20,Math.round(depth/20));
  for (let i=0, at=boards.attributes.uv; i<at.count; i++) at.setXY(i,at.getX(i)*width/128,at.getY(i)*depth/64);
  const top = new THREE.Mesh(boards,retro({map:wood}));
  top.rotation.x = Math.PI/2;
  add(top,0,height,0);
  const timber = retro({map:wood, color:'#c8b8c0'});
  for (let x=-x1+60; x<x1; x+=80) {
    const geometry = new THREE.BoxGeometry(9,7,depth,1,1,Math.round(depth/20)), at = geometry.attributes.uv;
    for (let i=0; i<at.count; i++) at.setXY(i,at.getX(i)*(i < 48 ? 2.8 : 1),at.getY(i)*.25);
    if (Math.abs(x-hatch.x) > 34) add(new THREE.Mesh(geometry,timber),x,height-3.5,0);
  }

  // Lights run along the plinths, as if the program turned its palette.
  const lamps = [0,1,2,3].map(() => retro({color:'#3fd0c0', light:'none'}));
  for (const {x,z,turn,width:wide} of stands) {
    const count = Math.floor((wide-8)/6);
    for (let i=0; i<count; i++) {
      const at = (i-(count-1)/2)*6;
      add(new THREE.Mesh(new THREE.PlaneGeometry(4,1.4),lamps[i%4]),x+Math.sin(turn)*13+Math.cos(turn)*at,8,z+Math.cos(turn)*13-Math.sin(turn)*at,turn);
    }
  }
  updates.push(time => lamps.forEach((lamp,i) => lamp.base.set(['#a8fff0','#3fd0c0','#1f7f86','#164a5c'][(i-Math.floor(time*6)%4+4)%4])));

  add(createSign(),0,123,-z1+1);

  // Shafts of light. A strip of texels fades them towards the floor.
  const ramp = canvas(1,32), ink = ramp.getContext('2d');
  for (let y=0; y<32; y++) {
    ink.fillStyle = `rgba(255,255,255,${(1-y/31)**1.7})`;
    ink.fillRect(0,y,1,1);
  }
  const fall = texture(ramp);
  function shaft(color, narrow, wide, high, sides) {
    const material = retro({map:fall, color, light:'none', fogged:false});
    material.blending = THREE.AdditiveBlending;
    material.transparent = true;
    material.depthWrite = false;
    return new THREE.Mesh(new THREE.CylinderGeometry(narrow,wide,high,sides,1,true),material);
  }
  const steady = add(shaft('#1b3a42',12,58,136,12),-112,69,-12);
  const loose = add(shaft('#1b3a42',12,58,136,12),112,69,-12);
  const moon = add(shaft('#2a4c84',26,44,height,4),hatch.x,height/2,hatch.z,Math.PI/4);
  moon.scale.z = .75;

  // Water on the floor. `mirror` holds the room as seen from below, at half the size of the picture.
  const pools = [[-58,-18,62],[66,40,52],[152,-62,54],[-206,44,46],[12,-104,48]];
  const mirror = new THREE.RenderTarget(160,100,{type:THREE.HalfFloatType, magFilter:THREE.NearestFilter, minFilter:THREE.NearestFilter});
  const wet = new THREE.MeshBasicNodeMaterial({transparent:true, depthWrite:false});
  const time = uniform(0);
  const film = sampler(water(width,depth,pools),uv()).a;
  // Rows of the picture slide sideways, and the water has one even strength like the translucent surfaces of the time.
  const sway = sin(floor(screenUV.y.mul(100)).mul(.9).add(time.mul(2))).mul(.003);
  const image = sampler(mirror.texture,vec2(float(1).sub(screenUV.x).add(sway),screenUV.y)).rgb;
  wet.colorNode = image.mul(vec3(.9,.97,1.08)).add(vec3(.002,.005,.013));
  wet.opacityNode = film.mul(.7);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(width,depth),wet);
  sheet.rotation.x = -Math.PI/2;
  add(sheet,0,.2,0);
  const eye = new THREE.PerspectiveCamera(), flipY = new THREE.Matrix4().makeScale(1,-1,1), flipX = new THREE.Matrix4().makeScale(-1,1,1);
  eye.matrixAutoUpdate = eye.matrixWorldAutoUpdate = false;
  /* Draws the room upside down. Two flips keep the front of each face in front, and the shader turns the picture back. */
  function reflect(renderer, scene, camera) {
    camera.updateMatrixWorld();
    eye.coordinateSystem = camera.coordinateSystem;
    eye.projectionMatrix.copy(camera.projectionMatrix);
    eye.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    eye.matrixWorld.copy(flipY).multiply(camera.matrixWorld).multiply(flipX);
    eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
    sheet.visible = false;
    renderer.setRenderTarget(mirror);
    renderer.render(scene,eye);
    renderer.setRenderTarget(null);
    sheet.visible = true;
  }

  // Drops fall from the beams into two of the puddles.
  const drops = [[-58,-18,3.1],[66,40,4.3]].map(([x,z,every],i) => {
    const ring = add(new THREE.Mesh(new THREE.RingGeometry(.86,1,16),new THREE.MeshBasicMaterial({color:'#5f8fa8',
      transparent:true, depthWrite:false, blending:THREE.AdditiveBlending})),x,.4,z);
    ring.rotation.x = -Math.PI/2;
    const drop = add(new THREE.Mesh(new THREE.BoxGeometry(.8,3,.8),retro({color:'#a8e8f0', light:'none'})),x,0,z);
    return {drop, x, z, every, ring, start:i*1.7};
  });
  updates.push(now => {
    time.value = Math.floor(now*15)/15;
    for (const {drop, x, z, every, ring, start} of drops) {
      const age = (now+start)%every, y = height-8-age*age*320;
      drop.visible = y > 0;
      drop.position.y = Math.max(0,y);
      const spread = Math.floor((age-Math.sqrt((height-8)/320))*12)/12;
      ring.visible = y <= 0 && spread < 1;
      ring.scale.setScalar(2+Math.max(0,spread)*24);
      ring.material.opacity = .6*(1-spread);
    }
  });

  // Steam from a loose collar of the pipes
  const puffs = Array.from({length:7},() => {
    const puff = new THREE.Sprite(new THREE.SpriteMaterial({map:halo, color:'#6d7fa8', transparent:true, depthWrite:false, blending:THREE.AdditiveBlending}));
    group.add(puff);
    return puff;
  });
  updates.push(now => puffs.forEach((puff,i) => {
    const age = (now*.9+i*.21)%5.5/1.5; // a burst, then a pause
    puff.visible = age < 1;
    const slow = Math.floor(age*12)/12;
    puff.position.set(-70+slow*(9+i%3*5),104+slow*34+i%2*4,-z1+14+slow*16);
    puff.scale.setScalar(8+slow*34);
    puff.material.opacity = .34*(1-slow);
  }));

  bake(group,lights,new THREE.Color('#332c58'),blocks);
  return {group, steady, loose, water:sheet, reflect, update(now) {
    // Without motion, stay at a moment between two drops and two bursts of steam.
    for (const run of updates) run(calm.matches ? 2.5 : now);
  }};
}
