import { nb } from '#lib/ui'
import { packSticks, type Bar, type Placed, type Sheet } from './calc/cuts.ts'
import { BATTEN, KERF, layout, MDF, START } from './calc/layout.ts'
import { BAR, barSticks, PRICES, mdfSheets, RIB, ribSticks, SHEET, plySheets, SPARE, STRIP, stripSticks } from './calc/summary.ts'
import { LINKS } from './calc/shopping.ts'
import { mainCuts, type Run } from './calc/power.ts'
import { flexCut, hoseCuts, HOSE_GIVEN, HOSE_ROLL, POST } from './calc/separator.ts'

/** Couronne de 3G2,5 (mm). */
const CABLE_COIL = 50000
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '', ...children: Node[]) => {
  const node = document.createElement(tag)
  node.textContent = text
  if (className) node.className = className
  node.append(...children)
  return node
}
const euros = (v: number) => `${nb(v, 2)} €`
const sizeName = ({ length, width }: Sheet) => `${length / 10} × ${width / 10} cm`

/** Barres dessinées à l'échelle ; les pareilles une seule fois, avec leur nombre. */
const drawBars = (bars: Bar[], stock: number, margin: number) => {
  const same = new Map<string, { bar: Bar; count: number }>()
  for (const bar of bars) {
    const key = bar.cuts.map((c) => `${c.name}/${c.length}`).join('|')
    const known = same.get(key)
    if (known) known.count++
    else same.set(key, { bar, count: 1 })
  }
  const box = el('div', '', 'bars')
  let n = 0
  for (const { bar, count } of same.values()) {
    const line = el('div', '', 'bar')
    for (const c of bar.cuts) {
      const cut = el('div', '', 'cut', el('b', String(c.length)), el('span', c.name))
      cut.style.width = `${((c.length + margin) / stock) * 100}%`
      cut.title = `${c.name} : coupe à ${c.length + margin} mm au plus, finis à ${c.length}`
      line.append(cut)
    }
    if (bar.left > 0) {
      const rest = el('div', bar.left > 250 ? `reste ${Math.round(bar.left)}` : '', 'rest')
      rest.style.width = `${(bar.left / stock) * 100}%`
      line.append(rest)
    }
    box.append(el('div', '', 'bar-row', el('span', count > 1 ? `n° ${n + 1} à ${n + count}` : `n° ${n + 1}`, 'bar-name'), line))
    n += count
  }
  return box
}
/** Tous les morceaux souples, un par ligne : son numéro, d'où à où, et sa longueur, à la demande de l'utilisateur. */
const drawRuns = (groups: [string, Run[]][]) => {
  const body = el('tbody')
  for (const [title, runs] of groups) {
    body.append(el('tr', '', 'total', el('td', title), el('td'), el('td'), el('td', `${nb(runs.reduce((n, r) => n + r.length, 0) / 1000, 1)} m`)))
    for (const r of runs) body.append(el('tr', '', '', el('td', r.mark), el('td', r.name), el('td', `${r.drawn} mm`), el('td', '', '', el('b', `${nb(r.length / 1000, 1)} m`))))
  }
  return el('table', '', '', el('thead', '', '', el('tr', '', '', ...['N°', 'De → à', 'Dessinée', 'À couper'].map((t) => el('th', t)))), body)
}
const sticksOf = (runs: Run[]) => runs.map((r) => ({ name: `${r.mark} ${r.name}`, length: r.length }))
const NS = 'http://www.w3.org/2000/svg'
const shape = (tag: string, attributes: Record<string, string | number>, text = '') => {
  const node = document.createElementNS(NS, tag)
  for (const [k, v] of Object.entries(attributes)) node.setAttribute(k, String(v))
  node.textContent = text
  return node
}
const drawSheet = (parts: Placed[], { length, width }: Sheet, i: number) => {
  const svg = shape('svg', { viewBox: `-4 -4 ${length + 8} ${width + 8}`, class: 'sheet', role: 'img', 'aria-label': `Panneau ${i + 1}` })
  svg.append(shape('rect', { x: 0, y: 0, width: length, height: width, class: 'sheet-rest' }))
  for (const p of parts) {
    const g = shape('g', {})
    // le texte suit le grand côté, et rapetisse dans les bandes
    const tall = p.h > p.w
    const [run, room] = tall ? [p.h, p.w] : [p.w, p.h]
    const dims = `${p.long} × ${p.wide}`
    const [cx, cy] = [p.x + p.w / 2, p.y + p.h / 2]
    const font = Math.max(16, Math.min(38, room * 0.5, run / (dims.length * 0.6)))
    const both = room > font * 2.4
    const turn = tall ? `rotate(-90 ${cx} ${cy})` : ''
    g.append(shape('title', {}, `${p.name} : ${dims} mm`), shape('rect', { x: p.x, y: p.y, width: p.w, height: p.h, class: 'sheet-part' }))
    g.append(shape('text', { x: cx, y: cy + font * (both ? -0.1 : 0.35), 'font-size': font, transform: turn }, dims))
    if (both) g.append(shape('text', { x: cx, y: cy + font * 0.9, 'font-size': Math.max(14, Math.min(font * 0.75, run / (p.name.length * 0.55))), transform: turn, class: 'soft' }, p.name))
    svg.append(g)
  }
  return el('figure', '', '', svg as unknown as Node, el('figcaption', `Panneau ${i + 1}`))
}

