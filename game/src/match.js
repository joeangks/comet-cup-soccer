// Match state: scoreboard, clock, kickoff, goals, restarts, full time.
// One job: run the match. Rendering lives in render.js, brains in ai.js.

import { PITCH, GOAL, CENTRE, MATCH_SECONDS, WIN_GOALS, PLAYER_R, BALL_R, BALL, TEAMS, FORMATION } from './config.js';
import { stepBall, movePlayer, separatePlayers, bounceOffPosts, deflectLooseBall } from './physics.js';

const CONFETTI_COLORS = ['#facc15', '#ffffff', '#2563eb', '#dc2626', '#22c55e'];

function makePlayers() {
  const players = [];
  for (let team = 0; team < 2; team++) {
    for (let i = 0; i < FORMATION.length; i++) {
      const spot = FORMATION[i];
      const x = TEAMS[team].attack === 1 ? PITCH.x + spot.x : PITCH.x + PITCH.w - spot.x;
      players.push({
        team, idx: i, role: spot.role,
        x, y: spot.y, homeX: x, homeY: spot.y,
        vx: 0, vy: 0, faceX: TEAMS[team].attack, faceY: 0,
        stamina: 100, tackleCd: 0, decideCd: 0,
      });
    }
  }
  return players;
}

/** A fresh match, ready for kickoff. */
export function createMatch() {
  const state = {
    players: makePlayers(),
    ball: { x: CENTRE.x, y: CENTRE.y, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: 0 },
    score: [0, 0],
    clock: MATCH_SECONDS,
    phase: 'kickoff', // kickoff | play | goal | throwin | goalkick | fulltime
    phaseT: 0,
    kickoffTeam: 0,
    controlled: null,
    crowd: 0, // crowd excitement, 0..1, decays after a goal
    particles: [],
    banner: null, // { text, sub, t, dur }
    paused: false,
    time: 0,
    switchCd: 0,
    winner: null,
  };
  resetPositions(state, 0);
  state.controlled = state.players[4]; // home forward takes the kickoff
  showBanner(state, 'KICK OFF', 'Comets vs Foxes — first to 3, or 2:00', 1.2);
  return state;
}

/** Line the teams up for a kickoff; `team` takes the ball at the centre. */
export function resetPositions(state, team) {
  for (const p of state.players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.stamina = Math.max(p.stamina, 60);
    p.faceX = TEAMS[p.team].attack;
    p.faceY = 0;
  }
  const taker = state.players.find((p) => p.team === team && p.role === 'FW');
  state.ball.x = CENTRE.x;
  state.ball.y = CENTRE.y;
  state.ball.z = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.owner = taker;
  state.ball.lastTouch = team;
  state.kickoffTeam = team;
  state.controlled = team === 0 ? taker : state.players[4];
}

export function showBanner(state, text, sub, dur) {
  state.banner = { text, sub: sub || '', t: 0, dur };
}

function burstConfetti(state, x, y, team) {
  for (let i = 0; i < 90; i++) {
    state.particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 420,
      vy: -Math.random() * 320 - 40,
      color: i % 3 === 0 ? TEAMS[team].color : CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      life: 1.4 + Math.random() * 0.8,
      size: 3 + Math.random() * 4,
    });
  }
}

/** A goal was scored: celebrate, then kick off again or end the match. */
function onGoal(state, scoringTeam) {
  state.score[scoringTeam] += 1;
  state.crowd = 1;
  state.phase = 'goal';
  state.phaseT = 0;
  state.ball.owner = null;
  state.ball.vx = 0; // the ball stays in the net; it must not score twice
  state.ball.vy = 0;
  state.ball.vz = 0;
  burstConfetti(state, state.ball.x, state.ball.y, scoringTeam);
  const scorer = TEAMS[scoringTeam].name;
  showBanner(state, 'GOAL!', `${scorer} score — ${state.score[0]} : ${state.score[1]}`, 2.4);
  if (state.score[scoringTeam] >= WIN_GOALS || state.clock <= 0) {
    state.winner = scoringTeam;
  }
}

/** The ball crossed a touchline: a throw-in for the other team. */
function onThrowIn(state) {
  const team = 1 - state.ball.lastTouch;
  const taker = nearestPlayer(state, state.ball.x, state.ball.y, team);
  state.ball.x = Math.max(PITCH.x + 10, Math.min(PITCH.x + PITCH.w - 10, state.ball.x));
  state.ball.y = state.ball.y < CENTRE.y ? PITCH.y + 4 : PITCH.y + PITCH.h - 4;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.owner = taker;
  state.phase = 'throwin';
  state.phaseT = 0;
  showBanner(state, 'THROW-IN', `${TEAMS[team].name} ball`, 0.9);
}

