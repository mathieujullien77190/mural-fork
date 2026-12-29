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
  affleureuse: (c) => {
    cord(c, 'M50 8 C54 0 70 4 80 0')
    // le corps, le collet et la fraise, puis la semelle sur ses deux joues
    curve(c, '#1f6a4d', 'M34 14 Q34 7 42 7 L58 7 Q66 7 66 14 L66 52 L34 52 Z')
    fill(c, '#26282b', [34, 20], [66, 20], [66, 28], [34, 28])
    fill(c, '#c0392b', [46, 32], [54, 32], [54, 42], [46, 42])
    fill(c, '#b4b9bd', [30, 52], [70, 52], [70, 64], [30, 64])
    fill(c, '#26282b', [70, 55], [80, 55], [80, 61], [70, 61])
    fill(c, '#3a3d41', [26, 64], [34, 64], [34, 86], [26, 86])
    fill(c, '#3a3d41', [66, 64], [74, 64], [74, 86], [66, 86])
    fill(c, '#b4b9bd', [46, 64], [54, 64], [54, 82], [46, 82])
    fill(c, '#26282b', [16, 86], [84, 86], [84, 93], [16, 93])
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
  visseuse: (c) => {
    // l'embout, le mandrin et la bague, le corps, la poignée, puis la batterie
    fill(c, '#b4b9bd', [2, 26], [14, 26], [14, 30], [2, 30])
    fill(c, '#26282b', [14, 18], [24, 16], [24, 40], [14, 38])
    fill(c, '#b4b9bd', [24, 14], [42, 14], [42, 42], [24, 42])
    curve(c, '#e8781b', 'M42 12 L80 14 Q92 16 92 28 Q92 42 80 44 L42 44 Z')
    fill(c, '#26282b', [54, 20], [76, 21], [76, 32], [54, 31])
    curve(c, '#26282b', 'M50 44 L78 44 Q70 60 74 80 L50 80 Q54 62 50 44 Z')
    curve(c, '#e8781b', 'M44 44 L54 44 L58 62 L50 60 Z')
    fill(c, '#3a3d41', [48, 80], [76, 80], [76, 95], [48, 95])
  },
  manuelle: (c) => {
    // le levier, au-dessus, puis le corps et son nez
    curve(c, '#26282b', 'M30 34 L84 12 Q94 10 95 18 Q95 24 88 26 L40 46 Z')
    curve(c, '#b4b9bd', 'M8 40 Q8 32 18 32 L38 34 L46 52 L90 56 Q96 58 95 66 L93 74 L30 74 L28 84 L8 84 Z')
    fill(c, '#26282b', [52, 60], [86, 62], [85, 68], [52, 67])
    fill(c, '#1f55a5', [12, 42], [30, 42], [34, 56], [12, 56])
  },
}

/** L'étiquette : le nom et le dessin. */
const createLabel = ({ name, text, picture }: Tool, wide: number, high: number): THREE.Mesh => {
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
  return new THREE.Mesh(new THREE.PlaneGeometry(wide, high), new THREE.MeshStandardMaterial({ map, roughness: 0.9 }))
}
/** Étiquette d'un bac : son nom seul. */
export const createSign = (name: string, wide: number, high: number): THREE.Mesh => {
  const [W, H] = [512, Math.round((512 * high) / wide)]
  const map = canvasTexture(W, H, (c) => {
    c.fillStyle = '#f7f6f2'
    c.fillRect(0, 0, W, H)
    c.fillStyle = INK
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `700 ${H * 0.6}px system-ui, sans-serif`
    c.font = `700 ${Math.floor(H * 0.6 * Math.min(1, (W - 30) / c.measureText(name).width))}px system-ui, sans-serif`
    c.fillText(name, W / 2, H / 2)
  })
  return new THREE.Mesh(new THREE.PlaneGeometry(wide, high), new THREE.MeshStandardMaterial({ map, roughness: 0.9 }))
}
/** Une boîte d'outil toute simple, son nom et son dessin devant, à la demande de l'utilisateur ; ou sa mallette en aluminium, d'après la photo de sa fiche. Origine : son coin, à gauche, en bas, derrière. */
export const createToolBox = (tool: Tool): THREE.Group => {
  const { color, metal, turned, size: [w, h, d] } = tool
  if (turned) {
    // sa mallette droite, sans étiquette, puis un quart de tour ; l'étiquette va sur le petit côté, devant
    const whole = new THREE.Group()
    const straight = createToolBox({ ...tool, turned: false, size: [d, h, w] })
    straight.remove(straight.children[straight.children.length - 1])
    straight.rotation.y = Math.PI / 2
    straight.position.z = d
    const label = createLabel(tool, 96, 112)
    label.position.set(w / 2, h / 2, d + 1)
    return whole.add(straight, label)
  }
  const g = new THREE.Group()
  if (!metal) {
    const label = createLabel(tool, w - 12, h - 12)
    label.position.set(w / 2, h / 2, d + 0.3)
    return g.add(box(paint(color, 0.6), [0, 0, 0], [w, h, d]), label)
  }
  const [shell, edge, black, steel] = [paint(color, 0.45, 0.5), paint(0xdfe2e5, 0.3, 0.7), paint(0x1d1f22, 0.7), paint(0x9aa0a6, 0.3, 0.8)]
  g.add(box(shell, [2, 2, 2], [w - 2, h - 2, d - 2]))
  // les cornières, et le joint du couvercle
  for (const y of [0, h - 12]) g.add(box(edge, [0, y, 0], [w, y + 12, d]))
  for (const x of [0, w - 12]) for (const z of [0, d - 12]) g.add(box(edge, [x, 12, z], [x + 12, h - 12, z + 12]))
  g.add(box(black, [12, h * 0.62, 1.4], [w - 12, h * 0.62 + 2, d - 1.4]))
  // la poignée et les deux fermetures
  const [mid, up] = [w / 2, h * 0.42]
  g.add(box(black, [mid - 62, up - 9, d + 17], [mid + 62, up + 9, d + 29]))
  for (const x of [mid - 62, mid + 50]) g.add(box(steel, [x, up - 7, d - 2], [x + 12, up + 7, d + 20]))
  for (const x of [38, w - 38]) g.add(box(steel, [x - 13, h * 0.44, d - 2], [x + 13, h * 0.78, d + 5]))
  const label = createLabel(tool, 96, 112)
  label.position.set(108, h / 2, d + 1)
  return g.add(label)
}
