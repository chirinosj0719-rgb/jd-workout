// Figura animada para explicar ejercicios: un muñeco de trazos gruesos (estilo pictograma)
// que va de la pose A (inicio) a la pose B (contracción). Todo en un viewBox de 200 × 160.
//
// Ángulos absolutos en grados: 0 = hacia abajo, 90 = hacia adelante (derecha), 180 = arriba,
// -90 = atrás. Dirección = (sin a, cos a) porque en SVG la y crece hacia abajo.

export type Vec = [number, number]

export const FLOOR = 150

/** Largos de cada segmento. */
export const L = { torso: 44, neck: 5, head: 9, ua: 27, fa: 25, hand: 5, th: 35, sh: 35, foot: 8 }

export const dir = (a: number): Vec => {
  const r = (a * Math.PI) / 180
  return [Math.sin(r), Math.cos(r)]
}
export const add = (p: Vec, d: Vec, len = 1): Vec => [p[0] + d[0] * len, p[1] + d[1] * len]
export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1]]
const angleOf = (from: Vec, to: Vec) => (Math.atan2(to[0] - from[0], to[1] - from[1]) * 180) / Math.PI

/** Extremidad: por ángulos (a) o por destino con cinemática inversa (to). */
export type Limb =
  | { a: [number, number]; rel?: boolean; k?: [number, number] }
  | { to: Vec; bend: 1 | -1; k?: [number, number] }

export interface SidePose {
  hip: Vec
  torso: number
  head?: number // inclinación extra de la cabeza
  arm: Limb
  arm2?: Limb
  leg: Limb
  leg2?: Limb
  hand?: number // ángulo de la mano relativo al antebrazo (curl de muñeca)
  foot?: number // ángulo absoluto del pie (si no, perpendicular a la canilla)
}

export interface FrontPose {
  cx: number
  hip: number // y de la cadera
  sh?: number // subir hombros (negativo = arriba)
  arm: { a: [number, number]; k?: [number, number] }
  seated?: boolean
  legs?: number // abrir rodillas (abductores)
}

export type Pose = SidePose | FrontPose

export type Paint = 'body' | 'far' | 'prop' | 'propHi' | 'pad' | 'metal' | 'plate' | 'hole' | 'cable' | 'hl' | 'shadow'
export type Prim =
  | { k: 'l'; pts: Vec[]; w: number; c: Paint; o?: number }
  | { k: 'c'; c: Vec; r: number; f: Paint; o?: number }
  | { k: 'e'; c: Vec; rx: number; ry: number; f: Paint; o?: number }

export type Implement = 'barbell' | 'ez' | 'dumbbell' | 'handle' | 'bar' | 'rope' | 'pad' | 'none'
export type Muscle = 'pecho' | 'triceps' | 'espalda' | 'trapecio' | 'biceps' | 'antebrazo' | 'hombros' | 'abdomen' | 'piernas' | 'gluteo' | 'gemelos'

export interface Rig {
  view: 'side' | 'front'
  A: Pose
  B: Pose
  props?: Prim[] // detrás de la figura
  mid?: Prim[] // sobre el tronco y bajo el brazo cercano (apoyos)
  fore?: Prim[] // delante de la figura
  handLen?: number // mano más larga para ver el gesto de muñeca
  imp?: Implement
  cable?: Vec // polea: el cable va de aquí a la(s) mano(s)
  cable2?: Vec // segunda polea (vista de frente, brazo izquierdo)
  lever?: Vec // pivote de una máquina: brazo rígido hasta la mano
  supine?: boolean // boca arriba: el pecho mira hacia arriba
  alt?: boolean // las extremidades lejanas van al revés (mountain climbers)
  air?: boolean // colgado: el encuadre no baja hasta el piso
  legPad?: 'front' | 'back' // rodillo de máquina en el tobillo (extensión / curl femoral)
  footPlate?: number // plataforma bajo los pies (prensa): ángulo de la plataforma
  track?: 'hand' | 'foot' | 'none'
}

// ---------- interpolación ----------

