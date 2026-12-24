import { painter } from './cellar.js';

/* The textures of the cabin. Like those of 1996 they are small, grimy and full of contrast, with the light painted from the
   upper left. One texel covers about two units, so the 320 × 200 picture shows them without noise. */
const LIGHT = 'rgba(255,226,170,.32)', SHADE = 'rgba(10,4,8,.42)', SOOT = 'rgba(10,4,8,.7)';

/* A painter with raised plates: light on the upper and left edge, dark on the others */
function atelier(width, height, seed) {
  const tools = painter(width,height,seed), {rect, random} = tools;
  const plate = (color, x, y, w, h) => {
    rect(color,x,y,w,h);
    rect(LIGHT,x,y,w,1);
    rect(LIGHT,x,y+1,1,h-1);
    rect(SHADE,x+1,y+h-1,w-1,1);
    rect(SHADE,x+w-1,y+1,1,h-2);
  };
  const disc = (color, x, y, rx, ry = rx) => {
    for (let v=-Math.ceil(ry); v<=ry; v++) for (let u=-Math.ceil(rx); u<=rx; u++) if ((u/rx)**2+(v/ry)**2 <= 1) rect(color,x+u,y+v,1,1);
  };
  const speckle = (color, count, x = 0, y = 0, w = width, h = height) => {
    for (let i=0; i<count; i++) rect(color,x+Math.floor(random()*w),y+Math.floor(random()*h),1,1);
  };
  return {...tools, plate, disc, speckle};
}
const pick = (list, random) => list[Math.floor(random()*list.length)];

/* Wide planks, upright on the walls and lying on the floor */
export function planks(seed, tones, lying) {
  const {art, rect, wear, random} = atelier(64,64,seed);
  const put = (color, u, v, w, h) => lying ? rect(color,v,u,h,w) : rect(color,u,v,w,h);
  for (let u=0; u<64; u+=16) {
    const joint = Math.floor(8+random()*46);
    put(tones[u/16],u,0,16,64);
    put('rgba(255,210,150,.12)',u,0,16,joint);
    for (let i=0; i<7; i++) {
      const at = u+2+Math.floor(random()*11), from = Math.floor(random()*64), long = 8+Math.floor(random()*26);
      put(i%3 ? 'rgba(20,8,4,.2)' : 'rgba(255,214,150,.13)',at,from,1,long);
      put(i%3 ? 'rgba(20,8,4,.2)' : 'rgba(255,214,150,.13)',at,from-64,1,long);
    }
    put(LIGHT,u+1,0,1,64);
    put('#160a08',u,0,1,64);
    put(SHADE,u+15,0,1,64);
    put('#160a08',u,joint,16,1);
    put(LIGHT,u+1,joint+1,14,1);
    for (const at of [u+4,u+11]) {
      put('#1c100c',at,joint+4,1,1);
      put('#1c100c',at,joint-4,1,1);
    }
    if (random() > .4) {
      const knot = Math.floor(random()*56);
      put(SHADE,u+5,knot,5,6);
      put(SOOT,u+6,knot+1,3,4);
      put(LIGHT,u+7,knot+2,1,1);
    }
  }
  for (let i=0; i<5; i++) { // years of dirt and water
    const u = random()*60, v = random()*50;
    for (let n=0; n<26; n++) put('rgba(8,6,8,.22)',u+(random()+random()-1)*9,v+(random()+random()-1)*16,2,3);
  }
  wear(.34);
  return art;
}

