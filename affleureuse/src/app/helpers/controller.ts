import { AWAKE, FRAME, LONG, TOOLS, USUAL, WARN } from '../constants.ts'
import type { Act, State, Tool } from '../types.ts'
import { createLink } from './link.ts'
import { save, saved } from './memory.ts'
import { LIFT } from '../../calc/layout.ts'
import { ADVANCE, blocked, current, FIND, type Guide, type Kind, leave, lower, type Move, place, RISE, rise, STEPS, there } from './guide.ts'
import { arrived, FEED, free, HELD, type Leg, limit, type Limits, type Live, moving, NOTHING, nudge, type Reading, START, toLive, trip, type Way, wrong } from './state.ts'

// L'état de l'application et ce que font ses boutons, sans rien dessiner. React l'écoute par `subscribe` et `read`.

/** `host` : adresse de la carte ; null : essai, une fausse machine suit les boutons. */
export const createController = (host: string | null) => {
  const trial = host === null
  let reading: Reading = NOTHING
  /** Décalage de hauteur au moment où la fraise a changé (NaN : pas encore reçu) : tant qu'il n'a pas bougé, le zéro n'est pas refait. */
  let zeroAt: number | null = saved('zero') === '' ? null : Number(saved('zero'))
  const first = TOOLS.find((t) => t.label === saved('fraise')) ?? TOOLS.find((t) => t.diameter === USUAL) ?? TOOLS[0]
  const kept: Limits = { high: limit(saved('sortie')), low: limit(saved('rentree')) }
  let state: State = { live: { ...START, bit: first.diameter, limits: wrong(kept) ? START.limits : kept }, tool: first, zeroed: zeroAt === null, guide: null }
  /** Essai : où va la fausse machine. */
  let goal = { height: START.carriage, fence: START.fence }
  const listeners = new Set<() => void>()
  const set = (next: Partial<State>) => {
    state = { ...state, ...next }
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
  // ---- guide des zéros ----
  /** Trajets en cours, puis la suite ; `touch` : recherche en cours, `ok` null tant que la carte n'a rien dit. */
  let moves: Move[] = []
  let after: (() => void) | null = null
  let touch: { ok: boolean | null } | null = null
  /** Chariot quand la tige ou la fraise a touché la plaque. */
  let contact: number | null = null
  const lead = (next: Partial<Guide>) => state.guide && set({ guide: { ...state.guide, ...next } })
  /** `ok` : la hauteur affichée est celle de la fraise choisie. */
  const mark = (ok: boolean) => {
    remember(ok ? null : (reading.wco?.[2] ?? NaN))
    set({ zeroed: ok, live: { ...state.live, stale: !ok } })
  }
  const settle = () => {
    ;[moves, after, touch] = [[], null, null]
  }
  /** La machine s'arrête là ; l'étape peut se refaire. */
  const fail = (why: string) => {
    settle()
    lead({ busy: false })
    warn(why, LONG)
  }
  const quit = (why = '') => {
    settle()
    // la tige n'est pas la fraise : sa hauteur ne vaut rien pour la suite
    if (state.guide?.kind === 'butee' && contact !== null) mark(false)
    contact = null
    set({ guide: null })
    if (why) warn(why, LONG)
  }
  const send = () => {
    const [m] = moves
    if (trial) goal = { ...goal, [m.axis]: m.axis === 'fence' ? m.to - state.live.shift : m.to }
    else if (!link.jog(m.command)) fail('Pas envoyé : la carte répond mal. Réessaie.')
  }
  const travel = (list: Move[], then: () => void) => {
    ;[moves, after] = [list, then]
    lead({ busy: true })
    if (moves.length) send()
  }
  const seek = (command: string, then: () => void) => {
    // la pince a pu toucher la plaque en route : la carte se mettrait en alarme
    if (state.live.probe) return fail('La pince touche déjà la plaque : écarte-la, puis recommence.')
    ;[touch, after] = [{ ok: null }, then]
    if (trial) {
      goal = command === RISE ? { ...goal, height: 0 } : { ...goal, fence: FIND.at }
      touch = { ok: true }
    } else if (!link.touch(command)) fail('Pas envoyé : la carte répond mal. Réessaie.')
  }
  const forward = () => state.guide && lead({ step: state.guide.step + 1, busy: false })
  /** À chaque message de la carte : le bout suivant ne part que si le précédent est arrivé. */
  const proceed = () => {
    const { live, guide } = state
    if (!guide) return
    if (guide.step > 0 && !live.known) return quit('Position perdue. Refais $H, puis recommence.')
    if (!guide.busy) {
      if (current(guide)?.task === 'contact' && live.probe) forward()
      return
    }
    if (live.mode !== 'Idle') return
    if (touch) {
      if (touch.ok === null) return
      const { ok } = touch
      touch = null
      if (!ok) {
        // butée ratée : on reprend du début, car le protecteur est serré
        if (current(guide)?.task === 'avance') return travel(leave(), () => quit('Pas de contact : la butée n’a pas changé. Desserre le protecteur, puis recommence du début.'))
        // redescend avant qu'on y touche : la fraise a pu soulever le protecteur
        return travel(place(), () => {
          lead({ step: STEPS[guide.kind ?? 'hauteur'].findIndex((s) => s.task === 'contact'), busy: false })
          warn('Pas de contact : le zéro n’a pas changé. Regarde les deux pinces.', LONG)
        })
      }
    } else if (moves.length) {
      if (!there(live, moves[0])) return
      moves = moves.slice(1)
      if (moves.length) return send()
    }
    const then = after
    after = null
    then?.()
  }
  const launch = (guide: Guide & { kind: Kind }) => {
    const task = current(guide)?.task
    if (task === 'place') return travel(place(), forward)
    if (task === 'monte') return travel(place(), () => seek(RISE, () => {
      contact = state.live.carriage
      if (guide.kind === 'hauteur') mark(true)
      travel(lower(guide.kind, contact), forward)
    }))
    if (task === 'avance' && contact !== null) travel(rise(contact), () => seek(ADVANCE, () => travel(leave(), forward)))
  }

  /** Messages de suite où une molette est serrée : un seul peut être un parasite. */
  let gripped = 0
  /** Molette serrée pendant que la butée bouge : les moteurs forceraient. */
  const grip = (before: number) => {
    const { live } = state
    gripped = live.held ? gripped + 1 : 0
    if (gripped < 2 || touch || live.mode !== 'Jog' || Math.abs(live.fence + live.shift - before) < 0.005) return
    link.halt()
    legs = []
    if (state.guide?.busy) fail(HELD)
    else warn(HELD, LONG)
  }

  const link = createLink(
    (r) => {
      const before = state.live.fence + state.live.shift
      reading = r
      const z = r.wco?.[2]
      if (zeroAt !== null && z !== undefined && !(Math.abs(z - zeroAt) <= 0.004)) remember(Number.isNaN(zeroAt) ? z : null)
      // avec la tige, un nouveau zéro n'est pas celui de la fraise
      if (state.guide?.kind === 'butee' && contact !== null) zeroAt = z ?? NaN
      set({ live: toLive(r, 'direct', state.tool.diameter, zeroAt !== null, state.live), zeroed: zeroAt === null })
      grip(before)
      follow()
      proceed()
    },
    (ever) => {
      legs = []
      if (state.guide?.step) quit(ever ? 'Carte perdue. Refais $H, puis recommence.' : '')
      const to = ever ? 'perdu' : 'recherche'
      if (state.live.link !== to) show({ link: to, known: false, probe: false, held: false, ready: false })
    },
    (line) => {
      legs = []
      const why = /^ALARM/.test(line) ? 'La carte s’est mise en alarme. Refais $H.' : `La carte a refusé (${line}).`
      if (state.guide?.busy) fail(why)
      else warn(why)
    },
    (ok) => {
      if (touch) touch.ok = ok
    },
  )

  let wait = 0
  /** Essai : la fausse machine va où on l'envoie, à la vitesse de la vraie. */
  const play = (seconds: number) => {
    const { live } = state
    const go = (a: number, b: number, feed: number) => a + Math.min(Math.abs(b - a), (feed / 60) * seconds) * Math.sign(b - a)
    const [height, fence] = [go(live.carriage, goal.height, FEED.Z), go(live.fence, goal.fence, FEED.X)]
    const mode = height !== goal.height || fence !== goal.fence ? 'Jog' : 'Idle'
    // rien de vrai à toucher : l'essai voit le contact tout seul
    if (state.guide && !state.guide.busy && current(state.guide)?.task === 'contact') wait += seconds
    else wait = 0
    if (wait > 2) forward()
    if (live.link === 'essai' && !state.guide?.busy && height === live.carriage && fence === live.fence && mode === live.mode) return
    show({ link: 'essai', known: true, mode, tip: height, carriage: height, fence })
    follow()
    proceed()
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
    /** Téléphone rangé : personne ne regarde plus. Une recherche en cours se termine seule, sa course est bornée. */
    lock: () => {
      unlock(false)
      if (!state.guide?.busy || touch) return
      link.halt()
      stay()
      fail('Arrêté : le téléphone a été mis en veille.')
    },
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
        else if (live.ready && !live.held) warn('La butée n’est pas bloquée : serre ses deux molettes avant de couper.')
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
    // ---- guide des zéros ----
    openGuide: () => {
      unlock(false)
      show({ say: '' })
      contact = null
      set({ guide: { kind: null, step: 0, busy: false } })
    },
    closeGuide: () => {
      if (!state.guide?.busy) quit()
    },
    pickGuide: (kind: Kind) => lead({ kind }),
    nextStep: () => {
      const { live, guide } = state
      if (!guide?.kind || guide.busy) return
      const task = current(guide)?.task
      if (task === 'fin') return quit(guide.kind === 'butee' ? 'Butée réglée. Monte ta fraise, puis refais la hauteur.' : 'Hauteur réglée.')
      if (task === 'contact' || blocked(live, guide)) return
      show({ say: '' })
      if (task === 'suite') return forward()
      launch({ ...guide, kind: guide.kind })
    },
    stopGuide: () => {
      if (!state.guide?.busy) return
      stay()
      if (touch) {
        link.hold()
        return quit(trial ? 'Arrêté.' : 'Arrêté. Éteins et rallume la carte, puis refais $H.')
      }
      link.halt()
      fail('Arrêté. Touche le bouton pour reprendre cette étape.')
    },
  }
}
export type Controller = ReturnType<typeof createController>