/** Interpola números en estructuras iguales (objetos, arreglos); lo demás se toma de a. */
export function lerpDeep<T>(a: T, b: T, t: number): T {
  if (typeof a === 'number' && typeof b === 'number') return (a + (b - a) * t) as T
  if (Array.isArray(a) && Array.isArray(b)) return a.map((x, i) => lerpDeep(x, b[i], t)) as T
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const out: Record<string, unknown> = {}
    for (const key of Object.keys(a)) {
      const av = (a as Record<string, unknown>)[key]
      const bv = (b as Record<string, unknown>)[key]
      out[key] = bv === undefined ? av : lerpDeep(av, bv, t)
    }
    return out as T
  }
  return a
}

/** Cinemática inversa de dos huesos. Si no alcanza, estira hacia el destino. */
export function ik(S: Vec, T: Vec, l1: number, l2: number, bend: 1 | -1): [Vec, Vec] {
  const dx = T[0] - S[0]
  const dy = T[1] - S[1]
  let d = Math.hypot(dx, dy) || 0.001
  const base = Math.atan2(dy, dx)
  if (d >= l1 + l2) {
    const u: Vec = [dx / d, dy / d]
    return [add(S, u, l1), add(S, u, l1 + l2)]
  }
  d = Math.max(d, Math.abs(l1 - l2) + 0.001)
  const c = Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))
  const ang = base + bend * Math.acos(c)
  return [[S[0] + Math.cos(ang) * l1, S[1] + Math.sin(ang) * l1], T]
}

function solve(root: Vec, limb: Limb, l1: number, l2: number, torso: number): [Vec, Vec] {
  const k = limb.k ?? [1, 1]
  if ('to' in limb) return ik(root, limb.to, l1 * k[0], l2 * k[1], limb.bend)
  const off = limb.rel ? torso : 0
  const j = add(root, dir(limb.a[0] + off), l1 * k[0])
  return [j, add(j, dir(limb.a[1] + off), l2 * k[1])]
}

// ---------- articulaciones ----------

export interface SideJoints {
  hip: Vec; sh: Vec; neck: Vec; head: Vec
  el: Vec; wr: Vec; hd: Vec
  el2: Vec; wr2: Vec; hd2: Vec
  kn: Vec; an: Vec; ft: Vec
  kn2: Vec; an2: Vec; ft2: Vec
}

export function sideJoints(p: SidePose, handLen: number = L.hand): SideJoints {
  const sh = add(p.hip, dir(p.torso), L.torso)
  const neck = add(sh, dir(p.torso + (p.head ?? 0) * 0.4), L.neck)
  const head = add(neck, dir(p.torso + (p.head ?? 0)), L.head)
  const [el, wr] = solve(sh, p.arm, L.ua, L.fa, p.torso)
  const [el2, wr2] = solve(sh, p.arm2 ?? p.arm, L.ua, L.fa, p.torso)
  const handA = (e: Vec, w: Vec) => angleOf(e, w) + (p.hand ?? 0)
  const hd = add(wr, dir(handA(el, wr)), handLen)
  const hd2 = add(wr2, dir(handA(el2, wr2)), handLen)
  const [kn, an] = solve(p.hip, p.leg, L.th, L.sh, p.torso)
  const [kn2, an2] = solve(p.hip, p.leg2 ?? p.leg, L.th, L.sh, p.torso)
  const footA = (k: Vec, a: Vec) => p.foot ?? angleOf(k, a) + 90
  const ft = add(an, dir(footA(kn, an)), L.foot)
  const ft2 = add(an2, dir(footA(kn2, an2)), L.foot)
  return { hip: p.hip, sh, neck, head, el, wr, hd, el2, wr2, hd2, kn, an, ft, kn2, an2, ft2 }
}

export interface FrontJoints {
  hipY: number; cx: number
  shR: Vec; shL: Vec; neck: Vec; head: Vec
  elR: Vec; hdR: Vec; elL: Vec; hdL: Vec
  hipR: Vec; hipL: Vec; knR: Vec; knL: Vec; anR: Vec; anL: Vec
}

