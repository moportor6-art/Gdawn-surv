# Grim Dawn Survivor — Roadmap priorizado

Port "mutante" de Grim Dawn al estilo Vampire Survivors.
Proyecto sin fines de lucro, con autorización de Crate Entertainment.

**Motor:** JavaScript + Canvas 2D dentro de una **APK de Android** (WebView) con actualizador desde GitHub, igual que Ragnarok Survivor. También corre en el navegador de PC.
Se descartó Godot por los problemas de proyectos anteriores. La base JS es la misma que funcionó en D2 Survivors.

**Regla de recursos:** los `.arc` y `.arz` originales nunca se suben al repo. Solo se suben las herramientas (`tools/`) y los sprites ya convertidos que usa el juego.

---

## Estado actual (pipeline de recursos)

| Formato | Contenido | Estado |
|---|---|---|
| `.arc` (v3, LZ4) | Contenedor de recursos | ✅ Extractor propio (`tools/gdarc.py`) |
| `.tex` | Texturas (DDS con mips invertidos) | ✅ Conversión a PNG (`tools/gdfmt.py`) |
| `.msh` | Modelos 3D: vértices, UV, huesos, material | ✅ Lectura de geometría y textura |
| `.anm` | Animaciones esqueléticas | ✅ Descifrado + skinning (`tools/gdrender.py`) |
| `.arz` | Base de datos (stats, ítems, skills) | ⏳ Pendiente |

### Recursos recibidos
- `Creatures.arc`: héroe, heroína y más de 40 familias de enemigos.
- `Items.arc`: armas, armaduras, escudos, rompibles e íconos.
- `Level Art.arc` y `Terrain Textures.arc`: escenario y pisos.
- `Levels.arc` y `database.arz`.

### Recursos pendientes (se piden cuando toque la versión)
- `Fx.arc`: efectos (v0.4).
- `Sounds.arc`: audio (v0.4).
- `UI.arc`: interfaz e íconos de skills (v0.5).
- `localization/`: textos en español (v0.5).
- `survivalmode1-3/`: Crucible (v0.8).
- `gdx1/`, `gdx2/` y `gdx3/`: expansiones (v0.9).

---

## 🧪 v0.1 — Prueba de recursos ✅
**Objetivo:** confirmar que los gráficos de Grim Dawn se ven bien en 2D antes de programar el juego.
- [x] Lector de `.anm` + skinning (rotación = bind·conj(q), traslación = bind + delta, sin root motion)
- [x] Render de sprites en 8 direcciones, cámara a 50° como el juego original (`tools/bake.py`)
- [x] Héroe (Soldier) con espada y escudo de Items.arc: idle, correr, atacar, golpeado, muerte
- [x] Enemigos Acto 1: zombie, esqueleto, rata de hueso + rifthound (extra)
- [x] 6 texturas de piso del Acto 1
- [x] **Visor web de sprites** (`index.html`, pestaña Visor)
- [x] Prueba de movimiento con joystick y hasta 300 enemigos persiguiendo (pestaña Movimiento)
- [x] Revisado: el personaje y su animación de correr se ven bien

## 🧪 v0.2 — Prueba jugable ✅ (lista para probar)
**Objetivo:** primer survivor jugable, mapa de 5 minutos.
- [x] Joystick flotante (toca en cualquier parte), teclado WASD/flechas
- [x] Auto-ataque de espada en arco hacia el enemigo más cercano
- [x] **6 habilidades del Soldado** con 6 niveles cada una: Ataque de espada, Golpe de Fuego, Onda de Fuerza, Barrera de Hojas, Blitz, Grito de Guerra
- [x] **8 pasivas** con 5 niveles: Acondicionamiento Militar, Voluntad de Menhir, Veteranía, Mando de Campo, Soldado Condecorado, Marcha Forzada, Instinto de Rover, Sangre de Chthon
- [x] Oleadas crecientes + horda que te rodea cada minuto; enemigos nuevos por tiempo (esqueletos al minuto 1, rifthounds al 2)
- [x] **Héroes (élites)** dorados con más vida, más daño y botín
- [x] **Jefe** al 4:30: Rifthound Alfa — Señor de la Grieta, con barra de vida
- [x] Orbes de XP (azul, verde y rojo según su valor), pociones de vida, imán y oro
- [x] Subida de nivel: elegir 1 de 3 mejoras
- [x] Barriles, cajas y jarrones rompibles (adelantado de la v0.3)
- [x] Números de daño, críticos, destello al golpear, temblor de cámara, viñeta
- [x] Vida, muerte, victoria, modo sin fin tras derrotar al jefe, tabla de daño por habilidad, mejor tiempo guardado
- [x] Pausa con zoom ajustable, FPS y números de daño activables
- [x] Sin tope de FPS (usa la frecuencia de la pantalla)

