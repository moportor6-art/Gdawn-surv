"""Headless renderer: Grim Dawn skinned .msh + .anm -> sprite frames."""
import struct, os, math
import numpy as np, moderngl
from PIL import Image
from gdfmt import tex_to_image
from anm import read_anm


# ---------------- mesh ----------------
ATTR_SIZE = {0: 12, 1: 12, 2: 12, 3: 12, 4: 8, 5: 16, 6: 4, 7: 4, 8: 8, 9: 4, 10: 4, 11: 4, 12: 8}


def chunks(d):
    p = 4; ch = {}
    while p + 8 <= len(d):
        cid, sz = struct.unpack_from('<II', d, p)
        ch.setdefault(cid, d[p + 8:p + 8 + sz]); p += 8 + sz
    return ch


def parse_materials(m):
    if not m: return []
    n = struct.unpack_from('<I', m)[0]; p = 4; mats = []
    for _ in range(n):
        l = struct.unpack_from('<I', m, p)[0]; shader = m[p + 4:p + 4 + l].decode('latin-1'); p += 4 + l
        npar = struct.unpack_from('<I', m, p)[0]; p += 4; par = {}
        for _ in range(npar):
            l = struct.unpack_from('<I', m, p)[0]; nm = m[p + 4:p + 4 + l].decode('latin-1'); p += 4 + l
            t = struct.unpack_from('<I', m, p)[0]; p += 4
            if t == 7:
                l = struct.unpack_from('<I', m, p)[0]; par[nm] = m[p + 4:p + 4 + l].decode('latin-1'); p += 4 + l
            else:
                sz = {9: 12, 10: 4, 8: 8, 11: 16, 6: 4, 0: 4, 1: 4, 2: 4}.get(t, 4)
                par[nm] = struct.unpack_from('<%df' % (sz // 4), m, p); p += sz
        mats.append((shader, par))
    return mats


def read_bones(c):
    n = struct.unpack_from('<I', c)[0]; B = []
    for i in range(n):
        o = 4 + i * 88
        name = c[o:o + 32].split(b'\0')[0].decode('latin-1')
        fc, nc = struct.unpack_from('<ii', c, o + 32)
        M = np.array(struct.unpack_from('<12f', c, o + 40), np.float64)
        B.append((name, fc, nc, M))
    parent = [-1] * n
    for i, (nm, fc, nc, M) in enumerate(B):
        for k in range(fc, fc + nc):
            if k < n: parent[k] = i
    return B, parent


def bind_local(M):
    X = np.eye(4); X[:3, :3] = M[:9].reshape(3, 3).T; X[:3, 3] = M[9:12]; return X


def quat_mat(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


class Mesh:
    def __init__(self, data):
        ch = chunks(data); self.ch = ch
        c = ch[4]
        nattr, stride, nv = struct.unpack_from('<III', c)
        attrs = struct.unpack_from('<%dI' % nattr, c, 12)
        vb = np.frombuffer(c, np.uint8, nv * stride, 12 + 4 * nattr).reshape(nv, stride)
        off = 0; self.v = {}
        for a in attrs:
            s = ATTR_SIZE[a]; raw = vb[:, off:off + s].copy(); off += s
            self.v[a] = raw if a in (6, 7) else raw.view(np.float32)
        c5 = ch[5]; nt, nsec = struct.unpack_from('<II', c5)
        self.idx = np.frombuffer(c5, np.uint16, nt * 3, 8).reshape(nt, 3).astype(np.int64)
        p = 8 + nt * 6; self.sections = []
        for _ in range(nsec):
            mat, st, cnt, sv = struct.unpack_from('<4I', c5, p); p += 16 + 24
            nb = struct.unpack_from('<I', c5, p)[0]; p += 4
            pal = list(struct.unpack_from('<%dI' % nb, c5, p)); p += 4 * nb
            self.sections.append((mat, st, cnt, sv, pal))
        self.mats = parse_materials(ch.get(7, b''))
        self.bones, self.parent = read_bones(ch[6]) if 6 in ch else ([], [])
        self.names = [b[0] for b in self.bones]
        self.pos = self.v[0].astype(np.float64)
        self.uv = self.v.get(4)
        self.nrm = self.v.get(1, np.zeros_like(self.v[0])).astype(np.float64)
        self.bi = self.v.get(6); self.bw = self.v.get(5)
        # per-vertex global bone indices
        if self.bi is not None and self.sections:
            g = np.zeros((nv, 4), np.int64)
            for (mat, st, cnt, sv, pal) in self.sections:
                vs = np.unique(self.idx[st:st + cnt])
                loc = self.bi[vs].astype(np.int64)
                palarr = np.array(pal + [0], np.int64)
                loc = np.where(loc < len(pal), loc, len(pal))
                g[vs] = palarr[loc]
            self.gbi = g


# ---------------- skeleton / animation ----------------
class Skeleton:
    def __init__(self, mesh):
        self.names = mesh.names; self.parent = mesh.parent
        self.bl = [bind_local(b[3]) for b in mesh.bones]
        self.bw = self.world(self.bl)
        self.inv = [np.linalg.inv(w) for w in self.bw]

    def world(self, locs):
        W = [None] * len(locs)
        for i, L in enumerate(locs):
            W[i] = L if self.parent[i] < 0 else W[self.parent[i]] @ L
        return W

    def pose(self, anim, f):
        """GD anim: rotation = bindR * conj(q); translation = bindT + delta. Root motion (Target_CTRL) stripped."""
        locs = []
        for i, nm in enumerate(self.names):
            a = anim.get(nm)
            if a is None: locs.append(self.bl[i]); continue
            fr = a[min(f, len(a) - 1)]
            q = np.array(fr[3:7], np.float64); q[:3] *= -1
            L = np.eye(4); L[:3, :3] = self.bl[i][:3, :3] @ quat_mat(q)
            L[:3, 3] = self.bl[i][:3, 3] + (0 if self.parent[i] < 0 else fr[0:3])
            locs.append(L)
        W = self.world(locs)
        self.last_world = W
        return [W[i] @ self.inv[i] for i in range(len(W))]


def skin(mesh, sk_names, skinmats):
    """skinmats indexed by skeleton bone; mesh bones mapped by name."""
    name2i = {n: i for i, n in enumerate(sk_names)}
    remap = np.array([name2i.get(n, 0) for n in mesh.names] or [0])
    M = np.stack(skinmats)  # (B,4,4)
    gb = remap[mesh.gbi]  # (nv,4)
    w = mesh.bw.astype(np.float64)
    w = w / np.maximum(w.sum(1, keepdims=True), 1e-6)
    P = np.c_[mesh.pos, np.ones(len(mesh.pos))]
    out = np.zeros((len(P), 3)); outn = np.zeros((len(P), 3))
    for k in range(4):
        Mk = M[gb[:, k]]
        out += w[:, k:k + 1] * np.einsum('nij,nj->ni', Mk, P)[:, :3]
        outn += w[:, k:k + 1] * np.einsum('nij,nj->ni', Mk[:, :3, :3], mesh.nrm)
    return out, outn


# ---------------- GL ----------------
VS = """#version 330
uniform mat4 mvp; uniform mat3 rot;
in vec3 in_pos; in vec3 in_nrm; in vec2 in_uv;
out vec3 n; out vec2 uv;
void main(){ gl_Position = mvp*vec4(in_pos,1.0); n = rot*in_nrm; uv = in_uv; }"""
FS = """#version 330
uniform sampler2D tex; uniform vec3 tint;
in vec3 n; in vec2 uv; out vec4 o;
void main(){ vec4 c = texture(tex, uv); if(c.a < 0.35) discard;
  vec3 N = normalize(n); vec3 L = normalize(vec3(-0.45,0.8,0.55));
  float d = max(dot(N,L),0.0); float rim = pow(1.0-max(N.z,0.0),3.0)*0.25;
  vec3 col = c.rgb*tint*(0.62+1.0*d) + rim*vec3(0.9,0.8,0.6);
  o = vec4(col,1.0); }"""


class Renderer:
    def __init__(self, size=256):
        self.ctx = moderngl.create_standalone_context(backend='egl')
        self.prog = self.ctx.program(vertex_shader=VS, fragment_shader=FS)
        self.size = size
        self.fbo = self.ctx.framebuffer(self.ctx.renderbuffer((size, size), 4, samples=4),
                                        self.ctx.depth_renderbuffer((size, size), samples=4))
        self.fbo2 = self.ctx.simple_framebuffer((size, size), components=4)
        self.texcache = {}
        self.ctx.enable(moderngl.DEPTH_TEST)

    def texture(self, img):
        key = id(img)
        if key not in self.texcache:
            im = img.convert('RGBA').transpose(Image.FLIP_TOP_BOTTOM)
            t = self.ctx.texture(im.size, 4, im.tobytes()); t.build_mipmaps()
            t.filter = (moderngl.LINEAR_MIPMAP_LINEAR, moderngl.LINEAR)
            self.texcache[key] = t
        return self.texcache[key]

    def render(self, parts, yaw, pitch=48.0, scale=1.0, center=(0, 1.2, 0)):
        """parts: list of (positions, normals, uv, idx, PIL image, tint)"""
        cy, sy = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
        cp, sp = math.cos(math.radians(pitch)), math.sin(math.radians(pitch))
        Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
        Rx = np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]])
        R = Rx @ Ry
        V = np.eye(4); V[:3, :3] = R; V[:3, 3] = -R @ np.array(center)
        s = scale; P = np.diag([s, s, -0.1, 1.0])
        mvp = (P @ V).astype('f4')
        self.fbo.use(); self.fbo.clear(0, 0, 0, 0)
        self.prog['mvp'].write(mvp.T.tobytes()); self.prog['rot'].write(R.astype('f4').T.tobytes())
        for (pos, nrm, uv, idx, img, tint) in parts:
            data = np.c_[pos, nrm, uv].astype('f4')
            vbo = self.ctx.buffer(data.tobytes()); ibo = self.ctx.buffer(idx.astype('i4').tobytes())
            vao = self.ctx.vertex_array(self.prog, [(vbo, '3f 3f 2f', 'in_pos', 'in_nrm', 'in_uv')], ibo)
            self.texture(img).use(0); self.prog['tex'] = 0; self.prog['tint'] = tint
            vao.render(); vao.release(); vbo.release(); ibo.release()
        self.ctx.copy_framebuffer(self.fbo2, self.fbo)
        im = Image.frombytes('RGBA', (self.size, self.size), self.fbo2.read(components=4))
        return im.transpose(Image.FLIP_TOP_BOTTOM)
