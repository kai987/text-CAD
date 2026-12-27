import {
  BoxGeometry,
  Float32BufferAttribute,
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
const halfThickness = 0.019;

// The folded cloth is held edge-on between the palms. Its compressed centre
// stays flat against the pads. The free hem spreads out and trails each turn.
function linen() {
  const shape = new BoxGeometry(2, 2, 2, 16, 48, 30);
  const p = shape.attributes.position;
  const drape = new Float32BufferAttribute(new Float32Array(p.count * 3), 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const hem = 1 - ease(y, -1, -0.29);
    const edge = ease(Math.abs(z), 0.45, 1);
    const ripple = Math.sin(7 * z + 1.3 * y) + 0.36 * Math.sin(14 * z - 2 * y);
    const fold = Math.cos(3 * Math.PI * x + 0.35 * Math.sin(6 * y));
    const round = 1 - 0.13 * z ** 6 - 0.15 * y ** 8;
    const width = halfThickness * round + hem * 0.014 + edge * 0.002 * Math.cos(y * 4);
    const across = x * width + ripple * (0.011 * hem + 0.003 * edge);
    const height =
      0.14 * y - 0.028 - 0.008 * z * z + 0.004 * ripple + y * (0.0017 * fold - 0.004 * x * x) * y ** 12;
    const depth =
      0.087 * z * (1 + 0.19 * hem) + edge * (0.003 * fold - z * 0.006 * x * x + 0.006 * Math.sin(y * 5));
    p.setXYZ(i, across, height, depth);
    shape.attributes.uv.setXY(i, (z + x * 0.21) * 0.09, y * 0.14);
    drape.setXYZ(i, hem * 0.018, -hem * 0.007 * z, hem * 0.004 * ripple);
  }
  shape.morphTargetsRelative = true;
  shape.morphAttributes.position = [drape];
  shape.computeVertexNormals();

  const material = new MeshStandardMaterial({ roughness: 1 });
  material.onBeforeCompile = (shader) => {
    // Woven selvedges on both ends, with fine terry loops fixed to the cloth.
    const varying = 'varying vec2 clothUv;\n';
    shader.vertexShader =
      varying + shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nclothUv=uv;');
    shader.fragmentShader =
      varying +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      float edge = .14 - abs(clothUv.y);
      float mainBand = 1. - smoothstep(.004,.005,abs(edge-.024));
      float thread = 1. - smoothstep(.0006,.0015,abs(abs(edge-.024)-.008));
      float piping = 1. - smoothstep(.001,.002,abs(edge-.006));
      vec2 yarn = floor(clothUv*960.);
      float nap = fract(sin(dot(yarn,vec2(41.53,19.17)))*8137.71);
      vec3 cotton = mix(vec3(.98,.878,.69),vec3(.035,.205,.215),mainBand+.8*thread);
      cotton = mix(cotton,vec3(.58,.29,.075),piping);
      float detail = 1. - smoothstep(.0006,.0022,length(fwidth(clothUv)));
      diffuseColor.rgb *= cotton*(.97+detail*(.20*(nap-.5)+.04*sin(clothUv.x*1840.)));
    `,
      );
  };
  return new Mesh(shape, material);
}

export function makeTowel() {
  const mesh = linen();
  mesh.name = 'hand_towel';
  mesh.visible = false;
  const pitch = new Quaternion(),
    across = new Vector3(1, 0, 0);
  function dry(t: number, left: Hand, right: Hand) {
    const lift = ease(t, 0, 0.69) - ease(t, dryDuration - 0.69, dryDuration);
    const pressure = ease(t, 0.4, 0.92) - ease(t, dryDuration - 0.92, dryDuration - 0.4);
    // Two alternating wipes. The fingers slide on opposite sides of the
    // cloth while the thumbs keep a light grip as the fabric compresses.
    const phase = (t - dryDuration / 2) * Math.PI * 1.44;
    const slide = Math.sin(phase) * pressure;
    const turn = Math.cos(phase * 0.5) * pressure;
    mesh.position.set(-0.024 * slide, -0.047 - 0.55 * (1 - lift) + 0.013 * turn, -0.49 + 0.016 * slide);
    mesh.rotation.set(-0.2 + 0.07 * slide, 0.46 * turn - 0.22, -0.18 * slide, 'YXZ');
    mesh.scale.x = 1 - 0.19 * pressure - 0.08 * slide * slide;
    mesh.morphTargetInfluences![0] = 0.76 * slide - 0.22 * turn;
    for (const hand of [left, right]) {
      const side = hand === left ? -1 : 1;
      hand.position
        .set(side * (halfThickness * mesh.scale.x + 0.00525), side * slide * 0.036, side * turn * 0.01)
        .applyQuaternion(mesh.quaternion)
        .add(mesh.position);
      hand.quaternion.copy(mesh.quaternion).multiply(pitch.setFromAxisAngle(across, side * slide * 0.095));
      hand.pose(0.43 + 0.012 * pressure, 0, 0, 0.8);
    }
  }
  return { mesh, dry };
}
