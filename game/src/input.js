// Keyboard input: arrows / WASD / vi keys move, digits answer the encounter menu,
// H uses herbs, P pauses, Enter/Space confirms, R restarts after the run ends.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_HERB = 4;
export const ACTION_RESTART = 8;

const MOVES = {
  ArrowUp: [0, -1], KeyW: [0, -1], KeyK: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1], KeyJ: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], KeyH: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0], KeyL: [1, 0],
  KeyY: [-1, -1], KeyU: [1, -1], KeyB: [-1, 1], KeyN: [1, 1],
};

export function createInput(target) {
  let direction = [0, 0];
  let actions = 0;
  let choice = 0; // 1..4 while the encounter menu is open, else 0
  const queue = [];

  function onKey(event) {
    if (event.repeat) return;
    if (MOVES[event.code]) {
      direction = MOVES[event.code];
      queue.push(direction);
      event.preventDefault();
      return;
    }
    if (event.code === 'Space' || event.code === 'Enter') { actions |= ACTION_CONFIRM; event.preventDefault(); }
    else if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    else if (event.code === 'KeyR') actions |= ACTION_RESTART;
    else if (event.code === 'KeyH') actions |= ACTION_HERB;
    else if (event.code === 'Digit1' || event.code === 'Numpad1') choice = 1;
    else if (event.code === 'Digit2' || event.code === 'Numpad2') choice = 2;
    else if (event.code === 'Digit3' || event.code === 'Numpad3') choice = 3;
    else if (event.code === 'Digit4' || event.code === 'Numpad4') choice = 4;
  }

  // Keys are read on the window: the canvas never takes keyboard focus on
  // its own, so listening on it alone would swallow every keypress.
  window.addEventListener('keydown', onKey);
  // A click on the canvas is a confirm (start / restart); movement stays keyboard-only.
  target.addEventListener('mousedown', () => { actions |= ACTION_CONFIRM; });

  return {
    takeDirection() {
      const next = queue.shift();
      if (next) direction = next;
      const out = direction;
      direction = [0, 0];
      return out;
    },
    hasDirection() { return queue.length > 0; },
    takeActions() {
      const out = actions;
      actions = 0;
      return out;
    },
    takeChoice() {
      const out = choice;
      choice = 0;
      return out;
    },
  };
}
