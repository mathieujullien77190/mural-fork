import { BELT_ROLL, bestDrawing, buildPath, NAIL_MARGIN, pathAt } from './calc/drawing.ts'
import { FIRMWARE, MARGINS, solve } from './calc/kinematics.ts'
import type { Point } from './calc/wood.ts'
import type { SimView } from './scene.ts'
import type { Job, Pose } from './stage.ts'
import { readPhoto, readSvg, unpack, writeSvg, type Drawing } from './svg.ts'
import { plan } from './wall.ts'

interface SimScene {
  setSim: (job: Job | null) => void
  moveSim: (pose: Pose) => void
  aim: (view: SimView) => void
  showBadges: (on: boolean) => void
  showReach: (on: boolean) => void
  onFrame: (tick: (seconds: number) => void) => void
}

const path = (pts: Point[]) => `M${pts.map((p) => p.map((v) => v.toFixed(2)).join(' ')).join('L')}`
const curve = (n: number, f: (k: number) => Point) => path(Array.from({ length: n + 1 }, (_, i) => f(i / n)))
const page = (w: number, h: number, d: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><path fill="none" stroke="#000" d="${d}"/></svg>`
const TAU = 2 * Math.PI
/** Dessins préparés (scripts/drawings/), chargés à la demande. */
const PREPARED: Record<string, () => Promise<{ default: { ratio: number; strokes: number[][] } }>> = {
  'Montagne en hachures': () => import('./drawings/montagne.json'),
  'Carte du monde, pays grisés': () => import('./drawings/monde-gris.json'),
  'Carte du monde, frontières': () => import('./drawings/monde.json'),
}
/** Écart des hachures d'une photo (mm). */
const PITCH = 2.5
const EXAMPLES: Record<string, string> = {
  Maison: page(120, 90, 'M20 80V42H76V80ZM14 46 48 16 82 46M42 80V58H54V80M26 50H36V60H26ZM60 50H70V60H60ZM62 28V16H70V35M4 80H116M100 80V56M100 56C86 56 86 38 96 36C96 24 112 26 110 38C118 42 114 56 100 56'),
  Fleur: page(100, 100, curve(720, (k) => [50 + 46 * Math.cos(TAU * 8 * k) * Math.cos(TAU * k * 3), 50 + 46 * Math.cos(TAU * 8 * k) * Math.sin(TAU * k * 3)])),
  Spirale: page(100, 100, curve(900, (k) => [50 + 47 * k * Math.cos(TAU * 12 * k), 50 + 47 * k * Math.sin(TAU * 12 * k)])),
}

const nb = (v: number, digits = 0) => v.toLocaleString('fr-FR', { maximumFractionDigits: digits, minimumFractionDigits: digits })
const clock = (s: number) => (s < 60 ? `${Math.round(s)} s` : s < 3600 ? `${Math.floor(s / 60)} min ${String(Math.floor(s % 60)).padStart(2, '0')}` : `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`)

/** Page « Simulation » : choix du dessin, lecture, points d'accroche. */
export const createSim = (host: HTMLElement, view: HTMLElement, scene: SimScene) => {
  host.innerHTML = `
    <div class="field"><label for="sim-example">Dessin</label><select id="sim-example">${[...Object.keys(PREPARED), ...Object.keys(EXAMPLES)].map((n) => `<option>${n}</option>`).join('')}<option value="" hidden>Ton fichier</option></select></div>
    <label class="field">Ton SVG ou ta photo (ou glisse-la sur le mur)<input id="sim-file" type="file" accept=".svg,image/*" /></label>
    <p id="sim-note" class="hint" role="status"></p>
    <div class="pair"><label class="field">Mur : largeur (cm)<input id="sim-wall-w" type="number" min="60" max="1000" value="300" /></label><label class="field">hauteur (cm)<input id="sim-wall-h" type="number" min="90" max="600" value="280" /></label></div>
    <label class="item"><input id="sim-auto" type="checkbox" checked />Taille automatique : le plus grand dessin possible</label>
    <div class="pair"><label class="field">Dessin : largeur (cm)<input id="sim-width" type="number" min="20" max="600" value="90" /></label><label class="field">hauteur (cm)<input id="sim-height" type="number" readonly tabindex="-1" /></label></div>
    <label>Marge du haut <output id="sim-top-out"></output><input id="sim-top" type="range" min="5" max="25" step="1" value="${MARGINS.top * 100}" /></label>
    <p id="sim-top-note" class="hint" role="status"></p>
    <label class="item"><input id="sim-reach" type="checkbox" checked />Cadre bleu : le plus grand dessin possible sur ce mur, avec ${nb(BELT_ROLL / 1000)} m de courroie par côté</label>
    <p id="sim-reach-note" class="hint"></p>
    <div class="row"><button type="button" id="sim-play">Dessiner</button><button type="button" id="sim-reset">Recommencer</button>
      <select id="sim-speed" aria-label="Vitesse">${[1, 5, 20, 60, 200, 1000].map((v) => `<option value="${v}"${v === 200 ? ' selected' : ''}>${v === 1 ? 'Vraie vitesse' : `× ${v}`}</option>`).join('')}</select></div>
    <button type="button" id="sim-save">Télécharger ce dessin en SVG</button>
    <label>Avancement <output id="sim-time"></output><input id="sim-progress" type="range" min="0" max="1000" value="0" /></label>
    <p id="sim-now" class="hint"></p>
    <h2>Où ça s’accroche</h2>
    <p class="hint">Le robot n’est pas fixé au mur : il pend, et appuie dessus. Clique un point pour le voir de près.</p>
    <div class="points">
      <button type="button" data-aim="nail-left"><b>1</b><span><strong>Clou gauche</strong> dans le mur. La boucle en bois, collée au bout de la courroie, s’enfile dessus.</span></button>
      <button type="button" data-aim="nail-right"><b>2</b><span><strong>Clou droit</strong>, à la même hauteur. <span id="sim-nails"></span></span></button>
      <button type="button" data-aim="pulley-left"><b>3</b><span><strong>Poulie gauche</strong>, sur l’axe du moteur. Ses dents avalent ou rendent la courroie.</span></button>
      <button type="button" data-aim="pulley-right"><b>4</b><span><strong>Poulie droite</strong>, pareil. La courroie ne s’enroule pas : le bout en trop pend à côté.</span></button>
    </div>
    <h2>Où ça se branche</h2>
    <div class="points">
      <button type="button" data-aim="power"><b>5</b><span><strong>Prise POWER</strong>, en bas du robot : la fiche ronde. Le câble se coince ensuite dans le crochet du capot.</span></button>
      <button type="button" data-aim="outlet"><b>6</b><span><strong>Prise de courant</strong> : le chargeur USB-C. Il reste branché pendant tout le dessin. Le câble pend sous le robot, avec du mou.</span></button>
      <button type="button" data-aim="inside"><b>X</b><span><strong>Carte, capot ouvert</strong> : moteur gauche sur X-Motor, droit sur Z-Motor, servo sur TTL et Probe.</span></button>
    </div>
    <p class="hint">L’écran part avec le capot : pour voir ses fils, page <a href="#montage">Montage</a>, ou cache le capot en vue libre. Fil par fil : <a href="#cablage">Câblage</a>. Le Wi-Fi envoie le dessin, pas de câble vers l’ordinateur.</p>
    <div class="row"><button type="button" data-aim="wall">Tout le mur</button><button type="button" data-aim="robot">Suivre le robot</button></div>
    <label class="item"><input id="sim-badges" type="checkbox" checked />Montrer les numéros</label>`
  const $ = <T extends HTMLElement>(s: string) => host.querySelector<T>(s)!
  const [example, file, width, progress, play] = [$<HTMLSelectElement>('#sim-example'), $<HTMLInputElement>('#sim-file'), $<HTMLInputElement>('#sim-width'), $<HTMLInputElement>('#sim-progress'), $<HTMLButtonElement>('#sim-play')]

  const auto = $<HTMLInputElement>('#sim-auto')
  const margin = $<HTMLInputElement>('#sim-top')
  /** Marge du haut à l'essai, en part de la distance entre clous. */
  const top = () => Number(margin.value) / 100
  const wall = () => [Number($<HTMLInputElement>('#sim-wall-w').value) * 10, Number($<HTMLInputElement>('#sim-wall-h').value) * 10]

  let drawing: Drawing | null = null
  let photo: Blob | null = null // gardée : ses hachures dépendent de la taille du dessin
  let asked = 0 // numéro du dernier dessin demandé
  let job: Job | null = null
  let time = 0
  let playing = false
  let active = false
  const total = () => job?.path.time.at(-1) ?? 0

  const show = () => {
    if (!job || !active) return
    const p = pathAt(job.path, time)
    const state = solve(FIRMWARE, job.nails, p.x, p.y)
    scene.moveSim({ ...p, state })
    progress.value = String(total() ? (time / total()) * 1000 : 0)
    $('#sim-time').textContent = `${clock(time)} / ${clock(total())}`
    const deg = (state.tilt * 180) / Math.PI
    $('#sim-now').textContent = `Feutre ${p.down ? 'posé' : 'levé'}. Courroie gauche ${nb(state.leftLength / 10)} cm, droite ${nb(state.rightLength / 10)} cm. ${Math.abs(deg) < 0.5 ? 'Robot droit.' : `Robot penché de ${nb(Math.abs(deg))}°.`}`
  }
  const setPlaying = (on: boolean) => {
    playing = on
    play.textContent = on ? 'Pause' : time > 0 && time < total() ? 'Continuer' : 'Dessiner'
  }
  const rebuild = () => {
    if (!drawing) return
    if (auto.checked) fit()
    const w = Number(width.value) * 10
    $<HTMLInputElement>('#sim-height').value = String(Math.round((w * drawing.ratio) / 10))
    if (!(w >= 200 && w <= 6000)) return void ($('#sim-note').textContent = 'Largeur entre 20 et 600 cm.')
    const [wallWidth, wallHeight] = wall()
    if (!(wallWidth >= 600 && wallHeight >= 900)) return void ($('#sim-note').textContent = 'Mur trop petit : 60 × 90 cm au moins.')
    const p = plan(w, drawing.ratio, FIRMWARE, top())
    const reach = bestDrawing(wallWidth, wallHeight, drawing.ratio, top())
    const most = reach.width
    const strokes = drawing.strokes.map((s) => s.map(([x, y]): Point => [p.area.x + x * p.area.width, p.area.y + y * p.area.width]))
    job = { path: buildPath(strokes, p.nails, [p.home.x, p.home.y]), nails: p.nails, frame: { ...p.area, height: p.height }, belt: p.belt, floor: p.floor, wall: { width: wallWidth, height: wallHeight, top: NAIL_MARGIN }, reach }
    const why = { belt: 'Limite : la longueur de courroie.', width: 'Limite : la largeur du mur.', height: 'Limite : la hauteur du mur.' }[reach.limit]
    $('#sim-reach-note').textContent = `Dans ce format : ${nb(reach.width / 10)} × ${nb(reach.height / 10)} cm au plus, à ${nb(reach.y / 10)} cm sous les clous. ${why} Ton dessin demande ${nb(p.belt / 1000, 2)} m de courroie par côté${p.belt > BELT_ROLL ? ' : trop court.' : ', 20 cm de réserve compris.'}`
    $('#sim-reach-note').className = p.belt > BELT_ROLL ? 'warn' : 'hint'
    const tight = p.effort > 0.5
    $('#sim-top-note').className = tight ? 'warn' : 'hint'
    $('#sim-top-note').textContent = `Haut du dessin à ${nb(p.area.y / 10)} cm sous les clous. Moteurs à ${nb(p.effort * 100)} % de leur force au plus, à l’arrêt${tight ? ' : trop, ils risquent de sauter des pas.' : '.'}${top() === MARGINS.top ? '' : ` Pour de vrai, mets ${top()} dans « safeYFraction » (page Logiciel).`}`
    $('#sim-nails').textContent = `Ici, ${nb(p.nails)} mm entre les deux.`
    $('#sim-note').className = w > most ? 'warn' : 'hint'
    $('#sim-note').textContent = [`Dessin de ${nb(w / 10)} × ${nb((w * drawing.ratio) / 10)} cm.`, w > most ? `Trop grand pour ce mur ou pour tes courroies : ${nb(most / 10)} cm de large au plus.` : '', `${nb(job.path.ink / 1000, 1)} m de trait, environ ${clock(total())} en vrai.`, ...drawing.notes].filter(Boolean).join(' ')
    time = 0
    setPlaying(false)
    if (!active) return
    scene.setSim(job)
    show()
  }
  const fit = () => {
    if (!drawing) return
    const [w, h] = wall()
    width.value = String(Math.max(20, Math.min(600, bestDrawing(w, h, drawing.ratio, top()).width / 10)))
  }
  const pitch = () => Math.max(1 / 500, Math.min(1 / 40, PITCH / (Number(width.value) * 10 || 900)))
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
    if (photo) resize() // hachures refaites à la taille trouvée
  }
  const loadExample = async (name: string) => {
    if (await load(async () => (PREPARED[name] ? unpack((await PREPARED[name]()).default) : readSvg(EXAMPLES[name])))) photo = null
  }
  const resize = () => {
    if (auto.checked) fit() // avant de relire la photo : l'écart des hachures dépend de la taille
    const f = photo
    if (f) void load(() => readPhoto(f, pitch()))
    else rebuild()
  }

  example.addEventListener('change', () => {
    file.value = ''
    void loadExample(example.value)
  })
  file.addEventListener('change', () => void loadFile(file.files?.[0]))
  view.addEventListener('dragover', (e) => {
    if (active) e.preventDefault()
  })
  view.addEventListener('drop', (e) => {
    if (!active) return
    e.preventDefault()
    file.value = ''
    void loadFile(e.dataTransfer?.files[0])
  })
  width.addEventListener('change', () => {
    auto.checked = false // taille choisie à la main
    resize()
  })
  auto.addEventListener('change', resize)
  const showMargin = () => ($('#sim-top-out').textContent = `${margin.value} %`)
  margin.addEventListener('input', showMargin)
  margin.addEventListener('change', resize) // au relâchement : le trajet entier est refait
  showMargin()
  for (const id of ['#sim-wall-w', '#sim-wall-h']) $(id).addEventListener('change', resize)
  $<HTMLInputElement>('#sim-reach').addEventListener('change', (e) => scene.showReach((e.target as HTMLInputElement).checked))
  $('#sim-save').addEventListener('click', () => {
    if (!drawing) return
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([writeSvg(drawing)], { type: 'image/svg+xml' }))
    a.download = 'dessin-mural.svg'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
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
  $<HTMLInputElement>('#sim-badges').addEventListener('change', (e) => scene.showBadges((e.target as HTMLInputElement).checked))
  host.querySelectorAll<HTMLButtonElement>('[data-aim]').forEach((b) => b.addEventListener('click', () => scene.aim(b.dataset.aim as SimView)))
  scene.onFrame((seconds) => {
    if (!active || !playing) return
    time = Math.min(total(), time + seconds * Number($<HTMLSelectElement>('#sim-speed').value))
    if (time >= total()) setPlaying(false)
    show()
  })

  return {
    open: () => {
      active = true
      if (!drawing) void loadExample(example.value)
      scene.setSim(job)
      scene.aim('wall')
      show()
    },
    close: () => {
      if (!active) return
      active = false
      setPlaying(false)
      scene.setSim(null)
    },
  }
}
