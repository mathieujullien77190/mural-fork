import { BELT_ROLL, beltNeeded } from './calc/drawing.ts'
import { calibrated, distortion, drawingArea, FIRMWARE, MARGINS, nailsFor, solve, type Robot } from './calc/kinematics.ts'
import { balance, WOODS, type NamedPanel, type Wood } from './calc/wood.ts'

/** Du stylo au bas du robot, et place gardée dessous pour le câble (mm). */
const BELOW_PEN = 115
const CABLE = 30
/** Couple de maintien d'un moteur (N·mm). */
const MOTOR_TORQUE = 170

const FORMATS: [label: string, ratio: number][] = [['Carré', 1], ['Paysage 4:3', 3 / 4], ['Paysage 16:9', 9 / 16], ['Portrait 3:4', 4 / 3], ['Feuille A, portrait', Math.SQRT2], ['Feuille A, paysage', Math.SQRT1_2]]

const nb = (v: number, digits = 0) => v.toLocaleString('fr-FR', { maximumFractionDigits: digits, minimumFractionDigits: digits })
const metres = (mm: number) => `${nb(mm / 1000, 2)} m`

/** Tout ce que la page affiche, calculé d'un coup. */
export const plan = (width: number, ratio: number, robot: Robot, top: number = MARGINS.top) => {
  // le programme prend un nombre entier de millimètres
  const nails = nailsFor(width)
  const area = drawingArea(nails, top)
  const height = area.width * ratio
  const home = { x: nails / 2, y: area.y + FIRMWARE.homeY }
  const points = [0, 0.25, 0.5, 0.75, 1].flatMap((i) => [0, 0.25, 0.5, 0.75, 1].map((j) => solve(robot, nails, area.x + area.width * i, area.y + height * j)))
  const pull = Math.max(...points.flatMap((s) => [s.left, s.right]))
  return {
    nails,
    area,
    height,
    home,
    belt: Math.ceil(beltNeeded(robot, nails, height, top) / 50) * 50,
    tilt: Math.max(...points.map((s) => Math.abs(s.tilt))) * (180 / Math.PI),
    effort: (pull * robot.pulleyDiameter) / 2 / MOTOR_TORQUE,
    floor: Math.max(area.y + height, home.y) + BELOW_PEN + CABLE,
    nailError: distortion(robot, robot, nails, nails + 5, height),
  }
}

