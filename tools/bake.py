"""Bake Grim Dawn characters into 8-direction sprite sheets (WebP) + JSON manifest.
Usage: python3 bake.py OUTDIR [character ...]
"""
import sys, os, json, math
import numpy as np
sys.path.insert(0, '/home/claude/tools')
from character import Character, G, A, tex
from PIL import Image

PITCH = 50.0
PPU = 60.0          # final pixels per world unit (0.5: más nítido; el juego dibuja a 40/60)
GAME_PPU = 40.0     # unidades del mundo del juego (px a 40 por metro)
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

IT = 'items/gearweapons/'
HM = [C + 'pc/hero_00_body.msh', C + 'pc/hero_00.msh']
HW = [C + 'pc/heroine_00_body.msh', C + 'pc/heroine_00_head.msh', C + 'pc/heroine_00_hair.msh']
A1, A2 = C + 'pc/anm/hero01_', C + 'pc/anm_heroine/heroine01_'
CHARS.update({
    'hero_demoledor': dict(meshes=HM, attach=[(IT + 'guns1h/gun1h_003a_01.msh', 'Bip01 R Weapon')], scale=1.0,
        anims={'idle': A1 + 'gun1h_combat_idle.anm', 'run': A1 + 'gun1h_run.anm', 'attack': A1 + 'gun1h_attack_a01.anm',
               'hit': A1 + 'gun1h_gethit_a01.anm', 'death': A1 + 'death_a.anm'}),
    'hero_ocultista': dict(meshes=HW, attach=[(IT + 'caster/scepter1h_002a_01.msh', 'Bip01 R Weapon'), (IT + 'focus/focus_001a_03.msh', 'Bip01 L Weapon')], scale=1.0,
        anims={'idle': A2 + 'sword1h_idlecombat.anm', 'run': A2 + 'sword1h_run.anm', 'attack': A2 + 'sword1h_spellattack_a01.anm',
               'hit': A2 + 'sword1h_gethit_a01.anm', 'death': A2 + 'death_a.anm'}),
    'hero_nocturna': dict(meshes=HW, attach=[(IT + 'swords1h/sword1h_007a.msh', 'Bip01 R Weapon'), (IT + 'swords1h/sword1h_009a.msh', 'Bip01 L Weapon')], scale=1.0,
        anims={'idle': A2 + 'sworddw_combat_idle.anm', 'run': A2 + 'sworddw_run.anm', 'attack': A2 + 'sworddw_attack_handlr_a01.anm',
               'hit': A2 + 'sworddw_gethit_a01.anm', 'death': A2 + 'death_a.anm'}),
    'hero_arcanista': dict(meshes=HM, attach=[(IT + 'caster/scepter1h_001a_01.msh', 'Bip01 R Weapon'), (IT + 'focus/focus_001c_01.msh', 'Bip01 L Weapon')], scale=1.0,
        anims={'idle': A1 + 'sword1h_idlecombat.anm', 'run': A1 + 'sword1h_run.anm', 'attack': A1 + 'sword1h_spellattack_a01.anm',
               'hit': A1 + 'sword1h_gethit_a01.anm', 'death': A1 + 'death_a.anm'}),
    'hero_chaman': dict(meshes=HM, attach=[(IT + 'melee2h/axe2h_003a_01.msh', 'Bip01 R Weapon')], scale=1.0,
        anims={'idle': A1 + 'sword2h_idlecombat_a01.anm', 'run': A1 + 'sword2h_run_a01.anm', 'attack': A1 + 'sword2h_attack_a01.anm',
               'hit': A1 + 'sword2h_gethit_a01.anm', 'death': A1 + 'death_a.anm'}),
    'pet_sabueso': dict(meshes=[C + 'enemies/hellhound/hellhound01a.msh'], scale=0.5,
        anims={'idle': C + 'enemies/hellhound/anm/hellhound_combatidle_a01.anm', 'run': C + 'enemies/hellhound/anm/hellhound_run_a01.anm',
               'attack': C + 'enemies/hellhound/anm/hellhound_attack_a01.anm'}),
    'pet_cuervo': dict(meshes=[C + 'enemies/raven/raven01.msh'], scale=1.3,
        anims={'idle': C + 'enemies/raven/anm/raven_idle_a01.anm', 'run': C + 'enemies/raven/anm/raven_run_a01.anm',
               'attack': C + 'enemies/raven/anm/raven_attack_a01.anm'}),
    'pet_brezo': dict(meshes=[C + 'enemies/thornedhorror/briarthornhorrora01.msh'], scale=0.45,
        anims={'idle': C + 'enemies/thornedhorror/anm/thornedhorrora01_idle_01.anm', 'run': C + 'enemies/thornedhorror/anm/thornedhorrora01_run_01.anm',
               'attack': C + 'enemies/thornedhorror/anm/thornedhorrora01_attack_01.anm'}),
})
FXMESH = {'mortero': 'fx/meshfx/mortartrap01a.msh', 'totem': 'fx/meshfx/totem_lightning01.msh', 'mina': 'fx/meshfx/mineflare01.msh',
          'granada': 'fx/meshfx/grenado.msh', 'lata': 'fx/meshfx/canister_bomb.msh'}

