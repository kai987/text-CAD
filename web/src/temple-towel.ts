import {
  BufferAttribute,
  CatmullRomCurve3,
  DoubleSide,
  DynamicDrawUsage,
  PlaneGeometry,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from 'three';
import type { makeOfferingHands } from './temple-hands.ts';
import { dryDuration } from './temple-ritual.ts';

type Hand = ReturnType<typeof makeOfferingHands>['left'];
const ease = MathUtils.smoothstep;
const halfThickness = 0.011;
const thumbOffset = 0.00525;

// A single continuous strip. Both halves turn over the fingertips and
// drape down the backs of the hands. The middle pleat sits between palms.
const rows = 52,
  columns = 36;
// Tangent envelope from the index pad over the knuckles to the wrist,
// in millimetres relative to the dry grip. The seam follows the thumb.
const pattern = new CatmullRomCurve3(
  [
    [-5.25, 57],
    [-4.5, 69],
    [1, 76],
    [10, 77],
    [26, 65],
    [43, 47],
    [53, 28],
    [63, 9],
    [69, -6],
    [72, -16],
  ].map(([x, y]) => new Vector3(x, y, 0).multiplyScalar(0.001)),
).getSpacedPoints(rows - 22);
function linen(absorbed: { value: number }) {
  const shape = new PlaneGeometry(1, 1, columns, 2 * rows);
  for (const attribute of [shape.attributes.position, shape.attributes.normal]) {
    if (attribute instanceof BufferAttribute) attribute.setUsage(DynamicDrawUsage);
  }
  for (let j = -rows; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      shape.attributes.uv.setXY((j + rows) * (columns + 1) + i, ((2 * i) / columns - 1) * 0.065, (j / rows) * 0.32);
    }
  }
  // Close the compressed layers across the centre of the fold.
  const indices = Array.from(shape.index!.array);
  const span = columns + 1;
  for (let i = 0; i < columns; i++) {
    const a = (rows - 24) * span + i;
    const b = (rows + 24) * span + i;
    indices.push(a, a + 1, b, b, a + 1, b + 1);
  }
  shape.setIndex(indices);
  const material = new MeshStandardMaterial({ roughness: 1, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    // Woven selvedges on both ends, with fine terry loops fixed to the cloth.
    const varying = 'varying vec2 clothUv;\n';
    shader.vertexShader =
      varying + shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nclothUv=uv;');
    shader.uniforms.absorbed = absorbed;
    shader.fragmentShader =
      varying +
      'uniform float absorbed;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      float edge = min(.32 - abs(clothUv.y), .065 - abs(clothUv.x) + .014);
      float mainBand = 1. - smoothstep(.004,.005,abs(edge-.024));
      float thread = 1. - smoothstep(.0006,.0015,abs(abs(edge-.024)-.008));
      float piping = 1. - smoothstep(.001,.002,abs(edge-.006));
      vec2 yarn = floor(clothUv*960.);
      float nap = fract(sin(dot(yarn,vec2(41.53,19.17)))*8137.71);
      vec3 cotton = mix(vec3(.98,.878,.69),vec3(.035,.205,.215),mainBand+.8*thread);
      cotton = mix(cotton,vec3(.58,.29,.075),piping);
      // Pressed terry darkens gradually along both damp handprints.
      vec2 spot = vec2(clothUv.x, abs(clothUv.y)-.226);
      float damp = length(spot*vec2(1.4,.91))+.004*sin(spot.x*180.)+.004*cos(spot.y*191.);
      cotton *= 1.-absorbed*.27*(1.-smoothstep(.022,.072,damp));
      float detail = 1. - smoothstep(.0006,.0022,length(fwidth(clothUv)));
      diffuseColor.rgb *= cotton*(.97+detail*(.20*(nap-.5)+.04*sin(clothUv.x*1840.)));
    `,
      );
  };
  return new Mesh(shape, material);
}

export function makeTowel() {
  const absorbed = { value: 0 };
  const mesh = linen(absorbed);
  mesh.name = 'hand_towel';
  mesh.visible = false;
  const pitch = new Quaternion(),
    across = new Vector3(1, 0, 0);
  const { geometry } = mesh;
  const points = geometry.attributes.position;
  mesh.frustumCulled = false;
  // Bow the free edges around the skin as the moving hand pulls each end.
  function drape(side: number, slide: number, turn: number, pressure: number) {
    const travel = side * slide;
    const half = halfThickness * mesh.scale.x;
    for (let j = 0; j <= rows; j++) {
      const u = j / rows;
      const over = ease(j, 22, 40);
      const down = ease(j, 40, rows);
      const grip = ease(j, 0, 20);
      for (let i = 0; i <= columns; i++) {
        const n = (rows + side * j) * (columns + 1) + i;
        const v = (2 * i) / columns - 1;
        const fold = Math.sin(10 * v + 2.4 * u + turn) + 0.45 * Math.sin(19 * v - 4 * u);
        let x, y;
        if (j <= 4) {
          const angle = ((j / 4) * Math.PI) / 2;
          x = half * Math.sin(angle);
          y = -0.078 - half * Math.cos(angle);
        } else if (j <= 22) {
          x = half;
          y = MathUtils.lerp(-0.078, 0.057, (j - 4) / 18);
        } else {
          const cut = pattern[j - 22];
          x = half + thumbOffset + cut.x;
          y = cut.y;
        }
        const front = ease(v, 0.53, 1);
        x += over * (0.004 + 0.002 * (1 - pressure) + (0.003 + down * 0.002) * fold - 0.007 * front * pressure);
        y +=
          0.036 * travel * grip +
          over * (0.0015 * fold - 0.016 * front) +
          down * (0.005 + 0.02 * (1 - pressure) - 0.008 * travel);
        const z =
          0.008 +
          v * 0.068 +
          over * (0.005 * fold + 0.006 * side * turn) -
          front * (0.012 * (1 - pressure) + 0.008 * travel);
        // Fold the facing edges of the inner pleat together ahead of the thumbs.
        const tucked = ease(v, 0.66, 1) * (1 - over);
        x *= 1 - 0.97 * tucked;
        y -= front * (0.005 * fold * over + 0.006 * grip);
        y += 0.005 * Math.sin(v * 7 + 0.9 * slide) * (1 - grip);
        points.setXYZ(n, (side * x) / mesh.scale.x, y, z);
      }
    }
  }
  function dry(t: number, left: Hand, right: Hand) {
    const lift = ease(t, 0, 0.69) - ease(t, dryDuration - 0.69, dryDuration);
    const pressure = ease(t, 0.4, 0.92) - ease(t, dryDuration - 0.92, dryDuration - 0.4);
    // Two alternating wipes. The fingers slide on opposite sides of the
    // cloth while the thumbs keep a light grip as the fabric compresses.
    const phase = (t - dryDuration / 2) * Math.PI * 1.44;
    const slide = Math.sin(phase) * pressure;
    const turn = Math.cos(phase * 0.5) * pressure;
    mesh.position.set(-0.024 * slide, -0.047 - 0.55 * (1 - lift) + 0.013 * turn, -0.49 + 0.016 * slide);
    mesh.rotation.set(0.43 + 0.09 * slide, 0.56 * turn, -0.24 * slide, 'YXZ');
    mesh.scale.x = 1 - 0.19 * pressure - 0.08 * slide * slide;
    absorbed.value = ease(t, 0.48, dryDuration - 0.54);
    drape(-1, slide, turn, pressure);
    drape(1, slide, turn, pressure);
    points.needsUpdate = true;
    geometry.computeVertexNormals();
    for (const hand of [left, right]) {
      const side = hand === left ? -1 : 1;
      hand.position
        .set(side * (halfThickness * mesh.scale.x + thumbOffset), side * slide * 0.036, side * turn * 0.01)
        .applyQuaternion(mesh.quaternion)
        .add(mesh.position);
      hand.quaternion.copy(mesh.quaternion).multiply(pitch.setFromAxisAngle(across, side * slide * 0.095));
      hand.pose(0.43 + 0.012 * pressure, 0, 0.8);
    }
    return absorbed.value;
  }
  return { mesh, dry };
}
