/* Finds a way through the level by playing it. Each try runs the real moves of body.js, so the courier can follow the
   result press by press, including the release of a swing or a change of direction in midair. */
import { step } from './body.js';

const LONGEST = 420;     // steps of one move. The long lines need that many.
const HURRY = 1.05;   // Trust the distance through open cells to find a good route quickly.
const NONE = {x:0, up:false, down:false, jump:false, dash:false, pass:true};

const inputs = {
  walk: x => ({...NONE, x}), up: {...NONE, up:true}, down: {...NONE, down:true}
};

const rests = body => body.ground || body.ladder >= 0 || body.swim;

/* What to press until the courier is at rest and can think of a way, or null. steps: how long it has waited. A cap throws
   it up again and again, and some falls go round the world, so after a while it moves aside. */
export function calm(body, steps) {
  if (body.vine >= 0) return {...NONE, down:true, jump:!body.jump};
  return rests(body) ? null : steps > 90 ? inputs.walk(-1) : NONE;
}

/* A double jump. Hold the second press for a long glide to a banana. */
const double = (x, after, glide) => Object.assign((body,i) => i > 3 && rests(body) || i && body.ground ? null :
  {...NONE, x, jump:i < after-1 || i >= after && (glide || i < after+20)},{style:1});

// Each trip favours a different way of covering open ground. A preference is worth
// just a few frames. Keep the same set of choices for tight landings and tunnels.
function shortcuts(level, body, goal) {
  const dx = level.away(body.x,goal.x), dy = level.awayY(body.y,goal.y);
  const list = [], add = (style, move) => list.push(Object.assign(move,{style}));
  const toward = Math.sign(dx) || body.face, style = goal.style ?? 0;
  const run = [26,19,32][style];
  for (const x of [toward,-toward]) {
    // Keep running over roofs and rails. A held dash also skips water and swings from rings.
    add(0,(b,i) => i >= run && rests(b) ? null : {...NONE, x, dash:i !== run-1});
    // Jump out of a dash or a landing roll. Catch a vine on this arc and sling off it.
    add(2,(b,i) => {
      const takeoff = body.roll ? 0 : style === 2 ? 7 : 4;
      if (i > takeoff && rests(b)) return null;
      if (b.vine >= 0) return {...NONE, x, dash:!b.dashHeld};
      const lift = b.vy > 0 && level.springs.some(s => s.y > b.y && s.y-b.y < 17 && Math.abs(level.away(b.x,s.x)) <= s.half);
      return {...NONE, x, pass:false, dash:!i && !body.roll, jump:i >= takeoff && i < takeoff+19 || lift};
    });
    if (x !== toward && rests(body)) continue;
    // Gain height, then turn the arc toward the landing. Re-aim in the air as needed.
    const high = Math.max(0,-dy), rises = Math.min(5,Math.max(1,Math.ceil(high/85)));
    for (const across of Math.abs(dx) < 70 ? [0,x] : [x]) add(1,(b,i) => {
      if (i && rests(b)) return null;
      const left = level.away(b.x,goal.x), steer = Math.abs(left-b.vx*5) < 8 ? 0 : Math.sign(left-b.vx*5);
      const beat = Math.floor(i/14);
      if (beat < rises) {
        const jump = style === 2 ? beat%2 === 0 : style === 0 && beat%3 === 1;
        return {...NONE, x:i < 9 ? across : steer, aim:-1, jump, dash:!jump && i%14 === 0};
      }
      if (style === 1 && i === rises*14 && b.vy < 0 && Math.abs(left) > 200) return {...NONE, x:steer, jump:true};
      return {...NONE, x:steer, dash:i === rises*14+(style === 1 ? 6 : 0) && Math.abs(left) > 95};
    });
    if (dy > 32 || !rests(body)) add(2,(b,i) => {
      if (!i && body.ground) return inputs.down;
      if (i && rests(b)) return null;
      return {...NONE, x, aim:1, dash:i === (body.ground ? 1 : 0), down:true};
    });
  }
  return list;
}

/* A move returns the input for each step, or null when it ends. air: the goal hangs in the air or in the water, so the
   courier also jumps off a rope, opens the parachute and dives. */
