/** Rangement des coupes, sans dépendance : barres, puis panneaux. Longueurs en mm. */
export interface Stick { name: string; length: number }
export interface Bar { cuts: Stick[]; left: number }
/** Barres de même longueur. `margin` : ce que chaque morceau prend en plus, trait de scie compris. Le plus long d'abord, là où il laisse le moins de reste. */
export const packSticks = (list: Stick[], stock: number, margin: number): Bar[] => {
  const out: Bar[] = []
  for (const s of [...list].sort((a, b) => b.length - a.length)) {
    const need = s.length + margin
    if (need > stock) throw new Error(`${s.name} : ${need} mm dans une barre de ${stock}`)
    let best: Bar | undefined
    for (const bar of out) if (bar.left >= need && (!best || bar.left < best.left)) best = bar
    if (!best) out.push((best = { cuts: [], left: stock }))
    best.cuts.push(s)
    best.left -= need
  }
  return out
}

export interface Part { name: string; long: number; wide: number }
export interface Placed { name: string; long: number; wide: number; x: number; y: number; w: number; h: number }
export interface Sheet { length: number; width: number }
/** Vide d'un panneau, trait de scie du bord compris. */
export interface Free { x: number; y: number; w: number; h: number }
export interface Begun { parts: Placed[]; free: Free[] }
/** Un essai : chaque pièce dans le vide où elle est la plus juste, puis ce vide est coupé d'un bord à l'autre. */
const attempt = (list: Part[], sheet: Sheet, kerf: number, wideFirst: boolean, begun: Begun[]): Placed[][] => {
  // un trait de plus au bord : la dernière pièce n'en a pas besoin
  const out: Begun[] = begun.map((s) => ({ parts: [...s.parts], free: [...s.free] }))
  const open = () => ({ parts: [] as Placed[], free: [{ x: 0, y: 0, w: sheet.length + kerf, h: sheet.width + kerf }] })
  for (const p of list) {
    let best: { score: number; s: (typeof out)[number]; i: number; w: number; h: number } | undefined
    const look = (s: (typeof out)[number]) => {
      s.free.forEach((f, i) => {
        for (const [w, h] of [[p.long, p.wide], [p.wide, p.long]]) {
          const [dx, dy] = [f.w - w - kerf, f.h - h - kerf]
          if (dx < -1e-6 || dy < -1e-6) continue
          const score = Math.min(dx, dy)
          if (!best || score < best.score) best = { score, s, i, w, h }
        }
      })
    }
    for (const s of out) look(s)
    if (!best) {
      const fresh = open()
      look(fresh)
      if (!best) throw new Error(`${p.name} : ${p.long} × ${p.wide} ne tient pas dans le panneau`)
      out.push(fresh)
    }
    const { s, i, w, h } = best!
    const [f] = s.free.splice(i, 1)
    s.parts.push({ ...p, x: f.x, y: f.y, w, h })
    const [dx, dy] = [f.w - w - kerf, f.h - h - kerf]
    const across = wideFirst ? dx * f.h > dy * f.w : dx > dy
    const right: Free = { x: f.x + w + kerf, y: f.y, w: dx, h: across ? f.h : h + kerf }
    const below: Free = { x: f.x, y: f.y + h + kerf, w: across ? w + kerf : f.w, h: dy }
    s.free.push(...[right, below].filter((q) => q.w > 20 && q.h > 20))
  }
  return out.map((s) => s.parts)
}
const known = new Map<string, Placed[][]>()
/** Panneaux : beaucoup d'ordres essayés, toujours les mêmes, et le meilleur gardé. `begun` : panneaux déjà entamés. Toutes les coupes vont d'un bord à l'autre du morceau. */
export const packSheets = (list: Part[], sheet: Sheet, kerf: number, tries = 400, begun: Begun[] = []): Placed[][] => {
  const key = JSON.stringify([list, sheet, kerf, tries, begun])
  const seen = known.get(key)
  if (seen) return seen
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const sizes: ((p: Part) => number)[] = [(p) => p.long * p.wide, (p) => p.wide * 1e4 + p.long, (p) => p.long * 1e4 + p.wide]
  let best: Placed[][] | undefined
  // à nombre égal : le dernier panneau le plus vide
  const cost = (s: Placed[][]) => s.length + Math.min(...s.map((q) => q.reduce((n, p) => n + p.w * p.h, 0))) / (sheet.length * sheet.width)
  for (let t = 0; t < tries; t++) {
    const size = sizes[t % 3]
    const noise = t < 6 ? 0 : 0.35
    const order = list.map((p) => ({ p, v: size(p) * (1 - noise * random()) })).sort((a, b) => b.v - a.v).map(({ p }) => p)
    const got = attempt(order, sheet, kerf, t % 2 === 0, begun)
    if (!best || cost(got) < cost(best)) best = got
  }
  known.set(key, best!)
  return best!
}
