import { FENCE, GAUGE, LIFT, ROUTER } from '../../calc/layout.ts'
import { GUARD, type Pose, refusal } from '../../calc/moves.ts'

// Ce que dit la carte, et ce qu'on en affiche. Sans écran ni réseau : contrôlé par `scripts/check.mjs`.

/** Dernier message de la carte. X : la butée ; Z : la hauteur. `wco` : décalage du zéro, envoyé de temps en temps. */
export interface Reading {
  mode: string
  mpos: number[] | null
  wpos: number[] | null
  wco: number[] | null
  /** Contacts appuyés : X, Z, P (plaque de zéro)… */
  pins: string
}
export const NOTHING: Reading = { mode: '', mpos: null, wpos: null, wco: null, pins: '' }

const numbers = (s: string): number[] | null => {
  const list = s.split(',').map(Number)
  return list.length >= 3 && list.every(Number.isFinite) ? list : null
}
/** Lit une ligne `<Idle|MPos:0.000,0.000,0.000|Pn:P|WCO:…>` ; null : ce n'en est pas une. */
export const read = (line: string, last: Reading): Reading | null => {
  const inside = /^<([^<>]+)>$/.exec(line.trim())?.[1]
  if (!inside) return null
  const [mode, ...fields] = inside.split('|')
  const next: Reading = { mode: mode.split(':')[0], mpos: null, wpos: null, wco: last.wco, pins: '' }
  for (const f of fields) {
    const i = f.indexOf(':')
    const [key, value] = [f.slice(0, i), f.slice(i + 1)]
    if (key === 'MPos') next.mpos = numbers(value)
    else if (key === 'WPos') next.wpos = numbers(value)
    else if (key === 'WCO') next.wco = numbers(value) ?? last.wco
    else if (key === 'Pn') next.pins = value
  }
  return next.mpos || next.wpos ? next : null
}

export type Link = 'essai' | 'recherche' | 'perdu' | 'direct'
/** Sortie la plus haute et rentrée la plus basse de la pointe, depuis le dessus de la table (négatif : dessous). */
export type Limits = { high: number | null; low: number | null }
export const NO_LIMITS: Limits = { high: null, low: null }
/** Ce que montre l'écran. */
export interface Live {
  link: Link
  mode: string
  /** Position sûre : la carte répond et sait où elle est. */
  known: boolean
  /** Pointe de la fraise, depuis le dessus de la table ; chariot, depuis sa position de zéro d'origine ; butée, depuis l'axe de la fraise. */
  tip: number
  carriage: number
  fence: number
  /** Décalage entre la butée affichée et la position de la carte. */
  shift: number
  probe: boolean
  /** Diamètre de la fraise choisie dans l'application. */
  bit: number
  /** Fraise changée, zéro pas refait. */
  stale: boolean
  /** Protecteur remonté d'autant ; dans la vraie application, toujours 0 : elle ne peut pas le voir. */
  raise: number
  /** Boutons déverrouillés : quelqu'un vient de dire que la fraise est arrêtée. La carte, elle, ne le sait pas. */
  ready: boolean
  /** Pas d'un appui, en mm : un pour la fraise, un pour la butée. */
  steps: Record<keyof Pose, number>
  /** Limites choisies, comptées à la pointe de la fraise ; null : la course de la machine. */
  limits: Limits
  /** Dernier refus, affiché quelques secondes. */
  say: string
}
/** Pas proposés ; pas de 10 pour la fraise, à la demande de l'utilisateur. */
export const STEPS: Record<keyof Pose, readonly number[]> = { height: [0.1, 1], fence: [0.1, 1, 10] }
export const START: Live = { link: 'recherche', mode: '', known: false, tip: 0, carriage: 0, fence: 40, shift: 0, probe: false, bit: 12, stale: false, raise: 0, ready: false, steps: { height: 1, fence: 1 }, limits: NO_LIMITS, say: '' }

