/* How the courier moves. One step is 1/60 second. It reads only its arguments, so the route finder can try moves with it
   and get exactly what the player would get. The world is a loop: x and y go on for ever, and level.js brings them back. */
const HALF = 5, TALL = 20, FEET = 4;
const RUN = 2.7, START = .3, TURN = .62, STOP = .38;    // on the ground
const STEER = .27, BRAKE = .17;                         // in the air
const KEEP = .035, DRIFT = .06;                         // Speed from a swing or a slide stays for a while.
const JUMP = 5.05, UP = .205, FALL = .31, FLOAT = .5;   // The top of a jump is slower while the button is down.
const FASTEST = 6.2, CUT = .45;
const CLIMB = 1.75, SLIDE = 3.4;
const COYOTE = 7, EARLY = 9;    // A jump still counts this many steps after an edge and before the landing.
const RISE = 4;                 // Steps in the ground up to this high need no jump.
const LEDGE = 8;                // Missing a ledge by this much still lands on it.
const GRIP = 1.45;              // down a wall
const CHUTE = .85, PUFF = 2.7;  // the parachute in the bag, and the lift when it opens
const SWIM = 1.9, FLOATS = 14;  // The water carries the courier with the feet this deep.
const HANDS = 19;               // above the feet, on a vine and a line

export function createBody([x, y]) {
  return {x, y, vx:0, vy:0, face:1, ground:true, ladder:-1, vine:-1, line:-1, swim:false, wall:0, glide:0,
    late:0, early:0, grip:0, side:0, push:0, loose:0, jump:false, down:false, rising:false, puffed:false,
    top:0, rope:0, turn:0, spin:0, pace:0, sprung:-1};
}
const between = (value, least, most) => Math.max(least,Math.min(most,value));

function blocked(level, x, y) {
  x = Math.floor(x);
  y = Math.floor(y);
  // The feet are narrower than the body, so a pebble beside them stops nobody.
  if (level.wall(x,y-1)) return true;
  for (const column of [x-HALF,x,x+HALF-1]) {
    for (const row of [y-RISE-1,y-10,y-15,y-TALL]) if (level.wall(column,row)) return true;
  }
  return false;
}
function stands(level, x, y) {
  x = Math.floor(x);
  y = Math.floor(y);
  for (let column=x-FEET; column<x+FEET; column++) if (level.holds(column,y)) return true;
  return false;
}
/* How far down the feet are through a floor, or 0 on solid ground. A sloping floor is thicker under the feet. */
function through(level, x, y) {
  x = Math.floor(x);
  for (let down=0; down<14; down++) {
    for (let column=x-FEET; column<x+FEET; column++) if (level.wall(column,y+down)) return 0;
    if (!stands(level,x,y+down)) return down;
  }
  return 0;
}
/* A wall beside the body, tall enough to hold on to */
const beside = (level, body, side) => [8,13,18].every(row => level.wall(Math.floor(body.x)+(side < 0 ? -HALF-1 : HALF),Math.floor(body.y)-row));

function walk(level, body) {
  for (let left = Math.abs(body.vx); left > 0; left -= 1) {
    const x = body.x + Math.sign(body.vx) * Math.min(1,left);
    if (Math.floor(x) === Math.floor(body.x) || !blocked(level,x,body.y)) {
      body.x = x;
      continue;
    }
    const highest = body.ground ? RISE : body.vy > -2 ? LEDGE : 0;
    let up = 1;
    while (up <= highest && blocked(level,x,body.y-up)) up++;
    if (up > highest) {
      body.vx = 0;
      return;
    }
    body.x = x;
    body.y -= up;
  }
}

