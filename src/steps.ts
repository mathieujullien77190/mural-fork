/** Une étape de `docs/montage.md` : un titre `##`, une ligne `<!-- bois: …; modules: …; vis: …; cache: …; vue: … -->`, puis le texte. */
export interface Step {
  title: string
  body: string
  /** Groupes de pièces posés à cette étape : `fond:0-3`, `servo`… */
  wood: string[]
  modules: string[]
  /** Vis posées à cette étape (`id` de `calc/screws.ts`). */
  screws: string[]
  view: string
  /** Groupes et modules déjà posés mais masqués ici, pour voir dedans. */
  hide: string[]
}

const list = (s: string | undefined) => (s ?? '').split(',').map((v) => v.trim()).filter(Boolean)

export const parseSteps = (md: string): Step[] =>
  md
    .replace(/\r/g, '')
    .split(/^## /m)
    .slice(1)
    .flatMap((part) => {
      const mark = part.match(/<!--([\s\S]*?)-->/)
      if (!mark) return [] // section de texte seul
      const f = Object.fromEntries(mark[1].split(';').map((v) => { const i = v.indexOf(':'); return [v.slice(0, i).trim(), v.slice(i + 1).trim()] }))
      return [{ title: part.slice(0, part.indexOf('\n')).trim(), body: part.slice(part.indexOf('\n')).replace(mark[0], '').trim(), wood: list(f.bois), modules: list(f.modules), screws: list(f.vis), view: f.vue ?? 'iso', hide: list(f.cache) }]
    })

/** Le repère désigne-t-il ce groupe ? `fond` : tout le fond ; `fond:2` : une couche ; `fond:0-3` : plusieurs. */
export const picks = (selector: string, group: string): boolean => {
  const [name, range] = selector.split(':')
  const [g, layer] = group.split(':')
  if (name !== g) return false
  if (range === undefined) return true
  const [from, to = from] = range.split('-').map(Number)
  return Number(layer) >= from && Number(layer) <= to
}
