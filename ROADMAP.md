# Ruta de desarrollo · Grim Dawn Survivor

## 📌 PLAN POR VERSIONES (dic 2026) · manda sobre el resto de este archivo

✅ hecho y subido · 🟡 hecho, falta probar en tu celular · ⬜ pendiente · 🗂 necesita archivos del juego

### YA HECHO (0.1 → 0.4.3)
- ✅ **0.1 · Prueba de recursos:** extractor `.arc`, texturas `.tex`, modelos `.msh`, animaciones `.anm` con skinning; sprites de 8 direcciones del héroe Soldier (espada y escudo), zombie, esqueleto, rata de hueso y rifthound; visor web
- 🟡 **0.2 · Prueba jugable:** joystick, auto-ataque, 6 habilidades del Soldado, 8 pasivas, oleadas, hordas, élites, jefe Rifthound Alfa, orbes de XP, pociones, imán, oro, rompibles, subir de nivel, resultados, modo sin fin
- 🟡 **0.2.1 · APK y actualizador:** APK de Android con el actualizador de Ragnarok Survivor (Releases de GitHub), prueba automática antes de publicar, opciones de Gráficos, Sonido, Controles y Actualizador, botón atrás

- 🟡 **0.2.2 · Pantalla horizontal panorámica + vertical** (sale junto con la 0.3.0): horizontal predeterminada, vertical en Opciones → Gráficos → Pantalla
- 🟡 **0.3.0 · Sonido real:** música, ambiente y efectos originales de `Sound.arc`; nombres oficiales en español de `Text_ES.arc`
- 🟡 **0.3.1 · Escenario de Grim Dawn** (sale junto con la 0.3.2): 31 objetos reales de Level Art, mundo por trozos con cementerios, ruinas, granjas y pozos, colisión y niebla
- 🟡 **0.3.2 · Guardado, Santuario y Registro:** oro que se queda, 9 mejoras permanentes, récords, estadísticas y respaldo
- 🟡 **0.4.3 · Bestiario del Acto 1:** 12 enemigos nuevos de `Creatures.arc` con nombre oficial, voz y conducta propia (enjambres, voladores, a distancia, invocadores, embestidas, saltos, aliento venenoso, armadura); héroes con nombre y afijo oficial que sueltan cofre; jefe intermedio Kalis Ka (5:00) y jefe final Alcaide Krieg en dos fases (9:30); partida de 10 min; carga de sprites por etapas
- 🟡 **0.4.2 · Atacar corriendo y más nitidez:** animación horneada de correr y atacar a la vez (piernas del ciclo de correr, torso y arma del ataque) para los 6 héroes; sprites horneados a 1.5× de resolución con recorte por animación; resolución Ultra (nativa del teléfono) por defecto; suelos a resolución completa; tintes de élites/jefe/congelado por cuadro (menos memoria)
- 🟡 **0.4.1 · Arreglo de animación:** al atacar mientras caminas, el héroe ya no se queda congelado en la pose de ataque; corriendo se ve el ciclo de correr y quieto la animación de ataque
- 🟡 **0.4.0 · Las 6 maestrías + botón de cámara:** Soldado, Demoledor, Ocultista, Hoja de la Noche, Arcanista y Chamán, cada una con su héroe, su ataque y 5 habilidades con efectos de `FX.arc`; botón Cámara (Cerca, Normal, Lejos, Muy lejos), rueda del ratón y pellizco

### 🔴 URGENTE (lo siguiente, en este orden)
- ⬜ **0.2.3 · Ajustes de la prueba jugable** · lo que salga de tus partidas: dificultad, ritmo de nivel, joystick, tamaño del héroe

### 🟠 NÚCLEO DEL JUEGO (lo que lo hace Grim Dawn)
- ⬜ **0.5.0 · Botín, inventario y atributos** 🗂 `UI.arc` + `Text_ES.arc` · rarezas de Grim Dawn, stats de `database.arz`, 13 huecos de equipo, Físico / Astucia / Espíritu, nombres oficiales en español
- ⬜ **0.5.1 · Equipo visible** · armadura, casco, hombreras y armas cambian el sprite del héroe
- ⬜ **0.6.0 · Doble maestría** · 36 clases combinadas con su nombre original
- ⬜ **0.6.1 · Devociones** · constelaciones como progreso permanente entre partidas

