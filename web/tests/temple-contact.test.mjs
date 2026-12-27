import assert from 'node:assert/strict';
import test from 'node:test';
import { DoubleSide, Matrix4, PerspectiveCamera, Ray, Vector3 } from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { makeIncense } from '../src/temple-incense.ts';
import { burner, eyeHeight, ground, visitStops } from '../src/temple-path.ts';
import {
  dryAt,
  dryDuration,
  takeAt,
  saluteAt,
  saluteInterval,
  saluteEnd,
  bowCount,
  passAt,
  insertions,
  frameOffering,
  leaveBowl,
  offeringView,
  ritualDuration,
} from '../src/temple-ritual.ts';

// Evaluate the deformed triangles, not the open hand's rest bounds.
// Only the test runner loads the collision library.
function fixture() {
  const { offering, vessel, trim, update } = makeIncense();
  const camera = new PerspectiveCamera(65, 1.6, 0.055, 820);
  const arms = offering.getObjectByName('offering_hands').children;
  const basin = offering.getObjectByName('water_basin');
  const water = basin.getObjectByName('basin_water');
  const tips = offering.getObjectsByProperty('name', 'ember');
  const [lamp, candle, wick] = offering.getObjectByName('lighting_lamp').children;
  const towel = offering.getObjectByName('hand_towel');
  const bodies = [];
  function solid(mesh, group) {
    const geometry = mesh.geometry.clone();
    geometry.boundsTree = new MeshBVH(geometry);
    bodies.push({ mesh, geometry, group });
  }
  // The wrist intentionally continues inside its own cuff. Water, fire
  // and smoke are not rigid bodies. All other groups must stay separate.
  for (const arm of arms) for (const mesh of arm.children) solid(mesh, arm.name);
  solid(towel, 'towel');
  for (const mesh of basin.children) if (!mesh.material.transparent) solid(mesh, 'basin');
  for (const mesh of [lamp, candle, wick]) solid(mesh, 'lamp');
  for (const [i, base] of offering.getObjectsByProperty('name', 'red_base').entries()) {
    for (const part of base.parent.children) solid(part, 'incense ' + i);
  }
  for (const part of trim.children) solid(part, part.geometry.type === 'CircleGeometry' ? 'ash' : 'censer');
  const vertex = new Vector3(),
    transform = new Matrix4(),
    inverse = new Matrix4();
  const dipped = new Set();
  const nearest = [Infinity, Infinity, Infinity];
  const hot = new Vector3();
  const visible = (mesh) => !mesh || (mesh.visible && visible(mesh.parent));
  function check(t, x = visitStops.altar.x, z = visitStops.altar.z, yaw = 0, pitch = visitStops.altar.pitch) {
    const y = ground(x, z) + eyeHeight;
    const view = offeringView(t, x, z, y, yaw, pitch);
    camera.position.set(x, y, z);
    camera.rotation.set(view.pitch, -view.yaw, 0, 'YXZ');
    frameOffering(camera, t);
    update(t, camera, false);
    vessel.updateMatrixWorld(true);
    const active = bodies.filter(({ mesh }) => visible(mesh));
    for (const { mesh, geometry, group } of active) {
      // Refit the skinned fingers, moving sleeves and draping towel.
      if (!mesh.isSkinnedMesh && mesh.name !== 'sleeve' && mesh !== towel) continue;
      const points = geometry.attributes.position;
      transform.copy(water.matrixWorld).invert().multiply(mesh.matrixWorld);
      for (let i = 0; i < points.count; i++) {
        mesh.getVertexPosition(i, vertex);
        points.setXYZ(i, vertex.x, vertex.y, vertex.z);
        if (mesh.isSkinnedMesh && visible(water) && !dipped.has(group)) {
          vertex.applyMatrix4(transform);
          if (vertex.z < -0.025 && Math.hypot(vertex.x, vertex.y) < water.geometry.parameters.outerRadius)
            dipped.add(group);
        }
      }
      geometry.boundsTree.refit();
      geometry.computeBoundingBox();
      if (!mesh.isSkinnedMesh) continue;
      // Test the entire deformed hand surface, including the inside edges of
      // knuckles. Use the largest ember radius even though its cap is flatter.
      inverse.copy(mesh.matrixWorld).invert();
      const scale = Math.abs(mesh.getWorldScale(vertex).x);
      for (const [i, tip] of tips.entries()) {
        if (t < insertions[i].at || !tip.visible) continue;
        tip.getWorldPosition(hot).applyMatrix4(inverse);
        const distance = geometry.boundsTree.closestPointToPoint(hot).distance * scale;
        const gap = distance - tip.geometry.parameters.radius;
        nearest[i] = Math.min(nearest[i], gap);
        assert.ok(gap > 0.012, `${group} within ${gap * 1000} mm of ember ${i} at ${t}s`);
      }
    }
    for (const [i, a] of active.entries()) {
      inverse.copy(a.mesh.matrixWorld).invert();
      for (const b of active.slice(i + 1)) {
        if (a.group === b.group) continue;
        // A planted stem enters the ash. Neither hand nor sleeve may touch it.
        if (b.group === 'ash' && (a.group.startsWith('incense ') || a.group === 'censer')) continue;
        if (a.group === 'ash' && b.group === 'censer') continue;
        transform.multiplyMatrices(inverse, b.mesh.matrixWorld);
        assert.ok(
          !a.geometry.boundsTree.intersectsGeometry(b.geometry, transform),
          `${t.toFixed(3)}s: ${a.group} crossed ${b.group}`,
        );
      }
    }
  }
  return {
    check,
    dipped,
    nearest,
    basin,
    water,
    rods: offering.getObjectsByProperty('name', 'red_base').map((m) => m.parent),
    skins: bodies.filter(({ mesh }) => mesh.isSkinnedMesh),
    cloth: bodies.find(({ mesh }) => mesh === towel),
  };
}