export const createWall = (host: HTMLElement, panels: NamedPanel[]) => {
  host.innerHTML = `
    <h1>Mon mur</h1>
    <p>Donne la taille du dessin, la page calcule le reste. Fais glisser le robot sur le mur pour voir comment il penche.</p>
    <div class="cols">
      <form>
        <label>Largeur du dessin (cm)<input name="width" type="number" min="20" max="400" value="90" /></label>
        <label>Format<select name="ratio">${FORMATS.map(([l, r]) => `<option value="${r}">${l}</option>`).join('')}</select></label>
        <label>Bois<select name="wood">${Object.entries(WOODS).map(([k, w]) => `<option value="${k}">${w.label}</option>`).join('')}</select></label>
        <p class="hint" id="weight"></p>
      </form>
      <div><svg role="img" aria-label="Le mur, les clous, la zone de dessin et le robot"></svg><p class="hint" id="now"></p></div>
    </div>
    <h2>À faire</h2><dl id="todo"></dl>
    <h2>Bon à savoir</h2><dl id="facts"></dl>
    <h2>Régler la poulie</h2>
    <p>Dans l’outil de calibration du robot, demande une longueur, puis mesure la courroie sortie.</p>
    <form id="calibration" class="cols" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">
      <label>Diamètre actuel (mm)<input name="current" type="number" step="any" min="5" max="20" value="${FIRMWARE.pulleyDiameter}" /></label>
      <label>Longueur demandée (mm)<input name="asked" type="number" min="100" value="1000" /></label>
      <label>Longueur mesurée (mm)<input name="measured" type="number" min="100" step="any" value="1000" /></label>
    </form>
    <p id="diameter"></p>
    <h2>Vérifier le point d’équilibre</h2>
    <p>Utile seulement si un grand rectangle sort déformé. Pose le robot fini, feutre dedans, sur le tranchant d’une règle, parallèle à la ligne des deux poulies. Quand il tient, mesure l’écart entre la règle et cette ligne.</p>
    <form id="mass"><label>Écart mesuré (mm)<input name="gap" type="number" step="any" min="0" max="60" /></label></form>
    <p id="mass-out"></p>`
  const $ = <T extends Element>(s: string) => host.querySelector<T>(s)!
  const form = $<HTMLFormElement>('form')
  const field = (f: HTMLFormElement, name: string) => (f.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement).value
  const svg = $<SVGSVGElement>('svg')
  const rows = (id: string, list: [string, string][]) =>
    $(id).replaceChildren(
      ...list.flatMap(([a, b]) => {
        const [dt, dd] = [document.createElement('dt'), document.createElement('dd')]
        dt.textContent = a
        dd.textContent = b
        return [dt, dd]
      }),
    )

  let p: ReturnType<typeof plan> | null = null
  let pen = { x: 0, y: 0 }
  const drawRobot = () => {
    if (!p) return
    const s = solve(FIRMWARE, p.nails, pen.x, pen.y)
    const deg = (s.tilt * 180) / Math.PI
    const [c, n] = [Math.cos(s.tilt), Math.sin(s.tilt)]
    // poulies : ±44,75 mm de part et d'autre du stylo, tournées avec le robot
    const at = (x: number) => [pen.x + x * c, pen.y + x * n]
    const [l, r] = [at(-44.75), at(44.75)]
    const w = p.nails / 400
    $('#robot').innerHTML = `
      <path d="M0 0L${l.join(' ')}M${p.nails} 0L${r.join(' ')}" stroke="#25211c" stroke-width="${w}" fill="none"/>
      <g transform="translate(${pen.x} ${pen.y}) rotate(${deg})"><rect x="-85" y="-29" width="170" height="144" rx="10" fill="#d9b27c" stroke="#6d4526" stroke-width="${w}"/><circle r="9" fill="#25211c"/></g>`
    const side = Math.abs(deg) < 0.5 ? 'droit' : `penché de ${nb(Math.abs(deg))}° vers la ${deg > 0 ? 'droite' : 'gauche'}`
    $('#now').textContent = `Robot ${side}. Courroie gauche ${metres(s.leftLength)}, droite ${metres(s.rightLength)}.`
  }

  const update = () => {
    const width = Number(field(form, 'width')) * 10
    if (!(width >= 200 && width <= 4000)) return
    const wood = field(form, 'wood') as Wood
    const b = balance(panels, wood, 140)
    p = plan(width, Number(field(form, 'ratio')), FIRMWARE)
    $('#weight').textContent = `Robot fini : environ ${nb(Math.round(b.mass * 100) * 10)} g, dont ${nb(b.woodGrams)} g de bois (estimation).`
    const m = p.nails * 0.06
    svg.setAttribute('viewBox', `${-m} ${-m} ${p.nails + 2 * m} ${p.floor + 1.5 * m}`)
    const f = p.nails / 38
    const w = p.nails / 400
    svg.innerHTML = `
      <rect x="${p.area.x}" y="${p.area.y}" width="${p.area.width}" height="${p.height}" fill="#fbeee0" stroke="#9a4f1c" stroke-width="${w}" stroke-dasharray="${4 * w}"/>
      <text x="${p.area.x + p.area.width / 2}" y="${p.area.y - f * 0.5}" text-anchor="middle" style="font-size:${f}px">${nb(p.area.width / 10)} × ${nb(p.height / 10)} cm</text>
      <text x="${p.nails / 2}" y="${-f * 0.6}" text-anchor="middle" style="font-size:${f}px">${nb(p.nails)} mm entre les clous</text>
      <circle cx="0" cy="0" r="${3 * w}" fill="#a3241b"/><circle cx="${p.nails}" cy="0" r="${3 * w}" fill="#a3241b"/>
      <g id="robot"></g>`
    pen = { ...p.home }
    drawRobot()
    rows('#todo', [
      [`${nb(p.nails)} mm`, 'entre les deux clous, à la même hauteur. C’est le nombre à donner au robot.'],
      [`${nb(p.floor / 10)} cm`, 'de mur libre sous les clous, au minimum.'],
      [`${nb(p.area.y / 10)} cm`, 'sous les clous : le haut du dessin.'],
      [`2 × ${metres(p.belt)}`, `de courroie${p.belt > BELT_ROLL ? ' : plus qu’un rouleau de 10 m.' : ', 20 cm de réserve compris.'}`],
    ])
    rows('#facts', [
      [`${nb(p.tilt)}°`, 'd’inclinaison au plus, dans les coins. Le programme la corrige.'],
      [`${nb(p.effort * 100)} %`, 'de la force des moteurs au plus, à l’arrêt.'],
      [`${nb(p.nailError, 1)} mm`, 'de déformation si tu te trompes de 5 mm sur la distance entre clous.'],
      [`${nb((FIRMWARE.printSpeed / FIRMWARE.stepsPerTurn) * Math.PI * FIRMWARE.pulleyDiameter)} mm/s`, 'environ, à 650 pas par seconde. L’interface va de 300 à 2000.'],
    ])
    calibrate()
    checkMass()
  }

  const calibration = $<HTMLFormElement>('#calibration')
  const calibrate = () => {
    const [current, asked, measured] = ['current', 'asked', 'measured'].map((n) => Number(field(calibration, n)))
    const out = $('#diameter')
    if (!(current > 0 && asked > 0 && measured > 0)) return void (out.textContent = 'Remplis les trois cases.')
    const far = Math.abs(measured / asked - 1) > 0.05
    out.className = far ? 'warn' : ''
    out.textContent = far ? 'Plus de 5 % d’écart : vérifie la mesure, les interrupteurs des pilotes (tous sur OFF) et la poulie (16 dents).' : `À saisir dans « Pulley diameter » : ${calibrated(current, asked, measured).toFixed(4)}`
  }
  const mass = $<HTMLFormElement>('#mass')
  const checkMass = () => {
    const raw = field(mass, 'gap')
    const out = $('#mass-out')
    if (raw === '' || !p) return void (out.textContent = `Le programme compte sur ${FIRMWARE.axisToMass} mm.`)
    const gap = Number(raw)
    if (!(gap >= 0 && gap <= 60)) return void (out.textContent = 'Donne une valeur entre 0 et 60 mm.')
    const e = distortion(FIRMWARE, { ...FIRMWARE, axisToMass: gap }, p.nails, p.nails, p.height)
    out.textContent = `Le programme compte sur ${FIRMWARE.axisToMass} mm. Avec ${nb(gap, 1)} mm, ce dessin se déforme de ${nb(e, 1)} mm au plus, d’après le modèle. ${e < 1 ? 'Rien à changer.' : 'Si ton rectangle montre bien ce défaut, mets ta mesure dans axesToCenterOfMass (page Logiciel, « Depuis les sources »).'}`
  }

  for (const f of host.querySelectorAll('form')) f.addEventListener('submit', (e) => e.preventDefault())
  form.addEventListener('input', update)
  calibration.addEventListener('input', calibrate)
  mass.addEventListener('input', checkMass)
  const drag = (e: PointerEvent) => {
    if (!p || (e.type === 'pointermove' && !e.buttons)) return
    const matrix = svg.getScreenCTM()
    if (!matrix) return
    const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
    const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
    pen = { x: clamp(q.x, p.area.x, p.area.x + p.area.width), y: clamp(q.y, p.area.y, Math.max(p.area.y + p.height, p.home.y)) }
    drawRobot()
  }
  svg.addEventListener('pointerdown', (e) => {
    svg.setPointerCapture(e.pointerId)
    drag(e)
  })
  svg.addEventListener('pointermove', drag)
  update()
}