/** Sans décalage reçu, ou après une alarme, la carte ne sait pas où est la fraise : rien n'est affiché comme sûr. */
export const toLive = (r: Reading, link: Link, bit: number, stale: boolean, last: Live): Live => {
  const { wco } = r
  const work = r.wpos ?? (r.mpos && wco ? r.mpos.map((v, i) => v - wco[i]) : null)
  const machine = r.mpos ?? (r.wpos && wco ? r.wpos.map((v, i) => v + wco[i]) : null)
  const known = link === 'direct' && Boolean(work && machine) && !['', 'Alarm', 'Home', 'Sleep', 'Critical', 'ConfigAlarm'].includes(r.mode)
  const base = { ...last, link, mode: r.mode, known, probe: r.pins.includes('P'), bit, stale }
  return work && machine ? { ...base, tip: work[2], carriage: machine[2], fence: work[0], shift: machine[0] - work[0] } : base
}

/** Un mouvement ne part que d'une machine prête, position sûre, boutons déverrouillés. */
export const free = (l: Live): boolean => l.known && l.ready && l.mode === 'Idle'
export const moving = (l: Live): boolean => l.known && ['Jog', 'Run'].includes(l.mode)

/** Vitesses des boutons (mm/min), sous les limites de `firmware/config.yaml`. */
export const FEED = { X: 400, Z: 200 } as const
/** Tolérance sur les bouts de course, en mm. */
const PLAY = 0.001
/** Où mène un appui sur un bouton, ou pourquoi c'est refusé. */
export const nudge = (l: Live, axis: keyof Pose, by: number): { to: number; command: string } | { why: string } => {
  const r = l.bit / 2
  if (axis === 'height') {
    const to = l.carriage + by
    // en revenir est toujours permis
    if (by > 0 ? to > LIFT.ring + PLAY : to < LIFT.min - PLAY) return { why: by > 0 ? 'En haut : plus loin, l’affleureuse pousserait l’anneau.' : 'Fraise en bas de sa course.' }
    // après un changement de fraise, la pointe affichée est fausse jusqu'au zéro : ces limites ne voudraient rien dire
    const { high, low } = l.limits
    if (!l.stale && by > 0 && high !== null && l.tip + by > high + 0.005) return { why: `Sortie max : ${mm(high)} mm. Elle se change dans les réglages.` }
    if (!l.stale && by < 0 && low !== null && l.tip + by < low - 0.005) return { why: `Rentrée min : ${mm(low)} mm. Elle se change dans les réglages.` }
    if (by > 0 && l.probe) return { why: 'La fraise touche la plaque : retire-la d’abord.' }
    // la pince suit le chariot, la fraise suit sa pointe : la plus haute des deux compte
    const why = by > 0 ? clash(l, { height: Math.max(to, l.tip + by), fence: Math.min(l.fence, l.fence + l.shift) }) : ''
    return why ? { why } : { to, command: `$J=G53 G21 G90 Z${to.toFixed(3)} F${FEED.Z}` }
  }
  const to = l.fence + by
  // la course se compte depuis la prise d'origine : poser le zéro ailleurs ne la change pas
  const real = to + l.shift
  if (real > FENCE.max + PLAY || real < FENCE.min - PLAY) return { why: by > 0 ? 'Butée au fond de sa course.' : 'Butée au bout de sa course.' }
  if (by < 0 && to < r && l.bit > ROUTER.maxBit) return { why: `Refusé : fraise de plus de ${ROUTER.maxBit} mm, trop grosse pour l’affleureuse et pour l’ouverture.` }
  const why = by < 0 ? clash(l, { height: Math.max(l.carriage, l.tip), fence: Math.min(to, real) }) : ''
  return why ? { why } : { to, command: `$J=G53 G21 G90 X${real.toFixed(3)} F${FEED.X}` }
}
/** Les règles de la page Simulation valent pour une fraise de 12 ; une plus grosse demande plus de recul. */
const clash = (l: Live, p: Pose): string => {
  const more = Math.max(0, l.bit / 2 - 6)
  if (p.height > GUARD.low + l.raise && p.fence - more < GUARD.fence) return refusal({ height: Math.min(p.height, LIFT.work), fence: Math.min(p.fence - more, GUARD.fence - 1) }, l.raise).replace(String(GUARD.fence), String(Math.ceil(GUARD.fence + more)))
  return refusal(p, l.raise)
}

