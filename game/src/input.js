// input.js — keyboard and mouse state for the pilot. Everything is polled:
// the flight model reads held keys each frame, and one-shot actions (pause,
// restart, confirm) are queued as presses so menus and flight never fight
// over the same key event.

const held = new Set();
const pressedQueue = [];
let mouse = { x: 0.5, y: 0.5, down: false, active: false };

export function initInput(target) {
  addEventListener('keydown', (ev) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(ev.code)) {
      ev.preventDefault();
    }
    if (!ev.repeat) pressedQueue.push(ev.code);
    held.add(ev.code);
  });
  addEventListener('keyup', (ev) => held.delete(ev.code));
  addEventListener('blur', () => held.clear());
  target.addEventListener('mousemove', (ev) => {
    const rect = target.getBoundingClientRect();
    mouse = {
      x: (ev.clientX - rect.left) / Math.max(1, rect.width),
      y: (ev.clientY - rect.top) / Math.max(1, rect.height),
      down: mouse.down,
      active: true,
    };
  });
  target.addEventListener('mousedown', () => {
    mouse.down = true;
    pressedQueue.push('MouseDown');
  });
  addEventListener('mouseup', () => {
    mouse.down = false;
  });
}

export function isDown(...codes) {
  return codes.some((code) => held.has(code));
}

export function takePresses() {
  return pressedQueue.splice(0, pressedQueue.length);
}

export function getMouse() {
  return mouse;
}

// One steering read shared by flight and menus: -1..1 on both axes, keyboard
// first, mouse position as the fallback so either device can fly the plane.
export function readSteering() {
  let roll = 0;
  let pitch = 0;
  if (isDown('KeyA', 'ArrowLeft')) roll -= 1;
  if (isDown('KeyD', 'ArrowRight')) roll += 1;
  if (isDown('ArrowUp')) pitch += 1;
  if (isDown('ArrowDown')) pitch -= 1;
  if (roll === 0 && pitch === 0 && mouse.active) {
    roll = clampUnit((mouse.x - 0.5) * 2.2);
    pitch = clampUnit((0.5 - mouse.y) * 1.6);
  }
  return { roll, pitch };
}

export function readThrottleDelta() {
  let delta = 0;
  if (isDown('KeyW', 'ShiftLeft', 'ShiftRight')) delta += 1;
  if (isDown('KeyS', 'ControlLeft', 'ControlRight')) delta -= 1;
  return delta;
}

function clampUnit(v) {
  return Math.max(-1, Math.min(1, v));
}
