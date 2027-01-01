/**
 * Voir travailler les machines, demande de l'utilisateur : couper à la scie, percer, raboter, en animation et en boucle. Une démonstration, pas un calcul :
 * les tailles du bois sont des exemples, et les mouvements suivent les formes estimées des machines (`saw.ts`, `drill.ts`, `planer.ts`). Chaque pose ne dépend que de l'heure `t`, en secondes.
 */
import * as THREE from 'three'
import { block } from '#lib/three'
import type { P3 } from './calc/layout.ts'
import { DRILL, PLANER, SAW } from './calc/machines.ts'
import { ANKLE, ELBOW, HUB, NECK } from './saw.ts'
import { box, paint, rod, type Chunk, type Side } from './shapes.ts'

export type Work = 'couper' | 'couper-long' | 'couper-droite' | 'couper-large' | 'couper-large-gauche' | 'percer' | 'raboter' | 'raboter-long'
/** Dans l'ordre de la liste. `bay` : la place de sa machine ; `view` : largeur montrée ; `long` : durée d'un tour ; `guide` : la butée de l'affleureuse avance dans l'alignement du guide de la scie, et recule à la fin ; `rest` : la rallonge à butée porte le bois, de ce côté ; `ready` : l'instant montré tant que l'animation n'est pas lancée, le bois en place et la machine au repos ; `still` : l'instant montré, une fois lancée, si l'utilisateur a coupé les animations ; `info` : sa fiche, courte, à la demande de l'utilisateur : le menu ne doit pas défiler ; le détail est dans `docs/machines.md`. */
export const WORKS: Record<Work, { machine: 'scie' | 'perceuse' | 'raboteuse'; bay: number; view: number; label: string; long: number; guide?: boolean; rest?: 'droite' | 'gauche'; ready: number; still: number; info: string[] }> = {
  couper: {
    machine: 'scie', bay: 0, view: 1500, label: 'Couper un chevron', long: 8, ready: 0.7, still: 3,
    info: ['En vrai : bride le chevron, mains loin de la lame. Lame arrêtée avant de la remonter. Lunettes et casque.'],
  },
  'couper-long': {
    machine: 'scie', bay: 0, view: 3900, label: 'Couper 3 m, posé à gauche', long: 8, ready: 0.7, still: 3,
    info: ['Coupe le bout droit. Mandrin de la perceuse remonté, mèche enlevée.', 'Bride le côté long, ne tiens jamais la chute. Lame arrêtée avant de la prendre. Lunettes et casque.'],
  },
  'couper-droite': {
    machine: 'scie', bay: 0, view: 3900, label: 'Couper 3 m, posé à droite', long: 8, guide: true, ready: 0.7, still: 3,
    info: ['Coupe le bout gauche. Soutiens les 57 cm qui dépassent à droite.', 'Affleureuse débranchée, fraise sous la table, butée 1 mm en retrait du guide, jamais en avant.', 'Bride le côté long, ne tiens jamais la chute. Lame arrêtée avant de la prendre. Lunettes et casque.'],
  },
  'couper-large': {
    machine: 'scie', bay: 0, view: 2700, label: 'Couper 60 cm, posé à droite', long: 16, guide: true, rest: 'droite', ready: 0.7, still: 4,
    info: ['Deux passes : la scie ne coupe que 34 cm. Retourne la planche lame arrêtée.', 'La rallonge à butée porte les 27 cm qui dépassent. Le bout droit contre sa butée, aux deux passes : les traits se rejoignent.', 'Affleureuse débranchée, fraise sous la table, butée 1 mm en retrait du guide, jamais en avant.', 'Bride le côté long, ne tiens jamais la chute. Lunettes et casque.'],
  },
  'couper-large-gauche': {
    machine: 'scie', bay: 0, view: 2700, label: 'Couper 60 cm, posé à gauche', long: 16, rest: 'gauche', ready: 0.7, still: 4,
    info: ['Deux passes : la scie ne coupe que 34 cm. Retourne la planche lame arrêtée.', 'La rallonge à butée porte les 27 cm qui dépassent. Le bout gauche contre sa butée, aux deux passes.', 'Mandrin de la perceuse remonté, mèche enlevée.', 'Bride le côté long, ne tiens jamais la chute. Lunettes et casque.'],
  },
  percer: {
    machine: 'perceuse', bay: 2, view: 900, label: 'Percer un chevron', long: 8, ready: 0.6, still: 3,
    info: ['Une chute dessous. Bride le bois, il part en tournant si la mèche accroche.', 'Pas de gants, manches serrées, lunettes.'],
  },
  raboter: {
    machine: 'raboteuse', bay: 0, view: 1500, label: 'Dégauchir une planche', long: 9, ready: 0, still: 4.5,
    info: ['Met à l’épaisseur : ne redresse pas une planche tordue.', 'Mains loin de l’entrée, jamais dans l’alignement du bois. Casque et lunettes.'],
  },
  'raboter-long': {
    machine: 'raboteuse', bay: 0, view: 3900, label: 'Dégauchir 3 m', long: 13, ready: 0, still: 6,
    info: ['Soutiens les 75 cm qui dépassent à droite. Reste environ 6 cm avant le mur de gauche, estimé : essaie machine débranchée.', 'Fraise sous la table, butée reculée, mandrin remonté, mèche enlevée.', 'Mains loin de l’entrée. Casque, lunettes, masque FFP2 : bois traité.'],
  },
}
/** Tailles du bois montré. */
export const STOCK = { rafter: { left: 700, right: 500, high: 58, deep: 64 }, end: { left: 2950, right: 50, high: 58, deep: 64 }, start: { left: 50, right: 2950, high: 58, deep: 64 }, panel: { left: 50, right: 1950, high: 18, deep: 600 }, raw: { long: 3000, wide: 63, rough: 75, planed: 73 }, kerf: 2.8, drilled: { long: 400, high: 58, deep: 64, scrap: 18, bit: 5 }, board: { long: 700, wide: 200, rough: 45, planed: 43 } }

