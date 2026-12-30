import type { Unit } from '../types'

export const UNIT_MULTIPLIERS: Record<Unit, number> = {
  rupees: 1,
  lakhs: 100_000,
  crores: 10_000_000,
}

export const UNITS: Unit[] = ['rupees', 'lakhs', 'crores']

export function isUnit(value: unknown): value is Unit {
  return typeof value === 'string' && UNITS.includes(value as Unit)
}

export function toInr(value: number, unit: Unit): number {
  return Math.round(value * UNIT_MULTIPLIERS[unit])
}

export function isSafeInr(value: number, unit: Unit): boolean {
  return Number.isSafeInteger(toInr(value, unit))
}