/** The ball crossed a goal line outside the mouth: a goal kick. */
function onGoalKick(state) {
  // The defending team of the goal the ball went behind takes the kick.
  const behindRight = state.ball.x > CENTRE.x;
  const defending = behindRight ? 1 : 0; // Foxes defend the right goal
  const gk = state.players.find((p) => p.team === defending && p.role === 'GK');
  state.ball.x = gk.x + TEAMS[defending].attack * 30;
  state.ball.y = gk.y;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.owner = gk;
  state.phase = 'goalkick';
  state.phaseT = 0;
  showBanner(state, 'GOAL KICK', `${TEAMS[defending].name} restart`, 0.9);
}

export function nearestPlayer(state, x, y, team) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== team) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** Pick the pass target: furthest forward, most open teammate. */
export function bestPassTarget(state, passer) {
  const attack = TEAMS[passer.team].attack;
  let best = null;
  let bestScore = -Infinity;
  for (const p of state.players) {
    if (p.team !== passer.team || p === passer) continue;
    const forward = (p.x - passer.x) * attack;
    let nearestOpp = Infinity;
    for (const o of state.players) {
      if (o.team === passer.team) continue;
      nearestOpp = Math.min(nearestOpp, Math.hypot(o.x - p.x, o.y - p.y));
    }
    const s = forward * 1.6 + Math.min(nearestOpp, 160);
    if (s > bestScore) {
      bestScore = s;
      best = p;
    }
  }
  return best;
}

/** Pass to a teammate (or a spot): the ball travels, lofted when far. */
export function tryPass(state, passer, tx, ty) {
  const ball = state.ball;
  if (ball.owner !== passer) return false;
  const dx = tx - passer.x;
  const dy = ty - passer.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return false;
  ball.owner = null;
  ball.lastTouch = passer.team;
  const speed = Math.min(BALL.passSpeed, 240 + d * 0.55);
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = d > 260 ? 120 : 40; // long passes lift off the grass
  passer.faceX = dx / d;
  passer.faceY = dy / d;
  return true;
}

/** Shoot at the opposing goal: the ball rises as it flies. */
export function tryShoot(state, shooter) {
  const ball = state.ball;
  if (ball.owner !== shooter) return false;
  const attack = TEAMS[shooter.team].attack;
  const goalX = attack === 1 ? PITCH.x + PITCH.w : PITCH.x;
  const gk = state.players.find((p) => p.team !== shooter.team && p.role === 'GK');
  // Aim away from the keeper: pick the far corner from where the keeper stands.
  const aimY = gk.y > CENTRE.y
    ? CENTRE.y - GOAL.halfWidth * 0.85
    : CENTRE.y + GOAL.halfWidth * 0.85;
  const dx = goalX - shooter.x;
  const dy = aimY - shooter.y;
  const d = Math.hypot(dx, dy);
  ball.owner = null;
  ball.lastTouch = shooter.team;
  ball.vx = (dx / d) * BALL.shotSpeed;
  ball.vy = (dy / d) * BALL.shotSpeed;
  ball.vz = BALL.shotLift; // a shot rises
  shooter.faceX = dx / d;
  shooter.faceY = dy / d;
  return true;
}

/** Hand control to the teammate nearest the ball. */
export function switchControl(state) {
  const next = nearestPlayer(state, state.ball.x, state.ball.y, 0);
  if (next && next !== state.controlled) state.controlled = next;
}

/** A loose, slow ball is claimed by the nearest player who reaches it. */
function claimLooseBall(state) {
  const ball = state.ball;
  if (ball.owner) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.claimSpeed || ball.z > 12) return;
  for (const p of state.players) {
    if (Math.hypot(p.x - ball.x, p.y - ball.y) < PLAYER_R + BALL_R + 3) {
      ball.owner = p;
      ball.lastTouch = p.team;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      if (p.team === 0) state.controlled = p;
      return;
    }
  }
}

