import * as THREE from 'three';

const { dot, floor, fract, normalWorld, normalize, positionWorld, sin, uniform, vec2, vec3 } = THREE.TSL;
export const CELL = {width:96, height:88}, FRAMES = 4, NAMES = ['samu','lobo','dago','kartones'];
const FUR = '#6c4024', DARK = '#3a1e14', FACE = '#d8a474', SKIN = '#b07c4c';

// A figure of clay under one hard lamp, scanned and cleaned by hand: a few steps of light, a shine, and grain in each pixel
const facing = dot(normalWorld,normalize(vec3(-.5,.8,.55))).mul(.5).add(.5);
const grain = fract(sin(dot(floor(positionWorld.xy),vec2(12.9898,78.233))).mul(43758.5453)).mul(.26).add(.85);
const lit = floor(facing.pow(1.5).mul(9)).div(9).mul(1.15).add(.12).add(facing.pow(14).mul(.35)).mul(grain);
const paints = new Map();
function paint(color) {
  if (!paints.has(color)) {
    const material = new THREE.MeshBasicNodeMaterial({side:THREE.DoubleSide});
    material.colorNode = uniform(new THREE.Color(color)).mul(lit);
    paints.set(color,material);
  }
  return paints.get(color);
}
const sphere = new THREE.SphereGeometry(1,12,9), dome = new THREE.SphereGeometry(1,12,5,0,Math.PI*2,0,Math.PI/2);

function modeller(group) {
  const add = (geometry, color, [x,y,z], scale = [1,1,1]) => {
    const mesh = new THREE.Mesh(geometry,paint(color));
    mesh.position.set(x,y,z);
    mesh.scale.set(...scale);
    group.add(mesh);
    return mesh;
  };
  return {
    ball: (color, at, scale) => add(sphere,color,at,scale),
    cup: (color, at, scale) => add(dome,color,at,scale),
    box: (color, at, size) => add(new THREE.BoxGeometry(...size),color,at),
    ring: (color, at, radius, thick, arc) => add(new THREE.TorusGeometry(radius,thick,6,14,arc),color,at),
    link(color, from, to, wide, narrow = wide) {
      const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
      const mesh = add(new THREE.CylinderGeometry(narrow,wide,a.distanceTo(b),8),color,a.clone().add(b).divideScalar(2).toArray());
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),b.sub(a).normalize());
      return mesh;
    }
  };
}

/* One monkey in one pose, with the shoulders of an action hero. Points are [x, y, z] with the feet at y = 0 and the face
   towards +z. */