FLOORS = ['earth/forestdirtdebris01.tex', 'earth/dirtmossy01.tex', 'earth/dirtgravelybrown01.tex',
          'earth/soilforestroots01.tex', 'earth/leaflittermaplebrown01.tex', 'earth/dirtcrackedweeds01.tex']


def combinar(ch, run, att):
    """correr + atacar: piernas y cadera del ciclo de correr, torso, brazos y arma del ataque"""
    (ar, nr, fr), (aa, na, fa) = run, att
    names, parent = ch.sk.names, ch.sk.parent
    arriba = set()
    for i, n in enumerate(names):
        j = i
        while j >= 0:
            if names[j] == 'Bip01 Spine': arriba.add(n); break
            j = parent[j]
    import numpy as np
    out = {}
    for n in set(ar) | set(aa):
        if n in arriba and n in aa: out[n] = aa[n]
        elif n in ar:
            idx = [int(round(f / fa * fr)) % nr for f in range(na)]
            out[n] = ar[n][idx]
        else: out[n] = aa[n]
    return out, na, fa


def bake_char(R, name, spec, out):
    ch = Character(spec['meshes'], [(m, b, None) for m, b in spec.get('attach', [])])
    s = spec['scale']
    oscale = PPU * SS * s * 2.0 / RSIZE
    center = (0, 1.2, 0)
    cp, sp = math.cos(math.radians(PITCH)), math.sin(math.radians(PITCH))
    oy_ndc = (cp * (0 - center[1]) - sp * (0 - center[2])) * oscale
    gx, gy = RSIZE / 2, RSIZE / 2 * (1 - oy_ndc)
    anims = dict(spec['anims'])
    loaded = {an: ch.anim(p) for an, p in anims.items()}
    if spec.get('runattack') or name.startswith('hero_'):
        loaded['runattack'] = combinar(ch, loaded['run'], loaded['attack'])
    meta = {'scale': s, 'ppu': PPU, 'anims': {}}
    os.makedirs(out, exist_ok=True)
    for an, (a, nf, fps) in loaded.items():
        step = max(1, math.ceil(nf / MAXF))
        frames = list(range(0, nf, step))
        if an == 'death' and frames[-1] != nf - 1: frames.append(nf - 1)
        rows = [[R.render(ch.parts(a, f), d * 45.0, pitch=PITCH, scale=oscale, center=center) for f in frames] for d in range(8)]
        # recorte propio de cada animación (más chico = menos memoria)
        bb = None
        for row in rows:
            for im in row:
                b = im.getchannel('A').getbbox()
                if b: bb = b if bb is None else (min(bb[0], b[0]), min(bb[1], b[1]), max(bb[2], b[2]), max(bb[3], b[3]))
        half = max(gx - bb[0], bb[2] - gx) + 2
        x0, x1 = int(gx - half), int(gx + half)
        y0, y1 = int(bb[1]) - 2, int(max(bb[3], gy)) + 2
        cw, chh = (x1 - x0) // SS, (y1 - y0) // SS
        n = len(frames)
        sheet = Image.new('RGBA', (cw * n, chh * 8))
        for d, row in enumerate(rows):
            for i, im in enumerate(row):
                sheet.paste(im.crop((x0, y0, x1, y1)).resize((cw, chh), Image.LANCZOS), (i * cw, d * chh))
        fn = '%s_%s.webp' % (name, an)
        sheet.save(os.path.join(out, fn), 'WEBP', quality=88, method=6)
        meta['anims'][an] = {'file': fn, 'frames': n, 'fps': round(fps / step, 2), 'loop': an in ('idle', 'run'),
                             'cell': [cw, chh], 'anchor': [round((gx - x0) / SS, 1), round((gy - y0) / SS, 1)]}
        print(' ', name, an, nf, '->', n, sheet.size, flush=True)
    ref = meta['anims'].get('idle') or next(iter(meta['anims'].values()))
    meta['cell'], meta['anchor'] = ref['cell'], ref['anchor']
    return meta