/** Opponents near the carrier try a tackle; a steal pops the ball loose. */
function tryTackles(state, dt) {
  const ball = state.ball;
  if (!ball.owner) return;
  for (const p of state.players) {
    p.tackleCd = Math.max(0, p.tackleCd - dt);
    if (p.team === ball.owner.team || p.tackleCd > 0) continue;
    if (Math.hypot(p.x - ball.owner.x, p.y - ball.owner.y) < 20) {
      p.tackleCd = 1.1;
      if (Math.random() < 0.45) {
        ball.owner = null;
        ball.lastTouch = p.team;
        ball.vx = (Math.random() - 0.5) * 260;
        ball.vy = (Math.random() - 0.5) * 260;
        ball.vz = 60;
      }
    }
  }
}

/** Advance the match one step: clock, ball, goals, restarts, banners. */
export function updateMatch(state, dt) {
  state.time += dt;
  state.crowd = Math.max(0, state.crowd - dt * 0.25);
  if (state.banner) {
    state.banner.t += dt;
    if (state.banner.t > state.banner.dur) state.banner = null;
  }
  for (const pt of state.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 500 * dt;
    pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);

  if (state.phase === 'fulltime') return;
  state.phaseT += dt;

  if (state.phase === 'kickoff' && state.phaseT > 1.0) {
    state.phase = 'play';
  } else if (state.phase === 'goal' && state.phaseT > 2.6) {
    if (state.winner !== null) {
      endMatch(state);
    } else {
      // The conceding team kicks off: the team that did NOT just score.
      resetPositions(state, state.lastScorer === 0 ? 1 : 0);
      state.phase = 'kickoff';
      state.phaseT = 0;
      showBanner(state, 'KICK OFF', '', 1.0);
    }
  } else if ((state.phase === 'throwin' || state.phase === 'goalkick') && state.phaseT > 0.9) {
    state.phase = 'play';
  }

  if (state.phase === 'play') {
    state.clock = Math.max(0, state.clock - dt);
    if (state.clock <= 0) {
      endMatch(state);
      return;
    }
  }

  // The ball rides with its owner; otherwise it rolls free.
  const ball = state.ball;
  if (ball.owner) {
    const o = ball.owner;
    ball.x = o.x + o.faceX * (PLAYER_R + BALL_R - 2);
    ball.y = o.y + o.faceY * (PLAYER_R + BALL_R - 2);
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
  } else {
    stepBall(ball, dt);
    bounceOffPosts(ball);
    deflectLooseBall(ball, state.players);
    claimLooseBall(state);
  }

  // Goal? Only while play runs: the ball stays in the net during the
  // celebration and must not score twice. It must cross the line inside
  // the mouth and stay low.
  if (state.phase === 'play' && !ball.owner && ball.z < 40) {
    if (ball.x < PITCH.x - 2 && Math.abs(ball.y - CENTRE.y) < GOAL.halfWidth) {
      state.lastScorer = 1; // Foxes attack the left goal
      onGoal(state, 1);
      return;
    }
    if (ball.x > PITCH.x + PITCH.w + 2 && Math.abs(ball.y - CENTRE.y) < GOAL.halfWidth) {
      state.lastScorer = 0; // Comets attack the right goal
      onGoal(state, 0);
      return;
    }
  }

  // Out of bounds: touchline or goal line outside the mouth.
  if (!ball.owner && state.phase === 'play') {
    if (ball.y < PITCH.y - 2 || ball.y > PITCH.y + PITCH.h + 2) {
      onThrowIn(state);
    } else if (
      (ball.x < PITCH.x - 2 || ball.x > PITCH.x + PITCH.w + 2) &&
      Math.abs(ball.y - CENTRE.y) >= GOAL.halfWidth
    ) {
      onGoalKick(state);
    }
  }

  // Nobody runs during kickoff, celebrations or restarts: freeze the players.
  for (const p of state.players) {
    if (state.phase !== 'play') {
      p.vx = 0;
      p.vy = 0;
    }
    movePlayer(p, dt);
  }
  separatePlayers(state.players);
  tryTackles(state, dt);
}

/** The whistle: freeze play and show the result. */
function endMatch(state) {
  state.phase = 'fulltime';
  state.phaseT = 0;
  state.ball.owner = null;
  const [a, b] = state.score;
  state.winner = a === b ? null : a > b ? 0 : 1;
  const result = a === b
    ? `DRAW — ${a} : ${b}`
    : `${TEAMS[state.winner].name} WIN — ${a} : ${b}`;
  showBanner(state, 'FULL TIME', `${result} · press R to play again`, 999);
}

/** Restart the whole match from 0–0. */
export function restartMatch(state) {
  const fresh = createMatch();
  Object.assign(state, fresh);
}

export function clockText(state) {
  const s = Math.max(0, Math.ceil(state.clock));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