export function frontJoints(p: FrontPose): FrontJoints {
  const sy = p.hip - L.torso + 2 + (p.sh ?? 0)
  const shR: Vec = [p.cx + 15, sy]
  const shL: Vec = [p.cx - 15, sy]
  const neck: Vec = [p.cx, p.hip - L.torso - 3]
  const head: Vec = [p.cx, p.hip - L.torso - L.neck - L.head - 1]
  const k = p.arm.k ?? [1, 1]
  const d0 = dir(p.arm.a[0])
  const d1 = dir(p.arm.a[1])
  const elR: Vec = [shR[0] + d0[0] * L.ua * k[0], shR[1] + d0[1] * L.ua]
  const hdR: Vec = [elR[0] + d1[0] * (L.fa + L.hand) * k[1], elR[1] + d1[1] * (L.fa + L.hand)]
  const mirror = (v: Vec): Vec => [2 * p.cx - v[0], v[1]]
  const hipR: Vec = [p.cx + 7, p.hip + 2]
  const hipL: Vec = [p.cx - 7, p.hip + 2]
  const sp = p.legs ?? 0
  const knR: Vec = p.seated ? [p.cx + 11 + sp, p.hip + 7] : [p.cx + 9, p.hip + 34]
  const anR: Vec = p.seated ? [p.cx + 12 + sp * 0.7, FLOOR - 4] : [p.cx + 10, FLOOR - 4]
  return {
    hipY: p.hip, cx: p.cx, shR, shL, neck, head,
    elR, hdR, elL: mirror(elR), hdL: mirror(hdR),
    hipR, hipL, knR, knL: mirror(knR), anR, anL: mirror(anR),
  }
}

// ---------- dibujo ----------

const W = { torso: 15, ua: 8.5, fa: 7.5, hand: 5.5, th: 11.5, sh: 9.5, foot: 6, neck: 6 }

function implementAt(imp: Implement | undefined, el: Vec, hd: Vec, far: boolean, cable?: Vec): Prim[] {
  const o = far ? 0.35 : 1
  switch (imp) {
    case 'barbell':
      return far ? [] : [{ k: 'c', c: hd, r: 12, f: 'plate' }, { k: 'c', c: hd, r: 3, f: 'hole' }]
    case 'ez':
      return far ? [] : [{ k: 'c', c: hd, r: 8.5, f: 'plate' }, { k: 'c', c: hd, r: 2.5, f: 'hole' }]
    case 'dumbbell':
      return [{ k: 'c', c: hd, r: 6.5, f: 'plate', o }, { k: 'c', c: hd, r: 2, f: 'hole', o }]
    case 'handle':
      return far ? [] : [{ k: 'c', c: hd, r: 3.6, f: 'metal' }]
    case 'bar':
      return far ? [] : [{ k: 'l', pts: [[hd[0] - 9, hd[1]], [hd[0] + 9, hd[1]]], w: 4, c: 'metal' }]
    case 'rope': {
      if (far) return []
      const away = cable ? dir(angleOf(cable, hd)) : ([0, 1] as Vec)
      return [{ k: 'l', pts: [hd, add(hd, away, 7)], w: 3.5, c: 'metal' }, { k: 'c', c: add(hd, away, 8), r: 2.6, f: 'metal' }]
    }
    case 'pad': {
      const d = dir(angleOf(el, hd))
      return [{ k: 'l', pts: [add(el, d, 6), add(hd, d, -2)], w: 9, c: 'prop', o }]
    }
    default:
      return []
  }
}

/** Primitivas del cuadro para la pose ya interpolada. hl = intensidad del músculo (0–1). */
export function drawFrame(rig: Rig, p: Pose, muscle: Muscle | null, hl: number, farPose?: Pose): Prim[] {
  return rig.view === 'side' ? drawSide(rig, p as SidePose, muscle, hl, farPose as SidePose | undefined) : drawFront(rig, p as FrontPose, muscle, hl)
}

