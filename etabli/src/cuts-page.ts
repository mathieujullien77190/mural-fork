import { nb } from '#lib/ui'
import { packSheets, packSticks, type Bar, type Placed, type Sheet } from './calc/cuts.ts'
import { BATTEN, KERF, layout, MDF, START } from './calc/layout.ts'
import { BAR, barSticks, PRICES, mdfSheets, SHEET, sheetParts, SHEETS, STRIP, stripSticks } from './calc/summary.ts'

const LINKS = {
  bar: 'https://www.leroymerlin.fr/produits/chevron-sapin-traite-63x75-mm-longueur-3-m-choix-2-classe-2-70027881.html',
  strip: 'https://www.leroymerlin.fr/produits/lambourde-1-2-chevron-sapin-traite-38x63-mm-longueur-3-m-choix-2-classe-2-70028616.html',
  mdf: 'https://www.leroymerlin.fr/produits/panneau-de-construction-mdf-naturel-l-160-x-l-80-cm-ep-15-mm-70781830.html',
  sheets: [
    'https://www.leroymerlin.fr/produits/panneau-de-construction-contreplaque-naturel-l-250-x-l-122-cm-ep-15-mm-69124251.html',
    'https://www.leroymerlin.fr/produits/panneau-de-construction-contreplaque-naturel-l-160-x-l-80-cm-ep-15-mm-70754215.html',
  ],
}
/** Ce que l'utilisateur règle ; gardé tant que la page reste ouverte. Marges en cm, prix en euros. */
const picked = { barMargin: BAR.extra / 10, stripMargin: STRIP.extra / 10, bar: PRICES.bar, strip: PRICES.strip, mdf: MDF.price, sheets: SHEETS.map((s) => s.price), size: 0 }

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '', ...children: Node[]) => {
  const node = document.createElement(tag)
  node.textContent = text
  if (className) node.className = className
  node.append(...children)
  return node
}
const euros = (v: number) => `${nb(v, 2)} €`
const sizeName = (i: number) => `${SHEETS[i].length / 10} × ${SHEETS[i].width / 10} cm`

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
  return el('div', '', 'wide', box)
}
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
  const result = el('div')
  const render = () => {
    try {
      const [barMargin, stripMargin] = [picked.barMargin * 10, picked.stripMargin * 10]
      const bars = packSticks(barSticks(l), BAR.length, barMargin)
      const strips = packSticks(stripSticks(), STRIP.length, stripMargin)
      const sheets = SHEETS.map((s) => packSheets(sheetParts(l), s, SHEET.cut))
      const mdf = mdfSheets(l)
      const rows: [string, string, number, number][] = [
        ['Chevron sapin 63 × 75, 3 m', LINKS.bar, bars.length, picked.bar],
        [`Lambourde sapin ${BATTEN.raw.join(' × ')}, 3 m`, LINKS.strip, strips.length, picked.strip],
        [`Contreplaqué peuplier 15 mm, ${sizeName(picked.size)}`, LINKS.sheets[picked.size], sheets[picked.size].length, picked.sheets[picked.size]],
        [`MDF 15 mm, ${MDF.length / 10} × ${MDF.width / 10} cm`, LINKS.mdf, mdf.length, picked.mdf],
      ]
      const body = el('tbody')
      for (const [name, link, count, price] of rows) {
        const a = el('a', name)
        Object.assign(a, { href: link, target: '_blank', rel: 'noopener' })
        body.append(el('tr', '', '', el('td', '', '', a), el('td', String(count)), el('td', euros(price)), el('td', euros(count * price))))
      }
      const total = rows.reduce((n, [, , count, price]) => n + count * price, 0)
      body.append(el('tr', '', 'total', el('td', 'Total du bois'), el('td'), el('td'), el('td', euros(total))))
      const other = 1 - picked.size
      const swap = (sheets[other].length * picked.sheets[other]) - (sheets[picked.size].length * picked.sheets[picked.size])
      result.replaceChildren(
        el('table', '', '', el('thead', '', '', el('tr', '', '', ...['À acheter', 'Nombre', 'Prix', 'Total'].map((t) => el('th', t)))), body),
        el('p', `Contreplaqué en panneaux de ${sizeName(other)} : ${sheets[other].length} panneaux, ${euros(Math.abs(swap))} de ${swap > 0 ? 'plus' : 'moins'}.`),
        el('h2', `Chevrons : ${bars.length} barres de 3 m`),
        el('p', `Longueurs finies, en mm. Coupe chaque morceau jusqu’à ${nb(picked.barMargin, 1)} cm plus long, dégauchis à 58 × 64, puis mets à la longueur.`),
        drawBars(bars, BAR.length, barMargin),
        el('h2', `Lambourdes : ${strips.length} barres de 3 m`),
        el('p', `Pareil, ${nb(picked.stripMargin, 1)} cm de marge, dégauchies à ${BATTEN.thin} × ${BATTEN.tall}.`),
        drawBars(strips, STRIP.length, stripMargin),
        el('h2', `Contreplaqué : ${sheets[picked.size].length} panneaux de ${sizeName(picked.size)}`),
        el('p', `Cotes finies, ${SHEET.cut} mm laissés pour chaque trait de scie. Les pièces sont tournées sans tenir compte du sens du bois. Mesure sur l’établi avant de couper les façades des tiroirs.`),
        el('div', '', 'sheets', ...sheets[picked.size].map((s, i) => drawSheet(s, SHEETS[picked.size], i))),
        el('h2', `MDF : fond, étagère et tiroirs, ${mdf.length} panneaux de ${MDF.length / 10} × ${MDF.width / 10} cm`),
        el('p', `Les deux premiers panneaux, pour le fond : refends-les d’abord en deux bandes de 398 mm, ${KERF} mm pour la lame, puis coupe à la longueur ; tiroirs et étagère prennent les chutes. Coupe les tiroirs en dernier, sur mesure.`),
        el('div', '', 'sheets', ...mdf.map((s, i) => drawSheet(s, MDF, i))),
      )
    } catch (error) {
      result.replaceChildren(el('p', `Impossible avec ces marges : ${(error as Error).message}.`, 'warn'))
    }
  }
  const number = (label: string, value: number, step: number, min: number, set: (v: number) => void) => {
    const input = el('input')
    Object.assign(input, { type: 'number', value: String(value), step: String(step), min: String(min) })
    input.addEventListener('input', () => {
      const v = input.valueAsNumber
      if (Number.isFinite(v) && v >= min) {
        set(v)
        render()
      }
    })
    return el('label', label, '', input)
  }
  const price = el('div')
  const size = el('select')
  size.append(...SHEETS.map((_, i) => new Option(sizeName(i), String(i))))
  size.value = String(picked.size)
  const showPrice = () => price.replaceChildren(number('Prix du panneau (€)', picked.sheets[picked.size], 0.01, 0, (v) => (picked.sheets[picked.size] = v)))
  size.addEventListener('change', () => {
    picked.size = Number(size.value)
    showPrice()
    render()
  })
  showPrice()
  page.append(
    el('h1', 'Calcul des coupes'),
    el('p', 'Prix relevés chez Leroy Merlin, magasin de Melun Cesson, le 29 décembre 2026. Change une marge ou un prix : tout se recalcule. Ni la quincaillerie, ni le chariot n’y sont.'),
    el('blockquote', '', '', el('p', 'Mesure les machines avant d’acheter et de couper : voir la page « À faire ».')),
    el('div', '', 'fields',
      number('Marge par morceau de chevron (cm)', picked.barMargin, 0.5, 0.4, (v) => (picked.barMargin = v)),
      number('Marge par morceau de lambourde (cm)', picked.stripMargin, 0.5, 0.4, (v) => (picked.stripMargin = v)),
      el('label', 'Panneaux', '', size),
      number('Prix du chevron (€)', picked.bar, 0.01, 0, (v) => (picked.bar = v)),
      number('Prix de la lambourde (€)', picked.strip, 0.01, 0, (v) => (picked.strip = v)),
      price,
      number('Prix du MDF (€)', picked.mdf, 0.01, 0, (v) => (picked.mdf = v))),
    result,
  )
  render()
  return page
}
