// Qué animación toca a cada ejercicio: pose A (inicio) → pose B (contracción), el aparato
// y los pasos clave. Los de la rutina tienen su patrón exacto; los que crees tú se reconocen
// por el nombre (curl, press, remo, jalón…) o, si no, por el músculo.
import type { Exercise } from '../db/types'
import { FLOOR, L, add, dir, type Implement, type Muscle, type Paint, type Prim, type Rig, type SidePose, type Vec } from './rig'

export type Phase = 'hold0' | 'up' | 'hold1' | 'down'
export interface Tempo { hold0: number; up: number; hold1: number; down: number }
export const DEFAULT_TEMPO: Tempo = { hold0: 450, up: 1000, hold1: 500, down: 2000 }

export interface Demo extends Rig {
  verbs: Record<Phase, string>
  cues: string[]
  tempo: Tempo
  muscle: Muscle
}

type Base = Rig & { verbs?: Partial<Record<Phase, string>>; tempo?: Partial<Tempo>; cues?: string[] }

// ---------- utilidades de escena ----------

const shoulderAt = (hip: Vec, torso: number): Vec => add(hip, dir(torso), L.torso)
const hipFrom = (sh: Vec, torso: number): Vec => add(sh, dir(torso), -L.torso)
const line = (pts: Vec[], w: number, c: Paint = 'propHi'): Prim => ({ k: 'l', pts, w, c })
const metal = (pts: Vec[], w = 4): Prim => ({ k: 'l', pts, w, c: 'metal' })
const tower = (x: number, top = 6): Prim[] => [metal([[x, top], [x, FLOOR]], 5), metal([[x - 9, FLOOR], [x + 9, FLOOR]], 4)]
const benchFlat = (x0: number, x1: number, top: number): Prim[] => [
  metal([[x0 + 10, top + 6], [x0 + 10, FLOOR]], 3.5),
  metal([[x1 - 10, top + 6], [x1 - 10, FLOOR]], 3.5),
  line([[x0, top + 3.5], [x1, top + 3.5]], 7),
]
const seat = (x0: number, x1: number, top: number): Prim[] => [
  metal([[(x0 + x1) / 2, top + 4], [(x0 + x1) / 2, FLOOR]], 4),
  metal([[(x0 + x1) / 2 - 12, FLOOR], [(x0 + x1) / 2 + 12, FLOOR]], 3.5),
  line([[x0, top + 3.5], [x1, top + 3.5]], 7),
]
const standLegs = (x: number) => ({ leg: { to: [x + 2, FLOOR - 3] as Vec, bend: -1 as const }, leg2: { to: [x - 5, FLOOR - 3] as Vec, bend: -1 as const } })
const seatLegs = (fx: number) => ({ leg: { to: [fx, FLOOR - 3] as Vec, bend: -1 as const }, leg2: { to: [fx - 6, FLOOR - 3] as Vec, bend: -1 as const } })
const STAND_HIP = FLOOR - 71

/** Plancha recta: tobillo fijo y altura del hombro; devuelve cadera y ángulo del tronco. */
function plankBody(ankle: Vec, shY: number): { hip: Vec; torso: number } {
  const total = 69.9 + L.torso
  const s = (ankle[1] - shY) / total
  const c = Math.sqrt(1 - s * s)
  return { hip: [ankle[0] + c * 69.9, ankle[1] - s * 69.9], torso: (Math.atan2(c, -s) * 180) / Math.PI }
}

// ---------- plantillas ----------

function curl(imp: Implement): Base {
  const base = { hip: [98, STAND_HIP] as Vec, torso: 180, ...standLegs(98) }
  return { view: 'side', imp, A: { ...base, arm: { a: [-4, 2] } }, B: { ...base, arm: { a: [-12, 150] } } }
}

function preacher(machine: boolean): Base {
  const hip: Vec = [90, 104]
  const torso = 174
  const S = shoulderAt(hip, torso)
  const E = add(S, dir(42), L.ua)
  const n = dir(42 - 90)
  // el cojín va delante del pecho, debajo del brazo
  const padA = add(add(S, dir(42), 14), n, 6.5)
  const padB = add(add(E, dir(42), 6), n, 6.5)
  const base = { hip, torso, ...seatLegs(120) }
  return {
    view: 'side',
    imp: machine ? 'handle' : 'ez',
    lever: machine ? add(E, n, 2) : undefined,
    props: [...seat(70, 104, 108), metal([padB, [padB[0] - 6, FLOOR]], 4)],
    mid: [line([padA, padB], 11, 'pad')],
    A: { ...base, arm: { a: [42, 60] } },
    B: { ...base, arm: { a: [42, 168] } },
  }
}

function inclineCurl(): Base {
  const hip: Vec = [98, 106]
  const torso = 208
  const S = shoulderAt(hip, torso)
  const back = dir(torso - 90 + 180)
  const base = { hip, torso, ...seatLegs(132) }
  return {
    view: 'side',
    imp: 'dumbbell',
    props: [
      metal([[hip[0] + 4, hip[1] + 12], [hip[0] + 4, FLOOR]], 4),
      metal([add(add(S, back, 10), dir(torso), -6), [S[0] - 4, FLOOR]], 3),
      line([add(hip, back, 10), add(add(S, back, 10), dir(torso), 12)], 8),
      line([[hip[0] - 14, hip[1] + 9], [hip[0] + 18, hip[1] + 9]], 7),
    ],
    A: { ...base, arm: { a: [-3, 0] } },
    B: { ...base, arm: { a: [-8, 140] } },
  }
}

function pushdown(imp: Implement): Base {
  const base = { hip: [94, STAND_HIP] as Vec, torso: 172, ...standLegs(94) }
  return {
    view: 'side',
    imp,
    cable: [163, 16],
    props: [...tower(172), metal([[172, 12], [163, 12]], 4)],
    A: { ...base, arm: { a: [6, 128] } },
    B: { ...base, arm: { a: [4, 4] } },
    verbs: { up: 'Empuja abajo', down: 'Sube lento' },
  }
}

