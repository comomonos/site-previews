import * as THREE from 'three';

const {
  Fn, attribute, cameraProjectionMatrix, dot, floor, float, fract, max, mix, modelViewMatrix, normalWorld, normalize, pass,
  positionLocal, renderOutput, screenCoordinate, select, smoothstep, step, texture, texture3D, uniform, uv, varying, vec2, vec3, vec4
} = THREE.TSL;

/* Two looks. 'console', the V key, around 1996: corners snap to a coarse grid, textures warp because their coordinates ignore
   the perspective, light exists only at the corners, fog hides the distance and the picture has 15 bits per pixel.
   'pc', the default, around 1992: 200 lines, 256 colours without dither, straight textures and people made of plain polygons. */
export const pc = uniform(0);

export const crisp = uniform(0);    // 1 in front of an open console, where the effects would spoil the game
export const fade = uniform(1);     // 0 is black
export const flicker = uniform(1);  // brightness of the lamp with the loose contact
const grid = uniform(new THREE.Vector2(160,120));
const FOG = [210,640], FOG_COLOR = '#080614';
const WARP = .7; // 1 is the full error of the old hardware, which tears large faces

export function setGrid(width, height) {
  grid.value.set(width/2,height/2);
}

const view = modelViewMatrix.mul(vec4(positionLocal,1));
const snapped = Fn(() => {
  const clip = cameraProjectionMatrix.mul(view).toVar();
  const point = clip.xy.div(max(clip.w,.01));
  const rounded = floor(point.mul(grid).add(.5)).div(grid).mul(clip.w);
  return vec4(select(clip.w.greaterThan(1),mix(rounded,clip.xy,max(crisp,pc)),clip.xy),clip.zw);
})();
const depth = max(view.z.negate(),1);
const warped = mix(uv(),varying(uv().mul(depth)).div(varying(depth)),crisp.oneMinus().mul(pc.oneMinus()).mul(WARP));
const fog = varying(smoothstep(FOG[0],FOG[1],view.z.negate()));
const shade = varying(dot(normalWorld,normalize(vec3(.35,.8,.45))).mul(mix(.4,.75,pc)).add(mix(.72,.6,pc)));

/* Gives every face the texture coordinates of its middle, for `plainFaces`. */
export function findMiddles(geometry, keep = () => false) {
  const {uv:source, normal} = geometry.attributes, middle = new Float32Array(source.count*2);
  for (let face=0; face<source.count; face+=6) {
    let u = 0, v = 0;
    for (let i=face; i<face+6; i++) { u += source.getX(i)/6; v += source.getY(i)/6; }
    for (let i=face; i<face+6; i++) middle.set(keep(normal,i) ? [source.getX(i),source.getY(i)] : [u,v],i*2);
  }
  geometry.setAttribute('middle',new THREE.BufferAttribute(middle,2));
}

/* light: 'baked' reads the corner light of bakeLight(), 'tint' takes one light for the whole object from
   material.tint, and 'none' glows. */
export function retro({map, color = '#ffffff', light = 'baked', cut = false, warp = true, fogged = true, plainFaces = false} = {}) {
  const material = new THREE.MeshBasicNodeMaterial();
  material.vertexNode = snapped;
  material.baked = light === 'baked';
  const base = uniform(new THREE.Color(color));
  material.base = base.value;
  let rgb = base, alpha = float(1);
  if (map) {
    const sample = texture(map,plainFaces ? mix(warped,attribute('middle','vec2'),pc) : warp ? warped : uv());
    material.image = sample;
    rgb = base.mul(sample.rgb);
    alpha = sample.a;
  }
  if (light === 'baked') {
    rgb = rgb.mul(varying(attribute('light','vec3').add(attribute('loose','vec3').mul(flicker))));
  } else if (light === 'tint') {
    const tint = uniform(new THREE.Color(1,1,1));
    material.tint = tint.value;
    rgb = rgb.mul(tint).mul(shade);
  }
  if (fogged) rgb = mix(rgb,uniform(new THREE.Color(FOG_COLOR)),fog.mul(crisp.oneMinus()));
  material.colorNode = vec4(rgb,alpha);
  if (cut) material.alphaTest = .5;
  return material;
}

