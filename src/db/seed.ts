// Rutina inicial de JD (del PDF "Rutina tren superior y guía de comida").
import type { Exercise, Favorite, RoutineDay, RoutineItem, Settings } from './types'

export const SEED_EXERCISES: Exercise[] = [
  { id: 'flexiones', name: 'Flexiones', equipment: 'corporal', muscle: 'pecho', kind: 'reps', tiktokQuery: 'flexiones técnica correcta' },
  { id: 'press-banca', name: 'Press banca', equipment: 'barra', muscle: 'pecho', kind: 'reps', tiktokQuery: 'press banca técnica correcta', barbellSafety: true },
  { id: 'press-inclinado', name: 'Press banca inclinado', equipment: 'barra', muscle: 'pecho', kind: 'reps', tiktokQuery: 'press inclinado técnica', barbellSafety: true },
  { id: 'fondos-pecho', name: 'Fondos para pecho', equipment: 'corporal', muscle: 'pecho', kind: 'reps', tiktokQuery: 'fondos para pecho técnica' },
  { id: 'aperturas-polea', name: 'Aperturas en polea, media e inferior', equipment: 'polea', muscle: 'pecho', kind: 'reps', tiktokQuery: 'cruce de poleas pecho inferior' },
  { id: 'press-frances', name: 'Press francés', equipment: 'barra', muscle: 'triceps', kind: 'reps', tiktokQuery: 'press francés barra z técnica' },
  { id: 'ext-triceps-cabeza', name: 'Extensión de tríceps sobre la cabeza', equipment: 'polea', muscle: 'triceps', kind: 'reps', tiktokQuery: 'extensión tríceps sobre la cabeza' },
  { id: 'ext-triceps-supino', name: 'Extensión de tríceps con agarre supino', equipment: 'polea', muscle: 'triceps', kind: 'reps', tiktokQuery: 'extensión tríceps agarre supino polea' },
  { id: 'ext-triceps-polea', name: 'Extensión de tríceps en polea', equipment: 'polea', muscle: 'triceps', kind: 'reps', tiktokQuery: 'extensión de tríceps en polea' },
  { id: 'remo-barra', name: 'Remo con barra', equipment: 'barra', muscle: 'espalda', kind: 'reps', tiktokQuery: 'remo con barra técnica correcta', barbellSafety: true },
  { id: 'dominadas', name: 'Dominadas', equipment: 'corporal', muscle: 'espalda', kind: 'reps', tiktokQuery: 'dominadas para principiantes' },
  { id: 'remo-unilateral', name: 'Remo unilateral con mancuerna', equipment: 'mancuerna', muscle: 'espalda', kind: 'reps', tiktokQuery: 'remo unilateral con mancuerna' },
  { id: 'jalon-pecho', name: 'Jalón al pecho', equipment: 'maquina', muscle: 'espalda', kind: 'reps', tiktokQuery: 'jalón al pecho técnica correcta' },
  { id: 'encogimientos', name: 'Encogimientos de hombros', equipment: 'mancuerna', muscle: 'trapecio', kind: 'reps', tiktokQuery: 'encogimientos de hombros trapecio' },
  { id: 'curl-predicador', name: 'Curl predicador', equipment: 'barra', muscle: 'biceps', kind: 'reps', tiktokQuery: 'curl predicador técnica' },
  { id: 'curl-inclinado', name: 'Curl en banco inclinado', equipment: 'mancuerna', muscle: 'biceps', kind: 'reps', tiktokQuery: 'curl banco inclinado técnica' },
  { id: 'curl-martillo', name: 'Curl martillo', equipment: 'mancuerna', muscle: 'biceps', kind: 'reps', tiktokQuery: 'curl martillo técnica' },
  { id: 'curl-muneca-polea', name: 'Curl de muñeca en polea', equipment: 'polea', muscle: 'antebrazo', kind: 'reps', tiktokQuery: 'curl de muñeca en polea antebrazo' },
  { id: 'curl-invertido', name: 'Curl invertido', equipment: 'barra', muscle: 'antebrazo', kind: 'reps', tiktokQuery: 'curl invertido antebrazo' },
  { id: 'ext-muneca', name: 'Extensión de muñeca', equipment: 'mancuerna', muscle: 'antebrazo', kind: 'reps', perSide: true, tiktokQuery: 'extensión de muñeca con mancuerna' },
  { id: 'press-militar', name: 'Press militar', equipment: 'barra', muscle: 'hombros', kind: 'reps', tiktokQuery: 'press militar técnica correcta', barbellSafety: true },
  { id: 'elev-frontales', name: 'Elevaciones frontales', equipment: 'mancuerna', muscle: 'hombros', kind: 'reps', tiktokQuery: 'elevaciones frontales técnica' },
  { id: 'elev-laterales', name: 'Elevaciones laterales', equipment: 'mancuerna', muscle: 'hombros', kind: 'reps', tiktokQuery: 'elevaciones laterales técnica correcta' },
  { id: 'fly-posterior', name: 'Fly posterior', equipment: 'maquina', muscle: 'hombros', kind: 'reps', tiktokQuery: 'fly posterior deltoides técnica' },
  { id: 'face-pull', name: 'Face pull', equipment: 'polea', muscle: 'hombros', kind: 'reps', tiktokQuery: 'face pull técnica' },
  { id: 'elev-piernas', name: 'Elevaciones de piernas en silla romana', equipment: 'corporal', muscle: 'abdomen', kind: 'reps', tiktokQuery: 'elevación de piernas silla romana' },
  { id: 'crunch-polea', name: 'Crunch en polea con peso', equipment: 'polea', muscle: 'abdomen', kind: 'reps', tiktokQuery: 'crunch en polea técnica' },
  { id: 'mountain-climbers', name: 'Mountain climbers', equipment: 'corporal', muscle: 'abdomen', kind: 'time', tiktokQuery: 'mountain climbers técnica' },
  // agregados con el profe (sesión del 10 de diciembre)
  { id: 'remo-polea', name: 'Remo sentado en polea', equipment: 'polea', muscle: 'espalda', kind: 'reps', tiktokQuery: 'remo sentado en polea técnica correcta', youtubeQuery: 'remo sentado en polea técnica' },
  { id: 'curl-barra-z', name: 'Curl con barra Z', equipment: 'barra', muscle: 'biceps', kind: 'reps', tiktokQuery: 'curl con barra z técnica correcta' },
  { id: 'ext-triceps-cuerda', name: 'Extensión de tríceps con cuerda', equipment: 'polea', muscle: 'triceps', kind: 'reps', tiktokQuery: 'extensión de tríceps con cuerda en polea técnica' },
  { id: 'curl-predicador-maquina', name: 'Curl predicador en máquina', equipment: 'maquina', muscle: 'biceps', kind: 'reps', tiktokQuery: 'curl predicador en máquina técnica' },
  { id: 'press-hombro-maquina', name: 'Press de hombro en máquina', equipment: 'maquina', muscle: 'hombros', kind: 'reps', tiktokQuery: 'press de hombro en máquina técnica' },
  { id: 'pec-deck', name: 'Aperturas en máquina (pec deck)', equipment: 'maquina', muscle: 'pecho', kind: 'reps', tiktokQuery: 'pec deck aperturas en máquina técnica' },
  // catálogo de máquinas que suelen usar los profes (para agregarlas rápido en la sesión)
  { id: 'press-pecho-maquina', name: 'Press de pecho en máquina', equipment: 'maquina', muscle: 'pecho', kind: 'reps', tiktokQuery: 'press de pecho en máquina técnica' },
  { id: 'remo-maquina', name: 'Remo en máquina', equipment: 'maquina', muscle: 'espalda', kind: 'reps', tiktokQuery: 'remo en máquina técnica correcta' },
  { id: 'jalon-cerrado', name: 'Jalón con agarre cerrado', equipment: 'maquina', muscle: 'espalda', kind: 'reps', tiktokQuery: 'jalón agarre cerrado triángulo técnica' },
  { id: 'elev-laterales-polea', name: 'Elevaciones laterales en polea', equipment: 'polea', muscle: 'hombros', kind: 'reps', perSide: true, tiktokQuery: 'elevaciones laterales en polea técnica' },
  { id: 'curl-polea', name: 'Curl de bíceps en polea', equipment: 'polea', muscle: 'biceps', kind: 'reps', tiktokQuery: 'curl de bíceps en polea técnica' },
  { id: 'prensa', name: 'Prensa de piernas', equipment: 'maquina', muscle: 'piernas', kind: 'reps', tiktokQuery: 'prensa de piernas técnica correcta' },
  { id: 'ext-cuadriceps', name: 'Extensión de cuádriceps', equipment: 'maquina', muscle: 'piernas', kind: 'reps', tiktokQuery: 'extensión de cuádriceps en máquina técnica' },
  { id: 'curl-femoral', name: 'Curl femoral sentado', equipment: 'maquina', muscle: 'piernas', kind: 'reps', tiktokQuery: 'curl femoral sentado técnica' },
  { id: 'sentadilla-smith', name: 'Sentadilla en Smith', equipment: 'maquina', muscle: 'piernas', kind: 'reps', tiktokQuery: 'sentadilla en máquina smith técnica' },
  { id: 'abductores', name: 'Abductores en máquina', equipment: 'maquina', muscle: 'gluteo', kind: 'reps', tiktokQuery: 'máquina de abductores técnica' },
  { id: 'aductores', name: 'Aductores en máquina', equipment: 'maquina', muscle: 'piernas', kind: 'reps', tiktokQuery: 'máquina de aductores técnica' },
  { id: 'pantorrillas', name: 'Elevación de pantorrillas', equipment: 'maquina', muscle: 'gemelos', kind: 'reps', tiktokQuery: 'elevación de pantorrillas técnica' },
  { id: 'hip-thrust', name: 'Hip thrust', equipment: 'barra', muscle: 'gluteo', kind: 'reps', tiktokQuery: 'hip thrust técnica correcta' },
  { id: 'peso-muerto-rumano', name: 'Peso muerto rumano', equipment: 'mancuerna', muscle: 'piernas', kind: 'reps', tiktokQuery: 'peso muerto rumano mancuernas técnica' },
  { id: 'zancadas', name: 'Zancadas con mancuernas', equipment: 'mancuerna', muscle: 'piernas', kind: 'reps', perSide: true, tiktokQuery: 'zancadas con mancuernas técnica' },
  { id: 'plancha', name: 'Plancha', equipment: 'corporal', muscle: 'abdomen', kind: 'time', tiktokQuery: 'plancha abdominal técnica correcta' },
  { id: 'abdominales', name: 'Abdominales en el suelo', equipment: 'corporal', muscle: 'abdomen', kind: 'reps', tiktokQuery: 'crunch abdominal técnica correcta' },
]

