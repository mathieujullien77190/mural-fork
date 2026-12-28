import { NOTHING, read, type Reading } from './state.ts'

// Lien Wi-Fi avec FluidNC. Lecture seule : la seule chose envoyée est « ? », qui demande la position. Rien ici ne peut faire bouger la machine.

const ASK = '?'
/** Demande la position toutes les 200 ms ; sans réponse depuis 1,5 s, les mesures ne valent plus rien. */
const [EVERY, SILENCE] = [200, 1500]

/** Adresses à essayer : même port que la page de la carte (FluidNC 4), puis le port 81 (versions d'avant). */
export const doors = (address: string): string[] => {
  const host = address.trim().replace(/^\w+:\/\//, '').replace(/\/.*$/, '')
  return /:\d+$/.test(host) ? [`ws://${host}/?independent_session`] : [`ws://${host}/?independent_session`, `ws://${host}:81/`]
}

export const createLink = (hear: (reading: Reading) => void, lose: (ever: boolean) => void) => {
  let socket: WebSocket | null = null
  let timer = 0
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
        if (!next) continue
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
    start: (address: string) => {
      stop()
      list = doors(address)
      turn = 0
      ever = false
      open()
      timer = window.setInterval(beat, EVERY)
    },
    stop,
  }
}
