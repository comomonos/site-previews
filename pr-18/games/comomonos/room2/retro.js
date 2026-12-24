import * as THREE from 'three';

const {
  Fn, abs, attribute, cameraProjectionMatrix, cos, dot, floor, float, fract, length, max, min, mix, mod, modelViewMatrix,
  normalWorld, normalize, positionLocal, renderOutput, screenCoordinate, screenUV, select, smoothstep, sRGBTransferEOTF,
  sRGBTransferOETF, step, texture, texture3D, uniform, uv, varying, vec2, vec3, vec4
} = THREE.TSL;

export const pc = uniform(1);       // 1 for VGA, 0 for PSX
export const crisp = uniform(0);    // 1 in front of an open console, where the effects would spoil the game
export const fade = uniform(1);     // 0 is black
export const flicker = uniform(1);  // brightness of the lamp with the loose contact
const grid = uniform(new THREE.Vector2(160,120));
const psx = pc.oneMinus().mul(crisp.oneMinus());

const view = modelViewMatrix.mul(vec4(positionLocal,1));
const snapped = Fn(() => {
  const clip = cameraProjectionMatrix.mul(view).toVar();
  // Quantize in camera space before projecting onto the pixel grid. Nearby edges step further.
  const limited = floor(view.xyz.mul(4).add(.5)).div(4);
  const point = cameraProjectionMatrix.mul(vec4(limited,1)).xy.div(max(limited.z.negate(),.01));
  const rounded = floor(point.add(1).mul(grid).add(.5)).div(grid).sub(1).mul(clip.w);
  return vec4(select(clip.w.greaterThan(1),mix(clip.xy,rounded,psx),clip.xy),clip.zw);
})();
/* Give a triangle a single ordering-table slot based on its centre. Using that slot for all three
   depths gives painter's order on the GPU without sorting the room on the CPU every frame. */
const ordered = Fn(() => {
  const centre = modelViewMatrix.mul(vec4(attribute('centre','vec3'),1));
  const slot = max(centre.z.negate().mul(4).floor().mul(.25),1);
  const projected = cameraProjectionMatrix.mul(vec4(0,0,slot.negate(),1));
  const z = projected.z.div(slot).mul(snapped.w);
  return vec4(snapped.xy,mix(snapped.z,z,psx),snapped.w);
})();

function orderFaces(mesh) {
  if (mesh.geometry.index) mesh.geometry = mesh.geometry.toNonIndexed();
  const geometry = mesh.geometry, {position} = geometry.attributes;
  const centres = new Float32Array(position.count*3);
  const centre = new THREE.Vector3(), vertex = new THREE.Vector3();
  for (let i=0; i<position.count; i+=3) {
    centre.set(0,0,0);
    for (let j=i; j<i+3; j++) centre.add(vertex.fromBufferAttribute(position,j));
    centre.divideScalar(3);
    for (let j=i; j<i+3; j++) centre.toArray(centres,j*3);
  }
  geometry.setAttribute('centre',new THREE.BufferAttribute(centres,3));
}

const depth = view.z.negate();
// Cancel the rasterizer's perspective division for both texture coordinates and Gouraud colours.
const affine = value => varying(value.mul(depth)).div(max(varying(depth),.001));
const warped = mix(uv(),affine(uv()),psx);
const fog = varying(smoothstep(210,640,depth));
const haze = affine(smoothstep(165,500,depth));
const shade = dot(normalWorld,normalize(vec3(.35,.8,.45))).mul(mix(.4,.75,pc)).add(mix(.72,.6,pc));

/* The PSX multiplied a 5-bit texel by an 8-bit vertex colour, with 128 meaning unchanged.
   Do this in display space. Three composites the lamp sprites and shadows in linear space. */