### 🟡 CONTENIDO (antes de la 1.0: la estable lleva todo)
- ⬜ **0.7 · Devil's Crossing y campaña Acto 1-2** · ciudad base con herrero, mercader y cofre; mapas de 15-30 min con jefe final; facciones con reputación
- ⬜ **0.8 · Crisol como survivor sin fin** 🗂 `survivalmode1-3` · oleadas del Crisol, bendiciones, estandartes y récords
- ⬜ **0.9 · Expansiones** 🗂 `gdx1`, `gdx2`, `gdx3` · maestrías, enemigos, mapas y jefes de Ashes of Malmouth, Forgotten Gods y Fangs of Asterkarn
- ⬜ **0.10 · Colección** · enciclopedia de enemigos con bonos por bajas, logros y títulos
- ⬜ **0.11 · Dificultades** · Normal, Élite y Definitiva con más vida, daño y mejor botín

### 🏁 CIERRE
- ⬜ **0.98 · Optimización** · dibujo por WebGL para 500+ enemigos, atlas de sprites, carga progresiva, memoria estable en sesiones largas
- ⬜ **0.99 · Pulido final y pruebas del dueño** · balance y FPS en tu celular de 120 Hz y en PC con TODO el contenido dentro → arreglos de lo que salga
- ⬜ **1.0 · Versión estable** · solo cuando todo lo anterior esté completo y probado

---

Todo el arte, la música y los sonidos salen de los archivos originales de Grim Dawn (copia oficial de PC, permiso de Crate para un proyecto sin fines de lucro). Nada de sonidos hechos por código ni contenido generado con IA. Los efectos de habilidades que hoy se dibujan por código son **provisionales** hasta tener `FX.arc` (0.4.0).

Cada versión sube el número en `app/build.gradle` (`def version`) y se marca aquí. Cada push a `main` corre la prueba (`tests/smoke.cjs`), compila la APK y la publica: el actualizador de la app la encuentra sola.

## Cómo se lee lo que sigue

- **Actualizaciones grandes:** cada versión junta varias cosas para que valga la pena descargarla.
- En cada paso: **qué cambia**, **dónde** y **✔ prueba**. 🗂 = necesita archivos de tu copia del juego.
- El modo survivor es el centro: salidas densas, habilidades automáticas y progreso entre partidas.

| Fase | Versiones | Qué se gana |
|---|---|---|
| **A · Base jugable** | 0.1 → 0.2.1 | se ve como Grim Dawn, se juega, se instala y se actualiza solo |
| **B · Urgente** | 0.2.2 → 0.3.2 | pantalla ancha, sonido, escenario y guardado |
| **C · Núcleo** | 0.4.0 → 0.6.1 | maestrías, botín, doble clase y devociones |
| **D · Contenido** | 0.7 → 0.11 | ciudad, campaña, Crisol, expansiones, colección |
| **E · Cierre** | 0.98 → 1.0 | rendimiento, pulido final, versión estable |

### Archivos del juego (carpeta `resources`): qué tengo y qué falta

| Archivo | Para qué | Estado |
|---|---|---|
| `Creatures.arc` | héroes, enemigos, animaciones | ✅ recibido |
| `Items.arc` | armas, armaduras, íconos, rompibles | ✅ recibido |
| `Level Art.arc`, `Terrain Textures.arc`, `Levels.arc` | escenario, pisos, mapas | ✅ recibido |
| `database.arz` | stats reales | ✅ recibido |
| `Sound.arc` (1.41 GB) | efectos, música y ambiente | ✅ recibido (usado en 0.3.0) |
| `FX.arc` (74 MB) | efectos de habilidades | ✅ recibido (para 0.4.0) |
| `UI.arc` (232 MB) | interfaz, íconos de habilidades | ✅ recibido (para 0.5.0) |
| `Text_ES.arc` (2.3 MB) | nombres y textos oficiales en español | ✅ recibido (nombres ya en uso) |
| `survivalmode1-3` | Crisol | ⬜ para 0.8 |
| `gdx1`, `gdx2`, `gdx3` | expansiones | ⬜ para 0.9 |

No hacen falta: `Fonts.arc`, `Shaders.arc`, `Conversations.arc`, `Quests.arc`, `Scripts.arc`, `System.arc`, `menu.arc` ni los `Text_` de otros idiomas.

---

## Fase A · Base jugable

