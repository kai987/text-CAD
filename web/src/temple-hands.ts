import {
  Bone,
  BufferGeometry,
  Color,
  Euler,
  Float32BufferAttribute,
  Group,
  MathUtils,
  MeshStandardMaterial,
  Quaternion,
  Skeleton,
  SkinnedMesh,
  Uint16BufferAttribute,
  Vector3,
} from 'three';
import { makeSleeve } from './temple-arm.ts';
import data from './temple-hand.json' with { type: 'json' };

// Continuous hand and skin weights adapted from the MIT-licensed WebXR
// generic hand. See scripts/prepare-temple-hand.mjs and public/licenses/.
const fingers = ['index', 'middle', 'ring', 'little'];
const joints = data.joints.map((p) => new Vector3(...p));
const skin = new Color(0xd99571);
const ease = MathUtils.smoothstep;

// Replace the rounded end of the WebXR mesh with a continuation of its
// actual wrist loop. A shared ring and skin weights keep the joint seamless
// under flexion, including the palm side visible when rinsing.
function wristGeometry() {
  const points = data.points.map((p) => p / 10);
  const faces: number[] = [],
    boundary = new Map<number, number>();
  const bones = data.bones.slice(),
    weights = data.weights.map((w) => w / 255);
  const y = (i: number) => points[i * 3 + 1];
  for (let i = 0; i < data.faces.length; i += 3) {
    const a = data.faces[i],
      b = data.faces[i + 1],
      c = data.faces[i + 2];
    if (Math.min(y(a), y(b), y(c)) >= 0) faces.push(a, b, c);
    else if (Math.max(y(a), y(b), y(c)) >= 0) {
      if (y(a) >= 0 && y(b) >= 0) boundary.set(a, b);
      if (y(b) >= 0 && y(c) >= 0) boundary.set(b, c);
      if (y(c) >= 0 && y(a) >= 0) boundary.set(c, a);
    }
  }
  // Blend across 30 mm of palm and 40 mm of wrist, leaving finger bones unchanged.
  const influence = joints.length;
  for (let i = 0; i < points.length / 3; i++) {
    if (y(i) >= 30) continue;
    const w = (30 - y(i)) / 70;
    for (let j = 0; j < 3; j++) weights[4 * i + j] *= 1 - w;
    bones[4 * i + 3] = influence;
    weights[4 * i + 3] = w;
  }
  let row = new Map([...boundary.keys()].map((i) => [i, i]));
  for (const depth of [6, 13, 21, 30, 40, 53]) {
    const next = new Map<number, number>();
    for (const i of boundary.keys()) {
      const w = Math.min(1, (30 + depth) / 70);
      const a = Math.atan2((points[3 * i + 2] + 1) / 26, (points[3 * i] + 1) / 19);
      next.set(i, points.length / 3);
      points.push((19 + depth * 0.11) * Math.cos(a), -depth, (26 + depth * 0.05) * Math.sin(a));
      bones.push(0, influence, 0, 0);
      weights.push(1 - w, w, 0, 0);
    }
    for (const [i, j] of boundary) {
      faces.push(row.get(i)!, row.get(j)!, next.get(i)!, next.get(i)!, row.get(j)!, next.get(j)!);
    }
    row = next;
  }
  return { points, faces, bones, weights };
}

