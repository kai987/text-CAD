export type MouseLook = 'drag' | 'locked' | 'bounded';

// Pointer lock supplies relative mouse movement even at the screen edges.
// Touch, pen and ordinary drags keep using canvas-relative pointer positions.
export function bindWalkLook(
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
  rotate: (yaw: number, pitch: number) => void,
  onChange: (mode: MouseLook) => void,
  interact?: (x: number, y: number, locked: boolean) => boolean,
) {
  const doc = canvas.ownerDocument;
  const ownsLock = () => doc.pointerLockElement === canvas;
  let mode: MouseLook = 'drag';
  let pending = false;
  let firstMotion = false;
  let pointer: number | null = null;
  let x = 0, y = 0, dragging = false;

  function change(next: MouseLook) {
    if (mode === next) return;
    mode = next;
    if (!signal.aborted) onChange(next);
  }
  function release() {
    pending = false;
    if (pointer !== null && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
    pointer = null;
    if (ownsLock()) doc.exitPointerLock();
    change('drag');
  }
  function lockChanged() {
    if (ownsLock()) {
      // A request can finish after a tab switch, blur or viewer disposal.
      if (!pending && mode !== 'locked') return doc.exitPointerLock();
      pending = false;
      change('locked');
    } else if (mode === 'locked') {
      change('drag');
    }
  }
  function fallback() {
    if (!pending) return;
    pending = false;
    change('bounded');
  }
  function capture() {
    pending = true;
    firstMotion = true;
    if (!canvas.requestPointerLock || !doc.exitPointerLock) return fallback();
    try {
      // Older engines return void and only signal completion via events.
      canvas.requestPointerLock()?.then(lockChanged, fallback);
    } catch {
      fallback();
    }
  }

  canvas.addEventListener('pointerdown', e => {
    if (pointer !== null || e.button !== 0 || pending) return;
    canvas.focus({preventScroll:true});
    if (mode !== 'drag') {
      if (e.pointerType === 'mouse' && interact?.(e.clientX,e.clientY,mode==='locked')) return;
      release();
      if (e.pointerType === 'mouse') return;
    }
    canvas.setPointerCapture(e.pointerId);
    pointer = e.pointerId;
    x = e.clientX;
    y = e.clientY;
    dragging = false;
  }, {signal});
  canvas.addEventListener('pointermove', e => {
    if (mode === 'locked' || pending) return;
    const follow = mode === 'bounded' && e.pointerType === 'mouse';
    if (!follow && e.pointerId !== pointer) return;
    const dx = e.clientX - x, dy = e.clientY - y;
    // Keep a small amount of mouse jitter from turning a click into a drag.
    if (!follow && !dragging && dx*dx + dy*dy < 16) return;
    dragging = true;
    x = e.clientX;
    y = e.clientY;
    rotate(dx * .005, -dy * .005);
  }, {signal});
  canvas.addEventListener('pointerup', e => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    if (dragging || e.button !== 0 || Math.hypot(e.clientX-x,e.clientY-y)>=4) return;
    if (interact?.(e.clientX,e.clientY,false)) return;
    if (e.pointerType === 'mouse') {
      x = e.clientX;
      y = e.clientY;
      capture();
    }
  }, {signal});
  canvas.addEventListener('lostpointercapture', e => {
    if (e.pointerId === pointer) pointer = null;
  }, {signal});
  canvas.addEventListener('pointerleave', e => {
    if (mode === 'bounded' && e.pointerType === 'mouse') release();
  }, {signal});
  doc.addEventListener('mousemove', e => {
    if (mode !== 'locked' || !ownsLock() || (!e.movementX && !e.movementY)) return;
    // Chromium can report a warp from the click to (0, 0) on lock.
    // Ignore only that initial displacement, keeping genuine fast turns.
    if (firstMotion) {
      firstMotion = false;
      if (e.movementX === -Math.floor(x) && e.movementY === -Math.floor(y)) return;
    }
    rotate(e.movementX * .0025, -e.movementY * .0025);
  }, {signal});
  doc.addEventListener('pointerlockchange', lockChanged, {signal});
  doc.addEventListener('pointerlockerror', fallback, {signal});
  // Some browsers consume Escape themselves, others pass it to the page.
  // In both cases the first Escape leaves the visitor in the same room.
  doc.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || (!pending && mode === 'drag')) return;
    e.stopPropagation();
    release();
  }, {capture:true, signal});
  signal.addEventListener('abort', release, {once:true});
  return release;
}