### ✅ 0.1 · Prueba de recursos
- Extractor propio de `.arc` (v3, LZ4), texturas `.tex` (DDS con mipmaps invertidos), modelos `.msh` y animaciones `.anm` (rotación = bind·conj(q), traslación = bind + delta, sin movimiento de raíz).
- Render sin pantalla (OpenGL/EGL) a 8 direcciones con la cámara del juego (50°): `tools/gdrender.py`, `tools/bake.py`.
- ✔ correr se ve bien en las 8 direcciones (revisado por el dueño).

### 🟡 0.2 · Prueba jugable
- `js/game.js`: joystick flotante, auto-ataque de espada, Golpe de Fuego, Onda de Fuerza, Barrera de Hojas, Blitz, Grito de Guerra (6 niveles), 8 pasivas (5 niveles), oleadas, hordas por minuto, élites dorados, jefe a los 4:30, orbes, pociones, imán, oro, barriles/cajas/jarrones, resultados con daño por habilidad, modo sin fin.
- ✔ prueba automática: partida, subir de nivel, pausa, jefe, victoria y derrota.

### 🟡 0.2.1 · APK y actualizador
- `app/src/main/java/.../MainActivity.java` (WebView en `https://grimdawn.offline/`, nada sale a internet salvo el actualizador), `Updater.java`, `InstallReceiver.java`: mismo sistema que Ragnarok Survivor.
- `.github/workflows/build-apk.yml`: prueba → compila → publica `build-N` con la APK, `contenido.json` y paquetes.
- Opciones (`js/opciones.js`, `js/ui-opciones.js`): resolución, efectos, límite de FPS, Hz de pantalla, ahorro de batería, zoom, sombras, luz, temblor; 5 volúmenes; joystick flotante/fijo y tamaño; vibración; orientación; actualizador.
- ✔ release build-1 publicada; las siguientes se instalan encima.

---

## Fase B · Urgente

### 🟡 0.2.2 · Pantalla horizontal panorámica + vertical
El juego pasa a pensarse para el teléfono **acostado** (pantalla ancha como un monitor, pero más alargada: 19.5:9, 20:9), que será el modo principal. De pie (vertical) sigue funcionando, pero ya no es el diseño base.
- **Arranque y orientación:** la APK abre en horizontal (`sensorLandscape`). Opción **Orientación**: Horizontal (por defecto) · Girar con el teléfono · Vertical. Girar a mitad de partida no reinicia la partida.
- **Cámara:** el tamaño del héroe se calcula con el lado corto de la pantalla, así se ve igual de grande acostado o de pie; en horizontal se ve más mundo a los lados. Las apariciones de enemigos y el despawn usan el área visible real (que no salgan dentro de la vista en pantallas muy anchas).
- **HUD horizontal:** vida y XP arriba a la izquierda, tiempo al centro, bajas y oro a la derecha, habilidades en fila abajo a la izquierda, barra de jefe centrada; nada tapa el centro de la acción.
- **Muesca y bordes redondeados:** márgenes seguros (`viewport-fit=cover` + `env(safe-area-inset-*)`) para que la cámara frontal no tape el HUD ni el joystick.
- **Ventanas en horizontal:** subir de nivel con las **3 cartas lado a lado**; menú en dos columnas (héroe a la izquierda, botones a la derecha); opciones con pestañas a la izquierda y contenido a la derecha; resultados en dos columnas. Botones de 44 px mínimo y sin scroll en 20:9.
- **Joystick:** el fijo se recoloca al girar; el flotante solo aparece en la mitad izquierda en horizontal (la derecha queda libre para botones futuros).
- **PC:** en monitores 16:9 y ultrawide se ve como en el teléfono acostado.
- ✔ prueba automática en 915×412 (horizontal) y 412×915 (vertical): menú, opciones, partida, subir de nivel, jefe y fin sin nada cortado; capturas de ambas.
- **Hecho:** APK en `sensorLandscape`; opción **Pantalla** en Opciones → Gráficos (Horizontal recomendada · Vertical · Girar con el teléfono; quien tenía «auto» pasa a horizontal); cámara escalada por el lado corto; apariciones y despawn según el área visible; márgenes seguros de la muesca; menú, subir de nivel (3 cartas lado a lado), opciones (pestañas a la izquierda) y resultados en dos columnas; joystick flotante solo en la mitad izquierda en horizontal.

### ⬜ 0.2.3 · Ajustes de la prueba jugable
- Lo que reportes de tus partidas en el celular: dificultad por minuto, curva de experiencia, daño de cada habilidad, sensación del joystick, tamaño del héroe y de los enemigos, legibilidad de los números.
- Héroe que se distinga mejor del suelo (contorno sutil o más luz), si hace falta.
- ✔ simulación de 5 min con bot: nivel 12-18 al llegar al jefe, sin morir antes del minuto 2 sin mejoras defensivas.

