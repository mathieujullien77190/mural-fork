import type { Point } from '../path/index.ts'
import { readSvg, unpack, type Drawing } from './svg.ts'

const path = (pts: Point[]) => `M${pts.map((p) => p.map((v) => v.toFixed(2)).join(' ')).join('L')}`
const curve = (n: number, f: (k: number) => Point) => path(Array.from({ length: n + 1 }, (_, i) => f(i / n)))
const page = (w: number, h: number, d: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><path fill="none" stroke="#000" d="${d}"/></svg>`
const TAU = 2 * Math.PI
/** Dessins préparés (lib/drawing/scripts/), chargés à la demande. */
const PREPARED: Record<string, () => Promise<{ default: { ratio: number; strokes: number[][] } }>> = {
  'Montagne en hachures': () => import('./drawings/montagne.json'),
  'Carte du monde, pays grisés': () => import('./drawings/monde-gris.json'),
  'Carte du monde, frontières': () => import('./drawings/monde.json'),
}
/** Dessins simples, écrits ici en SVG. */
const SIMPLE: Record<string, string> = {
  Maison: page(120, 90, 'M20 80V42H76V80ZM14 46 48 16 82 46M42 80V58H54V80M26 50H36V60H26ZM60 50H70V60H60ZM62 28V16H70V35M4 80H116M100 80V56M100 56C86 56 86 38 96 36C96 24 112 26 110 38C118 42 114 56 100 56'),
  Fleur: page(100, 100, curve(720, (k) => [50 + 46 * Math.cos(TAU * 8 * k) * Math.cos(TAU * k * 3), 50 + 46 * Math.cos(TAU * 8 * k) * Math.sin(TAU * k * 3)])),
  Spirale: page(100, 100, curve(900, (k) => [50 + 47 * k * Math.cos(TAU * 12 * k), 50 + 47 * k * Math.sin(TAU * 12 * k)])),
}

/** Noms des dessins d'exemple, dans l'ordre du menu. */
export const EXAMPLES = [...Object.keys(PREPARED), ...Object.keys(SIMPLE)]

export const loadExample = async (name: string): Promise<Drawing> => (PREPARED[name] ? unpack((await PREPARED[name]()).default) : readSvg(SIMPLE[name]))
