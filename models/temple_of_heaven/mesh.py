"""Small indexed-mesh builder for rotational architecture. Metres, +Y up, +Z south."""

import json
import struct
from collections import defaultdict
from math import cos, pi, sin
from pathlib import Path

import numpy as np

TAU = 2 * pi
UP = np.array((0.0, 1.0, 0.0))


def xyz(a, r, y):
    return np.array([sin(a) * r, y, cos(a) * r])


def rotation(a):
    return np.array([[cos(a), 0, sin(a)], [0, 1, 0], [-sin(a), 0, cos(a)]])


def unit(v):
    return v / np.maximum(1e-12, np.linalg.norm(v, axis=-1, keepdims=True))


def tangents(pos, normals, uv, indices):
    """Use the same tangent frame for the stone relief in every GLB reader."""
    tri = indices.reshape(-1, 3)
    edges = pos[tri[:, 1:]] - pos[tri[:, :1]]
    st = uv[tri[:, 1:]] - uv[tri[:, :1]]
    det = st[:, 0, 0] * st[:, 1, 1] - st[:, 0, 1] * st[:, 1, 0]
    inv = np.divide(
        1.0, det, out=np.zeros_like(det, dtype=float), where=np.abs(det) > 1e-10
    )[:, None]
    du = (edges[:, 0] * st[:, 1, 1:] - edges[:, 1] * st[:, 0, 1:]) * inv
    dv = (edges[:, 1] * st[:, 0, :1] - edges[:, 0] * st[:, 1, :1]) * inv
    tangent = np.zeros_like(pos)
    bitangent = np.zeros_like(pos)
    for corner in tri.T:
        np.add.at(tangent, corner, du)
        np.add.at(bitangent, corner, dv)
    t = unit(tangent - normals * np.sum(tangent * normals, axis=1, keepdims=True))
    assert np.allclose(np.linalg.norm(t, axis=1), 1)
    flip = np.sum(np.cross(normals, t) * bitangent, axis=1) < 0
    return np.column_stack((t, np.where(flip, -1.0, 1.0)))


def linear(hex_color):
    c = np.array(list(bytes.fromhex(hex_color))) / 255
    return np.where(c < 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).tolist()


# Counterclockwise when seen from outside. Duplicate each corner per face for
# sharp edges and individual UV charts on painted beams.
CUBE = (
    np.array(
        [
            [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]],
            [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]],
            [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]],
            [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]],
            [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]],
            [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]],
        ],
        dtype=float,
    ).reshape(-1, 3)
    * 0.5
)
NORMALS = np.repeat(
    np.array([[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]]),
    4,
    axis=0,
)
UV = np.tile([[0, 1], [1, 1], [1, 0], [0, 0]], (6, 1))
FACES = (np.arange(6)[:, None] * 4 + [0, 1, 2, 0, 2, 3]).ravel()


