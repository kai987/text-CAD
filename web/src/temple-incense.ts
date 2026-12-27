import {
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  LatheGeometry,
  type PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';
import { burner } from './temple-path.ts';
import { makeTowel } from './temple-towel.ts';
import { makeOfferingHands } from './temple-hands.ts';

import {
  approach,
  burnStart,
  dryAt,
  takeAt,
  ignition,
  lampDown,
  saluteAt,
  saluteEnd,
  standingBend,
  passAt,
  leaveBowl,
  returnTime,
  stroke,
  flame,
  insertions,
  lastInsertion,
  prayerMat,
  ritualDuration,
  ritualProps,
  washing,
} from './temple-ritual.ts';
export const burnDuration = 30 * 60;
export const extinguishAt = (skippedAt?: number) => burnStart(skippedAt) + burnDuration;
// Geometry and hand paths use metres. The 21 cm includes the unburnt red foot.
const handleLength = 0.066;
const fuelLength = 0.21 - handleLength;
const ease = MathUtils.smoothstep;

// The original bronze bowl is part of the exported offering table. Add only
// the ash, gilt trim, and the temporary offering, anchored to its existing rim.
export function makeIncense() {
  const vessel = new Group();
  vessel.name = 'virtual_offering';
  vessel.position.set(burner.x, burner.y, burner.z);
  const trim = new Group();
  const offering = new Group();
  vessel.add(trim, offering);
  const gold = new MeshStandardMaterial({ color: 0xd59c45, metalness: 0.68, roughness: 0.34 });
  // The sleeve also writes the bowl depth when the room behind it is cached.
  const bronze = new MeshStandardMaterial({ color: 0x35665b, metalness: 0.52, roughness: 0.43 });
  const profile = [
    [0.155, -0.355],
    [0.155, -0.29],
    [0.23, -0.203],
    [0.259, -0.17],
    [0.265, -0.14],
    [0.253, -0.1],
    [0.231, -0.04],
    [0.254, 0],
  ];
  trim.add(
    new Mesh(
      new LatheGeometry(
        profile.map(([r, y]) => new Vector2(r, y)),
        64,
      ),
      bronze,
    ),
  );
  for (const side of [-1, 1]) {
    const ear = new Mesh(new TorusGeometry(0.072, 0.013, 10, 32), gold);
    ear.scale.y = 1.16;
    ear.position.set(side * 0.269, -0.07, 0);
    trim.add(ear);
  }
  const ash = new Mesh(new CircleGeometry(0.238, 48), new MeshStandardMaterial({ color: 0x928475 }));
  ash.rotation.x = -Math.PI / 2;
  ash.position.y = -0.004;
  trim.add(ash);
  for (const [r, y, tube] of [
    [0.245, 0, 0.012],
    [0.26, -0.118, 0.007],
    [0.162, -0.282, 0.008],
    [0.159, -0.344, 0.006],
  ]) {
    const rim = new Mesh(new TorusGeometry(r, tube, 8, 56), gold);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = y;
    trim.add(rim);
  }
  const bundle = new Group();
  offering.visible = false;
  const { group: hands, left, right, setWet } = makeOfferingHands();
  const props = ritualProps();
  const towel = makeTowel();
  const carried = new Group();
  const mat = prayerMat();
  carried.visible = false;
  carried.add(hands, props.basin, towel.mesh, props.lamp);
  offering.add(bundle, carried, mat);
  const handle = new Mesh(
    new CylinderGeometry(0.00264, 0.00264, handleLength, 12),
    new MeshStandardMaterial({ color: 0xb62b1b }),
  );
  const stick = new Mesh(
    new CylinderGeometry(0.00297, 0.00297, fuelLength, 12),
    new MeshStandardMaterial({ color: 0xb37b3a }),
  );
  const ember = new Mesh(
    new SphereGeometry(0.00346, 12, 8),
    new MeshBasicMaterial({ color: 0xffb238, toneMapped: false }),
  );
  const wispPlane = new PlaneGeometry(0.72, 1.09);
  const haloPlane = new PlaneGeometry(0.041, 0.041);
  const spacing = 0.03;
  const contactGeometry = new CircleGeometry(0.007, 24);
  const contactMaterial = new MeshBasicMaterial({
    color: 0x39291f,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  const rods = insertions.map(({ side, at }, index) => {
    const rod = new Group();
    const contact = new Mesh(contactGeometry, contactMaterial);
    contact.rotation.x = -Math.PI / 2;
    contact.position.set(side * spacing, ash.position.y + 0.0004, 0);
    contact.visible = false;
    offering.add(contact);
    const stem = handle.clone(),
      wood = stick.clone(),
      tip = ember.clone();
    stem.name = 'red_base';
    wood.name = 'incense_coating';
    tip.name = 'ember';
    stem.position.y = handleLength / 2;
    // A soft ember halo, with a bright core in the actual stick geometry.
    const halo = new Mesh(
      haloPlane,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        toneMapped: false,
        vertexShader: `varying vec2 st;
        void main(){
          st=uv-.5;
          gl_Position = projectionMatrix * (modelViewMatrix*vec4(0.,0.,0.,1.)+vec4(position.xy*length(modelMatrix[0].xyz),0.,0.));
        }`,
        fragmentShader: `varying vec2 st;
        void main(){gl_FragColor=vec4(1.,.28,.02,.5*exp(-21.*dot(st,st)));}`,
      }),
    );
    tip.scale.y = 0.64;
    tip.add(halo);
    rod.add(stem, wood, tip);
    bundle.add(rod);
    const smoke = new Mesh(
      wispPlane,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        toneMapped: false,
        uniforms: { age: { value: 0 }, opacity: { value: 0 }, seed: { value: side * 1.94 } },
        vertexShader: `
        varying vec2 tex;
        void main(){
          tex=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
        fragmentShader: `
        varying vec2 tex;
        uniform float age,seed,opacity;
        void main(){
          float h=tex.y, t=age*1.7;
          float d=h*9.-t;
          float wave=.11*sin(d+seed)+.045*cos(2.2*d+seed+t*.45);
          float x=tex.x-.5-h*wave-.14*h*h;
          float width=.009+.058*h*h+.019*h*(1.+sin(d));
          float w=x/width;
          float curl=(x+h*.052*sin(16.*h-t*1.6+seed))/(width*.7);
          float a=(.52*exp(-w*w)+.27*exp(-curl*curl))*(1.-smoothstep(.05,1.,h));
          a*=smoothstep(0.,.035,h)*smoothstep(h*2.1,h*2.1+.6,age+.9)*opacity;
          gl_FragColor=vec4(.89,.90,.91,a);
        }`,
      }),
    );
    smoke.visible = false;
    offering.add(smoke);
    smoke.name = 'smoke';
    const spark = flame();
    spark.visible = false;
    offering.add(spark);
    return { side, at, index, rod, wood, tip, smoke, spark, contact };
  });

  const grip = new Vector3(),
    aim = new Vector3(),
    wrist = new Vector3();
  const inverse = new Quaternion(),
    upright = new Quaternion();
  const tilt = new Quaternion(),
    axis = new Vector3(0, 0, 1);

  // Dimensions in eye space (metres). The stick lies between the opposing
  // pads of the thumb and index finger, not on the wrist axis.
  const pitch = 0.008;
  const pad = 0.0046;
  const pinchDepth = 0.00058;
  // Leave room above the fingers as the lit bundle shortens in the hand.
  const transferHeight = 0.118;
  const handoffX = 0.102;
  const secondPickup = insertions[1].at - approach;
  const handRotation = new Quaternion(),
    turn = new Quaternion(),
    up = new Vector3(0, 1, 0);
  const flexion = new Quaternion(),
    across = new Vector3(1, 0, 0);
  // The two hands share this frame, so the stems cannot slide under the
  // fingertips as the eye pitches forward. Fan only after the grip closes.
  let fan = 0;
  const seatedY = -0.024;

  function wash({ lift, dip, together, slide, sway }: ReturnType<typeof washing>) {
    const { basin } = props;
    for (const hand of [left, right]) {
      const side = hand === left ? -1 : 1;
      // The palms slide in opposite directions along a common tilted plane.
      // Follow the taper of the fingers as the contact moves off the palm.
      const travel = side * slide;
      hand.wash(together, travel);
      hand.position.set(
        side * (0.11 - 0.0561 * together + 0.012 * Math.sin(Math.PI * together) - 0.0037 * slide * slide),
        0.145 - 0.127 * dip + 0.033 * together + 0.012 * travel,
        0.055 + 0.15 * (1 - lift) + 0.026 * travel,
      );
      hand.position.applyQuaternion(basin.quaternion).add(basin.position);
      hand.rotation.set(
        -0.19 - 0.228 * dip + 0.025 * side * sway,
        side * (0.19 + 0.063 * together),
        side * 1.42 * (1 - together),
        'YXZ',
      );
      hand.quaternion.premultiply(basin.quaternion);
    }
  }

  function prepare(age: number, camera: PerspectiveCamera) {
    carried.position.copy(camera.position).sub(vessel.position);
    carried.quaternion.copy(camera.quaternion);
    const rinse = props.update(age);
    if (rinse) {
      setWet(rinse.wet);
      wash(rinse);
      return rinse.lift;
    }
    if (age < takeAt) {
      setWet(1 - towel.dry(age - dryAt, left, right));
      return;
    }
    setWet(0);
    const t = age - takeAt;
    inverse.copy(camera.quaternion).invert();
    fan = ease(age, lampDown + 1.54, saluteAt) - ease(age, saluteEnd, saluteEnd + 0.5);
    const take = ease(t, 0, 1.02);
    const light = ease(t, 1.26, 1.93) - ease(t, 2.34, 2.91);
    const wave = ease(t, 2.45, 2.82) - ease(t, 3.14, 3.36);
    const salute = ease(age, lampDown + 0.64, saluteAt - 0.22) - ease(age, saluteEnd, passAt - 0.16);
    const bend = standingBend(age);
    const after = age - passAt;
    const pass = ease(after, 0.07, 0.82);
    // Move the spare stick out of the left hand's path after the handoff.
    const reposition = ease(age, secondPickup, secondPickup + 0.36);
    grip.set(
      -0.061 * light + handoffX * pass + 0.036 * reposition,
      -0.125 +
        0.021 * light -
        0.55 * (1 - take) +
        0.046 * salute -
        0.043 * bend +
        0.021 * wave * Math.sin((t - 2.48) * 17),
      -0.49 + (0.096 + 0.04 * ease(camera.aspect, 0.8, 1.4)) * salute - 0.018 * bend,
    );
    tilt.setFromAxisAngle(axis, -0.94 * light);
    if (age < lampDown) {
      left.position
        .set(-pitch + pad, -0.002, -pinchDepth)
        .applyQuaternion(tilt)
        .add(grip);
      left.quaternion.copy(tilt);
      left.pose(1, 0, 1);
      right.rotation.set(0, 0, 0);
      right.position.copy(props.lamp.position);
      right.position.y -= 0.133;
      right.position.z -= 0.003;
      right.position.x -= 0.0009;
      right.pose(0.61, 0, 1);
      return;
    }

    // The right hand holds the remaining sticks until the left has taken
    // the last one. Keep a small stagger at the thumbs as in a real pinch.
    const join = ease(age, lampDown, lampDown + 0.82);
    const takeBundle = ease(age, lampDown + 0.84, lampDown + 1.54);
    const exchange = ease(after, 0, 0.82);
    const turnLeft = takeBundle - exchange;
    const apart = Math.sin(Math.PI * turnLeft);
    tilt.setFromAxisAngle(across, -camera.rotation.x * fan);
    left.position
      .set(
        (-pitch + pad) * (1 - turnLeft) - 0.076 * apart,
        -0.002 * (1 - takeBundle) - 0.0035 * fan + transferHeight * exchange,
        -pinchDepth * (1 - turnLeft) + 0.021 * apart,
      )
      .applyQuaternion(tilt)
      .add(grip);
    left.quaternion.copy(tilt);
    left.pose(1, 0, 1, turnLeft);

    // Clear the last stick with the index pad before dropping the wrist.
    const release = age - (lastInsertion - approach);
    const lower = ease(release, 0.1, 1.05);
    right.position
      .set(
        0.125 * (1 - join) + 0.109 * ease(release, 0, 0.44),
        -0.62 * (1 - join + lower) + 0.0035 * fan,
        -0.003 * Math.sin(Math.PI * ease(release, 0, 0.12)),
      )
      .applyQuaternion(tilt)
      .add(grip);
    right.quaternion.copy(tilt);
    right.pose(1, 0, 1, 1 - ease(release, 0.18, 1.35));
  }

  function carry(t: number, camera: PerspectiveCamera, rod: Group, index: number, side: number, at: number) {
    // For the far side, lower the grip outside the centre ember first.
    // The final straight stroke begins 4 mm above the ash and seats 20 mm.
    const fromRight = side === 1;
    const pressHeight = fromRight ? 0.024 : 0.105;
    const reach = ease(t, at - approach, at - stroke.press);
    const press = ease(t, at - stroke.press, at);
    const openAt = at + stroke.hold;
    const open = ease(t, openAt, openAt + 0.2);
    const withdraw = ease(t, openAt + (fromRight ? 0.14 : 0.08), at + returnTime);
    // Spread the tips slightly above a close grip at the red bases.
    const offset = (index - 1) * (pitch - 0.0022 * fan);
    const returning = index < insertions.length - 1;

    // One rigid path for the pinch and stick. First line up vertically,
    // then push straight down. The closed hand holds the stem in the ash.
    aim
      .set(spacing * side, seatedY + pressHeight * (1 - press), 0)
      .sub(carried.position)
      .applyQuaternion(inverse);
    wrist.set(offset, 0, 0).applyQuaternion(tilt).add(grip);
    // Separate lateral progress from lift. Stay on the outside of each
    // planted ember, with no change of lateral direction on the way in.
    const startX = wrist.x;
    wrist.lerp(aim, reach);
    const arc = Math.sin(reach * Math.PI);
    const detour = fromRight ? ease(reach, 0.12, 0.57) : 0;
    if (fromRight) {
      // The right hand continues moving with the spare after pickup.
      if (reach > 0) wrist.x = MathUtils.lerp(handoffX, aim.x, reach ** 3.15);
      wrist.y -= 0.009 * arc;
      wrist.addScaledVector(aim.set(0, 0, 1).applyQuaternion(inverse), 0.03 * detour * arc);
    } else if (side === -1) {
      wrist.x = MathUtils.lerp(aim.x, startX, (1 - reach) ** 1.72);
      wrist.y += 0.085 * arc;
      wrist.addScaledVector(aim.set(0, 0, 1).applyQuaternion(inverse), -0.035 * arc);
    } else {
      wrist.x -= 0.018 * arc;
      wrist.y += 0.052 * arc;
    }
    rod.position.copy(wrist).applyQuaternion(camera.quaternion).add(carried.position);
    rod.quaternion.copy(camera.quaternion).multiply(tilt).slerp(upright, reach);

    if (fan) rod.quaternion.multiply(turn.setFromAxisAngle(axis, (1 - index) * 0.048 * fan));
    if (t < at - approach || t >= at + returnTime) return;
    const relax = open - (returning ? ease(t, at + returnTime - 0.23, at + returnTime) : 0);
    // Tip the palm forward around the thumb and index pads as the arm extends.
    // The stick stays vertical during the press. Small offsets follow the
    // rounded surfaces of the two pads as the contact point rolls across them.
    const flex = ease(reach, 0.09, 1);
    const roll = (fromRight ? 1.675 : -0.22) * reach;
    turn.setFromAxisAngle(up, roll);
    handRotation.copy(inverse).multiply(rod.quaternion).multiply(turn);
    const angle = fromRight ? 0.62 * flex : flex;
    flexion.setFromAxisAngle(fromRight ? axis : across, -angle);
    left.quaternion.copy(handRotation).multiply(flexion).slerp(upright, withdraw);

    const releaseArc = open * (1 - open);
    if (fromRight) {
      // Side grip. Roll around the index pad so the middle finger clears
      // the centre ember, then draw the fingertips back before retreating.
      const slide = angle * (0.031 - 0.0136 * angle);
      const depth = angle * (0.004 + angle * (0.011 - 0.0054 * angle));
      left.position.set(
        pad * Math.cos(angle) - slide,
        transferHeight - 0.004 * detour + 0.014 * angle,
        -pinchDepth - depth,
      );
    } else {
      // Forward grip. Piecewise contact offsets (metres) for the three
      // surfaces of the bent index finger as the palm pitches forward.
      const slide = Math.min(flex * 0.01075, 0.0023 + flex * 0.005, 0.00445 + flex * 0.0007, 0.005);
      const depth = Math.max(flex * 0.00975, flex * 0.013 - 0.0013, flex * 0.0155 - 0.00255);
      left.position.set(
        pad + slide,
        transferHeight + 0.004 * flex,
        depth - pinchDepth * Math.cos(flex) + 0.012 * releaseArc,
      );
    }
    left.position.x -= 0.046 * open;
    left.position.applyQuaternion(handRotation).add(wrist);
    if (fromRight) {
      left.position.x += 0.031 * open;
      left.position.addScaledVector(aim.set(-0.008, 0, 0.016).applyQuaternion(inverse), releaseArc);
    }
    aim.copy(grip);
    aim.x += offset + pitch + pad;
    aim.y += transferHeight;
    aim.z -= pinchDepth;
    if (!returning) {
      aim.y -= 0.51;
      aim.x -= 0.3;
      aim.z += 0.17;
    }
    left.position.lerp(aim, withdraw);
    // Approach the next grip from the left only as the pads close.
    if (returning) left.position.x -= (fromRight ? 0.11 : 0.27) * withdraw ** 3 * (1 - withdraw);

    const retreat = Math.sin(withdraw * Math.PI);
    left.position.y += (returning ? 0.04 : 0.044) * retreat;
    left.position.z += (returning ? 0.045 : 0.052) * retreat;

    left.pose(1 - relax, relax, 1 - relax);
  }

  function update(age: number, camera: PerspectiveCamera, reduced: boolean, skippedAt?: number) {
    offering.visible = age >= 0;
    const preparing = age >= 0 && age < ritualDuration && skippedAt === undefined;
    carried.visible = hands.visible = preparing && age < leaveBowl;
    bundle.visible = age >= takeAt;
    towel.mesh.visible = carried.visible && age >= dryAt && age < takeAt;
    if (!offering.visible) return false;
    const lift = carried.visible ? (prepare(age, camera) ?? 0) : 0;
    const start = burnStart(skippedAt);
    const elapsed = Math.max(0, age - start);
    const remaining = age >= start + burnDuration ? 0 : 1 - elapsed / burnDuration;
    const length = fuelLength * remaining;
    const burning = age >= start && remaining > 0;
    const flameSize = ease(age, ignition, ignition + 0.27) - ease(age, ignition + 0.9, ignition + 1.26);
    const smokeAge = elapsed - 1.16;
    for (const { side, at, index, rod, wood, tip, smoke, spark, contact } of rods) {
      const planted = age >= at;
      if (carried.visible && bundle.visible && age < at + returnTime) carry(age, camera, rod, index, side, at);
      else {
        rod.position.set(spacing * side, seatedY, 0);
        rod.quaternion.identity();
      }
      contact.visible = age >= at - stroke.press && rod.position.y < ash.position.y + 0.025;
      if (contact.visible)
        contact.scale.setScalar(0.35 + 0.65 * (1 - ease(rod.position.y, ash.position.y, ash.position.y + 0.025)));
      wood.visible = length > 0;
      wood.scale.y = remaining;
      wood.position.y = handleLength + length / 2;
      tip.position.y = handleLength + length;
      tip.visible = burning;

      spark.visible = !reduced && flameSize > 0;
      smoke.visible = burning && !reduced && smokeAge >= 0;
      if (!spark.visible && !smoke.visible) continue;
      const end = aim.copy(tip.position).multiply(rod.scale).applyQuaternion(rod.quaternion).add(rod.position);
      if (spark.visible) {
        spark.position.copy(end);
        spark.scale.setScalar(flameSize * (0.7 + 0.09 * Math.sin(age * 34 + side)));
        spark.quaternion.copy(camera.quaternion);
      }
      if (!smoke.visible) continue;
      const size = 0.55;
      smoke.scale.setScalar(size);
      smoke.position.copy(end);
      smoke.position.y += (wispPlane.parameters.height * size) / 2;
      smoke.rotation.y = Math.atan2(camera.position.x - burner.x, camera.position.z - burner.z);
      smoke.material.uniforms.age.value = smokeAge;
      smoke.material.uniforms.opacity.value =
        (planted ? 1 : 0.54) * (1 - ease(elapsed, burnDuration - 0.8, burnDuration));
    }
    if (carried.visible) {
      // Lift the leading elbow during the low right-hand-side placement,
      // keeping the cuff above the rim until the fingers have opened.
      const pressTime = age - insertions[1].at;
      const elbow = ease(pressTime, -stroke.press, 0) - ease(pressTime, stroke.hold + 0.17, returnTime);
      left.follow(lift + 1.54 * elbow);
      right.follow(lift);
    }
    return burning && age >= ritualDuration;
  }
  return { vessel, trim, offering, mat, update };
}
