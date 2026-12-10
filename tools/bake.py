"""Bake Grim Dawn characters into 8-direction sprite sheets (WebP) + JSON manifest.
Usage: python3 bake.py OUTDIR [character ...]
"""
import sys, os, json, math
import numpy as np
sys.path.insert(0, '/home/claude/tools')
from character import Character, G, A, tex
from PIL import Image

PITCH = 50.0
PPU = 40.0          # final pixels per world unit (hero ~100 px tall)
SS = 2              # supersampling
RSIZE = 640         # render canvas
MAXF = 12           # max frames per animation

C = 'creatures/'
CHARS = {
    'hero_soldier': dict(
        meshes=[C + 'pc/hero_00_body.msh', C + 'pc/hero_00.msh'],
        attach=[('items/gearweapons/swords1h/sword1h_003a.msh', 'Bip01 R Weapon'),
                ('items/gearweapons/shields/shield_001a_01.msh', 'Bip01 L Weapon')],
        scale=1.0,
        anims={'idle': C + 'pc/anm/hero01_sword1h_idlecombat.anm',
               'run': C + 'pc/anm/hero01_sword1h_run.anm',
               'attack': C + 'pc/anm/hero01_sword1h_attack_a01.anm',
               'hit': C + 'pc/anm/hero01_sword1h_gethit_a01.anm',
               'death': C + 'pc/anm/hero01_death_a.anm'}),
    'zombie': dict(
        meshes=[C + 'enemies/zombie/zombie01.msh'], scale=0.95,
        anims={'idle': C + 'enemies/zombie/anm/zombie01_unarmed_idle_a01.anm',
               'run': C + 'enemies/zombie/anm/zombie01_unarmed_walk_a01.anm',
               'attack': C + 'enemies/zombie/anm/zombie01_unarmed_attack_a01.anm',
               'hit': C + 'enemies/zombie/anm/zombie01_unarmed_takehit_a01.anm',
               'death': C + 'enemies/zombie/anm/zombie01_unarmed_death_a01.anm'}),
    'skeleton': dict(
        meshes=[C + 'enemies/skeleton/skeleton_basedefault_01a.msh'], scale=0.95,
        anims={'idle': C + 'enemies/skeleton/anm/skeleton_01a_idle.anm',
               'run': C + 'enemies/skeleton/anm/skeleton_01a_run.anm',
               'attack': C + 'enemies/skeleton/anm/skeleton_01a_attack_a.anm',
               'hit': C + 'enemies/skeleton/anm/skeleton_01a_takehit.anm',
               'death': C + 'enemies/skeleton/anm/skeleton_01a_death.anm'}),
    'bonerat': dict(
        meshes=[C + 'enemies/rat/bonerat01a.msh'], scale=0.42,
        anims={'idle': C + 'enemies/rat/anm/bonerat01a_idle_a01.anm',
               'run': C + 'enemies/rat/anm/bonerat01a_run_a01.anm',
               'attack': C + 'enemies/rat/anm/bonerat01a_attack_a01.anm',
               'hit': C + 'enemies/rat/anm/bonerat01a_takehit_a01.anm',
               'death': C + 'enemies/rat/anm/bonerat01a_death_a01.anm'}),
    'rifthound': dict(
        meshes=[C + 'enemies/rifthound/rifthound01a.msh'], scale=0.5,
        anims={'idle': C + 'enemies/rifthound/anm/rifthound01a_combatidle_a01.anm',
               'run': C + 'enemies/rifthound/anm/rifthound01a_run_a01.anm',
               'attack': C + 'enemies/rifthound/anm/rifthound01a_attack_a01.anm',
               'hit': C + 'enemies/rifthound/anm/rifthound01a_takehit_a01.anm',
               'death': C + 'enemies/rifthound/anm/rifthound01a_death_a01.anm'}),
}

FLOORS = ['earth/forestdirtdebris01.tex', 'earth/dirtmossy01.tex', 'earth/dirtgravelybrown01.tex',
          'earth/soilforestroots01.tex', 'earth/leaflittermaplebrown01.tex', 'earth/dirtcrackedweeds01.tex']