### 🟡 0.3.0 · Sonido real
- Extraer de `Sound.arc`: espada (corte, golpe), fuego, onda, blitz, grito, golpe recibido, muerte y ataque de cada enemigo, subir de nivel, poción, oro, botones; música de menú, combate y jefe; ambiente de bosque y viento.
- Convertir a `.ogg` en `assets/sfx/` y `assets/music/`, listados en `manifest.json` (`sounds`, `music`); `js/audio.js` ya está listo (5 buses de volumen, variación de tono, límite para no saturar con cientos de enemigos).
- ✔ cada habilidad y cada enemigo con sonido; los volúmenes de Opciones se respetan; silencio al minimizar.
- **Hecho** (`tools/bake_sounds.py`, 32 efectos con 1-4 variantes y 7 temas, 14.6 MB): espada y golpes (carne y hueso), Golpe de Fuego, Ola de Fuerza, Barrera de Cuchillas, Blitz y Grito de Guerra (con su grito), herido y muerte del héroe, gruñidos, ataques y muertes de cada enemigo, aviso de jefe (Némesis), barriles al romperse, oro, poción, imán, subir de nivel y botones. Música: Devil's Crossing (menú), Infested Farmland y Headed Out alternándose (combate), tema de jefe Loggy, remates de victoria y derrota. Ambiente de bosque de día con su propio volumen. Nombres oficiales: Ola de Fuerza, Barrera de Cuchillas, Condicionamiento Militar, Caminante Muerto, Guerrero Esqueleto, Rechinador Lomóseo, Sabueso Abisal.

### 🟡 0.3.1 · Escenario de Grim Dawn
- Hornear de `Level Art.arc` árboles, troncos, rocas, ruinas, cercas, carretas y tumbas del Acto 1 como sprites con profundidad y sombra.
- Terreno con mezcla de 2-3 texturas por zona (`Terrain Textures.arc`), caminos de tierra, charcos.
- Los objetos grandes **estorban el paso** del héroe y de los enemigos (rodeo simple).
- Iluminación: niebla baja, partículas de polvo/hojas, luz del héroe; mapa "Alrededores de Devil's Crossing".
- ✔ 300 enemigos con escenario a 60 FPS o más en el celular; nadie queda atorado más de 2 s.
- **Hecho** (`tools/bake.py` → `bake_scenery`, `js/escenario.js`): 31 objetos horneados de Level Art (6 árboles, tronco, tocón, 3 arbustos, 4 rocas y menhir, lápidas, tumbas, columna, muro, estatua, carreta rota, espantapájaros, pajar, ataúdes, huesos, cadáveres de vaca y caballo, cerca, pozo). El mundo se genera por trozos de 1100 px con semilla por partida: bosquecillos, rocas, y lugares especiales (cementerio, ruinas, granja abandonada, pozo, carreta, menhires); manchas de los otros suelos con borde suave; árboles, rocas y ruinas estorban el paso (los enemigos los rodean); lo que tapa al héroe se vuelve transparente; niebla baja en movimiento.

### 🟡 0.3.2 · Guardado, Santuario y Registro
- Guardado en el teléfono (`gds-guardado`): oro acumulado, récords por mapa, enemigos derrotados por tipo, partidas, tiempo total.
- Pantalla de estadísticas en el menú; exportar/importar respaldo (en la APK con el selector de archivos, como Ragnarok Survivor).
- ✔ el progreso sobrevive a cerrar la app y a las actualizaciones.
- **Hecho** (`js/guardado.js`, `gds-guardado`): el oro de cada partida se suma al terminar; **Santuario** con 9 mejoras permanentes (Condicionamiento, Filo de Cairn, Piel de Hierro, Paso del Errante, Mano de Rover, Saber de los Antiguos, Fortuna del Mercader, Sangre Persistente y Favor de Dreeg = revivir una vez) y botón para recuperar todo el oro; **Registro** con récords (tiempo, nivel, bajas), partidas, victorias, tiempo jugado, oro ganado y bajas por enemigo; exportar/importar respaldo (selector de archivos en la APK); el mejor tiempo de la 0.2 se conserva.

---

## Fase C · Núcleo del juego

