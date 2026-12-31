import { painter } from './cellar.js';

// Small repeatable pages for the deck. Work at the same texel density as the lab.
export function timber(trunk = false) {
  const {art,rect,wear,random} = painter(64,64,47);
  const wood = trunk ? ['#694534','#634042','#42283c','#7b5245'] : ['#765054','#594058','#845954','#714b43'];
  for (let x=0; x<64; x+=16) {
    rect(wood[x/16],x,0,16,64);
    rect('#251c32',x,0,2,64);
    rect('#ad7e64',x+2,0,1,64);
    for (let i=0; i<17; i++) {
      const w = 1+Math.floor(random()*2);
      rect(i%4 ? '#20142b43' : '#f5bc9133',x+3+random()*11,random()*60,w,4+Math.floor(random()*27));
    }
    const y = Math.floor(random()*40)+10;
    if (trunk) {
      for (let i=0;i<5;i++) rect('#3d283a',x+3+i,y+i*2,2,8);
      rect('#342638',x+8,0,2,14);
      rect('#43253c',x+4,52,2,12);
    } else {
      rect('#bb8e6e',x+2,y,14,2); rect('#21182d',x,y,16,1);
      for (const u of [x+5,x+12]) for (const v of [y-4,y+3]) {
        rect('#21182d',u,v,2,2); rect('#ba9180',u,v,1,1);
      }
    }
  }
  wear(.33);
  return art;
}

export function plate(color,stripes = false) {
  const {art,rect,wear} = painter(48,48,34);
  rect('#1a1729',0,0,48,48); rect('#9492a3',1,1,45,45); rect(color,2,2,44,44);
  rect('#282438',4,4,40,40); rect(color,5,5,38,38);
  if (stripes) {
    for (let y=6;y<42;y++) for (let x=6;x<42;x++) rect((x+y)%18 < 9 ? '#f4a234' : '#252234',x,y,1,1);
  }
  for (const x of [3,42]) for (const y of [3,42]) {
    rect('#29253a',x,y,3,3); rect('#ccd4d3',x,y,2,1);
  }
  wear(.32);
  return art;
}

// Postal wing badge. The gold envelope on the courier's backpack goes on the freight too.
export function wings() {
  const {art,rect} = painter(48,24,1);
  for (let i=0;i<3;i++) {
    rect('#ffb033',i*3,5+i*4,15-i*3,3);
    rect('#ffb033',33,5+i*4,15-i*3,3);
  }
  rect('#ffb033',16,5,16,13);
  rect('#ffd773',17,6,14,10);
  for (let i=0;i<16;i++) rect('#754334',16+i,6+Math.floor((7.5-Math.abs(7.5-i))*.76),1,2);
  return art;
}

export function horizon() {
  const {art,rect,random} = painter(512,256,17);
  const sky = ['#100e28','#17163a','#1c1e49','#222354','#2c316e','#404482','#555599','#7761a0',
    '#996397','#b35f81','#e67970','#fd9b67','#ffbc78','#f3795a','#5e3d6c'];
  rect(sky[0],0,0,512,256);
  sky.forEach((c,i) => rect(c,0,48+i*6,512,7));
  for (let i=0;i<280;i++) rect(i%10 ? '#7776b5' : '#fddcab',random()*512,random()*96,1,1);
  for (let i=0;i<28;i++) {
    const x = random()*504, y = 93+random()*30;
    for (let j=0;j<4;j++) rect('#38295160',x+random()*21,y+j,7+Math.floor(random()*26),1);
  }
  // The ridges fall away to the river. Each lookout has a red navigation light.
  for (let layer=0;layer<3;layer++) {
    const hue = ['#52376a','#342856','#1a1938'][layer];
    for (let x=0;x<512;x++) {
      const y = 124+layer*7+Math.sin(x*.042+layer)*6+Math.sin(x*.12)*3+random()*3;
      rect(hue,x,y,1,156);
      if (layer && random() < .18) rect(random() > .5 ? '#ffb657' : '#65cbd2',x,y+random()*10,2,1);
    }
    for (let i=0;i<6;i++) {
      const x = random()*512, y = 114+layer*6+random()*15;
      rect(hue,x,y,6,33); rect(hue,x-4,y+2,14,4); rect(hue,x+3,y-9,1,9);
      rect('#fc6245',x+3,y-9,1,1);
      for (let j=0;j<3;j++) rect('#ffc168',x-3+j*4,y+3,2,1);
    }
  }
  return art;
}

