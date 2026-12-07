// main.js — the match itself: the loop, the phases (title, play, goal,
// full time), passing and shooting, switching control to the player
// nearest the ball, and the reset that starts every kickoff.
import { BALL, MATCH, PITCH, PLAYER, TEAMS } from './config.js';
import { createInput } from './input.js';
import { createBall, kickBall, stepBall } from './physics.js';
import {
  createTeams,
  homeSpot,
  playerSpeed,
  spendStamina,
  steerPlayer,
  stepAi,
  tryTackles,
  tryTrap,
} from './players.js';
import { buildCrowd, drawWorld, exciteCrowd } from './render.js';
import { createAudio } from './audio.js';
import { createUi } from './ui.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = PITCH.width;
canvas.height = PITCH.height;

const input = createInput(canvas);
const audio = createAudio();
const ui = createUi();

const world = {
  teams: createTeams(),
  ball: createBall(),
  crowd: buildCrowd(),
  particles: [],
  phase: 'title', // title | play | goal | fulltime
  phaseTimer: 0,
  score: { blue: 0, red: 0 },
  clock: MATCH.durationSeconds,
  controlled: null,
  lastScorer: null,
  goalFlash: 0,
  // Seconds after a kickoff during which no tackle can land: the taker
  // gets a moment to look up and pick a pass.
  kickoffGrace: 0,
};

function allPlayers() {
  return [...world.teams.blue, ...world.teams.red];
}

// Put every player on their home spot, facing the goal they attack, and
// the ball on the centre spot for a kickoff.
function resetForKickoff(kickoffTeam) {
  const ball = world.ball;
  for (const teamName of ['blue', 'red']) {
    for (const player of world.teams[teamName]) {
      const home = homeSpot(player, { x: (PITCH.left + PITCH.right) / 2, y: (PITCH.top + PITCH.bottom) / 2 });
      player.x = home.x;
      player.y = home.y;
      player.vx = 0;
      player.vy = 0;
      player.stamina = PLAYER.staminaMax;
      player.tackleCooldown = 0;
      player.faceX = TEAMS[teamName].attacksRight ? 1 : -1;
      player.faceY = 0;
    }
  }
  ball.x = (PITCH.left + PITCH.right) / 2;
  ball.y = (PITCH.top + PITCH.bottom) / 2;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.lastTouch = null;
  // The team that conceded kicks off: their nearest forward starts with it.
  const kickoffSide = world.teams[kickoffTeam];
  const forward = kickoffSide.find((p) => p.role === 'forward');
  ball.owner = forward;
  forward.x = ball.x - (TEAMS[kickoffTeam].attacksRight ? 30 : -30);
  forward.y = ball.y;
  world.controlled = nearestBlueToBall();
  world.particles = [];
  world.kickoffGrace = 2.0;
}

// The player you drive is always the Blue nearest the ball, so control
// follows the play instead of sticking to one shirt.
function nearestBlueToBall() {
  const ball = world.ball;
  let best = world.teams.blue[0];
  let bestDist = Infinity;
  for (const player of world.teams.blue) {
    const dist = Math.hypot(player.x - ball.x, player.y - ball.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = player;
    }
  }
  return best;
}

function spawnConfetti(x, y, color) {
  for (let i = 0; i < 90; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 120 + Math.random() * 320;
    world.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 120,
      color: color || ['#facc15', '#f8fafc', '#38bdf8', '#f472b6'][(Math.random() * 4) | 0],
      life: 1.6 + Math.random() * 0.8,
      maxLife: 2.4,
    });
  }
}

