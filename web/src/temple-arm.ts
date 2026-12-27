import {
  type Bone,
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  Mesh,
  type MeshStandardMaterial,
  type SkinnedMesh,
  Quaternion,
  Vector3,
} from 'three';

// Millimetres in the mirrored hand frame. The fingers own the contact point.
// Solve back from the wrist so the elbow never drags a stick out of the grip.
const forearm = 278,
  upper = 326,
  radius = 92,
  sides = 32,
  bends = 10;
const cloth = new Color(0x204f59),
  lining = new Color(0xefdfbf),
  jade = new Color(0x327669),
  gold = new Color(0xf3b354);
const ring = Array.from({ length: sides }, (_, i) => {
  const a = (i * Math.PI * 2) / sides;
  return { cos: Math.cos(a), sin: Math.sin(a), fold: Math.cos(a * 6), twist: Math.sin(a * 6) };
});

// A continuous sweep from shoulder to cuff. The elbow follows a circular
// fillet tangent to both bones, with tighter folds on the inside of the bend.
export function makeSleeve(arm: Group, hand: SkinnedMesh, joint: Bone, material: MeshStandardMaterial) {
  const wrist = hand.position,
    back = new Vector3(0, -1, 0);
  const side = Math.sign(arm.scale.x);
  const axis = new Vector3(),
    pole = new Vector3(),
    lower = new Vector3(),
    upperDir = new Vector3();
  const normal = new Vector3(),
    binormal = new Vector3(),
    radial = new Vector3(),
    centre = new Vector3();
  const inverse = new Quaternion(),
    correction = new Quaternion();
  const colors: number[] = [],
    triangles: number[] = [];
  const bands: { r: number; wave: number; phase: number }[] = [];
  function band(r: number, color: Color, shade = 1, folds = 0, twist = 0) {
    const start = bands.length * sides;
    bands.push({ r, wave: folds * Math.cos(twist), phase: folds * Math.sin(twist) });
    for (const [i, { cos, fold }] of ring.entries()) {
      const k = shade * (0.94 - 0.06 * cos + fold * folds);
      colors.push(k * color.r, k * color.g, k * color.b);
      if (start) {
        const a = start - sides + i,
          b = start - sides + ((i + 1) % sides);
        triangles.push(a, a + sides, b, b, a + sides, b + sides);
      }
    }
  }
  band(82, cloth, 0.72, 0.06);
  band(76, cloth, 0.89, 0.047);
  for (let i = 0; i <= bends; i++) {
    const seam = Math.sin((i * Math.PI) / bends);
    band(70 + seam * 3, cloth, 1, 0.055, 0.7 * seam);
  }
  band(68, cloth, 0.9, 0.06, 0.6);
  band(62, cloth, 0.71, 0.065, 0.4);
  band(66, cloth, 1, 0.045, 0.2);
  // The gold thread and inset silk band share edges with the cloth.
  // Axial distance, radius, material and brightness at each cuff ring.
  // prettier-ignore
  const cuff = [
    [93,60,cloth,.86],[83,56,cloth,.68],[76,57,cloth,1],
    [64,52,cloth,1],[62,51,gold,1],[60,51,gold,1],[59,50,jade,1],
    [51,49,jade,1],[50,49,gold,1],[48,48,gold,1],[47,48,cloth,1],
    [40,46,cloth,1],[38,44,cloth,.86],[39,37,cloth,.57],
    [36,37,lining,.86],[30,36,lining,1],[28,34,lining,1],[28,29,lining,.68],[33,26,lining,.39],
    [46,24,lining,.28],[50,18,lining,.18],
  ] as const;
  for (const [, r, color, k] of cuff) band(r, color, k, color === lining ? 0 : 0.032);
  const geometry = new BufferGeometry();
  const buffer = () => new BufferAttribute(new Float32Array(colors.length), 3).setUsage(DynamicDrawUsage);
  const pos = buffer();
  geometry.setAttribute('normal', buffer());
  geometry.setAttribute('position', pos);
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(triangles);
  const mesh = new Mesh(geometry, material);
  mesh.name = 'sleeve';
  mesh.frustumCulled = false;
  let row = 0;
  function draw(d: number, angle = 0, compression = 0, alongUpper = 0) {
    const { r, wave, phase } = bands[row];
    const c = Math.cos(angle),
      s = Math.sin(angle);
    radial.copy(normal).multiplyScalar(c).addScaledVector(lower, -s);
    centre.copy(wrist).addScaledVector(lower, d);
    if (angle) centre.addScaledVector(normal, radius).addScaledVector(radial, -radius);
    centre.addScaledVector(upperDir, alongUpper);
    for (let j = 0; j < sides; j++) {
      const { cos, sin, fold, twist } = ring[j];
      const size = r * (1 + wave * fold + phase * twist + compression * Math.max(0, cos) ** 2);
      const u = size * cos,
        v = size * sin;
      pos.setXYZ(
        row * sides + j,
        centre.x + radial.x * u + binormal.x * v,
        centre.y + radial.y * u + binormal.y * v,
        centre.z + radial.z * u + binormal.z * v,
      );
    }
    row++;
  }

  function solve(lift: number) {
    inverse.copy(arm.quaternion).invert();
    // Shoulder and elbow preference in eye space. The elbow hangs below
    // and outside the hand, moving outwards when rinsing at the basin.
    axis
      .set(186 * side, -272 + 130 * lift, -48 + 125 * lift)
      .addScaledVector(arm.position, -1000)
      .applyQuaternion(inverse);
    pole.set(side * (0.68 + 0.38 * lift), -1 + 0.75 * lift, -0.12).applyQuaternion(inverse);
    axis.x *= side;
    pole.x *= side;
    axis.sub(wrist);
    const distance = axis.length();
    axis.normalize();
    pole.projectOnPlane(axis).normalize();
    // Let the shoulder come forward on long reaches instead of stretching
    // the forearm or snapping straight at full extension.
    const span = Math.max(330, distance < 520 ? distance : 520 + 71 * (1 - Math.exp((520 - distance) / 71)));
    const along = (span * span + forearm * forearm - upper * upper) / (2 * span);
    const offset = Math.sqrt(forearm * forearm - along * along);
    lower.copy(axis).multiplyScalar(along).addScaledVector(pole, offset);
    upperDir.copy(axis).multiplyScalar(span).sub(lower).normalize();
    lower.normalize();
    // As a lowered hand passes below the camera, let the elbow follow
    // it rather than folding the back of the hand into the forearm.
    const rest = axis.copy(back).applyQuaternion(hand.quaternion);
    const bend = rest.angleTo(lower);
    if (bend > 1.12) {
      const limited = 1.12 + 0.14 * Math.tanh((bend - 1.12) / 0.14);
      correction.identity().slerp(inverse.setFromUnitVectors(lower, rest), 1 - limited / bend);
      lower.applyQuaternion(correction);
      upperDir.applyQuaternion(correction);
    }
    const direction = axis.copy(lower).applyQuaternion(inverse.copy(hand.quaternion).invert());
    joint.quaternion.setFromUnitVectors(back, direction);
    binormal.crossVectors(lower, upperDir).normalize();
    normal.crossVectors(binormal, lower);
    const angle = lower.angleTo(upperDir);
    const cut = radius * Math.tan(angle / 2);
    const start = forearm - cut;
    row = 0;
    // Continue from the end of the elbow arc towards the shoulder.
    // Tuck the last ring behind the shoulder, outside the wider mobile view.
    draw(start, angle, 0, upper - cut + 66);
    draw(start, angle, 0, (upper - cut) * 0.45);
    for (let i = bends; i >= 0; i--) draw(start, (angle * i) / bends, -0.055 * angle * (i % 2));
    for (const u of [0.68, 0.38, 0.22]) draw(93 + u * (start - 93));
    for (const [d] of cuff) draw(d);
    pos.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  solve(0);
  return { mesh, solve };
}