function monkey({hip, lean = [0,0], look = [0,0], hands, knees, feet, shirt, sleeves = FUR, trousers, boots = '#2c2024', shades, dress, extra}) {
  const group = new THREE.Group(), make = modeller(group), {ball, link} = make;
  const chest = [hip[0]+lean[0],hip[1]+18,hip[2]+lean[1]];
  link(shirt,hip,chest,8.5,11.5);
  ball(trousers,hip,[9.5,7,8]);
  ball(shirt,[chest[0],chest[1]+1,chest[2]],[13,8.5,8.5]);
  for (const side of [-1,1]) ball(shirt,[chest[0]+side*5,chest[1]+1,chest[2]+4.5],[5.6,4.8,4.6]);
  link(FUR,[chest[0],chest[1]+4,chest[2]],[chest[0],chest[1]+12,chest[2]+2],7,5.5);
  link('#3a2418',[hip[0],hip[1]+3,hip[2]],[hip[0],hip[1]+6,hip[2]],9.8);
  ball('#d8b050',[hip[0],hip[1]+4.5,hip[2]+9.4],[2.4,1.8,1]);
  [-1,1].forEach((side,i) => {
    const shoulder = [chest[0]+side*12.5,chest[1]+2,chest[2]], hand = hands[i];
    const elbow = [0,1,2].map(n => (shoulder[n]+hand[n])/2+[side*5,-5,-2][n]);
    ball(sleeves,shoulder,[5.6,5.4,5.6]);
    link(sleeves,shoulder,elbow,5,4);
    link(FUR,elbow,hand,4.6,3);
    ball(FUR,elbow,[4.2,4.2,4.2]);
    ball(SKIN,hand,[3.8,3.4,3.8]);
    link(trousers,[hip[0]+side*4.5,hip[1],hip[2]],knees[i],6,4.8);
    ball(trousers,knees[i],[4.9,4.9,4.9]);
    link(trousers,knees[i],feet[i],4.6,3.6);
    ball(boots,[feet[i][0],feet[i][1]-1,feet[i][2]+2.5],[4.4,3.4,6.8]);
  });
  const tail = new THREE.CatmullRomCurve3([[0,-3,-7],[4,-8,-17],[13,-3,-23],[15,8,-20],[10,11,-18]].map(([x,y,z]) =>
    new THREE.Vector3(hip[0]+x,Math.max(2,hip[1]+y),hip[2]+z)));
  group.add(new THREE.Mesh(new THREE.TubeGeometry(tail,14,1.7,6),paint(FUR)));

  const head = new THREE.Group(), face = modeller(head);
  head.position.set(chest[0],chest[1]+17,chest[2]+3);
  head.rotation.set(look[1],look[0],0);
  head.scale.setScalar(.88);
  group.add(head);
  face.ball(FUR,[0,0,0],[11,10.5,10.5]);
  face.ball(FACE,[0,.5,5],[8.6,6.4,6]);
  face.ball(FUR,[0,5,8.6],[8.4,2,3.4]);
  face.ball(FACE,[0,-4.8,7.6],[7.4,5,5.8]);
  face.ball(SKIN,[0,-7.6,7],[6.4,3,5]);
  face.ball(DARK,[0,-6.2,12.6],[4,.7,1]);
  for (const side of [-1,1]) {
    face.ball(FUR,[side*11,0,0],[4,4.6,2.4]);
    face.ball(SKIN,[side*11.4,0,1.2],[2.5,3,1.6]);
    face.ball(DARK,[side*1.4,-2.6,12.8],[.8,.7,.7]);
    if (shades) face.ball('#14141c',[side*4.2,1.6,9.4],[4.2,2.8,2.6]);
    else {
      face.ball('#ece4d0',[side*3.7,1.8,10],[2.5,1.9,1.6]);
      face.ball('#140c10',[side*3.4,1.7,11.4],[1.2,1.3,.8]);
    }
  }
  if (shades) face.box('#14141c',[0,2.6,11],[8,1.4,1.4]);
  dress(face);
  extra?.(make,{chest,hip});
  return group;
}

const typing = (i, y, z) => [[-5,y+(i%2)*3,z],[5,y+3-(i%2)*3,z]];

