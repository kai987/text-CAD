import {
  ACESFilmicToneMapping,
  BackSide,
  CircleGeometry,
  Color,
  DirectionalLight,
  FogExp2,
  FramebufferTexture,
  Group,
  HemisphereLight,
  CylinderGeometry,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  OrthographicCamera,
  Plane,
  Vector3,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  RingGeometry,
  Scene,
  ShaderMaterial,
  SkinnedMesh,
  SphereGeometry,
  WebGLRenderer,
} from 'three';
import type { Material, Texture } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { modelAsset } from './data';
import { startModelLoad } from './model-resource';
import { layers, templeFile, templeId } from './temple-model';
import { createTempleWalk, type VisitState } from './temple-walk';
import type { VisitStop } from './temple-path';
import type { TempleSettings, TempleView } from './temple-model';

type Point = [number, number, number];
const views: Record<TempleView, { eye: Point; target: Point; width: number } & ({ fov: number } | { height: number })> =
  {
    iso: { eye: [70, 73, 70], target: [0, 3, 0], height: 81, width: 108 },
    overhead: { eye: [0, 64, 0.001], target: [0, 6, 0], height: 36, width: 31 },
    cutaway: { eye: [19, 39, 78], target: [0, 18.5, 0], height: 44, width: 37 },
    south: { eye: [0, 6.45, 82], target: [0, 16, 0], fov: 34.3, width: 38 },
    aerial: { eye: [50, 76, 88], target: [0, 4.6, 0], fov: 46, width: 108 },
    eaves: { eye: [7.9, 16.45, 35], target: [0, 20.47, 10], fov: 30, width: 14 },
    hall: { eye: [0, 7.64, 8.92], target: [0, 10.32, 0], fov: 77, width: 11 },
    ceiling: { eye: [0, 9, 0.045], target: [0, 23.1, 0], fov: 65, width: 15 },
  };

const noiseFunctions = `
      float hash(vec2 p) {
        vec3 p3=fract(p.xyx*.1031);
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float noise(vec2 p) {
        vec2 q=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(q),hash(q+vec2(1,0)),f.x),
                   mix(hash(q+vec2(0,1)),hash(q+vec2(1)),f.x),f.y);
      }
`;

function skyDome() {
  return new Mesh(
    new SphereGeometry(540, 32, 18),
    new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      toneMapped: false,
      uniforms: { night: { value: 0 } },
      vertexShader: `
      varying vec3 vDirection;
      void main(){
        vDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
      fragmentShader: `
      uniform float night;
      varying vec3 vDirection;
      ${noiseFunctions}
      void main(){
        vec3 d=normalize(vDirection);
        float h=max(0.,d.y);
        vec2 p=d.xz/(h+.15)*vec2(1.64,1.27);
        float bands=noise(p)*.43+noise(p*2.4)*.24+noise(p*5.)*.145
                   +noise(p*11.)*.09+noise(p*23.)*.057+noise(p*45.)*.038;
        float cloud=smoothstep(.51,.79,bands)*smoothstep(.0,.12,h);
        vec3 day=mix(vec3(.77,.886,.965),vec3(.023,.183,.49),1.-exp(-h*6.3));
        day=mix(day,vec3(1.,.986,.965),cloud*.64);
        vec3 dusk=mix(vec3(.075,.128,.245),vec3(.003,.009,.035),1.-exp(-h*6.));
        gl_FragColor=vec4(mix(day,dusk,night),1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
}

function disposeTree(root: Object3D) {
  const geometries = new Set<Mesh['geometry']>(),
    materials = new Set<Material>(),
    textures = new Set<Texture>();
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    if (o instanceof InstancedMesh) o.dispose();
    if (o instanceof SkinnedMesh) o.skeleton.dispose();
    geometries.add(o.geometry);
    for (const mat of Array.isArray(o.material) ? o.material : [o.material]) {
      materials.add(mat);
      if (mat.map) textures.add(mat.map);
      if (mat.normalMap) textures.add(mat.normalMap);
    }
  });
  for (const texture of textures) {
    texture.dispose();
    if (typeof ImageBitmap !== 'undefined' && texture.image instanceof ImageBitmap) texture.image.close();
  }
  for (const resource of [...materials, ...geometries]) resource.dispose();
}

// The downloadable GLB uses standard repeated nodes. Batch equal sectors per
// visibility group so changing the camera does not issue one call per ornament.
function batchSectors(group: Object3D) {
  group.updateMatrixWorld(true);
  const batches = new Map<Mesh['geometry'], Mesh[]>();
  group.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.castShadow = o.receiveShadow = true;
    const batch = batches.get(o.geometry) ?? [];
    batch.push(o);
    batches.set(o.geometry, batch);
  });
  for (const meshes of batches.values()) {
    const first = meshes[0];
    if (meshes.length < 2 || meshes.some((m) => m.material !== first.material)) continue;
    const instances = new InstancedMesh(first.geometry, first.material, meshes.length);
    instances.castShadow = instances.receiveShadow = true;
    const local = group.matrixWorld.clone().invert();
    meshes.forEach((m, index) => {
      instances.setMatrixAt(index, local.clone().multiply(m.matrixWorld));
      m.removeFromParent();
    });
    group.add(instances);
  }
}

