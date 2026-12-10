"""Grim Dawn Sound.arc -> assets/sfx/*.ogg + assets/music/*.ogg and manifest 'sounds' / 'music' / 'ambience'.
Usage: python3 bake_sounds.py <Sound.arc> <www>
"""
import sys, os, json, subprocess, tempfile
sys.path.insert(0, '/home/claude/tools')
from gdarc import read_arc, get_data

W = 'items/weaponattacks/'; C1 = 'skillsounds/class01/'; V = 'enemies/vocalizations/'; CB = 'enemies/combatbasic/'
r4 = lambda p: [p % i for i in range(1, 5)]
SFX = {
    'espada':          r4(W + 'sword1h_swipe0%d.wav'),
    'golpe':           r4(W + 'sword1h_impactorganic0%d.wav'),
    'golpe_hueso':     ['%simpact_bone_0%d.wav' % (CB, i) for i in range(1, 5)],
    'fuego':           ['skillsounds/class02/ammomodexplosion01.wav'],
    'onda':            [C1 + 'force_wave01.wav', C1 + 'force_wave02.wav', C1 + 'force_wave03.wav'],
    'barrera':         [C1 + 'blade_arc01.wav', C1 + 'blade_arc02.wav', C1 + 'blade_arc03.wav'],
    'blitz':           [C1 + 'blitz.wav'],
    'grito':           [C1 + 'warcry_gust.wav'],
    'grito_voz':       [C1 + 'warcry_vox01.wav'],
    'herido':          r4('human/vocals/pcmalecrithit0%d.wav'),
    'muerte_heroe':    r4('human/vocals/pcmaledeath0%d.wav'),
    'nivel':           ['ui/updated/level_up.wav'],
    'elegir':          r4('ui/updated/button_press_med_0%d.wav'),
    'boton':           r4('ui/updated/button_press_small_0%d.wav'),
    'pocion':          ['items/itemusepotion.wav'],
    'oro':             ['items/itempickupcoins.wav'],
    'iman':            ['ui/swoosh.wav'],
    'jefe':            r4('ui/nemesisspawned_0%d.wav'),
    'romper':          r4('objects/containers/lootchestwood_a0%d.wav'),
    'caida':           r4('human/bodyfalls/bodyfall0%d.wav'),
}
for t in ['zombie', 'skeleton', 'bonerat', 'rifthound']:
    SFX['muerte_' + t] = r4(V + t + '/' + t + '_death0%d.wav')
    SFX['grito_' + t] = r4(V + t + '/' + t + '_vox0%d.wav')
SFX['ataque_zombie'] = r4(CB + 'swipe_unarmed0%d.wav')
SFX['ataque_skeleton'] = r4(CB + 'swipe_generic0%d.wav'[:-6] + '0%d.wav') if False else ['%sswipe_generic0%d.wav' % (CB, i) for i in range(1, 4)]
SFX['ataque_bonerat'] = r4(CB + 'bite_organic0%d.wav')
SFX['ataque_rifthound'] = r4(CB + 'bite_organic0%d.wav')
MUSIC = {
    'menu': "music/devil's crossing.ogg",
    'combate': 'music/gd_ost2_infested_farmland.ogg',
    'combate2': 'music/headed out.ogg',
    'jefe': 'music/boss_loggy_loop_01.ogg',
    'victoria': 'music/boss_loggy_victory_01.ogg',
    'derrota': 'music/gd_ost2_finalboss_stinger_playerdeath.ogg',
}
AMB = {'bosque': 'environmental/ambientloops/ambloop_forestday.ogg'}


def enc(data, out, mono, q, extra=()):
    with tempfile.NamedTemporaryFile(suffix='.bin') as t:
        t.write(data); t.flush()
        cmd = ['ffmpeg', '-v', 'error', '-y', '-i', t.name, *extra, '-c:a', 'libvorbis', '-q:a', str(q)]
        if mono: cmd += ['-ac', '1']
        cmd += ['-ar', '44100', out]
        subprocess.run(cmd, check=True)


if __name__ == '__main__':
    arc, www = sys.argv[1:3]
    f, parts, entries = read_arc(arc)
    idx = {e[0].lower(): e for e in entries}
    os.makedirs(www + '/assets/sfx', exist_ok=True); os.makedirs(www + '/assets/music', exist_ok=True)
    man = json.load(open(www + '/assets/manifest.json'))
    sounds = {}
    for key, files in SFX.items():
        outs = []
        for i, p in enumerate(files):
            e = idx.get(p.lower())
            if not e: print('falta', p); continue
            name = '%s_%d.ogg' % (key, i + 1)
            # trim leading silence, normalise peaks a bit
            enc(get_data(f, parts, e), www + '/assets/sfx/' + name, True, 3, ['-af', 'silenceremove=start_periods=1:start_threshold=-50dB'])
            outs.append(name)
        if outs: sounds[key] = outs
    music = {}
    for key, p in {**MUSIC, **AMB}.items():
        e = idx.get(p.lower())
        if not e: print('falta', p); continue
        name = key + '.ogg'
        enc(get_data(f, parts, e), www + '/assets/music/' + name, False, 2)
        music[key] = name
    man['sounds'] = sounds; man['music'] = music
    json.dump(man, open(www + '/assets/manifest.json', 'w'), indent=1)
    tot = sum(os.path.getsize(os.path.join(d, x)) for d in [www + '/assets/sfx', www + '/assets/music'] for x in os.listdir(d))
    print(len(sounds), 'efectos', len(music), 'temas', round(tot / 1048576, 1), 'MB')