def bake_char(R, name, spec, out):
    ch = Character(spec['meshes'], [(m, b, None) for m, b in spec.get('attach', [])])
    s = spec['scale']
    # ortho scale: pixels per unit at render size = scale * RSIZE / 2
    oscale = PPU * SS * s * 2.0 / RSIZE
    center = (0, 1.2, 0)
    # ground origin projects to (cx, gy) in render pixels
    cp, sp = math.cos(math.radians(PITCH)), math.sin(math.radians(PITCH))
    oy_ndc = (cp * (0 - center[1]) - sp * (0 - center[2])) * oscale
    gx, gy = RSIZE / 2, RSIZE / 2 * (1 - oy_ndc)
    raw = {}
    for an, path in spec['anims'].items():
        a, nf, fps = ch.anim(path)
        step = max(1, math.ceil(nf / MAXF))
        frames = list(range(0, nf, step))
        if an == 'death' and frames[-1] != nf - 1: frames.append(nf - 1)
        rows = []
        for d in range(8):
            yaw = d * 45.0
            rows.append([R.render(ch.parts(a, f), yaw, pitch=PITCH, scale=oscale, center=center) for f in frames])
        raw[an] = (rows, fps / step, len(frames))
        print(' ', name, an, nf, '->', len(frames), flush=True)
    # common crop for whole character
    bb = None
    for rows, _, _ in raw.values():
        for row in rows:
            for im in row:
                b = im.getchannel('A').getbbox()
                if b: bb = b if bb is None else (min(bb[0], b[0]), min(bb[1], b[1]), max(bb[2], b[2]), max(bb[3], b[3]))
    # keep crop symmetric around ground x so the anchor is the cell centre
    half = max(gx - bb[0], bb[2] - gx) + 2
    x0, x1 = int(gx - half), int(gx + half)
    y0, y1 = int(bb[1]) - 2, int(max(bb[3], gy)) + 2
    cw, chh = (x1 - x0) // SS, (y1 - y0) // SS
    meta = {'cell': [cw, chh], 'anchor': [round((gx - x0) / SS, 1), round((gy - y0) / SS, 1)],
            'scale': s, 'anims': {}}
    os.makedirs(out, exist_ok=True)
    for an, (rows, fps, n) in raw.items():
        sheet = Image.new('RGBA', (cw * n, chh * 8))
        for d, row in enumerate(rows):
            for i, im in enumerate(row):
                c = im.crop((x0, y0, x1, y1)).resize((cw, chh), Image.LANCZOS)
                sheet.paste(c, (i * cw, d * chh))
        fn = '%s_%s.webp' % (name, an)
        sheet.save(os.path.join(out, fn), 'WEBP', quality=88, method=6)
        meta['anims'][an] = {'file': fn, 'frames': n, 'fps': round(fps, 2), 'loop': an in ('idle', 'run')}
    return meta


def bake_floors(out):
    os.makedirs(out, exist_ok=True); res = []
    for p in FLOORS:
        im = tex('terraintextures/' + p).convert('RGB')
        if im.width > 512: im = im.resize((512, 512), Image.LANCZOS)
        fn = 'floor_' + os.path.basename(p).replace('.tex', '.webp')
        im.save(os.path.join(out, fn), 'WEBP', quality=85); res.append(fn)
    return res


if __name__ == '__main__':
    out = sys.argv[1]; names = sys.argv[2:] or list(CHARS)
    R = G.Renderer(RSIZE)
    mpath = os.path.join(out, 'manifest.json')
    man = json.load(open(mpath)) if os.path.exists(mpath) else {'chars': {}, 'floors': []}
    man['dirs'] = 'row d = facing yaw d*45deg; yaw 0 = towards camera (screen down), 90 = screen right'
    for n in names:
        man['chars'][n] = bake_char(R, n, CHARS[n], os.path.join(out, 'chars'))
        json.dump(man, open(mpath, 'w'), indent=1)
    man['floors'] = bake_floors(os.path.join(out, 'floors'))
    json.dump(man, open(mpath, 'w'), indent=1)
    print('done')


PROPS = {'barrel': 'items/chests/breakables/barrel_wood01.msh',
         'barrel_slim': 'items/chests/breakables/barrel_woodslim01.msh',
         'crate': 'items/chests/breakables/crate_basic01.msh',
         'jug': 'items/chests/breakables/jugs_ceramiclargea01.msh',
         'bonepile': 'items/chests/breakables/chest_bonepile01a.msh'}


def bake_props(R, out):
    os.makedirs(out, exist_ok=True); res = {}
    oscale = PPU * SS * 2.0 / RSIZE; center = (0, 1.2, 0)
    cp, sp = math.cos(math.radians(PITCH)), math.sin(math.radians(PITCH))
    oy_ndc = (cp * (0 - center[1])) * oscale
    gx, gy = RSIZE / 2, RSIZE / 2 * (1 - oy_ndc)
    for name, path in PROPS.items():
        m = G.Mesh(A.get(path)); parts = []
        for (mat, st, cnt, sv, pal) in m.sections:
            t = m.mats[mat][1].get('baseTexture') if mat < len(m.mats) else None
            if t: parts.append((m.pos, m.nrm, m.uv, m.idx[st:st + cnt], tex(t), (1, 1, 1)))
        im = R.render(parts, 25.0, pitch=PITCH, scale=oscale, center=center)
        b = im.getchannel('A').getbbox()
        half = max(gx - b[0], b[2] - gx) + 2
        x0, x1, y0, y1 = int(gx - half), int(gx + half), int(b[1]) - 2, int(max(b[3], gy)) + 2
        cw, chh = (x1 - x0) // SS, (y1 - y0) // SS
        im.crop((x0, y0, x1, y1)).resize((cw, chh), Image.LANCZOS).save(os.path.join(out, name + '.webp'), 'WEBP', quality=90)
        res[name] = {'file': name + '.webp', 'cell': [cw, chh], 'anchor': [round((gx - x0) / SS, 1), round((gy - y0) / SS, 1)]}
        print(' prop', name, cw, chh)
    return res