def bake_floors(out):
    os.makedirs(out, exist_ok=True); res = []
    for p in FLOORS:
        im = tex('terraintextures/' + p).convert('RGB')
        if im.width > 1024: im = im.resize((1024, 1024), Image.LANCZOS)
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


def bake_props(R, out, table=None):
    os.makedirs(out, exist_ok=True); res = {}
    oscale = PPU * SS * 2.0 / RSIZE; center = (0, 1.2, 0)
    cp, sp = math.cos(math.radians(PITCH)), math.sin(math.radians(PITCH))
    oy_ndc = (cp * (0 - center[1])) * oscale
    gx, gy = RSIZE / 2, RSIZE / 2 * (1 - oy_ndc)
    for name, path in (table or PROPS).items():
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


LA = 'levelart/'
# name: (mesh, kind, collision factor of footprint radius; 0 = walk-through decor)
SCENERY = {
    'arbol_seco_g':   (LA + 'flora/trees/treebalsamdead_lg_02a.msh', 'arbol', 0.12),
    'arbol_seco_m':   (LA + 'flora/trees/treebalsamdead_med_01a.msh', 'arbol', 0.14),
    'arbol_seco_c':   (LA + 'flora/trees/treebalsamdead_sm_01a.msh', 'arbol', 0.16),
    'alamo_muerto':   (LA + 'flora/trees/treeaspendead_1a.msh', 'arbol', 0.14),
    'alamo_seco':     (LA + 'flora/trees/treeaspendry_1a.msh', 'arbol', 0.14),
    'manzano':        (LA + 'flora/trees/treeapple_01a.msh', 'arbol', 0.14),
    'tronco_caido':   (LA + 'flora/trees/treeoakdead_log01a.msh', 'tronco', 0.3),
    'tocon':          (LA + 'flora/trees/treeoakdead_stump01a.msh', 'tronco', 0.35),
    'arbusto_seco':   (LA + 'flora/bushes/bushdead01.msh', 'arbusto', 0),
    'zarzas':         (LA + 'flora/bushes/bush_brambledead01.msh', 'arbusto', 0),
    'arbusto_otono':  (LA + 'flora/bushes/bush_gnarlylowautumna01.msh', 'arbusto', 0),
    'roca_g':         (LA + 'terrain/rocks/largerock01.msh', 'roca', 0.7),
    'roca_m':         (LA + 'terrain/rocks/mediumrock01.msh', 'roca', 0.7),
    'roca_c':         (LA + 'terrain/rocks/mediumrocka01.msh', 'roca', 0.65),
    'menhir':         (LA + 'terrain/rocks/rock_flatstone01.msh', 'roca', 0.5),
    'lapida_1':       (LA + 'stonework/tombstone01.msh', 'tumba', 0.5),
    'lapida_2':       (LA + 'stonework/tombstone02.msh', 'tumba', 0.5),
    'tumbas':         (LA + 'stonework/graves01a.msh', 'suelo', 0),
    'columna':        (LA + 'stonework/stonecolumn02.msh', 'ruina', 0.6),
    'muro_piedra':    (LA + 'structures/walls/wallfieldstone01a.msh', 'ruina', 0.4),
    'estatua':        (LA + 'stonework/statuewoman01.msh', 'ruina', 0.4),
    'carreta_rota':   (LA + 'farm/wagon_destroyed01.msh', 'objeto', 0.4),
    'espantapajaros': (LA + 'setdress/scarecrowa.msh', 'objeto', 0.25),
    'pajar':          (LA + 'setdress/wheathaystack.msh', 'objeto', 0.6),
    'ataudes':        (LA + 'setdress/coffinpile01.msh', 'objeto', 0.5),
    'huesos':         (LA + 'debris&rubble/bonepilehuman01.msh', 'suelo', 0),
    'vaca_muerta':    (LA + 'carnage/corpse_cow01a.msh', 'suelo', 0),
    'caballo_muerto': (LA + 'carnage/corpse_horse_01a.msh', 'suelo', 0),
    'cerca':          (LA + 'farm/fencewoodrustic_segment1a.msh', 'objeto', 0.3),
    'pozo':           (LA + 'buildings/village/well01.msh', 'objeto', 0.7),
}