function overheadExt(): Base {
  const base: Omit<SidePose, 'arm'> = { hip: [88, 86], torso: 142, leg: { to: [126, FLOOR - 3], bend: -1 }, leg2: { to: [58, FLOOR - 3], bend: -1 } }
  return {
    view: 'side',
    imp: 'rope',
    cable: [26, 118],
    props: [...tower(18, 60)],
    A: { ...base, arm: { a: [150, -28] } },
    B: { ...base, arm: { a: [148, 146] } },
    verbs: { up: 'Estira arriba', down: 'Baja detrás' },
  }
}

const LYING_HIP: Vec = [72, 96.5]
const lyingBase = (hip: Vec = LYING_HIP, torso = 90) => ({ hip, torso, leg: { to: [42, FLOOR - 3] as Vec, bend: 1 as const }, leg2: { to: [50, FLOOR - 3] as Vec, bend: 1 as const } })

function benchPress(incline: boolean): Base {
  const hip: Vec = incline ? [70, 102] : LYING_HIP
  const torso = incline ? 124 : 90
  const S = shoulderAt(hip, torso)
  const back = dir(torso - 90)
  const props = incline
    ? [
        metal([[hip[0] - 8, hip[1] + 12], [hip[0] - 8, FLOOR]], 3.5),
        metal([add(S, back, 12), [S[0] + 8, FLOOR]], 3.5),
        line([[hip[0] - 30, hip[1] + 9], [hip[0] + 6, hip[1] + 9]], 7),
        line([add(add(hip, back, 10), dir(torso), -2), add(add(S, back, 10), dir(torso), 16)], 8),
      ]
    : benchFlat(40, 150, 104)
  const base = lyingBase(hip, torso)
  return {
    view: 'side',
    supine: true,
    imp: 'barbell',
    props,
    A: { ...base, arm: { to: [S[0] - 9, S[1] - 11], bend: -1, k: [0.85, 0.92] } },
    B: { ...base, arm: { to: [S[0] + 1, S[1] - 50], bend: -1, k: [1, 1] } },
    verbs: { hold0: 'Abajo', up: 'Empuja', hold1: 'Arriba', down: 'Baja al pecho' },
  }
}

function pressFrances(): Base {
  const base = lyingBase()
  return {
    view: 'side',
    supine: true,
    imp: 'ez',
    props: benchFlat(40, 150, 104),
    A: { ...base, arm: { a: [172, 40] } },
    B: { ...base, arm: { a: [172, 178] } },
    verbs: { hold0: 'Abajo', up: 'Estira', hold1: 'Aprieta', down: 'Baja a la frente' },
  }
}

function pushup(): Base {
  const ankle: Vec = [30, 141]
  const hand: Vec = [131, FLOOR - 4]
  const top = plankBody(ankle, 96)
  const bot = plankBody(ankle, 126)
  const legs = { leg: { to: ankle, bend: 1 as const }, leg2: { to: [ankle[0] + 2, ankle[1]] as Vec, bend: 1 as const }, foot: 12 }
  return {
    view: 'side',
    A: { ...bot, ...legs, arm: { to: hand, bend: 1 } },
    B: { ...top, ...legs, arm: { to: hand, bend: 1 } },
    verbs: { hold0: 'Abajo', up: 'Empuja', hold1: 'Arriba', down: 'Baja lento' },
  }
}

function mountainClimbers(): Base {
  const ankle: Vec = [30, 141]
  const top = plankBody(ankle, 96)
  const hand: Vec = [131, FLOOR - 4]
  const tuck: Vec = [top.hip[0] + 6, 136]
  const base = { ...top, arm: { to: hand, bend: 1 as const }, foot: 12 }
  return {
    view: 'side',
    alt: true,
    track: 'none',
    A: { ...base, leg: { to: ankle, bend: -1 }, leg2: { to: ankle, bend: -1 } },
    B: { ...base, leg: { to: tuck, bend: -1 }, leg2: { to: tuck, bend: -1 } },
    tempo: { hold0: 0, up: 340, hold1: 60, down: 340 },
    verbs: { hold0: 'Cambia', up: 'Rodilla al pecho', hold1: 'Rodilla al pecho', down: 'Cambia' },
  }
}

function dips(): Base {
  const hand: Vec = [110, 70]
  const tA = 166
  const tB = 152
  const sA: Vec = [107, 19]
  const sB: Vec = [114, 43]
  const legs = { leg: { a: [6, -62] as [number, number] }, leg2: { a: [12, -54] as [number, number] } }
  return {
    view: 'side',
    props: [metal([[84, 72], [142, 72]], 4.5), metal([[92, 72], [92, FLOOR]], 3.5), metal([[136, 72], [136, FLOOR]], 3.5)],
    A: { hip: hipFrom(sB, tB), torso: tB, ...legs, arm: { to: hand, bend: 1 } },
    B: { hip: hipFrom(sA, tA), torso: tA, ...legs, arm: { to: hand, bend: 1 } },
    verbs: { hold0: 'Abajo', up: 'Empuja', hold1: 'Arriba', down: 'Baja lento' },
  }
}

function barbellRow(): Base {
  const hip: Vec = [84, 87]
  const torso = 128
  const S = shoulderAt(hip, torso)
  const front = dir(torso - 90)
  const belly = add(add(hip, dir(torso), L.torso * 0.32), front, 9)
  const base = { hip, torso, leg: { to: [94, FLOOR - 3] as Vec, bend: -1 as const }, leg2: { to: [88, FLOOR - 3] as Vec, bend: -1 as const } }
  return {
    view: 'side',
    imp: 'barbell',
    A: { ...base, arm: { to: [S[0] + 3, S[1] + 50], bend: 1 } },
    B: { ...base, arm: { to: belly, bend: 1 } },
    verbs: { up: 'Jala', down: 'Baja lento' },
  }
}

