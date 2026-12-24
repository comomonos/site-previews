import { connectPlayer } from './player/player.js';

// Pages inlines the metadata. Only a raw local checkout needs directory discovery.
if (!document.querySelector('[data-game]')) {
  const {previewGames} = await import('/site-previews/pr-18/_tools/preview.js');
  await previewGames();
}

const experiments = document.querySelector('#experiments');
const mix = experiments.querySelector('#mix');
mix.hidden = false;
mix.addEventListener('click', () => {
  const machines = [...experiments.querySelectorAll('.machine')];
  const colors = machines.map(machine => getComputedStyle(machine).color);
  machines.forEach((machine, i) => {
    machine.style.color = colors[(i + 1) % colors.length];
  });
});

const library = new Map();
for (const card of document.querySelectorAll('.game[data-game]')) {
  const data = JSON.parse(card.dataset.game);
  if (!data.rom) continue;
  const id = card.dataset.slug;
  const base = '/site-previews/pr-18/games/' + id + '/';
  const type = {gb:'classic', gbc:'color', gba:'advance'}[data.rom.split('.').pop().toLowerCase()];
  const rom = base + data.rom;
  const instructions = base + (data.instructions || 'instructions.html');
  card.dataset.cartridge = id;
  card.href = '#play/' + id;
  card.setAttribute('aria-label','Play ' + data.title + (data.warning ? ' (' + data.warning + ')' : ''));
  library.set(id, {...data, slug:id, rom, instructions, type, card, artwork:card.querySelector('.cover')});
}

// A swipe that ends back over the same link must not start a game.
for (const card of document.querySelectorAll('.game')) {
  let start, dragged;
  card.addEventListener('pointerdown', event => {
    if (!event.isPrimary) return;
    start = event;
    dragged = false;
  });
  card.addEventListener('pointermove', event => {
    if (start?.pointerId !== event.pointerId || !event.buttons) return;
    if (Math.hypot(event.clientX-start.clientX, event.clientY-start.clientY) >= 10) dragged = true;
  });
  // Mobile browsers can suppress the first synthesized click after a swipe.
  // Only launch an in-page cartridge for a short, stationary touch.
  card.addEventListener('pointerup', event => {
    if (event.pointerId !== start?.pointerId) return;
    if (card.hasAttribute('data-cartridge') && event.pointerType === 'touch' && !dragged &&
        event.timeStamp - start.timeStamp < 600 &&
        Math.hypot(event.clientX-start.clientX,event.clientY-start.clientY) < 10) card.click();
    start = null;
  });
  card.addEventListener('pointercancel', () => { start = null; });
  card.addEventListener('click', event => {
    if (dragged && event.detail) event.preventDefault();
  });
}
connectPlayer(library);