def bake_scenery(R, out, names=None):
    os.makedirs(out, exist_ok=True); res = {}
    RS = 1024
    R2 = G.Renderer(RS) if R.size != RS else R
    for name, (path, kind, cf) in SCENERY.items():
        if names and name not in names: continue
        try: m = G.Mesh(A.get(path))
        except Exception as e: print(' falta', name, e); continue
        parts = []
        for (mat, st, cnt, sv, pal) in m.sections:
            t = m.mats[mat][1].get('baseTexture') if mat < len(m.mats) else None
            if not t: continue
            try: parts.append((m.pos, m.nrm, m.uv, m.idx[st:st + cnt], tex(t), (1, 1, 1)))
            except KeyError: pass
        if not parts: print(' sin textura', name); continue
        lo, hi = m.pos.min(0), m.pos.max(0)
        # put the footprint centre at the origin and the lowest point on the ground
        off = np.array([(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2])
        pos0 = m.pos - off
        parts = [(pos0,) + p[1:] for p in parts]
        height = hi[1] - lo[1]; foot = max(hi[0] - lo[0], hi[2] - lo[2]) / 2
        # fit: tall things rendered smaller per pixel so the canvas never clips (keeps PPU when possible)
        need = max(height, foot * 2.4) * PPU * SS
        k = min(1.0, RS * 0.9 / max(need, 1))
        oscale = PPU * SS * k * 2.0 / RS
        center = (0, height * 0.42, 0)
        cp, sp = math.cos(math.radians(PITCH)), math.sin(math.radians(PITCH))
        oy_ndc = (cp * (0 - center[1])) * oscale
        gx, gy = RS / 2, RS / 2 * (1 - oy_ndc)
        im = R2.render(parts, 25.0, pitch=PITCH, scale=oscale, center=center)
        b = im.getchannel('A').getbbox()
        if not b: print(' vacío', name); continue
        half = max(gx - b[0], b[2] - gx) + 2
        x0, x1, y0, y1 = int(gx - half), int(gx + half), int(b[1]) - 2, int(max(b[3], gy)) + 2
        sc = SS / k
        cw, chh = max(1, int((x1 - x0) / sc)), max(1, int((y1 - y0) / sc))
        im.crop((x0, y0, x1, y1)).resize((cw, chh), Image.LANCZOS).save(os.path.join(out, name + '.webp'), 'WEBP', quality=86)
        res[name] = {'file': name + '.webp', 'cell': [cw, chh], 'anchor': [round((gx - x0) / sc, 1), round((gy - y0) / sc, 1)],
                     'kind': kind, 'r': round(cw / 2 * cf, 1), 'h': round(height * PPU, 1)}
        print(' escenario', name, kind, cw, chh, 'r', res[name]['r'], flush=True)
    return res