/* lights: {position, color, power, radius, loose}. A light reaches the corners that face away a little too, as a
   substitute for light that bounces off the walls. */
export function lightAt(lights, point, normal, out, loose) {
  out.setRGB(0,0,0);
  for (const light of lights) {
    if (loose !== undefined && !!light.loose !== loose) continue;
    const dx = light.position.x-point.x, dy = light.position.y-point.y, dz = light.position.z-point.z;
    const distance = Math.hypot(dx,dy,dz) || 1;
    if (distance > light.radius) continue;
    const facing = normal ? Math.max(0,(dx*normal.x+dy*normal.y+dz*normal.z)/distance*.75+.25) : .8;
    const amount = light.power*facing*(1-distance/light.radius)**2;
    out.r += light.color.r*amount;
    out.g += light.color.g*amount;
    out.b += light.color.b*amount;
  }
  return out;
}

export function bakeLight(scene, lights, ambient) {
  scene.updateMatrixWorld(true);
  const point = new THREE.Vector3(), normal = new THREE.Vector3(), color = new THREE.Color(), turn = new THREE.Matrix3();
  scene.traverse(mesh => {
    const materials = [mesh.material].flat();
    if (!mesh.isMesh || !materials.some(material => material?.baked)) return;
    const {position, normal:normals} = mesh.geometry.attributes;
    turn.getNormalMatrix(mesh.matrixWorld);
    for (const name of ['light','loose']) {
      const values = new Float32Array(position.count*3);
      for (let i=0; i<position.count; i++) {
        point.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);
        normal.fromBufferAttribute(normals,i).applyMatrix3(turn).normalize();
        lightAt(lights,point,normal,color,name === 'loose');
        if (name === 'light') color.add(ambient);
        color.toArray(values,i*3);
      }
      mesh.geometry.setAttribute(name,new THREE.BufferAttribute(values,3));
    }
  });
}

/* 16 ramps of 16 shades, like the palettes that artists built for VGA cards */
function palette() {
  const ramps = ['#ffffff','#7086ff','#4a62ff','#5f7ad0','#5a90c8','#46d8d0','#5fe08a','#f0e44a','#ffc23a','#ff8a3a','#ff4a3a',
    '#ff5a8a','#b06aff','#8f7fd8','#e0a884','#a8745a'];
  const shades = ramps.flatMap(ramp => {
    const color = new THREE.Color().setStyle(ramp,THREE.LinearSRGBColorSpace);
    return Array.from({length:16},(_,i) => {
      const dark = Math.min(1,i/11), light = Math.max(0,i-11)/6;
      return [color.r,color.g,color.b].map(value => (value*dark+(1-value*dark)*light)*255);
    });
  });
  const size = 32, data = new Uint8Array(size**3*4);
  for (let b=0, at=0; b<size; b++) for (let g=0; g<size; g++) for (let r=0; r<size; r++, at+=4) {
    const color = [r,g,b].map(value => value*255/(size-1));
    let best, least = Infinity;
    for (const shade of shades) {
      const error = 3*(shade[0]-color[0])**2+5*(shade[1]-color[1])**2+3*(shade[2]-color[2])**2;
      if (error < least) { least = error; best = shade; }
    }
    data.set([...best,255],at);
  }
  const map = new THREE.Data3DTexture(data,size,size,size);
  map.needsUpdate = true;
  return map;
}
let table;

export function createPicture(renderer, scene, camera) {
  const pipeline = new THREE.RenderPipeline(renderer);
  pipeline.outputColorTransform = false;
  const picture = renderOutput(pass(scene,camera)).rgb.mul(fade);
  const cell = p => fract(p.x.mul(.5).add(p.y.mul(p.y).mul(.75)));
  const at = floor(screenCoordinate.xy);
  const threshold = cell(floor(at.mul(.5))).mul(.25).add(cell(at)); // 4 x 4 ordered dither
  const reduced = floor(picture.mul(31).add(threshold)).div(31);
  table ||= palette();
  const indexed = texture3D(table,picture.clamp(0,1).mul(31/32).add(.5/32)).rgb;
  pipeline.outputNode = vec4(mix(mix(reduced,indexed,pc),picture,step(.5,crisp)),1);
  return pipeline;
}
