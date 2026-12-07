// ui.js — the scoreboard, the clock, the stamina bar and the screens
// that bookend a match: title, goal banner and full time.
import { TEAMS } from './config.js';

export function createUi() {
  const scoreboard = document.getElementById('scoreboard');
  const clockEl = document.getElementById('clock');
  const homeScoreEl = document.getElementById('home-score');
  const awayScoreEl = document.getElementById('away-score');
  const staminaFill = document.getElementById('stamina-fill');
  const banner = document.getElementById('banner');
  const bannerTitle = document.getElementById('banner-title');
  const bannerSub = document.getElementById('banner-sub');
  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlay-title');
  const overlayBody = document.getElementById('overlay-body');
  const overlayButton = document.getElementById('overlay-button');
  const statusEl = document.getElementById('status');

  let bannerTimer = 0;

  function formatClock(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    const m = Math.floor(s / 60);
    const rest = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
  }

  function showBanner(title, sub, ms) {
    bannerTitle.textContent = title;
    bannerSub.textContent = sub;
    banner.classList.add('show');
    bannerTimer = ms;
  }

  function hideBanner() {
    banner.classList.remove('show');
    bannerTimer = 0;
  }

  return {
    showTitle(onKickoff) {
      overlayTitle.textContent = 'Riverside Derby';
      overlayBody.innerHTML =
        'Five-a-side, ninety seconds, one winner.<br>' +
        'Move with <b>WASD</b> or the <b>arrow keys</b>. ' +
        '<b>Shift</b> sprints and drains stamina. ' +
        '<b>Space</b> passes to a teammate, <b>X</b> or a <b>mouse click</b> shoots at goal. ' +
        'Click the pitch to pass toward the pointer.';
      overlayButton.textContent = 'Kick off';
      overlay.classList.add('show');
      overlayButton.onclick = () => {
        overlay.classList.remove('show');
        onKickoff();
      };
    },
    showFullTime(home, away, onRestart) {
      const result =
        home > away ? 'Blues win the derby!' :
        away > home ? 'Reds take the derby.' :
        'Honours even — a derby draw.';
      overlayTitle.textContent = 'Full time';
      overlayBody.innerHTML =
        `<b>${TEAMS.blue.short} ${home} – ${away} ${TEAMS.red.short}</b><br>${result}`;
      overlayButton.textContent = 'Play again';
      overlay.classList.add('show');
      overlayButton.onclick = () => {
        overlay.classList.remove('show');
        onRestart();
      };
    },
    hideOverlay() {
      overlay.classList.remove('show');
    },
    updateScore(home, away) {
      homeScoreEl.textContent = String(home);
      awayScoreEl.textContent = String(away);
    },
    updateClock(secondsLeft) {
      clockEl.textContent = formatClock(secondsLeft);
      clockEl.classList.toggle('urgent', secondsLeft <= 10);
    },
    updateStamina(fraction) {
      staminaFill.style.width = `${Math.round(fraction * 100)}%`;
      staminaFill.classList.toggle('low', fraction < 0.3);
    },
    showGoalBanner(scorerShort, home, away) {
      showBanner('GOAL!', `${scorerShort} scores — ${TEAMS.blue.short} ${home} – ${away} ${TEAMS.red.short}`, 2600);
    },
    showSaveBanner() {
      showBanner('Saved!', 'The keeper gets a strong hand to it.', 1400);
    },
    tickBanner(dt) {
      if (bannerTimer > 0) {
        bannerTimer -= dt * 1000;
        if (bannerTimer <= 0) hideBanner();
      }
    },
    announce(text) {
      statusEl.textContent = text;
    },
  };
}
