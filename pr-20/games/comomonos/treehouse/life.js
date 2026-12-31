/* Everything that moves besides the courier: the troop, vines, springs, balls, birds, fish, the crab, fire, mist and water. */
const random = (from, to) => from + Math.random()*(to-from);
const pick = list => list[Math.floor(Math.random()*list.length)];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const BAYER = [[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]];

export function createSprites(sheet, frames) {
  const mirrored = document.createElement('canvas');
  mirrored.width = sheet.width;
  mirrored.height = sheet.height;
  const context = mirrored.getContext('2d');
  context.scale(-1,1);
  context.drawImage(sheet,-sheet.width,0);
  /* x is the middle and y is the floor. wide and high stretch the figure by whole pixels. */
  return function draw(target, name, x, y, flip = false, wide = 0, high = 0) {
    const [fx,fy,width,height] = frames[name], w = width+wide, h = height+high;
    target.drawImage(flip ? mirrored : sheet,flip ? sheet.width-fx-width : fx,fy,width,height,Math.round(x-w/2),Math.round(y)-h+1,w,h);
  };
}

/* Mist in steps of a pattern, in four pictures. It has no floor: its lower end is as thin as its upper end. */
function createMist(width, height) {
  return [0,1,2,3].map(phase => {
    const canvas = document.createElement('canvas'), context = canvas.getContext('2d');
    canvas.width = width;
    canvas.height = height;
    for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
      const wave = Math.sin((x/width*2+phase/4)*Math.PI*2)*5+Math.sin((x/width*3-phase/4)*Math.PI*2)*4;
      const thick = Math.min((y-12+wave)/40,(height-14-y+wave)/44)*.8;
      // Below the cliffs the mist gets narrow.
      if (Math.min(thick,(Math.min(x,width-1-x)-(y-52)*.7+wave)/18+(y < 52 ? 1 : 0)) < (BAYER[y&3][x&3]+.5)/16) continue;
      context.fillStyle = thick < .35 ? '#9860f0' : thick < .8 ? '#6430b8' : '#3c187c';
      context.fillRect(x,y,1,1);
    }
    return canvas;
  });
}

/* A rope from one point to another. hang(share) is how far it hangs through. */
function drawRope(context, line, x, y, hang) {
  const long = Math.abs(line.x1-line.x0), way = Math.sign(line.x1-line.x0);
  for (let d=0; d<long; d++) {
    const share = d/long;
    context.fillStyle = d % 6 < 3 ? '#fff490' : '#d88000';
    context.fillRect(Math.round(x+line.x0+way*d),Math.round(y+line.y0+share*(line.y1-line.y0)+hang(share)),1,2);
  }
}
function paintOnce(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'));
  return canvas;
}
const VINE = {width:9, slice:3};    // A vine bends in slices of 3 rows.
const drawVine = length => paintOnce(VINE.width,length+3,context => {
  const dot = (x, y, w, h, color) => {
    context.fillStyle = color;
    context.fillRect(x+4,y,w,h);
  };
  dot(-1,0,3,length,'#00180c');
  for (let d=0; d<length; d++) {
    dot(-1,d,2,1,d % 9 < 5 ? '#40c838' : '#0c8c28');
    if (d % 17 === 8) dot(d % 34 === 8 ? 1 : -4,d,3,2,'#a8f04c');
  }
  dot(-2,length,4,3,'#a8f04c');
});

/* Falling water, in one tile of a pattern */
const drawFall = width => paintOnce(width,64,context => {
  for (let y=0; y<64; y++) for (let x=0; x<width; x++) {
    const edge = Math.min(x,width-1-x), streak = Math.sin(x*2.4)+Math.sin(x*1.1+2)+.8*Math.sin((y/64+x*.37)*Math.PI*2);
    if (edge < 3 && BAYER[y&3][x&3] > edge*5+3) continue;
    context.fillStyle = streak > 1.5 ? '#b0f8ff' : streak > .4 ? '#28b0f8' : streak > -.9 || (x+y) % 2 ? '#1064e8' : '#0830a8';
    context.fillRect(x,y,1,1);
  }
});