### 🟡 0.4.0 · Las 6 maestrías + cámara
- Soldado, Demolicionista, Ocultista, Hoja Nocturna, Arcanista y Chamán: elegir al empezar, 6-8 habilidades automáticas cada una (Golpe de Fuego, Granada Térmica, Descarga Funesta, Arco de Hojas, Misil Replicante de Panetti, Enjambre Devorador…) y sus pasivas.
- Efectos originales de `FX.arc` (reemplazan los provisionales), sprites del héroe con el arma de cada maestría (pistola, foco, dos dagas, arma a dos manos).
- Tipos de daño de Grim Dawn: físico, perforante, fuego, frío, rayo, ácido, vitalidad, caos y éter, con resistencias por enemigo.
- ✔ cada maestría jugable de principio a jefe.
- **Hecho:** motor de habilidades por tipos (`arco`, `proj`, `onda`, `nova`, `dash`, `lobo`, `cielo`, `cadena`, `zona`, `aura`, `orbit`, `torreta`, `mascota`, `buff`, `onhit`) con nivel 1-6 (+25% daño, −8% enfriamiento, saltos en el 3 y el 6). 36 habilidades con nombres oficiales:
  - **Soldado** (espada y escudo): Ataque de espada, Ola de Fuerza, Grito de Guerra, Blitz, Hoja en Arco, Ira de Oleron.
  - **Demoledor** (pistola): Disparo de pistola, Golpe de Fuego, Granada, Lata Bomba, Trampa de Mortero, Mina de Termita.
  - **Ocultista** (heroína, cetro y foco): Descarga de Caos, Invocar Familiar (cuervo), Invocar Sabueso Infernal, Plaga Sangrienta, Sello de Consumo, Maldición de Debilidad.
  - **Hoja de la Noche** (heroína, dos espadas): Cuchillas Dobles, Barrera de Cuchillas, Cuchillas Fantasmales, Anillo de Acero, Golpe de las Sombras, Trampa de Cuchillas.
  - **Arcanista** (cetro y foco): Descarga Arcana, Misil Replicador de Panetti, Fragmento de Cielo de Trozan, Tempestad de Callidor, Rayo Etéreo de Albrecht, Congelación de Olexra.
  - **Chamán** (hacha a dos manos): Hachazo, Tótem de Tormenta, Enjambre Devorador, Invocar Espinas de Brezo, Golpe Primigenio, Viento Demoníaco.
- 5 héroes nuevos horneados (pistola, cetro y foco, dos espadas, hacha a dos manos; 2 con la heroína), 3 mascotas (cuervo, sabueso infernal, gólem de brezo), mortero, tótem, mina, granada y lata de `FX.arc`; 30 texturas de efectos originales (fuego, explosión, rayos, hielo, cuchillas, runas, enjambre…) y 34 sonidos nuevos de las 6 clases.
- Los sistemas de partículas `.pfx` no se interpretan todavía: los efectos se arman con las texturas originales de esos mismos sistemas.
- **Cámara:** botón en pantalla con 4 distancias (Cerca, Normal, Lejos, Muy lejos), rueda del ratón y pellizco con dos dedos; se guarda en Opciones.

### 🟡 0.4.3 · Bestiario del Acto 1
- **12 enemigos nuevos** horneados de `Creatures.arc`, con nombre oficial de `Text_ES.arc` y voces de `Sound.arc`: Weavil Dermáptero (enjambre), Garrarroca Arkoviano (vuela sobre los obstáculos), Sabueso Contaminado (manada, deja charcos de veneno), Brujo Esqueleto (dispara y mantiene distancia), Colmillo de Piedra (embestida con aviso en el suelo), Reanimador (levanta Caminantes Muertos), Ghul (se lanza encima), Caballero Esqueleto (armadura), Carnicero Mutante (te empuja), Espantapájaros Maldito (invoca Cuervos), Corpulento Carnal (tanque que embiste).
- **Héroes con nombre:** cada 70-100 s sale uno con su nombre oficial (Tenebris, Gornax, Rompehuesos…) y un afijo (Veloz, Flamígero, Congelante, Enfermizo, Electrificado, Regenerador, Imparable, Defensor…). Al morir sueltan un cofre: oro, vida y un nivel.
- **Jefes:** Kalis Ka, el Cazador de Huesos a los 5:00 (intermedio, suelta cofre) y el **Alcaide Krieg** a los 9:30: onda de éter, golpe de escudo; a media vida muta (fase 2) con ráfagas de púas, pisotón y charcos de éter. Vencerlo da la victoria.
- Partida de 10 minutos, hordas nuevas y peso de aparición por enemigo.
- Los sprites de enemigos se cargan 25 s antes de que salgan y se sueltan cuando dejan de salir (menos memoria).
- ✔ prueba automática: aparecen todos, el héroe con nombre, los dos jefes y la victoria al vencer a Krieg.
- Queda para después: esqueletos arqueros y con rifle (necesitan armas de criatura), zombis que explotan, trolls (Acto 2), arpías.

