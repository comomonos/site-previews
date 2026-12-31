import * as THREE from 'three';
import * as paint from './canopy.js';
import { pedestals } from './lab.js';
import { canvas, loadImage, texture } from './pixels.js';
import { bakeLight, lightAt, mains, retro } from './retro.js';
import { createWorkshop } from './workshop.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const PI = Math.PI;
const FIRST = 4, SPACING = 124;
const SIDE = 216, HEIGHT = 182, BACK = -146, RUNNER = 78;
const cells = n => Math.ceil(n/22);

// A gust reaches the west rail first, then moves through the crown towards the games.
const windDelay = (x,z) => x*.004+z*.002;
function gust(time,x,z) {
  const t = time-windDelay(x,z);
  return .5+.24*Math.sin(t*.73)+.16*Math.sin(t*1.71)+.1*Math.sin(t*3.13);
}

function looseLeaves(scene,end) {
  // Fold each blade along its midrib. The two facets flash in turn as it rolls.
  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position',new THREE.Float32BufferAttribute([
    -5,0,0, -2,1,3, 2,1.5,2.4, 6,-.6,0, 2,1,-2.4, -2,.8,-3, 0,-.6,0, -8,1,0, -4,.2,.7
  ],3));
  blade.setIndex([0,1,6, 6,1,2, 6,2,3, 0,6,5, 6,4,5, 6,3,4, 7,0,8]);
  const shape = blade.toNonIndexed();
  shape.computeVertexNormals();
  const colors = ['#84ac54','#ef9540','#3ca36b','#cbbe54'].map(color => {
    const material = retro({color,light:'tint'});
    material.side = THREE.DoubleSide;
    return material;
  });
  const spray = new THREE.Group();
  scene.add(spray);
  // Two leaves per patch take turns settling and lifting off. Stay on timber
  // between the metal runners and clear of the hatch and console stands.
  const patches = [[-51,72],[49,63],[-43,end-184],[52,end-125]];
  const leaves = Array.from({length:patches.length*2},(_,i) => {
    const leaf = new THREE.Mesh(shape,colors[(i+Math.floor(i/2))%colors.length]);
    spray.add(leaf);
    return {leaf,phase:0,release:Infinity,landing:false,launch:false,progress:0,kick:null};
  });
  let start = -Infinity, last = 0, turn = 0;
  const first = BACK+78, edge = SIDE+42, cooldown = 9;
  const floor = .85; // The lowest point of the curled blade sits just above the wood.
  function settle(item) {
    const {leaf,phase,progress} = item;
    const t = 1-(1-progress)**1.4;
    const flutter = 1-THREE.MathUtils.smoothstep(t,.68,1);
    const roll = phase+progress*13;
    leaf.position.set(
      THREE.MathUtils.lerp(-edge,item.x,t),
      floor+(1-THREE.MathUtils.smoothstep(t,.36,1))*(98+17*Math.cos(phase)+9*Math.sin(roll)),
      item.z-48*(1-t)+9*Math.sin(roll)*flutter
    );
    leaf.rotation.set(1.35*Math.sin(roll)*flutter,item.yaw+.6*Math.sin(roll*.6)*flutter,
      .82*Math.cos(roll*.85)*flutter,'YXZ');
    if (progress === 1) leaf.scale.setScalar(item.size);
  }
  // Stagger the new leaves and the ones already on the boards as the gust travels.
  function blow(time) {
    start = time;
    leaves.forEach((item,i) => {
      const p = item.leaf.position;
      item.launch = item.landing;
      item.landing = i%2 === turn;
      if (item.launch) {
        item.release = start+windDelay(p.x,p.z)-windDelay(-SIDE,first);
        return;
      }
      const phase = i*2.4+start;
      item.phase = phase;
      item.size = .92+.19*Math.sin(phase);
      if (item.landing) {
        const [x,z] = patches[Math.floor(i/2)];
        item.x = x+8*Math.sin(phase);
        item.z = z+11*Math.cos(phase*1.7);
        item.yaw = phase*.8;
        item.progress = 0;
        settle(item);
      } else {
        const z = THREE.MathUtils.lerp(first,end-136,i/(leaves.length-1))+18*Math.sin(phase);
        p.set(-edge,98+23*Math.cos(phase),z);
      }
      item.release = start+windDelay(0,p.z-first)+.35*(1+Math.sin(phase*3));
    });
    turn = 1-turn;
  }
  function kick(position,dx,dz,free) {
    if (!spray.visible) return false;
    let hit = false;
    for (const item of leaves) {
      const {leaf} = item, p = leaf.position;
      if (!leaf.visible || item.kick || p.y !== floor) continue;
      const x = p.x-position.x, z = p.z-position.z;
      if (x*dx+z*dz < 0 || Math.hypot(x,z) > 13) continue;
      // Glancing toes send the leaf off to that side. Try nearby angles to
      // keep the landing clear of the hatch, props and metal runners.
      const side = dx*z-dz*x < 0 ? -1 : 1;
      const distance = 38+5*Math.sin(item.yaw);
      for (const angle of [.5,-.6,1,-1,1.4,-1.4,2.2,-2.2]) {
        const ahead = distance*Math.cos(angle), across = side*distance*Math.sin(angle);
        const toX = p.x+dx*ahead-dz*across, toZ = p.z+dz*ahead+dx*across;
        if (Math.abs(Math.abs(toX)-RUNNER) < 11 || !free(toX,toZ) || !free((p.x+toX)/2,(p.z+toZ)/2)) continue;
        item.kick = {x:p.x,z:p.z,yaw:item.yaw,at:last};
        item.x = toX;
        item.z = toZ;
        item.yaw += Math.sign(across)*2.4;
        hit = true;
        break;
      }
    }
    return hit;
  }
  function tumble(item,time) {
    const {kick,leaf} = item;
    const t = Math.min(1,(time-kick.at)/.46), arc = 4*t*(1-t);
    const glide = t*(1.55-.55*t);
    leaf.position.set(THREE.MathUtils.lerp(kick.x,item.x,glide),floor+arc*(16+3*Math.sin(item.phase)),
      THREE.MathUtils.lerp(kick.z,item.z,glide));
    leaf.rotation.set(t*2*PI,THREE.MathUtils.lerp(kick.yaw,item.yaw,glide),arc*.55,'YXZ');
    // A gust can arrive mid-kick. Let it pick up the leaf from its new spot.
    if (item.launch) item.release = Math.max(item.release,time);
    if (t === 1) {
      item.kick = null;
      settle(item);
    }
  }
  function drift(time,dt,eye) {
    spray.visible = !!eye && time > 0;
    if (!spray.visible) return;
    // Keep settled leaves in place across camera cuts, menus and trips downstairs.
    if (time-last > dt+.001) {
      for (const item of leaves) {
        item.kick = null;
        if (item.landing) {
          item.progress = 1;
          settle(item);
        } else item.release = Infinity;
      }
    }
    last = time;
    if (time-start >= cooldown && gust(time,-SIDE,first) > .8) blow(time);
    leaves.forEach(item => {
      if (item.kick) return tumble(item,time);
      const {leaf,phase,release,landing,launch} = item;
      const p = leaf.position, flight = time-release;
      leaf.visible = release !== Infinity && (flight > 0 || launch) && p.x < edge;
      if (!leaf.visible || flight <= 0 || (landing && item.progress === 1)) return;
      const push = gust(time,p.x,p.z);
      const roll = flight*(4+.8*Math.cos(phase))+(launch ? 0 : phase);
      const drag = .9+.15*Math.sin(phase*1.7);
      const speed = (54+111*push)*drag+15*Math.sin(roll);
      if (landing) {
        item.progress = Math.min(1,item.progress+dt*speed/(edge+item.x)/1.4);
        settle(item);
      } else {
        const lift = launch ? THREE.MathUtils.smoothstep(flight,0,.7) : 1;
        p.x += dt*speed*lift;
        p.z += dt*(9+19*push+23*Math.cos(roll*.7))*lift;
        const rail = 7+65*THREE.MathUtils.smoothstep(p.x,SIDE-87,SIDE-12);
        p.y = lift < 1 ? floor+lift*(45+24*push) : Math.max(rail,p.y+dt*(28*push-25+32*Math.sin(roll*.85)));
        leaf.rotation.set(roll*lift,(launch ? item.yaw : 0)+.6*Math.sin(roll*.6),.85*Math.cos(roll*.85)*lift,'YXZ');
      }
      const near = THREE.MathUtils.smoothstep(p.distanceTo(eye),55,174);
      const fade = THREE.MathUtils.smoothstep(Math.abs(p.x),SIDE,edge);
      const size = THREE.MathUtils.lerp(1,near,THREE.MathUtils.smoothstep(p.y,5,45));
      leaf.scale.setScalar(item.size*size*(1-fade));
    });
  }
  return {drift,kick};
}

