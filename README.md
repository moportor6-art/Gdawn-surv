# Grim Dawn Survivor

Port estilo Vampire Survivors de Grim Dawn. Proyecto sin fines de lucro, con autorización de Crate Entertainment.

Ver [ROADMAP.md](ROADMAP.md) para el plan de versiones.

## Herramientas (`tools/`)
Requiere Python 3 con `lz4`, `numpy` y `Pillow`.

```bash
python3 tools/gdarc.py list    "ruta/Creatures.arc" [filtro]
python3 tools/gdarc.py extract "ruta/Creatures.arc" salida/ [filtro]
```

- `gdarc.py`: lista y extrae archivos `.arc` (v3).
- `gdfmt.py`: convierte `.tex` a imagen y lee modelos `.msh`.
- `gdrender.py`, `anm.py` y `character.py`: lectura de esqueletos y animaciones, skinning y render sin pantalla (OpenGL/EGL con `moderngl`).
- `bake.py`: genera los sprites de 8 direcciones (WebP) y `assets/manifest.json`. Edita las rutas de `assets.py` para que apunten a tus `.arc`.

## Probar
Sirve la carpeta con cualquier servidor estático (`python3 -m http.server`) y abre `index.html`.

Los archivos originales del juego (`.arc` y `.arz`) **no** se incluyen. Cada quien los extrae de su propia copia.