function drawSide(rig: Rig, p: SidePose, muscle: Muscle | null, hl: number, farPose?: SidePose): Prim[] {
  const j = sideJoints(p, rig.handLen)
  const jf = farPose ? sideJoints(farPose, rig.handLen) : j
  const out: Prim[] = []
  out.push({ k: 'e', c: [j.hip[0] + 4, FLOOR + 1], rx: 34, ry: 3.2, f: 'shadow' })
  out.push(...(rig.props ?? []))
  if (rig.cable) {
    out.push({ k: 'l', pts: [rig.cable, j.hd], w: 1.3, c: 'cable' })
    out.push({ k: 'c', c: rig.cable, r: 4.5, f: 'metal' })
  }
  if (rig.lever) out.push({ k: 'l', pts: [rig.lever, j.hd], w: 5, c: 'metal' }, { k: 'c', c: rig.lever, r: 4, f: 'metal' })
  // lejanas (tenues)
  const far = (a: Vec, b: Vec, w: number): Prim => ({ k: 'l', pts: [a, b], w, c: 'far' })
  out.push(far(j.hip, jf.kn2, W.th), far(jf.kn2, jf.an2, W.sh), far(jf.an2, jf.ft2, W.foot))
  out.push(far(j.sh, jf.el2, W.ua), far(jf.el2, jf.wr2, W.fa), far(jf.wr2, jf.hd2, W.hand))
  out.push(...implementAt(rig.imp, jf.el2, jf.hd2, true, rig.cable))
  // cuerpo
  out.push({ k: 'l', pts: [j.hip, j.sh], w: W.torso, c: 'body' })
  out.push({ k: 'l', pts: [j.sh, j.neck], w: W.neck, c: 'body' })
  out.push({ k: 'c', c: j.head, r: L.head, f: 'body' })
  // cercanas
  const near = (a: Vec, b: Vec, w: number): Prim => ({ k: 'l', pts: [a, b], w, c: 'body' })
  out.push(near(j.hip, j.kn, W.th), near(j.kn, j.an, W.sh), near(j.an, j.ft, W.foot))
  if (rig.legPad) {
    const shin = dir(angleOf(j.kn, j.an) + (rig.legPad === 'front' ? -90 : 90))
    out.push({ k: 'c', c: add(add(j.an, dir(angleOf(j.an, j.kn)), 3), shin, 7.5), r: 5.5, f: 'pad' })
  }
  if (rig.footPlate != null) {
    const d = dir(rig.footPlate)
    const n = dir(rig.footPlate - 90)
    const c = add([(j.an[0] + j.ft[0]) / 2, (j.an[1] + j.ft[1]) / 2], n, 4.5)
    out.push({ k: 'l', pts: [add(c, d, -14), add(c, d, 14)], w: 6, c: 'pad' })
  }
  out.push(...(rig.mid ?? []))
  out.push(near(j.sh, j.el, W.ua), near(j.el, j.wr, W.fa), near(j.wr, j.hd, W.hand))
  out.push(...implementAt(rig.imp, j.el, j.hd, false, rig.cable))
  out.push(...(rig.fore ?? []))
  if (muscle) out.push(...sideHighlight(j, p, muscle, hl, !!rig.supine))
  return out
}

function seg(a: Vec, b: Vec, from: number, to: number, off: Vec = [0, 0]): Vec[] {
  return [
    [a[0] + (b[0] - a[0]) * from + off[0], a[1] + (b[1] - a[1]) * from + off[1]],
    [a[0] + (b[0] - a[0]) * to + off[0], a[1] + (b[1] - a[1]) * to + off[1]],
  ]
}