/** Avancement d'un geste, de `a` à `b` secondes, adouci. */
const step = (t: number, a: number, b: number) => THREE.MathUtils.smoothstep(t, a, b)
/** Une machine au travail. `at` pose tout et rend le déplacement du bout de son tuyau ; `rest` remet la machine au repos. `wood` : le bois, pour les contrôles. */
export interface Demo { group: THREE.Group; wood: THREE.Object3D[]; at: (t: number) => P3; rest: () => void }
/** Morceaux de la machine, par nom, et leur place au repos. */
const holder = (chunks: Map<string, THREE.Object3D>, name: string) => {
  const pick = (what: string) => {
    const object = chunks.get(`${name}, ${what}`)
    if (!object) throw new Error(`Morceau « ${name}, ${what} » introuvable`)
    return object
  }
  const kept = new Map<THREE.Object3D, { p: THREE.Vector3; q: THREE.Quaternion }>()
  const keep = (what: string) => {
    const o = pick(what)
    kept.set(o, { p: o.position.clone(), q: o.quaternion.clone() })
    return o
  }
  const home = (o: THREE.Object3D) => kept.get(o)!
  return { keep, home, rest: () => kept.forEach(({ p, q }, o) => { o.position.copy(p); o.quaternion.copy(q) }) }
}
/** Tourne de `a` (vers le haut) un morceau vu de côté, autour de `from`, qui arrive en `to`. */
const swing = (o: THREE.Object3D, home: THREE.Vector3, a: number, from: Side, to: Side) => {
  o.rotation.x = -a
  o.position.set(home.x, home.y + to[1] - from[0] * Math.sin(a) - from[1] * Math.cos(a), home.z + to[0] - from[0] * Math.cos(a) + from[1] * Math.sin(a))
}
const turned = ([z, y]: Side, a: number, [cz, cy]: Side): Side => [cz + (z - cz) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (z - cz) * Math.sin(a) + (y - cy) * Math.cos(a)]
/** Sciure ou copeaux : chaque grain part à son heure, entre `from` et `to`, de l'endroit rendu par `source`. */
export const dust = (count: number, size: number, from: number, to: number, source: (t: number) => P3, speed: (i: number) => P3) => {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(size, size * 0.5, size), paint(0xe2bd7f, 0.9), count)
  mesh.frustumCulled = false
  const [m, life] = [new THREE.Matrix4(), 0.7]
  const at = (t: number) => {
    for (let i = 0; i < count; i++) {
      const born = from + ((to - from) * i) / count
      const age = t - born
      if (age < 0 || age > life) m.makeScale(0, 0, 0)
      else {
        const [p, v] = [source(born), speed(i)]
        m.makeRotationY(i + age * 6).setPosition(p[0] + v[0] * age, Math.max(1, p[1] + v[1] * age - 900 * age * age), p[2] + v[2] * age)
      }
      mesh.setMatrixAt(i, m)
    }
    mesh.instanceMatrix.needsUpdate = true
  }
  return { mesh, at }
}
/** Toujours le même hasard : une image ne dépend que de l'heure. */
export const chance = (i: number, k: number) => {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return v - Math.floor(v)
}

