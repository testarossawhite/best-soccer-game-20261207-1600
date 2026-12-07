// Golden Hour Derby — world state, physics, AI, goals, clock, stamina.
// One job: the whole match simulation. It knows nothing about drawing
// or the DOM; render.js reads this state, main.js drives it.

import { PITCH, GOAL, MATCH, PLAYER, BALL, STAMINA, TEAMS, FORMATION, ROLES } from './config.js';
import { makeRng } from './random.js';

const CX = PITCH.x + PITCH.w / 2;
const CY = PITCH.y + PITCH.h / 2;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function makePlayer(team, role, number) {
  return {
    team, role, number,
    x: 0, y: 0, vx: 0, vy: 0,
    faceX: team === 'home' ? 1 : -1, faceY: 0,
    homeX: 0, homeY: 0,
    stamina: STAMINA.max,
    kickCooldown: 0,
    stealTime: 0,
    gkHold: 0,
    decideAt: 0,
  };
}

// Formation spot for a role, mirrored for the away side.
function slot(team, role) {
  const [fx, fy] = FORMATION[role];
  const x = team === 'home'
    ? PITCH.x + fx * PITCH.w
    : PITCH.x + (1 - fx) * PITCH.w;
  const y = PITCH.y + fy * PITCH.h;
  return { x, y };
}

export function createWorld(seed = 1) {
  const rng = makeRng(seed);
  const players = [];
  for (const team of ['home', 'away']) {
    ROLES.forEach((role, i) => {
      const p = makePlayer(team, role, i + 1);
      const s = slot(team, role);
      p.x = s.x; p.y = s.y; p.homeX = s.x; p.homeY = s.y;
      players.push(p);
    });
  }

  const world = {
    rng,
    players,
    ball: { x: CX, y: CY, vx: 0, vy: 0, z: 0, vz: 0, owner: null, trail: [] },
    phase: 'title',           // title | play | goal | fulltime
    score: { home: 0, away: 0 },
    elapsed: 0,               // real seconds of play so far
    goalTimer: 0,
    goalTeam: null,
    kickoffTeam: 'home',
    controlled: null,         // the human-controlled Ember player
    time: 0,                  // wall-clock seconds since the match loaded
    crowdExcite: 0,           // 0..1, crowd jumping after a goal
    shake: 0,                 // screen-shake magnitude, decays
    tick: 0,                  // frames simulated; alternates update order
    order: null,              // per-frame player order (alternates by tick)
    events: [],               // one-frame event flags for audio: 'kick' | 'whistle' | 'cheer' | 'goal'
    lastTouch: null,
  };

  resetPositions(world, 'home');
  world.controlled = nearestOutfield(world, 'home');
  return world;
}

export function matchMinute(world) {
  return Math.min(
    MATCH.showMinutes,
    Math.floor((world.elapsed / MATCH.realSeconds) * MATCH.showMinutes),
  );
}

function resetPositions(world, kickoffTeam) {
  for (const p of world.players) {
    const s = slot(p.team, p.role);
    // Kickoff shape: the kicking side's forward starts on the ball.
    if (p.team === kickoffTeam && p.role === 'fw') {
      p.x = CX - (p.team === 'home' ? 26 : -26);
      p.y = CY;
    } else {
      p.x = s.x;
      p.y = s.y;
    }
    p.vx = 0; p.vy = 0;
    p.stamina = STAMINA.max;
    p.kickCooldown = 0;
    p.stealTime = 0;
    p.gkHold = 0;
    p.faceX = p.team === 'home' ? 1 : -1;
    p.faceY = 0;
  }
  const b = world.ball;
  b.x = CX; b.y = CY; b.vx = 0; b.vy = 0; b.z = 0; b.vz = 0;
  b.owner = world.players.find((p) => p.team === kickoffTeam && p.role === 'fw') ?? null;
  b.trail = [];
  world.kickoffTeam = kickoffTeam;
}