/* Steel plates that somebody carried up the tree, with rust below the bolts */
export function panels() {
  const {art, rect, plate, crawl, speckle, wear, random} = atelier(64,32,67);
  for (const x of [0,32]) {
    plate(x ? '#55565a' : '#5e5f62',x,0,32,32);
    plate('#46474c',x+4,5,24,20);
    for (let y=8; y<23; y+=4) {
      rect(SOOT,x+7,y,18,2);
      rect(LIGHT,x+7,y+2,18,1);
    }
    for (const u of [2,29]) for (const v of [2,28]) {
      rect('#a8a49c',x+u,v,1,1);
      crawl('#5c3420',x+u,v+1,7,0,1);
    }
  }
  speckle('#6c4028',50,0,22,64,10);
  speckle(SOOT,120,0,20,64,12);
  for (let i=0; i<5; i++) crawl(SOOT,random()*64,random()*10,20,0,1);
  wear(.3);
  return art;
}

/* Worn yellow and black stripes around the hatch */
export function hazard() {
  const {art, rect, speckle, wear} = atelier(64,8,29);
  rect('#1c1a18',0,0,64,8);
  for (let y=0; y<8; y++) for (let x=-8; x<64; x+=16) rect('#e0a818',x+y,y,8,1);
  speckle('#3c3830',60);
  rect(LIGHT,0,0,64,1);
  rect(SOOT,0,7,64,1);
  wear(.35);
  return art;
}

export function bark() {
  const {art, rect, crawl, wear, random} = atelier(32,64,31);
  rect('#4c3524',0,0,32,64);
  for (let x=0; x<32; x+=4) {
    for (let y=0; y<64; y+=16) rect(pick(['#6a4c32','#5c402a','#785a3c'],random),x+Math.floor(random()*2),y+Math.floor(random()*6),2,9+Math.floor(random()*5));
    crawl('#1c100c',x,0,64,0,1);
  }
  for (let i=0; i<7; i++) rect('#5c7034',random()*28,random()*60,3,2);
  wear(.25);
  return art;
}

export function crate() {
  const {art, rect, plate, wear} = atelier(32,32,19);
  rect('#6c4826',0,0,32,32);
  for (let y=4; y<28; y+=6) plate('#8a6032',4,y,24,6);
  for (let i=0; i<24; i++) {
    rect('#a4763e',4+i,26-i,3,2);
    rect(SHADE,4+i,28-i,3,1);
  }
  for (const [x,y,w,h] of [[0,0,32,5],[0,27,32,5],[0,5,5,22],[27,5,5,22]]) plate('#a07038',x,y,w,h);
  for (const x of [2,29]) for (const y of [2,29]) rect('#241810',x,y,1,1);
  wear(.2);
  return art;
}

export function metal(color, rust = 40) {
  const {art, rect, plate, crawl, speckle, wear, random} = atelier(32,32,57);
  plate(color,0,0,32,32);
  speckle(SHADE,60);
  speckle('#8a4a24',rust);
  for (const x of [3,28]) for (const y of [3,28]) {
    rect(SOOT,x,y+1,2,1);
    rect('#e8e4d8',x,y,1,1);
  }
  for (let i=0; i<rust/12; i++) crawl('#7a3c1c',random()*32,random()*20,10,0,1);
  wear(.2);
  return art;
}

/* The way out: heavy planks on iron hinges, with a small window */
export function door() {
  const {art, rect, plate, disc, speckle, wear, random} = atelier(36,64,63);
  for (let i=0; i<4; i++) {
    plate(['#50301f','#46291b','#583624','#4a2c1e'][i],i*9,0,9,64);
    for (let n=0; n<5; n++) rect(SHADE,i*9+2+random()*5,random()*50,1,6+Math.floor(random()*12));
  }
  for (const y of [7,51]) {
    plate('#4a4a58',0,y,28,5);
    rect('#4a4a58',28,y+1,3,3);
    for (const x of [3,12,21]) rect('#c8c4d0',x,y+2,1,1);
  }
  disc('#241810',18,24,9);
  disc('#c08a3c',18,24,8);
  disc('#182c5c',18,24,6);
  rect('#f0e0a0',20,20,3,3);
  rect('#c08a3c',17,17,2,14);
  rect('#c08a3c',11,23,14,2);
  plate('#c89a38',29,33,4,8);
  disc('#f8d878',31,36,1.5);
  speckle(SOOT,40,0,54,36,10);
  wear(.16);
  return art;
}

