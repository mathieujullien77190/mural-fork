import * as THREE from 'three'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import type { Path } from './calc/drawing.ts'
import type { State } from './calc/kinematics.ts'
import { FIRMWARE } from './calc/kinematics.ts'
import { PULLEY_Z, type NamedPanel } from './calc/wood.ts'
import { CABLE_END, POWER } from './calc/wires.ts'
import { canvasTexture, material } from './materials.ts'
import { BELT_BEND, BELT_LENGTH, BELT_OUT, beltGeometry, beltStrip, beltVertices, pulleyTurn, RUBBER } from './modules.ts'
import { panelGeometry } from './wood.ts'

/** Un dessin à jouer sur le mur. */
export interface Job {
  path: Path
  nails: number
  /** Cadre du dessin (mm, repère du mur). */
  frame: { x: number; y: number; width: number; height: number }
  /** Longueur de chaque courroie. */
  belt: number
  floor: number
  /** Mur disponible, clous à `top` mm sous son haut. */
  wall: { width: number; height: number; top: number }
  /** Plus grand dessin possible sur ce mur avec la courroie achetée, dans ce format ; `y` sous ses clous. */
  reach: { width: number; height: number; nails: number; y: number }
}
export interface Pose {
  x: number
  y: number
  down: boolean
  index: number
  state: State
}

const PULLEY_X = 44.75
const R = FIRMWARE.pulleyDiameter / 2
/** Milieu de la courroie : à la poulie, puis dans la boucle posée contre le mur. */
const HIGH = 39.8
const LOW = 6
const INK = 1.6
const UP = new THREE.Vector3(0, 1, 0)

