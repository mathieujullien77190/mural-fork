import { STOP, STOP_PLACES, stopArm, stopLength, stopPlaces, type StopPlace } from './sizes.ts'

/** Vitesses du programme, en mm/s (`firmware/src/main.cpp`). */
export const SPEED = { fast: 15, slow: 5, touch: 1 } as const
/** `home` : arrivé là, il sait où est le bras. */
interface Leg { to: number; speed: number; home?: boolean }
export interface Answer { ok: boolean; status: number; text: () => Promise<string>; json: () => Promise<unknown> }

/** Carte simulée : mêmes adresses, mêmes réponses et mêmes refus que le programme de la vraie (`firmware/src/main.cpp`). Le temps vient de `tick`. `homed` : départ déjà cherché ; sinon, comme à l'allumage, elle ne sait pas encore où est le bras. */
export const createBoard = (homed = false) => {
  let arm = 60
  let asked = 0
  /** Où l'outil est vraiment : la carte n'en sait rien. */
  let real: StopPlace | null = null
  /** Ce que le téléphone a dit. */
  let place: StopPlace | null = null
  let ready = false
  let trouble = ''
  let legs: Leg[] = []
  const fix: Record<string, number> = {}
  const moving = () => legs.length > 0
  const now = (s: StopPlace) => stopLength(s, arm) + (fix[s.id] ?? 0)
  const fits = (length: number) => STOP_PLACES.filter((s) => stopPlaces(length - (fix[s.id] ?? 0)).includes(s))
    .sort((a, b) => room(b, length) - room(a, length))
  const room = (s: StopPlace, length: number) => {
    const u = stopArm(s, length - (fix[s.id] ?? 0))
    return Math.min(u - STOP.travel[0], STOP.travel[1] - u)
  }
  const state = (length: number) => ({
    ask: length > 0 ? fits(length).map((s) => s.id) : [],
    places: STOP_PLACES.map((s) => s.id),
    place: place?.id ?? '',
    homed, moving: moving(), ready,
    known: !!place && place.id in fix,
    length: place ? Math.round(now(place) * 100) / 100 : 0,
    error: trouble,
  })
  const order = (path: string, mm: number, name: string | null): string => {
    if (path === '/stop') {
      if (moving()) trouble = 'Arrêté.'
      legs = []
      return ''
    }
    if (path === '/cal') {
      if (moving() || !homed || !place) return 'Règle d’abord une longueur.'
      const off = mm - stopLength(place, arm)
      if (!(Math.abs(off) <= 20)) return 'Plus de 2 cm d’écart : vérifie la place et la mesure.'
      fix[place.id] = off
      ready = false
      return ''
    }
    if (path === '/go') {
      // un seul appui : l'outil est posé là, il cherche son départ s'il le faut, puis il y va
      const said = STOP_PLACES.find((s) => s.id === name)
      if (moving()) return 'Il bouge déjà.'
      if (!said) return 'Place inconnue.'
      if (!(mm > 0) || !(room(said, mm) >= 0)) return 'Cette longueur ne passe pas à cette place.'
      ;[place, ready, trouble] = [said, false, '']
      const u = stopArm(said, mm - (fix[said.id] ?? 0))
      const first: Leg[] = homed ? [] : [{ to: STOP.home, speed: SPEED.slow }, { to: STOP.home + 1, speed: SPEED.slow }, { to: STOP.home, speed: SPEED.touch }, { to: STOP.travel[0], speed: SPEED.slow, home: true }]
      legs = [...first, { to: u - 1, speed: SPEED.fast }, { to: u, speed: SPEED.slow }]
      return ''
    }
    return 'Adresse inconnue.'
  }
  return {
    /** Ce que la page du téléphone demande, comme à la vraie carte. */
    request: (url: string, method = 'GET'): Promise<Answer> => {
      const { pathname, searchParams } = new URL(url, 'http://192.168.4.1')
      const mm = Number.parseFloat(searchParams.get('mm') ?? '')
      const why = method === 'POST' ? order(pathname, mm, searchParams.get('place')) : ''
      if (pathname === '/state') asked = mm > 0 ? mm : 0
      const body = pathname === '/state' ? JSON.stringify(state(mm)) : why
      return Promise.resolve({ ok: !why, status: why ? 409 : 200, text: async () => body, json: async () => JSON.parse(body) as unknown })
    },
    /** L'outil vraiment posé à une place, ou enlevé. Pas pendant qu'il bouge sur la table. */
    put: (s: StopPlace | null) => {
      if (moving() && real) return false
      real = s
      return true
    },
    /** Avance le temps ; rend la place du bras, ou `null` si rien n'a bougé. */
    tick: (seconds: number): number | null => {
      if (!moving()) return null
      let left = seconds
      while (legs.length && left > 0) {
        const { to, speed } = legs[0]
        const need = Math.abs(to - arm) / speed
        if (need > left) {
          arm += Math.sign(to - arm) * speed * left
          left = 0
        } else {
          arm = to
          left -= need
          if (legs.shift()?.home) homed = true
        }
      }
      if (!legs.length) ready = true
      return arm
    },
    arm: () => arm,
    /** La longueur écrite passe-t-elle à cette place ? `null` : rien d'écrit, ou outil enlevé. */
    right: (): boolean | null => (real && asked ? fits(asked).includes(real) : null),
    /** Sa vraie place ; `said` : celle que la carte croit. */
    place: () => real,
    said: () => place,
    moving,
  }
}
export type Board = ReturnType<typeof createBoard>
