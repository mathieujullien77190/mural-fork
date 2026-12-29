// Application du téléphone : lecture des messages de la carte, mesures affichées, et boutons : rien d'autre qu'un petit déplacement permis.
import { readdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { advice, bounds, FEED, free, limit, measures, NOTHING, nudge, read, START, status, STEPS, toLive, trip, wrong } from '../src/app/helpers/state.ts'
import { doors } from '../src/app/helpers/door.ts'
import { JOG, TOUCH } from '../src/app/helpers/link.ts'
import { ADVANCE, blocked, FIND, FITS, leave, lower, place, RISE, rise, STEPS as GUIDE, there } from '../src/app/helpers/guide.ts'
import { FENCE, GAUGE, LIFT, STICK, STICKS } from '../src/calc/layout.ts'
import { refusal } from '../src/calc/moves.ts'

let bad = 0
/** Épaisseur de l'anneau. */
const LIFT_RING = 10
const check = (name, ok, detail = '') => {
  if (!ok) bad++
  console.log(`${ok ? 'ok   ' : 'ECHEC'} ${name}${ok ? '' : ` : ${detail}`}`)
}
const say = (line, last = NOTHING) => read(line, last)
const live = (r, stale = false) => toLive(r, 'direct', stale, START)

const first = say('<Idle|MPos:3.250,0.000,7.250|FS:0,0|WCO:1.250,0.000,0.750>\r')
const then = say('<Run|MPos:4.250,0.000,7.750|FS:300,0|Ov:100,100,100>', first)
check('application : pointe et butée lues, zéro de pièce déduit', live(first).tip === 6.5 && live(first).fence === 2 && live(then).tip === 7 && live(then).fence === 3)
const work = say('<Idle|WPos:2.000,0.000,6.500|WCO:1.250,0.000,0.750>')
check('application : même résultat si la carte envoie WPos', live(work).tip === 6.5 && live(work).carriage === 7.25 && live(work).fence === 2)
check('application : lignes abîmées ignorées', ['', 'ok', '<Idle|MPos:1,2', '<Idle>', '<Idle|MPos:a,b,c>', '[MSG:INFO: <x>]', '<Idle|MPos:1,2>'].every((l) => say(l) === null))

const values = (l) => measures(l).map((m) => m.value).join(' ')
const groove = live(say('<Idle|MPos:31,0,8|WCO:0,0,0>'))
check('application : deux mesures, à deux décimales', values(live(first)) === '6,50 2,00' && values(groove) === '8,00 31,00')
check('application : ni diamètre ni bord de la fraise, seulement la sortie et la distance au centre', !/bord de la fraise|Fraise montée<|diameter|\bbit\b/.test(readdirSync(new URL('../src/app/', import.meta.url), { recursive: true }).filter((f) => /\.tsx?$/.test(f)).map((f) => readFileSync(new URL(`../src/app/${f.replaceAll('\\', '/')}`, import.meta.url), 'utf8')).join()))
const low = live(say('<Idle|MPos:40,0,-6|WCO:0,0,0>'))
check('application : dit quand la fraise est sous la table', measures(low)[0].value === '6,00' && measures(low)[0].note === 'sous la table' && measures({ ...low, tip: 6 }).every((m) => !m.note))

const blank = (l) => !l.known && measures(l).every((m) => m.value === '—')
check('application : aucune mesure sans position sûre', [
  START, live(say('<Alarm|MPos:0,0,0|WCO:0,0,0>')), live(say('<Home|MPos:0,0,0|WCO:0,0,0>')), live(say('<Idle|MPos:3,0,7>')),
  toLive(first, 'perdu', false, live(first)), toLive(first, 'recherche', false, live(first)),
].every(blank))
check('application : alarme, carte perdue et fraise changée sont dites', status(live(say('<Alarm:1|MPos:0,0,0|WCO:0,0,0>'))).text === 'Alarme' && /\$H/.test(advice(live(say('<Alarm|MPos:0,0,0|WCO:0,0,0>')))) && /effacées/.test(advice({ ...START, link: 'perdu' })) && /zéro/.test(advice(live(first, true))))
check('application : plaque touchée', live(say('<Run|MPos:0,0,0|Pn:PZ|WCO:0,0,0>')).probe && !live(first).probe)

check('application : butée bloquée, vue par ses contacts, sans la confondre avec la plaque', live(say('<Idle|MPos:0,0,0|Pn:0|WCO:0,0,0>')).held && !live(say('<Idle|MPos:0,0,0|Pn:0|WCO:0,0,0>')).probe && live(say('<Idle|MPos:0,0,0|Pn:PX0|WCO:0,0,0>')).probe && !live(say('<Idle|MPos:0,0,0|Pn:PX|WCO:0,0,0>')).held && !live(first).held)

// ---- boutons ----
const on = (o) => ({ ...START, link: 'direct', known: true, mode: 'Idle', ready: true, tip: 0, carriage: 0, fence: 40, ...o })
check('application : aucun bouton sans position sûre, déverrouillage et machine arrêtée', free(on({})) && ![{ known: false }, { ready: false }, { mode: 'Jog' }, { mode: 'Run' }, { mode: 'Alarm' }, { mode: 'Hold' }].some((o) => free(on(o))) && !START.ready)
const shifted = toLive(first, 'direct', false, { ...START, ready: true })
check('application : ordres en position de la carte', nudge(shifted, 'height', 1).command === `$J=G53 G21 G90 Z8.250 F${FEED.Z}` && nudge(shifted, 'fence', -1).command === `$J=G53 G21 G90 X2.250 F${FEED.X}` && nudge(shifted, 'fence', -1).to === 1)
{
  // de partout, chaque bouton : jamais hors des courses, jamais dans le protecteur ni la butée, toujours un ordre bien écrit
  const bad = new Set()
  for (const bit of [8, 12, 20, 25]) for (const longer of [-8, 0, 8]) for (let carriage = LIFT.home; carriage <= LIFT.max; carriage += 1.7) for (let fence = FENCE.min; fence <= FENCE.home; fence += 4.3) {
    for (const axis of ['height', 'fence']) for (const by of STEPS[axis].flatMap((s) => [s, -s])) {
      const from = on({ carriage, tip: carriage + longer, fence })
      const m = nudge(from, axis, by)
      if ('why' in m) {
        if (!m.why) bad.add('refus muet')
        continue
      }
      const to = axis === 'height' ? { carriage: m.to, tip: m.to + longer, fence } : { carriage, tip: carriage + longer, fence: m.to }
      const top = Math.max(to.carriage, to.tip)
      if (!JOG.test(m.command)) bad.add(m.command)
      if ((axis === 'height' && by > 0 && to.carriage > LIFT.ring + 0.01) || (axis === 'height' && by < 0 && to.carriage < LIFT.min - 0.01) || to.fence < FENCE.min - 0.01 || (axis === 'fence' && to.fence > FENCE.max + 0.01)) bad.add(`hors course ${JSON.stringify(to)}`)
      const closer = axis === 'height' ? by > 0 : by < 0
      if (closer && (refusal({ height: top, fence: to.fence }) || (top > 17 && to.fence < 70 + bit / 2))) bad.add(`touche ${bit} ${JSON.stringify(to)}`)
      if (Math.sign(m.to - (axis === 'height' ? carriage : fence)) !== Math.sign(by)) bad.add('mauvais sens')
    }
  }
  check('application : aucun bouton ne sort des courses ni ne fait toucher la butée', !bad.size, [...bad].slice(0, 4).join(' ; '))
}
{
  // la pointe s'arrête aux limites choisies, peut toujours en revenir, et la course de la machine reste la plus forte
  const at = (tip, o = {}) => on({ tip, carriage: tip + 18, fence: 100, limits: { high: 20, low: -5 }, ...o })
  const goes = (l, by) => 'command' in nudge(l, 'height', by)
  check('application : sortie max et rentrée min respectées', goes(at(19), 1) && !goes(at(19.5), 1) && !goes(at(20), 0.1) && goes(at(-4), -1) && !goes(at(-4.5), -1) && !goes(at(-5), -0.1))
  check('application : on revient toujours dans les limites', goes(at(25), -1) && goes(at(-9), 1))
  check('application : sans limite, ou zéro pas refait, la course de la machine', goes(at(25, { limits: { high: null, low: null } }), 1) && goes(at(25, { stale: true }), 1) && !goes(at(25, { carriage: LIFT.ring, limits: { high: 99, low: null } }), 1) && !goes(at(0, { carriage: LIFT.min, limits: { high: null, low: -99 } }), -1))
  check('application : limites lues et vérifiées', limit('−5') === -5 && limit(' 12,5 ') === 12.5 && limit('') === null && !wrong({ high: 20, low: -5 }) && !wrong({ high: null, low: null }) && [{ high: -5, low: 20 }, { high: limit('abc'), low: null }, { high: 900, low: null }].every(wrong))
  check('application : limites rappelées à l’écran', bounds(at(0)) === 'min -5,00 · max 20,00' && bounds(at(0, { stale: true })) === '')
}
{
  // changer la fraise, ranger : de partout, jamais dans le protecteur ni la butée
  const bad = new Set()
  for (const bit of [8, 12, 25]) for (const shift of [-18, 0, 30]) for (let carriage = LIFT.home; carriage <= LIFT.max; carriage += 4.7) for (let real = FENCE.min; real <= FENCE.home; real += 4.3) {
    const from = on({ carriage, tip: carriage + 8, fence: real - shift, shift })
    const near = Math.min(real, real - shift)
    if (refusal({ height: carriage + 8, fence: near }) || (carriage + 8 > 17 && near < 70 + bit / 2)) continue
    for (const way of ['haut', 'bas']) {
      const pose = { height: carriage, fence: real }
      for (const { axis, to, command } of trip(from, way).legs) {
        if (!JOG.test(command)) bad.add(command)
        const old = pose[axis]
        pose[axis] = Number(command.match(/[XZ](-?[\d.]+)/)[1])
        if (Math.abs(to + (axis === 'fence' ? shift : 0) - pose[axis]) > 0.001) bad.add('arrivée mal annoncée')
        if (axis === 'fence' && pose.fence < old) bad.add('avance la butée')
        if (way === 'haut' && axis === 'height' && (refusal(pose) || Math.min(pose.fence, pose.fence - shift) < 70 + bit / 2)) bad.add(`touche ${JSON.stringify(pose)}`)
      }
      if (Math.abs(pose.height - (way === 'haut' ? LIFT.max : LIFT.min)) > 0.02) bad.add(`n’arrive pas ${way}`)
    }
  }
  check('application : changer la fraise et ranger vont au bout sans rien toucher', !bad.size, [...bad].slice(0, 4).join(' ; '))
  check('application : plaque en contact, pas de montée pour changer la fraise', 'why' in trip(on({ probe: true }), 'haut'))
}
check('application : butée bloquée, rien ne la bouge ; la fraise, oui', [1, -1].every((by) => 'why' in nudge(on({ held: true }), 'fence', by)) && 'command' in nudge(on({ held: true }), 'height', 1) && 'why' in trip(on({ held: true, fence: 40 }), 'haut') && 'legs' in trip(on({ held: true, fence: 100 }), 'haut') && 'legs' in trip(on({ held: true }), 'bas') && !START.held)
check('application : plaque en contact, la fraise ne monte plus', 'why' in nudge(on({ probe: true }), 'height', 0.1) && 'command' in nudge(on({ probe: true }), 'height', -0.1))
const yaml = readFileSync(new URL('../firmware/config.yaml', import.meta.url), 'utf8')
const rates = [...yaml.matchAll(/max_rate_mm_per_min: ([\d.]+)/g)].map((m) => Number(m[1]))
check('application : vitesses sous les limites de la carte', FEED.X <= rates[0] && FEED.Z <= rates[1], rates.join())

const text = readFileSync(new URL('../src/app/helpers/link.ts', import.meta.url), 'utf8')
const all = readdirSync(new URL('../src/app/', import.meta.url), { recursive: true }).filter((f) => /\.tsx?$/.test(f)).map((f) => readFileSync(new URL(`../src/app/${f.replaceAll('\\', '/')}`, import.meta.url), 'utf8')).join('\n')
check('application : n’envoie que la question, le petit déplacement, les deux recherches de zéro et leurs arrêts', [...all.matchAll(/\.send\(([^)]*)\)/g)].map((m) => m[1]).sort().join() === 'ASK,HALT,HOLD,`${command}\\n${BACK}\\n`,`${command}\\n`' && /if \(!TOUCH\.includes\(command\)\) throw/.test(text) && /const ASK = '\?'/.test(text) && /if \(!JOG\.test\(command\)\) throw/.test(text) && [...all.matchAll(/fetch\(([^)]*)\)/g)].map((m) => m[1]).join() === 'FLUIDNC' && !/XMLHttpRequest/.test(all))
check('application : seuls les déplacements d’un axe vers un point fixe passent', ['$H', '$X', 'M3', 'G0 X0', '$J=G91 X1 F100', '$J=G53 G21 G90 X1.000 Z2.000 F100', '$J=G53 G21 G90 X1.000 F100\nM3'].every((c) => !JOG.test(c)))
{
  // ---- guide des zéros : suivi pas à pas, pour toutes les longueurs de fraise ou de tige ----
  check('zéros : deux ordres fixes, courts, qui posent 0 et 66', TOUCH.join() === 'G38.3 G21 G91 Z51.000 F100 P0.000,G38.3 G21 G91 X-11.000 F100 P66.000' && FIND.at === GAUGE.edge + 3 && FITS)
  const bad = new Set()
  for (const kind of ['hauteur', 'butee']) for (let stick = STICKS.least; stick <= STICKS.most; stick += 2) for (const from of [{ height: LIFT.min, fence: 140 }, { height: 10, fence: 100 }]) {
    const pose = { ...from }
    const tip = () => pose.height + stick - STICK
    // protecteur sur la table : la plaque couvre de `back` à `edge`, devant la butée
    const covered = () => pose.fence > GAUGE.back + 12.5 && pose.fence < GAUGE.edge - 12.5
    const go = (moves, down) => {
      for (const m of moves) {
        if (!JOG.test(m.command)) bad.add(m.command)
        const old = { ...pose }
        pose[m.axis] = m.to
        if (down && m.axis === 'height' && m.to > old.height && !(pose.fence - GAUGE.edge > 10)) bad.add('monte dans la plaque')
        if (down && m.axis === 'fence' && tip() > -1 && m.to < old.fence) bad.add(`avance sur la pointe, sortie ${stick}`)
      }
    }
    go(place(), false)
    if (tip() > -1 || !covered()) bad.add(`mal placée, sortie ${stick}`)
    const touchAt = STICK - stick
    if (touchAt > pose.height + 51 || touchAt < pose.height) bad.add(`plaque hors d’atteinte, sortie ${stick}`)
    pose.height = touchAt
    // sans contact, le protecteur se soulève sans arriver au bout de ses fentes
    if (FIND.top + stick - STICK > 55) bad.add('protecteur au bout')
    const back = lower(kind, touchAt)
    // la fraise redescend avant que la butée bouge
    if (back[0].axis !== 'height') bad.add('ordre')
    go(back, true)
    if (kind === 'hauteur') continue
    go(rise(touchAt), true)
    if (Math.abs(tip() - 12) > 0.01 || pose.fence !== 74) bad.add('tige mal placée')
    // la pince bleue, 6 mm de haut contre l'écrou, reste sous l'anneau
    if (stick >= 40 && tip() - stick + 8 > -LIFT_RING) bad.add('pince bleue dans l’anneau')
    pose.fence = FIND.at
    const out = leave()
    if (out[0].axis !== 'fence' || out[0].to <= FIND.at) bad.add('la butée doit reculer d’abord')
  }
  check('zéros : le guide ne touche rien, fraise sortie de 20 à 60 mm', !bad.size, [...bad].join(' ; '))
  const at = (o, g) => blocked(on(o), { kind: 'hauteur', step: 5, busy: false, ...g })
  check('zéros : ne part pas sans position, en mouvement, déjà en contact', !at({}) && at({ known: false }) && at({ mode: 'Jog' }) && at({ probe: true }) && at({ held: true }) && at({ held: true }, { step: 1 }) && !at({ held: true }, { step: 0 }))
  check('zéros : contact vu avant de chercher, molettes desserrées puis serrées, pinces rangées à la fin', Object.values(GUIDE).every((list) => /Débranche/.test(list[0].title) && list.findIndex((s) => s.task === 'contact') < list.findIndex((s) => s.task === 'monte') && list.at(-1).task === 'fin' && /remonte le protecteur/i.test(list.at(-1).lines.join())) && /desserrées/.test(GUIDE.butee.find((s) => /Baisse/.test(s.title)).lines.join()) && /serre/.test(GUIDE.butee.find((s) => s.task === 'avance').lines.join()))
  check('zéros : arrivée jugée sur la position de la carte, pas sur le zéro', there(on({ fence: 33, shift: 0 }), place()[1]) && there(on({ fence: 30, shift: 3 }), place()[1]) && !there(on({ fence: 33, shift: 3 }), place()[1]))
}
{
  // le guide tient dans l'écran : 485 unités de haut, au moins 900 de large (`guide.css`). Lettres comptées larges : 0,56 de leur hauteur
  const rows = (t, size, wide) => Math.ceil((t.length * size * 0.56) / wide)
  const [wide, high] = [((900 - 36 - 18) * 6) / 10, 485 - 28 - 20 - 68 - 2 * 12]
  const tall = Object.values(GUIDE).flat().map((s) => [s.title, rows(s.title, 28, wide) * 32 + 6 + s.lines.reduce((n, l) => n + rows(l, 22, wide - 24) * 28.6 + 8, 0) + 2 * 28.6 + 6])
  check('zéros : chaque étape tient dans l’écran, boutons compris', tall.every(([, h]) => h <= high), tall.filter(([, h]) => h > high).map(([t, h]) => `${t} : ${Math.round(h)} pour ${high}`).join(' ; '))
}
check('application : adresses essayées', doors('192.168.1.20').join() === 'ws://192.168.1.20/?independent_session,ws://192.168.1.20:81/' && doors('10.0.2.2:8080').join() === 'ws://10.0.2.2:8080/?independent_session')
{
  const packed = readFileSync(new URL('../app/index.html.gz', import.meta.url))
  const page = gunzipSync(packed).toString()
  check('application : page de la carte en un seul fichier, assez petite pour elle', packed.length < 40000 && !/<script[^>]+src=|<link/.test(page) && page.includes('G38.3 G21 G91') && page.includes('Pince noire sur la vis'))
  check('application : plus de « Ici = 0 », et le guide des zéros est sur l’écran principal', !/G10|Ici = 0/.test(all) && readFileSync(new URL('../src/app/components/Screen/Screen.tsx', import.meta.url), 'utf8').includes('Trouver les zéros'))
  const moved = (o) => nudge(on({ carriage: 0, tip: 0, ...o }), 'fence', o.by)
  check('butée : zéro posé ailleurs, elle reste dans sa vraie course et ne touche pas', 'why' in moved({ fence: 0, shift: FENCE.min, by: -1 }) && moved({ fence: 0, shift: 40, by: -10 }).command === `$J=G53 G21 G90 X30.000 F${FEED.X}` && 'why' in moved({ fence: 0, shift: FENCE.max, by: 1 }) && 'why' in moved({ carriage: 40, tip: 40, fence: 90, shift: -18, by: -10 }))
}
if (bad) process.exit(1)
