"""Grim Dawn .arc (v3) lister/extractor. Usage:
  python3 -I gdarc.py list ARC [filter]
  python3 -I gdarc.py extract ARC OUTDIR [filter]
"""
import struct, sys, os, lz4.block


def read_arc(path):
    f = open(path, 'rb')
    magic, ver, nfiles, nparts, recsize, strsize, recoff = struct.unpack('<4s6I', f.read(28))
    assert magic == b'ARC\x00' and ver == 3, (magic, ver)
    f.seek(recoff)
    parts = [struct.unpack('<3I', f.read(12)) for _ in range(nparts)]
    strings = f.read(strsize)
    entries = []
    for _ in range(nfiles):
        e = struct.unpack('<5IQ4I', f.read(44))
        typ, off, csize, dsize, _h, _t, np_, first, slen, soff = e
        name = strings[soff:soff + slen].decode('latin-1')
        entries.append((name, typ, off, csize, dsize, first, np_))
    return f, parts, entries


def get_data(f, parts, e):
    name, typ, off, csize, dsize, first, np_ = e
    if typ == 1 or (np_ == 0):
        f.seek(off); return f.read(dsize)
    out = bytearray()
    for i in range(first, first + np_):
        poff, pc, pd = parts[i]
        f.seek(poff); raw = f.read(pc)
        out += raw if pc == pd else lz4.block.decompress(raw, uncompressed_size=pd)
    return bytes(out)


if __name__ == '__main__':
    cmd, arc = sys.argv[1], sys.argv[2]
    f, parts, entries = read_arc(arc)
    if cmd == 'list':
        flt = sys.argv[3] if len(sys.argv) > 3 else ''
        for e in entries:
            if flt in e[0]: print(e[4], e[0])
    else:
        out = sys.argv[3]; flt = sys.argv[4] if len(sys.argv) > 4 else ''
        n = 0
        for e in entries:
            if flt not in e[0]: continue
            p = os.path.join(out, e[0].replace('\\', '/').lstrip('/'))
            os.makedirs(os.path.dirname(p), exist_ok=True)
            open(p, 'wb').write(get_data(f, parts, e)); n += 1
        print('extracted', n)
