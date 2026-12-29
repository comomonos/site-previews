import * as THREE from 'three';
import { CAMERA, createCabin } from './cabin.js';
import { canvas, texture } from './pixels.js';
import { palette, retro } from './retro.js';

const { dFdy, dot, float, floor, fract, mix, mod, sRGBTransferEOTF, sRGBTransferOETF, screenCoordinate, sin, smoothstep, texture3D, uniform, uv, vec2, vec3 } = THREE.TSL;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const PICTURE = {width:320, height:200}, RATE = {far:8, near:24}; // pictures per second
const GLASS = {width:38, height:28.5};
/* Half of the colours are greys and browns, then blue-grey, olive and dull red. Only fire and screens are bright, and there
   is no clean green or purple. */
const GRIME = [['#3c3c40','#82807e','#ffffff'],['#26262a','#5c5c60','#a8a8a8'],['#3a1c10','#8c4c2c','#ecd8b0'],['#2c1810','#64402c','#a47c58'],
  ['#2c221e','#746056','#f0d0bc'],['#1c1614','#4c3e38','#94806e'],['#1c2434','#4c5c88','#c0e0ff'],['#14181f','#343f50','#76869c'],
  ['#2a2a16','#66643a','#b0c078'],['#181a10','#3c3e24','#78784c'],['#480c08','#942014','#dc3818'],['#2c0a0a','#5c1a14','#8c3426'],
  ['#5c2004','#d07008','#ffd070'],['#4c3408','#b88c18','#fff080'],['#2a1620','#5a3040','#a06070'],['#10302c','#308078','#a0f0d8']];
const PITCH = .5, SPREAD = .38; // how far the camera looks down, and how far it turns to each side

/* The monitor of the security camera in the cabin. It has the shape of a console from consoles.js, so main.js can open it
   in the same way. It shows the same picture from afar and from near: the cabin as an engine of 1996 drew it, on an old
   tube. `scale` is the size of a console pixel in the world. */
export function createWatch(scene, scale) {
  const film = new THREE.RenderTarget(PICTURE.width,PICTURE.height,{type:THREE.HalfFloatType, generateMipmaps:true,
    magFilter:THREE.NearestFilter, minFilter:THREE.LinearMipmapLinearFilter});
  const captions = texture(canvas(PICTURE.width,PICTURE.height));
  captions.flipY = false;
  const eye = new THREE.PerspectiveCamera(73,4/3,4,900), cabin = createCabin();
  eye.position.copy(CAMERA);
  const box = (w, h, d, color) => new THREE.Mesh(new THREE.BoxGeometry(w,h,d),retro({color}));

  const colors = new THREE.Data3DTexture(palette(GRIME),32,32,32), clock = uniform(0);
  colors.needsUpdate = true;
  const indexed = rgb => sRGBTransferEOTF(texture3D(colors,sRGBTransferOETF(rgb).clamp(0,1).mul(31/32).add(.5/32)).rgb);
  /* A cheap colour tube on a long cable: bulging glass, a beam that draws rows, colours that miss each other, a glow around
     bright things, a hum bar that rolls down, a line that tears, and noise. Rows and stripes of phosphor fade out from afar,
     where the display could not show them. */
  const tube = image => {
    const c = uv().mul(2).sub(1), bent = c.mul(c.yx.mul(c.yx).mul(vec2(.045,.07)).add(1)), at = bent.mul(.5).add(.5);
    const tear = smoothstep(.03,0,at.y.sub(fract(clock.mul(.11)).mul(1.3).sub(.15)).abs());
    const shake = sin(at.y.mul(900).add(clock.mul(60))).mul(.0035).mul(tear);
    const spot = vec2(at.x.add(shake),at.y), miss = float(.8/PICTURE.width);
    const red = indexed(image.sample(spot.add(vec2(miss,0))).rgb).r, blue = indexed(image.sample(spot.sub(vec2(miss,0))).rgb).b;
    // The monitor adds lettering after the cable splits the colours, before the beam draws the picture.
    const letters = THREE.TSL.texture(captions,spot);
    const sharp = mix(vec3(red,indexed(image.sample(spot).rgb).g,blue),letters.rgb,letters.a);
    const glow = image.sample(spot).level(3).rgb;
    const near = smoothstep(.45,.25,dFdy(at.y).abs().mul(PICTURE.height)); // rows of the picture in one pixel of the display
    const row = fract(at.y.mul(PICTURE.height)).mul(2).sub(1), beam = float(1).sub(row.mul(row).mul(.6).mul(near));
    const stripe = mod(floor(screenCoordinate.x),3), dim = near.mul(.3);
    const phosphor = vec3(stripe.equal(0).select(1,dim.oneMinus()),stripe.equal(1).select(1,dim.oneMinus()),stripe.equal(2).select(1,dim.oneMinus()));
    const hum = sin(at.y.sub(clock.mul(.16)).mul(Math.PI*2)).mul(.08).add(1);
    const speck = fract(sin(dot(floor(at.mul(vec2(PICTURE.width,PICTURE.height))).add(floor(clock.mul(20))),vec2(12.9898,78.233))).mul(43758.5453));
    const shade = float(1).sub(dot(c,c).mul(.24));
    const edge = bent.abs().sub(vec2(.9,.88)).max(0).div(vec2(.1,.12)).length(); // rounded corners
    return sharp.mul(beam).mul(phosphor).mul(near.mul(.75).add(1)).add(glow.mul(.22)).mul(hum).mul(shade)
      .add(speck.sub(.5).mul(.008)).add(tear.mul(.012)).max(0).mul(smoothstep(1,.94,edge));
  };
  const geometry = new THREE.PlaneGeometry(GLASS.width,GLASS.height), at = geometry.attributes.uv;
  for (let i=0; i<at.count; i++) at.setY(i,1-at.getY(i)); // The first row of a render target is at the top.
  const material = retro({map:film.texture, light:'none', warp:false, fogged:false, grade:tube});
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
  let last = -1, open = false, before = 0, yaw = 0, pitch = PITCH, held = new Set();
  const middle = Math.atan2(CAMERA.x,CAMERA.z); // The camera looks along -z, so this is the way to the middle of the cabin.

  function aim(dt) {
    if (!open) { // On its own the camera turns back to the middle.
      yaw *= .7;
      pitch += (PITCH-pitch)*.3;
    }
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
    monitor, group:monitor, body, captions, game:{title:'the camera'}, width, height,
    margin:1, // The picture fills the height of the window.
    screen:[0,0,width,height], touch:[0,0,width,height],
    buttons:{pad:{rect:[0,0,width,height]}}, // A finger or the mouse turns the camera to its side of the picture.
    toLocal:(x, y) => new THREE.Vector3(x*scale-GLASS.width/2,GLASS.height/2-y*scale,0),
    press(names) { held = names; },
    sit() { open = true; },
    stand() {
      open = false;
      held = new Set();
    },
    /* Draws the next picture while the monitor is in view. */
    film(renderer, viewer, time) {
      clock.value = calm.matches ? 0 : time % 600;
      const frame = Math.floor(time*(open ? RATE.near : RATE.far));
      if (frame === last) return;
      viewer.updateMatrixWorld();
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(viewer.projectionMatrix,viewer.matrixWorldInverse),viewer.coordinateSystem);
      if (!frustum.intersectsObject(screen)) return;
      last = frame;
      aim(Math.min(.1,time-before));
      before = time;
      cabin.update(renderer,calm.matches ? 0 : time);
      renderer.setRenderTarget(film);
      renderer.render(cabin.scene,eye);
      renderer.setRenderTarget(null);
    }
  };
}
