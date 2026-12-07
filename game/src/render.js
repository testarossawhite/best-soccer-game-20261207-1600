// Golden Hour Derby — renderer.
// One job: draw the world onto the canvas. It never changes state; it
// reads the world and paints pitch, crowd, players, ball, HUD, banners.

import { VIEW, PITCH, GOAL, MATCH, TEAMS, COLOURS, PLAYER, BALL } from './config.js';
import { matchMinute, CX, CY } from './world.js';

const SUN_X = 1120;
const SUN_Y = 30;

// Pre-built crowd: one dot per seat, fixed so the stands never shimmer.
function buildCrowd() {
  const dots = [];
  let seed = 1234567;
  const next = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const palette = ['#ffd23e', '#ff6b6b', '#7ec8ff', '#ffffff', '#ff9ad5', '#9dff6e', '#ff8c42'];
  for (let x = PITCH.x - 58; x <= PITCH.x + PITCH.w + 58; x += 15) {
    for (const y of [PITCH.y - 52, PITCH.y - 34, PITCH.y + PITCH.h + 34, PITCH.y + PITCH.h + 52]) {
      if (next() < 0.82) {
        dots.push({ x: x + next() * 8, y: y + next() * 8, c: palette[Math.floor(next() * palette.length)], s: 2.6 + next() * 2.2 });
      }
    }
  }
  for (let y = PITCH.y; y <= PITCH.y + PITCH.h; y += 15) {
    for (const x of [PITCH.x - 58, PITCH.x - 40, PITCH.x + PITCH.w + 40, PITCH.x + PITCH.w + 58]) {
      if (next() < 0.8) {
        dots.push({ x: x + next() * 8, y: y + next() * 8, c: palette[Math.floor(next() * palette.length)], s: 2.6 + next() * 2.2 });
      }
    }
  }
  return dots;
}
const CROWD = buildCrowd();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(ctx, world) {
  // Sunset band across the top; the stands begin below it (y = 64).
  const g = ctx.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, COLOURS.skyTop);
  g.addColorStop(1, COLOURS.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.W, 64);
  // Low golden-hour sun.
  ctx.fillStyle = COLOURS.sun;
  ctx.beginPath();
  ctx.arc(SUN_X, SUN_Y, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,215,106,0.35)';
  ctx.beginPath();
  ctx.arc(SUN_X, SUN_Y, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '700 27px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOLDEN HOUR DERBY', 24, 24);
  ctx.font = '500 15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText('Ember FC vs Tide FC — the neighbourhood final', 24, 48);
}

function drawPitch(ctx) {
  // Stands: a dark green ring around the grass, below the sunset band.
  ctx.fillStyle = COLOURS.crowdBg;
  ctx.fillRect(0, 64, VIEW.W, VIEW.H - 64);
  // Mowing stripes.
  for (let i = 0; i < 11; i++) {
    ctx.fillStyle = i % 2 === 0 ? COLOURS.grassA : COLOURS.grassB;
    ctx.fillRect(PITCH.x + (i * PITCH.w) / 11, PITCH.y, PITCH.w / 11 + 1, PITCH.h);
  }
  // Touchlines, halfway line, centre circle and spot.
  ctx.strokeStyle = COLOURS.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath();
  ctx.moveTo(CX, PITCH.y);
  ctx.lineTo(CX, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CX, CY, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLOURS.line;
  ctx.beginPath();
  ctx.arc(CX, CY, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes, penalty spots, corner arcs.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(
      side === 0 ? PITCH.x : PITCH.x + PITCH.w - 168,
      CY - 132, 168, 264,
    );
    ctx.strokeRect(
      side === 0 ? PITCH.x : PITCH.x + PITCH.w - 68,
      CY - 72, 68, 144,
    );
    ctx.beginPath();
    ctx.arc(x0 + dir * 118, CY, 4, 0, Math.PI * 2);
    ctx.fill();
    for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
      ctx.beginPath();
      ctx.arc(x0, cy, 14, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? -1 : 1;
    // Net: white mesh fading into the goal.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x0 + (side === 0 ? -GOAL.depth : 0), CY - GOAL.half, GOAL.depth, GOAL.half * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x0 + (dir * GOAL.depth * i) / 4, CY - GOAL.half);
      ctx.lineTo(x0 + (dir * GOAL.depth * i) / 4, CY + GOAL.half);
      ctx.stroke();
    }
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(x0, CY - GOAL.half + (GOAL.half * 2 * i) / 6);
      ctx.lineTo(x0 + dir * GOAL.depth, CY - GOAL.half + (GOAL.half * 2 * i) / 6);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x0, CY - GOAL.half);
    ctx.lineTo(x0, CY + GOAL.half);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x0, CY - GOAL.half);
    ctx.lineTo(x0 + dir * GOAL.depth, CY - GOAL.half);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x0, CY + GOAL.half);
    ctx.lineTo(x0 + dir * GOAL.depth, CY + GOAL.half);
    ctx.stroke();
  }
}

