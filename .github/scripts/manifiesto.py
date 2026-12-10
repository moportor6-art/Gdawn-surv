"""Manifiesto del contenido del juego para el actualizador de la app.

  manifiesto.py <build> <commit> <salida.json>
      Lista cada archivo del juego (assets/www) con su SHA-256 y tamaño, y una huella de la parte
      nativa (Java, manifiesto, recursos, Gradle): si la huella cambia, la actualización necesita la APK completa.
  manifiesto.py --apk <app.apk> <entrada.json> <salida.json>
      Copia el manifiesto y le agrega el SHA-256 y el tamaño de la APK (para la publicación).
"""
import hashlib, json, os, re, sys

GAME = 'app/src/main/assets/www'
NATIVE = ['app/src/main/java', 'app/src/main/res', 'app/src/main/AndroidManifest.xml', 'app/build.gradle',
          'build.gradle', 'settings.gradle', 'gradle.properties', 'gradle/wrapper', 'app/release.keystore']


def sha(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for b in iter(lambda: f.read(1 << 16), b''):
            h.update(b)
    return h.hexdigest()


def walk(p):
    if os.path.isfile(p):
        yield p
        return
    for d, _, fs in os.walk(p):
        for f in fs:
            yield os.path.join(d, f)


if sys.argv[1] == '--paquetes':
    # Empaqueta todo el contenido en .zip de ~40 MB (sin comprimir: webp/ogg ya lo están) para que el actualizador
    # baje pocos archivos grandes en vez de miles de pequeños. Agrega la lista de paquetes al manifiesto.
    import zipfile
    www, sal, man = sys.argv[2:5]
    os.makedirs(sal, exist_ok=True)
    m = json.load(open(man))
    todos = sorted(os.path.relpath(f, www).replace(os.sep, '/') for f in walk(www))
    packs, actual, tam = [], [], 0
    LIM = 40 << 20
    for rel in todos:
        n = os.path.getsize(os.path.join(www, rel))
        if actual and tam + n > LIM:
            packs.append(actual); actual, tam = [], 0
        actual.append(rel); tam += n
    if actual: packs.append(actual)
    lista = []
    for i, fs in enumerate(packs):
        nombre = f'paquete-{i + 1:02d}.zip'
        ruta = os.path.join(sal, nombre)
        with zipfile.ZipFile(ruta, 'w', zipfile.ZIP_STORED) as z:
            for rel in fs: z.write(os.path.join(www, rel), rel)
        lista.append({'name': nombre, 'size': os.path.getsize(ruta), 'files': fs})
    m['packs'] = lista
    json.dump(m, open(man, 'w'), separators=(',', ':'))
    print(f'{len(lista)} paquetes')
    sys.exit(0)

if sys.argv[1] == '--apk':
    apk, src, out = sys.argv[2:5]
    m = json.load(open(src))
    m['apk'] = {'name': os.path.basename(apk), 'sha': sha(apk), 'size': os.path.getsize(apk)}
    json.dump(m, open(out, 'w'), separators=(',', ':'))
    sys.exit(0)

build, commit, out = int(sys.argv[1]), sys.argv[2], sys.argv[3]
files = {}
for f in sorted(walk(GAME)):
    rel = os.path.relpath(f, GAME).replace(os.sep, '/')
    files[rel] = {'s': sha(f), 'n': os.path.getsize(f)}
# El número de versión (def version = '…' en app/build.gradle) cambia en cada publicación pero no cambia la app:
# se cuenta siempre igual para que un cambio solo
# de versión no obligue a bajar la APK completa. Lo nativo de verdad (Java, recursos, Gradle) sigue contando entero.
VERSION_FIJA = "def version = '0.0.0'"


def sha_nativo(f):
    if f.replace(os.sep, '/') == 'app/build.gradle':
        txt = re.sub(r"def version = '[^']*'", VERSION_FIJA, open(f, encoding='utf-8').read())
        return hashlib.sha256(txt.encode('utf-8')).hexdigest()
    return sha(f)


nat = hashlib.sha256()
for p in NATIVE:
    for f in sorted(walk(p)):
        nat.update(f.replace(os.sep, '/').encode())
        nat.update(sha_nativo(f).encode())
os.makedirs(os.path.dirname(out), exist_ok=True)
json.dump({'build': build, 'commit': commit, 'native': nat.hexdigest(), 'files': files}, open(out, 'w'), separators=(',', ':'))
print(f'{len(files)} archivos · nativo {nat.hexdigest()[:12]}')