/** Page « Calcul des coupes » : combien acheter, à quel prix, et quoi prendre dans chaque barre. */
export const cutsPage = (): HTMLElement => {
  const l = layout(START)
  const page = el('div', '', 'cuts')
  const bars = packSticks(barSticks(l), BAR.length, BAR.extra)
  const strips = packSticks(stripSticks(), STRIP.length, STRIP.extra)
  const sheets = plySheets(l)
  const mdf = mdfSheets(l)
  const tubes = hoseCuts(l)
  const rolls = packSticks(sticksOf(tubes), HOSE_ROLL, 0)
  const mains = mainCuts(l)
  const flex = flexCut(l)
  const ribs = packSticks(ribSticks(l), RIB.length + KERF, KERF)
  const rows: [string, string, number, number][] = [
    ['Chevron sapin 63 × 75, 3 m', LINKS.bar, bars.length + SPARE, PRICES.bar],
    [`Lambourde sapin ${BATTEN.raw.join(' × ')}, 3 m`, LINKS.strip, strips.length + SPARE, PRICES.strip],
    [`Contreplaqué peuplier 15 mm, ${sizeName(SHEET)}`, LINKS.sheet, sheets.length, SHEET.price],
    [`MDF 15 mm, ${sizeName(MDF)}`, LINKS.mdf, mdf.length, MDF.price],
    ['Tasseau MDF 10 × 40, 2,44 m, renforts des tiroirs', LINKS.rib, ribs.length, RIB.price],
  ]
  const body = el('tbody')
  for (const [name, link, count, price] of rows) {
    const a = el('a', name)
    Object.assign(a, { href: link, target: '_blank', rel: 'noopener' })
    body.append(el('tr', '', '', el('td', '', '', a), el('td', String(count)), el('td', euros(price)), el('td', euros(count * price))))
  }
  const total = rows.reduce((n, [, , count, price]) => n + count * price, 0)
  body.append(el('tr', '', 'total', el('td', 'Total du bois'), el('td'), el('td'), el('td', euros(total))))
  page.append(
    el('h1', 'Calcul des coupes'),
    el('p', 'Prix relevés chez Leroy Merlin le 29 décembre 2026. La quincaillerie n’y est pas.'),
    el('blockquote', '', '', el('p', 'Mesure les machines avant d’acheter et de couper : voir la page « À faire ».')),
    el('table', '', '', el('thead', '', '', el('tr', '', '', ...['À acheter', 'Nombre', 'Prix', 'Total'].map((t) => el('th', t)))), body),
    el('p', `Le compte prend toujours ${SPARE} chevron et ${SPARE} lambourde en plus, au cas où. Ils ne sont pas dans les dessins.`),
    el('h2', `Chevrons : ${bars.length} barres de 3 m`),
    el('p', `Longueurs finies, en mm. Coupe chaque morceau jusqu’à ${nb(BAR.extra / 10, 1)} cm plus long, dégauchis à 58 × 64, puis mets à la longueur.`),
    el('p', 'Établi et range-bois sont rangés ensemble, pour profiter des chutes. Repères en R : range-bois. Pour le construire en premier, coupe d’abord les barres où il est, et garde le reste de chacune, repère écrit dessus.'),
    drawBars(bars, BAR.length, BAR.extra),
    el('h2', `Lambourdes : ${strips.length} barres de 3 m`),
    el('p', `Pareil, ${nb(STRIP.extra / 10, 1)} cm de marge, dégauchies à ${BATTEN.thin} × ${BATTEN.tall}.`),
    drawBars(strips, STRIP.length, STRIP.extra),
    el('h2', `Contreplaqué : ${sheets.length} panneaux de ${sizeName(SHEET)}`),
    el('p', `Cotes finies, ${SHEET.cut} mm laissés pour chaque trait de scie. Les pièces sont tournées sans tenir compte du sens du bois. Mesure sur l’établi avant de couper les façades des tiroirs.`),
    el('div', '', 'sheets', ...sheets.map((s, i) => drawSheet(s, SHEET, i))),
    el('h2', `MDF : fond, étagère, tiroirs et range-bois, ${mdf.length} panneaux de ${MDF.length / 10} × ${MDF.width / 10} cm`),
    el('p', `Les deux premiers panneaux, pour le fond : refends-les d’abord en deux bandes de 398 mm, ${KERF} mm pour la lame, puis coupe à la longueur ; tiroirs et étagère prennent les chutes. Coupe les tiroirs en dernier, sur mesure.`),
    el('div', '', 'sheets', ...mdf.map((s, i) => drawSheet(s, MDF, i))),
    el('h2', `Renforts des tiroirs : ${ribs.length} tasseaux de 2,44 m`),
    el('p', 'Sans marge, juste le trait de scie. Coupe-les en dernier, sur mesure dans chaque caisse.'),
    drawBars(ribs, RIB.length + KERF, KERF),
    el('h2', 'Tuyaux et câbles : chaque longueur'),
    el('p', 'Le numéro est aussi dans la vue 3D, au survol. Écris-le sur un bout de scotch à chaque bout, avant de poser. Longueurs du dessin, pas essayées : tire d’abord une ficelle sur le vrai trajet, puis coupe.'),
    drawRuns([['Tuyau des copeaux', tubes], ['Flexible gris', [flex]], ['Câble 3G2,5', mains]]),
    el('h2', `Tuyau des copeaux : ${rolls.length > 1 ? `${rolls.length} rouleaux` : 'un rouleau'} de ${HOSE_ROLL / 1000} m`),
    el('p', `En mm, marge comprise : ${nb(tubes.reduce((n, c) => n + c.length, 0) / 1000, 1)} m en tout. Commence par les plus longs.`),
    drawBars(rolls, HOSE_ROLL, 0),
    el('h2', `Flexible gris de l’aspirateur : ${nb(flex.length / 1000, 1)} m`),
    el('p', `De la caisse à copeaux aux manchons. Une seule longueur pour les quatre : mets le serflex de V9 à ${POST.free / 10} cm du bout qui va aux manchons. Celui livré fait ${nb(HOSE_GIVEN / 1000, 1)} m au moins : essaie-le sur les quatre avant de le couper.`),
    drawBars(packSticks(sticksOf([flex]), HOSE_GIVEN, 0), HOSE_GIVEN, 0),
    el('h2', `Câble 3G2,5 : ${nb(mains.reduce((n, c) => n + c.length, 0) / 1000, 1)} m dans une couronne de ${CABLE_COIL / 1000} m`),
    el('p', '20 cm compris à chaque bout pour raccorder. C1 part du trou du plafond : ce qu’il faut de là jusqu’au tableau n’est pas compté, demande à l’électricien avant de le couper. C’est lui qui raccorde, courant coupé au tableau. Jamais de raccord ailleurs que dans une boîte.'),
    drawBars(packSticks(sticksOf(mains), CABLE_COIL, 0), CABLE_COIL, 0),
  )
  return page
}
