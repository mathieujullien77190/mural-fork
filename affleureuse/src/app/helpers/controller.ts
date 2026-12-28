import { AWAKE, FRAME, LONG, TOOLS, USUAL, WARN } from '../constants.ts'
import type { Act, State, Tool } from '../types.ts'
import { createLink } from './link.ts'
import { save, saved } from './memory.ts'
import { LIFT } from '../../calc/layout.ts'
import { arrived, FEED, free, type Leg, limit, type Limits, type Live, moving, NOTHING, nudge, type Reading, SQUARE, square, START, toLive, trip, type Way, wrong } from './state.ts'

// L'état de l'application et ce que font ses boutons, sans rien dessiner. React l'écoute par `subscribe` et `read`.

/** `host` : adresse de la carte ; null : essai, une fausse machine suit les boutons. */
export const createController = (host: string | null) => {
  const trial = host === null
  let reading: Reading = NOTHING
  /** Décalage de hauteur au moment où la fraise a changé (NaN : pas encore reçu) : tant qu'il n'a pas bougé, le zéro n'est pas refait. */
  let zeroAt: number | null = saved('zero') === '' ? null : Number(saved('zero'))
  const first = TOOLS.find((t) => t.label === saved('fraise')) ?? TOOLS.find((t) => t.diameter === USUAL) ?? TOOLS[0]
  const kept: Limits = { high: limit(saved('sortie')), low: limit(saved('rentree')) }
  let state: State = { live: { ...START, bit: first.diameter, limits: wrong(kept) ? START.limits : kept }, tool: first, zeroed: zeroAt === null, square: null }
  /** Essai : où va la fausse machine. */
  let goal = { height: START.carriage, fence: START.fence }
  const listeners = new Set<() => void>()
  const set = (next: Partial<State>) => {
    state = { ...state, ...next }
    // contact vu une fois : la plaque et la tige sont bien reliées à la carte
    if (state.square && !state.square.busy && !state.square.tested && state.live.probe) state = { ...state, square: { ...state.square, tested: true } }
    for (const f of listeners) f()
  }
  const show = (next: Partial<Live>) => set({ live: { ...state.live, ...next } })

  let quiet: ReturnType<typeof setTimeout> | undefined
  const warn = (say: string, during = WARN) => {
    clearTimeout(quiet)
    show({ say })
    quiet = setTimeout(() => show({ say: '' }), during)
  }
  let shut: ReturnType<typeof setTimeout> | undefined
  /** Se rebloque tout seul après une minute sans appui : personne ne sait si la fraise a redémarré. */
  const unlock = (ready: boolean) => {
    clearTimeout(shut)
    if (ready) shut = setTimeout(() => unlock(false), AWAKE)
    if (state.live.ready !== ready) show({ ready })
  }
  const remember = (at: number | null) => {
    zeroAt = at
    save('zero', at === null ? '' : String(at))
  }
  /** Trajet en cours, un axe après l'autre : le suivant ne part que si le précédent est arrivé et les boutons toujours débloqués. */
  let legs: Leg[] = []
  let way: Way = 'bas'
  const depart = () => {
    unlock(true)
    if (trial) goal = { ...goal, [legs[0].axis]: legs[0].to }
    else if (!link.jog(legs[0].command)) {
      legs = []
      warn('Pas envoyé : la carte répond mal. Réessaie.')
    }
  }
  const follow = () => {
    const { live } = state
    if (!legs.length) return
    if (!live.ready || !live.known) legs = []
    else if (live.mode === 'Idle' && arrived(live, legs[0])) {
      legs = legs.slice(1)
      if (legs.length) return depart()
      if (way === 'bas') return warn('Tout en bas.')
      // la fraise va changer : sa hauteur affichée ne vaudra plus rien
      remember(zeroAt ?? reading.wco?.[2] ?? NaN)
      set({ zeroed: false, live: { ...state.live, stale: true } })
      warn('En haut. Débranche la table du mur avant de toucher à la fraise.', LONG)
    }
  }
  const finish = (ok: boolean) => {
    set({ square: null })
    warn(ok ? 'Butée réglée. Range la plaque et les pinces, retire la tige.' : 'Pas de contact : le zéro n’a pas changé. Recommence.')
  }

  const link = createLink(
    (r) => {
      reading = r
      const z = r.wco?.[2]
      if (zeroAt !== null && z !== undefined && !(Math.abs(z - zeroAt) <= 0.004)) remember(Number.isNaN(zeroAt) ? z : null)
      set({ live: toLive(r, 'direct', state.tool.diameter, zeroAt !== null, state.live), zeroed: zeroAt === null })
      follow()
    },
    (ever) => {
      legs = []
      const to = ever ? 'perdu' : 'recherche'
      if (state.live.link !== to) show({ link: to, known: false, probe: false, ready: false })
    },
    (line) => {
      legs = []
      if (state.square?.busy) finish(false)
      warn(/^ALARM/.test(line) ? 'La carte s’est mise en alarme.' : `La carte a refusé (${line}).`)
    },
    (ok) => {
      if (state.square?.busy) finish(ok)
    },
  )

  /** Essai : la fausse machine va où on l'envoie, à la vitesse de la vraie. */
  const play = (seconds: number) => {
    const { live } = state
    const go = (a: number, b: number, feed: number) => a + Math.min(Math.abs(b - a), (feed / 60) * seconds) * Math.sign(b - a)
    const [height, fence] = [go(live.carriage, goal.height, FEED.Z), go(live.fence, goal.fence, FEED.X)]
    const mode = height !== goal.height || fence !== goal.fence ? 'Jog' : 'Idle'
    if (live.link === 'essai' && height === live.carriage && fence === live.fence && mode === live.mode) return
    show({ link: 'essai', known: true, mode, tip: height, carriage: height, fence })
    if (state.square?.busy && mode === 'Idle') finish(true)
    follow()
  }
  const stay = () => {
    goal = { height: state.live.carriage, fence: state.live.fence }
  }

  return {
    trial,
    read: (): State => state,
    subscribe: (f: () => void) => {
      listeners.add(f)
      return () => {
        listeners.delete(f)
      }
    },
    /** Ouvre le lien ; rend de quoi le fermer. */
    start: (): (() => void) => {
      const timer = trial ? setInterval(() => play(FRAME / 1000), FRAME) : undefined
      if (host !== null) link.start(host)
      return () => {
        clearInterval(timer)
        clearTimeout(quiet)
        clearTimeout(shut)
        link.stop()
      }
    },
    lock: () => unlock(false),
    act: (a: Act) => {
      const { live } = state
      if (a.do === 'pas') return show({ steps: { ...live.steps, [a.axis]: a.step } })
      if (a.do === 'serrure') {
        // bloquer arrête aussi le réglage en cours
        if (live.ready && moving(live)) {
          stay()
          link.halt()
        }
        legs = []
        if (live.ready && !moving(live) && live.carriage > LIFT.work) warn('Ne la lance pas : la pince est sortie de la table.')
        return unlock(!live.ready)
      }
      if (a.do === 'reglages' || !free(live)) return
      unlock(true)
      // un message cacherait le bouton qui arrête
      clearTimeout(quiet)
      show({ say: '' })
      legs = []
      if (a.do === 'va') {
        const go = trip(live, a.way)
        if ('why' in go) return warn(go.why)
        ;[legs, way] = [go.legs, a.way]
        if (legs.length) depart()
        return
      }
      if (a.do === 'ici') {
        if (trial) {
          goal = { ...goal, fence: 0 }
          show({ shift: live.shift + live.fence, fence: 0 })
        } else if (!link.here()) return warn('Pas envoyé : la carte répond mal. Réessaie.')
        return warn('C’est noté : la butée est à 0 ici.')
      }
      if (a.do !== 'bouge') return
      const move = nudge(live, a.axis, a.by)
      if ('why' in move) return warn(move.why)
      if (trial) goal = { ...goal, [a.axis]: move.to }
      else if (!link.jog(move.command)) warn('Pas envoyé : la carte répond mal. Réessaie.')
    },
    /** Une autre fraise n'a pas la même longueur : la hauteur affichée est fausse jusqu'au prochain zéro. */
    choose: (tool: Tool, zeroed: boolean) => {
      save('fraise', tool.label)
      remember(zeroed ? null : (zeroAt ?? reading.wco?.[2] ?? NaN))
      set({ tool, zeroed, live: { ...state.live, bit: tool.diameter, stale: !zeroed } })
    },
    /** Sortie max et rentrée min de la pointe ; refusées si elles se contredisent. */
    bound: (limits: Limits) => {
      if (wrong(limits)) return
      save('sortie', limits.high === null ? '' : String(limits.high))
      save('rentree', limits.low === null ? '' : String(limits.low))
      show({ limits })
    },
    // ---- calibrage de la butée ----
    // en essai, pas de vraie plaque à toucher
    openSquare: () => set({ square: { unplugged: false, tested: trial, busy: false } }),
    closeSquare: () => {
      if (!state.square?.busy) set({ square: null })
    },
    unplug: (unplugged: boolean) => state.square && set({ square: { ...state.square, unplugged } }),
    launch: () => {
      const { live, square: s } = state
      if (!s) return
      if (s.busy) {
        link.hold()
        stay()
        set({ square: null })
        return warn(trial ? 'Arrêté.' : 'Arrêté. Éteins et rallume la carte, puis refais $H.')
      }
      const go = square(live, s.unplugged, s.tested)
      if ('why' in go) return
      if (trial) goal = { height: live.carriage, fence: SQUARE.at }
      else if (!link.touch(go.command)) return warn('Pas envoyé : la carte répond mal. Réessaie.')
      set({ square: { ...s, busy: true } })
    },
  }
}
export type Controller = ReturnType<typeof createController>