// ---- scie : la tête bascule autour de la cheville du bras, puis recule jusqu'au guide ----
const DOWN = THREE.MathUtils.degToRad(-24.7)
const BACK = -56
const L1 = Math.hypot(ELBOW[0] - ANKLE[0], ELBOW[1] - ANKLE[1])
const L2 = Math.hypot(NECK[0] - ELBOW[0], NECK[1] - ELBOW[1])
/** La tête tournée de `a`, avancée de `s` vers soi. */
const headAt = (a: number, s: number) => {
  const place = (p: Side): Side => {
    const q = turned(p, a, ANKLE)
    return [q[0] + s, q[1]]
  }
  const neck = place(NECK)
  const [dz, dy] = [neck[0] - ANKLE[0], neck[1] - ANKLE[1]]
  const d = Math.hypot(dz, dy)
  // le coude, plié vers l'arrière
  const up = Math.atan2(dy, dz) + Math.acos(THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1))
  const elbow: Side = [ANKLE[0] + L1 * Math.cos(up), ANKLE[1] + L1 * Math.sin(up)]
  return { a, place, hub: place(HUB), neck, elbow }
}
const sawPose = (t: number) => headAt(DOWN * (step(t, 1.4, 2.7) - step(t, 5, 6)), BACK * (step(t, 2.7, 3.7) - step(t, 5, 6)))
const between = (a: Side, b: Side) => Math.atan2(b[1] - a[1], b[0] - a[0])
/** Vitesse d'un outil : il démarre et s'arrête doucement ; angle parcouru à l'heure `t`. */
const spun = (t: number, on: number, off: number, speed: number) => {
  const ramp = 0.5
  const part = (x: number) => (x <= 0 ? 0 : x < ramp ? (x * x) / (2 * ramp) : x - ramp / 2)
  return speed * (part(t - on) - part(t - off))
}
/** Toute la tête de la scie. `put` la pose, sa lame tournée de `spin`, son protecteur ouvert de `open`, 0 à 1, et rend le déplacement du bout de son tuyau. */
const sawHead = (chunks: Map<string, THREE.Object3D>) => {
  const { keep, home, rest } = holder(chunks, 'Scie')
  const head = ['carter', 'carter de courroie', 'moteur de 2000 W', 'support de tête', 'poignée', 'sortie de sciure'].map(keep)
  const [blade, guard, lower, upper] = ['lame de 305 mm', 'protecteur transparent', 'bras articulé, arrière', 'bras articulé, avant'].map(keep)
  const [home1, home2] = [between(ANKLE, ELBOW), between(ELBOW, NECK)]
  const put = (q: ReturnType<typeof headAt>, spin: number, open: number): P3 => {
    for (const o of head) swing(o, home(o).p, q.a, HUB, q.hub)
    swing(blade, home(blade).p, q.a - spin, HUB, q.hub)
    // le protecteur rentre dans le carter pendant la descente
    swing(guard, home(guard).p, q.a - 2.6 * open, HUB, q.hub)
    swing(lower, home(lower).p, between(ANKLE, q.elbow) - home1, ANKLE, ANKLE)
    swing(upper, home(upper).p, between(q.elbow, q.neck) - home2, ELBOW, q.elbow)
    const spout = q.place([-120, 330])
    return [0, spout[1] - 330, spout[0] + 120]
  }
  return { put, rest }
}
/** `across` : le bois arrive par devant ; trop long, il toucherait le mur par la gauche. La chute est le morceau le plus court : c'est lui qui s'écarte à la fin. */
export const createSawing = (chunks: Map<string, THREE.Object3D>, pine: THREE.Material, { left, right, high, deep } = STOCK.rafter, across = false): Demo => {
  const { put, rest } = sawHead(chunks)
  const [half, z, R] = [STOCK.kerf / 2, SAW.fence, SAW.blade / 2]
  const group = new THREE.Group()
  const [kept, cut] = [block([-left, 0, z], [-half, high, z + deep], pine), block([half, 0, z], [right, high, z + deep], pine)]
  // le bois encore dans le trait : de fines colonnes, que la lame raccourcit
  const COLUMNS = 16
  const rest16 = Array.from({ length: COLUMNS }, (_, i) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(STOCK.kerf, 1, deep / COLUMNS), pine)
    o.position.set(0, 0, z + ((i + 0.5) * deep) / COLUMNS)
    return o
  })
  const chips = dust(120, 3, 1.9, 3.8, (t) => [0, Math.max(6, sawPose(t).hub[1] - R + 6), z + sawPose(t).hub[0] - 20], (i) => [(chance(i, 1) - 0.5) * 160, 60 + chance(i, 2) * 220, -200 - chance(i, 3) * 260])
  group.add(kept, cut, ...rest16, chips.mesh)
  return {
    group, wood: [kept, cut], rest,
    at: (t) => {
      rest16.forEach((o, i) => {
        const at = ((i + 0.5) * deep) / COLUMNS
        let y = high
        for (let n = 0; n <= 24; n++) {
          const now = Math.min(t, 1.4 + (n * 2.3) / 24)
          const { hub } = sawPose(now)
          const reach = R * R - (at - hub[0]) ** 2
          if (reach > 0) y = Math.min(y, hub[1] - Math.sqrt(reach))
        }
        o.visible = y > 0.5
        o.scale.y = Math.max(0.5, y)
        o.position.y = y / 2
      })
      const enter = across ? 0 : -250 * (1 - step(t, 0, 0.7))
      const apart = 130 * step(t, 6, 6.8)
      const front = across ? 200 * (1 - step(t, 0, 0.7)) : 0
      for (const o of [kept, ...rest16]) o.position.x = (o === kept ? -left - (left < right ? apart : 0) : 0) + enter
      for (const o of [kept, cut]) o.position.z = z + front
      rest16.forEach((o, i) => { o.position.z = z + ((i + 0.5) * deep) / COLUMNS + front })
      cut.position.x = half + enter + (left < right ? 0 : apart)
      chips.at(t)
      return put(sawPose(t), spun(t, 0.7, 3.9, 25), step(t, 1.6, 2.5) - step(t, 5, 5.9))
    },
  }
}
/** `side` : la planche à droite de la lame, 1, ou à gauche, −1. Une planche plus large que la coupe : une passe par bord, la planche retournée entre les deux. */
export const createWideSawing = (chunks: Map<string, THREE.Object3D>, pine: THREE.Material, side: 1 | -1 = 1): Demo => {
  const { put, rest } = sawHead(chunks)
  const { left, right, high, deep } = STOCK.panel
  const piece = (a: number, b: number) => block([side > 0 ? a : -b, -high / 2, -deep / 2], [side > 0 ? b : -a, high / 2, deep / 2], pine)
  const [half, R, z] = [STOCK.kerf / 2, SAW.blade / 2, SAW.fence + deep / 2]
  // début de chaque passe ; `FORTH` : la tête tirée vers soi, pour dépasser un peu le milieu de la planche
  const [PASSES, FORTH] = [[0.1, 8.1], 190]
  const part = (t: number) => t - PASSES[t < PASSES[1] ? 0 : 1]
  const pose = (u: number) => headAt(DOWN * (step(u, 1.6, 2.5) - step(u, 5.1, 6)), FORTH * step(u, 0.7, 1.5) + (BACK - FORTH) * step(u, 2.7, 4.2) - BACK * step(u, 5.1, 6))
  // tout tourne autour du milieu de la planche ; ses morceaux sont posés depuis lui
  const wood = new THREE.Group()
  const [kept, cut] = [piece(half, right), piece(-left, -half)]
  const COLUMNS = 80
  const wide = deep / COLUMNS
  const thin = Array.from({ length: COLUMNS }, (_, i) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(STOCK.kerf, 1, wide), pine)
    o.position.z = (i + 0.5) * wide - deep / 2
    return o
  })
  wood.add(kept, cut, ...thin)
  const home = cut.position.x
  /** Hauteur de bois laissée par une passe, à `at` du guide. */
  const under = (at: number, u: number) => {
    let y = high
    for (let n = 0; n <= 40; n++) {
      const now = Math.min(u, 1.6 + (n * 2.6) / 40)
      const { hub } = pose(now)
      const reach = R * R - (at - hub[0]) ** 2
      if (reach > 0) y = Math.min(y, hub[1] - Math.sqrt(reach))
    }
    return Math.max(0, y)
  }
  const spray = PASSES.map((from) => dust(110, 3, from + 2.1, from + 4.2, (t) => [0, high, SAW.fence + pose(t - from).hub[0] - 20], (i) => [(chance(i, 1) - 0.5) * 160, 60 + chance(i, 2) * 220, -200 - chance(i, 3) * 260]))
  const group = new THREE.Group()
  group.add(wood, ...spray.map((d) => d.mesh))
  return {
    group, wood: [kept, cut], rest,
    at: (t) => {
      const [first, second] = PASSES.map((from) => t - from)
      thin.forEach((o, i) => {
        const at = (i + 0.5) * wide
        // la deuxième passe entame l'autre face, depuis l'autre bord
        const [top, low] = [under(at, first), high - under(deep - at, second)]
        o.visible = top - low > 0.5
        o.scale.y = Math.max(0.5, top - low)
        o.position.y = (top + low - high) / 2
      })
      // elle sort devant la scie, se retourne, et revient
      const turn = Math.PI * step(t, 6.8, 7.8)
      const out = 200 * (1 - step(t, 0, 0.7)) + 650 * (step(t, 6.2, 6.9) - step(t, 7.7, 8.5))
      wood.rotation.x = -turn
      wood.position.set(0, (high / 2) * Math.abs(Math.cos(turn)) + (deep / 2) * Math.sin(turn), z + out)
      cut.position.x = home - side * 130 * step(t, 14.3, 15.1)
      for (const d of spray) d.at(t)
      const u = part(t)
      return put(pose(u), spun(first, 0.9, 4.4, 25) + spun(second, 0.9, 4.4, 25), step(u, 1.6, 2.4) - step(u, 5.1, 5.9))
    },
  }
}

