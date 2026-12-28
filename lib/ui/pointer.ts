export interface PartEvents<H> {
  /** L'étiquette qui suit la souris. */
  tip: HTMLElement
  pick: (e: PointerEvent) => H | null
  name: (hit: H) => string
  /** Clic sans glisser : 0 gauche, 2 droit. */
  onClick: (hit: H, button: number) => void
}

/** Survol et clic des pièces d'une vue 3D ; tourner la vue ne compte pas comme un clic. */
export const onParts = <H>(canvas: HTMLElement, o: PartEvents<H>): void => {
  let waiting = false
  let down = [0, 0]
  canvas.addEventListener('pointermove', (e) => {
    if (e.buttons || waiting) return
    waiting = true
    requestAnimationFrame(() => {
      waiting = false
      const hit = o.pick(e)
      o.tip.hidden = !hit
      if (!hit) return
      o.tip.textContent = o.name(hit)
      o.tip.style.left = `${e.clientX + 14}px`
      o.tip.style.top = `${e.clientY + 14}px`
    })
  })
  canvas.addEventListener('pointerleave', () => {
    o.tip.hidden = true
  })
  canvas.addEventListener('pointerdown', (e) => {
    down = [e.clientX, e.clientY]
    o.tip.hidden = true
  })
  canvas.addEventListener('pointerup', (e) => {
    if (e.button === 1 || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > (e.pointerType === 'touch' ? 12 : 4)) return
    const hit = o.pick(e)
    if (hit) o.onClick(hit, e.button)
  })
}
