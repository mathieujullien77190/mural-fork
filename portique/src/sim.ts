import { EXAMPLES, loadExample } from '../../commun/examples.ts'
import type { Point } from '../../commun/hatch.ts'
import { readPhoto, readSvg, type Drawing } from '../../commun/svg.ts'
import { writeGcode } from './calc/gcode.ts'
import { fitDrawing, type Layout } from './calc/layout.ts'
import { buildPath, pathAt, type Path } from './calc/motion.ts'

interface SimScene {
  setPath: (p: Path | null) => void
  move: (x: number, y: number, down: boolean, index?: number) => void
  onFrame: (tick: (seconds: number) => void) => void
}

/** Écart des hachures d'une photo (mm). */
const PITCH = 4
const nb = (v: number, digits = 0) => v.toLocaleString('fr-FR', { maximumFractionDigits: digits, minimumFractionDigits: digits })
const clock = (s: number) => (s < 60 ? `${Math.round(s)} s` : s < 3600 ? `${Math.floor(s / 60)} min ${String(Math.floor(s % 60)).padStart(2, '0')}` : `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`)

/** Page « Simulation » : choix du dessin, lecture, fichier pour la machine. */
export const createSim = (host: HTMLElement, view: HTMLElement, scene: SimScene) => {
  host.innerHTML = `
    <label class="field">Dessin<select id="sim-example">${EXAMPLES.map((n) => `<option>${n}</option>`).join('')}<option value="" hidden>Ton fichier</option></select></label>
    <label class="field">Ton SVG ou ta photo (ou glisse-la sur le mur)<input id="sim-file" type="file" accept=".svg,image/*" /></label>
    <label class="item"><input id="sim-auto" type="checkbox" checked />Taille automatique : le plus grand possible</label>
    <label class="field">Largeur du dessin (cm)<input id="sim-width" type="number" min="10" max="1000" /></label>
    <p id="sim-note" class="hint" role="status"></p>
    <div class="row"><button type="button" id="sim-play">Dessiner</button><button type="button" id="sim-reset">Recommencer</button>
      <select id="sim-speed" aria-label="Vitesse">${[1, 5, 20, 60, 200, 1000].map((v) => `<option value="${v}"${v === 200 ? ' selected' : ''}>${v === 1 ? 'Vraie vitesse' : `× ${v}`}</option>`).join('')}</select></div>
    <label>Avancement <output id="sim-time"></output><input id="sim-progress" type="range" min="0" max="1000" value="0" /></label>
    <button type="button" id="sim-save">Télécharger le fichier pour la machine (G-code)</button>`
  const $ = <T extends HTMLElement>(s: string) => host.querySelector<T>(s)!
  const [example, file, auto, width, progress, play] = [$<HTMLSelectElement>('#sim-example'), $<HTMLInputElement>('#sim-file'), $<HTMLInputElement>('#sim-auto'), $<HTMLInputElement>('#sim-width'), $<HTMLInputElement>('#sim-progress'), $<HTMLButtonElement>('#sim-play')]
  let layout: Layout | null = null
  let drawing: Drawing | null = null
  let photo: Blob | null = null // gardée : ses hachures dépendent de la taille du dessin
  let asked = 0 // numéro du dernier dessin demandé
  let strokes: Point[][] = []
  let path: Path | null = null
  let time = 0
  let playing = false
  let active = false
  const total = () => path?.time.at(-1) ?? 0

  const show = () => {
    if (!path || !active) return
    const p = pathAt(path, time)
    scene.move(p.x, p.y, p.down, p.index)
    progress.value = String(total() ? (time / total()) * 1000 : 0)
    $('#sim-time').textContent = `${clock(time)} / ${clock(total())}`
  }
  const setPlaying = (on: boolean) => {
    playing = on
    play.textContent = on ? 'Pause' : time > 0 && time < total() ? 'Continuer' : 'Dessiner'
  }
  const wanted = () => (auto.checked ? Infinity : Math.max(100, Number(width.value) * 10 || 1000))
  const rebuild = () => {
    if (!drawing || !layout) return
    const f = fitDrawing(layout, drawing.ratio, wanted())
    if (auto.checked) width.value = String(Math.floor(f.width / 10))
    strokes = drawing.strokes.map((s) => s.map(([x, y]): Point => [f.x + x * f.width, f.y + y * f.width]))
    path = buildPath(strokes, [layout.area.x, layout.area.y])
    const cut = !auto.checked && wanted() > f.width + 1
    $('#sim-note').className = cut ? 'warn' : 'hint'
    $('#sim-note').textContent = [`Dessin de ${nb(f.width / 10)} × ${nb(f.height / 10)} cm.`, cut ? 'Ramené à la taille maximale.' : '', `${nb(path.ink / 1000)} m de trait, environ ${clock(total())} en vrai.`, ...drawing.notes].filter(Boolean).join(' ')
    time = 0
    setPlaying(false)
    if (!active) return
    scene.setPath(path)
    show()
  }
  const pitch = () => PITCH / (layout ? Math.min(layout.area.width, wanted()) : 1000)
  /** Change de dessin ; si un autre a été demandé entre-temps, celui-ci est oublié. */
  const load = async (read: () => Drawing | Promise<Drawing>) => {
    const turn = ++asked
    try {
      const next = await read()
      if (turn !== asked) return false
      drawing = next
      rebuild()
      return true
    } catch (err) {
      console.error(err)
      if (turn === asked) $('#sim-note').textContent = err instanceof Error ? err.message : 'Fichier illisible.'
      return false
    }
  }
  const loadFile = async (f: File | undefined) => {
    if (!f) return
    const isSvg = f.type === 'image/svg+xml' || /\.svg$/i.test(f.name)
    if (!(await load(async () => (isSvg ? readSvg(await f.text()) : readPhoto(f, pitch()))))) return
    photo = isSvg ? null : f
    example.value = ''
  }
  const choose = async () => {
    const name = example.value
    if (await load(() => loadExample(name))) photo = null
  }
  const resize = () => {
    const f = photo
    if (f) void load(() => readPhoto(f, pitch()))
    else rebuild()
  }
  example.addEventListener('change', () => {
    file.value = ''
    void choose()
  })
  file.addEventListener('change', () => void loadFile(file.files?.[0]))
  view.addEventListener('dragover', (e) => active && e.preventDefault())
  view.addEventListener('drop', (e) => {
    if (!active) return
    e.preventDefault()
    file.value = ''
    void loadFile(e.dataTransfer?.files[0])
  })
  auto.addEventListener('change', resize)
  width.addEventListener('change', () => {
    auto.checked = false
    resize()
  })
  play.addEventListener('click', () => {
    if (time >= total()) time = 0
    setPlaying(!playing)
    show()
  })
  $('#sim-reset').addEventListener('click', () => {
    time = 0
    setPlaying(false)
    show()
  })
  progress.addEventListener('input', () => {
    time = (Number(progress.value) / 1000) * total()
    setPlaying(false)
    show()
  })
  $('#sim-save').addEventListener('click', () => {
    if (!layout || !strokes.length) return
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([writeGcode(layout, strokes)], { type: 'text/plain' }))
    a.download = 'dessin-portique.gcode'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  })
  scene.onFrame((seconds) => {
    if (!active || !playing) return
    time = Math.min(total(), time + seconds * Number($<HTMLSelectElement>('#sim-speed').value))
    if (time >= total()) setPlaying(false)
    show()
  })

  return {
    setWall: (l: Layout) => {
      layout = l
      resize()
    },
    open: () => {
      active = true
      if (drawing) {
        scene.setPath(path)
        show()
      } else void choose()
    },
    close: () => {
      if (!active) return
      active = false
      setPlaying(false)
      scene.setPath(null)
    },
  }
}
