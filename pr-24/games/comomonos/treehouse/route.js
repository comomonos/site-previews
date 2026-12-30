/* Finds a way through the level by playing it. Each try runs the real moves of body.js, so the courier can follow the
   result press by press: it runs, jumps, climbs, slides and bounces like a player would. It passes the vines, which move. */
import { step } from './body.js';

const LONGEST = 420;     // steps of one move. The long lines need that many.
const JUMP_COST = 14;    // Prefer walking where both work.
const HURRY = 1.25;   // Trust the straight distance a little more. Finds a good way much sooner than the best one.
const NONE = {x:0, up:false, down:false, jump:false, pass:true};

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

/* A jump, and a second press that opens the parachute after some steps */
const glide = (x, after) => Object.assign((body,i) => i > 3 && rests(body) || i && body.ground ? null :
  {...NONE, x, jump:i < after-1 || i >= after},{cost:JUMP_COST});

/* A move returns the input for each step, or null when it ends. air: the goal hangs in the air or in the water, so the
   courier also jumps off a rope, opens the parachute and dives. */
function moves(level, body, air) {
  const list = [];
  if (air && !body.swim && rests(body)) for (const x of [1,-1]) for (const after of [2,24]) list.push(glide(x,after));
  if (air && body.swim) for (const x of [0,1,-1]) list.push((after,i) => i < 24 && after.swim ? {...NONE, x, down:true} : null);
  // A short way on a ladder or a rope, to jump off there
  if (air) for (const [input,down] of [[inputs.up,false],[inputs.down,true]]) {
    if (body.ladder >= 0 || level.ladderAt(body.x,body.y,down) >= 0) list.push((after,i) => i < 12 && (!i || after.ladder >= 0) ? input : null);
  }
  if (body.ladder >= 0) {
    list.push(after => after.ladder >= 0 ? inputs.up : null,after => after.ladder >= 0 ? inputs.down : null);
    return list;
  }
  if (!rests(body)) return [0,1,-1].map(x => after => rests(after) ? null : inputs.walk(x));
  const jump = (x, hold, steer) => Object.assign((after,i) => i > 3 && rests(after) || i && after.ground ? null :
    {...NONE, x:i < steer ? x : 0, jump:!i || i < hold && after.vy < 0 && after.line < 0},{cost:JUMP_COST});
  for (const x of [1,-1]) {
    if (body.swim) list.push((after,i) => i < 14 && !after.ground ? inputs.walk(x) : null);
    else {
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

const key = (level, body) => (Math.floor(level.home(body.x)/5)*300 + Math.floor(level.homeY(body.y)/4))*6 + (Math.sign(Math.round(body.vx/1.5))+1)*2 + (body.ladder >= 0);

/* A rough map: how many steps it is from each cell of 8 pixels to the goal, through the open air. It knows the walls, so the
   search does not dig for a tunnel right below it. */
const CELL = 8, ASIDE = 3, UP = 3, DOWN = 2;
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
  const first = cell(goal.x,goal.y-10), rings = [[first],[],[],[]];
  steps[first] = 0;
  for (let far=0, empty=0; empty<4; far++) {
    const ring = rings[far&3];
    rings[far&3] = [];
    empty = ring.length ? 0 : empty+1;
    for (const i of ring) {
      if (steps[i] !== far) continue;
      const x = i%across, row = i-x;
      // The way goes from the neighbour to this cell.
      for (const [next,cost] of [[row+(x+1)%across,ASIDE],[row+(x+across-1)%across,ASIDE],[(i+across)%open.length,UP],[(i-across+open.length)%open.length,DOWN]]) {
        if (!open[next] || steps[next] <= far+cost) continue;
        steps[next] = far+cost;
        rings[(far+cost)&3].push(next);
      }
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
    if (goal.near(body)) {
      best = node;
      break;
    }
    for (const move of moves(level,body,goal.air)) {
      const after = {...body}, held = [];
      let input, i = 0, done = false;
      while (i < LONGEST && (input = move(after,i))) {
        step(level,after,input);
        held.push(input);
        i++;
        if ((goal.air || after.ladder >= 0) && goal.near(after)) { done = true; break; }
      }
      if (!held.length || !done && !rests(after)) continue;
      if (after.ladder >= 0 && !done && i >= LONGEST) continue;
      const cost = node.cost + held.length + (move.cost || 0), id = key(level,after), old = seen.get(id);
      if (old && old.cost <= cost) continue;
      if (old) old.closed = true;
      const next = {body:after, cost, rank:cost + far(after)*HURRY, from:node, inputs:held};
      seen.set(id,next);
      queue.push(next);
    }
    if (tries % 12 === 0) yield;
  }
  const parts = [], arrived = goal.near(best.body);
  for (let node = best; node; node = node.from) parts.unshift(node.inputs);
  return {inputs:parts.flat(), arrived};
}
