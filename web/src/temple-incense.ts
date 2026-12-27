import {
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  LatheGeometry,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';
import { burner } from './temple-path';

export const placementDuration = 1.3;
export const smokeDuration = 24;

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
  ash.position.y = -0.012;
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
  bundle.visible = false;
  offering.add(bundle);
  const handle = new Mesh(new CylinderGeometry(0.008, 0.008, 0.12, 10), new MeshStandardMaterial({ color: 0xb62b1b }));
  const stick = new Mesh(new CylinderGeometry(0.009, 0.009, 0.336, 10), new MeshStandardMaterial({ color: 0xb37b3a }));
  const ember = new Mesh(
    new SphereGeometry(0.013, 10, 8),
    new MeshBasicMaterial({ color: 0xff7f27, toneMapped: false }),
  );
  const wisps: Mesh<PlaneGeometry, ShaderMaterial>[] = [];
  const ends: Mesh[] = [];
  const plane = new PlaneGeometry(0.72, 1.09);
  // A camera-facing plume starts at each tip. Two travelling curls spread,
  // fold back together and become more diffuse as the smoke rises.
  for (const side of [-1, 0, 1]) {
    const rod = new Group();
    rod.position.x = 0.061 * side;
    rod.rotation.z = -0.073 * side;
    const stem = handle.clone(),
      wood = stick.clone(),
      tip = ember.clone();
    stem.position.y = 0.06;
    wood.position.y = 0.288;
    tip.position.y = 0.457;
    // A soft ember halo, with a bright core in the actual stick geometry.
    const halo = new Mesh(
      new PlaneGeometry(0.145, 0.145),
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        toneMapped: false,
        vertexShader: `varying vec2 st;
        void main(){
          st=uv-.5;
          gl_Position = projectionMatrix * (modelViewMatrix*vec4(0.,0.,0.,1.)+vec4(position.xy,0.,0.));
        }`,
        fragmentShader: `varying vec2 st;
        void main(){gl_FragColor=vec4(1.,.34,.03,.56*exp(-19.*dot(st,st)));}`,
      }),
    );
    tip.add(halo);
    rod.add(stem, wood, tip);
    ends.push(tip);
    bundle.add(rod);
    const smoke = new Mesh(
      plane,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        toneMapped: false,
        uniforms: { age: { value: 0 }, seed: { value: side * 1.94 } },
        vertexShader: `
        varying vec2 tex;
        void main(){
          tex=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
        fragmentShader: `
        varying vec2 tex;
        uniform float age,seed;
        void main(){
          float h=tex.y, t=age*1.7;
          float d=h*9.-t;
          float wave=.11*sin(d+seed)+.045*cos(2.2*d+seed+t*.45);
          float x=tex.x-.5-h*wave-.14*h*h;
          float width=.009+.058*h*h+.019*h*(1.+sin(d));
          float w=x/width;
          float curl=(x+h*.052*sin(16.*h-t*1.6+seed))/(width*.7);
          float a=(.52*exp(-w*w)+.27*exp(-curl*curl))*(1.-smoothstep(.05,1.,h));
          a*=smoothstep(0.,.035,h)*smoothstep(h*2.1,h*2.1+.6,age+.9)*(1.-smoothstep(19.,22.5,age));
          gl_FragColor=vec4(.89,.90,.91,a);
        }`,
      }),
    );
    smoke.visible = false;
    offering.add(smoke);
    wisps.push(smoke);
  }

  const near = new Vector3(),
    angled = new Vector3();
  function update(age: number, eye: Vector3, reduced: boolean) {
    bundle.visible = age >= 0;
    if (!bundle.visible) return;
    const t = Math.min(1, age / placementDuration);
    const progress = t * t * (3 - 2 * t);
    // Lift from the visitor's side and plant the three sticks in the censer.
    near.copy(eye).sub(vessel.position).multiplyScalar(0.63);
    near.x += 0.18;
    near.y = -0.32;
    bundle.position.copy(near).multiplyScalar(1 - progress);
    bundle.position.y += 0.46 * Math.sin(Math.PI * progress);
    bundle.rotation.z = 0.23 * (1 - progress);
    const burning = age < smokeDuration;
    const remaining = Math.max(0, 1 - age / smokeDuration);
    // Leave a short spent stick in the ash after the smoke dissipates.
    bundle.scale.y = 0.42 + 0.58 * remaining;
    ember.material.color.setRGB(1.9, 0.19 + 0.28 * remaining, 0.027);
    for (const [i, fume] of wisps.entries()) {
      ends[i].visible = burning;
      fume.visible = !reduced && burning && t === 1;
      if (!fume.visible) continue;
      angled.copy(ends[i].position).applyMatrix4(ends[i].parent!.matrix);
      fume.position.copy(angled).multiply(bundle.scale);
      fume.position.y += 0.544;
      fume.rotation.y = Math.atan2(eye.x - burner.x, eye.z - burner.z);
      fume.material.uniforms.age.value = age - placementDuration;
    }
  }
  bundle.updateMatrixWorld(true);
  return { vessel, trim, offering, update };
}
