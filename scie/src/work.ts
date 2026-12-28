import * as THREE from 'three'
import type { Layout } from './calc/layout.ts'
import { poseAt, standsAt, type Job } from './calc/work.ts'

export interface Work {
  job: Job
  cut: number
  time: number
  stands: boolean
}
const wood = new THREE.MeshStandardMaterial({ color: 0xf0d6a0, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
const ink = new THREE.LineBasicMaterial({ color: 0x2a1a0c })
const metal = new THREE.MeshStandardMaterial({ color: 0x3c4a5a, roughness: 0.5, metalness: 0.5 })
const roll = new THREE.MeshStandardMaterial({ color: 0xc9cdd1, roughness: 0.4, metalness: 0.6 })

/** Le bois qui passe dans la lame, et les servantes qui le portent. */
export const createWork = () => {
  const group = new THREE.Group()
  const cube = new THREE.BoxGeometry(1, 1, 1)
  const lines = new THREE.EdgesGeometry(cube)
  const solid = (m: THREE.Material) => {
    const o = new THREE.Mesh(cube, m)
    o.castShadow = o.receiveShadow = true
    return o
  }
  const pieces = [0, 1, 2].map(() => {
    const o = solid(wood)
    o.add(new THREE.LineSegments(lines, ink))
    return o
  })
  const stand = () => {
    const g = new THREE.Group()
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 400, 28).rotateZ(Math.PI / 2), roll)
    roller.castShadow = true
    const post = solid(metal)
    g.add(roller, post)
    for (const [w, d] of [[420, 40], [40, 420]]) {
      const foot = solid(metal)
      foot.scale.set(w, 24, d)
      foot.position.y = 12
      g.add(foot)
    }
    return { g, roller, post }
  }
  const [front, rear] = [stand(), stand()]
  group.add(...pieces, front.g, rear.g)
  return {
    group,
    /** `lift` : hauteur du plateau de la scie, comptée depuis sa place normale. */
    show: (l: Layout, w: Work | null, lift: number) => {
      group.visible = Boolean(w)
      if (!w) return
      const pose = poseAt(w.job, w.cut, w.time)
      pieces.forEach((o, i) => {
        const p = pose.pieces[i]
        o.visible = Boolean(p)
        if (!p) return
        o.scale.set(p.to[0] - p.from[0], p.to[1] - p.from[1], p.to[2] - p.from[2])
        o.position.set((p.from[0] + p.to[0]) / 2, (p.from[1] + p.to[1]) / 2 + lift, (p.from[2] + p.to[2]) / 2)
      })
      const at = standsAt(l, w.job)
      for (const [s, z] of [[front, at.front], [rear, at.rear]] as const) {
        s.g.visible = w.stands && w.job.kind === 'guide' && z !== null
        const high = lift - l.floor
        s.g.position.set(w.cut - w.job.wide / 2, l.floor, z ?? 0)
        s.roller.position.y = high - 20
        s.post.scale.set(40, high - 44, 40)
        s.post.position.y = (high - 44) / 2
      }
    },
  }
}