// Backlit swallows. A kink in each wing keeps the silhouette readable even in a glide.
function swallows(scene,middle) {
  const ink = retro({color:'#231831',light:'none',fogged:false});
  ink.side = THREE.DoubleSide;
  const shape = (points,faces) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    geometry.setIndex(faces);
    return geometry;
  };
  const body = shape([0,1,10, -3,0,1, 0,-3,0, 3,0,1, 0,2,0, 0,0,-8, -4,1,-14, 4,1,-14],
    [0,1,2, 0,2,3, 0,3,4, 0,4,1, 5,2,1, 5,3,2, 5,4,3, 5,1,4, 1,5,6, 3,7,5]);
  const wing = shape([0,1,4, 0,-1,-5, 12,7,5, 11,3,-3, 24,3,-5],[0,1,2, 1,3,2, 2,3,4]);
  const flock = new THREE.Group();
  flock.position.z = middle;
  scene.add(flock);
  const birds = Array.from({length:5},() => {
    const bird = new THREE.Mesh(body,ink);
    const left = new THREE.Mesh(wing,ink), right = new THREE.Mesh(wing,ink);
    left.scale.x = -1;
    bird.add(left,right);
    flock.add(bird);
    return {bird,left,right};
  });
  return time => {
    // Alternate ends of the deck. Approach and recede behind the outer branches.
    flock.visible = time > 0;
    if (!flock.visible) return;
    const pass = Math.floor(time/12), workshop = pass%2;
    const direction = pass%4 < 2 ? 1 : -1;
    const age = time%12-5;
    const t = Math.floor(time*15)/15;
    flock.rotation.y = workshop ? PI : 0;
    birds.forEach(({bird,left,right},i) => {
      const phase = i*2.4+pass;
      const arc = age*(.23+.02*Math.sin(pass))-.1*i;
      const distance = THREE.MathUtils.smoothstep(Math.abs(arc),.72,1.04);
      bird.visible = i < 3+pass%3 && distance < 1;
      if (!bird.visible) return;
      const radius = 446+24*Math.sin(phase)-36*arc;
      const height = (workshop ? 110+16*Math.sin(phase) : 120+9*Math.sin(phase))+5*Math.sin(age+phase*.4);
      bird.position.set(direction*radius*Math.sin(arc),height-33*distance,radius*Math.cos(arc));
      bird.scale.setScalar((.98+.11*Math.cos(phase))*(1-distance));
      bird.rotation.set(0,direction*(arc+2.55),.18*Math.sin(phase+age*1.6),'YXZ');
      const beat = Math.sin(t*(14+i*.7)+phase);
      const flap = .13+.62*beat*THREE.MathUtils.smoothstep(Math.sin(t*2+phase),-.6,.3);
      left.rotation.z = -flap;
      right.rotation.z = flap;
    });
  };
}

