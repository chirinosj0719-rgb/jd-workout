import type { Muscle } from '../db/types'

export const MUSCLE_LABEL: Record<Muscle, string> = {
  pecho: 'pecho', triceps: 'tríceps', espalda: 'espalda', trapecio: 'trapecio', biceps: 'bíceps', antebrazo: 'antebrazo', hombros: 'hombros', abdomen: 'abdomen',
  piernas: 'piernas', gluteo: 'glúteo', gemelos: 'pantorrillas',
}

export const muscleLabel = (m: string) => MUSCLE_LABEL[m as Muscle] ?? m