function sideHighlight(j: SideJoints, p: SidePose, m: Muscle, o: number, supine: boolean): Prim[] {
  const front = dir(p.torso + (supine ? 90 : -90))
  const back: Vec = [-front[0], -front[1]]
  const sc = (v: Vec, s: number): Vec => [v[0] * s, v[1] * s]
  const hl = (pts: Vec[], w: number): Prim => ({ k: 'l', pts, w, c: 'hl', o })
  switch (m) {
    case 'pecho': return [hl(seg(j.hip, j.sh, 0.62, 0.9, sc(front, 4.5)), 6.5)]
    case 'abdomen': return [hl(seg(j.hip, j.sh, 0.14, 0.52, sc(front, 4.5)), 6)]
    case 'espalda': return [hl(seg(j.hip, j.sh, 0.38, 0.88, sc(back, 4.5)), 6.5)]
    case 'trapecio': return [hl([add(j.sh, back, 3), j.neck], 6.5)]
    case 'hombros': return [{ k: 'c', c: j.sh, r: 6.2, f: 'hl', o }]
    case 'biceps': case 'triceps': return [hl(seg(j.sh, j.el, 0.18, 0.86), 5.5)]
    case 'antebrazo': return [hl(seg(j.el, j.wr, 0.15, 0.9), 5)]
    case 'piernas': return [hl(seg(j.hip, j.kn, 0.15, 0.85), 7)]
    case 'gluteo': return [{ k: 'c', c: add(j.hip, back, 3), r: 6.5, f: 'hl', o }]
    case 'gemelos': return [hl(seg(j.kn, j.an, 0.15, 0.7), 6)]
  }
}

function drawFront(rig: Rig, p: FrontPose, muscle: Muscle | null, hl: number): Prim[] {
  const j = frontJoints(p)
  const out: Prim[] = []
  out.push({ k: 'e', c: [p.cx, FLOOR + 1], rx: 30, ry: 3.2, f: 'shadow' })
  out.push(...(rig.props ?? []))
  if (rig.cable) out.push({ k: 'l', pts: [rig.cable, j.hdR], w: 1.3, c: 'cable' }, { k: 'c', c: rig.cable, r: 4.5, f: 'metal' })
  if (rig.cable2) out.push({ k: 'l', pts: [rig.cable2, j.hdL], w: 1.3, c: 'cable' }, { k: 'c', c: rig.cable2, r: 4.5, f: 'metal' })
  const b = (a: Vec, c: Vec, w: number): Prim => ({ k: 'l', pts: [a, c], w, c: 'body' })
  // piernas
  for (const [h, k, a, s] of [[j.hipR, j.knR, j.anR, 1], [j.hipL, j.knL, j.anL, -1]] as [Vec, Vec, Vec, number][]) {
    out.push(b(h, k, W.th), b(k, a, W.sh), b(a, [a[0] + s * 5, a[1] + 1], W.foot))
  }
  // tronco
  const top = Math.min(j.shR[1], j.shL[1]) + 4
  out.push({ k: 'l', pts: [[p.cx, p.hip - 1], [p.cx, top]], w: 22, c: 'body' })
  out.push({ k: 'l', pts: [j.shL, j.shR], w: 10, c: 'body' })
  out.push({ k: 'l', pts: [j.shL, j.neck, j.shR], w: 7, c: 'body' })
  out.push({ k: 'l', pts: [j.neck, [p.cx, j.head[1] + 6]], w: W.neck, c: 'body' })
  out.push({ k: 'c', c: j.head, r: L.head, f: 'body' })
  out.push(...(rig.mid ?? []))
  // brazos
  for (const [sh, el, hd] of [[j.shR, j.elR, j.hdR], [j.shL, j.elL, j.hdL]] as [Vec, Vec, Vec][]) {
    out.push(b(sh, el, W.ua), b(el, hd, W.fa))
    out.push(...implementAt(rig.imp, el, hd, false))
  }
  out.push(...(rig.fore ?? []))
  if (muscle) out.push(...frontHighlight(j, muscle, hl))
  return out
}

