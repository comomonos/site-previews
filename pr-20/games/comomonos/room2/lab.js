import * as THREE from 'three';
import { canvas, texture } from './pixels.js';
import { retro } from './retro.js';

// Paint the wear into the texels. It should swim with the floor, even when the camera moves very slowly.
function paint(width, height, draw) {
  const art = canvas(width,height), ctx = art.getContext('2d');
  let seed = 43;
  const random = () => (seed = seed*16807 % 2147483647)/2147483647;
  const rect = (color,x,y,w,h) => {
    ctx.fillStyle = color;
    ctx.fillRect(x,y,w,h);
  };
  const bolt = (x,y) => {
    rect('#848394',x,y+1,3,3);
    rect('#171523',x,y,3,3);
    rect('#5c596a',x+1,y+1,1,1);
  };
  draw(rect,bolt,random);
  const image = ctx.getImageData(0,0,width,height);
  // Broad stains under chips and scratches. Use a fixed seed so switching modes leaves them in place.
  for (const size of [8,4,2,1]) {
    for (let y=0; y<height; y+=size) for (let x=0; x<width; x+=size) {
      const gain = 1+(random()-.5)*(size === 1 ? .38 : .16);
      for (let j=y; j<y+size; j++) for (let i=x; i<x+size; i++) {
        const at = (j*width+i)*4;
        for (let c=0; c<3; c++) image.data[at+c] *= gain;
      }
    }
  }
  ctx.putImageData(image,0,0);
  return texture(art,true);
}

function stencil(rect, x, y, color) {
  // The cut-outs of the Room 2 stencil, reused on the wall and the floor.
  for (const [u,v,w,h] of [[0,0,15,4],[0,20,15,4],[0,4,4,7],[0,13,4,7],[11,4,4,7],[11,13,4,7],
    [19,0,15,4],[30,4,4,7],[19,10,9,4],[30,10,4,4],[19,14,4,6],[19,20,15,4]]) rect(color,x+u,y+v,w,h);
}

// One 256 × 256 texture page. Each plate gets two triangles, including the ones with painted lines.
function plates() {
  return paint(256,256,(rect,bolt,rnd) => {
    for (let n=0; n<16; n++) {
      const x = n%4*64, y = Math.floor(n/4)*64;
      const fill = (color,u,v,w,h) => rect(color,x+u,y+v,w,h);
      const steel = ['#545260','#4b4a57','#575564','#494859'][n%4];
      fill('#171822',0,0,64,64);
      fill('#888590',1,1,62,62);
      fill('#2b2838',2,2,62,62);
      fill(steel,2,2,60,60);
      for (const a of [4,57]) for (const b of [4,57]) bolt(x+a,y+b);
      if (n >= 12) {
        fill('#86818c',8,8,48,48);
        fill('#19192a',8,8,47,47);
        for (let v=10; v<54; v+=5) {
          fill('#635e6d',10,v,43,2);
          fill('#373643',10,v+2,43,1);
        }
        fill(steel,30,9,3,46);
      } else if (n >= 8) {
        const u = n%2 ? 8 : 46;
        fill('#c79243',u,0,7,64);
        fill('#95804e',u+9,0,1,64);
        if (n >= 10) for (let i=0; i<24; i++) fill('#c49a58',u === 8 ? 25+i : 12+i,18+Math.abs(12-i),3,6);
      } else if (n === 7) {
        stencil(fill,15,20,'#b7b2a1');
      }
      for (let i=0; i<120; i++) {
        const u = Math.floor(rnd()*58)+2, v = Math.floor(rnd()*60)+2;
        fill(i%3 ? '#14101f30' : '#dbd1c928',u,v,1+Math.floor(rnd()*4),1);
        if (i%9 === 0) fill(steel,u,v+1,3,2);
      }
      for (let i=0; i<4; i++) {
        const u = Math.floor(rnd()*40)+5, v = Math.floor(rnd()*42)+4;
        for (let j=0; j<10; j++) fill('#20192455',u+j,v+Math.floor(j*.6),2,1);
      }
    }
  });
}

function deck(width, depth, map, ceiling = false) {
  const columns = 10, rows = Math.round(depth/60);
  const geometry = new THREE.PlaneGeometry(width,depth,columns,rows).toNonIndexed();
  const uv = geometry.attributes.uv;
  for (let j=0; j<rows; j++) for (let i=0; i<columns; i++) {
    let n = (i*3+j*5+i*j)%7;
    if (ceiling) n = i%3 === 0 ? 12 : n;
    else if (i === 0 || i === columns-1 || j === 0 || j === rows-1) n = 12+(i+j)%4;
    else if (i === 3 || i === 6) n = 8+Number(i === 6)+2*(j%2);
    else if (i === 5 && j === 2) n = 7;
    const first = (j*columns+i)*6;
    for (let k=first; k<first+6; k++) {
      const u = Math.round(uv.getX(k)*columns)-i, v = rows-Math.round(uv.getY(k)*rows)-j;
      uv.setXY(k,(n%4+u)/4,1-(Math.floor(n/4)+v)/4);
    }
  }
  const surface = new THREE.Mesh(geometry,retro({map,color:ceiling ? '#89859c' : '#ffffff'}));
  surface.rotation.x = ceiling ? Math.PI/2 : -Math.PI/2;
  return surface;
}

