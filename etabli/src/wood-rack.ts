import * as THREE from 'three'
import { block, fuse, hexagon, letters, material, underInk } from '#lib/three'
import { BOLT, FOOT, type Layout, NUT, type P3, POCKET, TALL, THIN, WASHER } from './calc/layout.ts'
import { LADDER, ladderBox, PINGPONG, pingpongBoxes, PLASTER, type RackBolt, rackLength, type RackLook, type RackPiece, RACK_BOTTOM, RACK_LEVELS, rackSamples, rackSolids, rackSpot, woodRack } from './calc/wood-rack.ts'
import { box, paint, rod as bar } from './shapes.ts'

const plain = (color: number) => underInk(new THREE.MeshStandardMaterial({ color, roughness: 0.9 }))
let looks: Record<RackLook, THREE.Material> | undefined
const pocketsOf = (bolts: RackBolt[], p: RackPiece) =>
  bolts.filter((b) => b.through.includes(p) && !(b.proud && b.through[1] === p)).map((b) => {
    const axis = b.dir.findIndex((v) => v) as 0 | 2
    const first = b.through[0] === p
    return { at: b.at.map((v, k) => v + b.dir[k] * (first ? -b.sunk : b.grip + b.sunk)) as P3, axis, out: first ? -1 : 1, depth: b.sunk, radius: POCKET.radius }
  })
const EXAMPLE = 'Exemple, pour voir ce que ça donne : ni compté, ni à acheter.'
const RULES: Record<string, string> = {
  Porte: 'Couchée contre le mur, derrière les montants, posée sur la lisse du bas. Une seule, 83 cm de large au plus, sans poignée. Elle se glisse par le bout libre.',
  'Plaques de plâtre': `Taille supposée. ${PLASTER.count} plaques au plus, ${RACK_BOTTOM.plaster} kg. Elles glissent par le bout libre, côté porte, taquets en place, s’il y a 2,50 m après le meuble. Par devant, la séparation les bloque. À porter à deux, debout ; leur chant est fragile, et elles craignent l’eau.`,
  Panneaux: `${RACK_BOTTOM.panels} kg au plus. Devant les plaques de plâtre ; ils sortent par devant.`,
  Casier: `Debout, penché vers le fond. En bas ${RACK_BOTTOM.bin} kg au plus, sur l’étagère ${RACK_BOTTOM.small}.`,
}

