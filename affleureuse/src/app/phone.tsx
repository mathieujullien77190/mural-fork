import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import Guide from './components/Guide/index.ts'
import type { GuideProps } from './components/Guide/types.ts'
import Screen from './components/Screen/index.ts'
import { PHONE_HEIGHT } from './constants.ts'
import type { Live } from './helpers/state.ts'
import screen from './styles/app.css?inline'
import card from './styles/guide.css?inline'
import type { Act } from './types.ts'

// Le téléphone de la vue 3D montre la vraie application : React la dessine hors de l'écran, puis elle est copiée en image sur `paper`.

const style = `${screen}\n${card}`
/** Le guide y est grossi : sa fiche est faite pour un vrai téléphone, plus petit en points. */
const ZOOM = 1.3
export type Steer = Omit<GuideProps, 'live' | 'guide'>

/** `aspect` : largeur sur hauteur ; `scale` : finesse de l'image. `drawn` : l'image a changé. */
export const createPhone = (aspect: number, scale: number, onAct: (act: Act) => void, steer: Steer, drawn: () => void) => {
  const [width, height] = [Math.round(PHONE_HEIGHT * aspect), PHONE_HEIGHT]
  const paper = document.createElement('canvas')
  ;[paper.width, paper.height] = [Math.round(width * scale), Math.round(height * scale)]
  const pen = paper.getContext('2d')
  if (!pen) throw new Error('canevas 2D indisponible')

  const host = document.createElement('div')
  host.setAttribute('aria-hidden', 'true')
  host.style.cssText = `position:fixed;left:-9999px;top:0;visibility:hidden;width:${width}px;height:${height}px`
  // à part du reste de la page : ni son style ici, ni celui-ci là-bas
  const shadow = host.attachShadow({ mode: 'open' })
  const sheet = document.createElement('style')
  sheet.textContent = `${style}\n.box { width: ${width}px; height: ${height}px; --u: 1px; }\n.card { box-sizing: border-box; width: ${width / ZOOM}px; height: ${height / ZOOM}px; padding: 12px 18px; overflow: hidden; background: #10161d; color: #e8eef4; font: 18px system-ui, Roboto, sans-serif; transform: scale(${ZOOM}); transform-origin: 0 0; }`
  const box = document.createElement('div')
  box.className = 'box'
  shadow.append(sheet, box)
  document.body.append(host)
  const root = createRoot(box)

  let [busy, late] = [false, false]
  /** Copie l'application en image ; pendant une copie, seule la dernière demande compte. */
  const copy = async (): Promise<void> => {
    if (busy) {
      late = true
      return
    }
    busy = true
    const page = new XMLSerializer().serializeToString(box)
    const image = new Image()
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${paper.width}" height="${paper.height}" viewBox="0 0 ${width} ${height}"><foreignObject width="${width}" height="${height}"><div xmlns="http://www.w3.org/1999/xhtml"><style>${sheet.textContent}</style>${page}</div></foreignObject></svg>`)}`
    try {
      await image.decode()
      pen.drawImage(image, 0, 0, paper.width, paper.height)
      drawn()
    } catch (err) {
      console.error('téléphone : image refusée', err)
    }
    busy = false
    if (late) {
      late = false
      void copy()
    }
  }
  // un bouton peut aussi changer tout seul
  new MutationObserver(() => void copy()).observe(box, { subtree: true, childList: true, attributes: true, characterData: true })
  return {
    paper,
    /** `guide` : le guide des zéros est ouvert, par-dessus l'écran. */
    set: (live: Live, guide: GuideProps['guide'] | null = null) => {
      flushSync(() => root.render(guide ? <div className="card"><Guide live={live} guide={guide} {...steer} /></div> : <Screen live={live} onAct={onAct} />))
    },
    /** Appuie sur le bouton sous le doigt, en parts de l'écran depuis le coin en haut à gauche. */
    press: (u: number, v: number) => {
      const from = box.getBoundingClientRect()
      const [x, y] = [from.left + u * width, from.top + v * height]
      const under = [...box.querySelectorAll('button')].find((b) => {
        const r = b.getBoundingClientRect()
        return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom
      })
      under?.click()
    },
  }
}
