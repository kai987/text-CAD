import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { inflateSync } from 'node:zlib';

const bytes = await readFile(new URL('../../GLB/house_3d.glb', import.meta.url));
const jsonLength = bytes.readUInt32LE(12);
const document = JSON.parse(bytes.subarray(20, 20 + jsonLength));
const binary = bytes.subarray(28 + jsonLength);

function crc32(bytes) {
  let value = 0xffffffff;
  for (const byte of bytes) {
    value ^= byte;
    for (let i = 0; i < 8; i++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  }
  return (value ^ 0xffffffff) >>> 0;
}

test('interior and exterior PNG finishes are valid, self-contained and original procedural assets', () => {
  const source = document.asset.extras.exteriorFinishes;
  assert.match(source.source, /Original deterministic/);
  assert.deepEqual(source.sidingTileMetres, [1.82, .455]);
  assert.deepEqual(source.timberTileMetres, [.15, 2.8]);
  assert.deepEqual(document.images.map(image=>image.name).sort(),
    ['limestone','linen','oak','plaster','siding','tile','veneer','washi','wood'].map(kind=>'Original procedural '+kind));
  for (const image of document.images) {
    assert.equal(image.uri, undefined, 'no external texture URL');
    assert.equal(image.mimeType, 'image/png');
    const view = document.bufferViews[image.bufferView];
    assert.equal(view.buffer, 0);
    const png = binary.subarray(view.byteOffset, view.byteOffset + view.byteLength);
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    const compressed = [];
    let header, ended = false;
    for (let offset = 8; offset < png.length;) {
      const length = png.readUInt32BE(offset);
      const type = png.toString('ascii', offset + 4, offset + 8);
      const data = png.subarray(offset + 8, offset + 8 + length);
      assert.equal(crc32(png.subarray(offset + 4, offset + 8 + length)), png.readUInt32BE(offset + 8 + length));
      if (type === 'IHDR') header = data;
      if (type === 'IDAT') compressed.push(data);
      if (type === 'IEND') ended = true;
      offset += length + 12;
    }
    assert.ok(ended && header && compressed.length);
    assert.equal(header.readUInt32BE(0), 256);
    assert.equal(header.readUInt32BE(4), 256);
    assert.equal(header[8], 8); assert.equal(header[9], 2, 'RGB8 texture');
    assert.equal(inflateSync(Buffer.concat(compressed)).length, 256 * (1 + 256 * 3));
  }
});

test('house surfaces keep their physical materials across floors and room types', () => {
  const repeats = document.asset.extras.interiorFinishes.repeatMetres;
  for (const [name,kind] of [
    ['F1:wall_external_south','plaster'],['F1:finishes:living:tv_stone_0_0','limestone'],
    ['F1:fixture_02_kitchen:counter_stone','limestone'], ['F1:finishes:kitchen:overhead_0','veneer'],
    ['F1:furniture:ldk:sofa:seat_1','linen'], ['F1:indoor_light:dining:diffuser','washi'],
    ['F2:furniture:master:bed:blanket','linen'], ['F2:furniture:decor:bed3:lamp_shade','washi'],
    ['F2:finishes:bed2:accent_panel','plaster'],
  ]) {
    const node = document.nodes.find(n => n.name===name);
    assert.ok(node,name);
    for (const primitive of document.meshes[node.mesh].primitives) {
      const pbr=document.materials[primitive.material].pbrMetallicRoughness;
      const texture=document.textures[pbr.baseColorTexture.index];
      assert.equal(document.images[texture.source].name,'Original procedural '+kind);
      assert.ok(repeats[kind].every(value=>value>0));
      assert.equal(pbr.metallicFactor,0);
      const uv=document.accessors[primitive.attributes.TEXCOORD_0];
      assert.equal(uv.count,document.accessors[primitive.attributes.POSITION].count);
    }
  }
});

test('interior panels clear the tub hardware and the two freestanding plants', () => {
  function bounds(name) {
    const node = document.nodes.find(n => n.name===name);
    const primitive = document.meshes[node.mesh].primitives[0];
    return document.accessors[primitive.attributes.POSITION];
  }
  const panel = bounds('F1:finishes:bath:stone_panel');
  const tap = bounds('F1:fixture_09_bath:faucet_base_chrome');
  assert.ok(panel.min[1]>tap.max[1]);
  // GLB uses Y up and negative Z for north.
  const splash = bounds('F1:finishes:wash:splash');
  const batten = bounds('F1:finishes:living:tv_slats_0');
  for (const node of document.nodes) {
    if (node.name.includes('wash:foliage:leaf_')) assert.ok(bounds(node.name).min[2]>splash.max[2]);
    if (node.name.includes('living:fern:leaf_')) assert.ok(bounds(node.name).max[2]<batten.min[2]);
  }
});

test('wood and tile are mapped at the intended floor scale on both storeys', () => {
  const surfaces=document.nodes.filter(node=>node.mesh!==undefined &&
    (/^F[12]:floor_slab$|^attic:deck_finish$|^stairs:(lower|upper)_tread_|^F[12]:finishes:.*:tile$/.test(node.name)));
  assert.equal(surfaces.length,22,'two full floors, attic decking, 14 treads and five tiled rooms');
  for (const node of surfaces) for(const primitive of document.meshes[node.mesh].primitives) {
    const tile=node.name.endsWith(':tile');
    const tex=document.materials[primitive.material].pbrMetallicRoughness.baseColorTexture;
    assert.equal(document.images[document.textures[tex.index].source].name,
      'Original procedural '+(tile?'tile':'oak'),node.name);
    const pos=document.accessors[primitive.attributes.POSITION];
    const uv=document.accessors[primitive.attributes.TEXCOORD_0];
    const pv=document.bufferViews[pos.bufferView],tv=document.bufferViews[uv.bufferView];
    assert.equal(uv.count,pos.count);
    for(let i=0;i<pos.count;i++) {
      const p=(pv.byteOffset??0)+(pos.byteOffset??0)+i*(pv.byteStride??12);
      const t=(tv.byteOffset??0)+(uv.byteOffset??0)+i*(tv.byteStride??8);
      assert.ok(Math.abs(binary.readFloatLE(t)-binary.readFloatLE(p)/(tile ? .4 : 1.82))<1e-5,node.name);
      assert.ok(Math.abs(binary.readFloatLE(t+4)+binary.readFloatLE(p+8)/(tile ? .4 : 1.2))<1e-5,node.name);
    }
  }
});

test('every exterior siding/timber primitive has correctly scaled metre-space UVs', () => {
  const textured = document.nodes.filter(node => node.mesh !== undefined &&
    (node.name.includes(':cladding:') || node.name.includes(':entry_panel:') || node.name === 'F1:D01_door_swing'));
  assert.equal(textured.length, 11, '8 floor siding, 2 gables and entry door');
  for (const node of textured) for (const primitive of document.meshes[node.mesh].primitives) {
    const wood = node.name.includes(':entry_panel:') || node.name === 'F1:D01_door_swing';
    const position = document.accessors[primitive.attributes.POSITION];
    const uv = document.accessors[primitive.attributes.TEXCOORD_0];
    assert.equal(uv.componentType, 5126); assert.equal(uv.type, 'VEC2');
    assert.equal(uv.count, position.count);
    const pv = document.bufferViews[position.bufferView], tv = document.bufferViews[uv.bufferView];
    const side = node.name.split(':').at(-1);
    const width = wood ? .15 : 1.82, height = wood ? 2.8 : .455;
    for (let i = 0; i < uv.count; i++) {
      const p = (pv.byteOffset ?? 0) + (position.byteOffset ?? 0) + i * (pv.byteStride ?? 12);
      const t = (tv.byteOffset ?? 0) + (uv.byteOffset ?? 0) + i * (tv.byteStride ?? 8);
      const x = binary.readFloatLE(p), y = binary.readFloatLE(p + 4), z = binary.readFloatLE(p + 8);
      const u = binary.readFloatLE(t), v = binary.readFloatLE(t + 4);
      assert.ok(Number.isFinite(u) && Number.isFinite(v));
      assert.ok(Math.abs(u - (['west', 'east'].includes(side) ? -z : x) / width) < 1e-5, node.name);
      assert.ok(Math.abs(v - y / height) < 1e-5, node.name);
    }
    const pbr = document.materials[primitive.material].pbrMetallicRoughness;
    assert.ok(pbr.baseColorTexture);
    const texture = document.textures[pbr.baseColorTexture.index];
    const sampler = document.samplers[texture.sampler];
    assert.equal(sampler.wrapS, 10497); assert.equal(sampler.wrapT, 10497);
    assert.equal(pbr.metallicFactor, 0);
  }
});