function nearestOutfield(world, team) {
  const b = world.ball;
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team !== team || p.role === 'gk') continue;
    const d = dist(p.x, p.y, b.x, b.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function goalFor(team) {
  // Which goal a team attacks: home attacks the right-hand goal.
  return team === 'home' ? { x: PITCH.x + PITCH.w, dir: 1 } : { x: PITCH.x, dir: -1 };
}

function tired(p) {
  return p.stamina < STAMINA.tiredBelow;
}

function speedOf(p, sprinting) {
  if (tired(p)) return PLAYER.tiredSpeed;
  return sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
}

function movePlayer(p, tx, ty, dt, sprinting) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) { p.vx *= 0.8; p.vy *= 0.8; return; }
  const speed = speedOf(p, sprinting);
  const wantX = (dx / d) * speed;
  const wantY = (dy / d) * speed;
  const k = Math.min(1, (PLAYER.accel * dt) / speed);
  p.vx += (wantX - p.vx) * k;
  p.vy += (wantY - p.vy) * k;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.faceX = dx / d;
  p.faceY = dy / d;
  // Stay on the pitch (goalkeepers may step a little into the goal).
  const margin = p.role === 'gk' ? GOAL.depth : 0;
  p.x = clamp(p.x, PITCH.x - margin, PITCH.x + PITCH.w + margin);
  p.y = clamp(p.y, PITCH.y, PITCH.y + PITCH.h);
}

function drainStamina(p, sprinting, dt) {
  if (sprinting && (Math.abs(p.vx) > 20 || Math.abs(p.vy) > 20)) {
    p.stamina = Math.max(0, p.stamina - STAMINA.sprintDrain * dt);
  } else {
    p.stamina = Math.min(STAMINA.max, p.stamina + STAMINA.regen * dt);
  }
}

function kickBall(world, p, tx, ty, power, lift) {
  const b = world.ball;
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = Math.min(BALL.maxSpeed, power);
  b.vx = (dx / d) * speed;
  b.vy = (dy / d) * speed;
  b.vz = lift;
  b.owner = null;
  b.trail = [{ x: b.x, y: b.y, z: b.z }];
  p.kickCooldown = 0.35;
  world.lastTouch = p;
  world.events.push('kick');
}

function bestPassTarget(world, p) {
  // The teammate furthest upfield who is not tightly marked.
  const dir = TEAMS[p.team].attackDir;
  let best = null;
  let bestScore = -Infinity;
  for (const q of world.players) {
    if (q.team !== p.team || q === p) continue;
    const forward = (q.x - p.x) * dir;
    if (forward < -40) continue;
    let nearestFoe = Infinity;
    for (const f of world.players) {
      if (f.team === p.team) continue;
      nearestFoe = Math.min(nearestFoe, dist(q.x, q.y, f.x, f.y));
    }
    const score = forward * 1.2 + nearestFoe * 0.8 + world.rng.range(0, 30);
    if (score > bestScore) { bestScore = score; best = q; }
  }
  return best;
}

