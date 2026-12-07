// input.js — keyboard and mouse state, plus one-frame action edges
// (pass pressed, shoot pressed) so the game loop never misses a tap.
export function createInput(canvas) {
  const keys = new Set();
  const state = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    passPressed: false,
    shootPressed: false,
    // Mouse aim: where the pointer is on the pitch, in canvas pixels.
    mouseX: 0,
    mouseY: 0,
    mouseInside: false,
    clicked: false,
    // Edge flags consumed once per frame by the game loop.
    _passEdge: false,
    _shootEdge: false,
    _clickEdge: false,
  };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
  };

  function refreshMove() {
    state.moveX = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
    state.moveY = (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0);
    if (state.moveX !== 0 && state.moveY !== 0) {
      const len = Math.hypot(state.moveX, state.moveY);
      state.moveX /= len;
      state.moveY /= len;
    }
    state.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const dir = KEYMAP[event.code];
    if (dir) {
      keys.add(dir);
      refreshMove();
      event.preventDefault();
    } else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      keys.add(event.code);
      refreshMove();
    } else if (event.code === 'Space') {
      state._passEdge = true;
      event.preventDefault();
    } else if (event.code === 'KeyX' || event.code === 'KeyK') {
      state._shootEdge = true;
      event.preventDefault();
    }
  });

  window.addEventListener('keyup', (event) => {
    const dir = KEYMAP[event.code];
    if (dir) {
      keys.delete(dir);
      refreshMove();
    } else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      keys.delete(event.code);
      refreshMove();
    }
  });

  window.addEventListener('blur', () => {
    keys.clear();
    refreshMove();
  });

  function trackMouse(event) {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    state.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
    state.mouseInside = true;
  }

  canvas.addEventListener('mousemove', trackMouse);
  canvas.addEventListener('mousedown', (event) => {
    trackMouse(event);
    state._clickEdge = true;
  });

  // The loop calls this once per frame; it turns edges into the
  // one-frame flags the game reads, then clears them.
  state.poll = function poll() {
    state.passPressed = state._passEdge;
    state.shootPressed = state._shootEdge;
    state.clicked = state._clickEdge;
    state._passEdge = false;
    state._shootEdge = false;
    state._clickEdge = false;
  };

  state.anyKey = function anyKey() {
    return keys.size > 0;
  };

  return state;
}