export function createLife(level, sprite, play, found) {
  const {troop, music, sleep, smoke, bananas, sea, fall, away, awayY, home, homeY} = level;
  let time = 0, sip = 400, wink = 200, sway = 0;
  const crab = {x:level.crab[0], y:0, to:level.crab[1], wait:90, walked:0, scared:false};
  const parts = [];   // small things in the air
  const ghosts = [];  // where a fast courier was a moment ago
  const fruit = bananas.map(([x,y]) => ({x, y, eaten:false}));
  let picked = -Infinity, chain = 0;
  const flies = Array.from({length:40},(_,i) => ({x:random(520,1400), y:random(500,590), turn:random(0,7), color:i % 4 ? '#f8f000' : '#60f0d0'}));
  const springs = level.springs.map(() => ({press:0, speed:0}));
  const vines = level.vines.map((_,i) => ({turn:0, spin:0, phase:i*1.7}));
  const birds = level.birds.map(([x,y],i) => ({x, y, home:[x,y], way:1, state:'sits', wait:i*40, color:i}));
  const fish = [[90,650,.5],[170,680,-.35],[290,660,.45],[380,640,-.4]].map(([x,y,vx]) => ({x, y, vx, vy:0, wait:random(200,900), jumps:false}));
  const balls = level.balls.map(([x,y]) => ({x, y:level.below(x,y)-1, vx:0, vy:0, turn:0, kicked:0}));
  const ropes = level.lines.map(line => {
    const x = Math.min(line.x0,line.x1), y = Math.min(line.y0,line.y1);
    return {x, y, picture:paintOnce(Math.abs(line.x1-line.x0)+1,Math.ceil(Math.abs(line.y1-line.y0))+8,
      context => drawRope(context,line,-x,-y,share => Math.sin(share*Math.PI)*3))};
  });
  const leaves = level.vines.map(({length}) => drawVine(length));
  const mist = createMist(level.mist[1]-level.mist[0],110), water = drawFall(fall[1]-fall[0]);

  const add = (x, y, vx, vy, life, color, extra) => { if (parts.length < 400) parts.push({x, y, vx, vy, age:0, life, color, ...extra}); };
  const burst = (x, y, count, colors, force, extra) => {
    for (let i=0; i<count; i++) add(x+random(-2,2),y,random(-force,force),random(-force*1.6,-force*.3),random(16,34),pick(colors),{fall:.09, ...extra});
  };
  /* A press swings back like jelly. */
  const shiver = spring => {
    spring.speed += -spring.press*.16-spring.speed*.13;
    spring.press += spring.speed;
  };

  function stepBall(ball, body) {
    ball.vy = Math.min(5,ball.vy+.13);
    if (ball.kicked) ball.kicked--;
    const surface = level.water(ball.x,ball.y);
    if (surface !== null && homeY(ball.y) > surface+4) {
      ball.vy = ball.vy*.86-.3;
      ball.vx *= .98;
    }
    const x = ball.x+ball.vx, side = Math.sign(ball.vx)*7;
    if (side && level.wall(Math.floor(x+side),Math.floor(ball.y-7))) {
      if (Math.abs(ball.vx) > .8) play('boing',.4);
      ball.vx *= -.75;
    } else ball.x = x;
    const height = ball.y;
    for (let left=Math.abs(ball.vy); left>0; left--) {
      const y = ball.y+Math.sign(ball.vy)*Math.min(1,left);
      const row = Math.floor(y), hits = ball.vy > 0 ? row !== Math.floor(ball.y) && level.holds(Math.floor(ball.x),row) : level.wall(Math.floor(ball.x),row-14);
      if (!hits) {
        ball.y = y;
        continue;
      }
      if (ball.vy > 1.4) play('boing',Math.min(1,ball.vy/5));
      ball.y = ball.vy > 0 ? row-.01 : ball.y;
      ball.vy = Math.abs(ball.vy) < .6 ? 0 : -ball.vy*.72;
      ball.vx *= .985;
      break;
    }
    // A ball that falls out of the sky takes a new direction, or it would fall for ever.
    if (homeY(ball.y) < homeY(height)-100) ball.vx += random(-1.6,1.6);
    // The ground can be a slope.
    for (let i=0; i<6 && level.wall(Math.floor(ball.x),Math.floor(ball.y)-1); i++) ball.y--;
    ball.vx *= .994;
    ball.turn += ball.vx/11;
    const dx = away(body.x,ball.x), dy = awayY(body.y,ball.y)+3;
    if (ball.kicked || Math.abs(dx) > 12 || Math.abs(dy) > 17) return;
    // A kick, or a header from below
    const head = dy < -11;
    ball.vx = head ? body.vx*.9+dx*.09 : (Math.abs(body.vx) > .3 ? body.vx*1.45 : Math.sign(dx || 1)*1.2);
    ball.vy = head ? -Math.max(3.4,-body.vy+2.6) : -1.7-Math.abs(body.vx)*.55+Math.min(0,body.vy)*.5;
    ball.kicked = 12;
    play('boing',1);
    burst(ball.x,ball.y-7,4,['#ffffff','#ffd8b0'],.9);
  }

  function stepBird(bird, body) {
    const dx = away(body.x,bird.x), close = Math.abs(dx) < 46 && Math.abs(awayY(bird.y,body.y)) < 46;
    if (bird.state === 'sits') {
      if (--bird.wait < 0) {
        bird.way = -bird.way;
        bird.wait = random(60,300);
      }
      if (!close) return;
      Object.assign(bird,{state:'flies', way:Math.sign(dx) || 1, wait:random(300,700), vy:-1.8});
      play('chirp');
    } else if (bird.state === 'flies') {
      bird.x += bird.way*2.3;
      bird.y += bird.vy+Math.sin(time*.2)*.3;
      bird.vy *= .99;
      if (--bird.wait < 0) bird.state = 'returns';
    } else {
      const [hx,hy] = bird.home, tx = away(bird.x,hx), ty = hy-bird.y, far = Math.hypot(tx,ty);
      bird.way = Math.sign(tx) || 1;
      if (far < 3) {
        if (Math.abs(away(body.x,hx)) > 60) Object.assign(bird,{state:'sits', x:hx, y:hy, wait:200});
      } else {
        bird.x += tx/far*2.2;
        bird.y += ty/far*2.2;
      }
    }
  }

  function stepFish(item) {
    if (item.jumps) {
      item.x += item.vx*2.4;
      item.y += item.vy;
      item.vy += .14;
      if (item.vy > 0 && item.y > sea+10) {
        item.jumps = false;
        burst(item.x,sea,6,['#28b0f8','#b0f8ff'],.9);
      }
      return;
    }
    item.vy = 0;
    item.x += item.vx;
    item.y += (660-item.y)*.004+Math.sin(time*.03+item.x*.05)*.15;
    if (item.x < 76 || item.x > 400) item.vx = Math.abs(item.vx)*(item.x < 76 ? 1 : -1);
    if (--item.wait > 0) return;
    // Up to the surface, and out of it, where no ship is in the way
    item.y -= 1.6;
    if (item.y > sea+8) return;
    item.wait = random(500,1300);
    if (item.x > 80 && item.x < 292) return;
    Object.assign(item,{jumps:true, vy:-3.3});
    burst(item.x,sea,6,['#28b0f8','#b0f8ff'],.9);
  }

  return {
    fruit, balls, birds,
    get scared() { return crab.scared; },
    dust(x, y, count = 5, force = .7) { if (!calm.matches) burst(x,y-1,count,['#d0c098','#908068','#f8ecc8'],force,{fall:.02}); },
    sparks(x, y) { if (!calm.matches) burst(x,y-1,5,['#60f0d0','#fff490','#ffffff'],1.4,{fall:.05}); },
    splash(x, y, force = 1.9) { burst(x,y,Math.round(9*force),['#28b0f8','#b0f8ff','#ffffff','#1064e8'],force); },
    puff(x, y, way) { for (let i=0; i<16; i++) add(x+random(-3,3),y+random(-3,3),way*random(.4,2.2),random(-2,.2),random(20,50),pick(['#ffffff','#84a4d0','#f8c818','#ec4028']),{fall:-.01, large:true}); },
    ghost(name, x, y, flip) { if (!calm.matches) ghosts.push({name, x, y, flip, age:0}); },
    press(index, force) { springs[index].speed = force; },
    /* All bananas are back. */
    refill() {
      picked = -Infinity;
      for (const item of fruit) item.eaten = false;
    },
    step(courier, swing) {
      const body = {...courier, y:homeY(courier.y)};
      time++;
      const reach = fruit.find(item => !item.eaten && level.takes(body,item));
      if (reach) {
        reach.eaten = true;
        chain = time-picked <= 36 ? Math.min(7,chain+1) : 0;
        picked = time;
        play('banana',chain);
        found(fruit.every(item => item.eaten) ? 'bananas' : 'banana');
        burst(reach.x,reach.y,9,['#f8f000','#f89800','#ffffff'],1.2);
      }
      if (--sip < -80) sip = random(300,700);
      if (--wink < -8) wink = random(120,340);
      springs.forEach(shiver);
      vines.forEach((vine,i) => {
        if (swing?.vine === i) return Object.assign(vine,{turn:swing.turn, spin:swing.spin});
        // An empty vine swings on, and a passing courier moves it.
        const {x, y, length} = level.vines[i], dx = away(body.x,x);
        if (Math.abs(dx) < 9 && body.y > y && body.y-20 < y+length) vine.spin += body.vx*.0016;
        vine.spin = (vine.spin-Math.sin(vine.turn)*.24/length*1.15)*.985;
        vine.turn += vine.spin;
      });
      balls.forEach(ball => stepBall(ball,body));
      birds.forEach(bird => stepBird(bird,body));
      fish.forEach(stepFish);
      // Kartones swings when somebody comes past.
      const beside = away(troop.kart[0],body.x);
      sway = sway*.985+(Math.abs(beside) < 16 && Math.abs(body.y-490) < 40 && Math.abs(body.vx) > 1 ? Math.sign(body.vx)*.14 : 0);

      // The crab walks by itself and runs from the courier.
      const [first,last] = level.crab, near = Math.abs(away(body.x,crab.x)) < 34 && Math.abs(body.y-crab.y) < 30;
      if (near) crab.to = away(body.x,crab.x) < 0 ? first : last;
      if (near && !crab.scared) play('scurry');
      crab.scared = near;
      if (Math.abs(crab.to-crab.x) > 1) {
        const pace = Math.sign(crab.to-crab.x)*(near ? 1.7 : .4);
        crab.x += pace;
        crab.walked += Math.abs(pace);
        crab.wait = random(50,200);
      } else if (--crab.wait < 0) crab.to = random(first,last);
      crab.y = level.below(crab.x,570) ?? crab.y;

      for (let i=ghosts.length-1; i>=0; i--) if (++ghosts[i].age > 9) ghosts.splice(i,1);
      for (let i=parts.length-1; i>=0; i--) {
        const part = parts[i];
        part.x += part.vx + (part.sway === undefined ? 0 : Math.sin(part.age*.07+part.sway)*.25);
        part.y += part.vy;
        part.vy += part.fall || 0;
        if (++part.age > part.life) parts.splice(i,1);
      }
      if (calm.matches) return;
      if (time % 46 === 0) add(music[0]+random(-6,6),music[1],random(-.1,.12),-.32,110,pick(['#f8f000','#60f0d0','#f060b0']),{note:true, sway:random(0,6)});
      if (time % 96 === 0) add(sleep[0],sleep[1],-.07,-.16,170,'#ffffff',{letter:true});
      if (time % 22 === 0) add(smoke[0]+random(-2,2),smoke[1],.12,-.34,210,'#4c6498',{puff:true});
      if (time % 5 === 0) add(random(fall[0]-3,fall[1]+3),sea,random(-.7,.7),random(-1.3,-.5),24,pick(['#b0f8ff','#ffffff','#28b0f8']),{fall:.08});
      for (const [x,y] of level.torches) if (Math.random() < .08) add(x+random(-2,2),y-4,random(-.1,.1),-.6,24,pick(['#f8c818','#ec4028']));
      for (const fly of flies) {
        fly.turn += random(-.16,.16);
        fly.x += Math.cos(fly.turn)*.22;
        fly.y += Math.sin(fly.turn)*.16;
        if (fly.y < 490 || fly.y > 594) fly.turn = -fly.turn;
        if (fly.x < 500 || fly.x > 1400) fly.turn = Math.PI-fly.turn;
      }
    },
    /* x and y move world coordinates to the canvas, which is wide and high. rider is the courier on a vine or a line. */
    draw(context, x, y, [wide,high], mouth, rider) {
      const seen = (x0, x1, y0, y1) => x+x1 > -40 && x+x0 < wide+40 && y+y1 > -40 && y+y0 < high+40;
      const put = (name, px, py, ...rest) => { if (seen(px,px,py,py)) sprite(context,name,x+px,y+py,...rest); };
      const tick = calm.matches ? 0 : time;
      for (const [cx,cy] of level.fans) put('fan'+Math.floor(tick/4)%8,cx,cy+18);
      // The elevated train slows to a stop before changing direction at each end.
      const [west,east,track] = level.train;
      if (seen(west,east,track-22,track)) {
        const distance = (east-west-5*48)*(.5+.5*Math.cos(tick*.012));
        for (let i=0; i<5; i++) put('train',west+24+i*48+distance,track-1);
      }
      const dot = (px, py, w, h, color) => {
        if (!seen(px,px,py,py)) return;
        context.fillStyle = color;
        context.fillRect(Math.round(x+px),Math.round(y+py),w,h);
      };
      // The water that leaves the lake below comes back from above.
      const [x0,x1,from,to] = fall, flow = calm.matches ? 0 : time*4 % 64;
      if (seen(x0,x1,0,level.height)) for (const [y0,y1] of [[from,level.height],[0,to]]) {
        for (let row=y0-(y0 % 64)+flow-64; row<y1; row+=64) {
          const first = Math.max(y0,row), last = Math.min(y1,row+64);
          if (last > first && seen(x0,x1,first,last)) context.drawImage(water,0,first-row,x1-x0,last-first,x+x0,y+first,x1-x0,last-first);
        }
      }
      // The lines hang through under the courier.
      level.lines.forEach((line,i) => {
        const {picture, x:left, y:top} = ropes[i];
        // The line from the city to the mast goes over the end of the loop.
        for (const px of [left,left-level.width]) {
          if (!seen(px,px+picture.width,top,top+picture.height)) continue;
          if (rider?.line !== i) {
            context.drawImage(picture,x+px,Math.round(y+top));
            continue;
          }
          const at = level.onLine(line,rider.x)/Math.abs(line.x1-line.x0);
          drawRope(context,line,x+px-left,y,share => 5*Math.min(share/Math.max(.01,at),(1-share)/Math.max(.01,1-at)));
        }
      });
      vines.forEach((vine,i) => {
        const {x:top, y:from, length} = level.vines[i];
        if (!seen(top-120,top+120,from-20,from+length+20)) return;
        const turn = rider?.vine === i ? rider.turn : vine.turn+(calm.matches ? 0 : Math.sin(time*.02+vine.phase)*.03);
        const rope = rider?.vine === i ? rider.rope : length;
        let px = top, py = from;
        for (let d=0; d<length+3; d+=VINE.slice) {
          // A slice that leans far gets shorter and closer to the next one.
          const bend = d < rope ? turn*(.8+.2*d/rope) : turn*.55, parts = Math.abs(bend) > .6 ? VINE.slice : 1, size = VINE.slice/parts;
          for (let j=0; j<parts; j++) {
            context.drawImage(leaves[i],0,d+j*size,VINE.width,size,Math.round(x+px)-4,Math.round(y+py),VINE.width,size);
            px += Math.sin(bend)*size;
            py += Math.cos(bend)*size;
          }
        }
      });
      level.springs.forEach((spring,i) => {
        const press = Math.round(Math.max(-5,Math.min(8,springs[i].press)));
        if (spring.sprite) put(spring.sprite,spring.x,spring.ground-1,false,press,-press);
      });
      // Dago's hammock gives way under a jump.
      const [[ax,ay],[bx,by],low] = level.hammock, dip = Math.round(springs[level.springs.findIndex(spring => spring.kind === 'hammock')].press);
      const breath = Math.floor(time/50) % 2;
      dot(ax,ay-6,3,2,'#f0a03c');
      dot(bx-1,by-6,3,2,'#f0a03c');
      put(mouth === 'dago' ? 'dago-talk' : breath ? 'dago-breath' : 'dago',(ax+bx)/2+1,low+12+dip);

      const beat = Math.floor(time/15) % 8;
      const dance = ['lobo','lobo-low','lobo','lobo-low','lobo-flip','lobo-flip-low','lobo-flip','lobo-flip-low'][calm.matches ? 0 : beat];
      put(dance,troop.lobo[0],troop.lobo[1]-1);
      put(mouth === 'samu' ? 'samu-talk' : sip < 0 ? 'samu-sip' : wink < 0 ? 'samu-blink' : 'samu',troop.samu[0],troop.samu[1]-1);
      if (sip >= 0 && !calm.matches) for (let i=0; i<3; i++) dot(troop.samu[0]+11+Math.sin(time*.07+i*2)*1.4,troop.samu[1]-15-(time*.12+i*3) % 8,1,1,'#d4ecff');
      const [kx,ky] = troop.kart, turn = Math.sin(time*.045)*(.03+Math.min(.22,Math.abs(sway)*.1));
      for (let d=0; d<9; d++) dot(kx+Math.sin(turn)*d,ky+d,2,1,d % 3 ? '#f0d890' : '#b89040');
      put(mouth === 'kartones' ? 'kart-talk' : (wink+90) % 170 < 8 ? 'kart-blink' : 'kart',kx+1+Math.sin(turn)*22,ky+32);

      put(Math.floor(crab.walked/3) % 2 ? 'crab2' : 'crab',crab.x,crab.y-1);
      for (const bird of birds) put(bird.state === 'sits' ? 'bird' : Math.floor(time/6) % 2 ? 'fly0' : 'fly1',home(bird.x),homeY(bird.y)-(bird.state === 'sits' ? 1 : 0),bird.way < 0);
      for (const item of fish) put('fish',item.x,item.y,item.vx < 0);
      fruit.forEach((item,i) => {
        if (item.eaten || !seen(item.x,item.x,item.y,item.y)) return;
        put('banana',item.x,item.y+4+Math.round(Math.sin(time*.06+i*.7)*1.6));
        if ((time+i*37) % 240 < 8) dot(item.x+2,item.y-4,1,3,'#ffffff'), dot(item.x+1,item.y-3,3,1,'#ffffff');
      });
      for (const ball of balls) put('beach'+(((Math.round(ball.turn/(Math.PI/2)) % 4)+4) % 4),home(ball.x),homeY(ball.y));
      level.torches.forEach(([tx,ty],i) => {
        const high = 6+Math.round(Math.sin(time*.31+i*2)*1.5+Math.sin(time*.17+i)*1.5);
        dot(tx-2,ty-3,5,4,'#ec4028');
        dot(tx-1,ty-high+1,3,high,'#f89800');
        dot(tx,ty-high+3,1,high-2,'#fff490');
      });
      for (const ghost of ghosts) {
        context.globalAlpha = .5-ghost.age*.05;
        put(ghost.name,home(ghost.x),homeY(ghost.y),ghost.flip);
      }
      context.globalAlpha = 1;
    },
    /* What is in front of the courier */
    front(context, x, y, [wide,high]) {
      const step = calm.matches ? 0 : time, seen = px => x+px > -20 && x+px < wide+20, lake = y+sea > -10 && y+sea < high+10;
      if (y+level.mist[2] < high+20 && y+level.mist[2]+110 > -20) context.drawImage(mist[Math.floor(step/14) % 4],x+level.mist[0],y+level.mist[2]-14);
      // The top of the water
      if (lake) for (const [x0,x1] of level.waters) for (let px=x0, from=x0, last=0; px<=x1; px++) {
        const wave = Math.sin(px*.13+step*.05)+Math.sin(px*.31-step*.07);
        const kind = px === x1 || wave < -.5 ? 0 : wave < .4 ? 1 : wave < 1.1 ? 2 : 3;
        if (kind === last) continue;
        // One stroke for each part of a wave
        if (last && seen(px)) {
          context.fillStyle = last === 3 ? '#ffffff' : '#b0f8ff';
          context.fillRect(x+from,y+sea+(last === 1 ? 1 : 0),px-from,1);
        }
        from = px;
        last = kind;
      }
      for (const part of parts) {
        const px = Math.round(x+home(part.x)), py = Math.round(y+homeY(part.y));
        if (px < -20 || px > wide+20 || py < -20 || py > high+20) continue;
        context.fillStyle = part.color;
        if (part.note) {
          context.fillRect(px,py,3,2);
          context.fillRect(px+2,py-5,1,6);
          context.fillRect(px+3,py-5,2,1);
        } else if (part.letter) {
          const size = part.age < 60 ? 3 : 4;
          context.fillRect(px,py,size,1);
          context.fillRect(px,py+size,size,1);
          for (let i=1; i<size; i++) context.fillRect(px+size-1-i,py+i,1,1);
        } else if (part.puff) {
          // Smoke gets wider and thinner: fewer pixels of the same colour.
          const size = 2+part.age/32, gap = 1+Math.floor(part.age/55);
          for (let dy=-Math.ceil(size); dy<=size; dy++) for (let dx=-Math.ceil(size); dx<=size; dx++) {
            if (dx*dx+dy*dy < size*size && (px+dx+(py+dy)*2) % (gap+1) === 0) context.fillRect(px+dx,py+dy,1,1);
          }
        } else {
          const size = (part.age < part.life*.5 ? 2 : 1)+(part.large ? 2 : 0);
          context.fillRect(px,py,size,size);
        }
      }
      if (calm.matches) return;
      flies.forEach((fly,i) => {
        if (Math.sin(time*.05+i*2.1) < -.2 || !seen(fly.x)) return;
        context.fillStyle = fly.color;
        context.fillRect(Math.round(x+fly.x),Math.round(y+fly.y),1,1);
      });
    }
  };
}