test('both hands dip into the water and clear the towel, rim, lamp, each other and all three sticks', () => {
  const { check, dipped, nearest } = fixture();
  for (let frame = 0; frame <= leaveBowl * 24; frame++) check(frame / 24);
  // Sub-frame contacts that were visible as the left hand released each stem.
  for (const { at } of insertions) for (const delta of [-0.05, 0.12, 0.17, 0.21, 0.34, 0.78]) check(at + delta);
  assert.ok(nearest.every(Number.isFinite));
  assert.deepEqual([...dipped].sort(), ['left_hand', 'right_hand']);
});

test('both sets of fingertips sink, rub in opposing strokes, then clear the water before drying', () => {
  const { check, basin, water, skins } = fixture();
  const relative = (node) => basin.worldToLocal(node.getWorldPosition(new Vector3()));
  check(0.7);
  const rest = water.position.y;
  assert.ok(basin.children[0].geometry.parameters.points.some(({ x }) => x >= 0.22));
  for (const t of [1.7, 6.55]) {
    check(t);
    assert.ok(water.position.y > rest + 0.009 && water.position.y < 0);
    for (const { mesh } of skins) {
      for (const finger of ['index', 'middle', 'ring']) {
        const tip = relative(mesh.skeleton.getBoneByName(finger + '-tip'));
        assert.ok(tip.y < water.position.y - 0.015);
      }
    }
  }
  for (let k = 0; k < 7; k++) {
    check(3.02 + 0.4 * k);
    const [left, right] = skins.map(({ mesh }) => relative(mesh.skeleton.getBoneByName('wrist')));
    assert.ok((right.z - left.z) * (-1) ** k > 0.04);
    const local = skins[0].mesh.matrixWorld.clone().invert().multiply(skins[1].mesh.matrixWorld);
    const contact = skins[0].geometry.boundsTree.closestPointToGeometry(skins[1].geometry, local);
    assert.ok(contact.distance < 1, 'the sliding hands should come within one millimetre');
  }
  check(dryAt - 0.76);
  assert.ok(Math.abs(water.position.y - rest) < 1e-6);
  for (const { mesh } of skins) assert.ok(relative(mesh.skeleton.getBoneByName('middle-tip')).y > 0);
});

test('the towel stays in contact with both thumbs and wraps over fingers and knuckles while wiping', () => {
  const { check, skins, cloth } = fixture();
  const point = new Vector3();
  for (let n = 1; n < 16; n++) {
    const t = dryAt + (n / 16) * dryDuration;
    check(t);
    const inverse = cloth.mesh.matrixWorld.clone().invert();
    for (const { mesh, geometry, group } of skins) {
      const local = inverse.clone().multiply(mesh.matrixWorld);
      const { position, skinIndex } = geometry.attributes;
      let held = false;
      for (let i = 0; i < position.count; i++) {
        const bone = mesh.skeleton.bones[skinIndex.getX(i)];
        if (!bone.name.startsWith('thumb-')) continue;
        point.fromBufferAttribute(position, i).applyMatrix4(local);
        if (cloth.geometry.boundsTree.closestPointToPoint(point, {}, 0.001, 0.001)) {
          held = true;
          break;
        }
      }
      assert.ok(held, group + ' lost contact at ' + t);
      // In towel space the fingers point up and the backs face out.
      // A vertical sheet between the palms would fail both outward rays.
      const side = Math.sign(mesh.parent.scale.x);
      for (const [joint, direction] of [
        ['index-tip', new Vector3(0, 1, 0)],
        ['index-pip', new Vector3(side, 0, 0)],
        ['middle-pip', new Vector3(side, 0, 0)],
      ]) {
        const origin = mesh.skeleton.getBoneByName(joint).getWorldPosition(point).applyMatrix4(inverse);
        const hit = cloth.geometry.boundsTree.raycastFirst(new Ray(origin, direction), DoubleSide);
        assert.ok(hit && hit.distance < 0.09, `${group} uncovered ${joint} at ${t}`);
      }
    }
  }
});

