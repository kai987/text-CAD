import { Box3, DirectionalLight, HemisphereLight, Mesh, OrthographicCamera, PCFShadowMap, PointLight, Raycaster, Scene, SpotLight, Vector2, Vector3, WebGLRenderer } from 'three';
import type { Material, Object3D } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { modelAsset } from './data';
import { validReferencePose } from './reference-record';
import type { ReferenceCameraPose } from './reference-record';
import { bindCadNodes, isObjectVisible } from './model-scene';
import { createDemandRenderScheduler } from './demand-render';
import { startModelLoad } from './model-resource';
import type { ModelProgress } from './model-resource';
import type { ResolvedTheme } from './theme-preferences';
import { themePalette } from './theme-preferences';
import { landmarkGroupForName, landmarkGroupIds, landmarkModels } from './landmark-copy';
import type { LandmarkCamera, LandmarkGroupId, LandmarkId } from './landmark-copy';
import { bindLandmarkMaterialLighting, landmarkLocalLightLayout, landmarkLocalLightVisibility } from './landmark-lighting';
import type { LandmarkMaterialLighting } from './landmark-lighting';
import { batchLandmarkStairs } from './landmark-stair-batches';
import type { LandmarkStairBatches } from './landmark-stair-batches';
import { batchLandmarkOpaque } from './skytree-opaque-batches';
import type { LandmarkOpaqueBatches } from './skytree-opaque-batches';
import { landmarkPickableMeshes, landmarkVisibleGeometry } from './landmark-render-stats';
import { landmarkCloseupBounds } from './landmark-camera-bounds';
import { bindLandmarkSteelDetails, readLandmarkSteelNodes } from './landmark-steel-nodes';
import type { LandmarkSteelDetails, LandmarkSteelNode, SteelMicroMode } from './landmark-steel-nodes';

export interface LandmarkViewer {
  visibility(values: Record<LandmarkGroupId, boolean>): void;
  camera(mode: LandmarkCamera): void;
  steelNode(id: string): void;
  steelMicro(mode: SteelMicroMode): void;
  appearance(theme: ResolvedTheme, night: boolean): void;
  label(value: string): void;
  capture(): string | null;
  restoreCamera(mode: LandmarkCamera, pose: ReferenceCameraPose): boolean;
  interaction(enabled: boolean): void;
  dispose(): void;
}
function disposeModel(root: Object3D) {
  const materials = new Set<Material>(), geometries = new Set<Mesh['geometry']>();
  root.traverse(node => {
    if (!(node instanceof Mesh)) return;
    geometries.add(node.geometry);
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) materials.add(material);
  });
  geometries.forEach(geometry => geometry.dispose()); materials.forEach(material => material.dispose());
}