// Store coordinates relative to the distal joint on the undeformed surface.
// Both the cuticle and fine flexion folds then travel with the skin. No
// separate nail plates can separate from or cut through the fingertips.
function handGeometry() {
  const g = new BufferGeometry();
  const { points: vertices, faces, weights, bones } = wristGeometry();
  g.setIndex(faces);
  g.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  g.setAttribute('skinIndex', new Uint16BufferAttribute(bones, 4));
  g.setAttribute('skinWeight', new Float32BufferAttribute(weights, 4));
  g.computeVertexNormals();

  const colors: number[] = [],
    detail: number[] = [];
  const nails = [4, 9, 14, 19, 24].map((end) => {
    const axis = joints[end]
      .clone()
      .sub(joints[end - 1])
      .normalize();
    const normal = (end === 4 ? new Vector3(0.52, -0.58, 0.65) : new Vector3(1, 0, 0))
      .projectOnPlane(axis)
      .normalize();
    return { end, axis, normal, across: axis.clone().cross(normal) };
  });
  const p = new Vector3(),
    normal = new Vector3(),
    delta = new Vector3();
  const points = g.getAttribute('position');
  for (let i = 0; i < points.count; i++) {
    p.fromBufferAttribute(points, i);
    normal.fromBufferAttribute(g.getAttribute('normal'), i);
    const bone = data.bones[4 * i] ?? 0;
    const digit = nails[Math.floor(bone / 5)];
    const offset = delta.copy(p).sub(joints[digit.end]);
    const length = offset.dot(digit.axis);
    const width = digit.end === 4 ? 6.1 : digit.end === 24 ? 4.2 : 4.85;
    detail.push(length, offset.dot(digit.across) / width, offset.dot(digit.normal), width);
    // Recesses at the roots of the fingers, warmth around moving joints.
    const web = ease(p.y, 54, 84) * (1 - ease(p.y, 93, 118)) * (1 - Math.abs(normal.x));
    const blush = ease(length, -46, -8);
    const light =
      (0.46 + 0.54 * ease(p.y, -39, -6)) *
      (0.68 + 0.27 * ease(p.x, -42, 3) + 0.06 * ease(p.y, 100, 160) - 0.24 * web);
    colors.push(skin.r * light, skin.g * light * (1 - 0.135 * blush), skin.b * light * (1 - 0.04 * blush));
  }
  g.setAttribute('color', new Float32BufferAttribute(colors, 3));
  g.setAttribute('finger', new Float32BufferAttribute(detail, 4));
  return g;
}

function skinMaterial() {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.62 });
  material.onBeforeCompile = (shader) => {
    const varying = 'varying vec4 vFinger; varying vec3 vSkin;\n';
    shader.vertexShader =
      varying +
      'attribute vec4 finger;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vFinger=finger; vSkin=position;',
      );
    shader.fragmentShader =
      varying +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      // Rounded nail bed, darker side folds, lunula and translucent free edge.
      float u=vFinger.x, v=vFinger.y, depth=vFinger.z;
      float thumb=step(5.5,vFinger.w);
      float h=(u+2.4)/(6.7+1.8*thumb);
      vec2 q=abs(vec2(h,v*(1.+.07*h)));
      float d=pow(dot(q*q,q),1./3.);
      float aa=clamp(fwidth(d),.06,.32);
      float back=smoothstep(2.,4.6,depth);
      float nail=(1.-smoothstep(.95-aa,.95+aa,d))*back;
      float edge=smoothstep(.67,.84,h+.18*v*v);
      float moon=1.-smoothstep(.95,1.06,length(vec2((h+1.05)*2.45,v*1.18)));
      float rim=1.-smoothstep(.04,.23,abs(d-1.));
      diffuseColor.rgb *= 1.-.24*rim*back;
      vec3 plate=mix(vec3(.73,.32,.235),vec3(.92,.62,.46),max(edge,.47*moon));
      diffuseColor.rgb=mix(diffuseColor.rgb,plate*(1.-.25*v*v),nail);
      // Fine joint creases, with slightly raised edges and a softer palm side.
      float fold=min(abs(u+12.3-.8*v*v),abs(u+35.+1.5*v*v));
      float line=exp(-fold*fold*1.2)+.55*exp(-pow(abs(fold-1.85),2.)*2.);
      float mask=1.-smoothstep(.75,1.5,abs(v));
      diffuseColor.rgb *= 1.-.28*line*mask;
      float grain=sin(dot(vSkin,vec3(3.7,5.6,1.3)))*sin(dot(vSkin,vec3(2.4,1.7,2.8)));
      diffuseColor.rgb *= 1.+.028*grain*(1.-nail);
    `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.37,nail);
    `,
        );
  };
  return material;
}

