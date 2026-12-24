import * as THREE from 'three';
import { CAMERA, createCabin } from './cabin.js';
import { palette, retro } from './retro.js';

const { dot, floor, fract, mix, sRGBTransferEOTF, sRGBTransferOETF, sin, texture3D, uniform, uv, vec2, vec3 } = THREE.TSL;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const SMALL = {width:128, height:96, rate:5};    // the picture from afar
const LARGE = {width:320, height:200, rate:24};  // the picture for a player in front of the monitor
const GLASS = {width:38, height:28.5};
const PITCH = .5, SPREAD = .38; // how far the camera looks down, and how far it turns to each side

/* The monitor of the security camera in the cabin. It has the shape of a console from consoles.js, so main.js can open it
   in the same way. From afar it shows one monkey after the other in green. In front of it, the player sees the cabin as an
   engine of 1996 drew it. `scale` is the size of a console pixel in the world. */
export function createWatch(scene, scale) {
  const small = new THREE.RenderTarget(SMALL.width,SMALL.height,{type:THREE.HalfFloatType, generateMipmaps:true,
    magFilter:THREE.LinearFilter, minFilter:THREE.LinearMipmapLinearFilter});
  const large = new THREE.RenderTarget(LARGE.width,LARGE.height,{type:THREE.HalfFloatType, magFilter:THREE.NearestFilter, minFilter:THREE.NearestFilter});
  const eye = new THREE.PerspectiveCamera(73,4/3,4,900), cabin = createCabin();
  eye.position.copy(CAMERA);
  const box = (w, h, d, color) => new THREE.Mesh(new THREE.BoxGeometry(w,h,d),retro({color}));

  // The monitor. From afar its tube only knows green. `near` is 1 for the picture with a palette, `snow` is static.
  const gain = uniform(2.6), roll = uniform(0), near = uniform(0), snow = uniform(0), seed = uniform(0);
  const colors = new THREE.Data3DTexture(new Uint8Array(32**3*4),32,32,32);
  colors.needsUpdate = true; // WebGPU needs the empty texture before the first visit fills it.
  const grade = rgb => {
    const bar = sin(uv().y.mul(5).add(roll)).mul(.12).add(1);
    const level = dot(rgb,vec3(.3,.59,.11)).mul(gain).pow(2).mul(bar);
    const green = vec3(.45,1,.6).mul(level.min(1));
    const indexed = sRGBTransferEOTF(texture3D(colors,sRGBTransferOETF(rgb).clamp(0,1).mul(31/32).add(.5/32)).rgb);
    const speck = fract(sin(dot(floor(uv().mul(vec2(160,100))).add(seed),vec2(12.9898,78.233))).mul(43758.5453));
    return mix(mix(green,indexed,near),vec3(speck.mul(speck).mul(.5)),snow);
  };
  const geometry = new THREE.PlaneGeometry(GLASS.width,GLASS.height), at = geometry.attributes.uv;
  for (let i=0; i<at.count; i++) at.setY(i,1-at.getY(i)); // The first row of a render target is at the top.
  const material = retro({map:small.texture, light:'none', warp:false, fogged:false, grade});
  const screen = new THREE.Mesh(geometry,material);
  const monitor = new THREE.Group(), body = new THREE.Group();
  body.position.set(0,20,14.4);
  body.add(screen);
  const front = box(46,37,16,'#6d6788'), back = box(34,27,12,'#4a4562'), rim = box(40,30.5,1,'#0c0a16');
  front.position.set(0,18.5,5);
  back.position.set(0,17,-8);
  rim.position.set(0,20,13);
  const led = new THREE.Mesh(new THREE.PlaneGeometry(2,1),retro({color:'#63e6c4', light:'none'}));
  led.position.set(18,2.6,13.8);
  monitor.add(front,back,rim,body,led);
  scene.add(monitor);

  const frustum = new THREE.Frustum(), matrix = new THREE.Matrix4();
  const width = GLASS.width/scale, height = GLASS.height/scale;
  let last = -1, open = false, since = -9, now = 0, clock = 0, ready = false;
  let yaw = 0, pitch = PITCH, held = new Set();
  const middle = Math.atan2(CAMERA.x,CAMERA.z); // The camera looks along -z, so this is the way to the middle of the cabin.

  function aimFar(time) {
    const {at} = cabin.figures[Math.floor(time/5) % cabin.figures.length];
    eye.lookAt(at);
    eye.fov = THREE.MathUtils.radToDeg(2*Math.atan(38/eye.position.distanceTo(at)));
    eye.updateProjectionMatrix();
  }
  function aimNear(dt) {
    yaw = THREE.MathUtils.clamp(yaw+(held.has('left')-held.has('right'))*dt*.9,-SPREAD,SPREAD);
    pitch = THREE.MathUtils.clamp(pitch+(held.has('down')-held.has('up'))*dt*.6,.1,.9);
    eye.rotation.set(0,middle+yaw,0);
    eye.fov = 73;
    eye.updateProjectionMatrix();
    // To look down, the engine slid the picture instead of turning the view, so walls stay upright.
    eye.projectionMatrix.elements[9] = -eye.projectionMatrix.elements[5]*pitch;
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
  }

  return {
    monitor, group:monitor, body, game:{title:'the camera'}, width, height,
    margin:1, // The picture fills the height of the window.
    screen:[0,0,width,height], touch:[0,0,width,height],
    buttons:{pad:{rect:[0,0,width,height]}}, // A finger or the mouse turns the camera to its side of the picture.
    toLocal:(x, y) => new THREE.Vector3(x*scale-GLASS.width/2,GLASS.height/2-y*scale,0),
    press(names) { held = names; },
    sit() {
      if (!ready) colors.image.data.set(palette(['#f0ece4','#e0b880','#c08040','#a05828','#7c4838','#6c78a0','#3c60d0','#48a0d8','#40c0a8','#6c9c38',
        '#f0d038','#f09828','#e05818','#d02820','#d86890','#8040d0']));
      ready = colors.needsUpdate = true;
      open = true;
      since = now;
      yaw = 0;
      pitch = PITCH;
      last = -1;
    },
    stand() {
      open = false;
      since = now;
      held = new Set();
      last = -1;
    },
    /* Draws the next picture while the monitor is in view. */
    film(renderer, viewer, time) {
      now = time;
      // Static covers the change between the two pictures.
      const age = time-since;
      snow.value = calm.matches ? 0 : open ? THREE.MathUtils.clamp((1.15-age)*4,0,1) : THREE.MathUtils.clamp((.45-age)*4,0,1);
      seed.value = Math.floor(time*20) % 50;
      const frame = Math.floor(time*(open ? LARGE : SMALL).rate);
      if (frame === last) return;
      viewer.updateMatrixWorld();
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(viewer.projectionMatrix,viewer.matrixWorldInverse),viewer.coordinateSystem);
      if (!frustum.intersectsObject(screen)) return;
      last = frame;
      roll.value = frame*.35;
      near.value = open ? 1 : 0;
      material.source.value = (open ? large : small).texture;
      if (open) aimNear(Math.min(.1,time-clock));
      else aimFar(time);
      clock = time;
      cabin.update(renderer,calm.matches ? 0 : time,open);
      renderer.setRenderTarget(open ? large : small);
      renderer.render(cabin.scene,eye);
      renderer.setRenderTarget(null);
    }
  };
}
