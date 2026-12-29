// Copie dans l'établi les planches de la table d'affleureuse qui servent à la voir de loin : ni électronique, ni moteurs, ni fraises, ni rangement.
// Seul endroit où un projet passe à l'autre. `--check` : dit si la copie n'est plus à jour.
import { readFileSync, writeFileSync } from 'node:fs'

const { PLATES } = await import('../affleureuse/src/calc/plates.ts')
const KEPT = { table: 'plateau', anneau: 'anneau', caisson: 'caisson', pieds: 'cales des pieds', butee: 'butée', bras: 'bras de la butée', aspiration: 'carter d’aspiration', protecteur: 'protecteur' }
const plates = PLATES.filter((p) => KEPT[p.part])
const inside = ([u, v], line) => line.reduce((odd, [a, b], i) => {
  const [c, d] = line[(i + 1) % line.length]
  return b > v !== d > v && u < ((c - a) * (v - b)) / (d - b) + a ? !odd : odd
}, false)
const AXES = { xy: [0, 1, 2], xz: [0, 2, 1], zy: [2, 1, 0] }
/** Une mortaise reste si un tenon gardé l'occupe ; vide, elle ne servait qu'à une pièce enlevée. */
const used = (p, slot) => {
  const at = []
  const [u, v, w] = AXES[p.plane]
  at[u] = slot.reduce((s, q) => s + q[0], 0) / slot.length
  at[v] = slot.reduce((s, q) => s + q[1], 0) / slot.length
  at[w] = p.from + p.t / 2
  return plates.some((q) => {
    const [a, b, c] = AXES[q.plane]
    return q !== p && at[c] > q.from && at[c] < q.from + q.t && inside([at[a], at[b]], q.outline)
  })
}
const r = (line) => line.map((q) => q.map((v) => Math.round(v * 100) / 100))
const rows = plates.map((p) => ({ what: KEPT[p.part], moves: p.group === 'butee', plane: p.plane, from: p.from, t: p.t, outline: r(p.outline), slots: p.slots.filter((s) => used(p, s)).map(r), round: r(p.round.filter(([, , radius]) => radius >= 12)) }))
const text = `// Écrit par scripts/router-plates.mjs (npm run router-plates) : ne pas modifier à la main.
type Point = [number, number]
export interface RouterPlate { what: string; moves: boolean; plane: 'xy' | 'xz' | 'zy'; from: number; t: number; outline: Point[]; slots: Point[][]; round: [number, number, number][] }
export const ROUTER_PLATES: RouterPlate[] = [
${rows.map((p) => `  ${JSON.stringify(p)},`).join('\n')}
]
`
const file = new URL('../etabli/src/router-plates.ts', import.meta.url)
if (!process.argv.includes('--check')) {
  writeFileSync(file, text)
  console.log(`${rows.length} planches sur ${PLATES.length}, ${Math.round(text.length / 1024)} Ko`)
} else if (readFileSync(file, 'utf8').replace(/\r\n/g, '\n') !== text) {
  console.error('ECHEC l’affleureuse de l’établi n’est plus à jour : npm run router-plates')
  process.exit(1)
} else console.log('ok    affleureuse de l’établi : mêmes planches que son projet')