/* The carving above the door: a monkey with three heads */
export function carving() {
  const {art, rect, plate, disc, wear} = atelier(40,16,3);
  plate('#5c3418',0,0,40,16);
  for (const x of [9,20,31]) {
    disc(SOOT,x+.5,9,5.5,5.5);
    disc('#a86c34',x,8,5,5);
    for (const dx of [-5,5]) disc('#a86c34',x+dx,8,1.5);
    disc('#d09850',x,9,3.4,3.4);
    for (const dx of [-2,1]) rect('#241008',x+dx,7,1,2);
    rect('#241008',x-1,11,3,1);
  }
  wear(.12);
  return art;
}

/* The night behind the window */
export function sea() {
  const {art, rect, disc, speckle, random} = atelier(64,40,41);
  ['#080c24','#0c1434','#122046','#1c305c','#2c4878'].forEach((color,i) => rect(color,0,i*5,64,6));
  speckle('#7088b8',22,0,0,64,20);
  speckle('#ffffff',6,0,0,64,16);
  for (const [x,y,w] of [[36,14,22],[44,11,12],[0,18,14]]) rect('#30446c',x,y,w,2);
  disc('#485c88',36,9,6);
  disc('#fff0b8',36,9,4.6);
  rect('#d8bc78',34,8,2,2);
  rect('#d8bc78',37,11,2,1);
  rect('#0c2040',0,26,64,14);
  for (let i=0; i<44; i++) rect(pick(['#1c4468','#081428','#28587c'],random),random()*60,27+random()*13,3+Math.floor(random()*5),1);
  for (let i=0; i<7; i++) rect('#f0d890',33+random()*5,27+i*2,3,1);
  disc('#10101c',13,27,11,3.5);
  for (let i=0; i<4; i++) {
    rect(i%2 ? '#b82c2c' : '#c8c4c8',10,10+i*4,6,4);
    rect(SHADE,14,10+i*4,2,4);
  }
  rect('#fff8c0',10,6,6,4);
  rect('#8c1c24',9,4,8,2);
  rect('#8c1c24',11,2,4,2);
  return art;
}

/* The sign of the troop. Each O is a monkey in the hat of one of them. */
export function sign() {
  const {art, rect, plate} = atelier(76,17,5);
  const letters = {C:['####','#...','#...','#...','#...','#...','####'], M:['#...#','##.##','#.#.#','#.#.#','#...#','#...#','#...#'],
    N:['#..#','##.#','##.#','#.##','#.##','#..#','#..#'], S:['####','#...','#...','####','...#','...#','####']};
  const fire = ['#fff4b0','#ffe070','#ffc83c','#ffa028','#f87820','#e85020','#c83018'];
  plate('#6c665c',0,0,76,17);
  rect('#141216',2,2,72,13);
  rect('#26242a',2,2,72,4);
  const hats = ['#6c7038','#a82c1c','#b89868','#5c6884'];
  let x = 6;
  [...'CoMoMoNoS'].forEach((letter,i) => {
    if (letter === 'o') {
      rect('#4c2814',x-1,8,8,3);
      rect('#f0c090',x,6,6,6);
      rect('#180c10',x+1,8,1,2);
      rect('#180c10',x+4,8,1,2);
      rect('#a05c38',x+2,11,2,1);
      rect(hats[(i-1)/2],x,4,6,2);
      rect(hats[(i-1)/2],x-1,6,8,1);
      x += 8;
    } else {
      letters[letter].forEach((line,v) => [...line].forEach((dot,u) => {
        if (dot !== '#') return;
        rect('#10061c',x+u+1,6+v,1,1);
        rect(fire[v],x+u,5+v,1,1);
      }));
      x += letters[letter][0].length+2;
    }
  });
  return art;
}

