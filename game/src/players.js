// players.js — the ten players: who they are, where they run, how the
// computer team thinks, and the stamina that makes sprinting a choice.
import { BALL, FORMATION, PITCH, PLAYER, TEAMS } from './config.js';

let nextId = 1;

export function createPlayer(team, index) {
  const spot = FORMATION[index];
  return {
    id: nextId++,
    team,
    index,
    role: spot.role,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    faceX: team === 'blue' ? 1 : -1,
    faceY: 0,
    stamina: PLAYER.staminaMax,
    tackleCooldown: 0,
    // How long this player has held a tackle challenge on the carrier.
    // A steal needs a sustained challenge, not a brush past.
    tackleHold: 0,
    // How hard this player is pressing the ball right now (0..1).
    press: 0,
  };
}

export function createTeams() {
  const blue = FORMATION.map((_, i) => createPlayer('blue', i));
  const red = FORMATION.map((_, i) => createPlayer('red', i));
  return { blue, red };
}

// Home spot for a player, shifted toward the ball so the shape stays
// compact instead of standing on painted dots.
export function homeSpot(player, ball) {
  const spot = FORMATION[player.index];
  const spanX = PITCH.right - PITCH.left;
  const spanY = PITCH.bottom - PITCH.top;
  const attacksRight = TEAMS[player.team].attacksRight;
  let hx = PITCH.left + spanX * (attacksRight ? spot.x : 1 - spot.x);
  const hy = PITCH.top + spanY * spot.y;
  // The whole shape leans toward the ball, keepers barely move.
  const lean = player.role === 'keeper' ? 0.08 : 0.3;
  hx += (ball.x - hx) * lean;
  return { x: hx, y: hy };
}

// Keep a player inside the pitch (keepers may step into their goal mouth).
export function clampToPitch(player) {
  const margin = PLAYER.radius;
  const inMouth =
    Math.abs(player.y - (PITCH.top + PITCH.bottom) / 2) <= PITCH.goalHalfHeight;
  const minX = player.role === 'keeper' && inMouth
    ? PITCH.left - PITCH.goalDepth + margin
    : PITCH.left + margin;
  const maxX = player.role === 'keeper' && inMouth
    ? PITCH.right + PITCH.goalDepth - margin
    : PITCH.right - margin;
  player.x = Math.min(Math.max(player.x, minX), maxX);
  player.y = Math.min(Math.max(player.y, PITCH.top + margin), PITCH.bottom - margin);
}

// Move a player toward a target at a capped speed, with acceleration so
// turns feel weighty instead of teleporting.
export function steerPlayer(player, targetX, targetY, speed, dt) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) {
    player.vx *= Math.exp(-8 * dt);
    player.vy *= Math.exp(-8 * dt);
    return;
  }
  const wantX = (dx / dist) * speed;
  const wantY = (dy / dist) * speed;
  player.vx += (wantX - player.vx) * Math.min(1, (PLAYER.accel / speed) * dt);
  player.vy += (wantY - player.vy) * Math.min(1, (PLAYER.accel / speed) * dt);
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  if (Math.hypot(player.vx, player.vy) > 12) {
    player.faceX = player.vx / Math.hypot(player.vx, player.vy);
    player.faceY = player.vy / Math.hypot(player.vx, player.vy);
  }
  clampToPitch(player);
}

// Sprinting drains stamina; walking and standing win it back. A tired
// player runs at walk speed until the bar recovers.
export function spendStamina(player, sprinting, dt) {
  if (sprinting && player.stamina > 0) {
    player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrainPerSecond * dt);
  } else {
    player.stamina = Math.min(
      PLAYER.staminaMax,
      player.stamina + PLAYER.staminaRegenPerSecond * dt,
    );
  }
  return player.stamina > 1;
}

export function playerSpeed(player, sprinting) {
  if (sprinting && player.stamina > 1) return PLAYER.sprintSpeed;
  return PLAYER.walkSpeed;
}