function dumbbellRow(): Base {
  const hip: Vec = [80, 88]
  const torso = 98
  const S = shoulderAt(hip, torso)
  const base = {
    hip, torso,
    leg: { to: [74, FLOOR - 3] as Vec, bend: -1 as const },
    leg2: { a: [2, -88] as [number, number] },
    arm2: { to: [126, 128] as Vec, bend: 1 as const },
  }
  return {
    view: 'side',
    imp: 'dumbbell',
    props: benchFlat(52, 150, 128),
    A: { ...base, arm: { to: [S[0] + 2, S[1] + 49], bend: 1 } },
    B: { ...base, arm: { to: [hip[0] + 16, hip[1] + 4], bend: 1 } },
    verbs: { up: 'Jala a la cadera', down: 'Baja lento' },
  }
}

function cableRow(): Base {
  const hip: Vec = [76, 119]
  const sA = shoulderAt(hip, 158)
  const tB = 188
  const belly = add(add(hip, dir(tB), L.torso * 0.35), dir(tB - 90), 9)
  const legs = { leg: { to: [138, 132] as Vec, bend: -1 as const }, leg2: { to: [134, 133] as Vec, bend: -1 as const }, foot: 160 }
  return {
    view: 'side',
    imp: 'handle',
    cable: [168, 125],
    props: [...seat(44, 96, 124), ...tower(176, 40), line([[149, 116], [149, 146]], 6)],
    A: { hip, torso: 158, ...legs, arm: { to: [sA[0] + 44, sA[1] + 26], bend: 1 } },
    B: { hip, torso: tB, ...legs, arm: { to: belly, bend: 1 } },
    verbs: { up: 'Jala al ombligo', down: 'Estira lento' },
  }
}

function pullup(): Base {
  const hand: Vec = [113, -19]
  const sA: Vec = [111, 31]
  const sB: Vec = [107, -3]
  const legs = { leg: { a: [20, -95] as [number, number] }, leg2: { a: [12, -100] as [number, number] } }
  return {
    view: 'side',
    air: true,
    props: [metal([[58, -20], [158, -20]], 4.5), metal([[62, -40], [62, -20]], 3), metal([[154, -40], [154, -20]], 3)],
    A: { hip: hipFrom(sA, 181), torso: 181, ...legs, arm: { to: hand, bend: 1, k: [1, 1] } },
    B: { hip: hipFrom(sB, 188), torso: 188, ...legs, arm: { to: hand, bend: 1, k: [0.6, 0.9] } },
    verbs: { hold0: 'Colgado', up: 'Sube', hold1: 'Barbilla arriba', down: 'Baja lento' },
  }
}

function latPulldown(): Base {
  const hip: Vec = [88, 106]
  const sA = shoulderAt(hip, 182)
  const sB = shoulderAt(hip, 194)
  const legs = seatLegs(124)
  return {
    view: 'side',
    imp: 'bar',
    cable: [96, 4],
    props: [...seat(66, 104, 108), ...tower(152, 0), metal([[152, 4], [96, 4]], 4), metal([[152, 92], [128, 98]], 3.5)],
    fore: [line([[112, 99], [130, 99]], 8, 'pad')],
    A: { hip, torso: 182, ...legs, arm: { to: [sA[0] + 8, sA[1] - 48], bend: -1, k: [1, 1] } },
    B: { hip, torso: 194, ...legs, arm: { to: [sB[0] + 9, sB[1] - 3], bend: -1, k: [0.55, 1] } },
    verbs: { hold0: 'Brazos arriba', up: 'Baja al pecho', hold1: 'Aprieta', down: 'Sube lento' },
  }
}

function overheadPress(machine: boolean): Base {
  const hip: Vec = machine ? [88, 104] : [96, STAND_HIP]
  const S = shoulderAt(hip, 180)
  const base = machine ? { hip, torso: 180, ...seatLegs(122) } : { hip, torso: 180, ...standLegs(96) }
  const a: Vec = [S[0] + 13, S[1] - 1]
  const b: Vec = [S[0] + 4, S[1] - 50]
  return {
    view: 'side',
    imp: machine ? 'handle' : 'barbell',
    props: machine ? [...seat(64, 106, 108), metal([[70, 40], [70, 108]], 4), line([[77, 106], [75, 44]], 9, 'pad')] : undefined,
    A: { ...base, arm: { to: a, bend: 1, k: [0.6, 0.95] } },
    B: { ...base, arm: { to: b, bend: 1, k: [1, 1] } },
    verbs: { up: 'Empuja arriba', down: 'Baja lento' },
  }
}

function frontRaise(): Base {
  const base = { hip: [96, STAND_HIP] as Vec, torso: 180, ...standLegs(96) }
  return { view: 'side', imp: 'dumbbell', A: { ...base, arm: { a: [4, 10] } }, B: { ...base, arm: { a: [88, 96] } } }
}

function facePull(): Base {
  const hip: Vec = [92, STAND_HIP]
  const S = shoulderAt(hip, 176)
  const base = { hip, torso: 176, ...standLegs(92) }
  return {
    view: 'side',
    imp: 'rope',
    cable: [165, 34],
    props: [...tower(172), metal([[172, 34], [165, 34]], 4)],
    A: { ...base, arm: { to: [S[0] + 50, S[1] - 4], bend: -1, k: [1, 1] } },
    B: { ...base, arm: { to: [S[0] + 3, S[1] - 15], bend: -1, k: [0.45, 0.85] } },
    verbs: { up: 'Jala a la cara', down: 'Estira lento' },
  }
}

