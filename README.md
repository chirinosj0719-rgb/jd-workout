# JD Workout

App personal de entrenamiento y nutrición de JD. Es una PWA en español: se instala en el iPhone desde Safari, funciona sin internet y guarda todo en el teléfono (sin login, sin servidor).

- **Para publicarla e instalarla en el iPhone:** lee [COMO-PUBLICAR.md](COMO-PUBLICAR.md).
- **Para probarla en la computadora:** `npm install` y luego `npm run dev`. Abre la dirección que aparece.

## Qué hace

| Pantalla | Qué tiene |
|---|---|
| **Con el profe** | En Hoy, *Sesión con el profe* empieza vacía: agregas cada ejercicio cuando te lo manda (buscas o creas uno nuevo con su músculo y equipo). Al terminar, *Guardar como rutina* la deja en Rutina para repetirla. Ya viene *Profe 1* (remo en polea, jalón al pecho, curl barra Z, tríceps con cuerda, curl predicador en máquina, press de hombro en máquina, pec deck). Los días con el profe no mueven la rotación ni cuentan como falta. |
| **Hoy** | La sesión que toca según el día (o Correr / Descanso), elegir otra sesión (con la siguiente de tu rotación y las que te faltaron), tira de la semana, racha de semanas cumplidas, proteína vs. meta con cuánto poner en cada comida que queda, agua, checklist de hábitos, alertas inteligentes ("Para ti") y resumen semanal los domingos. |
| **Sesión** | Tarjetas de ejercicio con series, rango, indicación, aviso de seguridad con barra, "Ver en TikTok" / "Ver en YouTube", videos guardados primero, peso y repeticiones por serie, lo que hiciste la vez anterior debajo, sugerencia de subir peso, aviso de estancamiento, calculadora de discos, notas por ejercicio, calentamiento, reordenar / saltar / agregar ejercicios y series, temporizador de descanso (60–120 s) con pitido, hora estimada de fin y pantalla siempre encendida. Si cierras la app, al volver sigues donde estabas. |
| **Rutina** | La semana completa con récords por ejercicio, empezar cualquier día, editor (agregar, quitar, reordenar, editar sin perder historial, crear días y ejercicios nuevos, restaurar la rutina original). |
| **Comida** | Las 4 comidas + extra con palmas / puños / manos / pulgares, proteína estimada con barra hacia 120–150 g (automática según tu último peso), metas de porciones con el recorte de carbohidrato, +1 huevo / +1 scoop, favoritas con un toque, repetir comidas de ayer, agua, hábitos y horas de sueño. |
| **Progreso** | Semana (resumen, meta, series por músculo vs. plan, hábitos, "Lo que noté"), Mes (cumplimiento, récords, gráficos de series, volumen y proteína por semana), Calendario (pesas, correr, descanso y faltas) y Ejercicios (récord, 1RM estimado, tendencia, estancados → detalle con gráficos de peso máximo y volumen). |
| **Más** | Correr (cronómetro con vueltas e intervalos trote/caminata con pitido, registro con ritmo automático, historial y gráficos semanales de km y ritmo), Cuerpo (peso con media móvil de 7 días, cintura, fotos solo en el teléfono, comparar primera vs. última), Videos guardados, Historial, Guía (lo esencial del PDF), Respaldo (JSON) y Ajustes (descanso, metas, semana ligera, proteína, agua, hábitos, recordatorios en el calendario, número en el ícono). |

### Reglas inteligentes (sin IA externa, con pruebas)

| Regla | Cuándo salta |
|---|---|
| Subir peso | Completaste todas las series en el tope del rango: +2.5 kg con barra, +1 a 2 kg con mancuerna, un escalón en máquina/polea, "más difícil" en peso corporal, +5 s en ejercicios de tiempo. El peso sugerido aparece ya puesto en la serie. |
| Estancamiento | 3 sesiones sin mejorar ni peso ni repeticiones frente a la anterior a esas 3. Con consejos. |
| Recuperación | En una sesión bajan las repeticiones por serie (sin haber subido peso) en la mayoría de ejercicios → botón para programar una semana ligera (1 serie menos por ejercicio). |
| Ritmo de bajada | Con la media semanal de peso: avisa si bajas más de 0.4 kg/semana o si estás subiendo. |
| Cintura | No baja en 3 semanas → botón para aplicar "1 mano de carbohidrato menos en una comida más". |
| Proteína | A las 6 p. m. (configurable) vas por debajo del 60% de la meta. |
| Codo derecho | La molestia (que anotas al terminar sesiones de brazos) va en aumento → recorta el viernes, como dice tu plan. |
| Trote/caminata | Sugiere el siguiente intervalo según cómo te sentiste la última vez. |
| Según la hora | Pre-entreno antes de entrenar, ventana de 2 h post-entreno, agua atrasada, dormiste menos de 6 h en día de pesas. |
| Recordatorios | Pesarte (7 días), medir cintura (14), fotos del inicio, respaldo (14). |
| Lo que noté | En la semana y el mes: ejercicios donde más mejoraste (1RM est.), músculos con pocas series, días en la meta de proteína, constancia con la creatina, sueño promedio, km vs. periodo anterior. |

