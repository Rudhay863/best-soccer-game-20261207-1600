// render.js — everything the eye sees: the striped pitch with its marked
// areas, the two goals, the kits, the ball with its shadow, the crowd
// that jumps when a goal goes in, and the celebration confetti.
import { BALL, CROWD, PITCH, PLAYER, TEAMS } from './config.js';

// Crowd seats are fixed once, so the crowd never shuffles between frames.
export function buildCrowd() {
  const seats = [];
  const cy = (PITCH.top + PITCH.bottom) / 2;
  const rows = CROWD.rows;
  for (let side = 0; side < 2; side++) {
    const baseY = side === 0 ? PITCH.top - 34 : PITCH.bottom + 34;
    for (let r = 0; r < rows; r++) {
      for (let x = PITCH.left - 10; x <= PITCH.right + 10; x += CROWD.seatGap) {
        // Leave the corners and the middle of the stand clear for the
        // scoreboard sightlines; the stands hug the touchlines.
        seats.push({
          x: x + (Math.random() - 0.5) * 8,
          y: baseY + (side === 0 ? -r * 18 : r * 18),
          shirt: CROWD.shirts[(Math.random() * CROWD.shirts.length) | 0],
          phase: Math.random() * Math.PI * 2,
          excitement: 0,
        });
      }
    }
  }
  return seats;
}

export function exciteCrowd(seats, amount) {
  for (const seat of seats) seat.excitement = Math.min(1, seat.excitement + amount);
}

