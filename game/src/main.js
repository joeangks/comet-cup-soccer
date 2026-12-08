// Game loop and wiring. One job: run the frame, read input, drive the match.

import { VIEW, SPEEDS, STAMINA, PITCH, CENTRE } from './config.js';
import { createInput } from './input.js';
import { createMatch, updateMatch, tryPass, tryShoot, bestPassTarget, switchControl, restartMatch } from './match.js';
import { updateAI } from './ai.js';
import { draw } from './render.js';

const canvas = document.getElementById('pitch');
canvas.width = VIEW.w;
canvas.height = VIEW.h;
const ctx = canvas.getContext('2d');

const input = createInput(canvas);
const state = createMatch();

/** Move the controlled player; sprint drains stamina, resting restores it. */
function driveControlled(dt) {
  const p = state.controlled;
  if (!p) return;
  const axis = input.moveAxis();
  const wantSprint = input.sprinting() && (axis.x !== 0 || axis.y !== 0) && p.stamina > STAMINA.minSprint;
  const speed = wantSprint ? SPEEDS.sprint : SPEEDS.walk;
  p.vx = axis.x * speed;
  p.vy = axis.y * speed;
  if (axis.x !== 0 || axis.y !== 0) {
    p.faceX = axis.x;
    p.faceY = axis.y;
  }
  if (wantSprint) {
    p.stamina = Math.max(0, p.stamina - STAMINA.sprintDrain * dt);
  } else {
    p.stamina = Math.min(STAMINA.max, p.stamina + STAMINA.regen * dt);
  }
}

function handleActions() {
  // Pass: keyboard to the best teammate, mouse click toward the clicked spot.
  const click = input.consumeClick();
  if ((input.consumePressed('KeyJ') || input.consumePressed('KeyZ') || input.consumePressed('Space')) && state.ball.owner === state.controlled) {
    const target = bestPassTarget(state, state.controlled);
    if (target) tryPass(state, state.controlled, target.x, target.y);
  } else if (click && state.ball.owner === state.controlled) {
    const inGoalMouth = click.x > PITCH.x + PITCH.w - 40 && Math.abs(click.y - CENTRE.y) < 70;
    if (inGoalMouth) {
      tryShoot(state, state.controlled);
    } else {
      tryPass(state, state.controlled, click.x, click.y);
    }
  }
  // Shoot at the Foxes' goal.
  if ((input.consumePressed('KeyK') || input.consumePressed('KeyX')) && state.ball.owner === state.controlled) {
    tryShoot(state, state.controlled);
  }
  if (input.consumePressed('KeyR') && state.phase === 'fulltime') restartMatch(state);
  if (input.consumePressed('KeyP')) state.paused = !state.paused;
}

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.033, Math.max(0, (now - last) / 1000));
  last = now;

  handleActions();
  if (!state.paused) {
    if (state.phase === 'play') {
      driveControlled(dt);
      // Hand control to whichever Comet is nearest the ball.
      state.switchCd -= dt;
      if (state.switchCd <= 0) {
        switchControl(state);
        state.switchCd = 0.4;
      }
      updateAI(state, dt);
    }
    updateMatch(state, dt);
  }
  input.endFrame();
  draw(state, ctx);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