export function notes() {
  const {art, rect, plate, speckle, random} = atelier(44,28,9);
  plate('#8c5c2c',0,0,44,28);
  rect('#6c4824',2,2,40,24);
  speckle('#8c6434',140,2,2,40,24);
  ['#e8d050','#58b890','#e0dcc8','#d86878','#e8d050','#e08838','#58b890','#d86878'].forEach((color,i) => {
    const x = 4+(i%4)*10+Math.floor(random()*2), y = 4+Math.floor(i/4)*11+Math.floor(random()*2);
    rect(SOOT,x+1,y+1,7,8);
    rect(color,x,y,7,8);
    rect('#c02020',x+3,y,1,1);
    for (const v of [3,5]) rect(SHADE,x+1,y+v,4+v%2,1);
  });
  return art;
}

export function poster(sky, glow, sun, shape) {
  const {art, rect, disc, speckle} = atelier(18,24,2);
  rect('#d8c8a0',0,0,18,24);
  rect(sky,1,1,16,18);
  rect(glow,1,11,16,8);
  disc(sun,shape.sun,8,4);
  for (const [u,v,w,h] of shape.dark) rect('#140c14',u,v,w,h);
  rect('#a02820',3,21,12,1);
  speckle(SHADE,16);
  rect(LIGHT,9,0,1,24);
  return art;
}

/* The giant Game Boy, dirty at the bottom and shiny on the left */
export function handheld() {
  const {art, rect, plate, disc, speckle, wear} = atelier(38,72,4);
  plate('#5c5866',0,0,38,72);
  rect('#8c8894',1,1,2,70);
  rect('#3c3844',34,1,3,70);
  plate('#28283c',3,4,32,34);
  ['#d83828','#e8b830','#38a070','#3868b0'].forEach((color,i) => rect(color,5+i*4,40,3,1));
  rect(SOOT,6,51,11,4);
  rect(SOOT,10,48,4,11);
  rect('#282838',5,50,11,4);
  rect('#282838',9,47,4,11);
  rect('#68687c',5,50,11,1);
  for (const [x,y] of [[23,54],[31,49]]) {
    disc(SOOT,x,y+1,3.3);
    disc('#c82428',x,y,3);
    rect('#ff8868',x-1,y-2,2,1);
  }
  for (const x of [12,20]) plate('#34303c',x,62,5,2);
  for (let i=0; i<4; i++) for (let v=0; v<6; v++) rect('#1c1820',27+i*2-Math.floor(v/3),61+v,1,1);
  speckle(SOOT,130,0,52,38,20);
  speckle('#6c4028',30,0,58,38,14);
  wear(.28);
  return art;
}

export function gate() {
  const {art, rect, disc, random} = atelier(30,30,6);
  rect('#0c0418',0,0,30,30);
  for (let i=0; i<34; i++) rect(pick(['#2c1050','#44187c','#1c0a34'],random),random()*29,8+random()*16,1,2+Math.floor(random()*4));
  for (let i=0; i<7; i++) {
    rect('#e0d8f0',3+i*4-(i > 3 ? 1 : 0),2,2,3);
    rect('#d86820',3+i*4-(i > 3 ? 1 : 0),5,2,1);
  }
  for (const [color,r,h] of [['#6c20b0',6,12],['#b048f0',4.4,10],['#ffd0ff',2.6,8]]) {
    disc(color,15,24-h,r);
    rect(color,15-Math.floor(r),24-h,Math.floor(r)*2+1,h);
  }
  rect('#280840',14,18,3,6);
  rect('#f0a030',8,27,14,1);
  return art;
}

export function beach() {
  const {art, rect, speckle, disc} = atelier(30,24,12);
  rect('#e0c888',0,0,30,24);
  speckle('#c0a060',50);
  rect('#2898c8',16,5,14,12);
  rect('#78d8e8',15,5,2,12);
  rect('#8c5828',12,9,13,3);
  for (const [x,y] of [[5,5],[8,14],[3,11]]) {
    disc('#2c7828',x,y,2.4);
    rect('#78b840',x-1,y-1,1,1);
  }
  rect('#c82820',10,8,2,3);
  rect('#141828',0,20,30,4);
  rect('#e8b830',2,21,9,1);
  return art;
}