export function createLandmarkViewer(host: HTMLElement, id: LandmarkId, options: {
  theme: ResolvedTheme; night: boolean; label: string;
  onReady(): void; onError(error?: unknown): void; onProgress(value: ModelProgress): void; onSelection(value: LandmarkGroupId | null): void;
  onSteelNodes(value: readonly LandmarkSteelNode[]): void;
  onSteelNodeSelection?(value: string): void;
  opaqueBatching?: boolean; initialCamera?: LandmarkCamera;
}): LandmarkViewer {
  const loadStarted = performance.now();
  const opaqueBatching = options.opaqueBatching !== false;
  const renderer = new WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth <= 760 ? 1.5 : 2));
  const canvas = renderer.domElement;
  canvas.tabIndex = 0; canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', options.label);
  canvas.dataset.renderStrategy = 'demand'; canvas.dataset.modelId = id;
  canvas.dataset.renderBatching = opaqueBatching ? 'on' : 'off';
  host.prepend(canvas);
  const scene = new Scene();
  const sky = new HemisphereLight(0xffffff, 0x667b8f, 2.7);
  const sun = new DirectionalLight(0xfff1db, 3.1);
  const fill = new DirectionalLight(0xc5e3ff, 1.5);
  const height = landmarkModels[id].height / 1000;
  sun.position.set(-height, height * 1.8, height); fill.position.set(height, height, -height);
  scene.add(sky, sun, fill);
  {
    // One fixed daylight atlas covers the entire shaft. Cache it across orbit,
    // zoom and camera changes, including the narrow Skytree facade ribs.
    const tall = id === 'tokyo-skytree';
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    const size = Math.min(renderer.capabilities.maxTextureSize / 2, window.innerWidth <= 760 ? 1024 : 2048);
    sun.shadow.mapSize.set(size, size * 2);
    sun.target.position.set(0, height * (tall ? .47 : .42), 0);
    scene.add(sun.target);
    Object.assign(sun.shadow.camera, {
      left: -74, right: 74, bottom: tall ? -294 : -163, top: tall ? 294 : 163,
      near: height, far: height * 3,
    });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias = -.000035;
    sun.shadow.normalBias = tall ? .1 : .07;
    sun.shadow.intensity = tall ? .74 : .88;
  }
  // A bounded light rig covers each tower without one source per lens.
  // Positions and intensity are appearance assumptions, not a lighting design.
  const localLights = landmarkLocalLightLayout(id).map(spec => {
    const light = spec.kind === 'spot'
      ? new SpotLight(spec.color, spec.intensity, spec.distance, Math.PI / 8, .65, 2)
      : new PointLight(spec.color, spec.intensity, spec.distance, 2);
    light.position.fromArray(spec.position); light.visible = false; scene.add(light);
    if (light instanceof SpotLight && spec.target) { light.target.position.fromArray(spec.target); scene.add(light.target); }
    return { light, channel: spec.channel };
  });
  const camera = new OrthographicCamera(-height, height, height, -height, .1, height * 12);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = .14; controls.zoomToCursor = true;
  controls.minZoom = .3; controls.maxZoom = 32; controls.maxPolarAngle = Math.PI * .94;
  controls.listenToKeyEvents(canvas);
  let root: Object3D | null = null, disposed = false, inViewport = true, contextLost = false, frames = 0;
  let fitHorizontal = height / 2, fitVertical = height / 2;
  let mode: LandmarkCamera = options.initialCamera ?? 'iso';
  let restoredVerticalSpan: number | null = null;
  let comparisonPoseSignature = '';
  let theme = options.theme, night = options.night;
  const bounds = new Box3();
  const closeupBounds = new Map<LandmarkCamera, Box3>();
  const groups = new Map<LandmarkGroupId, Object3D[]>();
  let materialLighting: LandmarkMaterialLighting | null = null;
  let stairBatches: LandmarkStairBatches | null = null;
  let opaqueBatches: LandmarkOpaqueBatches | null = null;
  let steelDetails: LandmarkSteelDetails | null = null;
  let steelMicroMode: SteelMicroMode = 'auto', steelNodeId: string | null = null;
  let visibility = Object.fromEntries(landmarkGroupIds.map(group => [group, true])) as Record<LandmarkGroupId, boolean>;
  function drawFrame() {
    const started = performance.now();
    controls.update(); updateSteelDetails(); renderer.render(scene, camera);
    if (root && canvas.dataset.modelFirstFrameMs === undefined) canvas.dataset.modelFirstFrameMs = String(performance.now() - loadStarted);
    canvas.dataset.renderCpuMs = String(performance.now() - started);
    canvas.dataset.renderedFrames = String(++frames);
    canvas.dataset.renderCalls = String(renderer.info.render.calls);
    canvas.dataset.renderTriangles = String(renderer.info.render.triangles);
    canvas.dataset.renderGeometries = String(renderer.info.memory.geometries);
    canvas.dataset.renderTextures = String(renderer.info.memory.textures);
    canvas.dataset.renderPrograms = String(renderer.info.programs?.length ?? 0);
    canvas.dataset.cameraPose = JSON.stringify({ position: camera.position.toArray(), target: controls.target.toArray(), zoom: camera.zoom, verticalSpan: camera.top - camera.bottom });
    const signature = [...camera.position.toArray(), ...controls.target.toArray(), camera.zoom, camera.top - camera.bottom, host.clientWidth, host.clientHeight].map(value => Math.round(value * 1e6)).join(',');
    if (comparisonPoseSignature && comparisonPoseSignature !== signature) canvas.dispatchEvent(new Event('comparisoncamerachange', { bubbles: true }));
    comparisonPoseSignature = signature;
  }
  const scheduler = createDemandRenderScheduler({
    draw() {
      availability();
      if (disposed || canvas.dataset.renderVisibility !== 'visible') return;
      drawFrame();
    },
    requestFrame: callback => requestAnimationFrame(callback), cancelFrame: frame => cancelAnimationFrame(frame),
    onState: value => { canvas.dataset.renderState = value; },
  });
  function availability() {
    const value = document.hidden ? 'document-hidden' : contextLost ? 'context-lost' : !host.clientWidth || !host.clientHeight ? 'layout-hidden' : !inViewport ? 'offscreen' : 'visible';
    canvas.dataset.renderVisibility = value; scheduler.setActive(!disposed && value === 'visible');
  }
  function resize() {
    availability();
    if (disposed || !host.clientWidth || !host.clientHeight) return;
    const aspect = host.clientWidth / host.clientHeight;
    const halfHeight = restoredVerticalSpan === null ? Math.max(fitVertical, fitHorizontal / aspect, .1) * 1.12 : restoredVerticalSpan / 2;
    camera.left = -halfHeight * aspect; camera.right = halfHeight * aspect;
    camera.top = halfHeight; camera.bottom = -halfHeight; camera.updateProjectionMatrix();
    renderer.setSize(host.clientWidth, host.clientHeight, false); scheduler.invalidate();
  }
  function fit(next: LandmarkCamera) {
    restoredVerticalSpan = null;
    mode = next;
    if (!root || !host.clientWidth || !host.clientHeight) return;
    const region = closeupBounds.get(next) ?? bounds;
    const center = region.getCenter(new Vector3());
    const directions = { iso: id === 'tokyo-skytree' ? new Vector3(.65, .2, 1) : new Vector3(1, 1, 1),
      front: new Vector3(0, 0, 2), side: new Vector3(2, 0, 0), top: new Vector3(0, 2, 0), base: new Vector3(1, .6, 1), 'foot-town': new Vector3(.24, .06, 1),
      'grid-transition': new Vector3(0, 0, 2), 'main-deck': new Vector3(.46, -.16, 1), 'top-deck': new Vector3(.6, -.12, 1),
      'tembo-deck': new Vector3(.45, -.19, 1), 'upper-shaft': new Vector3(.28, -.12, 1),
      'tembo-galleria': new Vector3(.58, -.15, 1), spire: new Vector3(1, .2, 1),
      'steel-node': steelDetails?.direction(steelNodeId ?? '') ?? new Vector3(1, .4, 1) };
    camera.up.set(0, next === 'top' ? 0 : 1, next === 'top' ? -1 : 0);
    controls.target.copy(center); camera.position.copy(center).addScaledVector(directions[next], height * 2);
    camera.lookAt(center); camera.updateMatrixWorld();
    fitHorizontal = 0; fitVertical = 0;
    for (const x of [region.min.x, region.max.x]) for (const y of [region.min.y, region.max.y]) for (const z of [region.min.z, region.max.z]) {
      const p = new Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse);
      fitHorizontal = Math.max(fitHorizontal, Math.abs(p.x)); fitVertical = Math.max(fitVertical, Math.abs(p.y));
    }
    camera.zoom = 1; controls.update(); resize(); canvas.dataset.cameraView = next;
  }
  function applyVisibility(values: Record<LandmarkGroupId, boolean>) {
    visibility = { ...values };
    for (const [group, nodes] of groups) for (const node of nodes) node.visible = visibility[group];
    canvas.dataset.visibleGroups = JSON.stringify(landmarkGroupIds.filter(group => visibility[group]));
    if (sun.castShadow) renderer.shadowMap.needsUpdate = true;
    updateLocalLighting();
    scheduler.invalidate();
  }
  function updateLocalLighting() {
    const local = landmarkLocalLightVisibility(id, night, visibility, !!root);
    for (const { light, channel } of localLights) light.visible = local[channel];
    const stats = materialLighting?.apply(night);
    canvas.dataset.lightMode = 'local-fixtures';
    canvas.dataset.activeLocalLights = String(localLights.filter(({ light }) => light.visible).length);
    if (stats) canvas.dataset.lightingStats = JSON.stringify(stats);
  }
  function updateSteelDetails() {
    const stats = steelDetails?.apply(camera, steelMicroMode);
    canvas.dataset.steelMicroMode = steelMicroMode;
    if (stats) { canvas.dataset.steelMicroMeshes = String(stats.microMeshes); canvas.dataset.visibleSteelMicroMeshes = String(stats.visibleMicroMeshes); }
  }
  function focusSteelNode(id: string) {
    const region = steelDetails?.bounds(id);
    if (!region) return;
    steelNodeId = id; closeupBounds.set('steel-node', region); canvas.dataset.steelNode = id; fit('steel-node');
  }
  function appearance(nextTheme: ResolvedTheme, nextNight: boolean) {
    theme = nextTheme; night = nextNight;
    renderer.setClearColor(night ? '#0b1728' : themePalette[theme].canvasBackground);
    sun.castShadow = !night;
    if (sun.castShadow) renderer.shadowMap.needsUpdate = true;
    if (id === 'tokyo-tower') {
      // Model the warm winter uplight with the existing two directional lights.
      // Keep the cooler sky component so white edges separate from orange steel.
      // The winter rig simulates several upward beams. A single upward
      // shadow map would let the entire ground slab occlude them.
      sky.intensity = night ? .45 : 1.48;
      sun.position.set(-height, (night ? -1.35 : 1.4) * height, height).add(sun.target.position);
      sun.color.set(night ? '#ffad56' : '#fff4e8');
      sun.intensity = night ? 3.95 : 3.5;
      fill.position.set(height, (night ? -.75 : .6) * height, -height);
      fill.color.set(night ? '#ff8540' : '#c5e3ff');
      fill.intensity = night ? 2.5 : 1.05;
    } else {
      // Slight blue cast of Skytree White by day, silver and pale blue
      // uplighting inspired by the Iki scheme after dark.
      sky.intensity = night ? .34 : 1.58;
      sun.position.set(-height, (night ? -1.1 : 1.35) * height, height).add(sun.target.position);
      sun.color.set(night ? '#75ceff' : '#f7faff');
      sun.intensity = night ? 2.75 : 3.25;
      fill.position.set(height, (night ? -.6 : .55) * height, -height);
      fill.color.set(night ? '#b7dfff' : '#c8e2fc');
      fill.intensity = night ? 1.65 : 1.1;
    }
    updateLocalLighting();
    canvas.dataset.environment = night ? 'night' : 'day'; scheduler.invalidate();
  }
  const changed = () => scheduler.invalidate();
  controls.addEventListener('change', changed);
  const observer = new ResizeObserver(() => { if (root && !frames) fit(mode); else resize(); }); observer.observe(host);
  const intersection = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
    inViewport = entries.at(-1)?.isIntersecting ?? true; availability();
  }); intersection?.observe(host);
  const documentVisibility = () => availability(); document.addEventListener('visibilitychange', documentVisibility);
  const lost = (event: Event) => { event.preventDefault(); contextLost = true; availability(); options.onError(); };
  canvas.addEventListener('webglcontextlost', lost);
  let downPoint: Vector2 | null = null;
  const down = (event: PointerEvent) => { downPoint = new Vector2(event.clientX, event.clientY); };
  const up = (event: PointerEvent) => {
    if (!downPoint || !root || downPoint.distanceTo(new Vector2(event.clientX, event.clientY)) > 5) { downPoint = null; return; }
    downPoint = null;
    const rect = canvas.getBoundingClientRect();
    const point = new Vector2((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
    const ray = new Raycaster(); ray.setFromCamera(point, camera);
    for (const hit of ray.intersectObjects(landmarkPickableMeshes(root), false)) {
      if (!isObjectVisible(hit.object)) continue;
      const nodeId = hit.object.userData.steelNodeId;
      if (typeof nodeId === 'string' && steelDetails?.catalog.some(entry => entry.id === nodeId)) options.onSteelNodeSelection?.(nodeId);
      for (let node: Object3D | null = hit.object; node; node = node.parent) {
        const group = landmarkGroupForName(String(node.userData.cadName ?? node.name));
        if (group) { options.onSelection(group); return; }
      }
    }
    options.onSelection(null);
  };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointerup', up);
  appearance(theme, night); resize();
  const path = `GLB/${landmarkModels[id].stem}.glb`;
  const loader = new GLTFLoader();
  const transferStarted = performance.now();
  const load = startModelLoad({
    ...modelAsset(path),
    async parse(bytes) {
      // Fetch, optional GZIP decode and hash verification; GLTF parse is separate.
      canvas.dataset.modelTransferDecodeMs = String(performance.now() - transferStarted);
      const started = performance.now();
      const gltf = await loader.parseAsync(bytes, '');
      canvas.dataset.modelParseMs = String(performance.now() - started);
      return gltf;
    }, onProgress: options.onProgress,
    onError(error) { console.error('Landmark model load failed.', error); options.onError(error); }, disposeLate: gltf => disposeModel(gltf.scene),
    onLoad(gltf) {
      const preparationStarted = performance.now();
      try {
        const extras = gltf.parser.json.asset?.extras;
        if (extras?.landmarkId !== id || extras?.revision !== landmarkModels[id].revision) {
          throw new Error('The landmark model does not match this revision.');
        }
        const cadNodes = bindCadNodes(gltf);
        for (const group of landmarkGroupIds) {
          const node = cadNodes.get(group);
          if (!node) throw new Error(`Missing landmark component group: ${group}`);
          groups.set(group, [node]);
        }
        if (id === 'tokyo-tower') {
          const catalog = readLandmarkSteelNodes(extras.steelNodes);
          if (catalog.length !== 20) throw new Error('This tower requires its 20-node steel catalog.');
          steelDetails = bindLandmarkSteelDetails(cadNodes, catalog, gltf.scene);
          canvas.dataset.steelNodeCount = String(catalog.length); options.onSteelNodes(catalog);
        } else options.onSteelNodes([]);
        canvas.dataset.nativeVisibleMeshes = String(landmarkVisibleGeometry(gltf.scene).meshes);
        stairBatches = batchLandmarkStairs(gltf.scene, id);
        canvas.dataset.batchedStairMeshes = String(stairBatches.sourceMeshes);
        canvas.dataset.stairDrawBatches = String(stairBatches.drawBatches);
        materialLighting = bindLandmarkMaterialLighting(gltf.scene, id);
        root = gltf.scene; scene.add(root); bounds.setFromObject(root);
        root.traverse(node => {
          if (!(node instanceof Mesh)) return;
          const role = node.userData.landmarkRole;
          // Micro fasteners change with camera distance. Excluding them from
          // the cached map keeps the shadow independent of the view.
          node.castShadow = !node.userData.steelMicro && role !== 'glazing' && role !== 'ground';
          node.receiveShadow = true;
          if (id === 'tokyo-tower' && role === 'glazing' && node.userData.landmarkGroup === 'base') {
            node.material.opacity = .68;
            node.material.color.set('#344956');
          }
          if (id === 'tokyo-skytree' && role === 'glazing'
              && String(node.userData.cadName).includes('tembo_galleria_arch_glazing_')) {
            // The gallery has a second glass wall behind it. Keep the
            // curved tube translucent enough to see the individual ribs.
            node.material.opacity = .46;
          }
        });
        if (bounds.isEmpty()) throw new Error('Empty landmark model.');
        for (const [preset, region] of landmarkCloseupBounds(id, cadNodes, bounds)) closeupBounds.set(preset, region);
        // Native bounds and the original named-node catalog stay authoritative.
        const opaqueStarted = performance.now();
        if (opaqueBatching) opaqueBatches = batchLandmarkOpaque(root, id);
        canvas.dataset.opaquePreparationMs = String(performance.now() - opaqueStarted);
        canvas.dataset.opaqueBatchSourceMeshes = String(opaqueBatches?.sourceMeshes ?? 0);
        canvas.dataset.opaqueDrawBatches = String(opaqueBatches?.drawBatches ?? 0);
        canvas.dataset.batchedVisibleMeshes = String(landmarkVisibleGeometry(root).meshes);
        canvas.dataset.modelRevision = extras.revision;
        canvas.dataset.modelReady = 'true'; canvas.dataset.modelHeight = String(bounds.max.y - bounds.min.y);
        canvas.dataset.modelPreparationMs = String(performance.now() - preparationStarted);
        canvas.dataset.modelLoadMs = String(performance.now() - loadStarted);
        applyVisibility(visibility); appearance(theme, night); fit(mode); options.onReady(); scheduler.invalidate();
      } catch (error) {
        console.error('Landmark component binding failed.', error);
        scene.remove(gltf.scene); root = null; materialLighting?.dispose(); materialLighting = null;
        steelDetails?.dispose(); steelDetails = null;
        opaqueBatches?.dispose(); opaqueBatches = null;
        stairBatches?.dispose(); stairBatches = null;
        disposeModel(gltf.scene); groups.clear(); closeupBounds.clear(); options.onError();
      }
    },
  });
  return {
    visibility: applyVisibility, camera: fit, appearance, steelNode: focusSteelNode,
    steelMicro(value) { steelMicroMode = value; scheduler.invalidate(); },
    interaction(enabled) { controls.enabled = enabled; },
    restoreCamera(next, pose) {
      if (!root || disposed || !validReferencePose(pose)) return false;
      const damping = controls.enableDamping;
      controls.enableDamping = false;
      controls.update();
      fit(next);
      camera.position.fromArray(pose.position); controls.target.fromArray(pose.target);
      camera.zoom = pose.zoom; restoredVerticalSpan = pose.verticalSpan ?? null;
      controls.update(); controls.enableDamping = damping;
      resize(); drawFrame(); scheduler.invalidate();
      return true;
    },
    label(value) { canvas.setAttribute('aria-label', value); },
    capture() {
      if (disposed || contextLost || !root || !host.clientWidth || !host.clientHeight) return null;
      try { drawFrame(); return canvas.toDataURL('image/png'); } catch { return null; }
    },
    dispose() {
      if (disposed) return;
      disposed = true; load.cancel(); scheduler.dispose(); observer.disconnect(); intersection?.disconnect();
      document.removeEventListener('visibilitychange', documentVisibility); canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointerup', up);
      controls.removeEventListener('change', changed); controls.dispose();
      materialLighting?.dispose(); materialLighting = null;
      steelDetails?.dispose(); steelDetails = null;
      opaqueBatches?.dispose(); opaqueBatches = null;
      stairBatches?.dispose(); stairBatches = null;
      if (root) disposeModel(root);
      for (const { light } of localLights) {
        scene.remove(light); if (light instanceof SpotLight) scene.remove(light.target); light.shadow.dispose();
      }
      sun.shadow.dispose(); closeupBounds.clear(); renderer.dispose(); canvas.remove();
    },
  };
}
