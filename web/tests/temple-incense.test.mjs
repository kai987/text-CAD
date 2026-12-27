import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { makeIncense, extinguishAt } from '../src/temple-incense.ts';
import {
  insertions,
  approach,
  returnTime,
  dryAt,
  takeAt,
  lampDown,
  ignition,
  bowCount,
  bowInterval,
  bowNumber,
  firstBow,
  saluteAt,
  saluteEnd,
  saluteInterval,
  standingBend,
  frameOffering,
  leaveBowl,
  stroke,
  obeisance,
  ritualDuration,
  stageAt,
} from '../src/temple-ritual.ts';
import { burner, eyeHeight, ground, visitStops } from '../src/temple-path.ts';

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} != ${expected}`);

function atTable() {
  const camera = new PerspectiveCamera(65, 16 / 9, 0.055, 820);
  const { x, z, pitch } = visitStops.altar;
  camera.position.set(x, ground(x, z) + eyeHeight, z);
  camera.rotation.x = pitch;
  const { offering, vessel, update } = makeIncense();
  function frame(age, reduced = false, skippedAt) {
    camera.position.set(x, ground(x, z) + eyeHeight, z);
    camera.rotation.set(pitch, 0, 0, 'YXZ');
    frameOffering(camera, age);
    camera.updateMatrixWorld();
    const lit = update(age, camera, reduced, skippedAt);
    vessel.updateMatrixWorld(true);
    return lit;
  }
  const parts = (name) => offering.getObjectsByProperty('name', name);
  return {
    frame,
    camera,
    offering,
    hands: parts('offering_hands')[0],
    towel: parts('hand_towel')[0],
    lamp: parts('lighting_lamp')[0],
    basin: parts('water_basin')[0],
    bases: parts('red_base'),
    sticks: parts('incense_coating'),
    tips: parts('ember'),
    smoke: parts('smoke'),
  };
}

test('the offering progresses from washing and drying to lighting, a two-handed salute and a kneeling bow', () => {
  const { frame, camera, hands, offering, lamp, basin, towel, tips, smoke, bases } = atTable();
  frame(-1);
  assert.ok(!offering.visible);
  assert.equal(stageAt(1), 'wash');
  frame(1);
  assert.ok(basin.visible && !lamp.visible && hands.visible);
  assert.ok(!towel.visible);
  assert.equal(stageAt(dryAt), 'dry');
  frame(dryAt + 1);
  assert.ok(towel.visible && hands.visible && !basin.visible && !lamp.visible);
  assert.ok(bases.every((b) => !b.parent.parent.visible));
  assert.equal(stageAt(takeAt), 'take');
  frame(takeAt + 0.9);
  assert.ok(!towel.visible && bases.every((b) => b.parent.parent.visible));
  assert.ok(!basin.visible && tips.every((t) => !t.visible));
  assert.equal(stageAt(ignition), 'light');
  frame(ignition);
  assert.ok(lamp.visible && tips.every((t) => t.visible));
  for (const aspect of [16 / 9, 390 / 680]) {
    camera.aspect = aspect;
    camera.fov = aspect < 1 ? 82 : 65;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    frame(saluteAt - 0.1);
    assert.equal(stageAt(takeAt + 4.35), 'raise');
    assert.ok(hands.visible && !lamp.visible && smoke.every((s) => s.visible));
    const palms = hands.children.map(
      (arm) =>
        arm.children
          .find((mesh) => mesh.isSkinnedMesh)
          .skeleton.getBoneByName('wrist')
          .getWorldPosition(new Vector3())
          .project(camera).x,
    );
    assert.ok(palms[0] > -1 && palms[1] < 1);
    for (const base of bases) {
      // The pinch is just below the junction of the red handle and coating.
      const { x, y } = base.localToWorld(new Vector3(0, base.geometry.parameters.height / 2, 0)).project(camera);
      assert.ok(x > palms[0] && x < palms[1] && Math.abs(y) < 0.1);
    }
  }
  assert.equal(stageAt(firstBow), 'kneel');
  assert.deepEqual(obeisance(firstBow + 2), { retreat: 1, kneel: 1, bend: 1 });
  assert.deepEqual(obeisance(ritualDuration), { retreat: 0, kneel: 0, bend: 0 });
  assert.equal(stageAt(ritualDuration), null);
});

test('three measured standing bows move the eyes and lit incense as a unit before the first insertion', () => {
  const { frame, camera, bases, hands, tips } = atTable();
  assert.equal(bowCount, 3);
  assert.ok(saluteInterval >= 3.5);
  assert.ok(saluteAt > ignition && saluteEnd < insertions[0].at);
  assert.equal(stageAt(saluteAt - 0.05), 'raise');
  assert.equal(stageAt(saluteEnd), 'centre');
  assert.equal(bowNumber(saluteEnd), 0);
  frame(saluteAt);
  const startEye = camera.position.clone();
  const centre = bases[1].parent;
  const start = centre.getWorldPosition(new Vector3());
  const upright = camera.rotation.x;
  let count = 0,
    previous = 0;
  for (let n = 0; n < 60 * (saluteEnd - saluteAt); n++) {
    const t = saluteAt + n / 60;
    const bend = standingBend(t);
    if (bend >= 0.99 && previous < 0.99) count++;
    assert.ok(Math.abs(previous - bend) < 0.021);
    previous = bend;
  }
  assert.equal(count, 3);
  for (let i = 0; i < bowCount; i++) {
    const t = saluteAt + i * saluteInterval;
    for (const phase of [0, 0.65, 1.45, 1.84, 2.7, 3.65]) {
      frame(t + phase);
      assert.equal(stageAt(t + phase), 'salute');
      assert.equal(bowNumber(t + phase), i + 1);
      assert.equal(obeisance(t + phase).kneel, 0);
      assert.ok(hands.visible && tips.every((tip) => tip.visible));
      const anchor = centre.getWorldPosition(new Vector3());
      const up = centre
        .localToWorld(new Vector3(0, 1, 0))
        .sub(anchor)
        .normalize();
      close(up.y, 1);
      if (phase === 1.45 || phase === 1.84) {
        assert.ok(camera.rotation.x < upright - 0.5 && camera.position.y < startEye.y - 0.1);
        assert.ok(anchor.y < start.y - 0.25);
      }
      if (phase === 0 || phase === 3.65) {
        close(camera.position.distanceTo(startEye), 0);
        close(camera.rotation.x, upright);
        close(anchor.distanceTo(start), 0);
      }
    }
  }
});

test('both hands alternate on the towel, then lower it before picking up the incense', () => {
  const { frame, towel, hands } = atTable();
  let previous = 0,
    reversals = 0;
  const point = new Vector3();
  for (let n = 0; n < 90; n++) {
    const t = dryAt + ((takeAt - dryAt) * n) / 90;
    frame(t);
    assert.equal(stageAt(t), 'dry');
    assert.ok(towel.visible);
    const [left, right] = hands.children.map((hand) => towel.worldToLocal(hand.getWorldPosition(point)).clone());
    assert.ok(left.x < 0 && right.x > 0);
    const direction = Math.sign(left.y - right.y);
    if (Math.abs(left.y - right.y) < 0.055) continue;
    if (previous && previous !== direction) reversals++;
    previous = direction;
    assert.ok(towel.scale.x < 0.85);
  }
  assert.ok(reversals >= 3);
  frame(takeAt);
  assert.equal(towel.visible, false);
  frame(dryAt + 1);
  frame(ritualDuration, false, dryAt + 1);
  assert.ok(!hands.visible && !towel.visible);
});

test('both hands lose their wet sheen progressively as the cloth absorbs water', () => {
  const { frame, hands } = atTable();
  const skin = hands.children.map((arm) => arm.children.find((m) => m.isSkinnedMesh).material);
  const sheen = (t) => {
    frame(t);
    assert.equal(skin[0].roughness, skin[1].roughness);
    return skin[0].roughness;
  };
  const dry = sheen(0),
    wet = sheen(dryAt),
    wiping = sheen((dryAt + takeAt) / 2);
  assert.ok(wet < wiping && wiping < dry);
  close(sheen(takeAt), dry);
  close(sheen(dryAt), wet);
});

test('each stick approaches without backtracking and the second handoff has no lateral flick', () => {
  const { frame, hands, bases, camera } = atTable();
  const hand = hands.children[0].children.find((m) => m.isSkinnedMesh);
  const world = (o) => o.getWorldPosition(new Vector3());
  const pad = (name) => world(hand.skeleton.getBoneByName(name));
  const second = insertions[1].at;
  for (const [i, { at }] of insertions.entries()) {
    let previous = Infinity;
    for (let n = 0; n <= 60; n++) {
      frame(at - approach + (stroke.reach * n) / 60);
      const x = world(bases[i].parent).x;
      assert.ok(x <= previous + 1e-7, `stick ${i + 1} changed direction`);
      previous = x;
    }
  }
  for (const [start, end, direction] of [
    [second - approach, second - stroke.press, -1],
    [second + stroke.hold, second + returnTime, 1],
  ]) {
    let previous;
    for (let n = 0; n <= 90; n++) {
      frame(start + ((end - start) * n) / 90);
      const pinch = pad('thumb-tip').lerp(pad('index-tip'), 0.5);
      const x = [pinch.x, pinch.project(camera).x, world(hand).project(camera).x];
      if (previous) {
        for (const [i, value] of x.entries())
          assert.ok(direction * (value - previous[i]) >= -1e-6, `reversal on track ${i} at sample ${n}`);
      }
      previous = x;
    }
  }
});

test('the left hand plants the centre, right and left sticks upright, 30 mm apart', () => {
  const { frame, bases, hands } = atTable();
  assert.equal(bases.length, 3);
  for (const [i, { at }] of insertions.entries()) {
    frame(at - 0.28);
    assert.equal(stageAt(at - 0.28), ['centre', 'right', 'left'][i]);
    assert.ok(hands.children[0].position.z < hands.children[1].position.z);
    frame(at);
    for (const [j, base] of bases.entries()) {
      const rod = base.parent;
      if (j > i) {
        assert.ok(rod.position.z > 0.15);
        continue;
      }
      close(rod.position.x, [0, 0.03, -0.03][j]);
      close(rod.position.y, -0.024);
      close(rod.position.z, 0);
      close(rod.rotation.z, 0);
      close(rod.scale.y, 1);
    }
  }
  frame(leaveBowl);
  assert.ok(!hands.visible);
});

test('one ignition burns all three sticks evenly in 30 minutes, stopping at the red bases', () => {
  const { frame, bases, sticks, tips, smoke } = atTable();
  frame(ignition - 0.01);
  assert.ok(tips.every((tip) => !tip.visible));
  close(extinguishAt(), ignition + 1800);
  const anchored = [];
  for (const age of [
    ignition,
    ignition + 1,
    saluteAt,
    saluteAt + 2,
    saluteEnd,
    ...insertions.map((x) => x.at),
    firstBow,
    ignition + 60,
    ignition + 900,
    ritualDuration,
    ignition + 1799.99,
    ignition + 1800,
    ignition + 1805,
  ]) {
    const lit = age < ignition + 1800;
    assert.equal(frame(age), lit && age >= ritualDuration);
    for (const [i, stick] of sticks.entries()) {
      const base = bases[i],
        tip = tips[i],
        plume = smoke[i];
      assert.ok(base.visible);
      if (age >= insertions[i].at) {
        anchored[i] ??= base.matrixWorld.clone();
        for (const [j, value] of base.matrixWorld.elements.entries())
          assert.ok(Math.abs(value - anchored[i].elements[j]) < 1e-12);
      }
      assert.equal(stick.visible, lit);
      assert.equal(tip.visible, lit);
      assert.equal(plume.visible, lit && age >= ignition + 1.16);
      const boundary = base.position.y + base.geometry.parameters.height / 2;
      const length = stick.geometry.parameters.height * stick.scale.y;
      close(length, 0.144 * Math.max(0, 1 - (age - ignition) / 1800));
      if (age === ignition) {
        const foot = base.localToWorld(new Vector3(0, -base.geometry.parameters.height / 2, 0));
        close(foot.distanceTo(tip.getWorldPosition(new Vector3())), 0.21);
      }
      close(stick.position.y - length / 2, boundary);
      close(tip.position.y, boundary + length);
      if (age >= insertions[2].at)
        close(tip.getWorldPosition(new Vector3()).y, tips[0].getWorldPosition(new Vector3()).y);
      if (plume.visible) {
        const origin = plume.localToWorld(new Vector3(0, -plume.geometry.parameters.height / 2, 0));
        close(origin.distanceTo(tip.getWorldPosition(new Vector3())), 0);
      }
    }
  }
  frame(1);
  assert.ok(smoke.every((s) => !s.visible));
});

test('skipping before or after ignition preserves the same burn time on all three sticks', () => {
  const { frame, sticks, tips } = atTable();
  for (const skip of [dryAt + 1, ignition + 1, saluteAt + 2, insertions[0].at + 1, firstBow + 5]) {
    frame(skip);
    const before = sticks.map((stick) => stick.scale.y);
    const end = ritualDuration + 1800 - Math.max(0, skip - ignition);
    close(extinguishAt(skip), end);
    assert.equal(frame(ritualDuration, false, skip), true);
    for (const [i, stick] of sticks.entries()) close(stick.scale.y, before[i]);
    assert.equal(frame(end - 0.1, false, skip), true);
    assert.ok(tips.every((t) => t.visible));
    assert.equal(frame(extinguishAt(skip), false, skip), false);
    assert.ok(tips.every((t) => !t.visible));
  }
});

test('reduced motion omits hands and smoke and still allows 30 minutes of burning', () => {
  const { frame, hands, smoke, sticks, tips } = atTable();
  assert.equal(frame(ritualDuration + 900, true, 0), true);
  assert.ok(!hands.visible && smoke.every((p) => !p.visible));
  for (const stick of sticks) close(stick.scale.y, 0.5);
  assert.ok(tips.every((t) => t.visible));
  assert.equal(frame(ritualDuration + 1800, true, 0), false);
  assert.ok(sticks.every((s) => !s.visible) && tips.every((t) => !t.visible));
});

test('each hand flexes its own finger joints without stretching the bones', () => {
  const { frame, hands } = atTable();
  const [left, right] = hands.children.map((arm) => arm.children.find((o) => o.isSkinnedMesh));
  assert.notEqual(left.skeleton, right.skeleton);
  const joint = (mesh, name) => mesh.skeleton.getBoneByName(name);
  const bones = left.skeleton.bones;
  const lengths = bones.map((b) => b.position.length());
  // Opposition is mostly at the thumb base and MCP, with a small tip adjustment.
  const minimumDegrees = {
    'thumb-base': 15,
    'thumb-mcp': 15,
    'thumb-ip': 10,
    'index-mcp': 10,
    'index-pip': 25,
    'index-dip': 15,
    'middle-pip': 40,
    'ring-pip': 55,
    'little-pip': 55,
  };
  // Compare the same phase of two consecutive grips, before release begins.
  frame(insertions[0].at - 0.4);
  const grip = new Map(Object.keys(minimumDegrees).map((n) => [n, joint(left, n).quaternion.clone()]));
  const other = joint(right, 'index-pip').quaternion.clone();
  const pad = joint(left, 'index-tip').getWorldPosition(new Vector3());
  frame(insertions[0].at + 0.4);
  for (const [name, degrees] of Object.entries(minimumDegrees)) {
    assert.ok(grip.get(name).angleTo(joint(left, name).quaternion) > (degrees * Math.PI) / 180, name);
  }
  for (const [i, b] of bones.entries()) close(b.position.length(), lengths[i]);
  close(other.angleTo(joint(right, 'index-pip').quaternion), 0);
  assert.ok(joint(left, 'index-tip').getWorldPosition(new Vector3()).distanceTo(pad) > 0.1);
  frame(insertions[1].at - 0.4);
  close(grip.get('index-pip').angleTo(joint(left, 'index-pip').quaternion), 0);
});

test('wrists track both cuffs smoothly while the elbows extend and fold back', () => {
  const { frame, hands } = atTable();
  const arms = hands.children.map((arm) => {
    const hand = arm.children.find((c) => c.isSkinnedMesh);
    return {
      arm,
      joint: hand.skeleton.getBoneByName('forearm'),
      sleeve: arm.getObjectByName('sleeve').geometry.attributes.position,
    };
  });
  const previous = new Map();
  const cuff = new Vector3(),
    vertex = new Vector3();
  const angle = (q) => 2 * Math.acos(q.w);
  for (let n = 0; n < leaveBowl * 60; n++) {
    const t = n / 60;
    frame(t);
    for (const { arm, joint, sleeve } of arms) {
      const q = joint.quaternion;
      assert.ok(angle(q) < 1.27, 'overbent wrist at ' + t);
      // Props change below the field of view between gestures.
      if (previous.has(joint) && ![dryAt, takeAt, lampDown].some((at) => n === Math.round(at * 60)))
        assert.ok(q.angleTo(previous.get(joint)) < 0.12, 'wrist snap at ' + t);
      previous.set(joint, q.clone());

      // The innermost cuff ring surrounds the skin 50 mm up the forearm.
      // Its centre must coincide with the joint axis, even on a mirrored arm.
      cuff.set(0, 0, 0);
      for (let i = sleeve.count - 32; i < sleeve.count; i++) cuff.add(vertex.fromBufferAttribute(sleeve, i));
      cuff.divideScalar(32).applyMatrix4(arm.matrixWorld);
      assert.ok(cuff.distanceTo(joint.localToWorld(vertex.set(0, -50, 0))) < 1e-6);
    }
  }
  const left = arms[0].joint;
  for (const { at } of insertions) {
    frame(at - stroke.press);
    const raised = left.quaternion.clone();
    frame(at);
    assert.ok(raised.angleTo(left.quaternion) > 0.09, 'the wrist should yield as the stick descends');
    const seated = left.quaternion.clone();
    frame(at + 0.68);
    assert.ok(seated.angleTo(left.quaternion) > 0.15, 'the wrist should relax on withdrawal');
  }
});

test('all three strokes keep the left pinch locked to a vertical stick until it seats', () => {
  const { frame, hands, bases } = atTable();
  const skin = hands.children[0].children.find((c) => c.isSkinnedMesh);
  const pads = ['thumb-tip', 'index-tip'].map((n) => skin.skeleton.getBoneByName(n));
  const world = (o) => o.getWorldPosition(new Vector3());
  for (const [i, { at }] of insertions.entries()) {
    const rod = bases[i].parent;
    frame(at - stroke.press);
    const start = world(rod),
      relative = pads.map((p) => world(p).sub(start));
    let previous = start.y;
    for (let n = 1; n <= 30; n++) {
      frame(at - stroke.press * (1 - n / 30));
      const now = world(rod);
      assert.ok(now.y < previous);
      previous = now.y;
      close(now.x, start.x);
      close(now.z, start.z);
      for (const [j, pad] of pads.entries()) close(world(pad).sub(now).distanceTo(relative[j]), 0);
    }
    const seated = world(rod);
    close(start.y - seated.y, i === 1 ? 0.024 : 0.105);
    assert.ok(seated.y < burner.y - 0.004);
    frame(at + stroke.hold);
    for (const [j, pad] of pads.entries()) close(world(pad).sub(seated).distanceTo(relative[j]), 0);
    frame(at + 0.49);
    close(world(rod).distanceTo(seated), 0);
    assert.ok(world(pads[0]).sub(seated).distanceTo(relative[0]) > 0.08);
  }
});

test('the visitor kneels once and completes three slow bows with separate upright pauses', () => {
  assert.equal(bowCount, 3);
  assert.ok(bowInterval >= 4);
  assert.equal(bowNumber(firstBow - 0.1), 0);
  for (let i = 0; i < 3; i++) {
    const t = firstBow + i * bowInterval;
    for (const phase of [0.05, 1.7, 2.3, 4.25]) {
      assert.equal(bowNumber(t + phase), i + 1);
      close(obeisance(t + phase).kneel, 1);
    }
    close(obeisance(t).bend, 0);
    close(obeisance(t + 0.8).bend, 0.5);
    close(obeisance(t + 1.65).bend, 1);
    close(obeisance(t + 2.3).bend, 1);
    close(obeisance(t + 3.175).bend, 0.5);
    close(obeisance(t + 4.25).bend, 0);
  }
  let bows = 0,
    previous = 0;
  for (let i = 0; i < ritualDuration * 60; i++) {
    const { bend } = obeisance(i / 60);
    if (previous < 0.99 && bend >= 0.99) bows++;
    assert.ok(Math.abs(bend - previous) < 0.017);
    previous = bend;
  }
  assert.equal(bows, 3);
  assert.equal(bowNumber(ritualDuration), 0);
});
