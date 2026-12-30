import * as THREE from 'three';

const {
  Fn, abs, attribute, cameraProjectionMatrix, cos, dot, floor, float, fract, length, max, min, mix, mod, modelViewMatrix,
  normalWorld, normalize, positionLocal, renderOutput, screenCoordinate, screenUV, select, smoothstep, sRGBTransferEOTF,
  sRGBTransferOETF, sign, sin, step, texture, texture3D, uniform, uv, varying, vec2, vec3, vec4
} = THREE.TSL;

export const pc = uniform(1);       // 1 for VGA, 0 for PSX
export const crisp = uniform(0);    // 1 in front of an open console, where the effects would spoil the game
export const fade = uniform(1);     // 0 is black
export const mains = uniform(1);    // 0 when the lamps are switched off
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

/* `grade` draws the map in its own way. It gets the texture node.
   light: 'baked' reads the corner light of bakeLight(), 'tint' takes one light for the whole object from
   material.tint, and 'none' glows. */
export function retro({map, color = '#ffffff', light = 'baked', cut = false, warp = true, fogged = true, plainFaces = false, sortFaces = false, grade} = {}) {
  const material = new THREE.MeshBasicNodeMaterial();
  material.baked = light === 'baked';
  // Keep the room shell, decals and working displays clear of sorting errors.
  material.vertexNode = sortFaces ? ordered : snapped;
  const base = uniform(new THREE.Color(color));
  material.base = base.value;
  let corner = base;
  if (light === 'baked') {
    const sum = attribute('light','vec3').add(attribute('mains','vec3').mul(mains)).add(attribute('loose','vec3').mul(flicker));
    corner = base.mul(sum);
  } else if (light === 'tint') {
    const tint = uniform(new THREE.Color(1,1,1));
    material.tint = tint.value;
    corner = base.mul(tint).mul(shade);
  }
  let rgb = varying(corner), alpha = float(1);
  if (map) {
    const texel = texture(map,plainFaces ? mix(warped,attribute('middle','vec2'),pc) : warp ? warped : uv());
    const sample = grade ? vec4(grade(texel),1) : texel;
    material.image = sample;
    material.source = texel;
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

/* Each circuit has its own corner light, so the shader can dim it: what always glows, the lamps on the switch, and the
   lamp with the loose contact. */
export const CIRCUITS = ['light','mains','loose'];

/* lights: {position, color, power, radius, circuit}. Without `circuit`, all lights count. A light reaches the corners that face away a little too, as a
   substitute for light that bounces off the walls. */
export function lightAt(lights, point, normal, out, circuit) {
  out.setRGB(0,0,0);
  for (const light of lights) {
    if (circuit && (light.circuit || 'light') !== circuit) continue;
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
  const half = ambient.clone().multiplyScalar(.5);
  scene.traverse(mesh => {
    if (!mesh.isMesh) return;
    const materials = [mesh.material].flat();
    if (materials.some(material => material.vertexNode === ordered)) orderFaces(mesh);
    if (!materials.some(material => material.baked)) return;
    const {position, normal:normals} = mesh.geometry.attributes;
    turn.getNormalMatrix(mesh.matrixWorld);
    for (const name of CIRCUITS) {
      const values = new Float32Array(position.count*3);
      for (let i=0; i<position.count; i++) {
        point.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);
        normal.fromBufferAttribute(normals,i).applyMatrix3(turn).normalize();
        lightAt(lights,point,normal,color,name);
        if (name !== 'loose') color.add(half); // Half of the light from all sides comes from the lamps.
        color.toArray(values,i*3);
      }
      mesh.geometry.setAttribute(name,new THREE.BufferAttribute(values,3));
    }
  });
}

const VGA = ['#ffffff','#7086ff','#4a62ff','#5f7ad0','#5a90c8','#46d8d0','#5fe08a','#f0e44a','#ffc23a','#ff8a3a','#ff4a3a',
  '#ff5a8a','#b06aff','#8f7fd8','#e0a884','#a8745a'];
/* 16 ramps of 16 shades, like the palettes that artists built for VGA cards. A ramp is one colour, or a list of colours from
   dark to light that follows black. Returns the nearest shade for each colour of
   a cube with 32 steps on each side. */
export function palette(ramps) {
  const shades = ramps.flatMap(ramp => {
    if (Array.isArray(ramp)) {
      const stops = ['#000000',...ramp].map(stop => new THREE.Color().setStyle(stop,THREE.LinearSRGBColorSpace));
      return Array.from({length:16},(_,i) => {
        const at = i/15*(stops.length-1), from = Math.min(stops.length-2,Math.floor(at));
        return stops[from].clone().lerp(stops[from+1],at-from).toArray().map(value => value*255);
      });
    }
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
  return data;
}
let table;

// Map both the beam and incoming pointers from the curved glass to the same point on the raster.
// A television bulges more than the monitor of a PC. The radius of the corners is in pixels of the picture.
const TV = {bendX:.074, bendY:.115, radius:8}, MONITOR = {bendX:.026, bendY:.04, radius:5};
export function aimThroughGlass(point) {
  const {x,y} = point, {bendX, bendY, radius} = pc.value ? MONITOR : TV;
  point.set(x*(1+bendX*y*y),y*(1+bendY*x*x));
  const dx = Math.max(0,(Math.abs(point.x)-1)*grid.value.x+radius);
  const dy = Math.max(0,(Math.abs(point.y)-1)*grid.value.y+radius);
  return Math.hypot(dx,dy) <= radius;
}

/* Where a point of the glass falls on the picture, and its distance from the rounded edge in pixels of the picture */
function onGlass(glass, {bendX, bendY, radius}) {
  const raster = glass.mul(glass.yx.mul(glass.yx).mul(vec2(bendX,bendY)).add(1));
  const pixel = raster.add(1).mul(grid);
  const q = abs(raster).sub(1).mul(grid).add(radius);
  return {raster, pixel, edge:float(radius).sub(length(max(q,0))).sub(min(max(q.x,q.y),0))};
}

function tube(frame, density) {
  const glass = screenUV.mul(2).sub(1);
  const {pixel, edge} = onGlass(glass,TV);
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

/* The monitor of the PC. VGA draws each of the 200 rows twice, so the lines are finer than on a television. Dots in
   triangles make the colours, and the beams for red and blue drift apart towards the corners. `area` is the share of the
   window that the glass takes; a beige case surrounds it. `power` fades the effects on the way to a device. */
function monitor(frame, density, area, power) {
  const glass = screenUV.mul(2).sub(1).div(area);
  const {raster, pixel, edge} = onGlass(glass,{bendX:power.mul(MONITOR.bendX), bendY:power.mul(MONITOR.bendY), radius:MONITOR.radius});
  const size = grid.mul(2);
  const at = screenCoordinate.xy;

  // A sharp beam: hold the middle of a pixel and blend only at its border.
  const part = fract(pixel);
  const held = floor(pixel).add(smoothstep(float(.5).sub(.32),float(.5).add(.32),part));
  const beamAt = vec2(mix(held.x,pixel.x,.25),floor(pixel.y).add(.5));
  const sample = offset => texture(frame,beamAt.add(offset).div(size)).rgb;
  const drift = raster.mul(dot(raster,raster)).mul(power).mul(.2);
  const rgb = vec3(sample(drift).r,sample(vec2(0,0)).g,sample(drift.negate()).b);
  // Light scatters in the thick glass around bright pixels.
  let near = vec3(0), wide = vec3(0);
  for (const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]]) near = near.add(sample(vec2(x,y)));
  for (let i=0; i<8; i++) wide = wide.add(sample(vec2(Math.cos(i*Math.PI/4)*(i%2 ? 7 : 4),Math.sin(i*Math.PI/4)*(i%2 ? 6 : 3.5))));
  near = near.div(4);
  wide = wide.div(8);
  const glow = near.mul(near).mul(.16).add(wide.mul(wide).mul(.3)).mul(power);
  const light = rgb.add(glow.mul(rgb.oneMinus()));

  // Two scanlines for each row. Below five pixels per row they would beat against the pixels of the display (moiré),
  // so a smaller window gets one line for each row.
  const luma = dot(light,vec3(.299,.587,.114)).clamp(0,1);
  const wave = turns => cos(pixel.y.mul(turns).mul(2*Math.PI));
  const twin = smoothstep(4.8,5.3,density);
  const depth = luma.mul(-.5).add(1).mul(power);
  const lines = wave(2).mul(twin).mul(.3).add(wave(1).mul(twin.oneMinus()).mul(smoothstep(1.8,2.8,density)).mul(.25));
  const beam = float(1).sub(lines.mul(depth));
  // Triads of dots, moved by half a triad on every other row
  const dots = max(1,floor(density.div(4.5)));
  const row = floor(at.y.div(dots.mul(2)));
  const phase = floor(at.x.div(dots)).div(3).add(row.mul(.5));
  const mask = cos(phase.sub(vec3(0,1,2).div(3)).mul(2*Math.PI)).mul(smoothstep(1.5,3,density)).mul(power).mul(.13).add(1);
  const falloff = dot(raster,raster).mul(.5);
  const vignette = falloff.mul(falloff).mul(power).mul(-.3).add(1);
  // A lamp behind the player, faint on the glass
  const shine = smoothstep(.75,0,length(glass.sub(vec2(-.62,-.72)).mul(vec2(1,1.5)))).mul(.03).mul(power);
  const picture = light.mul(beam).mul(mask).mul(vignette).mul(1.06).add(vec3(.8,.9,1).mul(shine));

  // The case: a dark gap, a slope that catches the light of the picture, and a narrow plastic front
  const out = edge.negate();
  const mirrored = sign(raster).mul(min(abs(raster),abs(raster).mul(-1).add(2))).clamp(-1,1);
  const spot = mirrored.mul(.9).add(1).mul(grid);
  // Rough plastic only keeps the colour of the light, so no shape or letter may survive the blur.
  let spill = vec3(0);
  for (let i=0; i<16; i++) {
    const turn = i*2.4, far = Math.sqrt((i+.5)/16)*30;
    spill = spill.add(texture(frame,spot.add(vec2(Math.cos(turn)*far,Math.sin(turn)*far)).clamp(vec2(0),size).div(size)).rgb);
  }
  spill = spill.div(16);
  const grain = fract(sin(dot(floor(at.div(2)),vec2(12.9898,78.233))).mul(43758.5453)).sub(.5).mul(.022);
  const beige = vec3(.36,.335,.285);
  const facing = smoothstep(-.6,.6,abs(raster.y).sub(abs(raster.x))).mul(sign(raster.y)); // 1 below the glass, -1 above
  const slope = beige.mul(facing.mul(.3).add(.62)).add(spill.mul(.5).mul(smoothstep(6,1,out)));
  const ridge = smoothstep(1.1,.2,abs(out.sub(6.4))).mul(facing.mul(-.12).add(.1));
  // The outline of the case, with a rounded edge that is light above and dark below. The room behind it is dark.
  const corner = abs(glass).sub(1).mul(grid).sub(vec2(18,14)).add(7);
  const inside = float(7).sub(length(max(corner,0))).sub(min(max(corner.x,corner.y),0));
  const front = beige.mul(glass.y.mul(-.1).add(.86)).mul(smoothstep(0,3,inside).mul(facing.mul(.25).add(.3)).add(facing.mul(-.25).add(.7))).add(grain);
  const body = mix(slope,front,smoothstep(5.6,6.8,out)).add(ridge).mul(smoothstep(.4,2.2,out))
    .mul(smoothstep(-.65,.65,inside.mul(density)));
  return vec4(mix(body,picture,smoothstep(-.65,.65,edge.mul(density))),1);
}

export function createPicture(renderer, scene, camera, speech) {
  // Light and dither the native-sized frame before the tube draws it at display resolution.
  const frame = new THREE.RenderTarget(1,1,{type:renderer.getOutputBufferType()});
  const raster = new THREE.RenderTarget(1,1,{depthBuffer:false});
  const density = uniform(1), native = uniform(0), power = uniform(1), area = uniform(new THREE.Vector2(1,1));
  let display = null;
  const [television,vga] = [tube(raster.texture,density),monitor(raster.texture,density,area,power)].map(node => {
    const pass = new THREE.RenderPipeline(renderer,node);
    pass.outputColorTransform = false;
    return pass;
  });
  const pipeline = new THREE.RenderPipeline(renderer);
  pipeline.outputColorTransform = false;
  const room = texture(frame.texture,screenUV);
  // Blend the dialogue on the native grid before colour reduction and the curved beam.
  const letters = texture(speech,screenUV.mul(grid).mul(2).div(speech.image.width));
  const picture = renderOutput(mix(room,letters,letters.a.mul(native))).rgb.mul(fade);
  // The GPU's signed 4×4 dither is two checkerboards and alternating rows.
  // -4  0 -3  1
  //  2 -2  3 -1
  // -3  1 -4  0
  //  3 -1  2 -2
  const at = floor(screenCoordinate.xy);
  const check = p => mod(p.x.add(p.y),2);
  const offset = check(at).mul(4).add(mod(at.y,2).mul(2)).add(check(floor(at.mul(.5)))).sub(4);
  const reduced = floor(picture.mul(255).round().add(offset).clamp(0,255).div(8)).div(31);
  if (!table) {
    table = new THREE.Data3DTexture(palette(VGA),32,32,32);
    table.needsUpdate = true;
  }
  const indexed = texture3D(table,picture.clamp(0,1).mul(31/32).add(.5/32)).rgb;
  pipeline.outputNode = vec4(mix(mix(reduced,indexed,pc),picture,step(.5,crisp)),1);
  return {
    /* screen: 'tv', 'monitor' or nothing for sharp pixels. Dialogue only fits the native grid of the room. */
    resize(width, height, screen, dialogue = !!screen) {
      display = screen === 'tv' ? television : screen === 'monitor' ? vga : null;
      native.value = dialogue ? 1 : 0;
      grid.value.set(width/2,height/2);
      frame.setSize(width,height);
      if (display) raster.setSize(width,height);
    },
    /* The size of the glass as a share of the canvas, and the strength of the monitor */
    place(x, y, strength) {
      area.value.set(x,y);
      power.value = strength;
      density.value = renderer.domElement.height*y/(grid.value.y*2);
    },
    render() {
      renderer.setRenderTarget(frame);
      renderer.render(scene,camera);
      renderer.setRenderTarget(display ? raster : null);
      pipeline.render();
      if (display) {
        renderer.setRenderTarget(null);
        display.render();
      }
    }
  };
}
