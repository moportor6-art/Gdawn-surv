import sys, numpy as np
sys.path.insert(0, '/home/claude/tools')
import gdrender as G
from gdfmt import tex_to_image
from anm import read_anm
from assets import Assets

A = Assets()
_tex = {}


def tex(p):
    if p not in _tex: _tex[p] = tex_to_image(A.get(p))
    return _tex[p]


class Character:
    """meshes: skinned mesh game paths (first one supplies the skeleton).
    attach: list of (mesh path, bone name, 4x4 offset or None)."""
    def __init__(self, meshes, attach=(), tint=(1, 1, 1)):
        self.meshes = [G.Mesh(A.get(m)) for m in meshes]
        self.sk = G.Skeleton(self.meshes[0])
        self.attach = [(G.Mesh(A.get(m)), b, off if off is not None else np.eye(4)) for m, b, off in attach]
        self.tint = tint

    def parts(self, anim, f):
        S = self.sk.pose(anim, f) if anim else [np.eye(4)] * len(self.sk.names)
        W = self.sk.last_world if anim else self.sk.bw
        out = []
        for m in self.meshes:
            pos, nrm = G.skin(m, self.sk.names, S)
            out += self._sections(m, pos, nrm)
        for m, bone, off in self.attach:
            M = W[self.sk.names.index(bone)] @ off
            P = np.c_[m.pos, np.ones(len(m.pos))] @ M.T
            n = m.nrm @ M[:3, :3].T
            out += self._sections(m, P[:, :3], n)
        return out

    def _sections(self, m, pos, nrm):
        o = []
        for (mat, st, cnt, sv, pal) in m.sections:
            if mat >= len(m.mats): continue
            t = m.mats[mat][1].get('baseTexture')
            if not t: continue
            try: img = tex(t)
            except KeyError: continue
            o.append((pos, nrm, m.uv, m.idx[st:st + cnt], img, self.tint))
        return o

    def anim(self, path):
        a, nf, fps, _ = read_anm(A.get(path))
        return a, nf, fps