### Sobre el GPS

En una PWA en iPhone, iOS congela el JavaScript cuando bloqueas la pantalla o cambias de app, así que el GPS deja de medir. No es confiable para medir una carrera, por eso la app usa registro manual (los km los sacas del reloj, Strava o el mapa) más un cronómetro que calcula el tiempo con la hora de inicio: aunque bloquees el teléfono, el tiempo sale bien.

## Plan técnico

### Stack

React 19 + Vite 8 + TypeScript, Tailwind CSS 4, Dexie 4 (IndexedDB), vite-plugin-pwa (offline e instalable), Recharts 3 (gráficos, cargados aparte para que la app abra rápido) y Vitest (pruebas).

### Carpetas

```
src/
  db/          types.ts (modelo), db.ts (Dexie + ajustes), seed.ts (rutina del PDF)
  lib/         calc.ts (ritmo, proteína, volumen, 1RM, discos), rules.ts (reglas inteligentes),
               stats.ts (récords, resúmenes, racha, calendario, "Lo que noté"), sessions.ts,
               backup.ts, ics.ts (recordatorios y número en el ícono), timer.tsx (descanso global),
               sound.ts (pitido, vibración, pantalla encendida), hooks.ts, nav.tsx, dates.ts
  components/  ui.tsx (botones, tarjetas, contadores, hojas), Summary.tsx, ErrorBoundary.tsx
  screens/     Today, Session, SessionDetail, Routine, EditRoutine, Food, Run, Body,
               Progress, ExerciseDetail, History, Videos, More, Settings, Backup, Guide
  lib/*.test.ts  pruebas de reglas, cálculos, respaldo y recordatorios
```

### Tablas (Dexie / IndexedDB)

| Tabla | Clave | Qué guarda |
|---|---|---|
| `exercises` | id | Movimiento: nombre, equipo, músculo, reps o tiempo, búsqueda de TikTok/YouTube. El historial apunta a su id, así renombrarlo no borra nada. |
| `days` | id | Días de la rutina: nombre, día de la semana, tipo (pesas / correr / descanso), orden. |
| `items` | id (índice dayId) | Ejercicio dentro de un día: series, rango, indicación, orden. |
| `sessions` | id (índices date, status) | Sesión con una copia de sus ejercicios y series (peso, reps, hecha), duración, volumen, energía, codo, notas. `status: active` permite retomarla. |
| `runs` | id | Fecha, minutos, km, trote/caminata, sensación, vueltas, notas. |
| `meals` | `fecha:comida` | Texto y porciones con la mano por comida. |
| `dayLogs` | fecha | Agua, hábitos, proteína extra, horas de sueño. |
| `body` | id | Peso y/o cintura por fecha. |
| `photos` | id | Fotos de progreso (comprimidas a 1080 px), solo en el teléfono. |
| `videos` | id (índice exerciseId) | Links guardados con nota. |
| `favorites` | id | Comidas favoritas. |
| `kv` | key | Ajustes y estado (alertas ocultadas, último ajuste de carbohidrato…). |

## Diseño (Liquid Glass)

Todo el sistema vive en `src/index.css` y `src/components/ui.tsx`:

- **Fondo:** luz ambiental fija (lima, cian, verde) detrás de todo.
- **`glass`** para tarjetas: vidrio translúcido sin blur, para que el scroll vaya fluido.
- **`glass-chrome`** para lo que flota: blur y saturación en la barra de pestañas, la cabecera, las hojas, el descanso y los avisos.
- **`rim`:** borde de luz especular.
- **`liquid-lime` / `liquid-sky` / `liquid-green`:** botones "líquidos".
- **Los grises de Tailwind redefinidos como blancos translúcidos** (`--color-neutral-800`, etc.): cualquier `bg-neutral-800` ya es vidrio.
- **Movimiento:**
  - curvas fuertes (`--ease-out`, `--ease-drawer`) y resortes calculados con `linear()` (`--ease-spring`, `--ease-bouncy`);
  - respuesta al apoyar el dedo (`scale(0.97)`);
  - la lente de la barra de pestañas se desliza con resorte;
  - las hojas se cierran arrastrando hacia abajo (también con un movimiento rápido);
  - el ✓ de la serie se dibuja con un rebote;
  - anillos y barras se llenan al aparecer;
  - los números suben en el resumen;
  - los récords entran con rebote.
- **Accesibilidad:** con *reducir movimiento* solo quedan fundidos; con *reducir transparencia*, superficies sólidas.

## Comandos

| Comando | Para qué |
|---|---|
| `npm run dev` | Probar en la computadora (y en el celular en la misma wifi, con la IP que muestra). |
| `npm test` | Correr las pruebas. |
| `npm run build` | Generar la versión para publicar en `dist/`. |
| `npm run preview` | Ver la versión publicable en local. |
