import { PerspectiveCamera, Raycaster, Sphere, Vector2, Vector3 } from 'three';
import { bindWalkLook, type MouseLook } from './walk-look';
import {
  advance,
  atAltar,
  bowAmount,
  burner,
  eyeHeight,
  ground,
  visitArea,
  visitStops,
  type VisitStop,
  type VisitPose,
} from './temple-path';
import { makeIncense, placementDuration, smokeDuration } from './temple-incense';

export type VisitAction = 'offer' | 'bow';
export type VisitState = {
  area: VisitStop;
  look: MouseLook;
  action: VisitAction | null;
  lit: boolean;
};
export const bowDuration = 2.25;

export function createTempleWalk(
  canvas: HTMLCanvasElement,
  start: VisitStop,
  invalidate: () => void,
  notify: (state: VisitState) => void,
  navigate: (stop: VisitStop | null) => void,
) {
  const camera = new PerspectiveCamera(65, 1, 0.055, 820);
  const incense = makeIncense();
  const held = new Set<string>();
  const events = new AbortController();
  const options = { signal: events.signal };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const position: VisitPose = { ...visitStops[start], yaw: 0 };
  let last = 0,
    offeredAt: number | undefined,
    age = -1,
    bowTime = bowDuration;
  let endOffering = 0;
  let changed = true;
  let look: MouseLook = 'drag',
    previous: VisitState | undefined;
  const action = (): VisitAction | null =>
    bowTime < bowDuration ? 'bow' : age >= 0 && age < placementDuration ? 'offer' : null;

  function resize() {
    changed = true;
    camera.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    camera.fov = camera.aspect < 1 ? 82 : 65;
    camera.updateProjectionMatrix();
  }
  function stop() {
    held.clear();
    last = 0;
  }
  function jump(stopId: VisitStop) {
    stop();
    bowTime = bowDuration;
    if (action() === 'offer') offeredAt = performance.now() - placementDuration * 1000;
    changed = true;
    Object.assign(position, visitStops[stopId], { yaw: 0 });
    invalidate();
  }
  function perform(gesture: VisitAction) {
    if (action()) return;
    if (gesture === 'offer') {
      if (!atAltar(position)) return;
      age = reduced.matches ? placementDuration : 0;
      offeredAt = performance.now() - age * 1000;
      // When the table is out of view, wake just once to cool the tips.
      clearTimeout(endOffering);
      endOffering = window.setTimeout(invalidate, (smokeDuration - age) * 1000 + 50);
    } else bowTime = 0;
    stop();
    invalidate();
  }
  function lookBy(dx: number, dy: number) {
    if (action()) return;
    changed = true;
    position.yaw += dx;
    position.pitch = Math.max(-1.35, Math.min(1.56, position.pitch + dy));
    invalidate();
  }
  const ray = new Raycaster();
  const target = new Sphere(new Vector3(burner.x, burner.y - 0.09, burner.z), 0.33);
  const releaseLook = bindWalkLook(
    canvas,
    events.signal,
    lookBy,
    (mode) => {
      look = mode;
      if (mode === 'drag') stop();
      invalidate();
    },
    (x, y, locked) => {
      if (action()) return true;
      if (!atAltar(position)) return false;
      const rect = canvas.getBoundingClientRect();
      const aim = locked
        ? new Vector2()
        : new Vector2((2 * (x - rect.left)) / rect.width - 1, 1 - (2 * (y - rect.top)) / rect.height);
      camera.updateMatrixWorld();
      ray.setFromCamera(aim, camera);
      if (!ray.ray.intersectsSphere(target)) return false;
      perform('offer');
      return true;
    },
  );
  function move(code: string, down: boolean) {
    if (down && !action()) held.add(code);
    else held.delete(code);
    invalidate();
  }
  function keyboard(e: KeyboardEvent) {
    if (e.type === 'keyup') {
      if (held.has(e.code)) move(e.code, false);
      return;
    }
    if (
      e.repeat ||
      e.altKey ||
      e.metaKey ||
      e.ctrlKey ||
      document.hidden ||
      (e.target instanceof Element && e.target.closest('input,select,textarea,[contenteditable]'))
    )
      return;
    switch (e.code) {
      case 'Escape':
        navigate(null);
        break;
      case 'KeyI':
        perform('offer');
        break;
      case 'KeyB':
        perform('bow');
        break;
      case 'KeyF':
        if (!action()) navigate('altar');
        break;
      case 'KeyW':
      case 'KeyA':
      case 'KeyS':
      case 'KeyD':
      case 'ArrowUp':
      case 'ArrowDown':
      case 'ArrowLeft':
      case 'ArrowRight':
      case 'KeyQ':
      case 'KeyE':
        move(e.code, true);
        break;
      default:
        return;
    }
    e.preventDefault();
  }
  const suspend = () => {
    stop();
    releaseLook();
  };
  window.addEventListener('keydown', keyboard, options);
  window.addEventListener('keyup', keyboard, options);
  window.addEventListener('blur', suspend, options);
  document.addEventListener('visibilitychange', suspend, options);
  const pressed = (code: string) => Number(held.has(code));
  const either = (code: string, other: string) => Number(held.has(code) || held.has(other));
  function step(now: number) {
    const seconds = last ? Math.max(0, (now - last) / 1000) : 0;
    last = now;
    // Limit the step of a bow so a long frame never skips the whole gesture.
    if (bowTime < bowDuration) {
      bowTime = Math.min(bowDuration, bowTime + Math.min(seconds, 0.34));
      changed = true;
    }
    if (offeredAt !== undefined) age = Math.max(age, (now - offeredAt) / 1000);
    const dt = Math.min(0.18, seconds);
    if (held.size) {
      changed = true;
      const turn = either('ArrowRight', 'KeyE') - either('ArrowLeft', 'KeyQ');
      const tilt = pressed('ArrowUp') - pressed('ArrowDown');
      if (turn || tilt) lookBy(turn * dt * 1.55, tilt * dt * 1.4);
      const speed = Math.hypot(position.x, position.z) > 14 ? 3.25 : 1.85;
      advance(position, pressed('KeyW') - pressed('KeyS'), pressed('KeyD') - pressed('KeyA'), speed * dt);
    }
    const { x, z, yaw, pitch } = position;
    const bend = reduced.matches ? 0 : bowAmount(bowTime / bowDuration);
    camera.position.set(
      x + Math.sin(yaw) * bend * 0.17,
      ground(x, z) + eyeHeight - bend * 0.39,
      z - Math.cos(yaw) * bend * 0.17,
    );
    camera.rotation.set(pitch * (1 - bend) - bend * 0.79, -yaw, 0, 'YXZ');
    const lit = age < smokeDuration && age >= placementDuration;
    incense.update(age, camera.position, reduced.matches);
    const area = visitArea(position),
      current = action();
    if (previous?.area !== area || previous.look !== look || previous.action !== current || previous.lit !== lit) {
      previous = { area, look, action: current, lit };
      notify(previous);
    }
    canvas.dataset.walkPose = JSON.stringify({
      ...position,
      eye: camera.position.y,
      tilt: camera.rotation.x,
      area,
      look,
    });
    canvas.dataset.gesture = current ?? 'idle';
    canvas.dataset.incense = lit ? 'lit' : current === 'offer' ? 'placing' : age < 0 ? 'empty' : 'resting';
    const smoke = lit && !reduced.matches && area === 'altar';
    const animate = held.size > 0 || current !== null || smoke;
    if (!animate) last = 0;
    const cache = area === 'altar' && !changed && !held.size && (current === 'offer' || (smoke && !current));
    changed = false;
    return { animate, cache, smokeOnly: smoke && !current && !held.size };
  }
  resize();
  return {
    camera,
    incense,
    step,
    move,
    perform,
    resize,
    jump,
    dispose() {
      clearTimeout(endOffering);
      events.abort();
      incense.vessel.removeFromParent();
      delete canvas.dataset.walkPose;
      delete canvas.dataset.gesture;
      delete canvas.dataset.incense;
    },
  };
}
