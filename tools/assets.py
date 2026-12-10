"""Unified access to Grim Dawn archives by game path (e.g. 'Creatures/pc/hero02.tex')."""
import os
from gdarc import read_arc, get_data

ARCS = {
    'creatures': '/home/claude/gd_raw/grim recursos/Creatures.arc',
    'items': '/home/claude/gd_items/Items.arc',
    'levelart': '/home/claude/gd_raw/grim recursos/Level Art.arc',
    'level art': '/home/claude/gd_raw/grim recursos/Level Art.arc',
    'terraintextures': '/home/claude/gd_raw/grim recursos/Terrain Textures.arc',
    'terrain textures': '/home/claude/gd_raw/grim recursos/Terrain Textures.arc',
    'fx': '/home/claude/gd_res2/FX.arc',
    'ui': '/home/claude/gd_res2/UI.arc',
}


class Assets:
    def __init__(self):
        self.open = {}

    def _arc(self, key):
        path = ARCS[key]
        if path not in self.open:
            f, parts, entries = read_arc(path)
            self.open[path] = (f, parts, {e[0].lower().replace('\\', '/'): e for e in entries})
        return self.open[path]

    def get(self, gamepath):
        gp = gamepath.replace('\\', '/').lower().lstrip('/')
        root, rest = gp.split('/', 1)
        f, parts, idx = self._arc(root)
        e = idx.get(rest)
        if e is None: raise KeyError(gamepath)
        return get_data(f, parts, e)

    def list(self, root, prefix=''):
        f, parts, idx = self._arc(root)
        return [k for k in idx if k.startswith(prefix)]