function gouraud(light, sample) {
  if (!sample) return affine(sRGBTransferOETF(light).mul(255).round().clamp(0,255)).div(255);
  const texel = sRGBTransferOETF(sample.rgb).mul(31).round();
  const tint = affine(sRGBTransferOETF(light).mul(128).round().clamp(0,255));
  return floor(texel.mul(tint).div(16)).div(255);
}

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
export function retro({map, color = '#ffffff', light = 'baked', cut = false, warp = true, fogged = true, plainFaces = false, sortFaces = false} = {}) {
  const material = new THREE.MeshBasicNodeMaterial();
  material.baked = light === 'baked';
  // Keep the room shell, decals and working displays clear of sorting errors.
  material.vertexNode = sortFaces ? ordered : snapped;
  const base = uniform(new THREE.Color(color));
  material.base = base.value;
  let corner = base;
  if (light === 'baked') {
    corner = base.mul(attribute('light','vec3').add(attribute('loose','vec3').mul(flicker)));
  } else if (light === 'tint') {
    const tint = uniform(new THREE.Color(1,1,1));
    material.tint = tint.value;
    corner = base.mul(tint).mul(shade);
  }
  let rgb = varying(corner), alpha = float(1);
  if (map) {
    const sample = texture(map,plainFaces ? mix(warped,attribute('middle','vec2'),pc) : warp ? warped : uv());
    material.image = sample;
    rgb = rgb.mul(sample.rgb);
    alpha = sample.a;
  }
  let consoleRGB = gouraud(corner,material.image);
  if (fogged) {
    rgb = mix(rgb,uniform(new THREE.Color('#080614')),fog.mul(crisp.oneMinus()));
    consoleRGB = mix(consoleRGB,vec3(23,18,47).div(255),light === 'none' ? haze.mul(.68) : haze);
  }
  material.colorNode = vec4(mix(rgb,sRGBTransferEOTF(consoleRGB),psx),alpha);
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
    if (!mesh.isMesh) return;
    const materials = [mesh.material].flat();
    if (materials.some(material => material.vertexNode === ordered)) orderFaces(mesh);
    if (!materials.some(material => material.baked)) return;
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

// Map both the beam and incoming pointers from the curved glass to the same point on the raster.
const bendX = .074, bendY = .115, radius = 8;
export function aimThroughGlass(point) {
  const {x,y} = point;
  point.set(x*(1+bendX*y*y),y*(1+bendY*x*x));
  const dx = Math.max(0,(Math.abs(point.x)-1)*grid.value.x+radius);
  const dy = Math.max(0,(Math.abs(point.y)-1)*grid.value.y+radius);
  return Math.hypot(dx,dy) <= radius;
}

function tube(frame, density) {
  const glass = screenUV.mul(2).sub(1);
  const raster = glass.mul(glass.yx.mul(glass.yx).mul(vec2(bendX,bendY)).add(1));
  const pixel = raster.add(1).mul(grid);
  const q = abs(raster).sub(1).mul(grid).add(radius);
  const edge = float(radius).sub(length(max(q,0))).sub(min(max(q.x,q.y),0));
  const coverage = smoothstep(-.65,.65,edge.mul(density));

  // The beam sweeps horizontally. Keep separate rows and spread bright colours into neighbouring phosphors.
  const size = grid.mul(2);
  const centre = floor(pixel).add(.5);
  const source = vec2(mix(centre.x,pixel.x,.74),centre.y);
  const sample = (x,y) => texture(frame,source.add(vec2(x,y)).div(size)).rgb;
  const rgb = sample(0,0);
  const horizontal = sample(-1,0).add(sample(1,0));
  const vertical = sample(0,-1).add(sample(0,1));
  const halo = horizontal.mul(.32).add(vertical.mul(.18));
  const light = mix(rgb,halo,.12).add(halo.mul(halo).mul(rgb.oneMinus()).mul(.5));

  // Bright scanlines widen. Fade the fine pattern as the display approaches one pixel per line.
  const luma = dot(light,vec3(.299,.587,.114)).clamp(0,1);
  const gap = cos(fract(pixel.y).mul(2*Math.PI)).mul(.5).add(.5);
  const lines = smoothstep(1,3,density);
  const beam = float(.38).sub(gap.mul(luma.mul(-.35).add(1))).mul(lines).add(1.04);
  const stripe = mod(floor(screenCoordinate.x),3);
  const phosphor = step(abs(vec3(0,1,2).sub(stripe)),.5);
  const mask = phosphor.sub(1/3).mul(smoothstep(1.25,3,density)).mul(.42).add(1);
  const falloff = dot(glass,glass).mul(.5);
  const vignette = falloff.mul(falloff).mul(-.51).add(1);
  const rim = smoothstep(0,6,edge).mul(.4).add(.6);
  return vec4(light.mul(beam).mul(mask).mul(vignette).mul(rim).mul(coverage),1);
}

export function createPicture(renderer, scene, camera, speech) {
  // Light and dither the native-sized frame before the tube draws it at display resolution.
  const frame = new THREE.RenderTarget(1,1,{type:renderer.getOutputBufferType()});
  const raster = new THREE.RenderTarget(1,1,{depthBuffer:false});
  const density = uniform(1), curved = uniform(0);
  const display = new THREE.RenderPipeline(renderer,tube(raster.texture,density));
  display.outputColorTransform = false;
  const pipeline = new THREE.RenderPipeline(renderer);
  pipeline.outputColorTransform = false;
  const room = texture(frame.texture,screenUV);
  // Blend the dialogue on the native grid before colour reduction and the curved beam.
  const letters = texture(speech,screenUV.mul(grid).mul(2).div(speech.image.width));
  const picture = renderOutput(mix(room,letters,letters.a.mul(curved))).rgb.mul(fade);
  // The GPU's signed 4×4 dither is two checkerboards and alternating rows.
  // -4  0 -3  1
  //  2 -2  3 -1
  // -3  1 -4  0
  //  3 -1  2 -2
  const at = floor(screenCoordinate.xy);
  const check = p => mod(p.x.add(p.y),2);
  const offset = check(at).mul(4).add(mod(at.y,2).mul(2)).add(check(floor(at.mul(.5)))).sub(4);
  const reduced = floor(picture.mul(255).round().add(offset).clamp(0,255).div(8)).div(31);
  table ||= palette();
  const indexed = texture3D(table,picture.clamp(0,1).mul(31/32).add(.5/32)).rgb;
  pipeline.outputNode = vec4(mix(mix(reduced,indexed,pc),picture,step(.5,crisp)),1);
  return {
    resize(width,height,crt) {
      curved.value = crt ? 1 : 0;
      grid.value.set(width/2,height/2);
      frame.setSize(width,height);
      if (crt) {
        raster.setSize(width,height);
        density.value = renderer.domElement.height/height;
      }
    },
    render() {
      renderer.setRenderTarget(frame);
      renderer.render(scene,camera);
      renderer.setRenderTarget(curved.value ? raster : null);
      pipeline.render();
      if (curved.value) {
        renderer.setRenderTarget(null);
        display.render();
      }
    }
  };
}