function stepParticles(dt) {
  for (const p of world.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 420 * dt;
    p.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
}

// Passing: pick the teammate the move points at — the one best aligned
// with the run direction (or the mouse), ahead of the ball — and roll it
// to their feet. A pass travels; it is not a teleport.
function doPass() {
  const ball = world.ball;
  const passer = ball.owner;
  if (!passer || passer.team !== 'blue') return;
  let dirX = passer.faceX;
  let dirY = passer.faceY;
  if (input.mouseInside) {
    dirX = input.mouseX - ball.x;
    dirY = input.mouseY - ball.y;
    if (Math.hypot(dirX, dirY) < 10) {
      dirX = passer.faceX;
      dirY = passer.faceY;
    }
  } else if (input.moveX !== 0 || input.moveY !== 0) {
    dirX = input.moveX;
    dirY = input.moveY;
  }
  const len = Math.hypot(dirX, dirY) || 1;
  dirX /= len;
  dirY /= len;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of world.teams.blue) {
    if (mate === passer) continue;
    const dx = mate.x - ball.x;
    const dy = mate.y - ball.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) continue;
    const alignment = (dx * dirX + dy * dirY) / dist;
    if (alignment < 0.1) continue;
    // Prefer a well-aligned teammate, but not one standing on top of you.
    const score = alignment * 2 - dist / 900;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) return;
  const dx = best.x - ball.x;
  const dy = best.y - ball.y;
  const dist = Math.hypot(dx, dy);
  const speed = Math.min(BALL.passSpeed, 380 + dist * 0.9);
  kickBall(ball, dx, dy, speed, 0);
  ball.lastTouch = passer;
  audio.pass();
  ui.announce(`Pass to number ${best.index + 1}`);
}

// Shooting: aim at the far goal, biased by where you point, and lift the
// ball so the shot visibly rises off the grass.
function doShoot() {
  const ball = world.ball;
  const shooter = ball.owner;
  if (!shooter || shooter.team !== 'blue') return;
  const goalX = TEAMS.blue.attacksRight ? PITCH.right : PITCH.left;
  const cy = (PITCH.top + PITCH.bottom) / 2;
  let aimY = cy;
  if (input.mouseInside) {
    aimY = Math.min(Math.max(input.mouseY, cy - PITCH.goalHalfHeight + 14), cy + PITCH.goalHalfHeight - 14);
  } else if (input.moveY !== 0) {
    aimY = cy + input.moveY * PITCH.goalHalfHeight * 0.6;
  }
  const dx = goalX - ball.x;
  const dy = aimY - ball.y;
  kickBall(ball, dx, dy, BALL.shootSpeed, BALL.shotRiseSpeed);
  ball.lastTouch = shooter;
  audio.kick(1);
  ui.announce('Shot on goal!');
}

// Mouse click on the pitch: shoot when close to the goal, pass otherwise.
function doClickAction() {
  if (!world.ball.owner || world.ball.owner.team !== 'blue') return;
  const goalX = TEAMS.blue.attacksRight ? PITCH.right : PITCH.left;
  const distToGoal = Math.abs(world.ball.x - goalX);
  if (distToGoal < 320) doShoot();
  else doPass();
}

function onGoal(scoringTeam) {
  world.score[scoringTeam]++;
  world.lastScorer = scoringTeam;
  world.phase = 'goal';
  world.phaseTimer = MATCH.goalCelebrationSeconds;
  world.goalFlash = 1;
  const goalX = scoringTeam === 'blue' ? PITCH.right : PITCH.left;
  const cy = (PITCH.top + PITCH.bottom) / 2;
  spawnConfetti(goalX, cy, scoringTeam === 'blue' ? '#38bdf8' : '#f87171');
  exciteCrowd(world.crowd, 1);
  audio.goalCheer();
  ui.updateScore(world.score.blue, world.score.red);
  ui.showGoalBanner(TEAMS[scoringTeam].short, world.score.blue, world.score.red);
  ui.announce(
    `Goal! ${TEAMS[scoringTeam].name} score. ${TEAMS.blue.short} ${world.score.blue}, ${TEAMS.red.short} ${world.score.red}.`,
  );
}

function endMatch() {
  world.phase = 'fulltime';
  world.ball.owner = null;
  audio.whistle(true);
  ui.showFullTime(world.score.blue, world.score.red, () => startMatch());
  ui.announce(
    `Full time. ${TEAMS.blue.short} ${world.score.blue}, ${TEAMS.red.short} ${world.score.red}.`,
  );
}

function startMatch() {
  world.score.blue = 0;
  world.score.red = 0;
  world.clock = MATCH.durationSeconds;
  world.phase = 'play';
  world.phaseTimer = 0;
  ui.updateScore(0, 0);
  ui.updateClock(world.clock);
  resetForKickoff('blue');
  audio.whistle(false);
  ui.announce('Kick off! Riverside Derby is under way.');
}