/** Le range-bois, contre le mur d'en face, tourné vers l'établi. `put` : celui de `machine.ts`. */
export const createWoodRack = (l: Layout, pine: THREE.Material, fibre: THREE.Material, steel: THREE.Material, foot: THREE.BufferGeometry, put: (part: string, key: string, label: string, o: THREE.Object3D, parent: THREE.Object3D, info?: string) => void): THREE.Group => {
  looks ??= { bois: plain(0xb9b98a), clair: plain(0xe6c99a), mdf: plain(0xa9835c), metal: material('acier-brosse'), platre: plain(0xe4e4e0), blanc: plain(0xffffff) }
  const { pieces, bolts, anchors, feet } = woodRack(l)
  const spot = rackSpot(l)
  const group = new THREE.Group()
  group.position.set(spot.x, spot.y, spot.z)
  group.rotation.y = Math.PI
  pieces.forEach((p, i) => {
    const o = new THREE.Group()
    for (const k of rackSolids(p)) o.add(block(k.from, k.to, p.stock === 'mdf' || p.stock === 'tasseau' ? fibre : pine, null, pocketsOf(bolts, p)))
    if (p.mark) {
      const names = letters(p, bolts.filter((b) => b.through.includes(p)).map((b) => b.through[b.through[0] === p ? 1 : 0]))
      for (const m of names) {
        m.userData.name = true
        m.visible = false
      }
      if (names.length) o.add(...names)
    }
    const [, wide] = p.to.map((v, k) => Math.round(v - p.from[k])).sort((a, b) => a - b)
    const size = p.stock === 'mdf' ? `${rackLength(p)} × ${wide} mm` : `${rackLength(p)} mm`
    put(p.stock === 'chevron' ? 'range-châssis' : 'range-casiers', `range-${i}`, `${p.mark ? `${p.mark} · ` : ''}${p.name} : ${size}`, o, group)
  })
  const rod = (r: number, h: number, y: number) => new THREE.CylinderGeometry(r, r, h, 16).translate(0, y + h / 2, 0)
  const one = (list: THREE.BufferGeometry[]) => {
    const g = new THREE.Group()
    g.add(...list.map((q) => new THREE.Mesh(q, steel)))
    fuse(g)
    return (g.children[0] as THREE.Mesh).geometry
  }
  const aim = (o: THREE.Object3D, dir: P3, at: P3) => {
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir))
    o.position.set(...at)
    return o
  }
  // une forme par épaisseur serrée
  const shapes = new Map<number, THREE.BufferGeometry>()
  bolts.forEach((b, i) => {
    let g = shapes.get(b.grip)
    if (!g) shapes.set(b.grip, (g = one([rod(4, b.length, -b.over), rod(8.4, WASHER, -WASHER), hexagon(13, BOLT.head).clone().translate(0, -WASHER - BOLT.head, 0), rod(8.4, WASHER, b.grip), hexagon(13, NUT).clone().translate(0, b.grip + WASHER, 0)])))
    put('range-boulons', `range-boulon-${i}`, `Range-bois : boulon M8 × ${b.length}, ${b.through.map((p) => p.mark).join(' et ')}`, aim(new THREE.Mesh(g, steel), b.dir, b.at), group)
  })
  const head = one([rod(12, 2, 0), hexagon(13, 6).clone().translate(0, 2, 0)])
  anchors.forEach((at, i) => put('range-mur', `range-mur-${i}`, 'Range-bois : fixation au mur, à choisir selon le mur', aim(new THREE.Mesh(head, steel), [0, 0, 1], at), group))
  for (const p of feet) {
    const o = new THREE.Mesh(foot, steel)
    o.position.set(p.from[0] + THIN / 2, p.from[1] - FOOT, p.from[2] + TALL / 2)
    put('range-pieds', `range-pied-${p.mark}`, `Range-bois : pied réglable M10 sous ${p.mark}`, o, group)
  }
  // sa table de ping-pong, pliée, debout sur ses roulettes : modèle inconnu, forme et taille supposées
  const table = new THREE.Group()
  const [blue, dark, white, alu] = [paint(0x2b5f8f), paint(0x2a2d31), paint(0xf0f0ec), paint(0xb9bdc2, 0.4, 0.6)]
  const { base, leaves } = pingpongBoxes(l)
  const middle = (base.from[0] + base.to[0]) / 2
  for (const x of [leaves.from[0], leaves.to[0] - 20])
    table.add(box(blue, [x, leaves.from[1], leaves.from[2] + 38], [x + 20, leaves.to[1] - 12, leaves.to[2] - 38]), box(white, [x, leaves.to[1] - 12, leaves.from[2] + 38], [x + 20, leaves.to[1], leaves.to[2] - 38]))
  for (const z of [base.from[2] + 200, base.to[2] - 240]) {
    table.add(box(dark, [base.from[0], base.from[1] + 120, z], [base.to[0], base.from[1] + 160, z + 40]), box(dark, [middle - 20, base.from[1] + 160, z], [middle + 20, base.from[1] + 1100, z + 40]))
    for (const x of [base.from[0] + 60, base.to[0] - 60]) table.add(bar(dark, 60, [x, base.from[1] + 60, z + 5], [x, base.from[1] + 60, z + 35]))
  }
  put('ping-pong', 'ping-pong', 'Table de ping-pong pliée, taille supposée', table, group)
  // son échelle, les deux morceaux l'un dans l'autre, couchée sur le côté contre le mur du fond, le pied évasé vers le mur du range-bois, à la demande de l'utilisateur : forme supposée
  const ladder = new THREE.Group()
  const { from, to } = ladderBox(l)
  const [axis, half, flare, layer] = [(from[1] + to[1]) / 2, LADDER.wide / 2, 600, LADDER.thick / 2]
  for (const k of [-1, 1]) {
    const edge = axis + k * (half - 15)
    ladder.add(
      box(alu, [to[0] - layer + 5, edge - 15, from[2] + flare], [to[0], edge + 15, to[2]]),
      bar(alu, 18, [to[0] - 30, edge, from[2] + flare + 20], [to[0] - 30, axis + k * (LADDER.base / 2 - 20), from[2] + 10]),
      box(alu, [from[0] + 5, edge - k * 40 - 15, from[2] + 60], [to[0] - layer, edge - k * 40 + 15, to[2]]),
    )
  }
  for (let z = to[2] - 60; z > from[2] + flare; z -= 280) ladder.add(bar(alu, 14, [to[0] - 35, axis - half + 20, z], [to[0] - 35, axis + half - 20, z]))
  for (let z = to[2] - 160; z > from[2] + 100; z -= 280) ladder.add(bar(alu, 14, [from[0] + 35, axis - half + 60, z], [from[0] + 35, axis + half - 60, z]))
  put('échelle', 'échelle', 'Échelle en deux morceaux de 2,60 m, emboîtés, largeur supposée', ladder, group)
  rackSamples(l).forEach((s, i) => {
    const level = RACK_LEVELS.find((v) => v.name === s.place)
    const o = new THREE.Group()
    const wood = block(s.from, s.to, looks![s.look])
    // penché autour de son arête du bas, derrière
    wood.position.sub(new THREE.Vector3(...s.from))
    o.add(wood)
    o.position.set(...s.from)
    o.rotation.x = -(s.tilt ?? 0)
    put('range-bois', `range-exemple-${i}`, `Exemple : ${s.name}, ${rackLength(s)} mm`, o, group, `${EXAMPLE} ${level ? `${level.name} : ${level.load} kg au plus, ${level === RACK_LEVELS[2] ? 'arrêts boulonnés une fois le store posé, et deux sangles, toujours' : 'jamais plus haut que l’arrêt'}.` : RULES[s.place]}`)
  })
  return group
}