export const SEED_DAYS: RoutineDay[] = [
  { id: 'profe-1', name: 'Profe 1: espalda + brazos + hombro + pecho', weekday: null, type: 'gym', order: 0, note: 'Lo que hiciste con el profe el jueves 10 de diciembre. Pesos de referencia: remo y jalón 20–25 kg, curl con barra Z de 20 kg (10 por lado). Faltó un ejercicio que no recuerdas, entre el press de hombro y las aperturas: pregúntale al profe y agrégalo con Editar.' },
  { id: 'lunes', name: 'Pecho + tríceps', weekday: 1, type: 'gym', order: 1 },
  { id: 'martes', name: 'Espalda + bíceps + antebrazo', weekday: 2, type: 'gym', order: 2 },
  { id: 'miercoles', name: 'Correr hasta 1 h 30 min', weekday: 3, type: 'run', order: 3, note: 'Al inicio alterna trote y caminata (3 min trotando, 1 min caminando). Ritmo en el que puedas hablar con frases cortas.' },
  { id: 'jueves', name: 'Hombros + abdomen + antebrazo', weekday: 4, type: 'gym', order: 4 },
  { id: 'viernes', name: 'Brazos completos', weekday: 5, type: 'gym', order: 5, note: 'Codo derecho: si la molestia del tendón aumenta, lo primero que recortas es este día.' },
  { id: 'sabado', name: 'Descanso', weekday: 6, type: 'rest', order: 6 },
  { id: 'domingo', name: 'Descanso', weekday: 0, type: 'rest', order: 7 },
]

