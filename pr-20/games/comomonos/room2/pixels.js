import * as THREE from 'three';

export function canvas(width, height) {
  const el = document.createElement('canvas');
  el.width = width;
  el.height = height;
  return el;
}

export async function loadImage(url) {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}

export function crop(image, x = 0, y = 0, width = image.width, height = image.height) {
  const out = canvas(width,height);
  out.getContext('2d').drawImage(image,x,y,width,height,0,0,width,height);
  return out;
}

export function pixelsOf(image) {
  const source = image instanceof HTMLCanvasElement ? image : crop(image);
  return source.getContext('2d').getImageData(0,0,source.width,source.height);
}

/* keep(r, g, b, a, x, y) selects the pixels that stay */
export function filter(image, keep) {
  const out = crop(image);
  const data = pixelsOf(out);
  for (let i=0; i<data.data.length; i+=4) {
    const [r,g,b,a] = data.data.subarray(i,i+4);
    if (!keep(r,g,b,a,(i/4) % out.width,Math.floor(i/4/out.width))) data.data[i+3] = 0;
  }
  out.getContext('2d').putImageData(data,0,0);
  return out;
}

export function texture(image, repeat) {
  const map = new THREE.CanvasTexture(image);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = map.minFilter = THREE.NearestFilter;
  map.generateMipmaps = false;
  if (repeat) map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

/* Collects quads. Corners run counterclockwise as seen from the side that the normal points to. */
export class Quads {
  position = [];
  normal = [];
  uv = [];
  color = [];
  add(corners, normal, uvs, color) {
    for (const i of [0,1,2,0,2,3]) {
      this.position.push(...corners[i]);
      this.normal.push(...normal);
      if (uvs) this.uv.push(...(uvs.length === 4 ? uvs[i] : uvs[0]));
      if (color) this.color.push(color.r,color.g,color.b);
    }
  }
  build() {
    const geometry = new THREE.BufferGeometry();
    for (const [name,size] of [['position',3],['normal',3],['uv',2],['color',3]]) {
      if (this[name].length) geometry.setAttribute(name,new THREE.Float32BufferAttribute(this[name],size));
    }
    return geometry;
  }
}

/* Turns a region of a sprite into a solid of the given depth. The front face lies at z = 0, centred on x, with the
   bottom at y = 0. Each side face takes the colour of the pixel that lies `inset` pixels inside the edge, because the
   edge pixels of the sprites are dark outlines. */
export function extrude(image, depth, {inset = 0, x:left = 0, y:top = 0, width = image.width, height = image.height} = {}) {
  const {data} = pixelsOf(image);
  const solid = (x, y) => x >= 0 && y >= 0 && x < width && y < height && data[((y+top)*image.width+x+left)*4+3] > 127;
  const u = x => (x+left)/image.width, v = y => 1-(y+top)/image.height;
  const quads = new Quads();
  const x0 = -width/2, x1 = width/2;
  const face = [[u(0),v(height)],[u(width),v(height)],[u(width),v(0)],[u(0),v(0)]];
  quads.add([[x0,0,0],[x1,0,0],[x1,height,0],[x0,height,0]],[0,0,1],face);
  quads.add([[x1,0,-depth],[x0,0,-depth],[x0,height,-depth],[x1,height,-depth]],[0,0,-1],[face[1],face[0],face[3],face[2]]);
  for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
    if (!solid(x,y)) continue;
    const l = x0+x, r = l+1, t = height-y, b = t-1, d = -depth;
    for (const [dx,dy,corners] of [
      [-1,0,[[l,b,d],[l,b,0],[l,t,0],[l,t,d]]],
      [1,0,[[r,b,0],[r,b,d],[r,t,d],[r,t,0]]],
      [0,-1,[[l,t,0],[r,t,0],[r,t,d],[l,t,d]]],
      [0,1,[[l,b,d],[r,b,d],[r,b,0],[l,b,0]]]
    ]) {
      if (solid(x+dx,y+dy)) continue;
      let sx = x, sy = y;
      for (let i=0; i<inset && solid(sx-dx,sy-dy); i++) { sx -= dx; sy -= dy; }
      quads.add(corners,[dx,-dy,0],[[u(sx+.5),v(sy+.5)]]);
    }
  }
  return quads.build();
}

/* A flat board with the image on the front. The sides follow the outline in a few straight faces. */
export function board(image, depth, inset) {
  const {width, height} = image, {data} = pixelsOf(image);
  const solid = (x, y) => data[(y*width+x)*4+3] > 127;
  const left = [], right = [];
  for (let y=0; y<height; y++) {
    let a = 0, b = width-1;
    while (a < width && !solid(a,y)) a++;
    while (b >= 0 && !solid(b,y)) b--;
    if (a > b) continue;
    left.push([a,y],[a,y+1]);
    right.push([b+1,y],[b+1,y+1]);
  }
  function simplify(points) {
    const [a,b] = [points[0],points.at(-1)], length = Math.hypot(b[0]-a[0],b[1]-a[1]);
    let far = 0, split = 0;
    points.forEach(([x,y],i) => {
      const gap = Math.abs((b[0]-a[0])*(a[1]-y)-(a[0]-x)*(b[1]-a[1]))/length;
      if (gap > far) { far = gap; split = i; }
    });
    return far < 2.2 ? [a,b] : [...simplify(points.slice(0,split+1)).slice(0,-1),...simplify(points.slice(split))];
  }
  const outline = [...simplify(left),...simplify(right).reverse()]; // counterclockwise from the front
  const quads = new Quads(), columns = Math.ceil(width/24), rows = Math.ceil(height/24);
  for (let row=0; row<rows; row++) for (let column=0; column<columns; column++) {
    const [u0,u1] = [column/columns,(column+1)/columns], [v0,v1] = [row/rows,(row+1)/rows];
    const corner = (u, v) => [(u-.5)*width,v*height,0];
    quads.add([corner(u0,v0),corner(u1,v0),corner(u1,v1),corner(u0,v1)],[0,0,1],[[u0,v0],[u1,v0],[u1,v1],[u0,v1]]);
  }
  outline.forEach((a,i) => {
    const b = outline[(i+1) % outline.length], length = Math.hypot(b[0]-a[0],b[1]-a[1]);
    if (!length) return;
    const nx = -(b[1]-a[1])/length, ny = -(b[0]-a[0])/length; // y points up in the world and down in the image
    const x = Math.max(0,Math.min(width-1,(a[0]+b[0])/2-nx*inset)), y = Math.max(0,Math.min(height-1,(a[1]+b[1])/2+ny*inset));
    const color = [[(Math.floor(x)+.5)/width,1-(Math.floor(y)+.5)/height]];
    const p = ([px,py], z) => [px-width/2,height-py,z];
    quads.add([p(a,-depth),p(b,-depth),p(b,0),p(a,0)],[nx,ny,0],color);
  });
  return quads.build();
}