function legRaise(): Base {
  const base = { hip: [100, 58] as Vec, torso: 180, arm: { a: [0, 90] as [number, number] } }
  return {
    view: 'side',
    track: 'foot',
    props: [metal([[86, 4], [86, FLOOR]], 4), metal([[124, 52], [124, FLOOR]], 3.5), metal([[80, FLOOR], [130, FLOOR]], 4), line([[91, 6], [91, 62]], 9, 'pad')],
    mid: [line([[98, 49], [128, 49]], 7, 'pad')],
    A: { ...base, leg: { a: [2, 0] }, leg2: { a: [3, 0] } },
    B: { ...base, leg: { a: [98, 6] }, leg2: { a: [96, 4] } },
    verbs: { hold0: 'Colgado', up: 'Sube las rodillas', hold1: 'Aprieta', down: 'Baja lento' },
  }
}

function cableCrunch(): Base {
  const base = { hip: [92, 110] as Vec, leg: { a: [0, -90] as [number, number] }, foot: -90, arm: { a: [-152, -6] as [number, number], rel: true } }
  return {
    view: 'side',
    imp: 'rope',
    cable: [150, 12],
    props: [...tower(176), metal([[176, 8], [150, 8]], 4)],
    A: { ...base, torso: 162, head: 0 },
    B: { ...base, torso: 112, head: 18 },
    verbs: { hold0: 'Arriba', up: 'Enrolla', hold1: 'Aprieta', down: 'Sube lento' },
  }
}

function wristCurl(cable: boolean): Base {
  const hip: Vec = [86, 104]
  const base = { hip, torso: 150, ...seatLegs(124), arm: { a: [6, 90] as [number, number] } }
  return {
    view: 'side',
    handLen: 10,
    imp: cable ? 'handle' : 'dumbbell',
    cable: cable ? [150, 140] : undefined,
    props: [...seat(64, 100, 108), ...(cable ? [metal([[156, 120], [156, FLOOR]], 5)] : [])],
    A: { ...base, hand: -60 },
    B: { ...base, hand: 50 },
    verbs: { up: 'Sube la muñeca', down: 'Baja lento' },
  }
}

// ----- vista de frente -----

function lateralRaise(): Base {
  return {
    view: 'front',
    imp: 'dumbbell',
    A: { cx: 100, hip: STAND_HIP, arm: { a: [10, 14], k: [1, 1] } },
    B: { cx: 100, hip: STAND_HIP, arm: { a: [86, 94], k: [1, 1] } },
  }
}

function shrug(): Base {
  return {
    view: 'front',
    imp: 'dumbbell',
    track: 'none',
    A: { cx: 100, hip: STAND_HIP, sh: 0, arm: { a: [7, 7] } },
    B: { cx: 100, hip: STAND_HIP, sh: -9, arm: { a: [7, 7] } },
    tempo: { hold1: 1000 },
    verbs: { up: 'Sube los hombros', hold1: 'Aguanta 1 s' },
  }
}

function pecDeck(): Base {
  const seatP = [line([[100, 98], [100, 50]], 36, 'prop'), ...seat(76, 124, 108)]
  return {
    view: 'front',
    imp: 'pad',
    props: seatP,
    A: { cx: 100, hip: 104, seated: true, arm: { a: [90, 180], k: [1, 1] } },
    B: { cx: 100, hip: 104, seated: true, arm: { a: [90, 180], k: [-0.36, 1] } },
    verbs: { up: 'Cierra (aplauso)', down: 'Abre lento' },
  }
}

function reverseFly(): Base {
  return {
    view: 'front',
    imp: 'handle',
    props: [metal([[100, 26], [100, FLOOR]], 6), ...seat(76, 124, 108)],
    A: { cx: 100, hip: 104, seated: true, arm: { a: [90, 90], k: [-0.25, -0.25] } },
    B: { cx: 100, hip: 104, seated: true, arm: { a: [90, 90], k: [1, 1] } },
    verbs: { up: 'Abre atrás', down: 'Vuelve lento' },
  }
}

function cableFly(): Base {
  return {
    view: 'front',
    imp: 'handle',
    cable: [181, 62],
    cable2: [19, 62],
    props: [...tower(188), ...tower(12)],
    A: { cx: 100, hip: STAND_HIP, arm: { a: [72, 76], k: [1, 1] } },
    B: { cx: 100, hip: STAND_HIP, arm: { a: [60, 70], k: [-0.2, -0.45] } },
    verbs: { up: 'Junta las manos', down: 'Abre lento' },
  }
}

// ----- piernas y otros (para ejercicios que agregues) -----

function squat(): Base {
  const legs = { leg: { to: [104, FLOOR - 3] as Vec, bend: -1 as const }, leg2: { to: [98, FLOOR - 3] as Vec, bend: -1 as const } }
  const arm = { a: [150, -12] as [number, number], rel: true }
  return {
    view: 'side',
    imp: 'barbell',
    track: 'none',
    A: { hip: [80, 116], torso: 142, ...legs, arm },
    B: { hip: [97, STAND_HIP + 1], torso: 178, ...legs, arm },
    verbs: { hold0: 'Abajo', up: 'Sube', hold1: 'Arriba', down: 'Baja lento' },
  }
}

function deadlift(): Base {
  const legs = { leg: { to: [104, FLOOR - 3] as Vec, bend: -1 as const }, leg2: { to: [98, FLOOR - 3] as Vec, bend: -1 as const } }
  return {
    view: 'side',
    imp: 'barbell',
    A: { hip: [74, 98], torso: 118, ...legs, arm: { to: [106, 132], bend: 1 } },
    B: { hip: [96, STAND_HIP], torso: 180, ...legs, arm: { to: [98, STAND_HIP + 8], bend: 1 } },
    verbs: { hold0: 'Abajo', up: 'Sube', hold1: 'Arriba', down: 'Baja controlado' },
  }
}

function lunge(): Base {
  const legs = { leg: { to: [126, FLOOR - 3] as Vec, bend: -1 as const }, leg2: { to: [68, FLOOR - 3] as Vec, bend: -1 as const } }
  const arm = { a: [-2, 2] as [number, number] }
  return {
    view: 'side',
    imp: 'dumbbell',
    track: 'none',
    A: { hip: [96, 112], torso: 180, ...legs, arm },
    B: { hip: [97, STAND_HIP + 2], torso: 180, ...legs, arm },
    verbs: { hold0: 'Abajo', up: 'Sube', hold1: 'Arriba', down: 'Baja' },
  }
}