// Fronds cut from folded planes. The two sides catch different colours of light.
export function frond() {
  const {art,rect,wear} = painter(32,64,24);
  for (let y=0;y<64;y++) {
    const u = Math.floor(16+4*Math.sin(y*.08)), w = Math.ceil(11*Math.sin(y/64*Math.PI)**.72);
    for (const s of [-1,1]) {
      for (let x=0;x<w;x++) {
        const rib = (y+Math.floor(x*.85)+s*3)%11;
        if (rib === 0 && x > w*.4) continue;
        const c = s < 0 ? ['#124751','#246664','#388362'] : ['#143550','#245457','#376661'];
        rect(c[rib === 1 ? 2 : rib < 5 ? 1 : 0],u+x*s,y,1,1);
      }
    }
    rect('#679060',u,y,1,1);
  }
  wear(.22);
  return art;
}

// Lobo's last hit leaves the freezer door swinging open.
export function boss(frame) {
  const {art,rect} = painter(48,36,11);
  const ko = frame === 2, ink = '#251c45', ice = '#bddede', flash = '#ffb948';
  rect(ink,0,0,48,36);
  for (let i=0;i<5;i++) rect(['#403568','#674878','#a14e7a','#e26267','#ffc167'][i],0,6+i*4,48,5);
  for (let i=0;i<12;i++) rect('#42345e',i*5,20+(i*3)%7,4,10);
  rect('#736ca7',0,29,48,1);
  rect('#4dcab9',2,2,17,2);
  if (!ko) rect('#ef4443',29,2,5-frame*2,2);
  for (const x of [1,28]) rect('#fce6ae',x,1,19,1);
  // Tiny fighter in a red suit.
  const y = frame === 1 ? 17 : 20;
  rect(ink,6,y+2,9,7);
  rect('#ef4540',7,y+1,7,5);
  rect(flash,8,y-2,5,4);
  rect(ice,10,y-1,4,2);
  for (const x of [6,12]) rect('#ffac61',x,y+6,3,3);
  rect(flash,14,y+1,frame === 1 ? 9 : 3,2);
  // Cabinet, vents and the two doors.
  rect(ink,21,6,17,24);
  rect('#6b86ac',22,7,15,21);
  rect(ice,22,17,13,10);
  rect(ink,23,19,2,5);
  rect('#f7f6ce',23,17,11,1);
  rect(ko ? ink : ice,22,8,13,8);
  if (ko) {
    rect('#72bde5',23,11,10,3);
    rect(ink,35,7,10,11);
    rect(ice,36,8,8,9);
    rect('#6b86ac',37,12,6,2);
    for (const [x,v] of [[17,8],[41,22],[29,5]]) {
      rect(flash,x-2,v,5,1); rect('#fff6b8',x,v-2,1,5);
    }
    // K.O.
    rect(ink,1,5,18,10);
    rect(flash,3,7,2,6);
    for (let i=0;i<3;i++) for (const v of [7+i,12-i]) rect(flash,7-i,v,2,1);
    rect(flash,11,7,5,6); rect(ink,12,8,3,4);
    for (const x of [9,17]) rect(ice,x,12,1,1);
  } else {
    for (const x of [23,30]) rect('#c32740',x,11,4,2);
    for (let i=0;i<3;i++) for (const x of [23+i,32-i]) rect(ink,x,9+i,2,1);
  }
  return art;
}
