// Leave the static, fully assembled scene in place without motion support.
(() => {
  const scene = document.querySelector('.panorama');
  if (!scene || !window.matchMedia) return;

  const hero = scene.parentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const layers = hero.querySelectorAll('[data-depth]');   // the balloon moves with the courier who says it
  // Travel in source pixels from the skyline to the foreground.
  const travel = [0, 7, 2, -5];
  let x = 0, y = 0, targetX = 0, targetY = 0, frame = 0;

  function update() {
    if (!frame && !reduced.matches) frame = requestAnimationFrame(draw);
  }

  function draw() {
    frame = 0;
    const rect = hero.getBoundingClientRect();
    if (rect.bottom <= 0) return;
    const scroll = Math.max(0, Math.min(1, window.scrollY / rect.height));
    const unit = scene.offsetWidth / 480;
    x += (targetX - x) * .18;
    y += (targetY - y) * .18;

    // Keep text still and snap translations to whole CSS pixels.
    // Each plane has eight pixels of bleed, including pointer travel.
    for (const layer of layers) {
      const depth = Number(layer.dataset.depth);
      const dx = Math.round(-x * depth * 2 * unit);
      const dy = Math.round((travel[depth] * scroll - y * depth) * unit);
      layer.style.transform = `translate(${dx}px, ${dy}px)`;
    }
    if (Math.abs(x - targetX) + Math.abs(y - targetY) > .005) update();
  }

  function reset() {
    targetX = targetY = 0;
    update();
  }

  hero.addEventListener('pointermove', event => {
    if (reduced.matches || event.pointerType !== 'mouse') return;
    const rect = hero.getBoundingClientRect();
    targetX = 2 * (event.clientX - rect.left) / rect.width - 1;
    targetY = 2 * (event.clientY - rect.top) / rect.height - 1;
    update();
  });
  hero.addEventListener('pointerleave', reset);
  window.addEventListener('resize', reset);
  window.addEventListener('scroll', update, {passive: true});
  function motionChanged() {
    cancelAnimationFrame(frame);
    frame = x = y = 0;
    for (const layer of layers) layer.style.transform = '';
    reset();
  }
  if (reduced.addEventListener) reduced.addEventListener('change', motionChanged);
  else reduced.addListener(motionChanged);
  update();
})();