// [exerciseId, series, repMin, repMax, indicación]
type Row = [string, number, number, number, string]
const BIG: [number, number] = [8, 12]
const ISO: [number, number] = [10, 15]

const PLAN: Record<string, Row[]> = {
  'profe-1': [
    ['remo-polea', 3, 12, 15, 'Sentado, pies en los apoyos y rodillas un poco dobladas. Jala el agarre en U hacia la parte baja del pecho juntando los omóplatos, sin echarte para atrás.'],
    ['jalon-pecho', 3, 12, 15, 'Barra recta, muslos trabados bajo el rodillo. Pecho arriba y baja la barra hasta el pecho llevando los codos hacia abajo.'],
    ['curl-barra-z', 3, 12, 15, 'Parado, pies juntos, codos pegados al cuerpo. Sube sin balancearte y baja lento. Barra fija: anota el total que dice la barra.'],
    ['ext-triceps-cuerda', 3, 12, 15, 'Parado, codos pegados a los costados. Baja la cuerda y ábrela al llegar a la cintura; sube lento.'],
    ['curl-predicador-maquina', 3, 12, 15, 'Axilas y codos bien apoyados en el cojín. Sube y baja lento sin despegar los codos.'],
    ['press-hombro-maquina', 3, 12, 15, 'Espalda pegada al respaldo, agarres a la altura de los hombros. Empuja hacia arriba sin trabar los codos.'],
    ['pec-deck', 3, 12, 15, 'Brazos un poco doblados. Junta las manos al frente como un aplauso y vuelve lento.'],
  ],
  lunes: [
    ['flexiones', 2, 10, 20, 'Cuerpo en línea recta, pecho casi al piso. Para con 1–2 en reserva.'],
    ['press-banca', 3, ...BIG, 'Omóplatos juntos, baja la barra controlada a la parte baja del pecho.'],
    ['press-inclinado', 3, ...BIG, 'Banco a 30–45°, codos a unos 45° del cuerpo.'],
    ['fondos-pecho', 3, ...BIG, 'Torso inclinado hacia adelante; máquina asistida si no salen.'],
    ['aperturas-polea', 3, ...ISO, 'Brazos semiflexionados y fijos.'],
    ['press-frances', 3, ...ISO, 'Barra Z, codos quietos apuntando al techo.'],
    ['ext-triceps-cabeza', 3, ...ISO, 'Codos cerca de la cabeza, estira completo.'],
    ['ext-triceps-supino', 3, ...ISO, 'Polea, palmas hacia arriba, codos pegados.'],
    ['ext-triceps-polea', 3, ...ISO, 'Codos fijos a los costados.'],
  ],
  martes: [
    ['remo-barra', 3, ...BIG, 'Torso a unos 45°, espalda recta, barra al ombligo.'],
    ['dominadas', 3, ...BIG, 'Máquina asistida si no sale ninguna.'],
    ['remo-unilateral', 3, ...BIG, 'Lleva el codo hacia la cadera.'],
    ['jalon-pecho', 3, ...BIG, 'Pecho arriba, sin balancearte.'],
    ['encogimientos', 4, ...ISO, 'Brazos rectos, sube hacia las orejas y baja lento.'],
    ['curl-predicador', 3, ...ISO, 'Brazo apoyado completo, sin rebotar.'],
    ['curl-inclinado', 3, ...ISO, 'Banco a 45–60°, sin adelantar los codos.'],
    ['curl-martillo', 3, ...ISO, 'Palmas mirándose, codos quietos.'],
    ['curl-muneca-polea', 2, ...ISO, 'Palma arriba, solo se mueve la muñeca.'],
    ['curl-invertido', 2, ...ISO, 'Barra Z con palmas abajo, codos quietos.'],
    ['ext-muneca', 2, ...ISO, 'Palma abajo, solo se mueve la muñeca. 2 series por brazo.'],
  ],
  jueves: [
    ['press-militar', 4, ...BIG, 'Abdomen apretado, sin arquear la espalda.'],
    ['elev-frontales', 3, ...ISO, 'Hasta la altura de los hombros, sin balancearte.'],
    ['elev-laterales', 4, ...ISO, 'Peso ligero, codos un poco doblados.'],
    ['fly-posterior', 4, ...ISO, 'Abre hacia atrás sin encoger los hombros.'],
    ['face-pull', 4, ...ISO, 'Cuerda hacia la frente separando las manos.'],
    ['elev-piernas', 3, ...ISO, 'Sin balanceo; tobilleras cuando sea fácil.'],
    ['crunch-polea', 3, ...ISO, 'Codos hacia los muslos.'],
    ['mountain-climbers', 3, 40, 40, 'Plancha, rodillas al pecho alternando. 40 s.'],
    ['curl-muneca-polea', 2, ...ISO, 'Palma arriba, solo se mueve la muñeca.'],
    ['curl-invertido', 2, ...ISO, 'Barra Z con palmas abajo.'],
    ['ext-muneca', 2, ...ISO, 'Palma abajo, solo se mueve la muñeca. 2 series por brazo.'],
  ],
  viernes: [
    ['curl-predicador', 3, ...ISO, 'Brazo apoyado completo, sin rebotar.'],
    ['curl-inclinado', 3, ...ISO, 'Brazos colgando hacia atrás.'],
    ['curl-martillo', 3, ...ISO, 'Palmas mirándose, codos quietos.'],
    ['press-frances', 3, ...ISO, 'Barra Z, codos quietos.'],
    ['ext-triceps-cabeza', 3, ...ISO, 'Estira completo.'],
    ['ext-triceps-supino', 3, ...ISO, 'Palmas arriba, codos pegados.'],
    ['ext-triceps-polea', 3, ...ISO, 'Codos fijos.'],
    ['curl-muneca-polea', 3, ...ISO, 'Palma arriba, recorrido completo.'],
    ['curl-invertido', 3, ...ISO, 'Barra Z con palmas abajo.'],
    ['ext-muneca', 2, ...ISO, 'Palma abajo. 2 series por brazo.'],
  ],
}