/* Up or down by the speed, to the first thing in the way */
function move(level, body) {
  for (let left = Math.abs(body.vy); left > 0; left -= 1) {
    const y = body.y + Math.sign(body.vy) * Math.min(1,left);
    if (Math.floor(y) === Math.floor(body.y)) {
      body.y = y;
      continue;
    }
    if (body.vy > 0) {
      const spring = level.springAt(body.x,Math.floor(y));
      if (spring >= 0) return bounce(level,body,spring);
      if (stands(level,body.x,Math.floor(y))) {
        body.y = Math.floor(y);
        body.vy = 0;
        body.ground = true;
        return;
      }
    }
    if (blocked(level,body.x,y)) {
      // Slip around a corner instead of stopping at it.
      const side = [1,-1,2,-2,3,-3,4,-4,5,-5,6,-6].find(shift => !blocked(level,body.x+shift,y));
      if (!side) {
        body.vy = 0;
        return;
      }
      body.x += side;
    }
    body.y = y;
  }
}

/* A cap, the hammock, or the cannon, which also has a direction. A held button gives more. */
function bounce(level, body, index) {
  const {x, y, vx, vy, more = 1.15} = level.springs[index];
  body.y = y-1;
  body.vy = -vy * (body.jump ? more : 1);
  if (vx) {
    body.x += level.away(body.x,x);
    body.vx = vx;
    body.push = 34;
    body.loose = 90;    // A shot does not end at a vine or a line.
    body.face = Math.sign(vx);
  }
  Object.assign(body,{sprung:index, rising:false, puffed:false, glide:0, early:0, late:0});
}

function climb(level, body, input) {
  // A ladder can go over the end of the loop.
  const ladder = level.ladders[body.ladder], turn = level.along(ladder,body.y)-body.y;
  body.y += turn;
  climbOn(level,body,input,ladder);
  body.y -= turn;
}
function climbOn(level, body, input, ladder) {
  body.x += between(level.away(body.x,ladder.x),-2,2);
  body.vx = body.vy = 0;
  if (body.early) {
    body.ladder = -1;
    body.early = 0;
    if (!input.down) {
      body.vx = input.x * RUN;
      body.vy = -JUMP * .85;
      body.rising = true;
    }
    return;
  }
  if (input.up) {
    body.y -= CLIMB;
    if (body.y <= ladder.top) {
      body.y = ladder.top;
      body.ladder = -1;
      body.ground = true;
    }
    return;
  }
  const y = Math.floor(body.y), land = row => {
    body.y = row;
    body.ladder = -1;
    body.ground = true;
  };
  if (input.down) {
    body.y += SLIDE;
    for (let row=y+1; row<=body.y; row++) if (stands(level,body.x,row) && (row >= ladder.bottom-3 || level.wall(Math.floor(body.x),row))) return land(row);
    if (body.y > ladder.bottom+8) body.ladder = -1;
  } else if (input.x) {
    // Step off only where there is ground, so a slip of the thumb is not a fall.
    for (let row=y; row<=y+RISE; row++) if (stands(level,body.x,row)) return land(row);
  }
}

/* A vine is a pendulum: the arrows push, up and down climb, and the jump keeps the speed of the swing. */
function swing(level, body, input, press) {
  const vine = level.vines[body.vine];
  if (press) {
    const speed = body.spin * body.rope;
    body.vx = Math.cos(body.turn) * speed * 1.12 + input.x * .5;
    body.vy = Math.min(1,-Math.sin(body.turn) * speed) - (input.down ? 0 : 3.5);
    Object.assign(body,{vine:-1, loose:20, rising:!input.down, early:0, puffed:false});
    return;
  }
  body.spin += -.24/body.rope * Math.sin(body.turn) * 1.15 + input.x * .0011 * (Math.abs(body.turn) < 1 ? 1 : 0);
  body.spin *= .994;
  body.turn = between(body.turn+body.spin,-1.3,1.3);
  if (Math.abs(body.turn) === 1.3) body.spin = 0;
  if (input.up) body.rope = Math.max(22,body.rope-1.2);
  if (input.down) body.rope = Math.min(vine.length,body.rope+1.8);
  body.x = body.top + Math.sin(body.turn) * body.rope;
  body.y = vine.y + Math.cos(body.turn) * body.rope + HANDS;
  body.vx = body.vy = 0;
}
function catchVine(level, body) {
  const index = level.vines.findIndex(vine => Math.abs(level.away(body.x,vine.x)) < 9 &&
    body.y-HANDS > vine.y+16 && body.y-HANDS < vine.y+vine.length+4);
  if (index < 0) return false;
  const vine = level.vines[index], top = body.x+level.away(body.x,vine.x), rope = Math.min(vine.length,body.y-HANDS-vine.y);
  Object.assign(body,{vine:index, top, rope, turn:Math.asin(between((body.x-top)/rope,-.9,.9)), spin:between(body.vx,-5,5)/rope,
    glide:0, wall:0, early:0, rising:false, puffed:false});
  return true;
}

