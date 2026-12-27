import * as THREE from 'three'
import { BOARD, CABLE_SLACK, DUPONT_TOP, PLUG_TOP, POWER, WIRES } from './calc/wires.ts'
import { material } from './materials.ts'
import type { Part } from './parts.ts'

/** Courbe d'un fil dont les deux bouts sont écartés de `lift` mm (hauteurs du départ et de l'arrivée). */
export const wireCurve = (path: (typeof WIRES)[number]['path'], from = 0, to = 0): THREE.CatmullRomCurve3 =>
  new THREE.CatmullRomCurve3(path.map(([x, y, z, w]) => new THREE.Vector3(x, y + from * (1 - w) + to * w, z)), false, 'centripetal')

/** Fiche USB-C, bout métallique vers -x ; origine à l'entrée du câble. */
const usbPlug = (): THREE.Group => {
  const g = new THREE.Group()
  /** Section ovale couchée, extrudée de `from` à `to` vers -x. */
  const oval = (w: number, h: number, from: number, to: number, matter: string, hole?: [number, number]) => {
    const outline = <T extends THREE.Path>(s: T, a: number, b: number): T => {
      s.absarc(a / 2 - b / 2, 0, b / 2, -Math.PI / 2, Math.PI / 2)
      s.absarc(b / 2 - a / 2, 0, b / 2, Math.PI / 2, 1.5 * Math.PI)
      return s
    }
    const shape = outline(new THREE.Shape(), w, h)
    if (hole) shape.holes.push(outline(new THREE.Path(), ...hole))
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: to - from, bevelEnabled: false, curveSegments: 14 }).rotateY(-Math.PI / 2), material(matter))
    m.position.x = -from
    g.add(m)
  }
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 3, 9, 20).rotateZ(-Math.PI / 2), material('plastique-noir'))
  sleeve.position.x = -4.5
  g.add(sleeve)
  oval(12, 6.4, 9, 29, 'plastique-noir')
  oval(8.3, 2.5, 29, 35.6, 'acier', [7.6, 1.8])
  oval(6.6, 0.7, 29, 34.8, 'plastique-noir')
  return g
}

/** Tous les fils et leurs fiches. */
export const createWires = () => {
  const group = new THREE.Group()
  const strands = WIRES.map((wire) => {
    const node = new THREE.Group()
    const target = wire.socket === 'POWER' ? 'prise POWER' : `prise ${wire.socket}, broche ${wire.pin}`
    const info = wire.from.startsWith('Écran') ? 'Suis les noms des broches : leur ordre change selon les écrans.'
      : wire.from.startsWith('Moteur') ? 'Les 4 fils sont dans une seule fiche. Couleurs de principe : celles de ton câble peuvent être dans un autre ordre.'
      : wire.from.startsWith('Servo') ? 'Jamais le fil rouge sur la broche V de la prise TTL : elle sort du 12/24 V.'
      : 'Il se coince dans le crochet du capot, puis va au chargeur. Montré en entier : 2 m, 30 cm tout droit puis enroulés, avec la fiche USB-C au bout.'
    node.userData.part = { id: 'wires', label: `${wire.from.replaceAll('`', '')} → ${target}`, info, kind: 'module', lift: 0, from: [] } satisfies Part
    const strand = new THREE.Mesh(new THREE.BufferGeometry(), material(wire.matter))
    node.add(strand)
    group.add(node)
    return { wire, node, strand }
  })
  /** Fiche posée sur le fil `i`, qui suit son bout `end` (0 : départ, 1 : arrivée). */
  const plugs: { mesh: THREE.Mesh; y: number; end: 0 | 1; i: number }[] = []
  const plug = (i: number, end: 0 | 1, size: [number, number, number], at: [number, number, number], matter: string) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material(matter))
    mesh.position.set(...at)
    strands[i].node.add(mesh)
    plugs.push({ mesh, y: at[1], end, i })
  }
  WIRES.forEach((wire, i) => {
    if (wire.socket === 'POWER') {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 11.6, 28).rotateX(Math.PI / 2), material('plastique-noir'))
      mesh.position.set(POWER[0], POWER[1], POWER[2] + 7.2)
      // fiche coudée : la sortie du câble est couchée vers le centre, parallèle au mur
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.8, 20, 28).rotateZ(-Math.PI / 2), material('plastique-noir'))
      leg.position.set(10, 0, 1.6)
      mesh.add(leg)
      strands[i].node.add(mesh)
      plugs.push({ mesh, y: POWER[1], end: 1, i })
    } else if (wire.parts[0] === 'motors') {
      if (wire.pin !== '2B') return // une fiche pour les quatre fils
      const [x, z] = BOARD[wire.socket as 'X-Motor']['2B']
      plug(i, 1, [10.2, PLUG_TOP - 9, 4.4], [x + 3.75, (PLUG_TOP + 9) / 2, z], 'plastique-blanc')
      plug(i, 0, [13.6, 3.6, 5], [Math.sign(wire.path[0][0]) * 44.75, 71.9, -15.6], 'plastique-blanc')
    } else {
      const [x, , z] = wire.path[wire.path.length - 1]
      plug(i, 1, [2.4, DUPONT_TOP - 8.5, 2.4], [x, (DUPONT_TOP + 8.5) / 2, z], 'plastique-noir')
      if (wire.parts[0] === 'screen') plug(i, 0, [2.4, 14, 2.4], [wire.path[0][0], 26.4, wire.path[0][2]], 'plastique-noir')
    }
  })
  // le reste du câble d'alimentation, qui suit le capot
  const power = strands.find(({ wire }) => wire.socket === 'POWER')!
  const slack = new THREE.Group()
  const curve = new THREE.CatmullRomCurve3(CABLE_SLACK.map((p) => new THREE.Vector3(...p)), false, 'centripetal')
  curve.arcLengthDivisions = 2000
  const usb = usbPlug()
  usb.position.set(...CABLE_SLACK[CABLE_SLACK.length - 1])
  slack.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 800, power.wire.radius, 10), material(power.wire.matter)), usb)
  power.node.add(slack)
  let last = ''
  return {
    group,
    nodes: strands.map((s) => s.node),
    /** Le câble d'alimentation se voit, avec son reste enroulé. */
    coiled: () => power.node.visible && slack.parent !== null,
    /** Montre le reste du câble enroulé, sauf en simulation, où il va jusqu'à la prise du mur. */
    setCoiled: (on: boolean) => {
      if (on) power.node.add(slack)
      else slack.removeFromParent()
    },
    /** Suit les éléments reliés : un fil se montre quand ses deux bouts se voient. */
    update: (part: (id: string) => THREE.Object3D) => {
      const ends = WIRES.map((w) => w.parts.map((id) => part(id).position.y))
      strands.forEach(({ wire, node }) => {
        node.visible = wire.parts.every((id) => part(id).visible)
      })
      if (last === (last = ends.join())) return
      strands.forEach(({ wire, strand }, i) => {
        strand.geometry.dispose()
        strand.geometry = new THREE.TubeGeometry(wireCurve(wire.path, ends[i][0], ends[i][1]), 90, wire.radius, 8)
      })
      slack.position.y = ends[strands.indexOf(power)][0]
      for (const p of plugs) p.mesh.position.y = p.y + ends[p.i][p.end]
    },
  }
}