function stepPlay(dt) {
  const ball = world.ball;
  world.clock -= dt;
  if (world.clock <= 0) {
    world.clock = 0;
    ui.updateClock(0);
    endMatch();
    return;
  }

  // Drive the controlled Blue.
  const controlled = world.controlled;
  const sprinting = input.sprint;
  const canSprint = spendStamina(controlled, sprinting, dt);
  const speed = playerSpeed(controlled, sprinting && canSprint);
  if (input.moveX !== 0 || input.moveY !== 0) {
    const tx = controlled.x + input.moveX * 40;
    const ty = controlled.y + input.moveY * 40;
    steerPlayer(controlled, tx, ty, speed, dt);
  } else {
    controlled.vx *= Math.exp(-8 * dt);
    controlled.vy *= Math.exp(-8 * dt);
    controlled.x += controlled.vx * dt;
    controlled.y += controlled.vy * dt;
  }

  // Everyone else thinks for themselves.
  stepAi(world.teams.red, ball, dt);
  const otherBlues = world.teams.blue.filter((p) => p !== controlled);
  stepAi(otherBlues, ball, dt);
  for (const player of otherBlues) spendStamina(player, false, dt);

  // Actions on the ball.
  if (input.passPressed) doPass();
  if (input.shootPressed) doShoot();
  if (input.clicked) doClickAction();

  // The ball, the tackles and the traps.
  const scorer = stepBall(ball, dt);
  if (scorer) {
    onGoal(scorer);
    return;
  }
  if (world.kickoffGrace > 0) world.kickoffGrace -= dt;
  else tryTackles(allPlayers(), ball, dt);
  tryTrap(allPlayers(), ball);

  // Control follows the ball: whoever is nearest on your side.
  if (ball.owner && ball.owner.team === 'blue') world.controlled = ball.owner;
  else world.controlled = nearestBlueToBall();

  ui.updateClock(world.clock);
  ui.updateStamina(world.controlled.stamina / PLAYER.staminaMax);
}

function step(dt) {
  input.poll();
  if (world.phase === 'play') stepPlay(dt);
  else if (world.phase === 'goal') {
    world.phaseTimer -= dt;
    stepParticles(dt);
    // The crowd keeps bouncing through the celebration.
    for (const seat of world.crowd) seat.excitement = Math.max(seat.excitement, 0.7);
    if (world.phaseTimer <= 0) {
      world.phase = 'play';
      world.phaseTimer = MATCH.kickoffPauseSeconds;
      resetForKickoff(world.lastScorer === 'blue' ? 'red' : 'blue');
    }
  } else if (world.phase === 'fulltime') {
    stepParticles(dt);
  }
  ui.tickBanner(dt);
}

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  step(dt);
  drawWorld(ctx, world, now / 1000);
  requestAnimationFrame(frame);
}

// Title screen first; the match starts on the button, Enter, or a click.
ui.showTitle(() => {
  audio.unlock();
  startMatch();
});
window.addEventListener('keydown', (event) => {
  if (event.code === 'Enter' && world.phase === 'title') {
    audio.unlock();
    ui.hideOverlay();
    startMatch();
  } else if (event.code === 'KeyR' && world.phase === 'fulltime') {
    ui.hideOverlay();
    startMatch();
  } else if (event.code === 'KeyM') {
    audio.toggleMute();
  }
});
canvas.addEventListener('mousedown', () => {
  if (world.phase === 'title') {
    audio.unlock();
    ui.hideOverlay();
    startMatch();
  }
});

// A small handle for the maker's own playtests: drive the match to a
// goal, a save or full time without playing every second by hand.
window.SOCCER = {
  world,
  scoreGoal(team) {
    if (world.phase !== 'play') return false;
    onGoal(team);
    return true;
  },
  setClock(seconds) {
    world.clock = seconds;
    ui.updateClock(seconds);
  },
  start() {
    if (world.phase === 'title') {
      ui.hideOverlay();
      startMatch();
    }
  },
};

resetForKickoff('blue');
requestAnimationFrame(frame);