function frontHighlight(j: FrontJoints, m: Muscle, o: number): Prim[] {
  const hl = (pts: Vec[], w: number): Prim => ({ k: 'l', pts, w, c: 'hl', o })
  const cy = Math.min(j.shR[1], j.shL[1])
  switch (m) {
    case 'hombros': return [{ k: 'c', c: j.shR, r: 6, f: 'hl', o }, { k: 'c', c: j.shL, r: 6, f: 'hl', o }]
    case 'trapecio': return [hl([j.shL, j.neck, j.shR], 5)]
    case 'pecho': return [hl([[j.cx - 11, cy + 9], [j.cx - 2, cy + 10]], 7), hl([[j.cx + 2, cy + 10], [j.cx + 11, cy + 9]], 7)]
    case 'espalda': return [hl([[j.cx - 10, cy + 12], [j.cx + 10, cy + 12]], 8)]
    case 'abdomen': return [hl([[j.cx, j.hipY - 18], [j.cx, j.hipY - 4]], 8)]
    case 'biceps': case 'triceps': return [hl(seg(j.shR, j.elR, 0.2, 0.85), 5.5), hl(seg(j.shL, j.elL, 0.2, 0.85), 5.5)]
    case 'antebrazo': return [hl(seg(j.elR, j.hdR, 0.15, 0.8), 5), hl(seg(j.elL, j.hdL, 0.15, 0.8), 5)]
    case 'piernas': return [hl(seg(j.hipR, j.knR, 0.15, 0.85), 7), hl(seg(j.hipL, j.knL, 0.15, 0.85), 7)]
    case 'gluteo': return [{ k: 'c', c: [j.hipR[0] + 2, j.hipY], r: 5.5, f: 'hl', o }, { k: 'c', c: [j.hipL[0] - 2, j.hipY], r: 5.5, f: 'hl', o }]
    case 'gemelos': return [hl(seg(j.knR, j.anR, 0.2, 0.7), 6), hl(seg(j.knL, j.anL, 0.2, 0.7), 6)]
  }
}

/** Punto que se sigue para dibujar la trayectoria (mano o pie cercano). */
export function trackPoint(rig: Rig, p: Pose): Vec | null {
  if (rig.track === 'none') return null
  if (rig.view === 'front') return frontJoints(p as FrontPose).hdR
  const j = sideJoints(p as SidePose, rig.handLen)
  return rig.track === 'foot' ? j.an : j.hd
}

export interface Pad { t: number; r: number; b: number; l: number }

/**
 * Encuadre automático: la caja que contiene a la figura en todo el movimiento (más las poleas),
 * con proporción 5:4 y el piso siempre abajo. Así la figura llena la miniatura.
 */
export function fitBox(rig: Rig, pad: Pad, minW: number): [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  const grow = (v: Vec, r = 0) => {
    x0 = Math.min(x0, v[0] - r); x1 = Math.max(x1, v[0] + r)
    y0 = Math.min(y0, v[1] - r); y1 = Math.max(y1, v[1] + r)
  }
  const skip = new Set<Paint>(['prop', 'propHi', 'pad', 'metal', 'cable', 'shadow'])
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const pose = lerpDeep(rig.A, rig.B, t)
    const far = rig.alt ? lerpDeep(rig.A, rig.B, 1 - t) : undefined
    for (const p of drawFrame(rig, pose, null, 0, far)) {
      if (p.k === 'l') { if (!skip.has(p.c)) p.pts.forEach((v) => grow(v, p.w / 2)) }
      else if (p.k === 'c' && !skip.has(p.f)) grow(p.c, p.r)
    }
  }
  for (const v of [rig.cable, rig.cable2, rig.lever]) if (v) grow(v, 5)
  if (!rig.air) y1 = Math.max(y1, FLOOR + 3)
  x0 -= pad.l; x1 += pad.r; y0 -= pad.t; y1 += pad.b
  let w = x1 - x0
  let h = y1 - y0
  if (w / h < 1.25) { const nw = h * 1.25; x0 -= (nw - w) / 2; w = nw }
  else { const nh = w / 1.25; y0 -= nh - h; h = nh }
  if (w < minW) { const s = minW / w; x0 -= (w * s - w) / 2; y0 -= h * s - h; w *= s; h *= s }
  return [x0, y0, w, h]
}
