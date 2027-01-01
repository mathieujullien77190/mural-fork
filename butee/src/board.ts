import { STOP, STOP_PLACES, stopArm, stopLength, stopPlaces, type StopPlace } from './sizes.ts'

/** Vitesses du programme, en mm/s (`firmware/src/main.cpp`). */
export const SPEED = { fast: 15, slow: 5, touch: 1 } as const
interface Leg { to: number; speed: number }
export interface Answer { ok: boolean; status: number; text: () => Promise<string>; json: () => Promise<unknown> }

/** Carte simulée : mêmes adresses, mêmes réponses et mêmes refus que le programme de la vraie (`firmware/src/main.cpp`). Le temps vient de `tick`. */
export const createBoard = () => {
  // le bras n'est pas au départ : la carte ne sait pas encore où il est
  let arm = 60
  let asked = 0
  let place: StopPlace | null = null
  let [homed, ready] = [false, false]
  let [homing, trouble] = [false, '']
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
    tag: !!place, homed, moving: moving(), ready,
    known: !!place && place.id in fix,
    length: place ? Math.round(now(place) * 100) / 100 : 0,
    error: trouble,
  })
  const begin = (next: Leg[], home: boolean) => {
    ;[legs, homing, ready, trouble] = [next, home, false, '']
    return ''
  }
  const order = (path: string, mm: number): string => {
    if (path === '/stop') {
      if (moving()) trouble = homing ? 'Arrêté. Refais le retour au départ.' : 'Arrêté.'
      ;[legs, homing] = [[], false]
      return ''
    }
    if (path === '/learn') return moving() || !place ? 'Puce pas lue.' : ''
    if (path === '/cal') {
      if (moving() || !homed || !place) return 'Pose l’outil et fais le retour au départ.'
      const off = mm - stopLength(place, arm)
      if (!(Math.abs(off) <= 20)) return 'Plus de 2 cm d’écart : vérifie la place et la mesure.'
      fix[place.id] = off
      ready = false
      return ''
    }
    if (path === '/home') {
      if (moving()) return 'Il bouge déjà.'
      if (!place) return 'Outil pas posé, ou puce inconnue.'
      homed = false
      return begin([{ to: STOP.home, speed: SPEED.slow }, { to: STOP.home + 1, speed: SPEED.slow }, { to: STOP.home, speed: SPEED.touch }, { to: STOP.travel[0], speed: SPEED.slow }], true)
    }
    if (path === '/go') {
      if (!homed) return 'Fais d’abord le retour au départ.'
      if (!place) return 'Outil pas posé, ou puce inconnue.'
      if (!(mm > 0) || !(room(place, mm) >= 0)) return 'Cette longueur ne passe pas à cette place.'
      if (moving()) return 'Il bouge déjà.'
      const u = stopArm(place, mm - (fix[place.id] ?? 0))
      return begin([{ to: u - 1, speed: SPEED.fast }, { to: u, speed: SPEED.slow }], false)
    }
    return 'Adresse inconnue.'
  }
  return {
    /** Ce que la page du téléphone demande, comme à la vraie carte. */
    request: (url: string, method = 'GET'): Promise<Answer> => {
      const { pathname, searchParams } = new URL(url, 'http://192.168.4.1')
      const mm = Number.parseFloat(searchParams.get('mm') ?? '')
      const why = method === 'POST' ? order(pathname, mm) : ''
      if (pathname === '/state') asked = mm > 0 ? mm : 0
      const body = pathname === '/state' ? JSON.stringify(state(mm)) : why
      return Promise.resolve({ ok: !why, status: why ? 409 : 200, text: async () => body, json: async () => JSON.parse(body) as unknown })
    },
    /** L'outil posé à une place, ou enlevé. Pas pendant qu'il bouge. */
    put: (s: StopPlace | null) => {
      if (moving()) return false
      if (s !== place) ready = false
      place = s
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
          legs.shift()
        }
      }
      if (!legs.length) {
        if (homing) homed = true
        else ready = true
        homing = false
      }
      return arm
    },
    arm: () => arm,
    /** La longueur écrite passe-t-elle à cette place ? `null` : rien d'écrit, ou outil enlevé. */
    right: (): boolean | null => (place && asked ? fits(asked).includes(place) : null),
    place: () => place,
    moving,
  }
}
export type Board = ReturnType<typeof createBoard>
