// The keyboard, and nothing else: one turn per keypress, arrows and WASD
// and vi keys alike, plus the small verbs — wait, rest, torch, eat, confirm.

export const ACTION_CONFIRM = 1;

const MOVES = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  KeyK: [0, -1],
  KeyJ: [0, 1],
  KeyH: [-1, 0],
  KeyL: [1, 0],
};

export function createInput(element) {
  const queue = [];
  let actions = 0;
  element.tabIndex = 0;
  element.addEventListener('keydown', (event) => {
    if (MOVES[event.code]) {
      queue.push({ type: 'move', dx: MOVES[event.code][0], dy: MOVES[event.code][1] });
      event.preventDefault();
      return;
    }
    if (event.code === 'Period' || event.code === 'Space') {
      queue.push({ type: 'wait' });
      event.preventDefault();
    } else if (event.code === 'KeyR') {
      queue.push({ type: 'rest' });
    } else if (event.code === 'KeyT') {
      queue.push({ type: 'torch' });
    } else if (event.code === 'KeyE') {
      queue.push({ type: 'eat' });
    } else if (event.code === 'Enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    }
  });
  element.addEventListener('click', () => {
    actions |= ACTION_CONFIRM;
  });
  return {
    takeCommands() {
      return queue.splice(0, queue.length);
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
