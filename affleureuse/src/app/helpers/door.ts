// Par où l'application parle à la carte : le Wi-Fi, ou la page qui la contient. Le reste de l'application ne sait pas laquelle.

/** Ce que `link.ts` utilise d'une liaison. */
export type Wire = { readyState: number; send: (text: string) => void; close: () => void; onmessage: ((e: { data: unknown }) => void) | null }
export type Door = {
  /** Adresses à essayer, l'une après l'autre. */
  urls: string[]
  open: (url: string) => Wire
  /** Rien n'est gardé d'une fois sur l'autre : la carte simulée repart toujours pareille. */
  forget: boolean
}
export const OPEN = 1

/** Adresses de la vraie carte : la même que la page, qu'elle donne elle-même (FluidNC 4), puis le port 81 (versions d'avant). */
export const doors = (host: string): string[] => [`ws://${host}/?independent_session`, ...(/:\d+$/.test(host) ? [] : [`ws://${host}:81/`])]
export const wifi = (host: string): Door => ({
  urls: doors(host),
  forget: false,
  open: (url) => {
    const socket = new WebSocket(url)
    socket.binaryType = 'arraybuffer'
    return socket as Wire
  },
})

/** Page Simulation : l'application est dans une iframe, et la carte simulée dans la page autour. */
export const around = (): Door => ({
  urls: ['simulation'],
  forget: true,
  open: () => {
    const hear = (e: MessageEvent) => {
      if (e.source === window.parent && e.origin === location.origin && typeof e.data?.line === 'string') wire.onmessage?.({ data: e.data.line })
    }
    const wire: Wire = {
      readyState: OPEN,
      send: (order) => window.parent.postMessage({ order }, location.origin),
      close: () => removeEventListener('message', hear),
      onmessage: null,
    }
    addEventListener('message', hear)
    return wire
  },
})
