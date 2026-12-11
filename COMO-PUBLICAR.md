# Cómo publicar JD Workout gratis e instalarla en tu iPhone

No necesitas saber programar. Hay tres caminos: elige **uno**.

| Camino | Qué tan fácil | Se actualiza solo cuando cambio la app |
|---|---|---|
| **A. Vercel desde la computadora** | El más rápido: 1 comando | No: repites el comando |
| **B. Vercel + GitHub** | 15 minutos la primera vez | Sí |
| **C. GitHub Pages** (ya activo) | Ya está hecho | Con `npm run deploy` |

**Ya está publicada con el camino C:** https://chirinosj0719-rgb.github.io/jd-workout/ — los caminos A y B solo si algún día prefieres Vercel.

---

## A. Vercel desde la computadora (el más rápido)

1. Abre una terminal en la carpeta `JD WORKOUT`. En VS Code: menú **Terminal → New Terminal**.
2. Escribe esto y presiona Enter:
   ```
   npx vercel --prod
   ```
3. La primera vez te pide iniciar sesión: elige **Continue with GitHub** o **Continue with Email** y sigue lo que te dice el navegador (es gratis).
4. Te hace unas preguntas. Responde así:
   - *Set up and deploy?* → **Y**
   - *Which scope?* → Enter (tu cuenta)
   - *Link to existing project?* → **N**
   - *Project name?* → `jd-workout`
   - *In which directory is your code located?* → Enter (`./`)
   - *Want to modify these settings?* → **N** (Vercel detecta Vite solo)
5. Al terminar, te muestra un link que dice **Production: https://…vercel.app**. Ese es tu link.

Cada vez que cambiemos algo de la app, vuelves a escribir `npx vercel --prod` y listo.

---

## B. Vercel + GitHub (se actualiza solo)

### 1. Sube la carpeta a GitHub
1. Crea una cuenta en [github.com](https://github.com) (gratis).
2. Instala **GitHub Desktop** desde [desktop.github.com](https://desktop.github.com) e inicia sesión.
3. En GitHub Desktop: **File → Add local repository** → elige la carpeta `JD WORKOUT`. Si dice que no es un repositorio, toca **create a repository** → **Create repository**.
4. Arriba a la izquierda verás los archivos. Escribe un resumen abajo (por ejemplo "primera versión") y toca **Commit to main**.
5. Toca **Publish repository**. Puedes dejar marcado **Keep this code private**.

### 2. Conecta Vercel
1. Entra a [vercel.com](https://vercel.com) → **Sign Up** → **Continue with GitHub**.
2. Toca **Add New… → Project**.
3. Busca `JD-WORKOUT` y toca **Import**.
4. No cambies nada (Vercel reconoce Vite) y toca **Deploy**.
5. En 1 minuto te da tu link: **Visit** → copia la dirección.

Desde ahora, cada vez que cambiemos la app: en GitHub Desktop **Commit to main** → **Push origin**, y Vercel la publica sola en 1 minuto.

---

## C. GitHub Pages (el que ya está activo)

**Tu app ya está publicada en: https://chirinosj0719-rgb.github.io/jd-workout/**

El código está en https://github.com/chirinosj0719-rgb/jd-workout (público: ahí no hay datos tuyos, tus datos viven solo en el teléfono).

Para publicar una versión nueva después de cambiar algo, abre una terminal en la carpeta y escribe:
```
npm run deploy
```
Corre los tests, arma la app y la sube a la rama `gh-pages`. En 1–2 minutos el link muestra la versión nueva.

---

## Instalarla en el iPhone

1. Abre tu link en **Safari** (tiene que ser Safari, no Chrome).
2. Espera a que cargue la pantalla **Hoy**.
3. Toca el botón **Compartir** (el cuadrado con la flecha hacia arriba, abajo al centro).
4. Baja y toca **Agregar a pantalla de inicio** → **Agregar**.
5. Aparece el ícono **JD Workout** (fondo negro con una mancuerna verde). **Desde ahora ábrela siempre desde ese ícono.**

### Comprueba que funciona sin internet
1. Abre la app desde el ícono una vez con internet (así se guarda en el teléfono).
2. Ciérrala, activa el **modo avión** y vuelve a abrirla: debe abrir normal, con tu sesión de hoy.

### Primeros pasos dentro de la app
1. **Más → Ajustes → Recordatorios:** pon tu hora de entrenar y toca **Agregar recordatorios a mi calendario** (elige *Calendario* o *Agregar todo*). Así el iPhone te avisa de entrenar, la creatina, pesarte y medir la cintura, aun sin internet. Si desde el ícono no se abre el calendario, hazlo una vez desde Safari con el mismo link.
2. **Más → Ajustes:** activa **Número en el ícono** si quieres ver cuántas cosas te faltan hoy (te pedirá permiso de notificaciones).
3. **Más → Cuerpo:** anota tu cintura y tómate las fotos del inicio.
4. **Más → Respaldo:** exporta un respaldo cada 2 semanas (la app te lo recuerda) y guárdalo en Archivos o mándatelo por WhatsApp.

### Cosas que conviene saber
- **Tus datos viven solo en el teléfono.** Safari y el ícono guardan datos por separado: si pruebas en Safari y luego instalas, empiezas de cero en el ícono. Usa siempre el ícono.
- **Si cambias de iPhone o borras los datos de Safari**, se pierde todo salvo que tengas un respaldo. En el teléfono nuevo: instala la app y ve a **Más → Respaldo → Importar**.
- **Actualizaciones:** cuando publiquemos una versión nueva, ciérrala y ábrela (a veces dos veces) para que tome los cambios. Tus datos no se tocan.
- **Vibración:** en iPhone las apps web no pueden vibrar; al terminar el descanso suena un pitido (sube el volumen y quita el modo silencio).
- **Pantalla:** durante la sesión y al correr, la app mantiene la pantalla encendida para que el temporizador suene a tiempo. Si la bloqueas, el tiempo se sigue contando bien, pero el pitido no suena hasta que la vuelvas a abrir.
