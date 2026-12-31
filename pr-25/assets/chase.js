// The treehouse cast, using the original horizontal sprite strips.
(() => {
  const stage = document.querySelector('.chase');
  if (!stage || !window.matchMedia || !window.IntersectionObserver) return;
  const courier = stage.querySelector('.courier');
  const crab = stage.querySelector('.crab');
  const gopher = stage.querySelector('.gopher');
  const parcel = stage.querySelector('.parcel');
  const widths = new Map([[courier, 41], [crab, 18], [gopher, 14], [parcel, 20]]);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  // Time zero is the first stop. Each cue gives seconds, frame and optional
  // reaction. A negative frame faces back along the route.
  const scenes = [
    { // A gopher in the road. Now who's chasing whom?
      turn: true, go: 1.55, guest: [-.5, 2.45],
      courier: [[0, 34, '?'], [.3, 52], [.82, 0], [1, -34], [1.25, -52, '!'], [1.72, -48]],
      crab: [[1.05, 3]]
    },
    { // Special delivery. It has feet.
      parcel: true, go: 1.65,
      courier: [[0, 34], [.32, 52], [.88, 34, '?'], [1.25, 48, '!']],
      crab: [[.62, 0, 'snap'], [1.35, 3]]
    },
    { // The courier almost catches the lighthouse lamp.
      crabFirst: true, lamp: true, go: 1.05, delay: .95,
      courier: [[.48, 52], [1.28, 5, '?'], [1.76, 48]],
      crab: [[.68, 3]]
    },
    { // Checking the time gives the crab a chance to catch up.
      go: 1.95,
      courier: [[0, 16], [.23, 17], [.97, 0], [1.14, -34, '!'], [1.68, 0]],
      crab: [[.6, 3], [1.5, 0]]
    },
    { // The gopher waves and the courier cheers back.
      go: 2.28, guest: [-.15, 2.14],
      courier: [[0, 34], [.37, 50], [.72, 21], [.93, 22], [1.18, 23], [1.4, 24], [1.74, 25], [2, 34]],
      crab: [[.65, 0, 'wave'], [2, 0]]
    },
    { // The crab spots the gopher. The courier gets out of the way first.
      crabFirst: true, turn: true, lamp: true, go: 1.42, guest: [-.38, 2.18],
      courier: [[.5, 38, '?'], [.96, 0, '!'], [1.22, -34]],
      crab: [[0, 3], [.82, 0], [1.2, 3]]
    },
    { // Return to sender. This time the parcel chases them.
      parcel: true, crabFirst: true, turn: true, go: 1.26,
      courier: [[.5, 38, '?'], [.96, 0, '!'], [1.16, -34]],
      crab: [[0, 0, 'snap'], [.76, 3]]
    },
    { // A false alarm, a look both ways, then a dash back.
      turn: true, go: 1.96,
      courier: [[0, 54], [.22, 55], [.52, 56, '?'], [.88, 57], [1.14, 11], [1.45, 12], [1.7, -48, '!']],
      crab: [[.72, 3], [1.06, 0], [1.78, 3]]
    }
  ];

  const gap = 26;
  let scene, time, speed, half, lag, stop, edge, start, crossing;
  let tempo = 1, target = 0;
  let direction = 1, played = 0;
  const remaining = [];

  function nextScene() {
    // At the turn the leader stands nearest the edge. Keep both positions
    // for the next scene, even when the new leader has to pass the other.
    const crabOutside = scene && !!scene.crabFirst !== !!scene.turn;
    if (scene && !scene.turn) direction *= -1;
    if (!remaining.length) remaining.push(...scenes);
    // Introduce both guests, then play every remaining encounter once.
    const first = !scene;
    let index = played < 2 ? 0 : Math.floor(Math.random() * remaining.length);
    played++;
    if (remaining[index] === scene) index = (index + 1) % remaining.length;
    scene = remaining.splice(index, 1)[0];
    crossing = !first && crabOutside === !!scene.crabFirst;
    crab.classList.toggle('lit', !!scene.lamp);
    target = first ? .16 : Math.random() * .68 - .34;
    tempo = first ? 1 : .86 + Math.random() * .26;
    layout();
    time = first ? Math.max(start, -1.65, -half / speed * .5) : start;
  }

  function pose(actor, x, frame, sign) {
    actor.style.setProperty('--x', Math.round(direction * (stop + x)) + 'em');
    actor.style.setProperty('--direction', direction * (frame < 0 ? -1 : 1));
    actor.style.backgroundPositionX = -Math.abs(frame) * widths.get(actor) + 'em';
    if (sign) actor.dataset.sign = sign;
    else actor.removeAttribute('data-sign');
  }

  // Sprint out of the stop, then settle back into a walk.
  function dash(seconds) {
    return seconds + .14 * (1 - Math.exp(-6 * seconds));
  }

  function cycle(phase, frames) {
    return Math.floor((phase - Math.floor(phase)) * frames);
  }

  function runner(actor, cues, first) {
    const arrive = first ? 0 : lag;
    const leaveFirst = scene.turn ? !first : first;
    const leave = scene.go + (leaveFirst ? 0 : scene.delay || lag);
    const end = first ? 0 : -gap;
    const exit = scene.turn ? -1 : 1;
    actor.classList.toggle('dashing', time > leave && time < leave + .32);
    if (time < arrive || time > leave) {
      const out = Math.max(0, time - leave);
      const distance = speed * (Math.min(0, time - arrive) + dash(out));
      const facing = out ? exit : 1;
      const x = end + distance * facing;
      const entry = -edge + (first !== crossing ? gap : 0);
      const finish = edge - (leaveFirst ? 0 : gap);
      if (!out && stop + x <= entry) {
        pose(actor, entry - stop, actor === courier ? 34 : 0);
        return false;
      }
      if (out && exit * (stop + x) >= finish) {
        pose(actor, exit * finish - stop, actor === courier ? -exit * 34 : 0);
        return true;
      }
      // Match the footfalls to distance travelled, including on narrow screens.
      const frame = actor === courier ? 40 + cycle(distance / 46, 8) : 1 + cycle(distance / 14, 2);
      pose(actor, x, facing * frame);
    } else {
      let frame = actor === courier ? 34 : 0, sign;
      for (const cue of cues) {
        if (time < cue[0]) break;
        [, frame, sign] = cue;
      }
      pose(actor, end, frame, sign);
    }
    return false;
  }

  function drawGopher() {
    const guest = scene.guest;
    gopher.hidden = !guest || time < guest[0] || time >= guest[1];
    if (!gopher.hidden) {
      const age = time - guest[0];
      const rise = Math.min(1, age / .24, (guest[1] - time) / .24);
      gopher.style.backgroundPositionY = Math.round(16 * (1 - rise)) + 'em';
      const frame = age < .5 ? 0 : age < .64 ? 1 : 3 + Math.floor((age - .64) * 6) % 7;
      pose(gopher, 25, frame);
    }
  }

  function drawParcel() {
    parcel.hidden = !scene.parcel;
    if (parcel.hidden) return true;
    const facing = scene.turn ? -1 : 1;
    const leave = scene.turn ? scene.go + lag + .28 : scene.go - .4;
    const run = Math.max(0, time - leave);
    const approach = scene.turn ? Math.min(time, 0) : 0;
    const x = gap + facing * speed * (approach + dash(run));
    parcel.classList.toggle('dashing', run > 0 && run < .32);
    let frame;
    if (approach || run) frame = 4 + cycle(time * 3.25, 4);
    else if (scene.turn) frame = time < .68 ? 3 : 8;
    else if (time < .42) frame = 0;
    else if (time < .56 || (time > .77 && time < .89)) frame = 1;
    else frame = time < 1.04 ? 2 : 3;
    pose(parcel, x, facing * frame);
    return run > 0 && facing * (stop + x) > half + 10;
  }

  function draw() {
    const courierReady = runner(courier, scene.courier, !scene.crabFirst);
    const crabReady = runner(crab, scene.crab, !!scene.crabFirst);
    drawGopher();
    const parcelGone = drawParcel();
    if (courierReady && crabReady && gopher.hidden && parcelGone) nextScene();
  }

  function layout() {
    speed = Math.min(168, 60 + half * .22) * tempo;
    lag = Math.min(.5, .25 + half / 1200);
    // Leave room for the widest pose, a second runner and a short run-up.
    edge = Math.floor(half) - Math.ceil(widths.get(courier) / 2) - 3;
    const range = edge - gap - 8;
    stop = Math.max((crossing ? gap : 0) - range, Math.min(range, half * target));
    start = -(edge + stop - (crossing ? 0 : gap)) / speed;
  }

  function resize() {
    half = stage.clientWidth / parseFloat(getComputedStyle(stage).fontSize) / 2;
    if (scene) {
      layout();
      time = Math.max(time, start);
      draw();
    }
  }

  let visible = false, animation, last;
  function tick(now) {
    if (now - last >= 1000 / 32) {
      time += Math.min(.08, (now - last) / 1000);
      last = now;
      draw();
    }
    animation = requestAnimationFrame(tick);
  }

  function update() {
    cancelAnimationFrame(animation);
    if (reduced.matches) {
      scene = null;
      direction = 1;
      played = 0;
      remaining.length = 0;
      for (const actor of widths.keys()) {
        actor.classList.remove('dashing');
        actor.removeAttribute('style');
        actor.removeAttribute('data-sign');
        actor.hidden = actor === parcel;
      }
      crab.classList.remove('lit');
    } else {
      // Set the opening pose before scrolling brings the floor into view.
      if (!scene) {
        nextScene();
        draw();
      }
      if (!visible || document.hidden) return;
      last = performance.now();
      animation = requestAnimationFrame(tick);
    }
  }

  resize();
  update();
  window.addEventListener('resize', resize);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(stage);
  document.addEventListener('visibilitychange', update);
  if (reduced.addEventListener) reduced.addEventListener('change', update);
  else reduced.addListener(update);
})();