// The computer side, one frame. Two nearest outfielders press the ball
// carrier, the keeper shadows the ball along the goal line, everyone else
// holds the shape and leans toward the ball.
export function stepAi(teamPlayers, ball, dt) {
  const carrier = ball.owner;
  const ballThreat = carrier && carrier.team !== teamPlayers[0].team;
  const pressers = [...teamPlayers]
    .filter((p) => p.role !== 'keeper')
    .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));

  for (const player of teamPlayers) {
    if (player.tackleCooldown > 0) player.tackleCooldown -= dt;
    const speed = playerSpeed(player, false);
    if (player.role === 'keeper') {
      const cy = (PITCH.top + PITCH.bottom) / 2;
      const guardX = player.team === 'blue'
        ? PITCH.left + 26
        : PITCH.right - 26;
      // The keeper steps out a little when the ball is close, and tracks
      // the ball's height along the line.
      const closeness = 1 - Math.min(1, Math.abs(ball.x - guardX) / 500);
      const targetY = cy + (ball.y - cy) * (0.55 + 0.25 * closeness);
      steerPlayer(player, guardX + (player.team === 'blue' ? closeness * 18 : -closeness * 18), targetY, speed * 0.9, dt);
      continue;
    }
    const rank = pressers.indexOf(player);
    if (ballThreat && rank < 1) {
      // Press: one chaser hunts the carrier, from the goal side, at a
      // shade under the carrier's walk speed — a walking carrier can
      // hold them off, a sprinting one escapes, and a pass beats them.
      const goalX = player.team === 'blue' ? PITCH.left : PITCH.right;
      const chaseX = ball.x + (goalX - ball.x) * 0.06;
      steerPlayer(player, chaseX, ball.y, speed * 0.98, dt);
      player.press = 1;
    } else if (ballThreat && rank === 1) {
      // The second-nearest holds the lane between the carrier and goal.
      const goalX = player.team === 'blue' ? PITCH.left : PITCH.right;
      const laneX = ball.x + (goalX - ball.x) * 0.35;
      const laneY = (ball.y + (PITCH.top + PITCH.bottom) / 2) / 2;
      steerPlayer(player, laneX, laneY, speed * 0.85, dt);
      player.press = 0.5;
    } else if (!ball.owner && rank === 0) {
      // Loose ball: the nearest player goes and gets it.
      steerPlayer(player, ball.x, ball.y, speed * 1.02, dt);
      player.press = 1;
    } else {
      const home = homeSpot(player, ball);
      steerPlayer(player, home.x, home.y, speed * 0.75, dt);
      player.press = 0;
    }
  }
}

// A defender close enough to the carrier wins the ball — but only after
// holding the challenge for a beat, so a carrier who passes or sprints
// away in time keeps it. The ball pops loose with a little deflection,
// and the tackler needs a breather before the next challenge.
export function tryTackles(defenders, ball, dt) {
  if (!ball.owner) return null;
  const carrier = ball.owner;
  for (const defender of defenders) {
    if (defender.team === carrier.team) continue;
    if (defender.tackleCooldown > 0) continue;
    const dist = Math.hypot(defender.x - ball.x, defender.y - ball.y);
    if (dist < PLAYER.tackleRange + BALL.radius) {
      defender.tackleHold += dt;
      if (defender.tackleHold < 0.4) continue;
      defender.tackleHold = 0;
      defender.tackleCooldown = PLAYER.tackleCooldownSeconds;
      const away = Math.atan2(ball.y - defender.y, ball.x - defender.x);
      const spread = (Math.random() - 0.5) * 1.2;
      const dirX = Math.cos(away + spread);
      const dirY = Math.sin(away + spread);
      ball.owner = null;
      ball.vx = dirX * 260;
      ball.vy = dirY * 260;
      ball.looseTimer = 0.15;
      ball.lastTouch = defender;
      return defender;
    } else {
      // Out of range: the challenge resets, so a fresh approach starts over.
      defender.tackleHold = 0;
    }
  }
  return null;
}

// Whoever stands closest to a loose ball claims it when it is slow
// enough to trap.
export function tryTrap(players, ball) {
  if (ball.owner || ball.looseTimer > 0) return null;
  if (Math.hypot(ball.vx, ball.vy) > 420) return null;
  let best = null;
  let bestDist = BALL.trapDistance;
  for (const player of players) {
    const dist = Math.hypot(player.x - ball.x, player.y - ball.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = player;
    }
  }
  if (best) {
    ball.owner = best;
    ball.lastTouch = best;
    ball.vx = 0;
    ball.vy = 0;
  }
  return best;
}