function drawPitch(ctx) {
  const { left, right, top, bottom } = PITCH;
  const w = right - left;
  const h = bottom - top;
  const cy = top + h / 2;
  const cx = left + w / 2;

  // Grass: alternating mowing stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8a3e';
    ctx.fillRect(left + (w / stripes) * i, top, w / stripes + 1, h);
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(left, top, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.lineTo(cx, bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes, six-yard boxes and penalty spots, both ends.
  for (const side of [1, -1]) {
    const gx = side === 1 ? left : right;
    const dir = side === 1 ? 1 : -1;
    ctx.strokeRect(gx, cy - 150, 150 * dir, 300);
    ctx.strokeRect(gx, cy - 78, 62 * dir, 156);
    ctx.beginPath();
    ctx.arc(gx + 105 * dir, cy, 46, side === 1 ? -Math.PI / 2.6 : Math.PI - Math.PI / 2.6, side === 1 ? Math.PI / 2.6 : Math.PI + Math.PI / 2.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(gx + 105 * dir, cy, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs, one per corner of the pitch.
  ctx.beginPath();
  ctx.arc(left, top, 18, 0, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(right, top, 18, Math.PI / 2, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(left, bottom, 18, -Math.PI / 2, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(right, bottom, 18, Math.PI, Math.PI * 1.5);
  ctx.stroke();
}

function drawGoals(ctx) {
  const cy = (PITCH.top + PITCH.bottom) / 2;
  for (const side of ['left', 'right']) {
    const x0 = side === 'left' ? PITCH.left - PITCH.goalDepth : PITCH.right;
    const x1 = side === 'left' ? PITCH.left : PITCH.right + PITCH.goalDepth;
    // Net: pale mesh inside the frame.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x0, cy - PITCH.goalHalfHeight, x1 - x0, PITCH.goalHalfHeight * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let gx = x0; gx <= x1; gx += 8) {
      ctx.beginPath();
      ctx.moveTo(gx, cy - PITCH.goalHalfHeight);
      ctx.lineTo(gx, cy + PITCH.goalHalfHeight);
      ctx.stroke();
    }
    for (let gy = cy - PITCH.goalHalfHeight; gy <= cy + PITCH.goalHalfHeight; gy += 8) {
      ctx.beginPath();
      ctx.moveTo(x0, gy);
      ctx.lineTo(x1, gy);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x0, cy - PITCH.goalHalfHeight);
    ctx.lineTo(x1, cy - PITCH.goalHalfHeight);
    ctx.lineTo(x1, cy + PITCH.goalHalfHeight);
    ctx.lineTo(x0, cy + PITCH.goalHalfHeight);
    ctx.stroke();
  }
}

function drawCrowd(ctx, seats, time, celebrating) {
  for (const seat of seats) {
    // Excitement decays; a goal makes the whole stand jump.
    seat.excitement = Math.max(0, seat.excitement - 0.0006);
    const jump = celebrating
      ? Math.abs(Math.sin(time * 9 + seat.phase)) * 14 * seat.excitement
      : Math.sin(time * 2 + seat.phase) * 1.5;
    ctx.fillStyle = seat.shirt;
    ctx.beginPath();
    ctx.arc(seat.x, seat.y - jump, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.arc(seat.x, seat.y + 4, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, player, controlled, time) {
  const team = TEAMS[player.team];
  // Control ring under the player you are driving.
  if (controlled) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.controlRingRadius + Math.sin(time * 6) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(player.x + 2, player.y + PLAYER.radius * 0.8, PLAYER.radius * 0.9, PLAYER.radius * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  // Kit: a shirt circle with a trim ring and a number.
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.kitTrim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER.radius - 1.5, 0, Math.PI * 2);
  ctx.stroke();
  // Facing tick, so a run reads as a direction.
  ctx.strokeStyle = team.kitTrim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(player.x + player.faceX * 6, player.y + player.faceY * 6);
  ctx.lineTo(player.x + player.faceX * (PLAYER.radius - 2), player.y + player.faceY * (PLAYER.radius - 2));
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.index + 1), player.x, player.y + 0.5);
  // Stamina arc for the controlled player, draining as they sprint.
  if (controlled) {
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius + 6, -Math.PI / 2, Math.PI * 1.5);
    ctx.stroke();
    ctx.strokeStyle = player.stamina > 30 ? '#4ade80' : '#f87171';
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius + 6, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * player.stamina) / PLAYER.staminaMax);
    ctx.stroke();
  }
}

function drawBall(ctx, ball) {
  const shadowScale = 1 - Math.min(0.45, ball.z / 260);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL.radius * 0.7, BALL.radius * shadowScale, BALL.radius * 0.4 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself rides `z` pixels above its shadow: a shot rises.
  const by = ball.y - ball.z;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL.radius - 0.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(ball.x, by, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x - 5, by - 4, 1.8, 0, Math.PI * 2);
  ctx.arc(ball.x + 5, by - 4, 1.8, 0, Math.PI * 2);
  ctx.arc(ball.x - 5, by + 4, 1.8, 0, Math.PI * 2);
  ctx.arc(ball.x + 5, by + 4, 1.8, 0, Math.PI * 2);
  ctx.fill();
  // Speed streaks when the ball really flies.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 500) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    const nx = ball.vx / speed;
    const ny = ball.vy / speed;
    ctx.beginPath();
    ctx.moveTo(ball.x - nx * 14, by - ny * 14);
    ctx.lineTo(ball.x - nx * 34, by - ny * 34);
    ctx.stroke();
  }
}

export function drawWorld(ctx, world, time) {
  ctx.clearRect(0, 0, PITCH.width, PITCH.height);
  // Deep green surround beyond the pitch, where the crowd sits.
  ctx.fillStyle = '#166534';
  ctx.fillRect(0, 0, PITCH.width, PITCH.height);
  drawCrowd(ctx, world.crowd, time, world.phase === 'goal');
  drawPitch(ctx);
  drawGoals(ctx);
  // Confetti and particles ride above the pitch.
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
  }
  ctx.globalAlpha = 1;
  const all = [...world.teams.blue, ...world.teams.red];
  // The ball's owner is drawn just after the ball, the rest by shirt.
  const sorted = all.slice().sort((a, b) => a.y - b.y);
  for (const player of sorted) {
    drawPlayer(ctx, player, player === world.controlled, time);
  }
  drawBall(ctx, world.ball);
}