function plank(): Base {
  const ankle: Vec = [32, 141]
  const p = plankBody(ankle, 118)
  const arm = { a: [0, 90] as [number, number] }
  const legs = { leg: { to: ankle, bend: 1 as const }, foot: 12 }
  return {
    view: 'side',
    track: 'none',
    A: { ...p, ...legs, arm },
    B: { ...p, torso: p.torso + 1.2, ...legs, arm },
    tempo: { hold0: 0, up: 1600, hold1: 0, down: 1600 },
    verbs: { hold0: 'Aguanta', up: 'Aguanta', hold1: 'Aguanta', down: 'Respira' },
  }
}

function floorCrunch(): Base {
  const hip: Vec = [80, FLOOR - 8]
  const base = { hip, leg: { to: [46, FLOOR - 3] as Vec, bend: 1 as const }, leg2: { to: [52, FLOOR - 3] as Vec, bend: 1 as const }, arm: { a: [-160, 165] as [number, number], rel: true } }
  return {
    view: 'side',
    supine: true,
    track: 'none',
    A: { ...base, torso: 92, head: 0 },
    B: { ...base, torso: 128, head: -12 },
    verbs: { hold0: 'Abajo', up: 'Sube', hold1: 'Aprieta', down: 'Baja lento' },
  }
}

// ----- máquinas de piernas y otras que suele usar el profe -----

const legMachineProps = (): Prim[] => [...seat(66, 114, 108), line([[75, 106], [72, 52]], 9, 'pad')]

function legExtension(): Base {
  const base = { hip: [84, 104] as Vec, torso: 184, arm: { a: [8, 40] as [number, number] } }
  return {
    view: 'side',
    legPad: 'front',
    track: 'foot',
    props: legMachineProps(),
    A: { ...base, leg: { a: [88, -4] }, leg2: { a: [88, -2] } },
    B: { ...base, leg: { a: [88, 80] }, leg2: { a: [88, 82] } },
    verbs: { hold0: 'Rodilla doblada', up: 'Estira la pierna', hold1: 'Aprieta 1 s', down: 'Baja lento' },
  }
}

function legCurl(): Base {
  const base = { hip: [84, 104] as Vec, torso: 186, arm: { a: [8, 40] as [number, number] } }
  return {
    view: 'side',
    legPad: 'back',
    track: 'foot',
    props: legMachineProps(),
    fore: [line([[106, 96], [124, 96]], 8, 'pad')],
    A: { ...base, leg: { a: [88, 84] }, leg2: { a: [88, 86] } },
    B: { ...base, leg: { a: [88, -18] }, leg2: { a: [88, -16] } },
    verbs: { hold0: 'Pierna estirada', up: 'Talón abajo', hold1: 'Aprieta', down: 'Vuelve lento' },
  }
}

function legPress(): Base {
  const hip: Vec = [78, 118]
  const torso = 232
  const S = shoulderAt(hip, torso)
  const back = dir(torso + 90)
  const base = { hip, torso, foot: 225, arm: { a: [178, 140] as [number, number], rel: true } }
  return {
    view: 'side',
    footPlate: 225,
    track: 'foot',
    props: [
      metal([[120, 112], [162, 70]], 4),
      metal([[hip[0] + 2, hip[1] + 12], [hip[0] + 2, FLOOR]], 4),
      metal([[150, 82], [150, FLOOR]], 4),
      line([add(hip, back, 10), add(add(S, back, 10), dir(torso), 10)], 9, 'pad'),
      line([[hip[0] - 12, hip[1] + 10], [hip[0] + 14, hip[1] + 6]], 8, 'pad'),
    ],
    A: { ...base, leg: { to: [108, 92], bend: -1 }, leg2: { to: [104, 95], bend: -1 } },
    B: { ...base, leg: { to: [128, 72], bend: -1 }, leg2: { to: [124, 75], bend: -1 } },
    verbs: { hold0: 'Rodillas al pecho', up: 'Empuja', hold1: 'Sin bloquear', down: 'Baja lento' },
  }
}

function calfRaise(): Base {
  const x = 98
  const legs = (y: number) => ({ leg: { to: [x + 2, y] as Vec, bend: -1 as const }, leg2: { to: [x - 3, y] as Vec, bend: -1 as const } })
  const arm = { a: [-2, 2] as [number, number] }
  return {
    view: 'side',
    imp: 'dumbbell',
    track: 'none',
    A: { hip: [x, STAND_HIP], torso: 180, ...legs(FLOOR - 3), arm, foot: 90 },
    B: { hip: [x, STAND_HIP - 7], torso: 180, ...legs(FLOOR - 10), arm, foot: 40 },
    tempo: { hold1: 900 },
    verbs: { hold0: 'Talones abajo', up: 'Sube los talones', hold1: 'Aguanta arriba', down: 'Baja lento' },
  }
}

function hipThrust(): Base {
  const legs = { leg: { to: [58, FLOOR - 3] as Vec, bend: 1 as const }, leg2: { to: [63, FLOOR - 3] as Vec, bend: 1 as const } }
  const arm = { a: [-88, -90] as [number, number] }
  return {
    view: 'side',
    supine: true,
    track: 'none',
    A: { hip: [84, 142], torso: 90, head: 0, ...legs, arm },
    B: { hip: [89.2, 121.3], torso: 62, head: 28, ...legs, arm },
    verbs: { hold0: 'Abajo', up: 'Sube la cadera', hold1: 'Aprieta glúteos', down: 'Baja lento' },
  }
}

