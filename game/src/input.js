// Golden Hour Derby — keyboard + mouse input.
// One job: turn raw DOM events into one clean per-frame input snapshot
// the world can read (move vector, sprint, shoot, pass, aim point).

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false, clicked: false };
  let shootPressed = false;
  let passPressed = false;

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
  };

  function onKeyDown(e) {
    if (KEYMAP[e.code]) {
      keys.add(KEYMAP[e.code]);
      e.preventDefault();
    }
    if (e.code === 'Space') { shootPressed = true; e.preventDefault(); }
    if (e.code === 'KeyX') { passPressed = true; }
    if (e.code === 'Enter') { passPressed = true; }
  }
  function onKeyUp(e) {
    if (KEYMAP[e.code]) keys.delete(KEYMAP[e.code]);
  }
  function canvasPoint(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }
  function onMouseMove(e) {
    const p = canvasPoint(e);
    mouse.x = p.x;
    mouse.y = p.y;
  }
  function onMouseDown(e) {
    const p = canvasPoint(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.clicked = true;
  }
  function onMouseUp() {
    mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    mouse,
    // Consume the edge-triggered actions; call once per frame.
    poll() {
      let mx = 0;
      let my = 0;
      if (keys.has('left')) mx -= 1;
      if (keys.has('right')) mx += 1;
      if (keys.has('up')) my -= 1;
      if (keys.has('down')) my += 1;
      const len = Math.hypot(mx, my) || 1;
      const snap = {
        moveX: mx / len,
        moveY: my / len,
        moving: mx !== 0 || my !== 0,
        sprint: keys.has('sprint'),
        shoot: shootPressed,
        pass: passPressed || mouse.clicked,
        aimX: mouse.x,
        aimY: mouse.y,
      };
      shootPressed = false;
      passPressed = false;
      mouse.clicked = false;
      return snap;
    },
  };
}