export function code() {
  const {art, rect, random} = atelier(26,20,17);
  rect('#04201c',0,0,26,20);
  for (let y=2; y<18; y+=2) rect(y%6 ? '#40d088' : '#f0d848',2+Math.floor(random()*3)*2,y,5+Math.floor(random()*12),1);
  rect('#c8ffd8',3,18,2,1);
  return art;
}

export function books() {
  const {art, rect, plate, random} = atelier(34,48,77);
  rect('#140a08',0,0,34,48);
  for (let row=0; row<4; row++) {
    for (let x=2; x<31;) {
      const w = Math.min(32-x,2+Math.floor(random()*3)), h = 6+Math.floor(random()*4), y = 11+row*12-h;
      if (random() > .1) {
        rect(pick(['#a02c20','#28488c','#4c7030','#c08828','#743c80','#b8a480','#28706c'],random),x,y,w,h);
        rect(LIGHT,x,y,1,h);
        rect(SHADE,x+w-1,y,1,h);
        rect('#e8d088',x,y+2,w,1);
      }
      x += w;
    }
    plate('#7c5028',0,11+row*12,34,2);
  }
  for (const x of [0,32]) rect('#8c5c30',x,0,2,48);
  return art;
}

export function chart() {
  const {art, rect, disc, speckle, crawl} = atelier(44,28,13);
  rect('#c8a868',0,0,44,28);
  speckle('#a88448',90);
  for (const [x,y,rx,ry] of [[9,8,6,4],[12,18,5,5],[29,8,8,4],[32,19,7,5]]) {
    disc('#5c4420',x+1,y+1,rx,ry);
    disc('#64803c',x,y,rx,ry);
    disc('#88a04c',x-1,y-1,rx/2,ry/2);
  }
  for (let i=0; i<9; i++) rect('#b82018',11+i*2,16-Math.round(Math.sin(i*.5)*4),1,1);
  for (let i=-2; i<=2; i++) {
    rect('#c81c14',31+i,17+i,1,1);
    rect('#c81c14',31-i,17+i,1,1);
  }
  crawl('#7c5c2c',22,0,28,0,1);
  rect(SHADE,0,27,44,1);
  rect(LIGHT,0,0,44,1);
  return art;
}

/* A woven rug with a border. `round` draws rings. */
export function rug(base, mark, trim, round) {
  const {art, ctx, rect, disc, wear} = atelier(56,40,83);
  if (round) {
    [[trim,1],[base,.94],[trim,.8],[base,.74],[mark,.5],[trim,.42],[base,.36],[mark,.16]].forEach(([color,r]) => disc(color,27.5,19.5,28*r,20*r));
    for (let i=0; i<16; i++) disc(mark,27.5+Math.cos(i*Math.PI/8)*18,19.5+Math.sin(i*Math.PI/8)*12.6,1.6);
  } else {
    rect(base,0,0,56,40);
    for (const [color,n] of [[trim,2],[mark,4],[base,6]]) rect(color,n,n,56-n*2,40-n*2);
    for (let i=0; i<3; i++) for (let v=-7; v<=7; v++) rect(Math.abs(v) < 4 ? trim : mark,13+i*15-(7-Math.abs(v)),20+v,(7-Math.abs(v))*2+1,1);
  }
  ctx.globalCompositeOperation = 'source-atop';
  for (let y=0; y<40; y+=2) rect('rgba(10,4,8,.16)',0,y,56,1);
  ctx.globalCompositeOperation = 'source-over';
  wear(.2);
  return art;
}

