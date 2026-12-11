import sys, json; sys.path.insert(0,'/home/claude/tools')
import bake
bake.RSIZE = 960
R = bake.G.Renderer(960); out = '/home/claude/gdawn-surv/app/src/main/assets/www/assets'
man = json.load(open(out + '/manifest.json'))
what = sys.argv[1:]
for n in what:
    if n == 'props':
        R2 = bake.G.Renderer(bake.RSIZE); man['props'] = bake.bake_props(R2, out + '/props'); man['props'].update(bake.bake_props(R2, out + '/props', bake.FXMESH))
    elif n == 'scenery':
        man['scenery'] = bake.bake_scenery(bake.G.Renderer(1024), out + '/scenery')
    elif n == 'floors':
        man['floors'] = bake.bake_floors(out + '/floors')
    else:
        man['chars'][n] = bake.bake_char(R, n, bake.CHARS[n], out + '/chars')
    man['ppu'] = bake.PPU; man['gamePpu'] = bake.GAME_PPU
    json.dump(man, open(out + '/manifest.json', 'w'), indent=1)
    print('listo', n, flush=True)