function hipMachine(open: boolean): Base {
  const props = [line([[100, 98], [100, 50]], 36, 'prop'), ...seat(76, 124, 108)]
  const closed = { cx: 100, hip: 104, seated: true, legs: 0, arm: { a: [16, 6] as [number, number] } }
  const wide = { ...closed, legs: 17 }
  return {
    view: 'front',
    track: 'none',
    props,
    A: open ? closed : wide,
    B: open ? wide : closed,
    verbs: open ? { up: 'Abre las rodillas', down: 'Cierra lento' } : { up: 'Cierra las rodillas', down: 'Abre lento' },
  }
}

function chestPress(): Base {
  const hip: Vec = [86, 104]
  const S = shoulderAt(hip, 180)
  const base = { hip, torso: 180, ...seatLegs(120) }
  return {
    view: 'side',
    imp: 'handle',
    props: [...seat(64, 106, 108), metal([[70, 40], [70, 108]], 4), line([[77, 106], [75, 44]], 9, 'pad')],
    A: { ...base, arm: { to: [S[0] + 10, S[1] + 8], bend: 1, k: [0.6, 0.9] } },
    B: { ...base, arm: { to: [S[0] + 50, S[1] + 6], bend: 1, k: [1, 1] } },
    verbs: { up: 'Empuja', hold1: 'Aprieta', down: 'Vuelve lento' },
  }
}

function cableCurl(): Base {
  return { ...curl('handle'), cable: [150, 138], props: [metal([[158, 104], [158, FLOOR]], 5), metal([[158, 138], [150, 138]], 4)] }
}

// ---------- catálogo ----------

