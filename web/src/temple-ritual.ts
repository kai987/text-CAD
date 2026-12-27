import {
  RingGeometry,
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
  'rub',
  'rinse',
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
export const dryAt = 8.1;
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

// The basin, water and hands share this motion even when a frame is skipped.
export function washing(t: number) {
  const lift = ease(t, 0, 0.72) - ease(t, dryAt - 0.76, dryAt);
  const wet = ease(t, 0.76, 1.62);
  const dip = wet - ease(t, 6.6, 7.32);
  const together = ease(t, 1.92, 2.82) - ease(t, 5.64, 6.46);
  const phase = (t - 2.82) * Math.PI * 2.5;
  const rub = ease(t, 2.64, 3.03) - ease(t, 5.4, 5.78);
  const slide = rub * Math.sin(phase);
  const sway = rub * Math.cos(phase);
  return { lift, wet, dip, together, slide, sway };
}

// One clock starts when all three tips catch. Skipping moves the animation
// playhead to its end, preserving real burn time since ignition.
export function burnStart(skippedAt?: number) {
  return skippedAt === undefined ? ignition : ritualDuration - Math.max(0, skippedAt - ignition);
}

export function stageAt(t: number): Stage | null {
  if (t < 0 || t >= ritualDuration) return null;
  if (t < 2.1) return 'wash';
  if (t < 5.85) return 'rub';
  if (t < dryAt) return 'rinse';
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
        [0, -0.122],
        [0.104, -0.122],
        [0.108, -0.108],
        [0.157, -0.087],
        [0.189, -0.061],
        [0.214, -0.024],
        [0.222, -0.005],
        [0.222, 0],
        [0.214, 0],
        [0.194, -0.04],
        [0.171, -0.069],
        [0.139, -0.087],
        [0.096, -0.098],
        [0, -0.104],
      ],
      0x438c94,
    ),
    rim(0.218),
  );
  const stripe = rim(0.211);
  stripe.position.y = -0.028;
  basin.add(stripe);
  // Submerge the thin inner glaze line when the hands displace the water.
  const waterline = rim(0.204);
  waterline.position.y = -0.019;
  waterline.scale.set(1, 1, 0.42);
  basin.add(waterline);
  const water = new Mesh(
    new RingGeometry(0, 0.214, 80, 28),
    new MeshStandardMaterial({
      color: 0x6ac9db,
      transparent: true,
      opacity: 0.43,
      roughness: 0.19,
      metalness: 0.1,
      depthWrite: false,
    }),
  );
  water.name = 'basin_water';
  water.rotation.x = -Math.PI / 2;
  // Broad sky reflection and narrow highlights break up as normals tilt.
  water.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
        vec3 ray = reflect(-normalize(vViewPosition), normal);
        float sky = max(0., dot(ray, normalize(vec3(-.32, .84, .52))));
        float shine = max(0., dot(ray, normalize(vec3(.38, .8, .54))));
        outgoingLight += vec3(.72,.94,1.) * (.28 * pow(sky, 24.) + 1.75 * pow(sky, 210.) + .88 * pow(shine, 145.));
        #include <opaque_fragment>
      `,
    );
  };
  basin.add(water);
  const points = water.geometry.attributes.position;
  // Two moving wave sources follow the fingers. Taper the waves to zero
  // at the ceramic wall so the water line meets the curved inside surface.
  function displace(age: number, motion: ReturnType<typeof washing>) {
    const { dip, together, slide, sway } = motion;
    const depth = 0.024 - dip * (0.011 - 0.004 * together + 0.001 * sway);
    water.position.y = -depth;
    const radius = 0.214 - depth * 0.5;
    water.scale.set(radius / 0.214, radius / 0.214, 1);
    const contact = 0.086 - together * 0.055;
    const strength = dip * (0.0012 + 0.0013 * Math.abs(sway)) + 0.002 * Math.sin(dip * Math.PI);
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i),
        y = points.getY(i);
      const edge = 1 - ease(Math.hypot(x, y), 0.15, 0.214);
      const left = Math.hypot(x + contact, y - 0.028 * slide);
      const right = Math.hypot(x - contact, y + 0.028 * slide);
      const wave = Math.sin(left * 148 - age * 11) + Math.sin(right * 138 - age * 10);
      points.setZ(i, strength * edge * wave * 0.5);
    }
    points.needsUpdate = true;
    water.geometry.computeVertexNormals();
  }
  const ripples = Array.from({ length: 6 }, (_, i) => {
    const wave = new Mesh(
      new TorusGeometry(0.09, 0.0008, 5, 64),
      new MeshBasicMaterial({ color: 0xd7ffff, transparent: true, depthWrite: false }),
    );
    wave.rotation.x = -Math.PI / 2;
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
    basin.visible = age >= 0 && age < dryAt;
    lamp.visible = age >= takeAt && age < lampDown;
    if (basin.visible) {
      const motion = washing(age);
      const { lift, dip, together, slide } = motion;
      basin.position.set(0, -0.022 - 0.76 * (1 - lift), -0.53);
      basin.rotation.x = 1.04;
      displace(age, motion);
      ripples.forEach((wave, i) => {
        const phase = (age * 1.08 + i / 6) % 1;
        const side = i % 2 ? -1 : 1;
        wave.position.set(side * (0.084 - 0.056 * together), water.position.y + 0.001, side * 0.027 * slide);
        wave.scale.setScalar(0.12 + phase * (1 + 0.52 * together));
        wave.material.opacity = Math.sin(phase * Math.PI) * 0.46 * dip;
      });
      return motion;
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
  if (t >= 0 && t < dryAt) {
    const down = ease(t, 0, 1.15) - ease(t, dryAt - 0.96, dryAt);
    camera.rotation.x = MathUtils.lerp(camera.rotation.x, -1.04, down);
    return down;
  }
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
