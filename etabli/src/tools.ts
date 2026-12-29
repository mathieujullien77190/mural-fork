import * as THREE from 'three'
import { canvasTexture } from '#lib/three'
import type { Tool } from './calc/tools.ts'
import { box, paint } from './shapes.ts'

const INK = '#14202c'
type Pen = CanvasRenderingContext2D
const fill = (c: Pen, color: string, ...points: [number, number][]) => {
  c.beginPath()
  points.forEach(([x, y]) => c.lineTo(x, y))
  c.closePath()
  c.fillStyle = color
  c.fill()
  c.stroke()
}
const curve = (c: Pen, color: string, path: string) => {
  const p = new Path2D(path)
  c.fillStyle = color
  c.fill(p)
  c.stroke(p)
}
const cord = (c: Pen, path: string) => {
  c.save()
  c.lineWidth = 4
  c.stroke(new Path2D(path))
  c.restore()
}
/** Dessins faits ici, dans un carré de 100, y vers le bas ; l'utilisateur les préfère aux photos. */
const PICTURES: Record<Tool['picture'], (c: Pen) => void> = {
  delta: (c) => {
    cord(c, 'M86 26 C94 24 95 14 99 10')
    fill(c, '#26282b', [62, 44], [88, 40], [90, 58], [68, 64])
    curve(c, '#1f6a4d', 'M12 76 C8 40 22 24 42 22 L82 16 Q90 17 90 26 L88 40 L52 50 Q38 54 34 76 Z')
    fill(c, '#26282b', [38, 28], [54, 25], [54, 30], [38, 33])
    fill(c, '#b4b9bd', [10, 76], [36, 76], [36, 81], [10, 81])
    fill(c, '#26282b', [2, 90], [8, 81], [38, 81], [44, 90])
  },
  ronde: (c) => {
    cord(c, 'M54 14 C74 10 84 14 98 8')
    curve(c, '#26282b', 'M58 48 L90 40 Q98 48 94 66 L62 70 Z')
    curve(c, '#f2b705', 'M6 78 L10 56 L48 52 L60 48 L62 68 L52 78 Z')
    curve(c, '#26282b', 'M10 58 Q18 48 18 32 L44 32 Q44 46 50 54 Z')
    curve(c, '#26282b', 'M6 20 Q8 10 22 9 L50 12 Q58 14 57 26 L54 33 L12 34 Q5 30 6 20 Z')
    fill(c, '#f2b705', [30, 22], [55, 18], [54, 28], [30, 31])
    fill(c, '#3a3d41', [4, 78], [54, 78], [54, 87], [4, 87])
  },
  agrafeuse: (c) => {
    cord(c, 'M84 88 C90 96 94 90 99 96')
    curve(c, '#1f55a5', 'M6 20 L72 14 Q88 16 88 30 L92 84 Q84 92 74 86 L66 46 L30 48 L28 64 L8 64 Z')
    fill(c, '#26282b', [6, 64], [30, 64], [30, 74], [6, 74])
    curve(c, '#c0392b', 'M52 47 Q48 58 56 66 L62 64 L61 47 Z')
    fill(c, '#26282b', [30, 24], [66, 21], [66, 30], [30, 33])
  },
  sabre: (c) => {
    cord(c, 'M92 60 C98 64 95 74 99 80')
    // la lame, le nez, le corps, puis la poignée fermée
    fill(c, '#b4b9bd', [1, 47], [28, 44], [28, 51], [4, 52])
    fill(c, '#3a3d41', [22, 36], [27, 36], [27, 60], [22, 60])
    curve(c, '#26282b', 'M27 41 L48 36 L48 58 L27 54 Z')
    curve(c, '#e8641b', 'M46 34 L72 31 Q92 32 95 46 L94 62 Q90 72 78 70 L70 60 L46 60 Z')
    curve(c, '#f7f6f2', 'M74 42 Q86 40 88 48 L87 58 Q82 64 77 58 Z')
    fill(c, '#26282b', [50, 42], [68, 40], [68, 48], [50, 49])
  },
  manuelle: (c) => {
    // le levier, au-dessus, puis le corps et son nez
    curve(c, '#26282b', 'M30 34 L84 12 Q94 10 95 18 Q95 24 88 26 L40 46 Z')
    curve(c, '#b4b9bd', 'M8 40 Q8 32 18 32 L38 34 L46 52 L90 56 Q96 58 95 66 L93 74 L30 74 L28 84 L8 84 Z')
    fill(c, '#26282b', [52, 60], [86, 62], [85, 68], [52, 67])
    fill(c, '#1f55a5', [12, 42], [30, 42], [34, 56], [12, 56])
  },
}

/** Une boîte d'outil toute simple, son nom et son dessin devant, à la demande de l'utilisateur. Origine : son coin, à gauche, en bas, derrière. */
export const createToolBox = ({ name, text, color, picture, size: [w, h, d] }: Tool): THREE.Group => {
  const [wide, high] = [w - 12, h - 12]
  const [W, H] = [512, Math.round((512 * high) / wide)]
  const map = canvasTexture(W, H, (c) => {
    c.fillStyle = '#f7f6f2'
    c.fillRect(0, 0, W, H)
    // boîte plate : le dessin à gauche ; sinon, au-dessus du nom
    const flat = H < 260
    const size = flat ? H - 24 : H * 0.56
    c.save()
    c.translate(flat ? 14 : (W - size) / 2, 12)
    c.scale(size / 100, size / 100)
    c.strokeStyle = INK
    c.lineWidth = 1.6
    c.lineJoin = c.lineCap = 'round'
    PICTURES[picture](c)
    c.restore()
    const [left, top] = flat ? [size + 24, 0] : [0, size + 12]
    c.fillStyle = INK
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    const line = (words: string, weight: number, at: number, share: number) => {
      const [room, tall] = [W - left - 24, (H - top) * share]
      c.font = `${weight} ${tall}px system-ui, sans-serif`
      c.font = `${weight} ${Math.floor(tall * Math.min(1, room / c.measureText(words).width))}px system-ui, sans-serif`
      c.fillText(words, (left + W) / 2, top + (H - top) * at)
    }
    line(name, 700, 0.36, 0.4)
    line(text, 500, 0.74, 0.26)
  })
  const label = new THREE.Mesh(new THREE.PlaneGeometry(wide, high), new THREE.MeshStandardMaterial({ map, roughness: 0.9 }))
  label.position.set(w / 2, h / 2, d + 0.3)
  return new THREE.Group().add(box(paint(color, 0.6), [0, 0, 0], [w, h, d]), label)
}