// ---- perceuse : le mandrin descend, sur ses 90 mm de course au plus ----
const TRAVEL = 82
const BIT = 120
export const createDrilling = (chunks: Map<string, THREE.Object3D>, pine: THREE.Material): Demo => {
  const { keep, home, rest } = holder(chunks, 'Perceuse')
  const [chuck, wheel] = ['mandrin rapide', 'volant'].map(keep)
  const { long, high, deep, scrap, bit } = STOCK.drilled
  const [z, low] = [DRILL.column + DRILL.reach, DRILL.chuck + 78]
  const [steel, group] = [paint(0xb4babf, 0.3, 0.8), new THREE.Group()]
  const base = block([-130, 0, z - 45], [130, scrap, z + 45], pine)
  const wood = new THREE.Group()
  // percé dès le début ; un bouchon de bois remplit le trou, et la mèche le raccourcit
  const body = block([-long / 2, 0, -deep / 2], [long / 2, high, deep / 2], pine, null, [{ at: [0, high, 0], axis: 1, out: 1, radius: bit, depth: high, through: true }])
  const plug = rod(paint(0xdcb67c, 0.8), bit, [0, 0, 0], [0, 1, 0])
  wood.add(body, plug)
  const tool = new THREE.Group()
  tool.add(rod(steel, bit, [0, DRILL.chuck - BIT + 4, 0], [0, DRILL.chuck, 0]), rod(steel, 0.5, [0, DRILL.chuck - BIT, 0], [0, DRILL.chuck - BIT + 4, 0], bit))
  // ses goujures, pour la voir tourner
  const flutes = [0, 1].map((k) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => new THREE.Vector3(bit * Math.cos(i * 0.6 + k * Math.PI), DRILL.chuck - BIT + 5 + i * 2, bit * Math.sin(i * 0.6 + k * Math.PI)))), 80, 0.9, 5), paint(0x4a4f54, 0.5, 0.5)))
  tool.add(...flutes)
  const quill = rod(steel, 13, [0, 0, 0], [0, 1, 0])
  const drop = (t: number) => 14 * step(t, 0.9, 1.4) + (TRAVEL - 14) * (step(t, 1.4, 2.6) * 0.55 + step(t, 2.8, 3.8) * 0.45) - TRAVEL * step(t, 4, 4.8)
  const chips = dust(90, 3.5, 1.5, 3.8, () => [0, scrap + high + 3, z], (i) => [(chance(i, 1) - 0.5) * 220, 60 + chance(i, 2) * 120, (chance(i, 3) - 0.5) * 220])
  group.add(base, wood, tool, quill, chips.mesh)
  return {
    group, wood: [base, wood], rest,
    at: (t) => {
      const d = drop(t)
      const turn = -spun(t, 0.6, 4.6, 18)
      chuck.position.copy(home(chuck).p).y -= d
      // de 90 mm de course en trois quarts de tour, estimé
      swing(wheel, home(wheel).p, (-d / 90) * 1.5 * Math.PI, [DRILL.column + 55, low + 185], [DRILL.column + 55, low + 185])
      tool.position.set(0, -d, z)
      tool.rotation.y = turn
      quill.position.set(0, low - d / 2, z)
      quill.scale.y = Math.max(1, d)
      const deepest = t < 4 ? d : TRAVEL
      const left = Math.max(0, Math.min(high, DRILL.chuck - BIT - deepest - scrap))
      plug.visible = left > 0.5
      plug.scale.y = Math.max(0.5, left)
      plug.position.y = left / 2
      // à la fin, le chevron vient devant et se lève : on voit à travers le trou
      const show = step(t, 5, 6)
      wood.position.set(0, scrap + 130 * show, z + 260 * (1 - step(t, 0, 0.6)) + 190 * show)
      wood.rotation.x = 1.1 * show
      chips.at(t)
      return [0, 0, 0]
    },
  }
}

