const KEY_MOVES = Object.freeze({
  ArrowUp: [0, 1],
  KeyW: [0, 1],
  ArrowDown: [0, -1],
  KeyS: [0, -1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
});

export function classifyGesture(dx, dy, duration) {
  const distance = Math.hypot(dx, dy);
  if (distance < 22 && duration < 360) return { type: "confirm" };
  if (distance < 28) return null;
  if (Math.abs(dx) > Math.abs(dy)) {
    return { type: "move", dx: Math.sign(dx), dLane: 0 };
  }
  return { type: "move", dx: 0, dLane: -Math.sign(dy) };
}

export function bindInputs({
  target,
  canvas,
  onMove,
  onConfirm,
  onPause,
  onMute,
  onUserGesture,
}) {
  const onKeyDown = (event) => {
    const move = KEY_MOVES[event.code];
    if (move) {
      event.preventDefault();
      onUserGesture();
      onMove(...move);
      return;
    }
    if (event.code === "Space" || event.code === "Enter") {
      event.preventDefault();
      onUserGesture();
      onConfirm();
    } else if (event.code === "Escape") {
      event.preventDefault();
      onPause();
    } else if (event.code === "KeyM") {
      event.preventDefault();
      onMute();
    }
  };
  target.addEventListener("keydown", onKeyDown, { passive: false });

  let start = null;
  const onPointerDown = (event) => {
    if (!event.isPrimary) return;
    start = { x: event.clientX, y: event.clientY, time: performance.now() };
    canvas.setPointerCapture?.(event.pointerId);
    onUserGesture();
  };
  const onPointerUp = (event) => {
    if (!start || !event.isPrimary) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    const duration = performance.now() - start.time;
    start = null;
    const action = classifyGesture(dx, dy, duration);
    if (action?.type === "confirm") {
      onConfirm();
      return;
    }
    if (action?.type === "move") onMove(action.dx, action.dLane);
  };
  const preventTouchScroll = (event) => event.preventDefault();

  canvas.addEventListener("pointerdown", onPointerDown, { passive: true });
  canvas.addEventListener("pointerup", onPointerUp, { passive: true });
  canvas.addEventListener("touchmove", preventTouchScroll, { passive: false });

  return () => {
    target.removeEventListener("keydown", onKeyDown);
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointerup", onPointerUp);
    canvas.removeEventListener("touchmove", preventTouchScroll);
  };
}

export function deviceContext() {
  const coarse = matchMedia("(pointer: coarse)").matches;
  return {
    coarse,
    hasTouch: navigator.maxTouchPoints > 0,
    hybrid: navigator.maxTouchPoints > 0 && !coarse,
  };
}