/** Tout en haut, pour changer la fraise ; tout en bas, pour ranger. */
export type Way = 'haut' | 'bas'
/** Un bout de trajet : un seul axe. `to` : position affichée à l'arrivée. */
export type Leg = { axis: keyof Pose; to: number; command: string }
export const arrived = (l: Live, { axis, to }: Leg): boolean => Math.abs((axis === 'height' ? l.carriage : l.fence) - to) < 0.02
/** Bout de course où se trouve déjà la fraise. */
export const end = (l: Live): Way | null => (l.carriage > LIFT.max - 0.02 ? 'haut' : l.carriage < LIFT.min + 0.02 ? 'bas' : null)
/** Pour monter, la butée recule d'abord : sinon la fraise toucherait le protecteur. Les limites choisies ne comptent pas ici. */
export const trip = (l: Live, way: Way): { legs: Leg[] } | { why: string } => {
  const lift = (to: number): Leg => ({ axis: 'height', to, command: `$J=G53 G21 G90 Z${to.toFixed(3)} F${FEED.Z}` })
  if (way === 'bas') return { legs: [lift(LIFT.min)].filter((g) => !arrived(l, g)) }
  if (l.probe) return { why: 'La fraise touche la plaque : retire-la d’abord.' }
  // assez loin selon la carte et selon le zéro posé à la main ; jamais vers l'avant
  const real = Math.min(FENCE.max, FENCE.clear + Math.max(0, l.shift))
  const back: Leg = { axis: 'fence', to: real - l.shift, command: `$J=G53 G21 G90 X${real.toFixed(3)} F${FEED.X}` }
  return { legs: [...(l.fence + l.shift < real ? [back] : []), lift(LIFT.max)].filter((g) => !arrived(l, g)) }
}

/**
 * Butée à zéro : protecteur baissé, le bord avant de sa plaque vient toucher une tige de 6 mm, montée à la place de la fraise, et la butée s'arrête au contact.
 * La face est alors à la longueur de la plaque et une demi-tige de l'axe : FluidNC pose ce chiffre lui-même (`P`), et ne change rien s'il n'a pas touché.
 * Bornes de départ : hauteur du chariot, distance affichée ; `extra` : au-delà du contact attendu.
 */
export const SQUARE = { at: GAUGE.edge + GAUGE.pin / 2, low: 8, high: 17, near: 66, far: 82, extra: 3, feed: 100 } as const
/** `unplugged` : l'utilisateur l'a confirmé ; `tested` : la carte a vu la plaque toucher la tige. */
export const square = (l: Live, unplugged: boolean, tested: boolean): { command: string } | { why: string } => {
  if (!l.known) return { why: 'Position inconnue : refais la prise d’origine ($H).' }
  if (l.mode !== 'Idle') return { why: 'La machine bouge ou n’est pas prête.' }
  if (!unplugged) return { why: 'Débranche l’affleureuse, puis coche la case.' }
  if (l.carriage < SQUARE.low || l.carriage > SQUARE.high) return { why: `Règle la hauteur entre ${SQUARE.low} et ${SQUARE.high} mm.` }
  if (l.fence < SQUARE.near || l.fence > SQUARE.far) return { why: `Mets la butée entre ${Math.ceil(SQUARE.near)} et ${Math.floor(SQUARE.far)} mm.` }
  if (!tested) return { why: 'Touche la tige et la plaque avec une clé : la carte doit voir le contact.' }
  if (l.probe) return { why: 'La plaque touche encore la tige : écarte-la.' }
  return { command: `G38.3 G21 G91 X-${(l.fence - SQUARE.at + SQUARE.extra).toFixed(3)} F${SQUARE.feed} P${SQUARE.at.toFixed(3)}` }
}

