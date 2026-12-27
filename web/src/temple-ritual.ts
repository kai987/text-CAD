import {
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  type PerspectiveCamera,
  Vector3,
  MeshStandardMaterial,
  TorusGeometry,
  Vector2,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { burner } from './temple-path.ts';

// A visitor's virtual sequence, timed in seconds. Sides are the visitor's
// left and right when facing the tablet from the south.
export const stages = [
  'wash',
  'dry',
  'take',
  'light',
  'raise',
  'salute',
  'centre',
  'right',
  'left',
  'kneel',
] as const;
export type Stage = (typeof stages)[number];
export const dryAt = 2.1;
export const dryDuration = 4;
export const takeAt = dryAt + dryDuration;
export const ignition = takeAt + 1.92;
export const lampDown = takeAt + 2.95;

// Three standing bows with both hands still on the lit bundle. The left
// hand starts transferring the sticks only after the last upright pause.
export const bowCount = 3;
export const saluteAt = lampDown + 2.5;
export const saluteInterval = 4;
export const saluteEnd = saluteAt + bowCount * saluteInterval;
export const passAt = saluteEnd + 1.48;

// A hand closes, reaches over the ash, presses, pauses and opens before
// returning to the bundle. "at" is when the downward stroke ends.
export const stroke = { reach: 0.97, press: 0.72, hold: 0.12, withdraw: 0.69 };
export const approach = stroke.reach + stroke.press;
export const returnTime = stroke.hold + stroke.withdraw;
const interval = approach + returnTime;
const firstSeat = passAt + 0.85 + approach;
export const insertions = [0, 1, -1].map((side, i) => ({ side, at: firstSeat + i * interval }));
export const lastInsertion = insertions[2].at;
export const leaveBowl = lastInsertion + returnTime;
export const bowInterval = 4.6;
export const firstBow = leaveBowl + 2.5;
const rise = firstBow + bowCount * bowInterval;
export const ritualDuration = rise + 1.8;
const ease = MathUtils.smoothstep;

// One clock starts when all three tips catch. Skipping moves the animation
// playhead to its end, preserving real burn time since ignition.
export function burnStart(skippedAt?: number) {
  return skippedAt === undefined ? ignition : ritualDuration - Math.max(0, skippedAt - ignition);
}

export function stageAt(t: number): Stage | null {
  if (t < 0 || t >= ritualDuration) return null;
  if (t < dryAt) return 'wash';
  if (t < takeAt) return 'dry';
  if (t < takeAt + 1.2) return 'take';
  if (t < takeAt + 3.3) return 'light';
  if (t < saluteAt) return 'raise';
  if (t < saluteEnd) return 'salute';
  if (t < insertions[0].at + returnTime / 2) return 'centre';
  if (t < insertions[1].at + returnTime / 2) return 'right';
  if (t < leaveBowl) return 'left';
  return 'kneel';
}

export function bowNumber(t: number) {
  if (t >= saluteAt && t < saluteEnd) return Math.floor((t - saluteAt) / saluteInterval) + 1;
  return t < firstBow || t >= rise ? 0 : Math.floor((t - firstBow) / bowInterval) + 1;
}

export function obeisance(t: number) {
  const retreat = ease(t, leaveBowl, leaveBowl + 1.4) - ease(t, rise + 0.85, ritualDuration);
  const kneel = ease(t, leaveBowl + 1.4, firstBow) - ease(t, rise, rise + 0.95);
  const number = t >= firstBow ? bowNumber(t) : 0;
  const phase = t - firstBow - (number - 1) * bowInterval;
  // Remain kneeling. Each 4.6 s cycle ends with a pause sitting upright.
  const bend = number ? ease(phase, 0, 1.6) - ease(phase, 2.35, 4.0) : 0;
  return { retreat, kneel, bend };
}

function turned(points: number[][], color: number, metallic = false) {
  return new Mesh(
    new LatheGeometry(
      points.map(([r, y]) => new Vector2(r, y)),
      48,
    ),
    new MeshStandardMaterial({ color, roughness: 0.33, metalness: metallic ? 0.58 : 0.08, side: DoubleSide }),
  );
}

export function flame() {
  const fire = new Group();
  const profile = [
    [0, 0],
    [0.006, 0.003],
    [0.008, 0.01],
    [0.006, 0.019],
    [0.003, 0.027],
    [0, 0.04],
  ];
  const geometry = new LatheGeometry(
    profile.map(([r, y]) => new Vector2(r, y)),
    16,
  );
  for (const [color, scale, opacity] of [
    [0xff7321, 1, 0.78],
    [0xffeda1, 0.63, 1],
  ]) {
    const mesh = new Mesh(
      geometry,
      new MeshBasicMaterial({
        color,
        toneMapped: false,
        opacity,
        transparent: opacity < 1,
        depthWrite: opacity === 1,
      }),
    );
    mesh.scale.setScalar(scale);
    fire.add(mesh);
  }
  return fire;
}

// These small props are local to the first-person scene. Their origin is
// the eye, with the viewer looking along -Z.
export function ritualProps() {
  const basin = new Group(),
    lamp = new Group();
  basin.name = 'water_basin';
  lamp.name = 'lighting_lamp';
  const brass = new MeshStandardMaterial({ color: 0xf7c264, metalness: 0.57, roughness: 0.3 });
  const rim = (r: number) => {
    const band = new Mesh(new TorusGeometry(r, 0.002, 8, 64), brass);
    band.rotation.x = Math.PI / 2;
    return band;
  };
  basin.add(
    turned(
      [
        [0, -0.085],
        [0.08, -0.085],
        [0.08, -0.073],
        [0.124, -0.052],
        [0.149, -0.027],
        [0.158, 0],
        [0.151, 0],
        [0.133, -0.027],
        [0.11, -0.05],
        [0, -0.063],
      ],
      0x65b5b6,
    ),
    rim(0.155),
  );
  const water = new Mesh(
    new CircleGeometry(0.146, 64),
    new MeshStandardMaterial({
      color: 0x62c1cb,
      transparent: true,
      opacity: 0.72,
      roughness: 0.14,
      metalness: 0.18,
      depthWrite: false,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.007;
  basin.add(water);
  const ripples = Array.from({ length: 4 }, (_, i) => {
    const wave = new Mesh(
      new TorusGeometry(0.085, 0.0012, 6, 48),
      new MeshBasicMaterial({ color: 0xc3fcff, transparent: true, depthWrite: false }),
    );
    wave.rotation.x = -Math.PI / 2;
    wave.position.set(i % 2 ? -0.038 : 0.038, -0.005, 0);
    wave.renderOrder = 1;
    basin.add(wave);
    return wave;
  });
  lamp.add(
    turned(
      [
        [0, -0.283],
        [0.036, -0.283],
        [0.036, -0.276],
        [0.006, -0.257],
        [0.006, -0.062],
        [0.039, -0.043],
        [0.043, -0.027],
        [0, -0.027],
      ],
      0xde9a42,
      true,
    ),
  );
  const candle = new Mesh(
    new CylinderGeometry(0.017, 0.018, 0.024, 32),
    new MeshStandardMaterial({ color: 0xbd2918 }),
  );
  candle.position.y = -0.016;
  const wick = new Mesh(new CylinderGeometry(0.0017, 0.0017, 0.009), new MeshBasicMaterial({ color: 0x3a221c }));
  wick.position.y = -0.003;
  const fire = flame();
  lamp.add(candle, wick, fire);

  function update(age: number) {
    basin.visible = age >= 0 && age < 2.07;
    lamp.visible = age >= takeAt && age < lampDown;
    if (basin.visible) {
      basin.position.set(0, -0.129 - 0.56 * (1 - ease(age, 0, 0.47) + ease(age, 1.6, 2.07)), -0.551);
      ripples.forEach((wave, i) => {
        const phase = (age * 1.45 + i * 0.25) % 1;
        wave.scale.setScalar(0.14 + phase);
        wave.material.opacity = (1 - phase) * 0.7 * ease(age, 0.52, 0.75);
      });
    }
    if (lamp.visible) {
      const t = age - takeAt;
      lamp.position.set(0.109, -0.008 - 0.62 * (1 - ease(t, 0.96, 1.68) + ease(t, 2.34, 2.95)), -0.49);
      fire.scale.y = 1 + 0.08 * Math.sin(t * 36);
      fire.rotation.z = 0.08 * Math.sin(age * 24);
    }
  }
  return { basin, lamp, update };
}

// Lay a brocade cushion on the floor ahead of the kneeling visitor.
export function prayerMat() {
  const mat = new Group();
  mat.name = 'prayer_mat';
  const border = new MeshStandardMaterial({ color: 0xeaaf45, roughness: 0.65 });
  const cloth = new MeshStandardMaterial({ color: 0x982221, roughness: 0.88 });
  for (const [i, margin] of [0, 0.038, 0.06, 0.095, 0.106].entries()) {
    const panel = new Mesh(
      new RoundedBoxGeometry(0.84 - margin, 0.068, 0.74 - margin, 3, 0.026),
      i % 2 ? border : cloth,
    );
    panel.position.y = 0.034 + i * 0.002;
    mat.add(panel);
  }
  for (let i = 0; i < 8; i++) {
    const petal = new Mesh(new TorusGeometry(0.068, 0.0035, 5, 32), border);
    const a = (i * Math.PI) / 4;
    petal.rotation.x = -Math.PI / 2;
    petal.rotateZ(a);
    petal.position.set(0.074 * Math.cos(a), 0.077, -0.074 * Math.sin(a));
    petal.scale.set(1, 0.48, 1);
    mat.add(petal);
  }
  mat.visible = false;
  return mat;
}

// Face the bowl during the handoff. Restore the original orientation as
// the visitor rises. Interpolate the shortest yaw even after full turns.
export function offeringView(age: number, x: number, z: number, eye: number, yaw: number, pitch: number) {
  const focus = ease(age, 0, 1.08) - ease(age, rise, ritualDuration);
  if (!focus) return { yaw, pitch };
  const angle = Math.atan2(burner.x - x, z - burner.z) - yaw;
  const slope = Math.atan2(burner.y - eye, Math.hypot(x - burner.x, z - burner.z));
  return {
    yaw: yaw + Math.atan2(Math.sin(angle), Math.cos(angle)) * focus,
    pitch: MathUtils.lerp(pitch, slope, focus),
  };
}

export function standingBend(t: number) {
  if (t < saluteAt || t >= saluteEnd) return 0;
  const phase = (t - saluteAt) % saluteInterval;
  return ease(phase, 0, 1.35) - ease(phase, 1.95, 3.4);
}

// The bows and close-up change the eye position only. Keep the visitor's
// walking position and collision hull fixed, and return the amount of
// motion so the renderer can invalidate its cached background.
const closeEye = new Vector3(0, burner.y + 0.615, burner.z + 0.65);
export function frameOffering(camera: PerspectiveCamera, t: number) {
  const bend = standingBend(t);
  if (bend) {
    // Pivot the eyes around the waist, without changing the walking pose.
    const angle = bend * 0.62;
    const forward = Math.sin(angle) * 0.64;
    camera.position.x -= Math.sin(camera.rotation.y) * forward;
    camera.position.z -= Math.cos(camera.rotation.y) * forward;
    camera.position.y -= (1 - Math.cos(angle)) * 0.64;
    camera.rotation.x -= angle;
    return bend;
  }
  const blend = ease(t, saluteEnd + 0.5, firstSeat - approach) - ease(t, leaveBowl, leaveBowl + 1.4);
  if (blend > 0) {
    camera.position.lerp(closeEye, blend);
    const yaw = camera.rotation.y;
    camera.rotation.y -= Math.atan2(Math.sin(yaw), Math.cos(yaw)) * blend;
    camera.rotation.x = MathUtils.lerp(camera.rotation.x, -0.64, blend);
  }
  return blend;
}
