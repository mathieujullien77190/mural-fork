import * as THREE from 'three'
import { CSS3DObject, CSS3DRenderer } from 'three/addons/renderers/CSS3DRenderer.js'
import type { State } from './app/types.ts'

// Téléphone de la vue 3D : la vraie page de l'application, dans une iframe, posée en 3D derrière la scène. L'écran dessiné est un trou qui la laisse voir.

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
  const wide = Math.round((HIGH * size.width) / size.height)
  const layer = new CSS3DRenderer()
  layer.domElement.style.position = 'absolute'
  layer.domElement.style.inset = '0'
  const stage = new THREE.Scene()
  const [off, hole] = [screen.material, new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0, transparent: true, blending: THREE.NoBlending, toneMapped: false })]
  let listener: Listener | null = null
  let page: { frame: HTMLIFrameElement; object: CSS3DObject } | null = null

  addEventListener('message', (e) => {
    if (!page || e.source !== page.frame.contentWindow || e.origin !== location.origin) return
    if (typeof e.data?.order === 'string') listener?.onOrder(e.data.order)
    else if (e.data?.news) listener?.onNews(e.data.news as News)
  })
  /** Bouton, case ou champ de l'application, sous la souris ou le doigt. La vue 3D garde la souris : les navigateurs perdent les clics d'une page inclinée derrière une image. */
  const under = (e: MouseEvent): HTMLElement | null => {
    const at = page && over(e)
    const spot = at && page?.frame.contentDocument?.elementFromPoint(at.x * wide, (1 - at.y) * HIGH)
    return spot?.closest<HTMLElement>('button, input, label') ?? null
  }
  let press = [0, 0]
  canvas.addEventListener('pointerdown', (e) => {
    press = [e.clientX, e.clientY]
  })
  canvas.addEventListener('pointermove', (e) => {
    if (page && !e.buttons) canvas.style.cursor = under(e)?.matches(':enabled, label') ? 'pointer' : ''
  })
  canvas.addEventListener('click', (e) => {
    // la vue a tourné : ce n'était pas un appui
    if (Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 4) return
    const target = under(e)
    // le champ touché reçoit aussi le clavier
    target?.focus()
    target?.click()
  })

  return {
    /** Allume l'écran, avec l'application au début ; ou l'éteint. */
    power: (next: Listener | null) => {
      listener = next
      if (page) stage.remove(page.object)
      page?.frame.remove()
      page = null
      canvas.style.cursor = ''
      screen.material = next ? hole : off
      if (!next) return layer.domElement.remove()
      const frame = document.createElement('iframe')
      frame.title = 'Application du téléphone'
      frame.src = 'app/index.html'
      frame.style.cssText = `width:${wide}px;height:${HIGH}px;border:0;background:#10161d`
      const object = new CSS3DObject(frame)
      page = { frame, object }
      stage.add(object)
      // dessous : la vue 3D passe devant, et cache le téléphone quand il faut
      host.prepend(layer.domElement)
    },
    /** Ce que la carte répond. */
    say: (line: string) => page?.frame.contentWindow?.postMessage({ line }, location.origin),
    resize: (w: number, h: number) => layer.setSize(w, h),
    render: (camera: THREE.Camera) => {
      if (!page) return
      screen.updateWorldMatrix(true, false)
      screen.matrixWorld.decompose(page.object.position, page.object.quaternion, page.object.scale)
      page.object.scale.multiplyScalar(size.width / wide)
      layer.render(stage, camera)
    },
  }
}
