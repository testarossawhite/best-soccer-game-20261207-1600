// Golden Hour Derby — game loop, states, autoplay, screenshot hooks.
// One job: own the frame loop and the URL modes (?autoplay=1, ?shot=N).
// It wires input + world + render + audio together and nothing else.

import { VIEW } from './config.js';
import { createWorld, startMatch, updateWorld } from './world.js';
import { render } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const autoplay = params.get('autoplay') === '1';
const shot = params.get('shot');

const canvas = document.getElementById('game');
canvas.width = VIEW.W;
canvas.height = VIEW.H;
const ctx = canvas.getContext('2d');

const world = createWorld(seed);
const input = createInput(canvas);
const audio = createAudio();

let last = performance.now();
let raf = 0;
let finished = false;

function drainEvents() {
  for (const e of world.events) {
    if (e === 'kick') audio.kick(1);
    else if (e === 'whistle') audio.whistle(false);
    else if (e === 'cheer') audio.cheer();
    else if (e === 'goal') audio.whistle(false);
  }
  world.events.length = 0;
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const snap = input.poll();
  if (world.phase === 'title' && (snap.pass || snap.shoot)) {
    audio.unlock();
    startMatch(world);
  } else if (world.phase === 'fulltime' && snap.pass) {
    startMatch(world);
  }
  // Autoplay: AI plays both sides and the match clock runs 6x, so the
  // headless playthrough reaches full time in about 20 seconds.
  const steps = autoplay ? 6 : 1;
  for (let i = 0; i < steps; i++) updateWorld(world, snap, dt, autoplay);
  drainEvents();
  render(ctx, world, snap);
  if (autoplay && world.phase === 'fulltime' && !finished) {
    finished = true;
    const who = world.score.home > world.score.away ? 'Ember win'
      : world.score.away > world.score.home ? 'Tide win' : 'draw';
    document.title = `PLAYTEST OK: full time ${world.score.home}-${world.score.away} (${who})`;
  }
  if (!finished) raf = requestAnimationFrame(frame);
}

// Screenshot scenes (?shot=N) render one staged frame and stop — no
// loop, no clock, so the image is identical every time it is taken.
if (shot) {
  stageShot(world, shot, seed);
  // Aim point off-canvas, so no crosshair artifact appears in the still.
  render(ctx, world, { aimX: -100, aimY: -100 });
  document.title = `SHOT ${shot}: ${world.phase} ${world.score.home}-${world.score.away}`;
} else {
  if (autoplay) {
    // Skip the title screen: straight into the match.
    startMatch(world);
  }
  canvas.addEventListener('mousedown', () => {
    if (world.phase === 'title') {
      audio.unlock();
      startMatch(world);
    }
  });
  raf = requestAnimationFrame(frame);
}