class Part:
    def __init__(self):
        self.data = defaultdict(list)

    def add(self, mat, pos, normals, uv, faces, ao=1.0):
        pos = np.asarray(pos).reshape(-1, 3)
        tint = np.broadcast_to(np.asarray(ao).reshape(-1, 1), (len(pos), 3))
        self.data[mat].append(
            (pos, normals.reshape(-1, 3), uv.reshape(-1, 2), faces.ravel(), tint)
        )

    def box(self, mat, center, size, angle=0.0, *, basis=None, ao=1.0, repeat=(1, 1)):
        matrix = (rotation(angle) if basis is None else basis).T
        self.add(
            mat,
            (CUBE * size) @ matrix + center,
            NORMALS @ matrix,
            UV * repeat,
            FACES,
            ao,
        )

    def beam(self, mat, a, b, width, depth, up=UP, ao=1.0):
        d = np.subtract(b, a)
        x = unit(d)
        z = unit(np.cross(x, up))
        y = np.cross(z, x)
        self.box(
            mat,
            np.add(a, b) / 2,
            (np.linalg.norm(d), width, depth),
            basis=np.stack([x, y, z], axis=1),
            ao=ao,
        )

    def grid(self, mat, pos, uv=None, ao=1.0, wrap=False):
        rows, cols, _ = pos.shape
        di, dj = np.gradient(pos, axis=(0, 1))
        if wrap:
            dj[:, 0] = dj[:, -1] = pos[:, 1] - pos[:, -2]
        normals = unit(np.cross(dj, di))
        if uv is None:
            uv = np.stack(
                np.meshgrid(np.linspace(0, 1, cols), np.linspace(1, 0, rows)), axis=-1
            )
        k = np.arange(cols * rows).reshape(rows, cols)[:-1, :-1].reshape(-1, 1)
        self.add(mat, pos, normals, uv, k + [0, 1, cols + 1, 0, cols + 1, cols], ao)

    def turn(
        self,
        mat,
        profile,
        n=48,
        center=(0, 0, 0),
        *,
        start=0.0,
        end=TAU,
        repeat=1,
        ao=1.0,
        paving=False,
        vertical_pitch=None,
    ):
        """Turn a list of (radius, height) samples about a vertical axis."""
        r, h = np.asarray(profile).T[:, :, None]
        a = np.linspace(start, end, n + 1)
        pos = np.stack(np.broadcast_arrays(r * np.sin(a), h, r * np.cos(a)), axis=-1)
        if paving:
            uv = pos[:, :, [0, 2]] / 4
        else:
            uv = np.stack(
                np.meshgrid(np.linspace(0, repeat, n + 1), np.linspace(1, 0, len(r))),
                axis=-1,
            )
            if vertical_pitch:
                uv[:, :, 1] = (h[-1] - h) / vertical_pitch
        shade = np.broadcast_to(np.asarray(ao).reshape(-1, 1), pos.shape[:2])
        self.grid(mat, pos + center, uv, shade, wrap=abs(end - start - TAU) < 1e-6)

    def band(self, mat, r, bottom, top, n=180, **kw):
        self.turn(mat, [(r, bottom), (r, top)], n, **kw)

    def disk(self, mat, r, y, inner=0.001, n=240, **kw):
        self.turn(mat, [(r, y), (inner, y)], n, **kw)

    def mould(self, mat, r, y, thick, n=240, **kw):
        self.turn(
            mat,
            [(r + thick * cos(t), y + thick * sin(t)) for t in np.linspace(-pi, pi, 9)],
            n,
            **kw,
        )