export function curtain() {
  const {art, rect, wear} = atelier(16,40,71);
  for (let x=0; x<16; x++) rect(['#260c0c','#3c1210','#541a14','#64241a','#481612','#300e0e'][x%6],x,0,1,40);
  for (const y of [34,36]) rect('#7c5c28',0,y,16,1);
  rect(SOOT,0,0,16,2);
  wear(.12);
  return art;
}

/* The fire in the stove, in three frames next to each other */
export function fire() {
  const {art, rect, random} = atelier(48,12,37);
  rect('#200804',0,0,48,12);
  for (let frame=0; frame<3; frame++) for (let x=1; x<15; x++) {
    const high = 4+Math.floor(random()*5+Math.sin(x/16*Math.PI)*3);
    ['#b82808','#f07010','#ffc030','#fff4a0'].forEach((color,i) => rect(color,frame*16+x,Math.min(11,12-high+i*2),1,Math.max(1,high-i*2)));
  }
  for (let x=3; x<48; x+=4) rect('#181014',x,0,1,12);
  return art;
}

/* The walls of the shaft: the bricks of Room 2, in its teal light. The light is stronger near the bottom. */
export function shaft() {
  const {art, rect, plate, random} = atelier(32,48,91);
  rect('#0c1420',0,0,32,48);
  for (let row=0; row<8; row++) for (let i=-1; i<4; i++) {
    const deep = row/7;
    plate(['#34383c','#3c4044','#2c3034'][Math.floor(random()*3)],i*10+row%2*5,row*6,9,5);
    rect(`rgba(90,220,200,${deep*.4})`,i*10+row%2*5,row*6,9,5);
  }
  rect('rgba(4,2,8,.55)',0,0,32,5);
  return art;
}

/* The lid of the hatch: planks in an iron frame, with the number of the room below */
export function lid() {
  const {art, rect, plate, wear} = atelier(36,28,23);
  for (let i=0; i<4; i++) plate(['#7c5028','#6c4420','#88582c','#704824'][i],i*9,0,9,28);
  for (const [x,y,w,h] of [[0,0,36,4],[0,24,36,4],[0,4,4,20],[32,4,4,20]]) plate('#50525c',x,y,w,h);
  for (const x of [1,11,24,34]) for (const y of [1,26]) rect('#d0ccc0',x,y,1,1);
  const digits = {0:['###','#.#','#.#','#.#','###'], 2:['###','..#','###','#..','###']};
  [0,2].forEach((digit,i) => digits[digit].forEach((line,v) => [...line].forEach((dot,u) => {
    if (dot === '#') rect('#f0b828',10+i*9+u*2,9+v*2,2,2);
  })));
  wear(.2);
  return art;
}

export function plaid() {
  const {art, rect, wear} = atelier(32,32,43);
  rect('#54241c',0,0,32,32);
  for (let i=0; i<32; i+=8) {
    rect('rgba(20,20,50,.45)',i,0,4,32);
    rect('rgba(20,20,50,.45)',0,i,32,4);
    rect('rgba(250,210,90,.5)',i+6,0,1,32);
    rect('rgba(250,210,90,.5)',0,i+6,32,1);
  }
  wear(.15);
  return art;
}

/* Leaves with a transparent background. `hang` lets them grow down from the ceiling. */
export function leaves(seed, hang) {
  const {art, rect, random} = atelier(40,28,seed);
  for (let i=0; i<46; i++) {
    const a = random(), x = 20+(a-.5)*(hang ? 38 : 34), far = random();
    const y = hang ? far*(26-Math.abs(x-20)*.6) : 27-far*(26-Math.abs(x-20)*.9);
    const light = hang ? 1-far : far, [dark,color,top] = light > .6 ? ['#2c5420','#5c9034','#a0c850'] : ['#14301c','#2c5c28','#4c8030'];
    rect(dark,x-2,y,5,3);
    rect(color,x-2,y-1,4,3);
    rect(top,x-1,y-1,2,1);
  }
  return art;
}
