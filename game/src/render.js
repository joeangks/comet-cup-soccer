// Drawing: pitch, goals, players, ball, crowd, scoreboard, banners.
// One job: draw the frame.

import { VIEW, PITCH, GOAL, CENTRE, PLAYER_R, BALL_R, TEAMS, CONTROLS } from './config.js';
import { clockText } from './match.js';

// A fixed crowd: the same faces every frame, jumping when excited.
const CROWD = [];
{
  let seed = 20261208;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const palette = ['#f8fafc', '#facc15', '#38bdf8', '#f472b6', '#a3e635', '#fb923c'];
  for (let i = 0; i < 340; i++) {
    CROWD.push({
      x: 20 + rnd() * (VIEW.w - 40),
      y: rnd() < 0.5 ? 12 + rnd() * 44 : VIEW.h - 56 + rnd() * 44,
      c: palette[Math.floor(rnd() * palette.length)],
      ph: rnd() * Math.PI * 2,
      s: 2.5 + rnd() * 2,
    });
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx) {
  // Mowing stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8f3e';
    ctx.fillRect(PITCH.x + (PITCH.w / stripes) * i, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(CENTRE.x, PITCH.y);
  ctx.lineTo(CENTRE.x, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 3, 0, Math.PI * 2);
  ctx.fill();
  // Penalty and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 118), CENTRE.y - 132, 118, 264);
    ctx.strokeRect(Math.min(x0, x0 + dir * 48), CENTRE.y - 78, 48, 156);
    ctx.beginPath();
    ctx.arc(x0 + dir * 84, CENTRE.y, 3, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    const cx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w;
    const y0 = CENTRE.y - GOAL.halfWidth;
    // Net: pale grid behind the mouth.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x0, y0, GOAL.depth, GOAL.halfWidth * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let gx = x0 + 5; gx < x0 + GOAL.depth; gx += 5) {
      ctx.beginPath();
      ctx.moveTo(gx, y0);
      ctx.lineTo(gx, y0 + GOAL.halfWidth * 2);
      ctx.stroke();
    }
    for (let gy = y0 + 8; gy < y0 + GOAL.halfWidth * 2; gy += 8) {
      ctx.beginPath();
      ctx.moveTo(x0, gy);
      ctx.lineTo(x0 + GOAL.depth, gy);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x0 + (side === 0 ? GOAL.depth : 0), y0);
    ctx.lineTo(x0 + (side === 0 ? GOAL.depth : 0), y0 + GOAL.halfWidth * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    for (const py of [y0, y0 + GOAL.halfWidth * 2]) {
      ctx.beginPath();
      ctx.arc(side === 0 ? PITCH.x : PITCH.x + PITCH.w, py, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawCrowd(ctx, state) {
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, VIEW.w, PITCH.y - 14);
  ctx.fillRect(0, PITCH.y + PITCH.h + 14, VIEW.w, VIEW.h - (PITCH.y + PITCH.h) - 14);
  for (const fan of CROWD) {
    const jump = state.crowd > 0 ? Math.abs(Math.sin(state.time * 9 + fan.ph)) * 9 * state.crowd : 0;
    ctx.fillStyle = fan.c;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - jump, fan.s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayers(ctx, state) {
  for (const p of state.players) {
    const team = TEAMS[p.team];
    // Ground shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + PLAYER_R - 1, PLAYER_R, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Shirt.
    ctx.fillStyle = team.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = team.trim;
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.faceX * (PLAYER_R + 3), p.y + p.faceY * (PLAYER_R + 3));
    ctx.stroke();
    // Shirt number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.idx + 1), p.x, p.y + 0.5);
    // Controlled player: a bright ring and a stamina bar.
    if (p === state.controlled) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R + 5, 0, Math.PI * 2);
      ctx.stroke();
      const bw = 30;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(p.x - bw / 2, p.y + PLAYER_R + 7, bw, 5);
      ctx.fillStyle = p.stamina > 30 ? '#4ade80' : '#f87171';
      ctx.fillRect(p.x - bw / 2, p.y + PLAYER_R + 7, (bw * p.stamina) / 100, 5);
    }
  }
}

function drawBall(ctx, state) {
  const b = state.ball;
  const lift = Math.min(b.z, 90);
  const scale = 1 + lift / 220; // a shot rises: the ball grows off its shadow
  // Shadow stays on the grass.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + BALL_R, BALL_R * (1 - lift / 300), 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, b.y - lift * 0.55, BALL_R * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(b.x, b.y - lift * 0.55, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticles(ctx, state) {
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, pt.life));
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

function drawScoreboard(ctx, state) {
  const w = 470;
  const h = 34;
  const x = (VIEW.w - w) / 2;
  const y = 8;
  ctx.fillStyle = 'rgba(2,20,10,0.85)';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cy = y + h / 2 + 1;
  // Home chip + name.
  ctx.fillStyle = TEAMS[0].color;
  ctx.fillRect(x + 10, y + 8, 16, 18);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('COM', x + 54, cy);
  // Score in the middle-left, clock in the middle-right.
  ctx.fillText(`${state.score[0]} : ${state.score[1]}`, x + 178, cy);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 17px monospace';
  ctx.fillText(clockText(state), x + 292, cy);
  // Away name + chip.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('FOX', x + w - 54, cy);
  ctx.fillStyle = TEAMS[1].color;
  ctx.fillRect(x + w - 26, y + 8, 16, 18);
  ctx.font = 'bold 11px sans-serif';
  ctx.fillStyle = '#d1d5db';
  ctx.fillText('first to 3 · 2:00', x + w / 2, y + h + 11);
}

function drawBanner(ctx, state) {
  const b = state.banner;
  if (!b) return;
  const a = b.t < 0.15 ? b.t / 0.15 : b.t > b.dur - 0.3 ? Math.max(0, (b.dur - b.t) / 0.3) : 1;
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, CENTRE.y - 62, VIEW.w, 108);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 52px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(b.text, VIEW.w / 2, CENTRE.y - 14);
  if (b.sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText(b.sub, VIEW.w / 2, CENTRE.y + 30);
  }
  ctx.globalAlpha = 1;
}

function drawFooter(ctx, state) {
  ctx.fillStyle = 'rgba(2,20,10,0.8)';
  ctx.fillRect(0, VIEW.h - 22, VIEW.w, 22);
  ctx.fillStyle = '#e5e7eb';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(CONTROLS, VIEW.w / 2, VIEW.h - 11);
  if (state.paused) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText('PAUSED — press P to resume', VIEW.w / 2, CENTRE.y);
  }
}

/** Draw one frame of the match. */
export function draw(state, ctx) {
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  drawCrowd(ctx, state);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, state);
  drawBall(ctx, state);
  drawParticles(ctx, state);
  drawScoreboard(ctx, state);
  drawBanner(ctx, state);
  drawFooter(ctx, state);
}