### ⬜ 0.5.0 · Botín, inventario y atributos 🗂
- Rarezas y colores originales (común, mágico, raro, épico, legendario), afijos y stats reales de `database.arz`.
- 13 huecos de equipo con íconos de `Items.arc`; comparar, equipar lo mejor, vender sobrantes.
- Puntos de atributo: Físico, Astucia y Espíritu; interfaz con estilo de Grim Dawn (`UI.arc`) y nombres oficiales en español (`Text_ES.arc`).
- ✔ el botín cambia de verdad cómo juega el héroe.

### ⬜ 0.5.1 · Equipo visible
- Variantes del sprite del héroe por pieza (pecho, casco, hombreras, piernas) y por arma, horneadas en capas que se combinan sin re-renderizar todo.
- ✔ cambiar una pieza cambia el sprite en las 8 direcciones y en todas las animaciones.

### ⬜ 0.6.0 · Doble maestría
- Al nivel 10 se elige una segunda maestría: 36 combinaciones con su nombre original y habilidades de ambas.
- ✔ cualquier combinación funciona y se guarda.

### ⬜ 0.6.1 · Devociones
- Constelaciones de Devoción como árbol permanente entre partidas, con puntos por santuarios y jefes; habilidades de devoción que se disparan solas.
- ✔ el progreso de devociones se guarda y se nota en la siguiente partida.

---

## Fase D · Contenido

### ⬜ 0.7 · Devil's Crossing y campaña Acto 1-2
- Ciudad base (sin enemigos) con herrero (fabricar y aumentar equipo), mercader, cofre compartido y portal a los mapas.
- Mapas de 15-30 min con jefe final: Burrwitch, Colinas Arkovianas, Antigua Arkovia, hasta El Guardián (The Warden).
- Facciones con reputación (Devil's Crossing, Rovers, Legión Negra…) y sus recompensas.

### ⬜ 0.8 · Crisol como survivor sin fin 🗂
- Oleadas del Crisol adaptadas, bendiciones, estandartes de apoyo y tabla de récords.

### ⬜ 0.9 · Expansiones 🗂
- Maestrías nuevas, enemigos, mapas, sets y jefes de las tres expansiones; Némesis.

### ⬜ 0.10 · Colección
- Enciclopedia de enemigos con bonos por bajas, logros con títulos, desbloqueos de maestrías y mapas.

### ⬜ 0.11 · Dificultades
- Normal, Élite y Definitiva: más vida, daño y resistencias de los enemigos a cambio de mejor botín.

---

## Fase E · Cierre

### ⬜ 0.98 · Optimización
- Dibujo por WebGL (instancias) para 500+ enemigos con efectos, atlas de sprites, carga progresiva de recursos, sin tirones por recolección de memoria.
- ✔ 500 enemigos a la frecuencia de la pantalla en tu celular de 120 Hz.

### ⬜ 0.99 · Pulido final y pruebas del dueño
- Balance completo y FPS en celular y PC con TODO el contenido dentro; arreglos de lo que salga; textos revisados.

### ⬜ 1.0 · Versión estable
- Solo se publica cuando todo lo anterior esté completo y probado.

---

## 🔵 Después de la 1.0
- **Modo clásico:** port fiel ARPG de Grim Dawn (cámara isométrica, campaña normal, sin oleadas).
- Reescalado de texturas (versión mejorada, la original queda por defecto).
- Reinos Destrozados (Shattered Realm) como pisos progresivos; eventos semanales con jefes rotativos.

## Riesgos
- Formatos propios de Crate: `.msh`, `.anm` y `.tex` ya están descifrados; faltan los de efectos (`.pfx`), sonido y mapas (`.map`/`.lvl`), que podrían costar más.
- Equipo visible (0.5.1) multiplica los sprites: se hornea por capas para no inflar la APK sin control.
- `Sound.arc` pesa 1.41 GB: se convierte solo lo que usa el juego, a `.ogg`, para que la APK no crezca de más.