function aiDecide(world, p, dt) {
  const b = world.ball;
  const goal = goalFor(p.team);
  const myGoalX = p.team === 'home' ? PITCH.x : PITCH.x + PITCH.w;
  const distToGoal = dist(b.x, b.y, goal.x, CY);

  if (p.role === 'gk') {
    // Track the ball along the goal line; dive at a fast incoming shot.
    const ballComing = (p.team === 'home' ? b.vx < -260 : b.vx > 260)
      && Math.abs(b.y - CY) < 190;
    const guardY = clamp(b.y, CY - GOAL.half - 20, CY + GOAL.half + 20);
    const gx = myGoalX + (p.team === 'home' ? 14 : -14);
    if (ballComing && dist(p.x, p.y, b.x, b.y) < 260) {
      movePlayer(p, b.x, b.y, dt, true);
    } else {
      movePlayer(p, gx, guardY, dt, false);
    }
    // A held ball is cleared upfield after a short pause.
    if (b.owner === p) {
      p.gkHold += dt;
      if (p.gkHold > 0.9) {
        const target = bestPassTarget(world, p) ?? p;
        kickBall(world, p, target.x, target.y, BALL.passSpeed, 90);
        p.gkHold = 0;
      }
    }
    return;
  }

  if (b.owner === p) {
    // Dribble upfield; shoot from range, pass when pressed.
    const foesNear = world.players.filter(
      (f) => f.team !== p.team && dist(f.x, f.y, p.x, p.y) < 90,
    ).length;
    const shootRange = 300;
    if (distToGoal < shootRange && world.rng.next() < dt * 1.3) {
      const aimY = CY + world.rng.range(-GOAL.half * 0.8, GOAL.half * 0.8);
      const power = tired(p) ? BALL.tiredShoot : BALL.shootSpeed;
      kickBall(world, p, goal.x, aimY, power, world.rng.range(120, 220));
      return;
    }
    if (foesNear >= 2 && world.rng.next() < dt * 3.0) {
      const target = bestPassTarget(world, p);
      if (target) {
        kickBall(world, p, target.x, target.y, BALL.passSpeed, 40);
        return;
      }
    }
    const targetX = p.x + goal.dir * 150;
    const targetY = clamp(p.y + world.rng.range(-30, 30), PITCH.y + 30, PITCH.y + PITCH.h - 30);
    movePlayer(p, targetX, targetY, dt, distToGoal < 420);
    return;
  }

  if (b.owner && b.owner.team === p.team) {
    // Support run: push upfield, spread across the pitch.
    const push = (b.x - CX) * 0.35;
    const tx = clamp(p.homeX + push + goal.dir * 60, PITCH.x + 20, PITCH.x + PITCH.w - 20);
    const ty = clamp(p.homeY + (b.y - CY) * 0.25, PITCH.y + 20, PITCH.y + PITCH.h - 20);
    movePlayer(p, tx, ty, dt, false);
    return;
  }

  if (!b.owner) {
    // Loose ball: the closest outfielder chases it, the rest hold shape.
    const chaser = nearestOutfield(world, p.team);
    if (chaser === p) {
      movePlayer(p, b.x, b.y, dt, true);
    } else {
      const tx = clamp(p.homeX + (b.x - CX) * 0.3, PITCH.x + 20, PITCH.x + PITCH.w - 20);
      movePlayer(p, tx, p.homeY, dt, false);
    }
    return;
  }

  // Opponent has the ball: press with the two nearest, hold shape otherwise.
  const foes = world.players
    .filter((q) => q.team === p.team && q.role !== 'gk')
    .sort((a, c) => dist(a.x, a.y, b.x, b.y) - dist(c.x, c.y, b.x, b.y));
  const rank = foes.indexOf(p);
  if (rank === 0 || rank === 1) {
    const pressY = b.y + (rank === 1 ? (p.homeY < CY ? -70 : 70) : 0);
    movePlayer(p, b.x, pressY, dt, true);
  } else {
    const tx = clamp(p.homeX + (b.x - CX) * 0.3, PITCH.x + 20, PITCH.x + PITCH.w - 20);
    const ty = clamp(p.homeY + (b.y - CY) * 0.2, PITCH.y + 20, PITCH.y + PITCH.h - 20);
    movePlayer(p, tx, ty, dt, false);
  }
}

