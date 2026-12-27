import { PerspectiveCamera, Raycaster, Sphere, Vector2, Vector3 } from 'three';
import { bindWalkLook, type MouseLook } from './walk-look';
import {
  advance,
  atAltar,
  bowAmount,
  burner,
  canVisit,
  eyeHeight,
  ground,
  visitArea,
  visitStops,
  type VisitStop,
  type VisitPose,
} from './temple-path';
import { extinguishAt, makeIncense } from './temple-incense';
import {
  bowNumber,
  frameOffering,
  obeisance,
  offeringView,
  ritualDuration,
  stageAt,
  type Stage,
} from './temple-ritual';

export type VisitAction = 'offer' | 'bow';
export type VisitState = {
  area: VisitStop;
  look: MouseLook;
  action: VisitAction | null;
  lit: boolean;
  stage: Stage | null;
  bow: number;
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
    skippedAt: number | undefined,
    bowTime = bowDuration;
  const projectedBowl = new Vector3();
  let previousMotion = 0;
  let changed = true;
  let look: MouseLook = 'drag',
    previous: VisitState | undefined;
  const action = (): VisitAction | null =>
    bowTime < bowDuration ? 'bow' : age >= 0 && age < ritualDuration ? 'offer' : null;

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
    if (action() === 'offer') skip();
    changed = true;
    Object.assign(position, visitStops[stopId], { yaw: 0 });
    invalidate();
  }
  function skip() {
    if (action() !== 'offer') return;
    skippedAt = age;
    age = ritualDuration;
    offeredAt = performance.now() - age * 1000;
    changed = true;
    invalidate();
  }
  function perform(gesture: VisitAction | 'skip') {
    if (gesture === 'skip') return skip();
    if (action()) return;
    if (gesture === 'offer') {
      if (!atAltar(position)) return;
      skippedAt = reduced.matches ? 0 : undefined;
      age = reduced.matches ? ritualDuration : 0;
      offeredAt = performance.now() - age * 1000;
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
  // A still camera away from the censer needs only one wake-up at burnout.
  // Use slower updates outside the cached view and for reduced motion.
  function burnDelay(area: VisitStop) {
    const untilOut = Math.max(1, (extinguishAt(skippedAt) - age) * 1000);
    if (area !== 'altar') {
      if (area !== 'hall') return untilOut;
      camera.updateMatrixWorld();
      const { x, y, z } = projectedBowl.copy(incense.vessel.position).project(camera);
      if (z >= 1 || Math.abs(x) >= 1.15 || Math.abs(y) >= 1.45) return untilOut;
    }
    return Math.min(untilOut, reduced.matches ? 1000 : area === 'altar' ? 40 : 140);
  }
  function step(now: number) {
    const seconds = last ? Math.max(0, (now - last) / 1000) : 0;
    last = now;
    // Limit the step of a bow so a long frame never skips the whole gesture.
    if (bowTime < bowDuration) {
      bowTime = Math.min(bowDuration, bowTime + Math.min(seconds, 0.34));
      changed = true;
    }
    if (offeredAt !== undefined) age = Math.max(age, (now - offeredAt) / 1000);
    if (reduced.matches && action() === 'offer') skip();
    const dt = Math.min(0.18, seconds);
    if (held.size) {
      changed = true;
      const turn = either('ArrowRight', 'KeyE') - either('ArrowLeft', 'KeyQ');
      const tilt = pressed('ArrowUp') - pressed('ArrowDown');
      if (turn || tilt) lookBy(turn * dt * 1.55, tilt * dt * 1.4);
      const speed = Math.hypot(position.x, position.z) > 14 ? 3.25 : 1.85;
      advance(position, pressed('KeyW') - pressed('KeyS'), pressed('KeyD') - pressed('KeyA'), speed * dt);
    }
    const { x, z } = position;
    const eye = ground(x, z) + eyeHeight;
    const { yaw, pitch } = offeringView(age, x, z, eye, position.yaw, position.pitch);
    if (age >= 0 && age <= 1.1) changed = true;
    const bend = reduced.matches ? 0 : bowAmount(bowTime / bowDuration);
    camera.position.set(x + Math.sin(yaw) * bend * 0.17, eye - bend * 0.39, z - Math.cos(yaw) * bend * 0.17);
    camera.rotation.set(pitch * (1 - bend) - bend * 0.79, -yaw, 0, 'YXZ');
    const stage = stageAt(age);
    const mat = incense.mat;
    const kneeling = stage === 'kneel' && !reduced.matches;
    if (kneeling || mat.visible) changed = true;
    mat.visible = kneeling;
    if (kneeling) {
      const motion = obeisance(age);
      const dx = Math.sin(yaw),
        dz = -Math.cos(yaw);
      const stepBack = canVisit(x - 0.42 * dx, z - 0.42 * dz) ? 0.42 : 0;
      const stride = -stepBack * motion.retreat + 0.24 * motion.bend;
      camera.position.x += stride * dx;
      camera.position.z += stride * dz;
      camera.position.y -= 0.55 * motion.kneel + 0.61 * motion.bend;
      camera.rotation.x = (1 - motion.kneel) * pitch - motion.kneel * 0.23 - 0.99 * motion.bend;
      mat.position.set(x + dx * 0.09, ground(x, z), z + dz * 0.09).sub(incense.vessel.position);
      mat.rotation.y = -yaw;
    }
    const offeringMotion = frameOffering(camera, age);
    if (offeringMotion !== previousMotion) changed = true;
    previousMotion = offeringMotion;
    const bow = bowNumber(age);
    const lit = incense.update(age, camera, reduced.matches, skippedAt);
    const area = visitArea(position),
      current = action();
    if (
      previous?.area !== area ||
      previous.stage !== stage ||
      previous.bow !== bow ||
      previous.look !== look ||
      previous.action !== current ||
      previous.lit !== lit
    ) {
      previous = { area, look, action: current, lit, stage, bow };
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
    const animate = held.size > 0 || current !== null;
    const cache = area === 'altar' && !changed && !held.size && (current === 'offer' || (lit && !current));
    if (!animate) last = 0;
    const redrawAfter = lit && !animate ? burnDelay(area) : 0;
    changed = false;
    return { animate, cache, redrawAfter };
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
      events.abort();
      incense.vessel.removeFromParent();
      delete canvas.dataset.walkPose;
      delete canvas.dataset.gesture;
      delete canvas.dataset.incense;
    },
  };
}