/* A line carries the courier down and lets go at its end. */
function ride(level, body, input, press) {
  const line = level.lines[body.line], way = Math.sign(line.x1-line.x0), slope = (line.y1-line.y0)/Math.abs(line.x1-line.x0);
  body.pace = Math.min(6.6,body.pace+.05+slope*.16);
  const along = level.onLine(line,body.x)+body.pace;
  const leave = (vy, pace) => Object.assign(body,{line:-1, loose:14, vx:way*pace, vy, push:5, early:0, puffed:false, rising:vy < -4});
  body.face = way;
  if (press) return leave(-JUMP*.9,body.pace);
  if (input.down) return leave(0,body.pace*.6);
  if (along >= Math.abs(line.x1-line.x0)-4) return leave(-2.4,line.soft ? .8 : Math.min(body.pace,4.2));
  body.x += way*body.pace;
  body.y = line.y0+along*slope+HANDS;
}
function catchLine(level, body) {
  const hands = body.y-HANDS;
  const index = level.lines.findIndex(line => {
    const long = Math.abs(line.x1-line.x0), along = level.onLine(line,body.x), y = line.y0+along/long*(line.y1-line.y0);
    return along >= 0 && along < long-50 && hands > y-4 && hands < y+Math.max(5,body.vy+2);
  });
  if (index < 0) return false;
  Object.assign(body,{line:index, pace:Math.max(1.6,Math.abs(body.vx)), glide:0, wall:0, early:0, rising:false, puffed:false, vy:0});
  return true;
}

function swim(level, body, input, press, surface) {
  const deep = body.y-surface-FLOATS;
  body.vx += between(input.x*SWIM-body.vx,-.17,.17);
  body.vy = (body.vy + (input.down ? .2 : deep > 0 ? -Math.min(.24,.06+deep*.03) : .12)) * .93;
  if (press) {
    body.vy = deep < 12 ? -JUMP*.97 : -3.4;
    body.rising = deep < 12;
    body.early = 0;
  }
  Object.assign(body,{swim:true, ground:false, late:0, glide:0, wall:0, puffed:false});
  walk(level,body);
  if (body.vy > 0 && stands(level,body.x,body.y)) {
    // On the bottom
    body.y = Math.floor(body.y);
    body.vy = 0;
  }
  move(level,body);
  body.ground = false;
}