function updateBall(world, dt) {
  const b = world.ball;
  if (b.owner) {
    // The ball rides at the carrier's feet, just ahead of them.
    b.x = b.owner.x + b.owner.faceX * PLAYER.dribbleOffset;
    b.y = b.owner.y + b.owner.faceY * PLAYER.dribbleOffset;
    b.z = 0;
    b.vx = 0; b.vy = 0;
    b.trail = [];
    return;
  }

  b.x += b.vx * dt;
  b.y += b.vy * dt;
  // Height: a shot rises, then falls back to the grass.
  if (b.z > 0 || b.vz > 0) {
    b.vz -= 520 * dt;
    b.z += b.vz * dt;
    if (b.z <= 0) { b.z = 0; b.vz = 0; }
  }
  const damp = Math.exp(-BALL.friction * dt);
  b.vx *= damp;
  b.vy *= damp;
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > BALL.maxSpeed) {
    b.vx = (b.vx / speed) * BALL.maxSpeed;
    b.vy = (b.vy / speed) * BALL.maxSpeed;
  }

  // Trail for the renderer: the last few positions, while moving fast.
  if (speed > 260) {
    b.trail.push({ x: b.x, y: b.y, z: b.z });
    if (b.trail.length > 9) b.trail.shift();
  } else if (b.trail.length > 0) {
    b.trail.shift();
  }

  const inMouth = Math.abs(b.y - CY) < GOAL.half;
  // Top and bottom walls always bounce.
  if (b.y < PITCH.y + BALL.radius) { b.y = PITCH.y + BALL.radius; b.vy = Math.abs(b.vy) * BALL.bounce; }
  if (b.y > PITCH.y + PITCH.h - BALL.radius) { b.y = PITCH.y + PITCH.h - BALL.radius; b.vy = -Math.abs(b.vy) * BALL.bounce; }
  // Goal lines bounce unless the ball is inside the mouth — then it is a goal.
  if (b.x < PITCH.x + BALL.radius) {
    if (inMouth && b.vx < 0) return; // into the left goal: goal check below
    b.x = PITCH.x + BALL.radius;
    b.vx = Math.abs(b.vx) * BALL.bounce;
  }
  if (b.x > PITCH.x + PITCH.w - BALL.radius) {
    if (inMouth && b.vx > 0) return; // into the right goal
    b.x = PITCH.x + PITCH.w - BALL.radius;
    b.vx = -Math.abs(b.vx) * BALL.bounce;
  }
}

function checkGoal(world) {
  const b = world.ball;
  if (b.owner) return;
  if (b.x < PITCH.x - 4 && Math.abs(b.y - CY) < GOAL.half) {
    onGoal(world, 'away'); // ball in the left net: Tide scores
  } else if (b.x > PITCH.x + PITCH.w + 4 && Math.abs(b.y - CY) < GOAL.half) {
    onGoal(world, 'home'); // ball in the right net: Ember scores
  }
}

function onGoal(world, team) {
  world.score[team] += 1;
  world.goalTeam = team;
  world.phase = 'goal';
  world.goalTimer = MATCH.goalBannerSeconds;
  world.crowdExcite = 1;
  world.shake = 14;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.events.push('goal', 'cheer');
}

function tryCapture(world) {
  const b = world.ball;
  if (b.owner) return;
  const speed = Math.hypot(b.vx, b.vy);
  for (const p of world.order ?? world.players) {
    if (p.kickCooldown > 0) continue;
    // Goalkeepers reach further and can smother a rising shot.
    const radius = p.role === 'gk' ? 26 : BALL.captureRadius;
    if (dist(p.x, p.y, b.x, b.y) >= radius) continue;
    if (speed > 620 && b.z > 26 && !(p.role === 'gk' && b.z <= 80)) continue;
    b.owner = p;
    b.vx = 0; b.vy = 0; b.z = 0; b.vz = 0;
    b.trail = [];
    world.lastTouch = p;
    if (p.team === 'home' && p.role !== 'gk') world.controlled = p;
    return;
  }
}

function trySteal(world, dt) {
  const b = world.ball;
  if (!b.owner) return;
  const owner = b.owner;
  for (const p of world.order ?? world.players) {
    if (p.team === owner.team || p.role === 'gk') continue;
    if (p.kickCooldown > 0) continue;
    if (dist(p.x, p.y, owner.x, owner.y) < PLAYER.stealRadius) {
      p.stealTime += dt;
      if (p.stealTime >= PLAYER.stealSeconds) {
        // The tackle wins the ball: it pops loose toward the tackler.
        b.owner = null;
        b.vx = (p.x - owner.x) * 6 + p.vx * 0.4;
        b.vy = (p.y - owner.y) * 6 + p.vy * 0.4;
        b.vz = 30;
        p.stealTime = 0;
        p.kickCooldown = PLAYER.tackleCooldown;
        owner.kickCooldown = PLAYER.tackleCooldown;
        world.events.push('kick');
      }
    } else {
      p.stealTime = 0;
    }
  }
}

