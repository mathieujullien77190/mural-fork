import type * as THREE from 'three'
import { createLiveScreen } from '#lib/three'
import type { State } from './app/types.ts'

// Téléphone de la vue 3D : la vraie page de l'application, dans une iframe, posée en 3D derrière la scène par `createLiveScreen`. Ici, ce qu'elle et la carte simulée se disent.

/** Taille de la page, en points : `app.css` compte l'écran en 485 de haut. */
const HIGH = 485
export type News = Pick<State, 'guide'> & { ready: boolean }
type Listener = {
  /** Un ordre pour la carte. */
  onOrder: (order: string) => void
  onNews: (news: News) => void
}
/** `size` : écran allumé, en mm ; `over` : l'écran est sous la souris, et où, en parts depuis le coin en bas à gauche. */
export const createPhone = (host: HTMLElement, canvas: HTMLCanvasElement, screen: THREE.Mesh, size: { width: number; height: number }, over: (e: MouseEvent) => THREE.Vector2 | null) => {
  const live = createLiveScreen(host, canvas, screen, { ...size, high: HIGH, title: 'Application du téléphone', load: (frame) => { frame.src = 'app/index.html' }, over })
  let listener: Listener | null = null
  addEventListener('message', (e) => {
    const page = live.window()
    if (!page || e.source !== page || e.origin !== location.origin) return
    if (typeof e.data?.order === 'string') listener?.onOrder(e.data.order)
    else if (e.data?.news) listener?.onNews(e.data.news as News)
  })
  return {
    /** Allume l'écran, avec l'application au début ; ou l'éteint. */
    power: (next: Listener | null) => {
      listener = next
      live.power(next !== null)
    },
    /** Ce que la carte répond. */
    say: (line: string) => live.window()?.postMessage({ line }, location.origin),
    resize: live.resize,
    render: live.render,
  }
}