const CUES: Record<string, string[]> = {
  'flexiones': ['Manos bajo los hombros y cuerpo recto de cabeza a talones.', 'Baja el pecho casi al suelo, codos a 45°.', 'Empuja el suelo hasta estirar los brazos.'],
  'press-banca': ['Escápulas juntas y pies firmes en el suelo.', 'Baja la barra a la parte baja del pecho en 2 s.', 'Empuja en vertical hasta estirar sin rebotar.'],
  'press-inclinado': ['Banco a unos 30°, escápulas juntas.', 'Baja la barra a la parte alta del pecho.', 'Empuja hacia arriba, sobre los hombros.'],
  'fondos-pecho': ['Inclina el tronco hacia adelante.', 'Baja hasta que el hombro quede a la altura del codo.', 'Empuja hasta casi estirar los brazos.'],
  'aperturas-polea': ['Codos un poco doblados y fijos.', 'Junta las manos delante del pecho en un arco.', 'Abre lento hasta sentir el estiramiento.'],
  'pec-deck': ['Espalda pegada al respaldo, codos a la altura del hombro.', 'Cierra los brazos como un aplauso y aprieta el pecho.', 'Abre lento sin pasar la línea del cuerpo.'],
  'press-frances': ['Codos apuntando al techo, sin abrirlos.', 'Baja la barra hacia la frente doblando solo el codo.', 'Estira los brazos apretando el tríceps.'],
  'ext-triceps-cabeza': ['De espaldas a la polea, codos junto a la cabeza.', 'Deja que la cuerda baje detrás de la cabeza.', 'Estira los brazos por completo.'],
  'ext-triceps-supino': ['Agarre con palmas hacia arriba.', 'Codos pegados a los costados, no se mueven.', 'Empuja abajo hasta estirar y sube lento.'],
  'ext-triceps-polea': ['Codos pegados a los costados, no se mueven.', 'Empuja abajo hasta estirar el brazo.', 'Sube lento hasta la altura del pecho.'],
  'ext-triceps-cuerda': ['Codos pegados a los costados, no se mueven.', 'Empuja abajo y abre la cuerda al final.', 'Sube lento hasta la altura del pecho.'],
  'remo-barra': ['Espalda recta, inclinada unos 45°, rodillas un poco dobladas.', 'Lleva la barra al ombligo con los codos atrás.', 'Baja lento hasta estirar los brazos.'],
  'dominadas': ['Agarre un poco más ancho que los hombros.', 'Sube hasta pasar la barbilla sobre la barra.', 'Baja lento hasta estirar los brazos.'],
  'remo-unilateral': ['Rodilla y mano en el banco, espalda plana.', 'Lleva la mancuerna a la cadera, codo pegado.', 'Baja lento hasta estirar el brazo.'],
  'jalon-pecho': ['Muslos sujetos bajo el rodillo.', 'Baja la barra al pecho llevando los codos abajo y atrás.', 'Sube lento sin soltar la tensión.'],
  'remo-polea': ['Espalda recta, rodillas un poco dobladas.', 'Lleva el agarre al ombligo juntando las escápulas.', 'Estira los brazos lento sin encorvarte.'],
  'encogimientos': ['Brazos estirados a los lados.', 'Sube los hombros hacia las orejas.', 'Aguanta 1 s arriba y baja lento.'],
  'curl-predicador': ['Axilas pegadas al borde del banco.', 'Sube la barra sin despegar los brazos del apoyo.', 'Baja lento hasta casi estirar.'],
  'curl-predicador-maquina': ['Ajusta el asiento: axilas apoyadas en el borde.', 'Sube sin despegar los codos del apoyo.', 'Baja lento hasta casi estirar.'],
  'curl-inclinado': ['Espalda apoyada en el banco a unos 45°.', 'Brazos colgando, un poco detrás del cuerpo.', 'Sube sin adelantar los codos y baja lento.'],
  'curl-martillo': ['Palmas mirándose (agarre neutro).', 'Codos pegados al cuerpo.', 'Sube sin balancearte y baja lento.'],
  'curl-barra-z': ['De pie, codos pegados al cuerpo.', 'Sube la barra sin balancear la espalda.', 'Baja lento hasta estirar los brazos.'],
  'curl-muneca-polea': ['Antebrazos apoyados en los muslos, palmas arriba.', 'Sube solo la muñeca.', 'Baja lento hasta estirar.'],
  'curl-invertido': ['Agarre con palmas hacia abajo.', 'Codos pegados al cuerpo.', 'Sube sin balancearte y baja lento.'],
  'ext-muneca': ['Antebrazo apoyado, palma hacia abajo.', 'Levanta solo la mano.', 'Baja lento.'],
  'press-militar': ['De pie, abdomen y glúteos apretados.', 'Empuja la barra en línea recta sobre la cabeza.', 'Baja lento hasta la clavícula.'],
  'press-hombro-maquina': ['Espalda pegada al respaldo.', 'Empuja hacia arriba sin bloquear los codos de golpe.', 'Baja lento hasta la altura de las orejas.'],
  'elev-frontales': ['Brazos casi estirados.', 'Sube hasta la altura de los hombros.', 'Baja lento sin balancearte.'],
  'elev-laterales': ['Codos un poco doblados.', 'Sube los brazos hacia los lados hasta los hombros.', 'Baja lento en 2 s.'],
  'fly-posterior': ['Pecho apoyado en el respaldo.', 'Abre los brazos hacia atrás juntando escápulas.', 'Vuelve lento al centro.'],
  'face-pull': ['Polea a la altura de la cara.', 'Jala la cuerda hacia la frente con los codos altos.', 'Vuelve lento estirando los brazos.'],
  'elev-piernas': ['Espalda pegada al respaldo, antebrazos en los apoyos.', 'Sube las rodillas al pecho sin balancearte.', 'Baja lento sin soltar el abdomen.'],
  'crunch-polea': ['De rodillas, cuerda junto a la cabeza.', 'Enrolla el tronco llevando los codos a los muslos.', 'Sube lento sin mover la cadera.'],
  'mountain-climbers': ['Manos bajo los hombros, cuerpo recto.', 'Lleva una rodilla al pecho y cambia rápido.', 'Mantén la cadera baja todo el tiempo.'],
  'press-pecho-maquina': ['Ajusta el asiento: agarres a la altura del pecho.', 'Empuja al frente sin despegar la espalda.', 'Vuelve lento hasta sentir el pecho estirado.'],
  'remo-maquina': ['Pecho apoyado o espalda recta.', 'Jala con los codos pegados juntando escápulas.', 'Estira lento sin encorvarte.'],
  'jalon-cerrado': ['Agarre de triángulo, muslos sujetos.', 'Baja el agarre al pecho con los codos pegados.', 'Sube lento hasta estirar.'],
  'elev-laterales-polea': ['Polea abajo, cable cruzando por delante.', 'Sube el brazo hacia el lado hasta el hombro.', 'Baja lento sin soltar la tensión.'],
  'curl-polea': ['De frente a la polea baja, codos pegados.', 'Sube el agarre sin balancearte.', 'Baja lento hasta estirar.'],
  'prensa': ['Espalda y cadera pegadas al respaldo.', 'Empuja con todo el pie sin bloquear las rodillas.', 'Baja hasta que las rodillas lleguen cerca del pecho.'],
  'ext-cuadriceps': ['Espalda pegada, rodilla alineada con el eje de la máquina.', 'Estira la pierna completa y aprieta 1 s.', 'Baja lento sin dejar caer el peso.'],
  'curl-femoral': ['Rodillo sobre los tobillos y muslos sujetos.', 'Lleva los talones hacia abajo y atrás.', 'Vuelve lento sin estirar de golpe.'],
  'sentadilla-smith': ['Pies un poco adelante de la barra, ancho de hombros.', 'Baja con la espalda recta hasta muslos paralelos.', 'Sube empujando con los talones.'],
  'abductores': ['Espalda pegada al respaldo.', 'Abre las rodillas empujando con la cadera.', 'Cierra lento sin dejar que choquen las pesas.'],
  'aductores': ['Espalda pegada al respaldo.', 'Cierra las piernas apretando la parte interna.', 'Abre lento hasta donde estires cómodo.'],
  'pantorrillas': ['Puntas en el borde, rodillas estiradas.', 'Sube los talones lo más alto que puedas.', 'Baja lento hasta estirar.'],
  'hip-thrust': ['Espalda alta apoyada, pies firmes.', 'Sube la cadera apretando glúteos.', 'Baja lento sin tocar del todo.'],
  'peso-muerto-rumano': ['Rodillas apenas dobladas, espalda recta.', 'Baja la barra pegada a las piernas llevando la cadera atrás.', 'Sube apretando glúteos.'],
  'zancadas': ['Paso largo, tronco recto.', 'Baja hasta que la rodilla de atrás casi toque el piso.', 'Sube empujando con la pierna de adelante.'],
  'plancha': ['Codos bajo los hombros.', 'Cuerpo recto: aprieta abdomen y glúteos.', 'Respira sin subir ni bajar la cadera.'],
  'abdominales': ['Rodillas dobladas, pies en el suelo.', 'Despega los hombros apretando el abdomen.', 'Baja lento sin jalar el cuello.'],
}

