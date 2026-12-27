// Optional regeneration. Input is dist/profiles/generic-hand/right.glb from
// @webxr-input-profiles/assets 1.0.20. See public/licenses/webxr-hand.txt.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const bytes = await readFile(process.argv[2]);
if (
  createHash('sha256').update(bytes).digest('hex') !==
  '291790c14f7f88a7f9bd35330c47392ed8e8d395ae6728f4bb7089f1bc1f2b96'
)
  throw new Error('Expected the original generic right hand');
const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
const { geometry, skeleton } = scene.getObjectByName('r_handMeshNode');
const { position, skinIndex, skinWeight } = geometry.attributes;
const wrist = skeleton.bones[0].position;
const point = (x, y, z) => [x - wrist.x, wrist.y - y, wrist.z - z].map((n) => Math.round(n * 10000) / 10);
const joints = skeleton.bones.map((b) => point(...b.position.toArray()));

// Weld duplicate vertices on UV seams. Subdivide once with Loop weights,
// interpolating all joint influences along with the skin.
const vertices = [],
  index = [],
  welded = new Map();
for (let i = 0; i < position.count; i++) {
  const p = point(position.getX(i), position.getY(i), position.getZ(i));
  if (!welded.has(p.join())) {
    welded.set(p.join(), vertices.length);
    const v = p.concat(Array(joints.length).fill(0));
    for (let k = 0; k < 4; k++) v[3 + skinIndex.getComponent(i, k)] += skinWeight.getComponent(i, k);
    vertices.push(v);
  }
  index.push(welded.get(p.join()));
}
const faces = [],
  edges = new Map();
const neighbors = vertices.map(() => new Set());
const edge = (i, j, k) => {
  const id = Math.min(i, j) * vertices.length + Math.max(i, j);
  if (!edges.has(id)) edges.set(id, { i, j, index: vertices.length + edges.size, opposite: [] });
  neighbors[i].add(j);
  neighbors[j].add(i);
  const e = edges.get(id);
  e.opposite.push(k);
  return e.index;
};
for (let f = 0; f < geometry.index.count; f += 3) {
  const [a, b, c] = [0, 1, 2].map((k) => index[geometry.index.getX(f + k)]);
  const ab = edge(a, b, c),
    bc = edge(b, c, a),
    ca = edge(c, a, b);
  faces.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca);
}
const blend = (terms) => vertices[0].map((_, k) => terms.reduce((n, [i, w]) => n + vertices[i][k] * w, 0));
const smooth = neighbors.map((adj, i) => {
  const w = adj.size === 3 ? 3 / 16 : 3 / (8 * adj.size);
  return blend([[i, 1 - adj.size * w], ...Array.from(adj, (j) => [j, w])]);
});
for (const { i, j, opposite } of edges.values()) {
  smooth.push(
    blend(
      opposite.length === 2
        ? [[i, 0.375], [j, 0.375], ...opposite.map((k) => [k, 0.125])]
        : [
            [i, 0.5],
            [j, 0.5],
          ],
    ),
  );
}
const data = {
  license: 'MIT © 2019 Amazon · public/licenses/webxr-hand.txt',
  joints,
  faces,
  points: [],
  bones: [],
  weights: [],
};
for (const v of smooth) {
  data.points.push(...v.slice(0, 3).map((x) => Math.round(x * 10)));
  const ids = joints
    .map((_, i) => i)
    .sort((a, b) => v[3 + b] - v[3 + a])
    .slice(0, 4);
  const total = ids.reduce((sum, i) => sum + v[3 + i], 0);
  data.bones.push(...ids);
  data.weights.push(...ids.map((i) => Math.round((v[3 + i] * 255) / total)));
}
await writeFile(new URL('../src/temple-hand.json', import.meta.url), JSON.stringify(data) + '\n');
