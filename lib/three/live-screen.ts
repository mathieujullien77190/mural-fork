import * as THREE from 'three'
import { CSS3DObject, CSS3DRenderer } from 'three/addons/renderers/CSS3DRenderer.js'

interface Options {
  /** Écran allumé, en mm. */
  width: number
  height: number
  /** Hauteur de la page, en points. */
  high: number
  title: string
  /** Charge la page. */
  load: (frame: HTMLIFrameElement) => void
  /** L'écran est sous la souris, et où, en parts depuis le coin en bas à gauche. */
  over: (e: MouseEvent) => THREE.Vector2 | null
}
/** Une vraie page dans l'écran d'un téléphone en 3D : une iframe, posée en 3D derrière la scène. L'écran dessiné est un trou qui la laisse voir ; éteint, il reprend sa matière. Demande `holes` à `createStudio`. */
export const createLiveScreen = (host: HTMLElement, canvas: HTMLCanvasElement, screen: THREE.Mesh, o: Options) => {
  const wide = Math.round((o.high * o.width) / o.height)
  const layer = new CSS3DRenderer()
  layer.domElement.style.position = 'absolute'
  layer.domElement.style.inset = '0'
  const stage = new THREE.Scene()
  const [off, hole] = [screen.material, new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0, transparent: true, blending: THREE.NoBlending, toneMapped: false })]
  let page: { frame: HTMLIFrameElement; object: CSS3DObject } | null = null

  /** Bouton, case ou champ de la page, sous la souris ou le doigt. La vue 3D garde la souris : les navigateurs perdent les clics d'une page inclinée derrière une image. */
  const under = (e: MouseEvent): HTMLElement | null => {
    const at = page && o.over(e)
    const spot = at && page?.frame.contentDocument?.elementFromPoint(at.x * wide, (1 - at.y) * o.high)
    return spot?.closest<HTMLElement>('button, input, label, summary') ?? null
  }
  /** La page, si elle est plus longue que l'écran et sous la souris. */
  const long = (e: MouseEvent): HTMLElement | null => {
    const root = page?.frame.contentDocument?.scrollingElement as HTMLElement | null | undefined
    return root && e.target === canvas && root.scrollHeight > root.clientHeight + 1 && o.over(e) ? root : null
  }
  let press = [0, 0]
  let drag: { root: HTMLElement; y: number; top: number; id: number } | null = null
  // avant la vue 3D, qui sinon zoome ou tourne
  addEventListener('wheel', (e) => {
    const root = long(e)
    if (!root) return
    e.preventDefault()
    e.stopPropagation()
    root.scrollTop += e.deltaY
  }, { capture: true, passive: false })
  addEventListener('pointerdown', (e) => {
    if (e.target !== canvas) return
    press = [e.clientX, e.clientY]
    const root = e.button === 0 ? long(e) : null
    if (!root) return
    drag = { root, y: e.clientY, top: root.scrollTop, id: e.pointerId }
    e.stopPropagation()
  }, { capture: true })
  addEventListener('pointermove', (e) => {
    if (drag?.id === e.pointerId) drag.root.scrollTop = drag.top + drag.y - e.clientY
  })
  for (const end of ['pointerup', 'pointercancel'] as const) addEventListener(end, () => { drag = null })
  canvas.addEventListener('pointermove', (e) => {
    if (page && !e.buttons) canvas.style.cursor = under(e)?.matches(':enabled, label, summary') ? 'pointer' : ''
  })
  canvas.addEventListener('click', (e) => {
    // la vue a tourné, ou la page a glissé : ce n'était pas un appui
    if (Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 4) return
    const target = under(e)
    // le champ touché reçoit aussi le clavier
    target?.focus()
    target?.click()
  })

  return {
    /** Allume l'écran, la page au début ; ou l'éteint. */
    power: (on: boolean) => {
      if (page) stage.remove(page.object)
      page?.frame.remove()
      page = null
      drag = null
      canvas.style.cursor = ''
      screen.material = on ? hole : off
      if (!on) return layer.domElement.remove()
      const frame = document.createElement('iframe')
      frame.title = o.title
      o.load(frame)
      frame.style.cssText = `width:${wide}px;height:${o.high}px;border:0;background:#10161d`
      const object = new CSS3DObject(frame)
      page = { frame, object }
      stage.add(object)
      // dessous : la vue 3D passe devant, et cache le téléphone quand il faut
      host.prepend(layer.domElement)
    },
    window: () => page?.frame.contentWindow ?? null,
    resize: (w: number, h: number) => layer.setSize(w, h),
    render: (camera: THREE.Camera) => {
      if (!page) return
      // enlevé, lui ou ce qui le porte : plus de page
      let shown = true
      for (let p: THREE.Object3D | null = screen; p; p = p.parent) shown &&= p.visible
      page.object.visible = shown
      screen.updateWorldMatrix(true, false)
      screen.matrixWorld.decompose(page.object.position, page.object.quaternion, page.object.scale)
      page.object.scale.multiplyScalar(o.width / wide)
      layer.render(stage, camera)
    },
  }
}