function drawCrowd(ctx, world) {
  const jump = world.crowdExcite;
  const t = world.time;
  for (const d of CROWD) {
    const lift = jump > 0 ? Math.abs(Math.sin(t * 9 + d.x * 0.05)) * 9 * jump : 0;
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.arc(d.x, d.y - lift, d.s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayers(ctx, world, snap) {
  const sorted = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) {
    const team = TEAMS[p.team];
    const isControlled = world.phase === 'play' && p === world.controlled;
    // Control ring + arrow for the human player.
    if (isControlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER.radius - 22);
      ctx.lineTo(p.x - 7, p.y - PLAYER.radius - 32);
      ctx.lineTo(p.x + 7, p.y - PLAYER.radius - 32);
      ctx.closePath();
      ctx.fill();
    }
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x + 3, p.y + PLAYER.radius - 2, PLAYER.radius * 0.9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Kit: circle with trim ring, number, and a facing tick.
    ctx.fillStyle = team.kit;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius - 2, 0, Math.PI * 2);
    ctx.stroke();
    // Facing tick first, so it never strikes through the shirt number.
    ctx.strokeStyle = team.kitDark;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.faceX * (PLAYER.radius + 5), p.y + p.faceY * (PLAYER.radius + 5));
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
    // Goalkeeper gloves: white ring.
    if (p.role === 'gk') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 3.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Stamina bar under the controlled player; a tired player is dimmed.
    if (isControlled) {
      const w = 44;
      const frac = p.stamina / 100;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      roundRect(ctx, p.x - w / 2, p.y + PLAYER.radius + 8, w, 6, 3);
      ctx.fill();
      ctx.fillStyle = frac < 0.25 ? '#ff5252' : frac < 0.55 ? '#ffcf3f' : '#5dff7a';
      roundRect(ctx, p.x - w / 2, p.y + PLAYER.radius + 8, w * frac, 6, 3);
      ctx.fill();
    }
  }
  // Mouse aim indicator: a small crosshair where the shot will go.
  if (snap && world.phase === 'play' && world.ball.owner === world.controlled) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(snap.aimX, snap.aimY, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(snap.aimX - 14, snap.aimY);
    ctx.lineTo(snap.aimX - 5, snap.aimY);
    ctx.moveTo(snap.aimX + 5, snap.aimY);
    ctx.lineTo(snap.aimX + 14, snap.aimY);
    ctx.moveTo(snap.aimX, snap.aimY - 14);
    ctx.lineTo(snap.aimX, snap.aimY - 5);
    ctx.moveTo(snap.aimX, snap.aimY + 5);
    ctx.lineTo(snap.aimX, snap.aimY + 14);
    ctx.stroke();
  }
}