## ✅ v0.2.1 — APK, actualizador y opciones
- [x] APK de Android (`com.moportor6.grimdawn`) con clave de firma fija: cada versión se instala encima de la anterior
- [x] **Actualizador** igual al de Ragnarok Survivor: cada push a `main` compila y publica una versión en GitHub (Releases); la app la encuentra al abrir. Si solo cambió el juego baja únicamente los archivos nuevos; si cambió la parte nativa baja la APK completa. Novedades, Omitir versión, Más tarde, vuelta atrás automática si no arranca y botón "Volver al contenido de la APK"
- [x] Prueba automática sin internet (`tests/smoke.cjs`) antes de publicar: si falla, no se publica
- [x] **Opciones → Gráficos:** resolución, efectos, límite de FPS (sin límite/120/90/60/30), frecuencia de pantalla (Android), ahorro con batería baja, zoom, FPS, números de daño, animación de muerte, sombras, luz y viñeta, temblor
- [x] **Opciones → Sonido:** volumen general, música, habilidades, monstruos, interfaz, sonar al minimizar (listo para los sonidos de Sounds.arc)
- [x] **Opciones → Controles:** joystick flotante o fijo, tamaño, vibración y orientación (Android)
- [x] **Opciones → Actualizador:** versión, buscar actualización, volver al contenido de la APK
- [x] Botón atrás de Android (pausa / cierra ventanas / pregunta si salir), pausa al minimizar, pantalla siempre encendida, 90/120 Hz

## 🧪 v0.3 — Prueba de escenario
**Objetivo:** que el mapa se sienta Grim Dawn y no un fondo plano.
- [ ] Terreno con mezcla de texturas reales (Terrain Textures).
- [ ] Props de Level Art (árboles, rocas, ruinas, cercas) como sprites con profundidad.
- [x] Barriles y cajas rompibles que sueltan oro y pociones (hecho en la v0.2).
- [ ] Iluminación simple de atmósfera oscura (viñeta, luz del jugador).
- [ ] Mapa: alrededores de Devil's Crossing.
- [ ] Optimización: atlas de sprites, culling y carga progresiva.

---

## v0.4 — Combate y clases base (update grande)
- [ ] Las 6 maestrías base: Soldier, Demolitionist, Occultist, Nightblade, Arcanist y Shaman.
- [ ] De 5 a 6 skills automáticas por maestría, tomadas de las más icónicas del juego (Blitz, Fire Strike, Doom Bolt, Blade Arc, Panetti's Replicating Missile, Devouring Swarm...).
- [ ] Efectos reales de Fx.arc y sonidos de Sounds.arc.
- [ ] Tipos de daño de Grim Dawn: físico, fuego, frío, rayo, ácido, vitalidad, caos y éter.
- [ ] Más enemigos: 10 o más familias, cada una con su comportamiento.
- [ ] Héroes campeón y jefe al final de cada mapa.

## v0.5 — Loot, inventario y atributos (update grande)
- [ ] Rarezas de Grim Dawn: común, mágico, raro, épico y legendario, con los colores originales.
- [ ] Stats reales leídos de `database.arz`.
- [ ] Inventario y equipo completo (cabeza, hombros, pecho, manos, cintura, piernas, pies, armas, amuleto, anillos, medalla, reliquia) con íconos de Items.arc.
- [ ] Puntos de atributo al subir de nivel: Physique, Cunning y Spirit.
- [ ] Armadura visible en el sprite (variantes pre-renderizadas por set).
- [ ] Interfaz con estilo Grim Dawn (UI.arc) y textos en español (localization).

## v0.6 — Doble maestría y Devociones (update grande)
- [ ] Elegir una segunda maestría para crear la clase combinada, con los nombres originales (Warlord, Witch Hunter...).
- [ ] Constelaciones de Devoción como progresión permanente entre partidas.
- [ ] Componentes y aumentos para el equipo.
- [ ] Guardado local del progreso.

## v0.7 — Campaña Acto 1–2 (update grande)
- [ ] Hub en Devil's Crossing con herrero, mercader y cofre compartido.
- [ ] Mapas de 15 a 30 minutos con jefe final: Burrwitch, Arkovian Foothills y Old Arkovia, hasta The Warden.
- [ ] Sistema de facciones con reputación (Devil's Crossing, Rovers, Black Legion...).
- [ ] Crafteo de equipo con el herrero.

## v0.8 — Crucible como modo Survivor puro (update grande)
- [ ] Oleadas del Crucible (`survivalmode`) adaptadas al modo survivor sin fin.
- [ ] Bendiciones y estandartes de soporte.
- [ ] Tabla de récords local.

## v0.9 — Contenido de expansiones (update grande)
- [ ] Recursos de `gdx1`, `gdx2` y `gdx3`: nuevas maestrías, enemigos, mapas y sets.
- [ ] Nemesis y jefes de expansión.

## 🎯 v1.0 — Lanzamiento
- [ ] Todas las maestrías, la campaña completa adaptada y el Crucible.
- [ ] Dificultades Normal, Élite y Definitiva.
- [ ] APK para Android y versión de PC.
- [ ] Balance general y optimización final.

---

## Después de 1.0
- **Modo clásico:** port fiel ARPG de Grim Dawn, con cámara isométrica, campaña normal y sin oleadas.
- Reescalado de texturas (upscaler) para PC y móvil de gama alta.
- Ideas extra: Shattered Realm como modo de pisos progresivos y eventos semanales con jefes rotativos.

---

## Bugs conocidos
_(ninguno todavía)_