export interface Measure { name: string; value: string; note: string }
const mm = (v: number) => (Math.abs(v) < 0.005 ? 0 : v).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
/** Les deux mesures : hauteur de sortie de la fraise, distance de la butée. `note` : seulement sous la table, où le chiffre s'écrit sans moins. */
export const measures = (l: Live): Measure[] => {
  const v = (n: number) => (l.known ? mm(n) : '—')
  return [
    { name: 'FRAISE', value: v(Math.abs(l.tip)), note: l.known && l.tip < -0.005 ? 'sous la table' : '' },
    { name: 'BUTÉE', value: v(l.fence), note: '' },
  ]
}
/** Du devant de la butée au bord de la fraise ; quand la fraise est en partie dans la butée, ce qui en sort. */
export const edge = (l: Live): string => {
  if (!l.known) return ''
  const gap = l.fence - l.bit / 2
  return gap >= 0 ? `bord de la fraise à ${mm(gap)} mm` : `la fraise sort de ${mm(Math.max(0, l.fence + l.bit / 2))} mm`
}
/** Lit une limite tapée ; vide : aucune. NaN : illisible. */
export const limit = (text: string): number | null => (text.trim() === '' ? null : Number(text.trim().replace(',', '.').replace('−', '-')))
/** Pourquoi ces limites sont refusées ; vide si elles sont bonnes. */
export const wrong = ({ high, low }: Limits): string => {
  if ([high, low].some((v) => v !== null && !(Math.abs(v) <= 100))) return 'Écris un nombre de millimètres, entre −100 et 100, ou laisse vide.'
  if (high !== null && low !== null && low >= high) return 'La rentrée min doit être plus basse que la sortie max.'
  return ''
}
/** Les limites, telles que l'écran les rappelle. */
export const bounds = ({ stale, limits: { high, low } }: Live): string =>
  stale ? '' : [low === null ? '' : `min ${mm(low)}`, high === null ? '' : `max ${mm(high)}`].filter(Boolean).join(' · ')
const MODES: Record<string, string> = { Idle: 'Prête', Run: 'Bouge', Jog: 'Bouge', Hold: 'En pause', Home: 'Prise d’origine', Alarm: 'Alarme', Check: 'Essai à blanc', Door: 'Porte ouverte', Sleep: 'En veille' }
export type Tone = 'ok' | 'move' | 'bad' | 'off'
export const status = (l: Live): { text: string; tone: Tone } => {
  if (l.link === 'recherche') return { text: 'Cherche la carte…', tone: 'off' }
  if (l.link === 'perdu') return { text: 'Carte perdue', tone: 'bad' }
  const text = MODES[l.mode] ?? (l.mode || 'Attend')
  const tone: Tone = l.mode === 'Idle' ? 'ok' : ['Run', 'Jog', 'Home'].includes(l.mode) ? 'move' : 'bad'
  return { text: l.link === 'essai' ? `Essai : ${text.toLowerCase()}` : text, tone }
}
/** Une seule consigne à la fois, la plus grave. */
export const advice = (l: Live): string => {
  if (l.link === 'recherche') return 'Allume la machine, puis vérifie que le téléphone est sur le Wi-Fi de la carte.'
  if (l.link === 'perdu') return 'Mesures effacées : elles ne seraient plus vraies. Pour arrêter : arrêt d’urgence.'
  if (l.mode === 'Alarm') return 'La carte a perdu sa position. Refais la prise d’origine ($H).'
  if (!l.known && l.link === 'direct') return l.mode === 'Home' ? 'Prise d’origine en cours.' : 'Attend la position de la carte.'
  if (l.probe) return 'La fraise touche la plaque de zéro.'
  if (l.stale) return 'Fraise changée : refais le zéro de la hauteur.'
  return ''
}