export function seedItems(): RoutineItem[] {
  const items: RoutineItem[] = []
  for (const [dayId, rows] of Object.entries(PLAN)) {
    rows.forEach(([exerciseId, sets, repMin, repMax, tip], i) => {
      items.push({ id: `${dayId}-${i + 1}-${exerciseId}`, dayId, exerciseId, order: i + 1, sets, repMin, repMax, tip })
    })
  }
  return items
}

export const SEED_FAVORITES: Favorite[] = [
  { id: 'fav-desayuno', name: '3 huevos + pan integral + fruta', slot: 'desayuno', text: '3 huevos, pan integral, 1 fruta', palms: 1, fists: 0, cups: 2, thumbs: 1 },
  { id: 'fav-avena', name: 'Avena con fruta + 2 huevos', slot: 'desayuno', text: 'Avena con fruta, 2 huevos', palms: 1, fists: 0, cups: 2, thumbs: 1 },
  { id: 'fav-pre', name: 'Plátano + yogur griego', slot: 'preentreno', text: 'Plátano + yogur griego', palms: 1, fists: 0, cups: 1, thumbs: 0 },
  { id: 'fav-brasa', name: 'Pollo a la brasa sin piel + ensalada', slot: 'almuerzo', text: 'Pollo a la brasa sin piel, ensalada, pocas papas', palms: 2, fists: 2, cups: 1, thumbs: 1 },
  { id: 'fav-cena', name: 'Pollo + arroz + verduras', slot: 'cena', text: 'Pollo, arroz, verduras', palms: 2, fists: 2, cups: 2, thumbs: 1 },
  { id: 'fav-batido', name: 'Batido de proteína (1 scoop)', slot: 'extra', text: '1 scoop de whey', palms: 0, fists: 0, cups: 0, thumbs: 0, extraProtein: 24 },
]

export function defaultSettings(today: string): Settings {
  return {
    restSec: 90,
    smartRest: false,
    barKg: 20,
    sound: true,
    vibrate: true,
    wakeLock: true,
    autoProtein: true,
    proteinMin: 120,
    proteinMax: 150,
    proteinAlertHour: 18,
    waterGlasses: 10,
    glassMl: 250,
    gymTarget: 4,
    runTarget: 1,
    habits: [
      { id: 'creatina', name: 'Creatina 3–5 g' },
      { id: 'sin-gaseosa', name: 'Nada de gaseosa ni bebidas azucaradas' },
      { id: 'sueno', name: 'Dormí 7 h o más' },
      { id: 'actividad', name: '30 min de actividad (caminar cuenta)' },
    ],
    carbCuts: 1,
    startDate: today,
  }
}

export const INITIAL_WEIGHT = 74