const BY_ID: Record<string, () => Base> = {
  'flexiones': pushup,
  'press-banca': () => benchPress(false),
  'press-inclinado': () => benchPress(true),
  'fondos-pecho': dips,
  'aperturas-polea': cableFly,
  'pec-deck': pecDeck,
  'press-frances': pressFrances,
  'ext-triceps-cabeza': overheadExt,
  'ext-triceps-supino': () => pushdown('handle'),
  'ext-triceps-polea': () => pushdown('handle'),
  'ext-triceps-cuerda': () => pushdown('rope'),
  'remo-barra': barbellRow,
  'dominadas': pullup,
  'remo-unilateral': dumbbellRow,
  'jalon-pecho': latPulldown,
  'remo-polea': cableRow,
  'encogimientos': shrug,
  'curl-predicador': () => preacher(false),
  'curl-predicador-maquina': () => preacher(true),
  'curl-inclinado': inclineCurl,
  'curl-martillo': () => curl('dumbbell'),
  'curl-barra-z': () => curl('ez'),
  'curl-muneca-polea': () => wristCurl(true),
  'curl-invertido': () => curl('barbell'),
  'ext-muneca': () => wristCurl(false),
  'press-militar': () => overheadPress(false),
  'press-hombro-maquina': () => overheadPress(true),
  'elev-frontales': frontRaise,
  'elev-laterales': lateralRaise,
  'fly-posterior': reverseFly,
  'face-pull': facePull,
  'elev-piernas': legRaise,
  'crunch-polea': cableCrunch,
  'mountain-climbers': mountainClimbers,
  'press-pecho-maquina': chestPress,
  'remo-maquina': cableRow,
  'jalon-cerrado': latPulldown,
  'elev-laterales-polea': lateralRaise,
  'curl-polea': cableCurl,
  'prensa': legPress,
  'ext-cuadriceps': legExtension,
  'curl-femoral': legCurl,
  'sentadilla-smith': squat,
  'abductores': () => hipMachine(true),
  'aductores': () => hipMachine(false),
  'pantorrillas': calfRaise,
  'hip-thrust': hipThrust,
  'peso-muerto-rumano': deadlift,
  'zancadas': lunge,
  'plancha': plank,
  'abdominales': floorCrunch,
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

/** Reconoce ejercicios nuevos por el nombre. El orden importa: lo más específico primero. */
const BY_NAME: [RegExp, (machine: boolean) => Base][] = [
  [/predicador|scott/, (m) => preacher(m)],
  [/curl.*(inclinad)/, inclineCurl],
  [/curl.*martillo|martillo/, () => curl('dumbbell')],
  [/curl.*(muneca)|muneca/, () => wristCurl(false)],
  [/curl.*invertid/, () => curl('barbell')],
  [/femoral|isquio/, legCurl],
  [/cuadricep|extension de pierna|extension de rodilla/, legExtension],
  [/prensa|leg press/, legPress],
  [/pantorrilla|gemelo|talones|calf/, calfRaise],
  [/hip thrust|puente|gluteo/, hipThrust],
  [/abductor/, () => hipMachine(true)],
  [/aductor/, () => hipMachine(false)],
  [/curl.*polea/, cableCurl],
  [/curl/, () => curl('ez')],
  [/frances|rompecraneos|skull/, pressFrances],
  [/triceps.*(cabeza|nuca)|copa/, overheadExt],
  [/triceps|patada|extension.*polea/, () => pushdown('handle')],
  [/press.*inclinad/, () => benchPress(true)],
  [/press.*(banca|pecho|plano)|bench|chest press/, (m) => (m ? chestPress() : benchPress(false))],
  [/press.*(militar|hombro|arnold)|press de hombro/, (m) => overheadPress(m)],
  [/jalon|pulldown|polea al pecho/, latPulldown],
  [/dominada|pull ?up|chin/, pullup],
  [/remo.*(polea|sentado|gironda)/, cableRow],
  [/remo.*(mancuerna|unilateral)/, dumbbellRow],
  [/remo|row/, barbellRow],
  [/peso muerto|deadlift|rumano/, deadlift],
  [/sentadilla|squat|hack|smith/, squat],
  [/zancada|estocada|lunge|bulgara/, lunge],
  [/fondo|dip/, dips],
  [/flexion|lagartija|push ?up/, pushup],
  [/pec ?deck|contractora|mariposa/, pecDeck],
  [/posterior|pajaro|reverse/, reverseFly],
  [/apertura|cruce|cristo|fly/, cableFly],
  [/lateral/, lateralRaise],
  [/frontal/, frontRaise],
  [/face ?pull/, facePull],
  [/encogimiento|shrug/, shrug],
  [/plancha|plank/, plank],
  [/mountain|escalador/, mountainClimbers],
  [/piernas|elevacion de rodillas|colgad/, legRaise],
  [/crunch.*polea|polea.*crunch/, cableCrunch],
  [/crunch|abdominal|encogimiento abdominal/, floorCrunch],
]

const BY_MUSCLE: Record<string, () => Base> = {
  pecho: () => benchPress(false),
  triceps: () => pushdown('handle'),
  espalda: cableRow,
  trapecio: shrug,
  biceps: () => curl('dumbbell'),
  antebrazo: () => wristCurl(false),
  hombros: () => overheadPress(true),
  abdomen: floorCrunch,
  piernas: legPress,
  gluteo: hipThrust,
  gemelos: calfRaise,
}

const VERBS: Record<Phase, string> = { hold0: 'Listo', up: 'Sube', hold1: 'Aprieta', down: 'Baja lento' }

const GENERIC_CUES = ['Muévete controlado, sin impulso.', 'Sube en 1 s y aprieta el músculo.', 'Baja lento en 2 s.']

type ExLike = Pick<Exercise, 'id' | 'name' | 'muscle' | 'equipment'>

/** Animación para un ejercicio: exacta si es de la rutina, por nombre o por músculo si no. */
export function demoFor(ex: ExLike): Demo {
  const n = norm(ex.name)
  let make = BY_ID[ex.id]
  if (!make) {
    const hit = BY_NAME.find(([re]) => re.test(n))
    const machine = ex.equipment === 'maquina' || /maquina/.test(n)
    make = hit ? () => hit[1](machine) : BY_MUSCLE[ex.muscle] ?? (() => curl('dumbbell'))
  }
  const b = make()
  return {
    ...b,
    muscle: ex.muscle as Muscle,
    verbs: { ...VERBS, ...b.verbs },
    tempo: { ...DEFAULT_TEMPO, ...b.tempo },
    cues: CUES[ex.id] ?? b.cues ?? GENERIC_CUES,
  }
}

/** Todas las plantillas, para la página de prueba. */
export const ALL_TEMPLATES: Record<string, () => Base> = {
  ...BY_ID,
  'sentadilla': squat,
  'peso-muerto': deadlift,
}
export function demoFromTemplate(key: string, muscle: Muscle): Demo {
  const b = ALL_TEMPLATES[key]()
  return { ...b, muscle, verbs: { ...VERBS, ...b.verbs }, tempo: { ...DEFAULT_TEMPO, ...b.tempo }, cues: CUES[key] ?? b.cues ?? GENERIC_CUES }
}