// Perimeter foliage lives beyond the orbit limit. The silhouette is cut out
// in world space, so a distant crown stays in place when the visitor pans.
function treeLine(night: { value: number }, radius: number) {
  const ring = new Mesh(
    new CylinderGeometry(radius, radius, 25, 192, 1, true),
    new ShaderMaterial({
      uniforms: { night },
      side: BackSide,
      toneMapped: false,
      vertexShader: `
      varying vec3 v;
      void main(){
        v=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      uniform float night;
      varying vec3 v;
      ${noiseFunctions}
      void main(){
        float h=v.y+12.5;
        vec2 x=v.xz;
        vec2 p=x*(1.+h*.006);
        float detail=noise(p*1.7)*.38+noise(p*3.7)*.26+noise(p*8.)*.21+noise(p*16.)*.15;
        float crown=3.2+noise(x*.028)*7.+noise(x*.21)*6.+noise(x*.57)*1.7+detail*3.;
        if(h>crown) discard;
        float high=smoothstep(0.,1.,h/crown);
        float leaf=clamp((detail*.81+noise(p*.34)*.48)*high,0.,1.);
        vec3 green=mix(vec3(.022,.046,.039),vec3(.12,.152,.073),leaf);
        green=mix(green,vec3(.61,.78,.91),smoothstep(70.,380.,length(cameraPosition.xz-x))*.12);
        gl_FragColor=vec4(mix(green,green*vec3(.065,.094,.17),night),1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  ring.position.y = 12.45;
  return ring;
}

export function createTempleViewer(
  host: HTMLElement,
  initial: TempleSettings,
  ready: () => void,
  fail: (error: unknown) => void,
  reportWalk: (state: VisitState) => void,
  navigateWalk: (stop: VisitStop | null) => void,
) {
  const renderer = new WebGLRenderer({ antialias: true });
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.dataset.modelId = templeId;
  canvas.dataset.renderState = 'loading';
  host.prepend(canvas);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, innerWidth < 760 ? 1.6 : 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new Scene();
  const perspective = new PerspectiveCamera(28, 1, 0.12, 820);
  const parallel = new OrthographicCamera(-1, 1, 1, -1, 0.12, 820);
  let camera: PerspectiveCamera | OrthographicCamera = perspective;
  const controls = new OrbitControls<PerspectiveCamera | OrthographicCamera>(camera, canvas);
  controls.minZoom = 0.4;
  controls.maxZoom = 30;
  const cutPlanes = [new Plane(new Vector3(0, 0, -1), 0)];
  const sectionMaterials = new Set<MeshStandardMaterial>();
  controls.enableDamping = false;
  controls.maxDistance = 156;
  controls.minDistance = 0.65;
  controls.zoomToCursor = true;
  controls.screenSpacePanning = true;
  const sky = skyDome(),
    fog = new FogExp2(0xe0edf5, 0.0022);
  scene.fog = fog;
  const context = new Group();
  scene.add(context);
  context.add(sky);
  // The aerial camera can see the ground between successive rows of trees.
  const grove = new Mesh(new RingGeometry(161, 428, 192), new MeshStandardMaterial({ color: 0x314633 }));
  grove.rotation.x = -Math.PI / 2;
  grove.position.y = -0.08;
  context.add(grove);
  for (const r of [161, 183, 211, 245, 288, 345, 421]) context.add(treeLine(sky.material.uniforms.night, r));
  const sun = new DirectionalLight();
  sun.position.set(-42, 58, 40);
  sun.target.position.set(0, 10, 0);
  sun.castShadow = true;
  const shadow = sun.shadow;
  const size = Math.min(renderer.capabilities.maxTextureSize, innerWidth > 840 ? 4096 : 2048);
  shadow.mapSize.set(size, size);
  Object.assign(shadow.camera, { left: -49, right: 49, top: 49, bottom: -49, near: 0.3, far: 184 });
  shadow.camera.updateProjectionMatrix();
  shadow.bias = -0.00008;
  shadow.normalBias = 0.035;
  shadow.radius = 2;
  const hemi = new HemisphereLight(),
    fill = new DirectionalLight(0xffc793);
  fill.position.set(15, 12, -34);
  const interior = new PointLight(0xffcf98, 19, 17, 1.9);
  interior.position.set(0, 11, 2.5);
  const lantern = new PointLight(0xffd288, 13, 13, 1.87);
  lantern.position.set(0, 20, 0);
  scene.add(hemi, sun, sun.target, fill, interior, lantern);
  const uplights = [-1, 1].map((side) => {
    const lamp = new PointLight(0xffbf73, 0, 18, 1.74);
    lamp.position.set(9.9 * side, 6.8, 14.1);
    scene.add(lamp);
    return lamp;
  });
  const environment = new RoomEnvironment();
  const pmrem = new PMREMGenerator(renderer);
  const probe = pmrem.fromScene(environment, 0.05);
  pmrem.dispose();
  environment.dispose();
  scene.environment = probe.texture;

  let frame = 0,
    disposed = false,
    root: Group | undefined,
    settings = initial;
  const materials = new Set<MeshStandardMaterial>();
  let walk: ReturnType<typeof createTempleWalk> | undefined;
  // At the offering table there is a clear sight line to the burner. Reuse
  // the rendered backdrop only while the camera is still and the offering
  // alone changes. All other angles use the scene's normal depth test.
  // A framebuffer copy is already display encoded. Blit its RGBA8 pixels
  // directly so Three does not apply tone mapping or colour conversion twice.
  const backgroundQuad = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      uniforms: { image: { value: null } },
      vertexShader: 'varying vec2 st; void main() { st=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: 'uniform sampler2D image; varying vec2 st; void main() { gl_FragColor=texture2D(image,st); }',
    }),
  );
  backgroundQuad.renderOrder = -1;
  backgroundQuad.frustumCulled = false;
  backgroundQuad.visible = false;
  scene.add(backgroundQuad);
  let backdrop: FramebufferTexture | null = null;
  let smokeFrame = 0;
  function clearBackdrop() {
    backdrop?.dispose();
    backdrop = null;
    backgroundQuad.material.uniforms.image.value = null;
  }
  function draw(time: number) {
    frame = 0;
    if (disposed || !root || !canvas.clientWidth || document.hidden) return;
    const activeCamera = walk?.camera ?? camera;
    const moving = walk?.step(time);
    if (!walk && camera.position.y < 0.38) {
      camera.position.y = 0.38;
      camera.lookAt(controls.target);
    }
    sky.position.copy(activeCamera.position);
    // The caisson encloses the hall. Keep the exterior tiles in the baked
    // shadow pass, but skip their 1.4M triangles on subsequent indoor frames.
    const roof = walk && root.children.find((o) => o.name === 'roofs');
    if (walk) {
      const { x, z } = walk.camera.position;
      const r = Math.hypot(x, z);
      renderer.toneMappingExposure = 0.75 + 0.18 * Math.min(1, Math.max(0, (r - 11) / 3));
      if (roof && !renderer.shadowMap.needsUpdate && r < 11.5) roof.visible = false;
    }
    if (walk && moving?.cache) {
      const { trim, offering } = walk.incense;
      if (!backdrop) {
        trim.visible = offering.visible = false;
        renderer.render(scene, activeCamera);
        trim.visible = offering.visible = true;
        backdrop = new FramebufferTexture(canvas.width, canvas.height);
        backgroundQuad.material.uniforms.image.value = backdrop;
        renderer.copyFramebufferToTexture(backdrop);
      }
      backgroundQuad.visible = true;
      root.visible = context.visible = false;
      renderer.render(scene, activeCamera);
      root.visible = context.visible = true;
      backgroundQuad.visible = false;
    } else {
      clearBackdrop();
      renderer.render(scene, activeCamera);
    }
    if (roof) roof.visible = true;
    canvas.dataset.renderState = 'idle';
    canvas.dataset.triangles = String(renderer.info.render.triangles);
    canvas.dataset.drawCalls = String(renderer.info.render.calls);
    if (moving?.redrawAfter) smokeFrame = window.setTimeout(invalidate, moving.redrawAfter);
    else if (moving?.animate) invalidate();
  }
  function invalidate() {
    clearTimeout(smokeFrame);
    if (!frame && !disposed && root) {
      canvas.dataset.renderState = 'pending';
      frame = requestAnimationFrame(draw);
    }
  }
  function projection() {
    const preset = views[settings.view];
    const aspect = host.clientWidth / Math.max(1, host.clientHeight) || 1;
    if ('height' in preset) {
      const h = Math.max(preset.height, preset.width / aspect);
      parallel.top = h / 2;
      parallel.bottom = -parallel.top;
      parallel.right = (h * aspect) / 2;
      parallel.left = -parallel.right;
    } else {
      const distance = Math.hypot(...preset.eye.map((x, i) => x - preset.target[i]));
      const fit = (360 / Math.PI) * Math.atan(preset.width / (2 * distance * aspect));
      perspective.aspect = aspect;
      perspective.fov = Math.min(107, Math.max(preset.fov, fit));
    }
    camera.updateProjectionMatrix();
  }
  function pose() {
    const preset = views[settings.view];
    camera = 'height' in preset ? parallel : perspective;
    controls.object = camera;
    camera.zoom = 1;
    camera.position.set(...preset.eye);
    canvas.dataset.projection = camera === parallel ? 'orthographic' : 'perspective';
    controls.target.set(...preset.target);
    controls.maxPolarAngle = settings.view === 'ceiling' || settings.view === 'hall' ? Math.PI - 0.001 : Math.PI * 0.54;
    projection();
    controls.update();
    canvas.dataset.camera = settings.view;
    invalidate();
  }
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    walk?.resize();
    projection();
    invalidate();
  }
  function light() {
    clearBackdrop();
    const night = settings.night;
    scene.background = new Color(night ? 0x172335 : 0xe5eef1);
    sun.castShadow = !!walk || settings.view !== 'overhead';
    const inside = settings.view === 'hall' || settings.view === 'ceiling';
    renderer.toneMappingExposure = inside ? 0.66 : 0.93;
    for (const lamp of uplights) lamp.intensity = night ? 78 : 0;
    sky.material.uniforms.night.value = night ? 1 : 0;
    hemi.color.set(night ? 0x809ce3 : 0xe0eeff);
    hemi.groundColor.set(night ? 0x555073 : 0xe8d1b1);
    hemi.intensity = night ? 0.27 : 0.76;
    fill.intensity = night ? 0.06 : 0.26;
    sun.color.set(night ? 0xaec5ff : 0xffedd6);
    sun.intensity = night ? 0.38 : 2.65;
    scene.environmentIntensity = night ? 0.11 : 0.27;
    fog.color.set(night ? 0x131c38 : 0xe1eef9);
    fog.density = night ? 0.0032 : 0.00115;
    for (const mat of materials) {
      mat.emissive.copy(mat.color);
      mat.emissiveMap = mat.map;
      const warm = /Gilt|Ochre|Lacquer$|Rosewood|Oxide|Qinian|Cloud scroll|Malachite/.test(mat.name);
      mat.emissiveIntensity = night
        ? warm
          ? 0.34
          : mat.name.includes('blue') || mat.name === 'Azure glaze'
            ? 0.11
            : 0.014
        : 0;
    }
    canvas.dataset.environment = night ? 'night' : 'day';
    invalidate();
  }
  let floorShade: ((section: boolean) => void) | undefined;
  function visibility() {
    if (!root) return;
    const hidden = walk ? [] : settings.hidden;
    for (const group of root.children) group.visible = !hidden.some((id) => id === group.name);
    const inscription = root.getObjectByName('south_inscription');
    if (inscription) inscription.visible = !!walk || settings.view !== 'overhead';
    const cut = !walk && settings.view === 'cutaway';
    context.visible = !!walk || camera !== parallel;
    renderer.localClippingEnabled = cut;
    floorShade?.(cut);
    for (const material of sectionMaterials) {
      material.clippingPlanes = cut ? cutPlanes : null;
      material.clipShadows = cut;
    }
    canvas.dataset.section = cut ? 'north-half' : 'none';
    renderer.shadowMap.needsUpdate = true;
    canvas.dataset.hiddenLayers = hidden.join(',');
    invalidate();
  }
  function endWalk() {
    if (!walk) return;
    walk.dispose();
    clearTimeout(smokeFrame);
    clearBackdrop();
    disposeTree(walk.incense.vessel);
    walk = undefined;
    controls.enabled = true;
    canvas.dataset.camera = settings.view;
    canvas.dataset.projection = camera === parallel ? 'orthographic' : 'perspective';
  }
  function startWalk(stop: VisitStop) {
    controls.enabled = false;
    walk = createTempleWalk(canvas, stop, invalidate, reportWalk, navigateWalk);
    scene.add(walk.incense.vessel);
    canvas.dataset.camera = 'walk';
    canvas.dataset.projection = 'first-person';
    canvas.focus({ preventScroll: true });
  }
  function update(next: TempleSettings) {
    const previous = settings;
    settings = next;
    canvas.setAttribute('aria-label', settings.label);
    const changeMode = !!next.walk !== !!previous.walk;
    if (next.walk) {
      if (!walk && root) startWalk(next.walk);
      else if (next.walk !== previous.walk || next.reset !== previous.reset) walk?.jump(next.walk);
    } else {
      if (walk) endWalk();
      // Leaving the walk preserves the exact orbit camera and layer selection.
      if (next.view !== previous.view || (!changeMode && next.reset !== previous.reset)) pose();
    }
    if (changeMode || next.night !== previous.night || next.view !== previous.view) light();
    if (changeMode || next.hidden !== previous.hidden || next.view !== previous.view) visibility();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  controls.addEventListener('change', invalidate);
  document.addEventListener('visibilitychange', invalidate);
  update(initial);
  resize();
  pose();
  const loader = new GLTFLoader();
  const transfer = startModelLoad({
    ...modelAsset(templeFile),
    parse: (bytes) => loader.parseAsync(bytes, ''),
    onError: fail,
    disposeLate: (gltf) => disposeTree(gltf.scene),
    onLoad(gltf) {
      const model = gltf.scene;
      if (
        gltf.parser.json.asset.extras?.landmarkId !== templeId ||
        !layers.every((id) => model.children.some((g) => g.name === id))
      ) {
        disposeTree(model);
        throw new Error('Invalid Temple of Heaven assembly');
      }
      root = model;
      // Split materials shared with the intact floor and terraces. Keeping the
      // cut local leaves the altar, sun shadows, court and horizon in place.
      const intact = new Set(['interior', 'terraces', 'balustrades']);
      const uncut = new Set<Material>();
      for (const group of model.children) {
        batchSectors(group);
        if (intact.has(group.name))
          group.traverse((o) => {
            if (o instanceof Mesh) uncut.add(o.material);
          });
      }
      const copies = new Map<MeshStandardMaterial, MeshStandardMaterial>();
      for (const group of model.children) {
        if (intact.has(group.name)) continue;
        group.traverse((o) => {
          if (!(o instanceof Mesh) || !(o.material instanceof MeshStandardMaterial)) return;
          const original = o.material;
          if (uncut.has(original)) {
            if (!copies.has(original)) copies.set(original, original.clone());
            o.material = copies.get(original)!;
          }
          sectionMaterials.add(o.material);
        });
      }
      model.traverse((o) => {
        if (o instanceof Mesh && o.material instanceof MeshStandardMaterial) {
          materials.add(o.material);
          if (o.material.map) o.material.map.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
        }
      });
      // The floor has baked pillar contact shading. Restore the exposed
      // southern half to stone when those posts are removed for section A–A.
      model.getObjectByName('interior')?.traverse((o) => {
        if (!(o instanceof Mesh) || o.material.name !== 'Flagstone') return;
        const original = o.geometry.getAttribute('color');
        if (!original) return;
        const cut = original.clone(),
          positions = o.geometry.getAttribute('position');
        for (let i = 0; i < positions.count; i++) {
          if (positions.getZ(i) > 0) cut.setXYZ(i, 0.93, 0.93, 0.93);
        }
        floorShade = (section) => o.geometry.setAttribute('color', section ? cut : original);
      });
      const stone = [...materials].find((m) => m.name === 'Flagstone');
      if (stone) {
        const pavement = new CircleGeometry(162, 192);
        const uv = pavement.getAttribute('uv');
        for (let i = 0; i < uv.count; i++) uv.setXY(i, 72 * uv.getX(i), 72 * uv.getY(i));
        const material = stone.clone();
        material.vertexColors = false;
        material.color.set(0xadb4bc);
        const court = new Mesh(pavement, material);
        court.position.y = -0.014;
        court.rotation.x = -Math.PI / 2;
        court.receiveShadow = true;
        context.add(court);
        const stonePath = material.clone();
        stonePath.color.set(0xe2daca);
        // Pale stone approaches continue the four stair axes into the court.
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI * 0.5;
          const path = new PlaneGeometry(8.8, 116);
          const tex = path.getAttribute('uv');
          for (let i = 0; i < tex.count; i++) tex.setXY(i, 1.75 * tex.getX(i), 23 * tex.getY(i));
          const strip = new Mesh(path, stonePath);
          strip.position.set(Math.sin(a) * 103.5, 0.008, Math.cos(a) * 103.5);
          strip.rotation.order = 'YXZ';
          strip.rotation.set(-Math.PI / 2, a, 0);
          strip.receiveShadow = true;
          context.add(strip);
        }
      }
      scene.add(model);
      if (settings.walk) startWalk(settings.walk);
      light();
      visibility();
      ready();
    },
  });
  return {
    update,
    get walk() {
      return walk;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      transfer.cancel();
      observer.disconnect();
      document.removeEventListener('visibilitychange', invalidate);
      endWalk();
      controls.dispose();
      disposeTree(scene);
      probe.dispose();
      sun.shadow.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
