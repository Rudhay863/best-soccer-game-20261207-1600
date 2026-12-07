// physics.js — the ball: rolling, friction, bounces, goal detection and
// the little hop a shot takes as it rises off the grass.
import { BALL, PITCH } from './config.js';

export function createBall() {
  return {
    x: (PITCH.left + PITCH.right) / 2,
    y: (PITCH.top + PITCH.bottom) / 2,
    vx: 0,
    vy: 0,
    // z is the ball's height above the grass, in pixels. A shot lifts it;
    // a rolling ball stays at z = 0.
    z: 0,
    vz: 0,
    owner: null, // the player dribbling it, or null when it is loose
    lastTouch: null,
    looseTimer: 0,
  };
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

// Kick the ball in a direction. `rise` lifts it off the grass, so a shot
// visibly climbs while it travels.
export function kickBall(ball, dirX, dirY, speed, rise = 0) {
  const len = Math.hypot(dirX, dirY) || 1;
  ball.vx = (dirX / len) * speed;
  ball.vy = (dirY / len) * speed;
  ball.vz = rise;
  ball.owner = null;
  ball.looseTimer = 0.12;
}

function goalMouthOpen(y) {
  const cy = (PITCH.top + PITCH.bottom) / 2;
  return Math.abs(y - cy) <= PITCH.goalHalfHeight;
}

// Step the ball one frame. Returns 'blue' or 'red' when a goal is scored,
// or null. The ball bounces off the touchlines and the goal-line outside
// the mouth, and sails into the net inside it.
export function stepBall(ball, dt) {
  if (ball.owner) {
    // Dribbling: the ball rides just ahead of its owner's run, and stays
    // on the grass inside the pitch — a carrier pinned on the goal line
    // cannot push the ball into the net without shooting it.
    const owner = ball.owner;
    ball.x = Math.min(
      Math.max(owner.x + owner.faceX * BALL.dribbleDistance, PITCH.left + BALL.radius),
      PITCH.right - BALL.radius,
    );
    ball.y = Math.min(
      Math.max(owner.y + owner.faceY * BALL.dribbleDistance, PITCH.top + BALL.radius),
      PITCH.bottom - BALL.radius,
    );
    ball.vx = 0;
    ball.vy = 0;
    ball.z = 0;
    ball.vz = 0;
    return null;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const damp = Math.exp(-BALL.frictionPerSecond * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (Math.abs(ball.vx) < 4) ball.vx = 0;
  if (Math.abs(ball.vy) < 4) ball.vy = 0;

  // Height: a shot climbs, gravity pulls it back to the grass.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= BALL.gravityPerSecond * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  if (ball.looseTimer > 0) ball.looseTimer -= dt;

  const cy = (PITCH.top + PITCH.bottom) / 2;

  // Top and bottom touchlines always bounce.
  if (ball.y < PITCH.top + BALL.radius) {
    ball.y = PITCH.top + BALL.radius;
    ball.vy = Math.abs(ball.vy) * 0.6;
  }
  if (ball.y > PITCH.bottom - BALL.radius) {
    ball.y = PITCH.bottom - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * 0.6;
  }

  // Left goal line: inside the mouth the ball is in the net (Red concedes,
  // so Blue scores); outside it, the wall bounces it back.
  if (ball.x < PITCH.left + BALL.radius) {
    if (goalMouthOpen(ball.y) && ball.x < PITCH.left - 2) return 'blue';
    ball.x = PITCH.left + BALL.radius;
    ball.vx = Math.abs(ball.vx) * 0.6;
  }
  // Right goal line: Blue concedes, Red scores.
  if (ball.x > PITCH.right - BALL.radius) {
    if (goalMouthOpen(ball.y) && ball.x > PITCH.right + 2) return 'red';
    ball.x = PITCH.right - BALL.radius;
    ball.vx = -Math.abs(ball.vx) * 0.6;
  }

  // The back of each net stops a ball that is already in.
  if (ball.x < PITCH.left - PITCH.goalDepth) {
    ball.x = PITCH.left - PITCH.goalDepth;
    ball.vx = Math.abs(ball.vx) * 0.3;
  }
  if (ball.x > PITCH.right + PITCH.goalDepth) {
    ball.x = PITCH.right + PITCH.goalDepth;
    ball.vx = -Math.abs(ball.vx) * 0.3;
  }
  return null;
}
