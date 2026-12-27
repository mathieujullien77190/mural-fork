import { writeFileSync } from 'node:fs'

/** Range les traits pour lever le stylo le moins loin possible : toujours le bout libre le plus proche. */
export const inOrder = (strokes) => {
  const left = strokes.map((s) => s)
  const out = []
  let [x, y] = [0.5, 0]
  while (left.length) {
    let [best, at, flip] = [Infinity, 0, false]
    for (let i = 0; i < left.length; i++) {
      const s = left[i]
      const [a, b] = [s[0], s[s.length - 1]]
      const da = (a[0] - x) ** 2 + (a[1] - y) ** 2
      const db = (b[0] - x) ** 2 + (b[1] - y) ** 2
      if (da < best) [best, at, flip] = [da, i, false]
      if (db < best) [best, at, flip] = [db, i, true]
    }
    const s = left[at]
    left[at] = left[left.length - 1]
    left.pop()
    out.push(flip ? s.slice().reverse() : s)
    ;[x, y] = out[out.length - 1].at(-1)
  }
  return out
}

/** Écrit un dessin prêt à tracer : coordonnées entières, 10 000 = la largeur ; un trait = [x, y, x, y, …]. `strokes` : les traits, ou une liste de { color, strokes } pour un dessin en couleurs. */
export const save = (name, ratio, strokes) => {
  const pack = (list) => list.map((s) => s.flatMap((p) => p.map((v) => Math.round(v * 10000)))).filter((s) => s.length > 3)
  const inks = strokes[0]?.color ? strokes.map((ink) => ({ color: ink.color, flat: pack(ink.strokes) })) : null
  const flat = inks ? inks.flatMap((ink) => ink.flat) : pack(strokes)
  writeFileSync(new URL(`../drawings/${name}.json`, import.meta.url), JSON.stringify({ ratio, ...(inks && { colors: inks.map((ink) => [ink.color, ink.flat.length]) }), strokes: flat }))
  console.log(name, flat.length, 'traits', flat.reduce((n, s) => n + s.length / 2, 0), 'points', inks?.map((ink) => `${ink.color} ${ink.flat.length}`).join(', ') ?? '')
}
