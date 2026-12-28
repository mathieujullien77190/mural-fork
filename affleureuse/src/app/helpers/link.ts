import { ADVANCE, RISE } from './guide.ts'
import { NOTHING, read, type Reading } from './state.ts'

// Lien Wi-Fi avec FluidNC. Cinq choses seulement partent d'ici : « ? », qui demande la position ; un petit déplacement vers une position
// fixe (`JOG`), qui se termine tout seul même si le Wi-Fi tombe ; l'arrêt de ce déplacement ;
// « la butée est à 0 ici » (`HERE`), sans bouger ; et les deux recherches de zéro (`TOUCH`), courtes, qui s'arrêtent au contact de la plaque.

const ASK = '?'
/** Annule le déplacement en cours : caractère 0x85 de FluidNC, sans effet si rien ne bouge. */
const HALT = '\u0085'
/** Position absolue, un seul axe : reçu deux fois, il ne fait pas deux fois le chemin. */
export const JOG = /^\$J=G53 G21 G90 [XZ]-?\d+\.\d{3} F\d+$/
/** Les deux seules recherches permises : monter jusqu'à la plaque, avancer jusqu'à la tige. Course bornée ; la carte pose le zéro au contact, et ne change rien sans contact. */
export const TOUCH: readonly string[] = [RISE, ADVANCE]
/** Puis revient aux positions absolues. */
const BACK = 'G90'
/** La position actuelle de la butée devient 0 ; la carte s'en souvient, même éteinte. */
const HERE = 'G10 L20 P1 X0\n'
/** Pause : le seul arrêt possible pendant ce mouvement-là. */
const HOLD = '!'
/** Demande la position toutes les 200 ms ; sans réponse depuis 1,5 s, les mesures ne valent plus rien. */
const [EVERY, SILENCE] = [200, 1500]

/** Adresses à essayer : la même que la page, donnée par la carte (FluidNC 4), puis le port 81 (versions d'avant). */
export const doors = (host: string): string[] => [`ws://${host}/?independent_session`, ...(/:\d+$/.test(host) ? [] : [`ws://${host}:81/`])]

export const createLink = (hear: (reading: Reading) => void, lose: (ever: boolean) => void, refuse: (line: string) => void, touched: (ok: boolean) => void) => {
  let socket: WebSocket | null = null
  let timer: ReturnType<typeof setInterval> | undefined
  let list: string[] = []
  let turn = 0
  let heard = 0
  let ever = false
  const drop = () => {
    const s = socket
    socket = null
    if (!s) return
    s.onopen = s.onmessage = s.onclose = s.onerror = null
    s.close()
  }
  const open = () => {
    drop()
    let last: Reading = NOTHING
    let text = ''
    const decoder = new TextDecoder()
    heard = Date.now()
    let s: WebSocket
    try {
      s = new WebSocket(list[turn++ % list.length])
    } catch {
      return
    }
    socket = s
    s.binaryType = 'arraybuffer'
    s.onmessage = ({ data }) => {
      // la carte coupe ses lignes n'importe où : on attend la fin de chacune
      text += typeof data === 'string' ? data : decoder.decode(data as ArrayBuffer, { stream: true })
      const lines = text.split('\n')
      text = (lines.pop() ?? '').slice(-2000)
      for (const line of lines) {
        const next = read(line, last)
        if (!next) {
          if (/^(error|ALARM):/.test(line)) refuse(line.trim())
          const probe = /^\[PRB:[^:]*:([01])/.exec(line)
          if (probe) touched(probe[1] === '1')
          continue
        }
        last = next
        heard = Date.now()
        ever = true
        hear(next)
      }
    }
  }
  const beat = () => {
    if (socket?.readyState === WebSocket.OPEN) socket.send(ASK)
    const quiet = Date.now() - heard
    if (quiet > SILENCE) lose(ever)
    // laisse 4 s à une adresse avant d'essayer la suivante
    if (quiet > 4000 || !socket) {
      // une carte déjà entendue : on garde la même porte
      if (ever) turn = Math.max(0, turn - 1)
      if (quiet > 12000) ever = false
      open()
    }
  }
  const stop = () => {
    clearInterval(timer)
    drop()
  }
  return {
    /** Faux : pas envoyé, la carte ne répond plus assez vite. */
    jog: (command: string): boolean => {
      if (!JOG.test(command)) throw new Error(`refusé : ${command}`)
      if (socket?.readyState !== WebSocket.OPEN || Date.now() - heard > 700) return false
      socket.send(`${command}\n`)
      return true
    },
    /** Faux : pas envoyé. */
    touch: (command: string): boolean => {
      if (!TOUCH.includes(command)) throw new Error(`refusé : ${command}`)
      if (socket?.readyState !== WebSocket.OPEN || Date.now() - heard > 700) return false
      socket.send(`${command}\n${BACK}\n`)
      return true
    },
    /** Faux : pas envoyé. */
    here: (): boolean => {
      if (socket?.readyState !== WebSocket.OPEN || Date.now() - heard > 700) return false
      socket.send(HERE)
      return true
    },
    hold: () => {
      if (socket?.readyState === WebSocket.OPEN) socket.send(HOLD)
    },
    halt: () => {
      if (socket?.readyState === WebSocket.OPEN) socket.send(HALT)
    },
    start: (host: string) => {
      stop()
      list = doors(host)
      turn = 0
      ever = false
      open()
      timer = setInterval(beat, EVERY)
    },
    stop,
  }
}