// ---- raboteuse : la tête descend, puis la planche passe dessous ----
/** `from`, `to` : le milieu du bois au début et à la fin ; `pass` : durée du passage. */
export const createPlaning = (chunks: Map<string, THREE.Object3D>, { long, wide, rough, planed } = STOCK.board, [from, to] = [640, -640], pass = 5): Demo => {
  const { keep, home, rest } = holder(chunks, 'Raboteuse')
  const head = ['tête de rabotage, en haut', 'interrupteur', 'blocage de la tête', 'repère de hauteur', 'sortie des copeaux'].map(keep)
  const group = new THREE.Group()
  const [z, fall] = [PLANER.center, PLANER.pass[1] - planed]
  const slice = (m: THREE.Material) => box(m, [-0.5, 0, z - wide / 2], [0.5, 1, z + wide / 2])
  const [before, after] = [slice(paint(0xa98257, 0.95)), slice(paint(0xeccf98, 0.55))]
  group.add(before, after)
  const stretch = (o: THREE.Mesh, a: number, b: number, high: number) => {
    o.visible = b - a > 0.5
    o.scale.set(Math.max(0.5, b - a), high, 1)
    o.position.set((a + b) / 2, high / 2, z)
  }
  return {
    group, wood: [before, after], rest,
    at: (t) => {
      const down = fall * (step(t, 0, 1.4) - step(t, pass + 2.6, pass + 4))
      for (const o of head) o.position.copy(home(o).p).y -= down
      // de droite à gauche, à vitesse constante
      const x = from + (to - from) * THREE.MathUtils.clamp((t - 1.6) / pass, 0, 1)
      const [a, b] = [x - long / 2, x + long / 2]
      stretch(before, Math.max(0, a), b, rough)
      stretch(after, a, Math.min(0, b), planed)
      return [0, -down, 0]
    },
  }
}
/** La machine d'une place, prête à travailler ; rien pour l'affleureuse. */
export const createWork = (work: Work, chunks: Chunk[], pine: THREE.Material): Demo => {
  const named = new Map(chunks.map(({ what, object }) => [what, object as THREE.Object3D]))
  const reach = STOCK.raw.long / 2 + 140
  const make: Record<Work, () => Demo> = {
    couper: () => createSawing(named, pine),
    'couper-long': () => createSawing(named, pine, STOCK.end, true),
    'couper-droite': () => createSawing(named, pine, STOCK.start, true),
    'couper-large': () => createWideSawing(named, pine),
    'couper-large-gauche': () => createWideSawing(named, pine, -1),
    percer: () => createDrilling(named, pine),
    raboter: () => createPlaning(named),
    'raboter-long': () => createPlaning(named, STOCK.raw, [reach, -reach], 9),
  }
  return make[work]()
}
/** Fait suivre à un tuyau ou à un câble son bout déplacé de `by` : tout le début s'étire, de moins en moins, sur `reach` mm. */
export const follow = (way: readonly P3[], by: P3, reach: number): P3[] => {
  let gone = 0
  return way.map((p, i) => {
    if (i) gone += Math.hypot(...p.map((v, k) => v - way[i - 1][k]))
    const k = 1 - THREE.MathUtils.smoothstep(gone, 0, reach)
    return p.map((v, n) => v + by[n] * k) as P3
  })
}
