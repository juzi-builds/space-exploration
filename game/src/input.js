// input.js — keyboard and mouse, the charter's two hands. Keys steer the
// ship; the mouse drops a course marker and works the buttons.

export function createInput(canvas) {
  const state = {
    up: false, down: false, left: false, right: false,
    boost: false,
    scanPressed: false,
    actionPressed: false,
    pausePressed: false,
    restartPressed: false,
    marker: null,          // world-space course marker from a click
    markerScreen: null,
  };

  const keyMap = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
  };

  window.addEventListener('keydown', (e) => {
    if (keyMap[e.code]) { state[keyMap[e.code]] = true; e.preventDefault(); }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') state.boost = true;
    if (e.code === 'Space') { state.scanPressed = true; e.preventDefault(); }
    if (e.code === 'KeyE' || e.code === 'Enter') state.actionPressed = true;
    if (e.code === 'KeyP' || e.code === 'Escape') state.pausePressed = true;
    if (e.code === 'KeyR') state.restartPressed = true;
  });
  window.addEventListener('keyup', (e) => {
    if (keyMap[e.code]) state[keyMap[e.code]] = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') state.boost = false;
  });
  window.addEventListener('blur', () => {
    state.up = state.down = state.left = state.right = state.boost = false;
  });

  canvas.addEventListener('pointerdown', (e) => {
    state.markerScreen = { x: e.clientX, y: e.clientY };
  });

  return state;
}

// Called once per frame after the game has read the one-shot presses.
export function consumePresses(state) {
  state.scanPressed = false;
  state.actionPressed = false;
  state.pausePressed = false;
  state.restartPressed = false;
}