function masonry() {
  return paint(128,128,(rect,bolt,rnd) => {
    rect('#181723',0,0,128,128);
    for (let j=0; j<8; j++) for (let i=-1; i<4; i++) {
      const x = i*32+j%2*16, y = j*10;
      rect('#565465',x+1,y+1,31,9);
      rect(['#383343','#3f3c4d','#444154'][Math.floor(rnd()*3)],x+1,y+2,31,8);
      for (let k=0; k<6; k++) rect('#1a172944',x+Math.floor(rnd()*26),y+Math.floor(rnd()*9),5,1);
    }
    for (let x=0; x<128; x+=32) {
      rect('#555366',x,82,30,42);
      rect('#2f2c3b',x+1,84,29,39);
      rect('#3d384a',x+2,85,27,36);
      for (let u=0; u<8; u++) rect('#19152250',x+u*4,84,3,Math.floor(rnd()*28));
      for (const y of [86,117]) for (const u of [3,25]) bolt(x+u,y);
    }
    rect('#767582',0,77,128,1);
    rect('#4a4659',0,78,128,3);
    for (let i=0; i<90; i++) {
      const x = Math.floor(rnd()*128), y = Math.floor(rnd()*10)*8;
      rect('#110f201c',x,y,1+Math.floor(rnd()*5),Math.floor(rnd()*26));
    }
  });
}

// A single strip of translucent texels fades the shafts into the pools baked on the floor.
function tubes() {
  const ramp = canvas(1,32), ctx = ramp.getContext('2d');
  for (let y=0; y<32; y++) {
    ctx.fillStyle = `rgba(255,255,255,${(1-y/31)**2})`;
    ctx.fillRect(0,y,1,1);
  }
  const material = retro({map:texture(ramp),color:'#234e50',light:'none',warp:false,fogged:false});
  material.blending = THREE.AdditiveBlending;
  material.transparent = true;
  material.depthWrite = false;
  const geometry = new THREE.CylinderGeometry(11,63,137,8,1,true);
  return [-112,112].map(x => {
    const beam = new THREE.Mesh(geometry,material);
    beam.position.set(x,68.5,-12);
    return beam;
  });
}

export function pedestals(lab, stands) {
  const grille = paint(96,16,(rect,bolt) => {
    rect('#161426',0,0,96,16);
    rect('#595065',0,0,96,2);
    rect('#393347',0,3,96,10);
    for (let x=26; x<70; x+=3) rect('#171724',x,5,2,7);
    for (const x of [3,90]) bolt(x,6);
    for (const x of [9,72]) {
      rect('#121221',x-1,4,17,8);
      rect('#388c93',x,5,15,5);
      rect('#7eecda',x,6,15,2);
    }
  });
  const panel = retro({map:grille,light:'none'});
  for (const {x,z,turn,width} of stands) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(width,12,4),panel);
    face.position.set(x+Math.sin(turn)*12.5,6,z+Math.cos(turn)*12.5);
    face.rotation.y = turn;
    lab.add(face);
  }
}

/* The number of the room. It hangs in the same place in both modes. */
export function createSign() {
  const sign = paint(64,32,(rect,bolt) => {
    rect('#171924',0,0,64,32);
    rect('#685347',1,1,62,30);
    rect('#372834',2,2,60,28);
    for (const x of [4,57]) {
      bolt(x,4);
      bolt(x,25);
      for (let i=0; i<3; i++) rect('#e68445',x-1,10+i*5,5,3);
    }
    stencil(rect,15,4,'#ffb762');
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(64,32),retro({map:sign,light:'none'}));
}

// The PC keeps the original brickwork. Fit this shell to the same bounds and collision surfaces.
export function createLab(width, height, depth, stands) {
  const lab = new THREE.Group();
  const metal = plates(), ceiling = deck(width,depth,metal,true);
  ceiling.position.y = height;
  lab.add(deck(width,depth,metal),ceiling);
  pedestals(lab,stands);
  const brick = retro({map:masonry()});
  for (const [length,x,z,turn] of [[width,0,-depth/2,0],[width,0,depth/2,Math.PI],
    [depth,-width/2,0,Math.PI/2],[depth,width/2,0,-Math.PI/2]]) {
    const geometry = new THREE.PlaneGeometry(length,height,Math.round(length/60),3);
    const uv = geometry.attributes.uv;
    for (let i=0; i<uv.count; i++) uv.setX(i,uv.getX(i)*length/height);
    const wall = new THREE.Mesh(geometry,brick);
    wall.position.set(x,height/2,z);
    wall.rotation.y = turn;
    lab.add(wall);
  }
  const plate = createSign();
  plate.position.set(0,123,-depth/2+1);
  lab.add(plate);
  // Slack leads from the pipe runs to the fluorescent tubes.
  const cable = retro({color:'#191425'});
  for (const side of [-1,1]) {
    const path = [[70,height-19,-depth/2+6],[86,111,-depth/3],[118,116,-depth/6],[126,142,-12]];
    const wire = new THREE.CatmullRomCurve3(path.map(([x,y,z]) => new THREE.Vector3(x*side,y,z)));
    lab.add(new THREE.Mesh(new THREE.TubeGeometry(wire,10,1.4,4),cable));
  }
  const [steady,loose] = tubes();
  lab.add(steady,loose);
  return {group:lab,steady,loose};
}
