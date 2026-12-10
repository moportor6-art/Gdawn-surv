import struct, numpy as np
def read_anm(d):
    assert d[:3]==b'ANM'
    nb,nf,fps=struct.unpack_from('<III',d,4); p=16; out={}
    for i in range(nb):
        l=struct.unpack_from('<I',d,p)[0]; nm=d[p+4:p+4+l].decode('latin-1'); p+=4+l
        a=np.frombuffer(d,np.float32,nf*14,p).reshape(nf,14); p+=nf*56
        out[nm]=a
    return out,nf,fps,p
