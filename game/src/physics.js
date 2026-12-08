// Ball and player movement, collisions and goal posts. One job: move things.

import { PITCH, GOAL, BALL_R, PLAYER_R, BALL } from './config.js';

/** Advance the ball one step: roll, drag, and height under gravity. */
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0 || ball.vz > 0) ball.vz -= 900 * dt; // gravity pulls a lifted ball down
  if (ball.z < 0) {
    ball.z = 0;
    ball.vz = 0;
  }
  // Rolling drag, stronger once the ball is back on the ground.
  const drag = ball.z > 2 ? 60 : BALL.friction;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 0) {
    const next = Math.max(0, speed - drag * dt);
    ball.vx *= next / speed;
    ball.vy *= next / speed;
    if (next === 0) {
      ball.vx = 0;
      ball.vy = 0;
    }
  }
}

/** Move a player by its velocity and keep it inside the pitch. */
export function movePlayer(p, dt) {
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const m = PLAYER_R;
  p.x = Math.max(PITCH.x - 14 + m, Math.min(PITCH.x + PITCH.w + 14 - m, p.x));
  p.y = Math.max(PITCH.y + m, Math.min(PITCH.y + PITCH.h - m, p.y));
}

/** Push overlapping players apart so the pack never stacks. */
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_R * 2 - 2;
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

const POSTS = [
  { x: PITCH.x, y: PITCH.y + PITCH.h / 2 - GOAL.halfWidth },
  { x: PITCH.x, y: PITCH.y + PITCH.h / 2 + GOAL.halfWidth },
  { x: PITCH.x + PITCH.w, y: PITCH.y + PITCH.h / 2 - GOAL.halfWidth },
  { x: PITCH.x + PITCH.w, y: PITCH.y + PITCH.h / 2 + GOAL.halfWidth },
];

/** A fast ball bounces off the four goal posts; a slow one drops. */
export function bounceOffPosts(ball) {
  for (const post of POSTS) {
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const d = Math.hypot(dx, dy);
    const min = BALL_R + GOAL.postR;
    if (d > 0 && d < min && ball.z < 30) {
      const nx = dx / d;
      const ny = dy / d;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
        ball.vx *= 0.7;
        ball.vy *= 0.7;
      }
      ball.x = post.x + nx * min;
      ball.y = post.y + ny * min;
    }
  }
}

/**
 * A loose, fast ball deflects off a player it hits; a slow loose ball is
 * left for the match to claim. Returns true when a deflection happened.
 */
export function deflectLooseBall(ball, players) {
  if (ball.owner) return false;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < BALL.claimSpeed) return false;
  for (const p of players) {
    const dx = ball.x - p.x;
    const dy = ball.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 0 && d < PLAYER_R + BALL_R + 2) {
      const nx = dx / d;
      const ny = dy / d;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 1.6 * dot * nx;
        ball.vy -= 1.6 * dot * ny;
        ball.vx *= 0.6;
        ball.vy *= 0.6;
        ball.lastTouch = p.team;
      }
      return true;
    }
  }
  return false;
}
