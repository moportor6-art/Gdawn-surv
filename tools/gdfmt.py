"""Grim Dawn .tex / .msh readers."""
import struct, io
import numpy as np
from PIL import Image


def tex_to_image(data):
    assert data[:3] == b'TEX'
    dds = bytearray(b'DDS ' + data[16:])
    h, w = struct.unpack_from('<II', dds, 12)
    fourcc = bytes(dds[84:88]); flags = struct.unpack_from('<I', dds, 80)[0]
    if fourcc in (b'DXT1',):
        top = max(1, (w + 3) // 4) * max(1, (h + 3) // 4) * 8
    elif fourcc in (b'DXT3', b'DXT5'):
        top = max(1, (w + 3) // 4) * max(1, (h + 3) // 4) * 16
    else:
        bpp = struct.unpack_from('<I', dds, 88)[0] // 8
        top = w * h * bpp
    body = dds[128:]
    # mips are stored smallest-first: largest level sits at the end
    out = dds[:128] + body[len(body) - top:]
    struct.pack_into('<I', out, 28, 1)  # mipmap count = 1
    return Image.open(io.BytesIO(bytes(out)))


ATTR_SIZE = {0: 12, 1: 12, 2: 12, 3: 12, 4: 8, 5: 16, 6: 4, 7: 4, 8: 8, 9: 4, 10: 4}


def read_msh(data):
    assert data[:3] == b'MSH'
    p = 4; ch = {}
    while p + 8 <= len(data):
        cid, sz = struct.unpack_from('<II', data, p)
        ch.setdefault(cid, data[p + 8:p + 8 + sz]); p += 8 + sz
    c = ch[4]
    nattr, stride, nv = struct.unpack_from('<III', c)
    attrs = struct.unpack_from('<%dI' % nattr, c, 12)
    vb = np.frombuffer(c, np.uint8, nv * stride, 12 + 4 * nattr).reshape(nv, stride)
    out = {}; off = 0
    for a in attrs:
        s = ATTR_SIZE[a]; raw = vb[:, off:off + s].copy()
        if a == 6: out['bones'] = raw
        elif a == 7: out['color'] = raw
        else: out[a] = raw.view(np.float32)
        off += s
    assert off == stride, (attrs, stride, off)
    c5 = ch[5]; nt, nsec = struct.unpack_from('<II', c5)
    idx = np.frombuffer(c5, np.uint16, nt * 3, 8).reshape(nt, 3)
    tex = None
    m = ch.get(7, b'')
    k = m.find(b'baseTexture')
    if k >= 0:
        l = struct.unpack_from('<I', m, k + 15)[0]
        tex = m[k + 19:k + 19 + l].decode('latin-1')
    return {'pos': out[0], 'uv': out.get(4), 'nrm': out.get(1), 'idx': idx,
            'bones': out.get('bones'), 'weights': out.get(5), 'tex': tex, 'chunks': ch}
