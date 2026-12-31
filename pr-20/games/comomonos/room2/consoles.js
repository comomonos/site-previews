import * as THREE from 'three';
import { board, canvas, crop, extrude, filter, loadImage, pixelsOf, texture } from './pixels.js';
import { retro } from './retro.js';

export const SCALE = .5;
const DEPTH = 26;

/* Rectangles in sprite pixels: x, y, width, height. `touch` is the part of the console that must stay in view while
   fingers press the buttons. */
const handheld = {
  native: [160,144],
  buttons: {pad:[14,112,32,32], A:[88,110,20,20], B:[65,121,20,20], select:[37,150,16,10], start:[58,150,16,10]},
  touch: [0,0,120,176]
};
const devices = {
  classic: {...handheld, screen:[20,24,80,72]},
  color: {...handheld, screen:[20,20,80,72]},
  advance: {
    native: [240,160], screen: [44,47,120,80],
    buttons: {pad:[7,66,28,28], A:[183,64,20,20], B:[172,84,20,20], start:[11,102,15,9], select:[18,113,15,9],
      L:[4,32,40,28], R:[164,32,40,28]},
    touch: [0,24,208,112]
  },
  pc: {native:[224,168], screen:[20,24,112,84], buttons:{}, touch:[0,0,152,176]}
};
const plastic = ['#d65b72','#b194d2','#e5a450','#65bfaa']; // site.css, .basement .game:nth-child()

/* Same shades as assets/player/screen.js */
const mono = {
  classic: [[29,45,34],[73,94,55],[142,161,78],[193,207,111]],
  color: [[14,18,31],[34,94,178],[142,223,86],[251,249,230]]
};

/* GitHub Pages renders the cards into the home page. A plain local server lists the folders instead. */
export async function listGames() {
  const read = async url => new DOMParser().parseFromString(await (await fetch(url)).text(),'text/html');
  const home = await read('../../../'); // The homepage, also when a preview serves the site from a subfolder
  const cards = [...home.querySelectorAll('#games .game[data-game], #experiments .game[data-game]')];
  if (cards.length) return cards.map(card => ({...JSON.parse(card.dataset.game), slug:card.dataset.slug}));
  const list = await read('/site-previews/pr-20/games/');
  const slugs = [...list.links].map(a => a.getAttribute('href')).filter(path => /^[a-z0-9-]+\/$/.test(path))
    .map(path => path.slice(0,-1)).sort();
  const games = await Promise.all(slugs.map(async slug => {
    const response = await fetch('/site-previews/pr-20/games/' + slug + '/metadata.json');
    return response.ok ? {...await response.json(), slug} : null;
  }));
  return games.filter(game => ['games','experiments'].includes(game?.section)).sort((a,b) => (a.order ?? 1000) - (b.order ?? 1000));
}

let sprites;
async function drawDevice(name, color) {
  sprites ||= fetch('/site-previews/pr-20/assets/machines.svg').then(response => response.text());
  const svg = new DOMParser().parseFromString(await sprites,'image/svg+xml');
  const symbol = svg.getElementById(name);
  const [,,width,height] = symbol.getAttribute('viewBox').split(' ').map(Number);
  const root = svg.documentElement;
  root.setAttribute('width',width);
  root.setAttribute('height',height);
  root.setAttribute('viewBox',`0 0 ${width} ${height}`);
  root.setAttribute('color',color);
  root.append(...symbol.childNodes);
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml'}));
  try { return crop(await loadImage(url)); } finally { URL.revokeObjectURL(url); }
}

async function drawCover(game, [width, height]) {
  const image = await loadImage('/site-previews/pr-20/games/' + game.slug + '/' + (game.cover || 'cover.png'));
  const out = canvas(width,height), ctx = out.getContext('2d');
  if (game.tint) {
    ctx.fillStyle = game.tint;
    ctx.fillRect(0,0,width,height);
    ctx.globalCompositeOperation = 'multiply';
  }
  const scale = Math.max(width/image.width,height/image.height);
  ctx.imageSmoothingEnabled = scale < 1;
  ctx.drawImage(image,(width-image.width*scale)/2,(height-image.height*scale)/2,image.width*scale,image.height*scale);
  if (!game.coverTitle) return out;
  ctx.globalCompositeOperation = 'source-over';
  await document.fonts.load('32px Jersey');
  const size = width*.2, title = game.coverTitle.toUpperCase(), badge = game.badge ? ' ' + game.badge : '';
  const fonts = [`${size}px Jersey`,`${size*.6}px Jersey`];
  ctx.font = fonts[0];
  const first = ctx.measureText(title).width;
  ctx.font = fonts[1];
  let x = (width-first-ctx.measureText(badge).width)/2;
  const shades = game.tint ? ['#555','#999','#fff','#fff'] : ['#7e2931','#e76139','#ffde84','#ff9174'];
  for (const [text,font,fill,advance] of [[title,fonts[0],shades[2],first],[badge,fonts[1],shades[3],0]]) {
    ctx.font = font;
    [[.11,shades[0]],[.06,shades[1]],[0,fill]].forEach(([drop,style]) => {
      ctx.fillStyle = style;
      ctx.fillText(text,Math.round(x),Math.round(size*(.82+drop)));
    });
    x += advance;
  }
  return out;
}

function average(image) {
  const {data} = pixelsOf(image);
  const sum = [0,0,0];
  for (let i=0; i<data.length; i+=4) for (const c of [0,1,2]) sum[c] += data[i+c];
  const peak = Math.max(...sum) || 1;
  return new THREE.Color().setRGB(...sum.map(v => v/peak),THREE.SRGBColorSpace);
}

