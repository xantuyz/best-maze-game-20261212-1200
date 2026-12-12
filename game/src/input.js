// Keyboard and mouse input: WASD / arrow keys walk tile by tile,
// clicking a corridor tile routes the keeper there with BFS.
export const KEY_DIRS = {
  ArrowUp: { x: 0, y: -1 }, KeyW: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 }, KeyS: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 }, KeyA: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 }, KeyD: { x: 1, y: 0 },
};

export function createInput(canvas, handlers) {
  const held = [];
  window.addEventListener("keydown", (event) => {
    if (KEY_DIRS[event.code]) {
      event.preventDefault();
      if (!held.includes(event.code)) held.push(event.code);
      handlers.onDirection(KEY_DIRS[event.code]);
      return;
    }
    if (["Space", "Enter"].includes(event.code)) {
      event.preventDefault();
      handlers.onConfirm();
    } else if (event.code === "KeyP" || event.code === "Escape") {
      handlers.onPause();
    } else if (event.code === "KeyM") {
      handlers.onMute();
    } else if (event.code === "KeyR") {
      handlers.onRestart();
    }
  });
  window.addEventListener("keyup", (event) => {
    const index = held.indexOf(event.code);
    if (index >= 0) held.splice(index, 1);
  });
  canvas.addEventListener("pointerdown", (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    handlers.onClick((event.clientX - rect.left) * scaleX, (event.clientY - rect.top) * scaleY);
  });
  return {
    currentDirection() {
      if (held.length === 0) return null;
      return KEY_DIRS[held[held.length - 1]];
    },
    clear() {
      held.length = 0;
    },
  };
}
