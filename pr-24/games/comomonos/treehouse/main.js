/* The treehouse: a side view of the troop's world. Each game is a machine in it. A click or a tap sends the courier
   there, and the courier plays the level to get there. */
import { createBody, step } from './body.js';
import { createInput } from './input.js';
import { createLabels } from './labels.js';
import { createLevel } from './level.js';
import { createLife, createSprites } from './life.js';
import { createMachine } from './machine.js';
import { calm, findRoute } from './route.js';
import { createScore } from './score.js';
import { createSound, toggleMute } from './sound.js';
import { createTalk } from './talk.js';
import { createView, loadImage } from './view.js';

const STEP = 1000/60;
const REACH = 27;        // The courier can start a machine from this far.
const THINK = 8;         // ms per frame for the route
const STRIDE = 7;        // world pixels for one picture of the run
const IRIS = 26;         // steps for the round shutter to close
const ROOM2 = '/site-previews/pr-24/games/comomonos/room2/';
const REST = {x:0, up:false, down:false, jump:false, pass:true};
const PAUSE = 50;        // steps next to a thing before the courier says something about it
const FAST = 3.3;        // A faster courier leaves a trail.
const CHEER = 70;        // steps between the last banana and the popup
const names = {comomonos:'Comomonos', grimfish:'Grimfish', 'grimgate-dx':'Grimgate DX', gritmoon:'Gritmoon', room2:'Room 2'};
const colors = {comomonos:'#f8c818', grimfish:'#00b09c', 'grimgate-dx':'#9860f0', gritmoon:'#ecbc58', room2:'#60f0d0'};
const keys = Object.keys(names);

const find = selector => document.querySelector(selector);
const canvas = find('#world'), back = find('#back'), status = find('#status'), things = find('#things'), caption = find('#caption');

