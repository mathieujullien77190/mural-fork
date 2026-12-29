import { FIND } from './app/helpers/guide.ts'
import { type Pose, SHOWN } from './calc/moves.ts'

// Carte simulée : reçoit et répond les mêmes lignes que FluidNC. L'application ne voit pas la différence avec la vraie.
// Sert à la page Simulation, où elle fait bouger la machine 3D, à `app/fake-board.mjs` et aux contrôles.

/** Un bout de trajet : axe (0 : butée, 2 : hauteur), arrivée en position de la machine, vitesse en mm/s. */
type Leg = { axis: 0 | 2; to: number; speed: number; done?: () => void }
type Options = {
  /** Plus vite que la vraie. */
  pace?: number
  /** Décalage des zéros au départ. */
  wco?: [number, number, number]
  /** Où le contact se fait, en position de la machine : la plaque au-dessus de la fraise, la tige devant la butée. */
  walls?: { plate: number; pin: number }
  /** Tout ordre reçu, sauf « ? » ; `odd` : un ordre que l'application ne devrait pas envoyer. */
  log?: (text: string, odd: boolean) => void
}
const MOVE = /^\$J=G53 G21 G90 ([XZ])(-?[\d.]+) F(\d+)\n$/
const SEEK = /^G38\.3 G21 G91 ([XZ])(-?[\d.]+) F(\d+) P([\d.]+)\nG90\n$/

/** `talk` : ce que la carte répond. */
export const createBoard = (start: Pose, talk: (text: string) => void, { pace = 1, wco = [0, 0, 0], walls = { plate: 0, pin: FIND.at }, log }: Options = {}) => {
  const at: [number, number, number] = [start.fence, 0, start.height]
  const zero: [number, number, number] = [...wco]
  let mode = 'Idle'
  let legs: Leg[] = []
  let count = 0
  const pins = new Set<string>()
  const places = (list: number[]) => list.map((v) => v.toFixed(3)).join(',')
  /** Comme la vraie : le décalage des zéros ne vient que de temps en temps. */
  const report = () => {
    const on = [...pins].join('')
    talk(`<${mode}|MPos:${places(at)}|FS:0,0${on && `|Pn:${on}`}${count++ % 10 === 0 ? `|WCO:${places(zero)}` : '|Ov:100,100,100'}>\r\n`)
  }
  const go = (next: string, list: Leg[]) => {
    ;[mode, legs] = [next, list]
  }
  return {
    pose: (): Pose => ({ height: at[2], fence: at[0] }),
    mode: () => mode,
    /** Où finira la machine. */
    goal: (): Pose => legs.reduce((p, l) => ({ ...p, [l.axis === 0 ? 'fence' : 'height']: l.to }), { height: at[2], fence: at[0] }),
    /** Une trame reçue de l'application. */
    hear: (text: string) => {
      if (text === '?') return report()
      const move = MOVE.exec(text)
      const seek = SEEK.exec(text)
      log?.(`${text.trim().replace('\n', ' ; ')} (${mode})`, !move && !seek && text !== '\u0085' && text !== '!')
      if (text === '\u0085') return mode === 'Jog' ? go('Idle', []) : undefined
      if (text === '!') {
        if (mode === 'Jog' || mode === 'Run') mode = 'Hold'
        return
      }
      if ((!move && !seek) || mode !== 'Idle') return talk(`error:${move || seek ? 9 : 20}\r\n`)
      if (move) {
        go('Jog', [{ axis: move[1] === 'X' ? 0 : 2, to: Number(move[2]), speed: (Number(move[3]) / 60) * pace }])
        return talk('ok\r\n')
      }
      if (!seek) return
      const axis = seek[1] === 'X' ? 0 : 2
      const [to, wall] = [at[axis] + Number(seek[2]), axis === 0 ? walls.pin : walls.plate]
      const hit = (to - wall) * Math.sign(Number(seek[2])) >= 0
      go('Run', [{ axis, to: hit ? wall : to, speed: (Number(seek[3]) / 60) * pace, done: () => {
        // au contact, et là seulement, le zéro est refait
        if (hit) [zero[axis], count] = [at[axis] - Number(seek[4]), 0]
        talk(`[PRB:${places(at)}:${hit ? 1 : 0}]\r\n`)
      } }])
    },
    /** Avance de `seconds` ; vrai si quelque chose a bougé. */
    play: (seconds: number): boolean => {
      const [leg] = legs
      if (!leg || mode === 'Hold') return false
      const left = leg.to - at[leg.axis]
      const by = Math.min(Math.abs(left), leg.speed * seconds)
      at[leg.axis] += Math.sign(left) * by
      if (Math.abs(left) - by > 1e-6) return true
      at[leg.axis] = leg.to
      legs = legs.slice(1)
      if (!legs.length) mode = 'Idle'
      leg.done?.()
      return true
    },
    /** Boutons de la page Simulation : mène la machine par ces positions, un axe à la fois. */
    drive: (path: Pose[]) => {
      const list: Leg[] = []
      let from: Pose = { height: at[2], fence: at[0] }
      for (const p of path) {
        if (p.height !== from.height) list.push({ axis: 2, to: p.height, speed: SHOWN.height })
        if (p.fence !== from.fence) list.push({ axis: 0, to: p.fence, speed: SHOWN.fence })
        from = p
      }
      if (list.length) go('Jog', list)
    },
    stop: () => go('Idle', []),
    /** Contacts : `P` la plaque de zéro, `0` les molettes de la butée. */
    touch: (pin: 'P' | '0', on: boolean) => {
      if (on) pins.add(pin)
      else pins.delete(pin)
    },
  }
}
export type Board = ReturnType<typeof createBoard>