function moves(level, body, goal) {
  const list = shortcuts(level,body,goal), {air} = goal;
  if (!body.swim && rests(body)) for (const x of [1,-1]) {
    list.push(double(x,24,false));
    if (air) for (const after of [2,24]) list.push(double(x,after,true));
  }
  if (air && body.swim) for (const x of [0,1,-1]) list.push((after,i) => i < 24 && after.swim ? {...NONE, x, down:true} : null);
  // A short way on a ladder or a rope, to jump off there
  if (air) for (const [input,down] of [[inputs.up,false],[inputs.down,true]]) {
    if (body.ladder >= 0 || level.ladderAt(body.x,body.y,down) >= 0) list.push((after,i) => i < 12 && (!i || after.ladder >= 0) ? input : null);
  }
  if (body.ladder >= 0) {
    list.push(after => after.ladder >= 0 ? inputs.up : null,after => after.ladder >= 0 ? inputs.down : null);
    return list;
  }
  if (!rests(body)) return list.concat([0,1,-1].map(x => after => rests(after) ? null : inputs.walk(x)));
  const jump = (x, hold, steer) => Object.assign((after,i) => i > 3 && rests(after) || i && after.ground ? null :
    {...NONE, x:i < steer ? x : 0, jump:!i || i < hold && after.vy < 0 && after.line < 0},{style:1});
  for (const x of [1,-1]) {
    if (body.swim) list.push((after,i) => i < 14 && !after.ground ? inputs.walk(x) : null);
    else {
      list.push(Object.assign((after,i) => i < 10 || !rests(after) ? {...NONE, x, dash:!i} : null,{style:0}));
      list.push((after,i) => i < 6 || !rests(after) ? inputs.walk(x) : null);
      list.push((after,i) => i < 6 && after.ground ? inputs.walk(x) : rests(after) ? null : NONE);
    }
    for (const hold of [3,32]) for (const steer of [LONGEST,30,17]) list.push(jump(x,hold,steer));
  }
  list.push(jump(0,32,0));
  if (level.ladderAt(body.x,body.y,false) >= 0) list.push((after,i) => !i || after.ladder >= 0 ? inputs.up : null);
  if (body.swim) return list;
  if (level.ladderAt(body.x,body.y,true) >= 0) list.push((after,i) => !i || after.ladder >= 0 ? inputs.down : null);
  else list.push((after,i) => !i ? inputs.down : rests(after) ? null : NONE);
  return list;
}

function createQueue() {
  const heap = [];
  return {
    push(item) {
      let i = heap.push(item)-1;
      while (i) {
        const parent = i-1 >> 1;
        if (heap[parent].rank <= item.rank) break;
        heap[i] = heap[parent];
        i = parent;
      }
      heap[i] = item;
    },
    pop() {
      const top = heap[0], last = heap.pop();
      if (!heap.length) return top;
      let i = 0;
      for (;;) {
        let child = i*2+1;
        if (child >= heap.length) break;
        if (child+1 < heap.length && heap[child+1].rank < heap[child].rank) child++;
        if (heap[child].rank >= last.rank) break;
        heap[i] = heap[child];
        i = child;
      }
      heap[i] = last;
      return top;
    },
    get size() { return heap.length; }
  };
}

// On a long trip we only need one way to reach each stretch of floor. Keep
// finer positions and approach directions near a landing, shaft or ladder.
function key(level, body, remaining) {
  const x = level.home(body.x), y = level.homeY(body.y);
  if (remaining > 40 && body.ladder < 0 && level.ladderAt(x,y,true) < 0 && level.ladderAt(x,y,false) < 0) {
    return -1-(Math.floor(x/24)*300+Math.floor(y/8))*2-Number(body.ground);
  }
  return (Math.floor(x/5)*300+Math.floor(y/4))*6+(Math.sign(Math.round(body.vx/1.5))+1)*2+(body.ladder >= 0);
}

/* A rough map: how many steps it is from each cell of 8 pixels to the goal, through the open air. It knows the walls, so the
   search does not dig for a tunnel right below it. */