export async function createConsole(game, index) {
  const device = devices[game.device] || devices.classic;
  const name = devices[game.device] ? game.device : 'classic';
  const color = game.color || plastic[index % plastic.length];
  const [art, other, cover] = await Promise.all([
    drawDevice(name,color), drawDevice(name,'#ffffff'), drawCover(game,device.native)
  ]);
  const {width, height} = art;
  const group = new THREE.Group(), body = new THREE.Group();
  body.scale.setScalar(SCALE);
  group.add(body);

  const material = retro({map:texture(art), cut:true});
  const shell = new THREE.Mesh(board(art,DEPTH,7),material);
  body.add(shell);

  const coverMap = texture(cover);
  // The covers are larger than their size on screen, and nearest filtering alone breaks their lettering.
  coverMap.generateMipmaps = true;
  coverMap.minFilter = THREE.LinearMipmapLinearFilter;
  const glass = retro({map:coverMap, light:'none'});
  const [sx,sy,sw,sh] = device.screen;
  // A small fixed texture for the PSX. Reduce the lettering once, then let it shimmer with the room.
  let smallCover;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(sw,sh,Math.ceil(sw/32),Math.ceil(sh/32)),glass);
  const place = (mesh, x, y, z) => mesh.position.set(x-width/2,height-y,z);
  place(screen,sx+sw/2,sy+sh/2,2);
  body.add(screen);

  // The plastic changes with the colour and the buttons do not, so two drawings separate the buttons from the plastic.
  const a = pixelsOf(art).data, b = pixelsOf(other).data;
  const buttons = {};
  for (const [key,[x,y,w,h]] of Object.entries(device.buttons)) {
    const cut = filter(crop(art,x,y,w,h),(r,g,bl,al,px,py) => {
      const i = ((py+y)*width+px+x)*4;
      return al && a[i] === b[i] && a[i+1] === b[i+1] && a[i+2] === b[i+2];
    });
    if (key === 'L' || key === 'R') {
      buttons[key] = {rect:[x,y,w,h]};
      continue;
    }
    const mesh = new THREE.Mesh(extrude(cut,5,{inset:1}),retro({map:texture(cut), cut:true}));
    mesh.geometry.translate(0,-h/2,0);
    place(mesh,x+w/2,y+h/2,4);
    body.add(mesh);
    buttons[key] = {rect:[x,y,w,h], mesh};
  }

  const [nativeWidth,nativeHeight] = device.native;
  const pixels = new Uint8Array(nativeWidth*nativeHeight*4);
  const live = new THREE.DataTexture(pixels,nativeWidth,nativeHeight);
  live.colorSpace = THREE.SRGBColorSpace;
  live.magFilter = live.minFilter = THREE.NearestFilter;
  // DataTexture rows start at the bottom of the plane and emulator rows start at the top.
  const liveScreen = new THREE.Mesh(screen.geometry.clone(),retro({map:live, light:'none', warp:false}));
  const uv = liveScreen.geometry.attributes.uv;
  for (let i=0; i<uv.count; i++) uv.setY(i,1-uv.getY(i));
  liveScreen.position.copy(screen.position);
  liveScreen.visible = false;
  body.add(liveScreen);

  const theme = game.colorPalette?.map(key => {
    const value = parseInt(game.theme[key].slice(1,7),16);
    return [value>>16,value>>8&255,value&255];
  });
  const shades = name === 'classic' ? mono.classic : theme || mono.color;

  return {
    game, group, body, buttons, width, height, touch:device.touch, screen:device.screen,
    thumbnail() {
      const icon = crop(art);
      icon.getContext('2d').drawImage(cover,sx,sy,sw,sh);
      return icon;
    },
    color, glow: average(cover),
    playable: !!game.rom,
    toLocal: (x, y, z = 0) => new THREE.Vector3(x-width/2,height-y,z),
    setStyle(psx) {
      if (psx && !smallCover) {
        const art = canvas(sw,sh);
        art.getContext('2d').drawImage(cover,0,0,sw,sh);
        smallCover = texture(art);
      }
      glass.image.value = psx ? smallCover : coverMap;
    },
    async setColor(next) {
      this.color = next;
      const old = material.image.value;
      material.image.value = texture(await drawDevice(name,next));
      old.dispose();
    },
    /* A cartridge for the original Game Boy outputs four greys. */
    draw(frame, grey) {
      if (!grey) pixels.set(frame);
      else for (let i=0; i<frame.length; i+=4) {
        const light = (frame[i]*.25 + frame[i+1]*.625 + frame[i+2]*.125)/255;
        const shade = shades[light < 1/6 ? 0 : light < .5 ? 1 : light < 5/6 ? 2 : 3];
        pixels[i] = shade[0];
        pixels[i+1] = shade[1];
        pixels[i+2] = shade[2];
        pixels[i+3] = 255;
      }
      live.needsUpdate = true;
      liveScreen.visible = true;
      screen.visible = false;
    },
    showCover() {
      liveScreen.visible = false;
      screen.visible = true;
    },
    press(held) {
      for (const [key,{mesh}] of Object.entries(buttons)) {
        if (!mesh) continue;
        if (key === 'pad') {
          mesh.rotation.set((held.has('down')-held.has('up'))*.12,(held.has('right')-held.has('left'))*.12,0);
        } else mesh.position.z = held.has(key) ? 1.5 : 4;
      }
    }
  };
}