/** Tout ce qui n'est pas le robot : clous, boucles, courroies tendues, bouts libres, dessin. Repère du robot à plat (y = hors du mur, z = bas), origine au milieu des clous. */
export const createStage = (panels: NamedPanel[], wood: { face: THREE.Material; edge: THREE.Material }) => {
  const group = new THREE.Group()
  /** Enroulement sur les poulies : bouge avec le robot. */
  const wraps = new THREE.Group()

  // ---- traits d'au moins un pixel et demi, pour rester visibles de loin ----
  const beltLine = new LineMaterial({ color: 0x17181a, linewidth: 1.5 })
  const inkLine = new LineMaterial({ color: 0x15161a, linewidth: 1.5 })
  const unit = new LineSegmentsGeometry().setPositions([0, 0, 0, 1, 0, 0])
  const strip = beltStrip([[0, 0], [BELT_LENGTH, 0]]).translate(0, -3, 0)
  /** Brin droit cranté ; `teeth` : côté des dents (1 ou -1). */
  const strand = (teeth: number) => {
    const g = new THREE.Group()
    const line = new LineSegments2(unit, beltLine)
    line.userData.print = true
    line.frustumCulled = false
    // chaque brin coupe la même courroie à sa longueur
    const cut = new THREE.BufferGeometry().setAttribute('position', strip.attributes.position).setAttribute('normal', strip.attributes.normal)
    const belt = new THREE.Mesh(cut, RUBBER)
    belt.frustumCulled = false
    belt.scale.z = teeth
    g.add(belt, line)
    g.matrixAutoUpdate = false
    group.add(g)
    return (a: THREE.Vector3, b: THREE.Vector3) => {
      const x = b.clone().sub(a)
      const length = x.length()
      cut.setDrawRange(0, beltVertices(Math.min(length, BELT_LENGTH)))
      belt.scale.x = Math.max(1, length / BELT_LENGTH)
      line.scale.x = length
      x.normalize()
      const z = x.clone().cross(UP).normalize()
      const y = z.clone().cross(x).normalize()
      g.matrix.makeBasis(x, y, z).setPosition(a)
      g.matrixWorldNeedsUpdate = true
    }
  }

  // ---- numéros des points d'accroche ----
  const badge = (n: number | string, parent: THREE.Object3D = group) => {
    const map = canvasTexture(128, 128, (c) => {
      c.fillStyle = '#a3241b'
      c.strokeStyle = '#ffffff'
      c.lineWidth = 8
      c.beginPath()
      c.arc(64, 64, 56, 0, 2 * Math.PI)
      c.fill()
      c.stroke()
      c.fillStyle = '#ffffff'
      c.font = `700 ${[76, 76, 60, 46, 40, 34][String(n).length]}px system-ui, sans-serif`
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(String(n), 64, 69)
    })
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, sizeAttenuation: false, toneMapped: false }))
    s.scale.setScalar(0.026)
    s.center.set(0.5, -0.35) // au-dessus du point, sans le cacher
    s.renderOrder = 10
    parent.add(s)
    return s
  }

  const steel = material('acier')
  const sides = ([-1, 1] as const).map((s, i) => {
    const nail = new THREE.Group()
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 15, 20).translate(0, 7.5, 0), steel)
    const head = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 1.5, 32).translate(0, 15.5, 0), steel)
    nail.add(shaft, head)
    // la vraie boucle en bois ; centre de son trou ramené à l'origine
    const loop = new THREE.Group()
    panels.forEach((p, k) => {
      if (p.group !== (s < 0 ? 'boucle-gauche' : 'boucle-droite')) return
      const [face, edge] = panelGeometry(p, k)
      for (const g of [face, edge]) g.translate(-s * 85, 0, -10.5)
      loop.add(new THREE.Mesh(face, wood.face), new THREE.Mesh(edge, wood.edge))
    })
    group.add(nail, loop)
    const wrap = new THREE.Mesh(new THREE.BufferGeometry(), RUBBER)
    wrap.scale.x = -s
    wraps.add(wrap)
    return { s, nail, loop, wrap, main: strand(-s), tail: [strand(-s), strand(-s), strand(-s)], nailBadge: badge(i + 1), pulleyBadge: badge(i + 3) }
  })

  // ---- branchements : câble d'alimentation du crochet à la prise du mur, noms des prises de la carte (vue capot ouvert) ----
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  const tube = (pts: THREE.Vector3[], r: number, n = 64) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), n, r, 10)
  const black = material('plastique-noir')
  const cable = new THREE.Mesh(new THREE.BufferGeometry(), black)
  const outlet = new THREE.Group()
  const block = (w: number, h: number, d: number, y: number, m: THREE.Material) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(0, y + h / 2, 0), m)
    outlet.add(b)
  }
  block(82, 9, 82, 0, material('plastique-blanc'))
  block(44, 32, 60, 9, black)
  group.add(cable, outlet)
  const powerBadge = badge(5, wraps)
  powerBadge.position.set(...POWER)
  const outletBadge = badge(6)
  const wiring = new THREE.Group()
  for (const [name, x, z] of [['X', -30.5, 0], ['Z', 10.1, 0], ['TTL', 31.2, 1.2], ['Probe', 22.7, 9.4]] as const) badge(name, wiring).position.set(x, 24, z)
  wiring.visible = false
  wraps.add(wiring)

  const paper = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xfffdf8, roughness: 0.95 }))
  paper.userData.print = true
  group.add(paper)
  /** Bords du mur disponible. */
  const edgeLine = new LineMaterial({ color: 0x9a4f1c, linewidth: 2 })
  const edges = new LineSegments2(new LineSegmentsGeometry().setPositions([-0.5, 0, 0, 0.5, 0, 0, 0.5, 0, 0, 0.5, 0, 1, 0.5, 0, 1, -0.5, 0, 1, -0.5, 0, 1, -0.5, 0, 0]), edgeLine)
  edges.userData.print = true
  edges.frustumCulled = false
  group.add(edges)

  // ---- cadre : plus grand dessin possible sur le mur, avec ses propres clous et la courroie tendue jusqu'aux coins du bas ----
  const reach = new THREE.Group()
  const reachLines = [2.5, 1].map((linewidth) => {
    const line = new LineSegments2(new LineSegmentsGeometry(), new LineMaterial({ color: 0x1f5f99, linewidth }))
    line.userData.print = true
    line.frustumCulled = false
    reach.add(line)
    return line
  })
  /** Étiquette de cote, de taille fixe à l'écran. */
  const label = (parent: THREE.Object3D) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, sizeAttenuation: false, toneMapped: false }))
    s.scale.set(0.176, 0.022, 1)
    s.renderOrder = 9
    parent.add(s)
    return s
  }
  const reachLabels = [label(reach), label(reach), label(reach)]
  const wallLabels = [label(group), label(group)]
  wallLabels[0].center.set(0.5, 1.3) // sous le bord du bas
  const write = (s: THREE.Sprite, text: string, color: string) => {
    s.material.map?.dispose()
    s.material.map = canvasTexture(1024, 128, (c) => {
      c.font = '700 76px system-ui, sans-serif'
      const w = Math.min(1016, c.measureText(text).width + 56)
      c.fillStyle = color
      c.beginPath()
      c.roundRect(512 - w / 2, 8, w, 112, 24)
      c.fill()
      c.fillStyle = '#ffffff'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(text, 512, 68, 1000)
    })
    s.material.needsUpdate = true
  }
  group.add(reach)
  const cm = (v: number) => Math.round(v / 10).toLocaleString('fr-FR')
  const setReach = ({ width, height, nails, y }: Job['reach']) => {
    const [x, n, low, lift] = [width / 2, nails / 2, y + height, 2]
    const paths = [
      [-x, lift, y, x, lift, y, x, lift, y, x, lift, low, x, lift, low, -x, lift, low, -x, lift, low, -x, lift, y],
      [-n, lift, 0, n, lift, 0, -n, lift, 0, x, lift, low, n, lift, 0, -x, lift, low],
    ]
    reachLines.forEach((line, i) => {
      line.geometry.dispose()
      line.geometry = new LineSegmentsGeometry().setPositions(paths[i])
    })
    const places: [text: string, x: number, z: number][] = [[`Largeur ${cm(width)} cm`, 0, low], [`Hauteur ${cm(height)} cm`, -x, y + height / 2], [`Clous à ${cm(nails)} cm`, 0, 0]]
    places.forEach(([text, px, pz], i) => {
      write(reachLabels[i], text, '#1f5f99')
      reachLabels[i].position.set(px, lift, pz)
    })
  }
  let ink: LineSegments2 | null = null
  /** Nombre de traits dessinés quand le point `i` du trajet est atteint. */
  let drawn: number[] = []
  let job: Job | null = null

  return {
    group,
    wraps,
    setJob: (next: Job) => {
      job = next
      const { path, nails, frame } = next
      if (ink) {
        group.remove(ink)
        ink.geometry.dispose()
      }
      const pos: number[] = []
      drawn = path.x.map((x, i) => {
        if (i && path.down[i]) pos.push(path.x[i - 1] - nails / 2, 0.6, path.y[i - 1], x - nails / 2, 0.6, path.y[i])
        return pos.length / 6
      })
      ink = new LineSegments2(new LineSegmentsGeometry().setPositions(pos), inkLine)
      ink.userData.print = true
      ink.frustumCulled = false
      group.add(ink)
      paper.scale.set(frame.width, 1, Math.max(frame.height, 1))
      paper.position.set(frame.x + frame.width / 2 - nails / 2, 0, frame.y + frame.height / 2)
      edges.scale.set(next.wall.width, 1, next.wall.height)
      edges.position.set(0, 0.5, -next.wall.top)
      const { width, height, top } = next.wall
      write(wallLabels[0], `Mur : longueur ${cm(width)} cm`, '#9a4f1c')
      wallLabels[0].position.set(0, 2, height - top)
      write(wallLabels[1], `Mur : hauteur ${cm(height)} cm`, '#9a4f1c')
      wallLabels[1].position.set(width / 2, 2, height / 2 - top)
      setReach(next.reach)
      outlet.position.set(0.3 * nails, 0, next.floor + 130)
      outletBadge.position.copy(outlet.position).setY(42)
      for (const { s, nail, nailBadge } of sides) {
        nail.position.set((s * nails) / 2, 0, 0)
        nailBadge.position.set((s * nails) / 2, 16, 0)
      }
    },
    /** Pose le robot et tend les courroies. Rend l'angle des poulies, gauche puis droite, dents dans les creux. */
    update: (p: Pose, body: THREE.Object3D): number[] => {
      if (!job || !ink) return [0, 0]
      ink.geometry.instanceCount = drawn[p.index]
      ink.visible = drawn[p.index] > 0
      body.rotation.y = -p.state.tilt
      body.position.set(p.x - job.nails / 2, 0, p.y).sub(new THREE.Vector3(0, 0, PULLEY_Z).applyEuler(body.rotation))
      body.updateMatrix()
      const inverse = body.matrix.clone().invert()
      const down = new THREE.Vector3(0, 0, 1)
      const from = v(...CABLE_END).applyMatrix4(body.matrix)
      const to = outlet.position.clone().setY(25).addScaledVector(down, -30)
      cable.geometry.dispose()
      cable.geometry = tube([from, from.clone().addScaledVector(down, 35).setY(24), from.clone().lerp(to, 0.5).setX(from.x + (to.x - from.x) * 0.25).setY(6), to.clone().addScaledVector(down, -60).setY(10), to], 1.7, 80)
      const total = job.belt
      return sides.map(({ s, nail, loop, wrap, main, tail, pulleyBadge }) => {
        // côté gauche ; le droit est son miroir
        const n = nail.position.clone().applyMatrix4(inverse)
        n.x *= -s
        let a = -Math.PI / 4
        const touch = () => new THREE.Vector3(-PULLEY_X + R * Math.cos(a), HIGH, PULLEY_Z + R * Math.sin(a))
        for (let i = 0; i < 4; i++) {
          const t = touch()
          a = Math.atan2(n.x - t.x, t.z - n.z)
        }
        const toWall = (v: THREE.Vector3) => v.setX(v.x * -s).applyMatrix4(body.matrix)
        const end = toWall(touch())
        const dir = end.clone().sub(nail.position).setY(0).normalize()
        // le bord du trou s'appuie sur le clou
        loop.position.copy(nail.position).addScaledVector(dir, 4)
        loop.rotation.y = Math.atan2(dir.x, dir.z)
        const start = nail.position.clone().addScaledVector(dir, 13).setY(LOW)
        const length = start.distanceTo(end)
        main(start, end)
        wrap.geometry.dispose()
        wrap.geometry = beltGeometry(a, 0, false, length)
        // bout libre : sort du guide et pend
        const exit = toWall(new THREE.Vector3(-PULLEY_X - BELT_OUT, HIGH, PULLEY_Z + R))
        const out = new THREE.Vector3(s, 0, 0).transformDirection(body.matrix)
        const free = Math.max(30, total - (s < 0 ? p.state.leftLength : p.state.rightLength) - BELT_OUT - 15)
        const b = exit.clone().addScaledVector(out, 0.7 * BELT_BEND).addScaledVector(down, 0.3 * BELT_BEND)
        const c = exit.clone().addScaledVector(out, BELT_BEND).addScaledVector(down, BELT_BEND)
        tail[0](exit, b)
        tail[1](b, c)
        tail[2](c, c.clone().addScaledVector(down, free))
        pulleyBadge.position.copy(toWall(new THREE.Vector3(-PULLEY_X, 60, PULLEY_Z)))
        return -s * pulleyTurn(a, length)
      })
    },
    /** `pixels` : taille à l'écran d'un millimètre. */
    setLineScale: (pixels: number) => {
      beltLine.linewidth = Math.max(1.5, 1.4 * pixels)
      inkLine.linewidth = Math.max(1.5, INK * pixels)
    },
    /** Noms des prises de la carte, visibles capot ouvert. */
    showWiring: (on: boolean) => {
      wiring.visible = on
    },
    /** Cadre du plus grand dessin possible. */
    showReach: (on: boolean) => {
      reach.visible = on
    },
    showBadges: (on: boolean) => {
      powerBadge.visible = outletBadge.visible = on
      for (const { nailBadge, pulleyBadge } of sides) nailBadge.visible = pulleyBadge.visible = on
    },
  }
}
