/* The window on the world: how large a pixel is, where the camera looks, and the layers with their own speed. The world is
   a loop in both directions, so the camera can go on for ever to every side, and a large view shows a part of it twice. */
const AREA = 620000;        // world pixels in the usual view, about 1050 x 590: more than a quarter of the world
const CLOSEST = 4;          // times closer than the usual view
const behind = {far:.22, near:.5};      // their speed to the side. Their speed up comes from their height.
const HORIZON = 500;        // With this row in the middle of the view, the layers are where world.py drew them.
const MARGIN = 90;          // world pixels. A thing this close to the end of the world can reach over it.
const NIGHT = '#000000';
const STARS = [.06,.1];
const BEHIND = .1;          // The camera covers this part of its distance in each step.
const AHEAD = 58;           // It looks this far in front of the courier, more when he is faster.
const EYE = .64;            // The courier stands at this height of the view.

export function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Cannot load ' + url));
    image.src = url;
  });
}

export function createView(canvas, level, art) {
  const context = canvas.getContext('2d',{alpha:false});
  const camera = {x:0, y:0, free:false, speedX:0, speedY:0};
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  // zoom is display pixels for one world pixel. It rests at whole numbers and passes through others on the way to goal.
  let zoom = 1, goal = 1, usual = 1, farthest = 1, ratio = 1, across = 1, down = 1, width = 1, height = 1;
  let old = {x:0, y:0}, drawn = old, ground = 0, ahead = 0, courier = {x:0, y:0}, held = null, fingers = false, shake = 0, time = 0;
  // The whole sky, and the sky without one third of its stars
  const stars = [-1,0,1,2].map(dark => context.createPattern(starrySky(dark),'repeat'));

  const between = (value, least, most) => Math.max(least,Math.min(most,value));
  const toWorld = (x, y) => ({x:camera.x + x*ratio/zoom, y:camera.y + y*ratio/zoom});
  const toPage = (x, y) => ({x:(x-camera.x)*zoom/ratio, y:(y-camera.y)*zoom/ratio});

  /* The canvas is one pixel larger than the view, so the page can slide it by display pixels between two world pixels. */
  function measure() {
    width = Math.ceil(across/zoom);
    height = Math.ceil(down/zoom);
    const resting = zoom === goal && !fingers;
    if (resting ? canvas.width !== width+1 || canvas.height !== height+1 : canvas.width <= width || canvas.height <= height) {
      // On the way out make room for the end of the way, not for each step.
      const room = resting ? 1 : Math.max(1.2,zoom/goal);
      canvas.width = Math.ceil(width*room)+1;
      canvas.height = Math.ceil(height*room)+1;
      context.imageSmoothingEnabled = false;
    }
    canvas.style.width = canvas.width*zoom/ratio + 'px';
    canvas.style.height = canvas.height*zoom/ratio + 'px';
  }
  /* The point of the page stays over the same place of the world. */
  function change(value, {x, y}) {
    const place = toWorld(x,y);
    zoom = value;
    measure();
    camera.x = place.x-x*ratio/zoom;
    camera.y = place.y-y*ratio/zoom;
    old = {...camera};
  }
  /* Without a pointer the courier stays in place, or the middle after a look around. */
  function steady() {
    const middle = {x:innerWidth/2, y:innerHeight/2};
    if (camera.free) return middle;
    const place = toPage(courier.x,courier.y-12);
    return place.x > 0 && place.x < innerWidth && place.y > 0 && place.y < innerHeight ? place : middle;
  }

  return {
    camera, context, toWorld, toPage,
    get width() { return width; },
    get height() { return height; },
    get zoom() { return zoom; },
    /* CSS pixels for one world pixel at the end of the way */
    get size() { return goal/ratio; },
    /* The view from farthest away */
    get whole() { return goal === farthest; },
    /* How much farther away than usual */
    get far() { return usual/zoom; },
    toLength: value => value*ratio/zoom,
    /* Where the last picture shows a place of the world, in CSS pixels. It moves together with the pixels of the canvas. */
    shown: (x, y) => [(Math.round((x-Math.floor(drawn.x))*zoom)-Math.round((drawn.x-Math.floor(drawn.x))*zoom))/ratio,
      (Math.round((y-Math.floor(drawn.y))*zoom)-Math.round((drawn.y-Math.floor(drawn.y))*zoom))/ratio],
    resize() {
      const middle = {x:camera.x+width/2, y:camera.y+height/2}, part = goal/usual;
      ratio = devicePixelRatio || 1;
      across = Math.round(innerWidth*ratio);
      down = Math.round(innerHeight*ratio);
      // A world pixel is never smaller than a CSS pixel at first, so the courier is easy to see on a phone.
      usual = Math.max(Math.ceil(ratio),Math.round(Math.sqrt(across*down/AREA)));
      // From farthest away the view is about as large as the world.
      farthest = between(Math.round(Math.min(across/level.width,down/level.height)),1,usual);
      goal = zoom = between(Math.round(usual*part),farthest,usual*CLOSEST);
      fingers = false;
      measure();
      camera.x = middle.x-width/2;
      camera.y = middle.y-height/2;
      old = {...camera};
    },
    /* One step closer (1) or farther away (-1) */
    zoomStep(way, point) {
      const from = Math.round(goal);
      goal = between(from+way*Math.max(1,Math.round(from*.25)),farthest,usual*CLOSEST);
      fingers = false;
      held = point || steady();
    },
    /* Follow two fingers. */
    zoomBy(factor, point) {
      fingers = true;
      goal = between(zoom*factor,farthest,usual*CLOSEST);
      change(goal,held = point);
    },
    /* The fingers are gone: go on to the nearest whole number. */
    settle() {
      fingers = false;
      goal = Math.round(zoom);
      if (zoom === goal) measure();
    },
    look(x, y) {
      camera.free = true;
      camera.x += x;
      camera.y += y;
    },
    throwBy(x, y) {
      camera.speedX = calm.matches ? 0 : x;
      camera.speedY = calm.matches ? 0 : y;
    },
    follow() {
      if (camera.free) {
        // The short way back, around the loop
        const x = courier.x+level.away(courier.x,camera.x+width/2)-width/2, y = courier.y+level.awayY(courier.y,camera.y+height/2)-height/2;
        old.x += x-camera.x;
        old.y += y-camera.y;
        camera.x = x;
        camera.y = y;
      }
      camera.free = false;
      camera.speedX = camera.speedY = 0;
    },
    /* A short jolt, for the cannon */
    jolt(force) { if (!calm.matches) shake = force; },
    jumpTo(body) {
      camera.free = false;
      ground = body.y;
      camera.x = body.x-width/2;
      camera.y = body.y-height*EYE;
      old = {...camera};
    },
    step(body) {
      courier = body;
      time++;
      old = {x:camera.x, y:camera.y};
      if (shake) shake--;
      if (zoom !== goal && !fingers) {
        const close = calm.matches || Math.abs(Math.log(goal/zoom)) < .012;
        change(close ? goal : zoom*(goal/zoom)**.24,held);
      }
      if (camera.free) {
        camera.x += camera.speedX;
        camera.y += camera.speedY;
        camera.speedX *= .93;
        camera.speedY *= .93;
      } else {
        // A jump does not move the view up and down. Higher ground, a ladder, a flight and a long fall do.
        const rests = body.ground || body.ladder >= 0 || body.vine >= 0 || body.line >= 0 || body.swim;
        const high = Math.min(70,height*.2);
        if (rests || body.y > ground) ground = body.y;
        else if (body.y < ground-high) ground = body.y+high;
        const fast = Math.min(1.8,Math.abs(body.vx || (body.line >= 0 ? body.pace : 0))/2.7);
        const wish = fast > .2 ? body.face*AHEAD*fast*Math.min(1,width/500) : ahead;
        ahead += between((wish-ahead)*.035,-2.2,2.2);
        const x = body.x+ahead-width/2, y = ground-height*EYE;
        // It keeps up with a fall and a shot.
        const part = calm.matches && Math.hypot(x-camera.x,y-camera.y) > width ? 1 : BEHIND;
        camera.x += (x-camera.x)*part;
        camera.y += (y-camera.y)*part*(body.y > ground-1 && body.vy > 4 ? 1.6 : 1);
      }
    },
    /* part: 0 is the last step and 1 is this step. paint(x,y) draws behind the front layer at world coordinates, once for
       each copy of the world in the view, or close to it. over(x,y) draws in front of everything. */
    draw(part, paint, over) {
      const cx = old.x+(camera.x-old.x)*part;
      const cy = old.y+(camera.y-old.y)*part+(shake ? Math.round(Math.sin(shake*2.4)*shake*.35) : 0);
      const left = Math.floor(cx), top = Math.floor(cy), middle = cy+height/2;
      drawn = {x:cx, y:cy};
      /* The rows where a layer begins. Each layer is a loop of its own height, and one round of the world is one of them. */
      const rows = ({top:first, high}, tall) => {
        const list = [], start = Math.round(first-HORIZON+middle-top-high/level.height*(middle-HORIZON));
        for (let y=start-Math.ceil((start+tall)/high)*high; y<=height; y+=high) if (y+tall > 0) list.push(y);
        return list;
      };
      // Stars only where there is sky: the far hills cover the rows between two parts of it.
      const sky = [], [from,to] = level.far.full;
      let end = 0;
      for (const y of rows(level.far,to)) {
        if (y+from > end) sky.push([end,Math.min(height+1,y+from)]);
        end = Math.max(end,y+to);
      }
      if (end <= height) sky.push([end,height+1]);
      // Now and then a third of the stars goes dark for a moment.
      const dark = calm.matches ? -1 : [0,1,2].findIndex(part => Math.floor(time/24+part*7) % 21 === 0);
      const sx = Math.round(cx-left-cx*STARS[0]), sy = Math.round(cy-top-cy*STARS[1]);
      context.save();
      context.translate(sx,sy);
      context.fillStyle = stars[dark+1];
      for (const [y0,y1] of sky) context.fillRect(-sx,y0-sy,width+1,y1-y0);
      context.restore();
      for (const [name,aside] of Object.entries(behind)) {
        const image = art[name], start = Math.round(cx-left-cx*aside);
        for (const y of rows(level[name],image.height)) for (let x=start-Math.ceil(start/image.width)*image.width; x<=width; x+=image.width) context.drawImage(image,x,y);
      }
      const copies = [];
      for (let y=-level.homeY(top+MARGIN)+MARGIN-level.height; y<=height+MARGIN; y+=level.height) {
        if (y+level.height < -MARGIN) continue;
        for (let x=-level.home(left+MARGIN)+MARGIN-level.width; x<=width+MARGIN; x+=level.width) if (x+level.width >= -MARGIN) copies.push([x,y]);
      }
      for (const [x,y] of copies) context.drawImage(art.world,x,y);
      for (const [x,y] of copies) paint(x,y);
      for (const [x,y] of copies) context.drawImage(art.front,x,y);
      over(-left,-top);
      canvas.style.transform = `translate(${-Math.round((cx-left)*zoom)/ratio}px,${-Math.round((cy-top)*zoom)/ratio}px)`;
    }
  };
}

/* A sheet of the night. dark: the third of the stars that is missing. */
function starrySky(dark) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const context = canvas.getContext('2d');
  context.fillStyle = NIGHT;
  context.fillRect(0,0,512,512);
  let seed = 17;
  const random = () => (seed = (seed*16807) % 2147483647)/2147483647;
  for (let i=0; i<186; i++) {
    context.fillStyle = ['#5068b0','#8898d8','#f8f8f8','#a868c8','#f8d880'][i%5];
    const x = Math.floor(random()*510)+1, y = Math.floor(random()*510)+1;
    if (i % 3 === dark) continue;
    context.fillRect(x,y,1,1);
    if (i % 20) continue;
    // A few large ones
    context.fillRect(x-1,y,3,1);
    context.fillRect(x,y-1,1,3);
  }
  return canvas;
}