test('thumb and index pads oppose one another across the red handles throughout each bow', () => {
  const { check, skins, rods } = fixture();
  const point = new Vector3();
  for (let i = 0; i < bowCount; i++) {
    for (const phase of [0, 0.7, 1.65, 2.7, 3.75]) {
      const t = saluteAt + i * saluteInterval + phase;
      check(t);
      for (const [index, { mesh, geometry }] of skins.entries()) {
        const rod = rods[index * 2];
        const local = rod.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
        const { position, skinIndex } = geometry.attributes;
        const base = rod.getObjectByName('red_base').geometry.parameters;
        const contacts = new Set();
        for (let j = 0; j < position.count; j++) {
          const name = mesh.skeleton.bones[skinIndex.getX(j)].name.split('-')[0];
          if (name !== 'thumb' && name !== 'index') continue;
          point.fromBufferAttribute(position, j).applyMatrix4(local);
          if (point.y < 0 || point.y > base.height) continue;
          const clearance = (Math.hypot(point.x, point.z) - base.radiusTop) * rod.scale.x;
          if (clearance < 0.001 && (name === 'thumb' ? point.z > 0 : point.z < 0)) contacts.add(name);
        }
        assert.deepEqual([...contacts].sort(), ['index', 'thumb'], mesh.parent.name + ' grip at ' + t);
      }
    }
  }
});

test('lateral approaches face the censer during handoff and restore the original view', () => {
  const { check } = fixture();
  for (const side of [-1, 1]) {
    const x = side * 1.48,
      z = -3.55,
      eye = ground(x, z) + eyeHeight;
    const angle = Math.atan2(-x, z - burner.z);
    const yaw = angle + side * (2 * Math.PI + 0.365);
    const pitch = Math.atan2(burner.y - eye, Math.hypot(x, z - burner.z)) + side * 0.39;
    const view = offeringView(8, x, z, eye, yaw, pitch);
    assert.ok(Math.cos(view.yaw - angle) > 0.999999);
    for (const t of [
      dryAt + 1,
      saluteAt + 1.65,
      saluteEnd + 0.6,
      passAt,
      passAt + 0.7,
      ...insertions.flatMap(({ at }) => [at - 0.7, at, at + 0.18, at + 0.5]),
    ])
      check(t, x, z, yaw, pitch);
    assert.deepEqual(offeringView(ritualDuration, x, z, eye, yaw, pitch), { yaw, pitch });
  }
});

test('wrist flexion, thumb opposition and finger curls leave no intersecting skin folds', () => {
  const { check, skins } = fixture();
  const identity = new Matrix4();
  assert.equal(skins.length, 2);
  const poses = [
    0.55,
    1.05,
    1.75,
    2.45,
    3.02,
    3.22,
    3.42,
    6.12,
    dryAt + 0.96,
    dryAt + 1.65,
    dryAt + 2.35,
    takeAt + 0.65,
    takeAt + 1.8,
    saluteAt - 1.35,
    saluteAt,
    saluteAt + 1.65,
    passAt + 0.42,
    ...insertions.flatMap(({ at }) => [at - 0.45, at + 0.18, at + 0.55]),
  ];
  for (const t of poses) {
    check(t);
    for (const { group, geometry } of skins) {
      const tree = geometry.boundsTree,
        indices = geometry.index.array;
      const hit = tree.bvhcast(tree, identity, {
        intersectsTriangles(a, b, i, j) {
          // Skip duplicate pairs and adjacent triangles sharing an edge or corner.
          if (j <= i) return false;
          for (let p = 0; p < 3; p++)
            for (let q = 0; q < 3; q++) {
              if (indices[i * 3 + p] === indices[j * 3 + q]) return false;
            }
          return a.intersectsTriangle(b);
        },
      });
      assert.ok(!hit, group + ' self-intersection at ' + t + 's');
    }
  }
});
