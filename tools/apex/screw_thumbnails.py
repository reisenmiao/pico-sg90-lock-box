"""Rebuild Bambu Studio's thumbnails and object-picking masks for the screw plates."""
import json
import struct
from xml.etree import ElementTree as ET
import zlib

import numpy as np


def _png(rgba):
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data))
    h, w, _ = rgba.shape
    header = struct.pack('>II5B', w, h, 8, 6, 0, 0, 0)
    rows = b''.join(b'\0' + row.tobytes() for row in rgba)
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header) +
            chunk(b'IDAT', zlib.compress(rows, 9)) + chunk(b'IEND', b''))


def _fragments(tri):
    """Sample pixel centres inside each visible projected triangle."""
    lo = np.ceil(tri[:, :, :2].min(axis=1)-.5).astype(int)
    hi = np.floor(tri[:, :, :2].max(axis=1)-.5).astype(int)
    width, height = (hi-lo+1).T
    count = width*height
    face = np.repeat(np.arange(len(tri)), count)
    j = np.arange(len(face)) - (count.cumsum()-count)[face]
    x = lo[face, 0] + j % width[face]
    y = lo[face, 1] + j // width[face]
    a, b, c = tri.transpose(1, 2, 0)
    u, v = b-a, c-a
    dx, dy = x+.5-a[0, face], y+.5-a[1, face]
    det = (u[0]*v[1]-u[1]*v[0])[face]
    s = (dx*v[1, face]-dy*v[0, face])/det
    t = (dy*u[0, face]-dx*u[1, face])/det
    inside = (s >= -1e-8) & (t >= -1e-8) & (s+t <= 1+1e-8)
    depth = a[2, face]+s*u[2, face]+t*v[2, face]
    return x[inside], y[inside], depth[inside], face[inside]


def _render(objects, scale, color, top=False):
    # Bambu's overhead and selection views span the 256 mm bed. Plate
    # thumbnails use an inclined camera and a different zoom for each plate.
    h = np.sqrt(.5)
    camera = np.diag([1, -1, 1]) if top else np.array([[h,h,0],[.5,-.5,-h],[.5,-.5,h]])
    center = [128, 128, max(mesh[:, :, 2].max() for _, mesh in objects)/2]
    zbuf = np.full((512, 512), -np.inf)
    lit = np.zeros((512, 512, 4), dtype=np.uint8)
    flat = np.zeros_like(lit)
    for ident, mesh in objects:
        normal = np.cross(mesh[:, 1]-mesh[:, 0], mesh[:, 2]-mesh[:, 0])
        visible = normal @ camera[2] > 1e-10
        # Match the slicer's half-open raster rule for edges exactly on
        # pixel centres, notably the 5.5 mm flats at 2 pixels/mm.
        screen = (mesh[visible]-center) @ camera.T * scale + [256-1e-5, 256+1e-5, 0]
        x, y, z, face = _fragments(screen)
        assert x.min() >= 0 and y.min() >= 0 and x.max() < 512 and y.max() < 512
        np.maximum.at(zbuf, (y,x), z)
        keep = zbuf[y,x] == z
        x, y = x[keep], y[keep]
        n = normal[visible][face[keep]]
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        light = .51 + .4*np.maximum(0, n @ [-.27,-.32,.91])
        lit[y,x,:3] = np.rint(light[:,None]*color)
        lit[y,x,3] = 255
        # The pick PNG encodes the Bambu instance ID in little-endian RGB.
        flat[y,x,:3] = list(ident.to_bytes(3, 'little')) if top else color
        flat[y,x,3] = 255
    return lit, flat


def thumbnails(src, tris):
    """Use original plate XY placements, unaltered nuts and new bed-up screw meshes."""
    settings = ET.fromstring(src.read('Metadata/model_settings.config'))
    filament = json.loads(src.read('Metadata/project_settings.config'))['filament_colour'][0]
    color = np.array(list(bytes.fromhex(filament.lstrip('#'))))
    nut = ET.fromstring(src.read('3D/Objects/object_2.model')).find('.//{*}mesh')
    verts = np.array([[float(v.get(k)) for k in 'xyz'] for v in nut.find('{*}vertices')])
    verts[:, 2] -= verts[:, 2].min()
    ids = [[int(f.get(k)) for k in ('v1','v2','v3')] for f in nut.find('{*}triangles')]
    meshes = {'07b': tris[16], '07c': tris[45], '08': verts[ids]}
    parts = {}
    for obj in settings.findall('object'):
        values = {m.get('key'): m.get('value') for m in obj.findall('part/metadata')}
        mesh = meshes[values['source_file'].split('-')[0]]
        transform = np.fromstring(values['matrix'], sep=' ').reshape(4,4)
        assert np.allclose(transform[:3,:3], np.eye(3))
        parts[obj.get('id')] = mesh+[transform[0,3], transform[1,3], 0]
    result = {}
    for i, plate in enumerate(settings.findall('plate'), start=1):
        objects = []
        for instance in plate.findall('model_instance'):
            values = {m.get('key'): m.get('value') for m in instance.findall('metadata')}
            objects.append((int(values['identify_id']), parts[values['object_id']]))
        lit, flat = _render(objects, {1:11.66, 2:2.5}[i], color)
        top, pick = _render(objects, 2, color, top=True)
        # Average only foreground colours when downsampling transparent edges.
        small = lit.reshape(128,4,128,4,4).mean(axis=(1,3))
        small[:,:,:3] *= 255/np.maximum(small[:,:,3:], 1)
        result[f'Metadata/plate_{i}.png'] = _png(lit)
        result[f'Metadata/plate_{i}_small.png'] = _png(np.rint(small).astype(np.uint8))
        result[f'Metadata/plate_no_light_{i}.png'] = _png(flat)
        result[f'Metadata/top_{i}.png'] = _png(top)
        result[f'Metadata/pick_{i}.png'] = _png(pick)
    return result
