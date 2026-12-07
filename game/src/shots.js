// Golden Hour Derby — deterministic screenshot scenes.
// One job: stage one frozen match moment per ?shot=N, so the dossier
// screenshots are reproducible: same seed, same frame, every time.
//   shot=1 kickoff   — formations, 0–0, clock 0'
//   shot=2 play      — a pass in flight, ball trail, players spread
//   shot=3 goal      — ball in the net, GOAL! banner, crowd jumping
//   shot=4 fulltime  — final score + FULL TIME

import { PITCH, GOAL, MATCH } from './config.js';
import { CX, CY } from './world.js';

function setPlayer(world, team, role, x, y) {
  const p = world.players.find((q) => q.team === team && q.role === role);
  if (p) {
    p.x = x; p.y = y; p.vx = 0; p.vy = 0;
    p.faceX = team === 'home' ? 1 : -1;
    p.faceY = 0;
  }
  return p;
}

function spread(world) {
  // A believable mid-match spread: both teams pushed up their own half.
  const px = PITCH.x;
  const py = PITCH.y;
  const pw = PITCH.w;
  const ph = PITCH.h;
  const H = (team, role, fx, fy) => setPlayer(world, team, role, px + fx * pw, py + fy * ph);
  H('home', 'gk', 0.05, 0.5);
  H('home', 'dfL', 0.28, 0.26);
  H('home', 'dfR', 0.30, 0.74);
  H('home', 'mfL', 0.52, 0.22);
  H('home', 'mfR', 0.55, 0.62);
  H('home', 'fw', 0.68, 0.46);
  H('away', 'gk', 0.95, 0.5);
  H('away', 'dfL', 0.72, 0.3);
  H('away', 'dfR', 0.70, 0.72);
  H('away', 'mfL', 0.5, 0.3);
  H('away', 'mfR', 0.46, 0.7);
  H('away', 'fw', 0.34, 0.52);
}

export function stageShot(world, shot, seed) {
  const b = world.ball;
  world.time = 12; // late-afternoon light, crowd mid-cheer where it counts
  if (shot === '1' || shot === 'kickoff') {
    world.phase = 'play';
    world.elapsed = 0;
    world.score = { home: 0, away: 0 };
    // Kickoff shape is already the world's initial state; just make sure
    // the forward stands on the ball.
    const fw = world.players.find((p) => p.team === 'home' && p.role === 'fw');
    b.owner = fw;
    b.x = fw.x + 20;
    b.y = fw.y;
  } else if (shot === '2' || shot === 'play') {
    world.phase = 'play';
    world.elapsed = (34.5 / 90) * MATCH.realSeconds;
    world.score = { home: 1, away: 0 };
    spread(world);
    // A pass in flight from Ember's midfielder to the forward, with a
    // visible trail behind the ball.
    const from = world.players.find((p) => p.team === 'home' && p.role === 'mfL');
    const to = world.players.find((p) => p.team === 'home' && p.role === 'fw');
    b.owner = null;
    b.x = (from.x + to.x) / 2;
    b.y = (from.y + to.y) / 2;
    b.z = 14;
    b.vx = 420;
    b.vy = -40;
    b.trail = [
      { x: from.x + 10, y: from.y + 4, z: 8 },
      { x: from.x + 60, y: from.y - 2, z: 11 },
      { x: from.x + 120, y: from.y - 8, z: 13 },
      { x: b.x - 60, y: b.y + 4, z: 14 },
    ];
    world.controlled = to;
  } else if (shot === '3' || shot === 'goal') {
    world.phase = 'goal';
    world.goalTimer = MATCH.goalBannerSeconds - 0.5;
    world.goalTeam = 'home';
    world.elapsed = (67.5 / 90) * MATCH.realSeconds;
    world.score = { home: 2, away: 1 };
    world.crowdExcite = 1;
    spread(world);
    // The ball is in the right-hand net; the scorer wheels away.
    b.owner = null;
    b.x = PITCH.x + PITCH.w + GOAL.depth - 6;
    b.y = CY + 18;
    b.z = 0;
    b.vx = 0; b.vy = 0;
    b.trail = [];
    const scorer = world.players.find((p) => p.team === 'home' && p.role === 'fw');
    if (scorer) { scorer.x = PITCH.x + PITCH.w - 130; scorer.y = CY - 90; }
  } else if (shot === '4' || shot === 'fulltime') {
    world.phase = 'fulltime';
    world.elapsed = MATCH.realSeconds;
    world.score = { home: 3, away: 2 };
    spread(world);
    b.owner = null;
    b.x = CX;
    b.y = CY;
    b.vx = 0; b.vy = 0;
    b.trail = [];
  } else {
    // Unknown shot: fall back to kickoff.
    stageShot(world, '1', seed);
  }
}
