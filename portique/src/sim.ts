import { pathAt, type Point } from '#lib/path'
import { clock, createPlayer, createSource, download, nb, playerHtml, query, sourceHtml } from '#lib/ui'
import { choosePens, COLORS, type Mode } from './calc/colors.ts'
import { writeGcode } from './calc/gcode.ts'
import { changeY, fitDrawing, type Layout } from './calc/layout.ts'
import { buildPath, type GantryPath } from './calc/motion.ts'

interface SimScene {
  setPath: (p: GantryPath | null) => void
  move: (x: number, y: number, down: boolean, pen: number, index?: number) => void
  onFrame: (tick: (seconds: number) => void) => void
}

/** Écart des hachures d'une photo (mm). */
const PITCH = 4

/** Page « Simulation » : choix du dessin, lecture, fichier pour la machine. */
export const createSim = (host: HTMLElement, view: HTMLElement, scene: SimScene, colors: () => string[]) => {
  host.innerHTML = `
    ${sourceHtml}
    <label class="field">Couleurs<select id="sim-pens"><option value="bandes">Les quatre, en bandes (démonstration)</option><option value="dessin">Celles du SVG, au plus proche</option>${COLORS.map((_, i) => `<option value="${i}">Seulement la couleur ${i + 1}</option>`).join('')}</select></label>
    <label class="item"><input id="sim-auto" type="checkbox" checked />Taille automatique : le plus grand possible</label>
    <label class="field">Largeur du dessin (cm)<input id="sim-width" type="number" min="10" max="1000" /></label>
    <p id="sim-note" class="hint" role="status"></p>
    ${playerHtml.buttons}
    ${playerHtml.progress}
    <button type="button" id="sim-save">Télécharger le fichier pour la machine (G-code)</button>`
  const [auto, width, note] = [query<HTMLInputElement>('#sim-auto', host), query<HTMLInputElement>('#sim-width', host), query('#sim-note', host)]
  const mode = query<HTMLSelectElement>('#sim-pens', host)
  let chosen = false // vrai : l'utilisateur a choisi lui-même les couleurs
  let layout: Layout | null = null
  let strokes: Point[][] = []
  let pens: number[] = []
  let path: GantryPath | null = null
  let active = false

  const player = createPlayer(host, (time) => {
    if (!path || !active) return
    const p = pathAt(path, time)
    scene.move(p.x, p.y, p.down, path.pen[Math.min(p.index + 1, path.pen.length - 1)], p.index)
  })
  const wanted = () => (auto.checked ? Infinity : Math.max(100, Number(width.value) * 10 || 1000))
  const source = createSource(host, {
    drop: view,
    active: () => active,
    pitch: () => PITCH / Math.min(layout?.area.width ?? 1000, wanted()),
    onDrawing: (drawing) => {
      if (!layout) return
      const f = fitDrawing(layout, drawing.ratio, wanted())
      const cut = wanted() > f.width + 1 && !auto.checked
      if (auto.checked) width.value = String(Math.floor(f.width / 10))
      if (!chosen) mode.value = new Set(drawing.colors).size > 1 ? 'dessin' : 'bandes'
      // une couleur après l'autre : le moins de changements possible
      const order = choosePens(drawing, mode.value as Mode, colors()).map((pen, i) => ({ pen, i })).sort((a, b) => a.pen - b.pen)
      pens = order.map((o) => o.pen)
      strokes = order.map(({ i }) => drawing.strokes[i].map(([x, y]): Point => [f.x + x * f.width, f.y + y * f.width]))
      path = buildPath(strokes, pens, [layout.travel.x, layout.travel.y], changeY(layout))
      const changes = pens.filter((v, i) => i && v !== pens[i - 1]).length
      const total = path.time[path.time.length - 1]
      note.className = cut ? 'warn' : 'hint'
      note.textContent = [`Dessin de ${nb(f.width / 10)} × ${nb(f.height / 10)} cm.`, cut ? 'Ramené à la taille maximale.' : '', changes ? `${changes} changement${changes > 1 ? 's' : ''} de feutre à la main, 1 min chacun.` : '', `${nb(path.ink / 1000)} m de trait, environ ${clock(total)} en vrai.`, ...drawing.notes].filter(Boolean).join(' ')
      player.load(total)
      if (!active) return
      scene.setPath(path)
      player.refresh()
    },
    onError: (message) => {
      note.textContent = message
    },
  })
  mode.addEventListener('change', () => {
    chosen = true
    source.refresh()
  })
  auto.addEventListener('change', source.refresh)
  width.addEventListener('change', () => {
    auto.checked = false // taille choisie à la main
    source.refresh()
  })
  query('#sim-save', host).addEventListener('click', () => {
    if (layout && strokes.length) download('dessin-portique.gcode', writeGcode(layout, strokes, pens), 'text/plain')
  })
  scene.onFrame((seconds) => {
    if (active) player.tick(seconds)
  })

  return {
    /** Refait le dessin : une couleur de feutre a changé. */
    refresh: () => source.refresh(),
    setWall: (l: Layout) => {
      layout = l
      source.refresh()
    },
    open: () => {
      active = true
      source.start()
      if (!path) return
      scene.setPath(path)
      player.refresh()
    },
    close: () => {
      if (!active) return
      active = false
      player.pause()
      scene.setPath(null)
    },
  }
}
