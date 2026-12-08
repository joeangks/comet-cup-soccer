// Teammate and opponent brains. One job: decide where each AI player runs.

import { PITCH, GOAL, CENTRE, SPEEDS, TEAMS } from './config.js';
import { bestPassTarget, tryPass, tryShoot } from './match.js';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/** Steer a player toward a point at the given speed. */
function seek(p, tx, ty, speed) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 6) {
    p.vx = 0;
    p.vy = 0;
    return;
  }
  p.vx = (dx / d) * speed;
  p.vy = (dy / d) * speed;
  p.faceX = dx / d;
  p.faceY = dy / d;
}

function goalXFor(team) {
  // The goal the team defends: home defends the left goal.
  return team === 0 ? PITCH.x : PITCH.x + PITCH.w;
}

function attackGoalXFor(team) {
  return team === 0 ? PITCH.x + PITCH.w : PITCH.x;
}

/** Where the goalkeeper stands: on the line between the ball and the goal. */
function keeperSpot(state, gk) {
  const ball = state.ball;
  const gx = goalXFor(gk.team);
  const t = clamp((ball.x - gx) / (PITCH.w * 0.6), -1, 1);
  const y = clamp(CENTRE.y + (ball.y - CENTRE.y) * 0.45, CENTRE.y - GOAL.halfWidth - 8, CENTRE.y + GOAL.halfWidth + 8);
  const x = gx + (gk.team === 0 ? 26 : -26) + t * (gk.team === 0 ? 14 : -14);
  return { x, y };
}

/** The AI ball carrier: dribble, pass when pressed, shoot when in range. */
function carrierBrain(state, p, dt) {
  const attackX = attackGoalXFor(p.team);
  const distGoal = Math.abs(attackX - p.x);
  p.decideCd -= dt;

  // Nearest opponent breathing down the carrier's neck?
  let nearestOpp = Infinity;
  for (const o of state.players) {
    if (o.team !== p.team) nearestOpp = Math.min(nearestOpp, Math.hypot(o.x - p.x, o.y - p.y));
  }

  if (p.decideCd <= 0) {
    if (distGoal < 260 && Math.abs(p.y - CENTRE.y) < 150) {
      tryShoot(state, p);
      p.decideCd = 1.2;
      return;
    }
    if (nearestOpp < 42) {
      const target = bestPassTarget(state, p);
      if (target) {
        tryPass(state, p, target.x, target.y);
        p.decideCd = 1.0;
        return;
      }
    }
    p.decideCd = 0.4;
  }

  // Dribble at the goal, bending away from the nearest defender.
  let ty = CENTRE.y + (p.y - CENTRE.y) * 0.4;
  for (const o of state.players) {
    if (o.team !== p.team && Math.hypot(o.x - p.x, o.y - p.y) < 70) {
      ty = p.y + (p.y > o.y ? 60 : -60);
    }
  }
  seek(p, attackX, clamp(ty, PITCH.y + 30, PITCH.y + PITCH.h - 30), SPEEDS.ai);
}

/** One AI player's target for this frame. */
function aiTarget(state, p) {
  const ball = state.ball;
  const teamHasBall = ball.owner && ball.owner.team === p.team;
  const oppHasBall = ball.owner && ball.owner.team !== p.team;

  if (p.role === 'GK') {
    // Dive at a fast ball heading for the goal; otherwise hold the line.
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const headingHome = (p.team === 0 && ball.vx < -160) || (p.team === 1 && ball.vx > 160);
    if (!ball.owner && ballSpeed > 340 && headingHome && Math.abs(ball.x - goalXFor(p.team)) < 220) {
      return { x: ball.x, y: ball.y, speed: SPEEDS.dive };
    }
    const spot = keeperSpot(state, p);
    return { x: spot.x, y: spot.y, speed: SPEEDS.gk };
  }

  // Nearest outfield player chases the ball when the other side has it.
  const chaser = nearestOutfield(state, ball.x, ball.y, p.team);
  if (p === chaser && (oppHasBall || !ball.owner)) {
    return { x: ball.x, y: ball.y, speed: SPEEDS.ai + 12 };
  }

  if (teamHasBall) {
    // Support the carrier: push upfield into space, off the ball.
    const attack = TEAMS[p.team].attack;
    const ahead = ball.owner.x + attack * 130;
    const lane = p.homeY + (ball.y - p.homeY) * 0.35;
    return {
      x: clamp(ahead + (p.homeX - (PITCH.x + PITCH.w / 2)) * 0.4, PITCH.x + 30, PITCH.x + PITCH.w - 30),
      y: clamp(lane, PITCH.y + 30, PITCH.y + PITCH.h - 30),
      speed: SPEEDS.ai,
    };
  }

  // Loose ball: the chaser goes, everyone else holds shape, shifted to the ball.
  const shift = (ball.x - (PITCH.x + PITCH.w / 2)) * 0.25;
  return {
    x: clamp(p.homeX + shift, PITCH.x + 24, PITCH.x + PITCH.w - 24),
    y: clamp(p.homeY + (ball.y - CENTRE.y) * 0.2, PITCH.y + 24, PITCH.y + PITCH.h - 24),
    speed: SPEEDS.ai,
  };
}

function nearestOutfield(state, x, y, team) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== team || p.role === 'GK') continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** Drive every player the human is not controlling. */
export function updateAI(state, dt) {
  for (const p of state.players) {
    if (p === state.controlled) continue;
    if (state.ball.owner === p) {
      carrierBrain(state, p, dt);
      continue;
    }
    const t = aiTarget(state, p);
    seek(p, t.x, t.y, t.speed);
  }
}