async function start() {
  const pictures = ['far','near','world','front','sprites'];
  const [data, ...images] = await Promise.all([
    fetch('art/level.json').then(response => {
      if (!response.ok) throw new Error('Cannot load the level');
      return response.json();
    }),
    ...pictures.map(name => loadImage(`art/${name}.png`))
  ]);
  const art = Object.fromEntries(pictures.map((name,i) => [name,images[i]]));
  const level = createLevel(data), view = createView(canvas,level,art), {away, awayY, home, homeY, people, games} = level;
  const talk = createTalk(text => { caption.textContent = text; });
  const sprite = createSprites(art.sprites,data.frames), sound = createSound();
  const life = createLife(level,sprite,sound.play,name => {
    // The first banana starts the clock, and the last one stops it.
    hunt ||= {steps:0, over:0, done:false};
    talk.remark(name,name === 'banana' ? 1e9 : 0);
    if (name === 'banana') return;
    hunt.done = true;
    cheer = CHEER;
    sound.play('all');
  });
  const score = createScore(sprite,again);
  const labels = createLabels(things,Object.fromEntries(keys.map(name => [name,{name:names[name], color:colors[name],
    title:(name === 'room2' ? 'Go to ' : 'Play ') + names[name], open:() => { if (!shutter && !playing) goTo(name); }}])),level,view);
  let body = createBody(level.start), before = {...body}, wish = 0;
  let route = null;      // {search, inputs, at, then}
  let near = null;       // the machine that the courier can start
  let shutter = null;    // {step, x, y, opening, then}
  let hunt = null;       // {steps, over, done}: the steps of the clock, and the steps since the last banana
  let corner = {x:0, y:0, w:0, h:0};     // the arrow back to the website, which the names leave free
  let playing = false, ran = 0, idle = 0, climbUp = false, met = null, stay = {at:null, steps:0};
  // How the courier looks: a stretch that swings back, a turn in the air, and short poses
  let stretch = 0, pull = 0, tumble = 0, landed = 0, cheer = 0, skid = 0, time = 0;

  const machine = createMachine(find('#machine'),{status, left:leaveGame});
  const beside = (x, y, wide, high = 7) => Math.abs(away(body.x,x)) < wide && Math.abs(awayY(body.y,y)) < high;
  /* The copy of a place that is closest to the middle of the view */
  const seenAt = (x, y) => {
    const across = view.camera.x+view.width/2, down = view.camera.y+view.height/2;
    return [across+away(across,x),down+awayY(down,y)];
  };

  /* ---- Going somewhere */
  function send(x, y, then, goal) {
    route = {goal:{x, y, near:body => body.ground && Math.abs(away(body.x,x)) <= 7 && Math.abs(awayY(body.y,y)) <= 6, ...goal}, then, search:null, inputs:null, at:0, waits:0};
    view.follow();
  }
  /* The banana under the pointer. A finger gets some more room, but the ground near a banana is still the ground. */
  function fruitAt(pageX, pageY, pointer) {
    const {x, y} = view.toWorld(pageX,pageY), far = item => Math.hypot(away(x,item.x),awayY(y,item.y)), room = 5+Math.min(8,slack(pointer));
    return life.fruit.filter(item => !item.eaten && far(item) <= room).sort((a,b) => far(a)-far(b))[0];
  }
  function goTo(name) {
    const {x, y} = people[name] || games[name], arrive = () => people[name] ? meet(name) : play(name);
    if (body.ground && (near === name || people[name] && beside(x,y,REACH))) arrive();
    else send(x,y,arrive);
  }
  function meet(who, pause) {
    const side = away(body.x,people[who].head[0]);
    if (talk.ask(who,pause) && Math.abs(side) > 3) body.face = Math.sign(side);
  }
  function thingAt(pageX, pageY, pointer) {
    const {x, y} = view.toWorld(pageX,pageY), room = slack(pointer);
    const inside = ([x0,y0,x1,y1]) => Math.abs(away(x,(x0+x1)/2)) <= (x1-x0)/2+room && Math.abs(awayY(y,(y0+y1)/2)) <= (y1-y0)/2+room;
    return labels.at(pageX,pageY,pointer === 'mouse' || pointer === 'exact' ? 0 : 5) || keys.find(name => inside(games[name].box)) || level.posts.find(({box}) => inside(box))?.name ||
      Object.keys(people).find(who => inside(people[who].box));
  }
  const slack = pointer => pointer === 'exact' ? 0 : pointer === 'mouse' ? Math.max(1,view.toLength(2)) : Math.max(5,view.toLength(10));
  function tap(pageX, pageY, pointer) {
    if (shutter || playing) return;
    // A banana beside a machine comes before a finger that only just misses the machine.
    const {x, y} = view.toWorld(pageX,pageY), hit = thingAt(pageX,pageY,'exact'), fruit = !hit && fruitAt(pageX,pageY,pointer);
    const thing = hit || !fruit && thingAt(pageX,pageY,pointer);
    sound.play('go');
    if (thing) return goTo(thing);
    if (fruit) return send(fruit.x,fruit.y+10,null,{air:true, near:body => level.takes(body,fruit)});
    // The ground below the click. In the pit there is none, so the ground beside it.
    for (let aside=0; aside<120; aside+=6) for (const place of [x-aside,x+aside]) {
      const floor = level.below(place,y);
      if (floor !== null) return send(home(place),homeY(floor));
    }
  }
  function followRoute() {
    if (!route.inputs) {
      // Think with both feet on the ground, on a ladder, or in the water.
      if (!route.search) {
        const wait = calm(body,route.waits++);
        if (wait) return wait;
        route.search = findRoute(level,body,route.goal);
      }
      const until = performance.now()+THINK;
      let result;
      do result = route.search.next(); while (!result.done && performance.now() < until);
      if (!result.done) return null;
      Object.assign(route,result.value);
    }
    if (route.at < route.inputs.length) return route.inputs[route.at++];
    const {arrived, then} = route;
    route = null;
    if (arrived) then?.();
    return REST;
  }

  /* ---- The machines */
  function shut(x, y, then) {
    route = null;
    input.clear();
    talk.stop();
    shutter = {step:0, x, y, opening:false, then};
  }
  function play(name) {
    const [x,y,width,height] = games[name].screen;
    view.follow();
    cheer = 90;
    if (name === 'room2') {
      sound.play('below');
      return shut(x+width/2,y+height/2,() => location.assign(ROOM2));
    }
    sound.play('open');
    shut(x+width/2,y+height/2,async () => {
      try {
        await machine.open(name);
        playing = name;
        back.setAttribute('aria-label','Back to the treehouse');
      } catch (error) {
        console.error(error);
        status.textContent = 'Could not load the game.';
        shutter.opening = true;
      }
    });
  }
  /* A new hunt: all bananas are back, and the courier is where everything starts. */
  function again() {
    if (shutter || playing || !hunt?.done) return;
    sound.play('open');
    shut(body.x,body.y-10,() => {
      life.refill();
      hunt = null;
      body = createBody(level.start);
      before = {...body};
      stretch = pull = tumble = cheer = 0;
      view.jumpTo(body);
      Object.assign(shutter,{x:body.x, y:body.y-10, opening:true});
    });
  }
  function leaveGame() {
    if (!playing) return;
    machine.close();
    playing = false;
    cheer = 0;
    sound.wake();
    sound.volume();
    sound.play('close');
    back.setAttribute('aria-label','Back to the website');
    input.clear();
    shutter = {...shutter, opening:true, after:() => talk.remark('played',20)};
  }
  back.addEventListener('click',event => {
    if (!playing) return;
    event.preventDefault();
    leaveGame();
    back.blur();
  });

  /* ---- One step of the world */
  // While the courier is on the way, a zoom keeps the courier in view. Otherwise it is a look at the place under the pointer.
  const watch = () => {
    if (!route && body.ground && !body.vx) view.camera.free = true;
    return !shutter;
  };
  const input = createInput(canvas,view,{tap, busy:() => playing || shutter,
    look:(x,y) => { if (!shutter) view.look(x,y); },
    zoom:{
      by:(factor,point) => { if (watch()) view.zoomBy(factor,point); },
      step:(way,point) => { if (watch()) view.zoomStep(way,point); },
      settle:view.settle
    }
  });
  /* What the feet are on */
  function groundAt() {
    const x = home(body.x), y = Math.floor(body.y);
    if (![-3,0,3].some(side => level.wall(Math.floor(x)+side,y))) return Math.abs(x-level.light[0]) < 80 && homeY(y) < 200 ? 'stone' : 'wood';
    if (x > 440 && x < 1390) return homeY(y) > 640 ? 'stone' : 'grass';
    return x >= 1500 && x < 1734 ? 'stone' : 'grass';
  }
  const inMist = ({x, y}) => home(x) > level.mist[0] && home(x) < level.mist[1] && homeY(y) > level.mist[2]+40 && homeY(y) < level.mist[2]+140;
  const push = force => { pull = force; };
  /* What the last step did, for the ears and for the look of the courier */
  function react() {
    const {x, y} = body, held = before.ladder >= 0 || before.vine >= 0 || before.line >= 0;
    if (body.sprung >= 0) {
      const {kind} = level.springs[body.sprung];
      life.press(body.sprung,kind === 'hammock' ? 2.6 : 3.4);
      tumble = kind === 'hammock' ? 0 : 1;
      push(1.6);
      if (kind === 'cannon') {
        sound.play('cannon');
        life.puff(x+8,y-12,1);
        view.jolt(16);
      } else sound.play('spring',body.jump);
      return;
    }
    // Down through the mist, and out of the sky
    if (inMist(body) && !inMist(before) && body.vy > 2) {
      sound.play('abyss');
      met = 'mist';
    }
    if (body.push === 9) {
      sound.play('kick');
      life.dust(x-Math.sign(body.vx)*6,y-8,6,.9);
      push(1);
      tumble = 1;
    } else if (body.glide && !before.glide) {
      sound.play('chute');
      push(-1);
      tumble = 0;
    } else if (body.vine >= 0 && before.vine < 0 || body.line >= 0 && before.line < 0) {
      sound.play('grab');
      tumble = 0;
    } else if (body.swim && !before.swim) {
      const speed = Math.abs(before.vy);
      sound.play(speed > 2 ? 'splash' : 'plop');
      life.splash(x,y,1+speed*.35);
      tumble = 0;
      met = 'lake';
    } else if (body.vy < -2 && !body.ground && (before.ground || held || before.swim)) {
      sound.play('jump');
      if (before.ground) life.dust(x,y,4,.5);
      if (before.swim) life.splash(x,y,1.3);
      push(1.1);
      if (before.vine >= 0 || before.line >= 0) tumble = 1;
    } else if (body.ground && !before.ground && before.ladder < 0) {
      tumble = 0;
      if (before.vy > 1) {
        sound.play('land',groundAt(),before.vy);
        push(-Math.min(1.9,before.vy*.3));
        landed = before.vy > 4 ? 9 : 4;
        if (before.vy > 3) life.dust(x,y,Math.round(before.vy*1.5),.35+before.vy*.13);
      }
    } else if (body.ladder >= 0 && Math.floor(y/8) !== Math.floor(before.y/8)) sound.play('rung',y < before.y);
    else if (body.ground && Math.floor(ran/(STRIDE*3)) !== Math.floor((ran-Math.abs(x-before.x))/(STRIDE*3))) sound.play('step',groundAt());
    if (body.line >= 0 && time % 5 === 0) sound.play('zip',body.pace);
    if (body.swim && (body.vx || body.down) && time % 24 === 0) sound.play('stroke');
    const slides = body.ground && wish && body.vx*wish < 0 && Math.abs(body.vx) > .5;
    if (slides && !skid) sound.play('skid');
    if (slides && time % 2) life.dust(x+Math.sign(body.vx)*5,y,1,.5);
    skid = slides ? skid+1 : 0;
    if (body.wall && time % 7 === 0) {
      life.dust(x+body.wall*5,y-3,1,.3);
      sound.play('scrape');
    }
    if (time % 3 === 0 && !body.swim && (Math.hypot(body.vx,body.vy) > FAST*1.6 || Math.abs(body.vx) > FAST || body.line >= 0 && body.pace > FAST)) {
      const look = figure();
      life.ghost(look.name,x,y-look.up,look.flip);
    }
  }
  /* What the courier talks about without being asked, as in Room 2: the thing that is close for a moment */
  function notice() {
    const {ground} = body, x = home(body.x), y = homeY(body.y), still = ground && !body.vx && !route;
    const friend = still && Object.keys(people).find(who => beside(people[who].x,people[who].y,15));
    const post = level.posts.find(({box}) => x > box[0] && x < box[2] && y > box[1] && y < box[3]+12);
    const at = !ground ? null : near || friend || post?.name || level.places.find(([,x0,y0,x1,y1]) => x > x0 && x < x1 && y > y0 && y < y1)?.[0] || null;
    stay = at === stay.at ? {at, steps:stay.steps+1} : {at, steps:0};
    if (talk.busy) return;
    if (met && (ground || body.swim)) {
      talk.remark(met,60);
      met = null;
    } else if (life.scared) talk.remark('crab',150);
    else if (stay.steps > PAUSE && people[at]) meet(at,60);
    else if (stay.steps > PAUSE && at) talk.remark(at,150);
    else if (idle > 22*60) {
      talk.remark('idle',30);
      idle = 0;
    }
  }
  function inView([x0,y0,x1,y1]) {
    const [x,y] = seenAt((x0+x1)/2,(y0+y1)/2), {camera, width, height} = view;
    return Math.abs(x-camera.x-width/2)+(x1-x0)/2 < width/2 && Math.abs(y-camera.y-height/2)+(y1-y0)/2 < height/2;
  }
  function advance() {
    before = {...body};
    time++;
    if (landed) landed--;
    if (cheer) cheer--;
    if (tumble) tumble++;
    pull += -stretch*.34-pull*.3;
    stretch += pull;
    if (shutter) {
      if (shutter.opening) {
        if (--shutter.step <= 0) {
          const {after} = shutter;
          shutter = null;
          after?.();
        }
      } else if (shutter.step < IRIS && ++shutter.step === IRIS) shutter.then();
      view.step(body);
      life.step(body);
      return;
    }
    const now = input.read();
    if (now.controller) sound.wake();
    if (now.lookX || now.lookY) view.look(now.lookX,now.lookY);
    if (now.fresh.has('closer')) view.zoomStep(1);
    if (now.fresh.has('farther')) view.zoomStep(-1);
    if (now.x || now.up || now.down || now.fresh.has('jump')) {
      route = null;
      view.follow();
    }
    if (score.open && !near && now.fresh.has('open')) return again();
    if (body.ground && !near && now.fresh.has('open')) {
      const who = Object.keys(people).find(name => beside(people[name].x,people[name].y,REACH));
      if (who) meet(who);
    }
    if (near && body.ground && (now.fresh.has('open') || now.fresh.has('up'))) return play(near);
    // Up is also a jump where there is nothing to climb and nothing to start.
    if (now.fresh.has('up')) climbUp = level.ladderAt(body.x,body.y,false) < 0 && body.vine < 0;
    if (!now.up) climbUp = false;
    const next = route ? followRoute() : {...now, up:now.up && !climbUp, jump:now.jump || climbUp};
    if (hunt?.done) hunt.over++;
    if (next) {
      // The clock waits while the courier thinks about the way, because that takes longer on a slow computer.
      if (hunt && !hunt.done) hunt.steps++;
      wish = next.x;
      step(level,body,next);
      ran += Math.abs(body.x-before.x);
      react();
      if (tumble && (body.vy > 1.6 || body.glide)) tumble = 0;
      idle = body.ground && !body.vx && !next.jump ? idle+1 : 0;
    }
    const was = near;
    near = body.ground && keys.find(name => beside(games[name].x,games[name].y,REACH)) || null;
    if (near && near !== was) sound.play('near');
    notice();
    talk.step(who => inView(people[who].box),beside(people.lobo.x,people.lobo.y,130,40));
    view.step(body);
    life.step(body,body.vine >= 0 ? {vine:body.vine, turn:body.turn, spin:body.spin} : null);
  }

  /* ---- The picture */
  function figure() {
    const {ground, vy, face} = body, flip = face < 0, plain = (name, up = 0) => ({name, flip, up});
    if (cheer && ground) return plain('cheer');
    if (body.ladder >= 0) return {name:Math.floor(body.y/9) % 2 ? 'climb0' : 'climb1', flip:false, up:0};
    if (body.vine >= 0) return plain(Math.abs(body.spin) < .012 ? 'hang' : body.spin*face > 0 ? 'hang-front' : 'hang-back');
    if (body.line >= 0) return plain('hang-back');
    if (body.swim) return plain('swim' + Math.floor(time/(body.vx || body.down ? 9 : 26)) % 2,2);
    if (body.glide) return plain(Math.abs(body.vx) > 1 ? 'hang-back' : 'hang');
    if (body.wall) return {name:'wall', flip:body.wall < 0, up:0};
    if (!ground && tumble) return plain('ball' + (flip ? 3-Math.floor(tumble/4) % 4 : Math.floor(tumble/4) % 4),3);
    if (!ground) return plain(vy < -1.4 ? 'jump' : vy < 1.2 ? 'top' : 'fall');
    if (skid) return {name:'skid', flip:body.vx < 0, up:0};
    if (Math.abs(body.vx) > .4) return plain('run' + Math.floor(ran/STRIDE) % 6);
    if (landed) return plain('land');
    if (talk.mouth === 'courier') return plain('talk');
    // A bored courier plays with a parcel.
    const bored = idle % 520;
    if (bored > 330 && !talk.busy) return {...plain('hold'), parcel:Math.abs(Math.sin((bored-330)/38*Math.PI))};
    return plain(idle % 170 > 162 ? 'blink' : Math.floor(idle/34) % 2 ? 'breath' : 'stand');
  }
  function paintCourier(context, x, y, between) {
    const {name, flip, up, parcel} = figure(), px = x+Math.round(home(before.x+(body.x-before.x)*between)), py = y+Math.round(homeY(before.y+(body.y-before.y)*between));
    const high = Math.max(-6,Math.min(6,Math.round(stretch*1.5))), wide = -Math.round(high*.7);
    if (body.glide) {
      const open = Math.min(0,body.glide-9);
      context.fillStyle = '#d0c098';
      for (let i=0; i<12+open; i++) for (const side of [-1,1]) context.fillRect(px+side*(1+Math.round(i*1.35)),py-24-i,1,1);
      sprite(context,'chute',px,py-32-open*1.2,false,open*3,open);
    }
    sprite(context,name,px,py-1-up,flip,wide,high);
    if (parcel !== undefined) sprite(context,'parcel',px+(flip ? -9 : 9),py-10-Math.round(parcel*15));
  }
  function paint(between) {
    const {context} = view, rider = body.vine >= 0 || body.line >= 0 ? body : null, size = [view.width,view.height];
    view.draw(between,(x,y) => {
      life.draw(context,x,y,size,talk.mouth,rider);
      paintCourier(context,x,y,between);
      life.front(context,x,y,size);
    },(x,y) => {
      if (talk.speaker) {
        const {head} = people[talk.speaker] || {}, blocks = [...labels.rects,...score.rects,corner].map(({x, y, w, h}) => ({x:view.toLength(x), y:view.toLength(y), w:view.toLength(w), h:view.toLength(h)}));
        talk.draw(context,view,head ? seenAt(...head) : seenAt(body.x,body.y-24),x,y,blocks);
      }
      if (shutter) {
        const part = Math.min(1,shutter.step/IRIS), [sx,sy] = seenAt(shutter.x,shutter.y), cx = x+sx, cy = y+sy;
        const far = Math.hypot(Math.max(cx,view.width-cx),Math.max(cy,view.height-cy)), radius = far*(1-part)**1.6;
        context.fillStyle = '#000000';
        for (let row=0; row<=view.height; row++) {
          const half = Math.sqrt(Math.max(0,radius*radius-(row-cy)**2));
          if (!half) context.fillRect(0,row,view.width+1,1);
          else {
            context.fillRect(0,row,Math.round(cx-half),1);
            context.fillRect(Math.round(cx+half),row,view.width+1,1);
          }
        }
      }
    });
    veil(!!shutter);
    score.show(hunt && {left:life.fruit.filter(item => !item.eaten).length, all:life.fruit.length, steps:hunt.steps, done:hunt.over > CHEER});
    labels.place(near,Math.abs(Math.sin(time*.09))*4,[corner,...score.rects]);
  }

  /* ---- The page */
  const veil = on => {
    things.classList.toggle('away',on);
    score.hide(on);
  };
  canvas.addEventListener('pointermove',event => {
    if (event.pointerType !== 'mouse') return;
    const thing = thingAt(event.clientX,event.clientY,'mouse');
    canvas.classList.toggle('link',!!(thing || fruitAt(event.clientX,event.clientY,'mouse')));
    labels.hover = thing;
  });
  addEventListener('keydown',event => {
    // The same key as in the website's player
    if (event.code !== 'KeyM' || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    toggleMute();
    sound.volume();
    machine.volume();
  });
  function resize() {
    view.resize();
    machine.resize();
    labels.resize();
    score.resize();
    const {left:x, top:y, width:w, height:h} = back.getBoundingClientRect();
    corner = {x, y, w, h};
  }
  addEventListener('resize',resize);
  // The browser can bring the page back from its history after Room 2.
  addEventListener('pageshow',event => {
    if (!event.persisted) return;
    body = createBody([games.room2.x,games.room2.y]);
    before = {...body};
    shutter = null;
    cheer = 0;
    view.jumpTo(body);
  });
  resize();
  view.jumpTo(body);

  setTimeout(() => talk.remark('arrive'),700);

  let last, rest = 0;
  requestAnimationFrame(function frame(time) {
    requestAnimationFrame(frame);
    const passed = Math.min(100,time-(last ?? time));
    last = time;
    if (playing) {
      veil(true);
      return;
    }
    rest += passed;
    while (rest >= STEP) {
      rest -= STEP;
      advance();
    }
    paint(rest/STEP);
  });
  // For the checks: where the courier is, without another way into the game
  window.treehouse = {get state() {
    const {x, y, vx, vy, ground, ladder, vine, line, swim, wall, glide} = body;
    return {x:home(x), y:homeY(y), far:[x,y], vx, vy, ground, ladder, vine, line, swim, wall, glide, pose:figure().name, near, playing, route:!!route, free:view.camera.free,
      zoom:view.zoom, width:view.width, height:view.height, labels:labels.rects, talk:talk.line,
      camera:[view.camera.x,view.camera.y], eaten:life.fruit.filter(item => item.eaten).length, bananas:life.fruit.filter(item => !item.eaten).map(({x, y}) => [x,y]), hunt:hunt && {...hunt}, score:score.rects[0], popup:score.open, balls:life.balls.map(({x,y}) => [x,y])};
  }, toPage:(x,y) => view.toPage(...seenAt(x,y)), level};
}

start().catch(error => {
  console.error(error);
  status.textContent = 'Could not load the treehouse.';
});