/* Each entry returns the pose for frame 0 to 3. Clothes and places are those of the adventure. */
const poses = {
  // Crouches in the armour of a marine and types on the keyboard on his knees.
  samu: i => ({
    hip:[0,12,0], lean:[0,6], look:[0,[0,.05,0,-.08][i]], shirt:'#4c6430', trousers:'#3c4c28',
    hands:typing(i,20,21), knees:[[-9,20,12],[9,20,12]], feet:[[-8,3,8],[8,3,8]],
    dress({cup, ball}) {
      cup('#5c7834',[0,2.5,-1],[12.8,12,13]);
      ball('#3c5424',[0,3,0],[13.4,1.6,14.8]);
      ball('#2c2c30',[0,7,10.4],[5,2.6,2]); // goggles
    },
    extra({ball, box}, {chest}) {
      ball('#465a30',[chest[0],chest[1]-4,chest[2]-7],[9,11,6]);
      for (const side of [-1,1]) {
        ball('#6c8840',[side*13,chest[1]+5,chest[2]],[6.6,4.4,6.6]);
        ball('#c89838',[side*5,chest[1]-3,chest[2]+8.4],[2.6,2,1.4]);
      }
      box('#a8b0b8',[0,17,21],[24,2.5,9]);
    }
  }),
  // Plays on his cushion with headphones on, and leans into the bends.
  lobo: i => {
    const side = [-1,0,1,0][i];
    return {
      hip:[0,12,0], lean:[side*3,3], look:[side*.1,.05], shirt:'#6c34b0', trousers:'#30405c', shades:true,
      hands:[[-6+side*2,24+side*2,16],[6+side*2,24-side*2,16]], knees:[[-19,10,9],[19,10,9]], feet:[[5,9,16],[-5,9,16]],
      dress({ball, ring}) {
        ball('#5a3018',[0,4,-1],[12,9,11]);
        for (const x of [-4,0,4]) ball('#5a3018',[x,11,1],[3.5,3,4]);
        ring('#5c6470',[0,1,0],12.8,1.2,Math.PI);
        for (const s of [-1,1]) ball('#e04838',[s*12.8,0,0],[3.4,5.5,5.5]);
      },
      extra({ball, box}) {
        ball('#3a68b8',[0,3,3],[26,4,19]);
        box('#e8e4d8',[side*2,24,18],[15,5,4]).rotation.z = -side*.25;
        box('#d83830',[side*2+4,24.5,20.2],[3,2,.6]);
      }
    };
  },
  // Sits on the sill and fishes through the window. Now and then something pulls.
  dago: i => {
    const pull = [0,1,0,4][i];
    return {
      hip:[0,22,0], lean:[0,-pull*.6], look:[0,-pull*.03], shirt:'#b82820', trousers:'#2c4478',
      hands:[[-3,31+pull,14],[4,29+pull,11]], knees:[[-6,20,13],[6,20,13]], feet:[[-6,5,14],[6,5,14]],
      dress({cup, ball}) {
        cup('#d83830',[0,2.5,-.5],[12.4,11,12.4]);
        ball('#a82430',[0,3.5,11],[8.5,1.4,8]);
      },
      extra({link}) {
        link('#7a4a28',[4,26+pull,6],[-2,66+pull*2,38],1.1,.7);
        link('#b8c8e0',[-2,66+pull*2,38],[-2,18,40],.5);
      }
    };
  },
  // Sits on a crate in the pith helmet, with the boomerang on his back, and types.
  kartones: i => ({
    hip:[0,25,0], lean:[0,3], look:[[0,0,.25,0][i],[.12,.16,.1,.14][i]], shirt:'#a88048', sleeves:'#a88048', trousers:'#6c4c28',
    hands:typing(i,37,19), knees:[[-7,24,14],[7,24,14]], feet:[[-7,6,15],[7,6,15]],
    dress({cup, ball}) {
      ball('#c8a868',[0,4,0],[16,1.6,17]);
      cup('#e0c488',[0,4,0],[12,11,12]);
      ball('#7a5c34',[0,5.5,0],[12.4,1.4,12.4]);
    },
    extra({box, link}, {chest}) {
      box('#7a5230',[0,9,-1],[24,18,18]);
      box('#4a2e1c',[0,9,8.2],[24,2,.6]);
      link('#d8a860',[0,chest[1]+12,chest[2]-14],[0,chest[1],chest[2]-9],2.2);
      link('#d8a860',[0,chest[1],chest[2]-9],[0,chest[1]-10,chest[2]-15],2.2);
    }
  })
};
const TURN = {samu:-.95, lobo:.3, dago:-1.05, kartones:-.95};

/* Renders all figures once into one page of sprites: a row for each monkey, a column for each frame. */
export function createTroop() {
  const width = CELL.width*FRAMES, height = CELL.height*NAMES.length;
  const page = new THREE.RenderTarget(width,height,{magFilter:THREE.NearestFilter, minFilter:THREE.NearestFilter});
  return {
    texture:page.texture,
    render(renderer) {
      const studio = new THREE.Scene(), camera = new THREE.OrthographicCamera(0,width,0,-height,-200,200);
      NAMES.forEach((name,row) => {
        for (let i=0; i<FRAMES; i++) {
          const stand = new THREE.Group(), figure = monkey(poses[name](i));
          figure.rotation.y = TURN[name];
          stand.rotation.x = .3; // The camera looks down on them.
          stand.position.set((i+.5)*CELL.width,-(row+1)*CELL.height+7,0);
          stand.add(figure);
          studio.add(stand);
        }
      });
      const color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
      renderer.setClearColor('#000000',0);
      renderer.setRenderTarget(page);
      renderer.render(studio,camera);
      renderer.setRenderTarget(null);
      renderer.setClearColor(color,alpha);
      studio.traverse(thing => { if (thing.geometry && thing.geometry !== sphere && thing.geometry !== dome) thing.geometry.dispose(); });
    }
  };
}