class GLB:
    """Each repeated sector shares its mesh even in plain glTF 2.0 readers."""

    def __init__(self, extras):
        self.doc = {
            "asset": {
                "version": "2.0",
                "generator": "text-CAD / Qinian Hall",
                "extras": extras,
            },
            "scene": 0,
            "scenes": [{"name": "Temple of Heaven", "nodes": []}],
            "nodes": [],
            "meshes": [],
            "accessors": [],
            "bufferViews": [],
            "materials": [],
            "images": [],
            "textures": [],
            "samplers": [
                {"minFilter": 9987, "magFilter": 9729, "wrapS": 10497, "wrapT": 10497}
            ],
        }
        self.bin = bytearray()
        self.mats = {}
        self.groups = {}

    def put(self, key, value):
        self.doc[key].append(value)
        return len(self.doc[key]) - 1

    def view(self, data):
        offset = len(self.bin)
        self.bin.extend(data)
        self.bin.extend(b"\0" * (-len(self.bin) % 4))
        return self.put(
            "bufferViews", {"buffer": 0, "byteOffset": offset, "byteLength": len(data)}
        )

    def texture(self, name, img, png=False):
        import io

        stream = io.BytesIO()
        # Preserve mipmapping on readers that require powers of two.
        from PIL import Image

        size = tuple(1 << (s - 1).bit_length() for s in img.size)
        if size != img.size:
            img = img.resize(size, Image.Resampling.LANCZOS)
        img.save(
            stream,
            format="PNG" if png else "JPEG",
            quality=95,
            subsampling=0,
            optimize=True,
        )
        ref = self.put(
            "images",
            {
                "name": name,
                "bufferView": self.view(stream.getvalue()),
                "mimeType": "image/png" if png else "image/jpeg",
            },
        )
        return {"index": self.put("textures", {"sampler": 0, "source": ref})}

    def material(
        self, name, color="ffffff", rough=0.7, metal=0.0, image=None, normal=None
    ):
        pbr = {
            "baseColorFactor": linear(color) + [1.0],
            "metallicFactor": metal,
            "roughnessFactor": rough,
        }
        mat = {"name": name, "pbrMetallicRoughness": pbr, "doubleSided": True}
        if image is not None:
            pbr["baseColorTexture"] = self.texture(name, image)
        if normal is not None:
            mat["normalTexture"] = self.texture(name + " relief", normal)
        self.mats[name] = self.put("materials", mat)

    def accessor(self, a, kind, ctype=5126, bounds=False):
        a = np.ascontiguousarray(
            a, dtype={5126: "<f4", 5125: "<u4", 5123: "<u2", 5121: "u1"}[ctype]
        )
        entry = {
            "bufferView": self.view(a.tobytes()),
            "type": kind,
            "count": len(a),
            "componentType": ctype,
        }
        self.doc["bufferViews"][entry["bufferView"]]["target"] = (
            34963 if kind == "SCALAR" else 34962
        )
        if bounds:
            entry.update(min=a.min(axis=0).tolist(), max=a.max(axis=0).tolist())
        if ctype == 5121:
            entry["normalized"] = True
        return self.put("accessors", entry)

    def attach(self, group, name, part, count=1, offset=0.0, *, first_sector=0):
        """Share one mesh around a ring, allowing a separate south entrance."""
        if not 0 <= first_sector < count:
            raise ValueError("First sector must lie in the ring")
        prim = []
        for mat, items in part.data.items():
            positions, normals, uv, indices, tints = zip(*items)
            pos = np.concatenate(positions)
            norm = np.concatenate(normals)
            assert np.all(np.isfinite(pos)) and np.allclose(
                np.linalg.norm(norm, axis=1), 1
            ), (name, mat)
            start = np.cumsum([0] + [len(p) for p in positions[:-1]])
            idx = np.concatenate([i + j for i, j in zip(indices, start)])
            assert idx.max() < len(pos)
            attrs = {
                "POSITION": self.accessor(pos, "VEC3", bounds=True),
                "NORMAL": self.accessor(norm, "VEC3"),
            }
            material = self.mats[mat]
            if (
                "baseColorTexture"
                in self.doc["materials"][material]["pbrMetallicRoughness"]
            ):
                texcoords = np.concatenate(uv)
                attrs["TEXCOORD_0"] = self.accessor(texcoords, "VEC2")
                if "normalTexture" in self.doc["materials"][material]:
                    attrs["TANGENT"] = self.accessor(
                        tangents(pos, norm, texcoords, idx), "VEC4"
                    )
            ao = np.concatenate(tints)
            if ao.min() < 0.999:
                attrs["COLOR_0"] = self.accessor(
                    np.column_stack((np.round(ao * 255), np.full(len(ao), 255))),
                    "VEC4",
                    5121,
                )
            prim.append(
                {
                    "attributes": attrs,
                    "indices": self.accessor(
                        idx, "SCALAR", 5125 if len(pos) > 65535 else 5123
                    ),
                    "material": material,
                }
            )
        mesh = self.put("meshes", {"name": name, "primitives": prim})
        if group not in self.groups:
            self.groups[group] = self.put("nodes", {"name": group, "children": []})
            self.doc["scenes"][0]["nodes"].append(self.groups[group])
        for i in range(first_sector, count):
            a = offset + i * TAU / count
            node = {
                "name": name + (f"_{i + 1:02d}" if count > 1 else ""),
                "mesh": mesh,
                "rotation": [0, sin(a / 2), 0, cos(a / 2)],
            }
            self.doc["nodes"][self.groups[group]]["children"].append(
                self.put("nodes", node)
            )

    def save(self, path):
        self.doc["buffers"] = [{"byteLength": len(self.bin)}]
        header = json.dumps(
            self.doc, separators=(",", ":"), ensure_ascii=False, allow_nan=False
        ).encode()
        header += b" " * (-len(header) % 4)
        data = struct.pack(
            "<4sIII4s",
            b"glTF",
            2,
            28 + len(header) + len(self.bin),
            len(header),
            b"JSON",
        )
        path = Path(path)
        path.write_bytes(
            data + header + struct.pack("<I4s", len(self.bin), b"BIN\0") + self.bin
        )
        print(path, path.stat().st_size, "bytes,", len(self.doc["nodes"]), "nodes")