function drawBall(ctx, world) {
  const b = world.ball;
  // Motion trail: fading ghosts of where the ball has been.
  for (let i = 0; i < b.trail.length; i++) {
    const t = b.trail[i];
    const alpha = (i / b.trail.length) * 0.4;
    ctx.fillStyle = `rgba(245,242,232,${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y - (t.z ?? 0), BALL.radius * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  // Shadow stays on the grass; the ball rises above it when it lifts.
  ctx.fillStyle = COLOURS.ballShadow;
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 4, BALL.radius + 2, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const lift = b.z || 0;
  const scale = 1 + lift / 260; // a shot "rises": the ball grows as it climbs
  ctx.fillStyle = COLOURS.ball;
  ctx.beginPath();
  ctx.arc(b.x, b.y - lift, BALL.radius * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(b.x, b.y - lift, BALL.radius * scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(b.x - 2 * scale, b.y - lift - 1, 2.4 * scale, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, world) {
  const w = 430;
  const h = 56;
  const x = CX - w / 2;
  const y = 14;
  ctx.fillStyle = COLOURS.hudBg;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = TEAMS.home.trim;
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText('EMB', x + 52, y + h / 2 + 1);
  ctx.fillStyle = TEAMS.away.trim;
  ctx.fillText('TID', x + w - 52, y + h / 2 + 1);
  ctx.fillStyle = COLOURS.hudText;
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(`${world.score.home} – ${world.score.away}`, CX, y + h / 2 + 1);
  const minute = matchMinute(world);
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(`${minute}'`, x + w / 2, y + h + 18);
}

function drawHint(ctx, world) {
  if (world.phase !== 'play') return;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(
    'WASD / arrows — move    SHIFT — sprint    SPACE — shoot    X / click — pass',
    CX, VIEW.H - 16,
  );
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(20,10,5,0.55)';
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 64px system-ui, sans-serif';
  ctx.fillText('GOLDEN HOUR DERBY', CX, 250);
  ctx.fillStyle = '#ffd23e';
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillText('Ember FC  vs  Tide FC', CX, 310);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '500 20px system-ui, sans-serif';
  ctx.fillText('The neighbourhood final, played as the sun goes down.', CX, 352);
  ctx.fillText('You are Ember — orange. Control the ringed player.', CX, 384);
  const pulse = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.fillStyle = `rgba(255,210,62,${pulse.toFixed(2)})`;
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.fillText('CLICK OR PRESS ENTER TO KICK OFF', CX, 452);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '500 17px system-ui, sans-serif';
  ctx.fillText('WASD move · SHIFT sprint · SPACE shoot · X / click pass · first to the final whistle wins', CX, 500);
}

function drawGoalBanner(ctx, world) {
  const team = TEAMS[world.goalTeam];
  const t = MATCH.goalBannerSeconds - world.goalTimer;
  const pop = t < 0.18 ? t / 0.18 : 1;
  ctx.save();
  ctx.translate(CX, 300);
  ctx.scale(pop, pop);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.strokeText('GOAL!', 0, 0);
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('GOAL!', 0, 0);
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillStyle = team ? team.kit : '#ffffff';
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 6;
  const label = team ? `${team.name} scores!` : '';
  ctx.strokeText(label, 0, 66);
  ctx.fillText(label, 0, 66);
  ctx.restore();
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(12,16,12,0.72)';
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 72px system-ui, sans-serif';
  ctx.fillText('FULL TIME', CX, 240);
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.home.trim;
  ctx.fillText('EMB', CX - 190, 330);
  ctx.fillStyle = TEAMS.away.trim;
  ctx.fillText('TID', CX + 190, 330);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 64px system-ui, sans-serif';
  ctx.fillText(`${world.score.home} – ${world.score.away}`, CX, 330);
  const winner =
    world.score.home > world.score.away ? 'Ember FC take the derby as the sun sets!'
      : world.score.away > world.score.home ? 'Tide FC steal the derby at golden hour!'
        : 'Honours even — a derby to remember.';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText(winner, CX, 420);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '500 19px system-ui, sans-serif';
  ctx.fillText('Press R to play again', CX, 470);
}

export function render(ctx, world, snap) {
  ctx.save();
  if (world.shake > 0.5) {
    ctx.translate(
      (Math.random() - 0.5) * world.shake,
      (Math.random() - 0.5) * world.shake,
    );
  }
  drawSky(ctx, world);
  drawPitch(ctx);
  drawGoals(ctx);
  drawCrowd(ctx, world);
  drawPlayers(ctx, world, snap);
  drawBall(ctx, world);
  drawScoreboard(ctx, world);
  drawHint(ctx, world);
  if (world.phase === 'title') drawTitle(ctx, world);
  if (world.phase === 'goal') drawGoalBanner(ctx, world);
  if (world.phase === 'fulltime') drawFullTime(ctx, world);
  ctx.restore();
}
