import { FENCE, LIFT, STICK } from '../calc/layout.ts'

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
  probe: boolean
  /** Diamètre de la fraise choisie dans l'application. */
  bit: number
  /** Fraise changée, zéro pas refait. */
  stale: boolean
}
export const START: Live = { link: 'recherche', mode: '', known: false, tip: 0, carriage: 0, fence: 40, probe: false, bit: 12, stale: false }

/** Sans décalage reçu, ou après une alarme, la carte ne sait pas où est la fraise : rien n'est affiché comme sûr. */
export const toLive = (r: Reading, link: Link, bit: number, stale: boolean, last: Live): Live => {
  const { wco } = r
  const work = r.wpos ?? (r.mpos && wco ? r.mpos.map((v, i) => v - wco[i]) : null)
  const machine = r.mpos ?? (r.wpos && wco ? r.wpos.map((v, i) => v + wco[i]) : null)
  const known = link === 'direct' && Boolean(work && machine) && !['', 'Alarm', 'Home', 'Sleep', 'Critical', 'ConfigAlarm'].includes(r.mode)
  const base = { ...last, link, mode: r.mode, known, probe: r.pins.includes('P'), bit, stale }
  return work && machine ? { ...base, tip: work[2], carriage: machine[2], fence: work[0] } : base
}

/** Pour dessiner : jamais hors des courses, même si la carte dit n'importe quoi. */
export const drawn = ({ tip, carriage, fence }: Live) => {
  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
  const height = clamp(carriage, LIFT.home, LIFT.max)
  return { height, stick: clamp(STICK + tip - carriage, 10, 60), fence: clamp(fence, FENCE.min, FENCE.home) }
}

export interface Measure { name: string; value: string; note: string }
const mm = (v: number) => (Math.abs(v) < 0.005 ? 0 : v).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
/** Les trois mesures. La butée devant le bord de la fraise : une feuillure ; derrière : une rainure à distance du bord. */
export const measures = (l: Live): Measure[] => {
  const r = l.bit / 2
  const v = (n: number) => (l.known ? mm(n) : '—')
  const rebate = l.fence < r
  return [
    { name: 'FRAISE', value: v(Math.abs(l.tip)), note: l.known && l.tip < -0.005 ? 'sous la table' : 'au-dessus de la table' },
    { name: 'BUTÉE', value: v(l.fence), note: 'de l’axe de la fraise' },
    { name: rebate ? 'FEUILLURE' : 'RAINURE', value: v(rebate ? l.fence + r : l.fence - r), note: rebate ? 'de large' : 'du bord de la pièce' },
  ]
}
/** Du devant de la butée au bord de la fraise ; quand la fraise est en partie dans la butée, ce qui en sort. */
export const edge = (l: Live): string => {
  if (!l.known) return ''
  const gap = l.fence - l.bit / 2
  return gap >= 0 ? `bord de la fraise à ${mm(gap)} mm` : `la fraise sort de ${mm(Math.max(0, l.fence + l.bit / 2))} mm`
}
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
  if (l.link === 'recherche') return 'Allume la machine, puis vérifie le Wi-Fi et l’adresse dans Réglages.'
  if (l.link === 'perdu') return 'Mesures effacées : elles ne seraient plus vraies.'
  if (l.mode === 'Alarm') return 'La carte a perdu sa position. Refais la prise d’origine ($H).'
  if (!l.known && l.link === 'direct') return l.mode === 'Home' ? 'Prise d’origine en cours.' : 'Attend la position de la carte.'
  if (l.probe) return 'La fraise touche la plaque de zéro.'
  if (l.stale) return 'Fraise changée : refais le zéro de la hauteur.'
  return ''
}
