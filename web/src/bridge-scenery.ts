import {
  AdditiveBlending, BackSide, BufferGeometry, Color, Float32BufferAttribute, FogExp2, LineBasicMaterial, LineSegments, Matrix4, Mesh,
  MeshStandardMaterial, PerspectiveCamera, Plane, Points, ShaderMaterial, SphereGeometry, Vector3, WebGLRenderTarget,
} from 'three';
import type { Box3, Object3D, Scene, WebGLRenderer } from 'three';
import type { BridgeGroupId } from './bridge-copy';
import type { createBridgeWater } from './bridge-water';

/** At sea-view distances each rope is a fraction of a pixel. Draw a
 * continuous axis per fitting until zoom reveals the four native legs. */
export function bridgeHangerLines(bundles: Map<string, Box3>, ropes: Object3D[]) {
  const positions: number[] = [];
  for (const box of bundles.values()) {
    const {x,z} = box.getCenter(new Vector3());
    positions.push(x,box.min.y,z, x,box.max.y,z);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  const material = new LineBasicMaterial({transparent:true, depthWrite:false});
  const lines = new LineSegments(geometry,material);
  lines.userData.bridgeGroup = 'hangers';
  return {
    lines,
    update(metresPerPixel: number, visible: boolean, night: boolean) {
      lines.visible = visible && positions.length > 0 && metresPerPixel > .31;
      for (const rope of ropes) rope.visible = visible && !lines.visible;
      material.color.setHex(night ? 0xadb7cb : 0xe6eff3);
      material.opacity = (night ? .26 : .6)*Math.min(1, .95/metresPerPixel);
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}

// A single additive point batch for each switched layer. The luminous cores
// are real CAD parts. Only the soft diffraction around them is display-only.
export function bridgeLights(groups: Map<BridgeGroupId, Object3D[]>, positions: Record<'road' | 'cables', number[]>) {
  const glows = (['road', 'cables'] as const).map(group => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions[group], 3));
    const points = new Points(geometry, new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      vertexShader: `
        void main() {
          vec4 eye = modelViewMatrix * vec4(position, 1.0);
          eye.z += 0.42; // bring the halo just in front of its own lens
          gl_Position = projectionMatrix * eye;
          gl_PointSize = clamp(7.0 + 3000.0 / max(gl_Position.w, 65.0), 7.0, 16.0);
        }`,
      fragmentShader: `
        void main() {
          float r = length(gl_PointCoord - 0.5) * 2.0;
          float glow = exp(-r * r * 6.0) * 0.26 + exp(-r * r * 60.0);
          gl_FragColor = vec4(1.0, 0.79, 0.47, glow);
        }`,
    }));
    points.userData.bridgeGroup = group;
    points.raycast = () => {};
    return points;
  });
  return {
    glows,
    update(night: boolean) {
      for (const light of glows) light.visible = night && !!groups.get(light.userData.bridgeGroup)?.[0]?.visible;
      for (const [group,nodes] of groups) for (const node of nodes) {
        if (!(node instanceof Mesh && node.material instanceof MeshStandardMaterial)) continue;
        const material = node.material;
        if (node.userData.bridgeLamp) material.emissive.setHex(night ? 0xffca72 : 0);
        else if (group === 'towers') material.emissive.setHex(night ? 0x9db9d3 : 0x48566a);
        else if (group === 'truss') material.color.setHex(night ? 0x8497ab : 0xabbfcf);
        else if (group === 'cables') material.color.setHex(night ? 0xffcda0 : 0x9eaaad);
      }
    },
    dispose() { glows.forEach(points => { points.geometry.dispose(); points.material.dispose(); }); },
  };
}