// For the two-handed salute, each thumb faces the viewer and the index
// pad supports the bundle from behind. Directions in the right-hand
// grip frame, ordered from the first moving joint to the fingertip.
// The left arm mirrors this pose. Bone lengths stay in the source rig.
const salutePalm = new Quaternion()
  .setFromEuler(new Euler(0.36, -1.375, 0.01, 'ZXY'))
  .multiply(new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, Math.PI / 2)));
const saluteWrist = new Vector3(110.25, 5, 56);
// prettier-ignore
const saluteDigits = [
  [[-1, -0.38, -0.166], [-1, 0.035, -0.55], [-0.9, 0.015, -0.34]],
  [[-1, -0.035, -0.254], [-0.91, -0.085, 0.4], [-0.8, -0.085, 0.6]],
  [[-1, -0.054, -0.219], [-0.82, -0.024, 0.58], [-0.69, -0.01, 0.74]],
  [[-1, -0.025, -0.28], [-0.8, -0.027, 0.61], [-0.6, -0.025, 0.8]],
  [[-1, 0.075, -0.19], [-0.85, 0.02, 0.51], [-0.69, 0.04, 0.7]],
];

// Build a connected chain for each finger. The source uses absolute joint
// locations, so every bone starts in the same frame in the open pose.
function rig(geometry: BufferGeometry, material: MeshStandardMaterial) {
  const hand = new SkinnedMesh(geometry, material);
  const bones: Bone[] = [];
  const names = [
    'wrist',
    'thumb-base',
    'thumb-mcp',
    'thumb-ip',
    'thumb-tip',
    ...fingers.flatMap((d) => ['base', 'mcp', 'pip', 'dip', 'tip'].map((j) => d + '-' + j)),
  ];
  for (const [i, point] of joints.entries()) {
    const bone = new Bone();
    bone.name = names[i];
    const parent = i === 0 || i === 1 || i % 5 === 0 ? 0 : i - 1;
    bone.position.copy(point).sub(joints[parent]);
    (i === 0 ? hand : bones[parent]).add(bone);
    bones.push(bone);
  }
  const wrist = new Bone();
  wrist.name = 'forearm';
  bones[0].add(wrist);
  bones.push(wrist);
  hand.normalizeSkinWeights();
  hand.bind(new Skeleton(bones));
  hand.frustumCulled = false;
  const rest = new Quaternion().setFromEuler(new Euler(-0.1, -0.52, 0.14, 'YXZ'));
  const direction = new Vector3(),
    bend = new Quaternion(),
    chain = new Quaternion();
  const axis = new Vector3(0, 0, 1);
  const links = joints.map((p, i) => joints[i + 1]?.clone().sub(p).normalize());
  const saluteJoints = saluteDigits.flatMap((digit, d) => {
    const parent = salutePalm.clone();
    return digit.map((v, j) => {
      const i = 5 * d + 1 + j;
      const local = new Vector3(...v).normalize().applyQuaternion(parent.clone().invert());
      const rotation = new Quaternion().setFromUnitVectors(links[i], local);
      // Roll the thumb nail outward as the pad meets the front of the stem.
      if (d === 0 && j > 0) rotation.multiply(new Quaternion().setFromAxisAngle(links[i], -0.32));
      parent.multiply(rotation);
      return { bone: bones[i], rotation };
    });
  });
  function pose(pinch: number, release: number, hold: number, salute = 0) {
    hand.position.set(57, -95, 12);
    hand.quaternion.copy(rest);
    // Flex the three joints independently. The outer fingers fold in
    // first. The index pad and thumb remain on opposite sides of the stick.
    for (let j = 0; j < 4; j++) {
      const i = 6 + j * 5;
      const arch = hold * (0.12 + j * 0.038);
      // The outer fingers lead by a few frames as the grip closes.
      const curl = pinch + (j - 1) * 0.11 * pinch * (1 - pinch);
      const close = curl * (j === 0 ? 0.4 : j === 1 ? 0.51 : 0.64);
      const flex = arch + close - 0.042 * release;
      const knuckle = bones[i],
        middle = bones[i + 1],
        end = bones[i + 2];
      knuckle.rotation.set(
        (-0.065 - 0.025 * j) * pinch + 0.055 * j * hold,
        0,
        flex * 0.59 + (j === 0 ? 0.095 : 0) * hold * (1 - pinch),
        'ZXY',
      );
      middle.quaternion.setFromAxisAngle(axis, flex * (j === 0 ? 1.19 : 1.33));
      end.quaternion.setFromAxisAngle(axis, flex * 0.83);
    }
    // Rotate the thumb out of the palm, then oppose the index and middle
    // fingers. Each new axis is expressed in the preceding joint's frame.
    const opposition = 0.24 + 0.76 * pinch;
    chain.copy(rest);
    for (let i = 1; i < 4; i++) {
      if (i === 1) direction.set(-0.225 - 0.41 * opposition, 0.85, 0.435 + 0.18 * release - 0.07 * opposition);
      if (i === 2) direction.set(-0.21 + 0.12 * opposition, 1, 0.16 - 0.49 * opposition);
      if (i === 3) direction.set(0.03 + 0.28 * opposition, 1, -0.25 - 0.65 * opposition + 0.24 * release);
      direction.normalize().applyQuaternion(bend.copy(chain).invert());
      bones[i].quaternion.setFromUnitVectors(links[i], direction);
      chain.multiply(bones[i].quaternion);
    }
    if (salute) {
      hand.position.lerp(saluteWrist, salute);
      hand.quaternion.slerp(salutePalm, salute);
      for (const { bone, rotation } of saluteJoints) bone.quaternion.slerp(rotation, salute);
    }
  }
  // Place the palm about the wrist rather than the incense pinch. Fingers
  // point forwards, with the thumb alongside the index as the palms meet.
  function wash(together: number, stroke: number) {
    hand.position.set(0, 0, 0);
    hand.rotation.set(-Math.PI / 2, 0, 0);
    bones[1].rotation.set(-0.15, 0.52 + 0.1 * together, -0.12);
    bones[2].rotation.set(0, 0, 0.075);
    bones[3].rotation.set(0, 0, 0.11);
    for (let j = 0; j < 4; j++) {
      const i = 6 + 5 * j;
      const bend = (1 - together) * (0.12 + 0.025 * j) + 0.012 * stroke;
      bones[i].rotation.set(0.045 * (j - 1), 0, bend * 0.38 - 0.052);
      bones[i + 1].rotation.set(0, 0, bend);
      bones[i + 2].rotation.set(0, 0, bend * 0.6);
    }
  }
  return { hand, pose, wash, wrist };
}

export function makeOfferingHands() {
  const group = new Group();
  group.name = 'offering_hands';
  const geometry = handGeometry();
  const cloth = new MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
  const material = skinMaterial();
  const [left, right] = [-1, 1].map((side) => {
    const arm = new Group();
    const { hand, pose, wash, wrist } = rig(geometry, material);
    arm.name = side < 0 ? 'left_hand' : 'right_hand';
    arm.scale.set(0.001 * side, 0.001, 0.001);
    const sleeve = makeSleeve(arm, hand, wrist, cloth);
    arm.add(hand, sleeve.mesh);
    group.add(arm);
    return Object.assign(arm, { pose, wash, follow: sleeve.solve });
  });
  function setWet(amount: number) {
    material.roughness = 0.62 - 0.34 * amount;
  }
  return { group, left, right, setWet };
}