// A freight platform built into the crown. The open ends share a wraparound horizon.
export async function createTreehouse(count) {
  const logo = await loadImage('/site-previews/pr-20/assets/wordmark.png');
  const rows = Math.max(0,Math.ceil((count-FIRST)/2));
  const end = 346+rows*SPACING, length = end-BACK, middle = (end+BACK)/2;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#161328');
  const lights = [], changes = [], colliders = [];
  const light = (x,y,z,color,power,radius) => lights.push({position:new THREE.Vector3(x,y,z),color:new THREE.Color(color),power,radius});
  const block = (x,z,w,d) => colliders.push([x-w/2,z-d/2,x+w/2,z+d/2]);
  const add = (geometry,material,x,y,z,turn = 0,tilt = 0) => {
    const mesh = new THREE.Mesh(geometry,material);
    mesh.position.set(x,y,z);
    mesh.rotation.set(tilt,turn,0,'YXZ');
    scene.add(mesh);
    return mesh;
  };
  const box = (material,x,y,z,w,h,d,turn) => add(new THREE.BoxGeometry(w,h,d,cells(w),cells(h),cells(d)),material,x,y,z,turn);
  const plane = (material,x,y,z,w,h,turn = 0,tilt = 0,tile) => {
    const face = new THREE.PlaneGeometry(w,h,cells(w),cells(h));
    if (tile) {
      // Align the boards on the four sides of the hole in the floor.
      const uv = face.attributes.uv;
      for (let i=0; i<uv.count; i++) uv.setXY(i,((uv.getX(i)-.5)*w+x)/tile,((uv.getY(i)-.5)*h-z)/tile);
    }
    return add(face,material,x,y,z,turn,tilt);
  };
  function rod(material,a,b,radius,tip = radius) {
    const start = new THREE.Vector3(...a), stop = new THREE.Vector3(...b);
    const size = start.distanceTo(stop), {x,y,z} = start.clone().lerp(stop,.5);
    const shape = new THREE.CylinderGeometry(tip,radius,size,7,cells(size)).toNonIndexed();
    shape.computeVertexNormals();
    add(shape,material,x,y,z).quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),stop.sub(start).normalize());
  }
  function cable(...points) {
    const path = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
    add(new THREE.TubeGeometry(path,points.length*4,1.3,4),dark,0,0,0);
  }
  const haze = canvas(32,32), brush = haze.getContext('2d'), fall = brush.createRadialGradient(16,16,0,16,16,16);
  fall.addColorStop(0,'#fff');
  fall.addColorStop(1,'#ffffff00');
  brush.fillStyle = fall;
  brush.fillRect(0,0,32,32);
  const halo = texture(haze);
  function glow(x,y,z,size,color,opacity) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map:halo,color,opacity,transparent:true,
      blending:THREE.AdditiveBlending,depthWrite:false}));
    sprite.position.set(x,y,z);
    sprite.scale.setScalar(size);
    scene.add(sprite);
    return sprite;
  }
  const shade = new THREE.MeshBasicMaterial({map:halo,color:'#050318',transparent:true,opacity:.94,depthWrite:false});
  const shadow = (x,z,w,d,turn = 0) => plane(shade,x,.65,z,w,d,turn,-PI/2);
  const wood = retro({map:texture(paint.timber(),true)});
  const bark = retro({map:texture(paint.timber(true),true)});
  const steel = retro({map:texture(paint.plate('#514f6d'),true)});
  const warning = retro({map:texture(paint.plate('#47445a',true),true)});
  const dark = retro({color:'#17162e'}), iron = retro({color:'#565577'}), brass = retro({color:'#cd7938'});
  const lit = color => retro({color,light:'none'});
  const teal = lit('#75f4ef'), gold = lit('#ffba53'), red = lit('#ff4432');
  const wings = retro({map:texture(paint.wings()),cut:true,light:'none'});
  const leaves = retro({map:texture(paint.frond()),cut:true});
  leaves.side = THREE.DoubleSide;
  const hatch = 12;
  for (const [left,near,right,far] of [[-SIDE,BACK,SIDE,hatch-18],[-SIDE,hatch+18,SIDE,end],
    [-SIDE,hatch-18,-25,hatch+18],[25,hatch-18,SIDE,hatch+18]]) {
    plane(wood,(left+right)/2,0,(near+far)/2,right-left,far-near,0,-PI/2,80);
  }
  const sky = retro({map:texture(paint.horizon(),true),light:'none',fogged:false,warp:false});
  sky.side = THREE.BackSide;
  const horizon = new THREE.CylinderGeometry(540,540,720,48,1,true);
  const uv = horizon.attributes.uv;
  for (let i=0;i<uv.count;i++) uv.setX(i,uv.getX(i)*3);
  add(horizon,sky,0,49,middle);
  changes.push(swallows(scene,middle));
  // A postal dirigible circles the treetop. Its navigation light pulses in the mist.
  const airship = new THREE.Group();
  scene.add(airship);
  const hull = (shape,material,x,y,z) => {
    const mesh = new THREE.Mesh(shape,material);
    mesh.position.set(x,y,z);
    airship.add(mesh);
    return mesh;
  };
  const envelope = hull(new THREE.SphereGeometry(1,12,8),retro({light:'tint',color:'#b76b41',fogged:false}),0,0,0);
  envelope.geometry = envelope.geometry.toNonIndexed();
  envelope.geometry.computeVertexNormals();
  envelope.scale.set(61,23,23);
  const band = lit('#71304b');
  for (const x of [-32,32]) hull(new THREE.CylinderGeometry(20.8,20.8,5,10),band,x,0,0).rotation.z = PI/2;
  hull(new THREE.BoxGeometry(27,11,14),dark,-4,-23,0);
  for (const z of [-8,8]) {
    hull(new THREE.BoxGeometry(22,4,1),gold,-4,-23,z);
    hull(new THREE.BoxGeometry(20,21,3),band,-51,9,z).rotation.z = .5;
  }
  const beacon = hull(new THREE.BoxGeometry(4,4,4),red,-56,22,8);
  const badge = hull(new THREE.PlaneGeometry(34,17),wings,0,0,-23.5);
  badge.material.side = THREE.DoubleSide;
  changes.push(time => {
    const a = .15-time*.037;
    airship.position.set(390*Math.sin(a),127+Math.sin(time*.6)*4,middle-390*Math.cos(a));
    airship.rotation.set(0,-a+PI,Math.sin(time*.7)*.035);
    beacon.visible = time%1.5 < .8;
  });

  const wind = {left:0,right:0};
  const {drift,kick} = looseLeaves(scene,end);
  function bough(x,y,z,turn) {
    const fronds = [];
    for (let i=0;i<6;i++) {
      const leaf = plane(leaves,x,y,z,41,97,turn);
      leaf.geometry.translate(0,-48,0);
      leaf.rotation.set(.35*Math.sin(i),turn+i*.24,(i-2.5)*.49,'YXZ');
      fronds.push(leaf);
    }
    changes.push(t => {
      if (!t) return;
      const push = gust(t,x,z);
      fronds.forEach((leaf,i) => {
        leaf.rotation.x = .35*Math.sin(i)+push*(.1+.036*Math.sin(t*6+i));
      });
    });
  }
  // The roof is shorter than the deck. Steel straps run around the living supports.
  function trunk(x,z,sign) {
    const s = Math.sign(x), foot = [x,0,z], fork = [x-s*12,114,z+sign*9];
    rod(bark,foot,fork,35,22);
    rod(bark,[fork[0],103,fork[2]],[x+s*14,264,z],24,16);
    rod(bark,fork,[x-s*90,174,z+sign*38],19,11);
    rod(bark,[x-s*86,171,z+sign*36],[x-s*164,239,z+sign*12],12,5);
    rod(bark,[x,48,z],[x-s*26,-7,z+sign*72],22,11);
    for (const h of [61,83]) rod(iron,[x-s*7,h,z+sign*5],[x-s*8,h+8,z+sign*6],31,30);
    bough(x-s*55,185,z+sign*51,sign === 1 ? 0 : PI);
    shadow(x,z,144,148);
    block(x,z+sign*21,76,108);
  }
  for (const s of [-1,1]) {
    trunk(s*215,end-15,-1);
    trunk(s*208,BACK+14,1);
    // Powered walkways lead towards the arc of machines.
    const x = s*(SIDE-6);
    box(dark,x,24,middle,12,48,length);
    for (const y of [8,47,63]) box(iron,x,y,middle,14,4,length);
    box(iron,s*RUNNER,1,middle,4,1.5,length);
    for (let z=BACK+68;z<end;z+=68) {
      box(steel,x,36,z,15,66,8);
      box(teal,s*RUNNER,2,z,3,1,7);
      box(gold,x-s*8,43,z,2,4,6);
      light(x-s*16,46,z,'#667bfb',1.8,115);
    }
    block(x,middle,18,length);
    // The rope bridge disappears into the next crown.
    for (let i=0;i<5;i++) {
      const x = s*(265+i*24), z = BACK+78+i*67;
      rod(bark,[x,-110,z],[x-24*s,214,z],29,14);
      bough(x,146,z,PI*s/2);
    }
    for (const y of [12,26]) {
      cable([s*209,129,BACK],[s*226,76+y,97],[s*194,158,end]);
    }
  }
  // One braced platform overhead. Cables and runner lights break up the shadows.
  const roof = end-184;
  plane(wood,0,HEIGHT,(roof+BACK)/2,SIDE*2,roof-BACK,0,PI/2,80);
  for (let z=roof;z>BACK;z-=94) {
    box(dark,0,HEIGHT-6,z,SIDE*2,14,13);
    for (const s of [-1,1]) {
      box(iron,s*150,HEIGHT-13,z,28,12,18);
      cable([s*148,HEIGHT-14,z],[s*75,137,z+17],[s*23,HEIGHT,z-10]);
    }
  }
  light(0,123,101,'#8381e7',2.2,227);
  // A timber gantry carries the station's name over the loading bay.
  const girder = end-26;
  for (const s of [-1,1]) {
    const x = s*98;
    rod(iron,[x,0,girder],[x,164,girder],6);
    box(steel,x,42,girder,15,36,16);
    rod(iron,[x,120,girder],[x-s*35,160,girder],3);
    box(warning,x,90,girder,14,15,13);
    cable([s*194,161,girder-31],[s*122,113,girder-16],[s*51,154,girder]);
    cable([s*207,153,girder-44],[s*141,95,girder-9],[s*96,133,girder]);
    box(iron,x,116,girder-12,9,38,10);
    box(teal,x,117,girder-18,5,30,4);
    glow(x,118,girder-20,61,'#29bdff',.53);
    light(x,106,girder-25,'#30b9ff',3.3,124);
    bough(s*183,156,end-5,PI);
  }
  box(dark,0,160,girder,271,8,16);
  box(steel,0,134,girder,156,32,12);
  box(dark,0,134,girder-8,150,29,5);
  plane(retro({map:texture(logo),light:'none',cut:true,warp:false}),0,134,girder-11,132,22,PI);
  for (const s of [-1,1]) box(gold,s*71,134,girder-11,2,17,2);
  box(iron,0,14,end-4,2*SIDE,26,8);
  box(dark,0,28,end-6,2*SIDE,5,10);
  for (const x of [-60,60]) box(iron,x,154,girder,4,21,9);
  light(0,118,girder-31,'#ff9944',3.5,145);
  light(0,72,end-146,'#ec945e',1.1,130);
  block(0,end-10,SIDE*2,20);
  const {monkeys, portraits, fan} = createWorkshop({scene,back:BACK,hatch,add,box,plane,rod,light,glow,shadow,block,cable,
    dark,steel,teal,iron,brass,wings,warning,gold,red,changes,bough});

  const stands = [];
  function slot(i) {
    if (i < FIRST) return {x:[146,49,-49,-146][i],z:end-(i===0 || i===3 ? 51 : 26),turn:PI+(i === 0 ? .27 : i === 3 ? -.27 : 0)};
    const side = i%2 ? -1 : 1;
    return {x:side*(SIDE-21),z:end-124-Math.floor((i-FIRST)/2)*SPACING,turn:-side*PI/2};
  }
  function plinth({x,z,turn},width) {
    stands.push({x,z,turn,width});
    box(iron,x,6,z,width,12,24,turn);
    box(dark,x,1,z,width+4,2,29,turn);
    const dx = Math.sin(turn), dz = Math.cos(turn);
    shadow(x+dx*11,z+dz*11,width*1.6,76,turn);
    light(x+dx*25,11,z+dz*25,'#3acafc',1.7,66);
    block(x,z,Math.abs(dz) > .5 ? width : 40,Math.abs(dz) > .5 ? 41 : width);
    return 12;
  }
  const shots = [
    {area:[-SIDE,BACK,-63,114],from:[12,63,151],look:[-132,50,-60],roll:.06},
    {area:[63,BACK,SIDE,114],from:[-8,85,157],look:[135,50,-67],roll:-.045},
    {area:[-63,BACK,63,114],from:[41,92,233],look:[28,64,-68],roll:.038},
    {area:[-SIDE,end-232,-90,end],from:[-4,56,end-287],look:[-145,66,end-24],roll:.045},
    {area:[90,end-232,SIDE,end],from:[4,71,end-287],look:[145,67,end-24],roll:-.045},
    {area:[-90,end-232,90,end],from:[-17,83,end-367],look:[2,69,end-28],roll:-.038}
  ];
  for (let i=0;i<rows;i++) {
    const z = end-232-i*SPACING;
    shots.push({area:[-SIDE,z-SPACING,SIDE,z],from:[0,144,z+120],look:[0,38,z-82],roll:0});
  }
  const ambient = new THREE.Color('#78709e');
  return {
    scene, colliders, shots, slot, plinth, monkeys, portraits, airship, fan, wind, kickLeaves:kick,
    bounds:{x:SIDE,back:BACK,z:end,height:HEIGHT}, entrance:new THREE.Vector3(0,0,end-161), facing:0,
    ladder:new THREE.Vector3(0,0,hatch), visit:new THREE.Vector3(-39,0,57),
    wallGlow({x,z,turn},color,y) {
      const dx = Math.sin(turn), dz = Math.cos(turn);
      glow(x-dx*14,y,z-dz*14,136,color,.44);
      light(x+dx*51,63,z+dz*51,'#f3edff',2,117);
    },
    bake() {
      pedestals(scene,stands);
      bakeLight(scene,lights,new THREE.Color('#3c395d'));
      for (const {model,material} of monkeys) {
        this.tint(material,model.position);
        material.tint.lerp(new THREE.Color(1.45,1.24,1.32),.58);
      }
    },
    tint(material,position) {
      const c = lightAt(lights,position.clone().setY(38),null,material.tint).add(ambient);
      c.lerp(new THREE.Color().setScalar((c.r+c.g+c.b)/3),.52);
    },
    update(time,dt,position,yaw,speech,eye) {
      mains.value = 1;
      const {x,z} = position, facing = Math.cos(yaw);
      // The centre of the roof shelters the courier. The outer rails are exposed.
      const shelter = 1-.27*(1-THREE.MathUtils.smoothstep(z,roof-80,roof+24));
      const west = gust(time,-SIDE,z)*shelter*(1-x/SIDE*.25);
      const east = gust(time,SIDE,z)*shelter*(1+x/SIDE*.25);
      wind.left = THREE.MathUtils.lerp(west,east,(1-facing)/2);
      wind.right = THREE.MathUtils.lerp(east,west,(1-facing)/2);
      const t = calm.matches ? 0 : time;
      drift(t,dt,eye);
      for (const run of changes) run(t,speech?.view);
      const speaker = monkeys.find(actor => actor.name === speech?.speaker);
      const partner = monkeys.find(actor => actor.name === speech?.partner);
      if (speaker && speech.ambient) {
        const dx = speaker.model.position.x-position.x, dz = speaker.model.position.z-position.z;
        speech.locate(dx*Math.cos(yaw)-dz*Math.sin(yaw),Math.hypot(dx,dz));
      }
      for (const actor of monkeys) {
        const near = 1-THREE.MathUtils.smoothstep(actor.model.position.distanceTo(position),40,102);
        const other = actor === speaker ? partner : actor === partner ? speaker : null;
        actor.animate(t,near,speech,other?.model.position);
      }
    }
  };
}