const CELL = 8;
const plans = new WeakMap();
function openCells(level) {
  const across = level.width/CELL, down = Math.floor(level.height/CELL), open = new Uint8Array(across*down);
  for (let i=0; i<open.length; i++) {
    const x = i%across*CELL, y = Math.floor(i/across)*CELL;
    open[i] = +(!level.wall(x+2,y+2) || !level.wall(x+5,y+2));
  }
  return {across, down, open};
}
function createMap(level, goal) {
  if (!plans.has(level)) plans.set(level,openCells(level));
  const {across, down, open} = plans.get(level), steps = new Uint16Array(open.length).fill(65535);
  const cell = (x, y) => Math.floor(level.homeY(y)/CELL)*across + Math.floor(level.home(x)/CELL);
  const first = cell(goal.x,goal.y-10), queue = new Uint32Array(open.length);
  steps[first] = 0;
  queue[0] = first;
  for (let at=0, end=1; at<end; at++) {
    const i = queue[at], x = i%across, row = i-x;
    for (const next of [row+(x+1)%across,row+(x+across-1)%across,(i+across)%open.length,(i-across+open.length)%open.length]) {
      if (!open[next] || steps[next] !== 65535) continue;
      steps[next] = steps[i]+2;
      queue[end++] = next;
    }
  }
  return (x, y) => steps[cell(x,y-10)];
}

/* goal: x, y and near(body), which tells if a body is there. With air it counts at any moment, and not only where the
   courier can stay. Yields now and then, so the search can spread over several
   frames. Returns {inputs, arrived}: one input per step, to the goal or to the nearest place it can reach. */
export function* findRoute(level, start, goal) {
  const map = createMap(level,goal), far = body => Math.min(4000,map(body.x,body.y));
  const queue = createQueue(), seen = new Map();
  const first = {body:{...start}, cost:0, rank:0, from:null, inputs:[]};
  let best = first, nearest = Infinity;
  queue.push(first);
  for (let tries = 1; queue.size; tries++) {
    const node = queue.pop();
    if (node.closed) continue;
    node.closed = true;
    const {body} = node, settled = rests(body);
    const distance = Math.hypot(level.away(body.x,goal.x),level.awayY(body.y,goal.y)*1.5);
    if (settled && distance < nearest) {
      nearest = distance;
      best = node;
    }
    if (goal.air && goal.near(body)) {
      best = node;
      break;
    }
    // Let go a few steps early. Landing at a dash still carries the courier past a small target.
    if (!goal.air && body.ground && distance < 40 && !body.dash) {
      const stopped = {...body}, inputs = [];
      while (stopped.ground && stopped.vx && inputs.length < 20) {
        step(level,stopped,NONE);
        inputs.push(NONE);
      }
      if (goal.near(stopped) && !stopped.vx) {
        best = {body:stopped, from:node, inputs};
        break;
      }
    }
    for (const move of moves(level,body,goal)) {
      const after = {...body}, held = [];
      let input, i = 0, done = false;
      while (i < LONGEST && (input = move(after,i))) {
        step(level,after,input);
        held.push(input);
        i++;
        if (goal.air && goal.near(after)) {
          done = true;
          break;
        }
      }
      if (done) {
        queue.push({body:after, rank:node.cost+held.length, from:node, inputs:held});
        continue;
      }
      if (!held.length || !rests(after)) continue;
      if (after.ladder >= 0 && i >= LONGEST) continue;
      const style = goal.style ?? 0;
      const penalty = move.style == null || move.style === style ? 0 : Math.min(5,held.length*.15);
      const cost = node.cost + held.length + penalty, remaining = far(after), id = key(level,after,remaining), old = seen.get(id);
      if (old && (old.cost <= cost || old.closed)) continue;
      if (old) old.closed = true;
      const next = {body:after, cost, rank:cost + remaining*HURRY, from:node, inputs:held};
      seen.set(id,next);
      queue.push(next);
    }
    if (tries % 4 === 0) yield;
  }
  const parts = [], arrived = goal.near(best.body);
  for (let node = best; node; node = node.from) parts.unshift(node.inputs);
  return {inputs:parts.flat(), arrived};
}
