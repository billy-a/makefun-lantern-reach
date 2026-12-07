// Keyboard and mouse input, read as one control shape the sim understands:
// { ix, iy, scan, refuel, repair, shop, confirm, pause, mute }.
// Keyboard thrust is a direction vector. Holding the mouse steers the ship
// toward the cursor instead, which makes long crossings easy to fly.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, held: false };
  let queued = 0;

  function keyName(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === ' ' || k === 'enter') queued |= ACTION_CONFIRM;
    if (k === 'escape' || k === 'p') queued |= ACTION_PAUSE;
    if (k === 'm') queued |= ACTION_MUTE;
  });
  window.addEventListener('keyup', (e) => keys.delete(keyName(e)));
  window.addEventListener('blur', () => keys.clear());

  function canvasPoint(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 1280,
      y: ((e.clientY - rect.top) / rect.height) * 720,
    };
  }
  canvas.addEventListener('pointerdown', (e) => {
    const p = canvasPoint(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.held = true;
  });
  window.addEventListener('pointermove', (e) => {
    const p = canvasPoint(e);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  window.addEventListener('pointerup', () => {
    mouse.held = false;
  });

  // A control shape for this frame. Edge actions (scan, refuel, repair, shop)
  // are true only on the frame their key goes down, so one press is one use.
  const pressed = new Set();
  function edge(k) {
    if (!keys.has(k)) {
      pressed.delete(k);
      return false;
    }
    if (pressed.has(k)) return false;
    pressed.add(k);
    return true;
  }

  return {
    mouse,
    direction(ship) {
      let ix = 0;
      let iy = 0;
      if (keys.has('arrowleft') || keys.has('a')) ix -= 1;
      if (keys.has('arrowright') || keys.has('d')) ix += 1;
      if (keys.has('arrowup') || keys.has('w')) iy -= 1;
      if (keys.has('arrowdown') || keys.has('s')) iy += 1;
      if (ix === 0 && iy === 0 && mouse.held && ship) {
        const dx = mouse.x - ship.x;
        const dy = mouse.y - ship.y;
        const d = Math.hypot(dx, dy);
        if (d > 24) {
          ix = dx / d;
          iy = dy / d;
        }
      }
      const len = Math.hypot(ix, iy);
      if (len > 1) {
        ix /= len;
        iy /= len;
      }
      return { ix, iy };
    },
    control(ship) {
      const { ix, iy } = this.direction(ship);
      return {
        ix,
        iy,
        scan: edge('e') || edge(' ') || (mouse.held && false),
        refuel: edge('r'),
        repair: edge('f'),
        shop: edge('b'),
        confirm: false,
        pause: false,
        mute: false,
      };
    },
    takeActions() {
      const out = queued;
      queued = 0;
      return out;
    },
    // Scan also fires from Space, which doubles as confirm on menus.
    scanPressed() {
      return keys.has('e') || keys.has(' ');
    },
  };
}