// The human move: run for `snap` from input.js. In autoplay both sides
// are AI, so this is only called for the human team in a real game.
export function applyHumanInput(world, snap, dt) {
  const p = world.controlled;
  if (!p || world.phase !== 'play') return;
  const sprinting = snap.sprint && p.stamina > 0;
  if (snap.moving) {
    const tx = p.x + snap.moveX * 60;
    const ty = p.y + snap.moveY * 60;
    movePlayer(p, tx, ty, dt, sprinting);
    drainStamina(p, sprinting, dt);
  } else {
    drainStamina(p, false, dt);
    p.vx *= 0.85;
    p.vy *= 0.85;
  }
  if (world.ball.owner === p && p.kickCooldown <= 0) {
    if (snap.shoot) {
      // Shoot toward the aim point (or straight at goal if no aim).
      const goal = goalFor(p.team);
      const aimX = snap.aimX || goal.x;
      const aimY = snap.aimY || CY;
      const power = tired(p) ? BALL.tiredShoot : BALL.shootSpeed;
      kickBall(world, p, aimX, aimY, power, 170);
    } else if (snap.pass) {
      const target = bestPassTarget(world, p);
      if (target) kickBall(world, p, target.x, target.y, BALL.passSpeed, 40);
    }
  }
}

export function startMatch(world) {
  resetPositions(world, 'home');
  world.score = { home: 0, away: 0 };
  world.elapsed = 0;
  world.phase = 'play';
  world.goalTeam = null;
  world.crowdExcite = 0;
  world.controlled = nearestOutfield(world, 'home');
  world.events.push('whistle');
}

export function updateWorld(world, snap, dt, autoplay) {
  world.time += dt;
  world.shake = Math.max(0, world.shake - dt * 26);
  world.crowdExcite = Math.max(0, world.crowdExcite - dt * 0.35);
  for (const p of world.players) {
    p.kickCooldown = Math.max(0, p.kickCooldown - dt);
  }

  if (world.phase === 'goal') {
    world.goalTimer -= dt;
    updateBall(world, dt);
    if (world.goalTimer <= 0) {
      // Kick off again; the side that conceded restarts.
      const conceder = world.goalTeam === 'home' ? 'away' : 'home';
      resetPositions(world, conceder);
      world.phase = 'play';
      world.goalTeam = null;
      world.controlled = nearestOutfield(world, 'home');
      world.events.push('whistle');
    }
    return;
  }
  if (world.phase !== 'play') return;

  world.elapsed += dt;
  if (world.elapsed >= MATCH.realSeconds) {
    world.phase = 'fulltime';
    world.ball.owner = null;
    world.events.push('whistle');
    return;
  }

  // Alternate which side acts first each frame: a fixed order hands the
  // first side a systematic edge (it shoots and passes before the other
  // side's pressers close in), so the order flips every tick.
  world.tick += 1;
  world.order = world.tick % 2 === 0
    ? world.players
    : [...world.players].reverse();

  // Human control (Ember), unless autoplay drives both sides.
  if (!autoplay) applyHumanInput(world, snap, dt);

  for (const p of world.order) {
    const isHuman = !autoplay && p === world.controlled;
    if (isHuman) continue;
    // The human's teammates and every Tide player are AI. In autoplay,
    // the controlled Ember player is AI too.
    if (autoplay || p.team !== 'home' || p !== world.controlled) {
      aiDecide(world, p, dt);
    }
    if (p !== world.controlled || autoplay) {
      // AI players tire when they sprint, just like the human does.
      const sprinting = Math.hypot(p.vx, p.vy) > 270;
      drainStamina(p, sprinting, dt);
    }
  }

  // Auto-switch: control the Ember outfielder nearest the ball.
  if (!autoplay) {
    const next = nearestOutfield(world, 'home');
    if (next && next !== world.controlled) {
      const dNext = dist(next.x, next.y, world.ball.x, world.ball.y);
      const dCur = world.controlled
        ? dist(world.controlled.x, world.controlled.y, world.ball.x, world.ball.y)
        : Infinity;
      if (dNext < dCur - 30 || world.ball.owner === next) world.controlled = next;
    }
  }

  updateBall(world, dt);
  checkGoal(world);
  if (world.phase === 'play') {
    tryCapture(world);
    trySteal(world, dt);
  }
}

export { CX, CY, clamp, dist };