/** View-only sky and distant island ridges for the water-level perspective. */
export function seaBackdrop() {
  const material = new ShaderMaterial({
    side: BackSide, depthWrite: false,
    uniforms: { night: { value: 0 }, terrain: { value: 1 } },
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        vec4 pos = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position = pos.xyww;
      }`,
    fragmentShader: `
      varying vec3 ray;
      uniform float night;
      uniform float terrain;
      float ridge(vec2 v, float f) {
        return 0.52 + 0.27 * sin(f*v.x + 5.0*v.y) + 0.15 * cos(2.7*f*v.y)
               + 0.07 * sin(6.0*f*v.x + 11.0*v.y) + 0.025 * sin(21.0*f*v.y);
      }
      void main() {
        vec3 d = normalize(ray);
        float h = pow(clamp(d.y * 2.7, 0.0, 1.0), 0.6);
        vec3 sky = mix(mix(vec3(0.68,0.80,0.92), vec3(0.103,0.328,0.655), h),
                       mix(vec3(0.043,0.082,0.162), vec3(0.002,0.008,0.030), h), night);
        if (terrain > 0.5) {
          float far = ridge(d.xz, 25.0) * 0.035;
          float near = ridge(d.zx, 36.0) * 0.018;
          sky = mix(sky, mix(vec3(0.29,0.43,0.58),vec3(0.020,0.039,0.073),night),1.0-smoothstep(far-.001,far+.001,d.y));
          sky = mix(sky, mix(vec3(0.14,0.25,0.31),vec3(0.009,0.020,0.039),night),1.0-smoothstep(near-.001,near+.001,d.y));
        }
        gl_FragColor=vec4(sky,1.0);
        #include <colorspace_fragment>
      }`,
  });
  const dome = new Mesh(new SphereGeometry(1, 24, 12), material);
  dome.frustumCulled = false; dome.renderOrder = -2; dome.visible = false;
  const fog = new FogExp2(0xc6dfef, .00029);
  return {
    dome, fog,
    update(night: boolean, terrain: boolean) {
      material.uniforms.night.value = Number(night);
      material.uniforms.terrain.value = Number(terrain);
      fog.color.setHex(night ? 0x223957 : 0xc6dfef);
    },
    dispose() { dome.geometry.dispose(); material.dispose(); },
  };
}

/** Cache only stationary geometry in a small, transparent planar reflection.
 * Moving actors and waves never trigger a second scene render on their own. */
export function bridgeReflection() {
  const mirror = new PerspectiveCamera(), matrix = new Matrix4(), clear = new Color();
  const surface = new Plane(new Vector3(0, 1, 0), 0);
  const target = new WebGLRenderTarget(768, 432);
  let dirty = true;
  return {
    invalidate() { dirty = true; },
    draw(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, water: ReturnType<typeof createBridgeWater>, omit: Object3D[]) {
      if (!dirty || !water.mesh.visible || camera.position.y < .1) return;
      dirty = false;
      const level = water.mesh.position.y;
      const direction = camera.getWorldDirection(new Vector3());
      mirror.copy(camera); mirror.position.y = 2*level-camera.position.y;
      direction.y *= -1;
      mirror.up.set(0, -1, 0);
      mirror.lookAt(direction.add(mirror.position)); mirror.updateMatrixWorld();
      matrix.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
      const uniforms = water.mesh.material.uniforms;
      uniforms.uMirrorMatrix.value.copy(matrix);
      uniforms.uMirror.value = target.texture;
      surface.constant = -level;
      const hidden = [...omit,water.mesh].filter(object => object.visible);
      const prior = renderer.getRenderTarget(), planes = renderer.clippingPlanes, alpha = renderer.getClearAlpha();
      renderer.getClearColor(clear);
      try {
        hidden.forEach(object => { object.visible = false; });
        renderer.clippingPlanes = [surface]; renderer.setRenderTarget(target); renderer.setClearColor(0,0);
        renderer.render(scene,mirror);
      } finally {
        renderer.setRenderTarget(prior); renderer.clippingPlanes = planes; renderer.setClearColor(clear,alpha);
        hidden.forEach(object => { object.visible = true; });
      }
    },
    dispose() { target.dispose(); },
  };
}