/* One step. input: x is -1, 0 or 1; up, down and jump are true while held. pass: leave the vines alone. */
export function step(level, body, input) {
  const turn = Math.floor(body.y/level.height)*level.height;
  body.y -= turn;
  advance(level,body,input);
  body.y += turn;
}
function advance(level, body, input) {
  const press = input.jump && !body.jump;
  body.early = press ? EARLY : Math.max(0,body.early-1);
  body.jump = input.jump;
  const dropped = input.down && !body.down;
  body.down = input.down;
  body.sprung = -1;
  if (body.loose) body.loose--;
  if (body.push) body.push--;
  if (input.x && !body.push && body.line < 0) body.face = input.x;
  if (body.vine >= 0) return swing(level,body,input,press);
  if (body.line >= 0) return ride(level,body,input,press);

  if (body.ladder < 0 && (input.up || dropped)) {
    const ladder = level.ladderAt(body.x,body.y,!input.up);
    if (ladder >= 0 && (input.up || body.ground) && !(input.up && body.vy < -2)) {
      if (!input.up) body.y += 3;
      Object.assign(body,{ladder, ground:false, late:0, rising:false, glide:0, wall:0, puffed:false, swim:false});
    }
  }
  if (body.ladder >= 0) return climb(level,body,input);

  const surface = level.water(body.x,body.y);
  if (surface !== null && body.y > surface+8 && !(body.vy < -1 && body.y < surface+FLOATS+8)) return swim(level,body,input,press,surface);
  body.swim = false;

  // Along the ground and through the air
  const wish = body.push ? 0 : input.x, target = wish*RUN, faster = wish && Math.sign(body.vx) === wish && Math.abs(body.vx) > RUN;
  const change = body.push ? 0 : faster ? (body.ground ? .09 : KEEP) : body.ground ?
    (!wish ? STOP : body.vx*wish < 0 ? TURN : START) : wish ? STEER : Math.abs(body.vx) > RUN ? DRIFT : BRAKE;
  body.vx += between(target-body.vx,-change,change);
  body.late = body.ground ? COYOTE : Math.max(0,body.late-1);
  if (body.ground) body.puffed = false;

  const down = dropped && body.ground ? through(level,body.x,body.y) : 0;
  if (down) {
    body.y += down;
    body.ground = false;
    body.late = 0;
    body.vy = 1;
  } else if (body.early && body.late) {
    body.vy = -JUMP;
    body.ground = false;
    body.rising = true;
    body.early = body.late = 0;
  } else if (body.early && body.grip) {
    // Away from the wall
    Object.assign(body,{vx:-body.side*3.15, vy:-JUMP*.97, face:-body.side, push:9, rising:true, early:0, grip:0, puffed:false, glide:0});
  } else if (press && !body.ground && !(body.vy > 0 && level.below(body.x,body.y,18) !== null)) {
    body.glide = 1;
    if (!body.puffed) body.vy = Math.min(body.vy,-PUFF);
    body.puffed = true;
    body.rising = false;
    body.early = 0;
  }
  if (body.rising && body.vy < 0 && !input.jump) body.vy *= CUT;
  if (body.vy >= 0 || !input.jump) body.rising = false;
  if (body.glide) body.glide = input.jump ? body.glide+1 : 0;

  walk(level,body);
  if (!body.ground) {
    const pull = level.pull(body.x,body.y), slow = input.jump && Math.abs(body.vy) < 1.1 ? FLOAT : 1;
    body.vy += (body.vy < 0 ? UP : FALL) * pull * slow;
    let most = input.down ? FASTEST*1.35 : FASTEST;
    if (body.glide && body.vy > 0) most = CHUTE;
    const side = input.x && beside(level,body,input.x) ? input.x : 0;
    body.wall = body.vy > 0 && !body.glide ? side : 0;
    if (side) {
      body.side = side;
      body.grip = 7;
    } else if (body.grip) body.grip--;
    if (body.wall && !input.down) most = GRIP;
    body.vy = Math.min(body.vy,most);
    move(level,body);
    if (body.ground || body.sprung >= 0) Object.assign(body,{wall:0, grip:0, glide:0});
    else if (!body.loose && (catchLine(level,body) || !input.pass && catchVine(level,body))) return;
    return;
  }
  body.wall = body.grip = body.glide = 0;
  for (let y=body.y-RISE; y<=body.y+RISE; y++) {
    if (!stands(level,body.x,y) || blocked(level,body.x,y)) continue;
    body.y = y;
    return;
  }
  body.ground = false;
  body.vy = 0;
}
