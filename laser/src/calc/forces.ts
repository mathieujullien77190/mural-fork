import { BARS, BEAM, HGR, LID, MGN, MODULE, MOTOR, PLATE, PULLEY, SIDE, SLAT, STRUT, WOOD } from './layout.ts'
import { MACHINE } from './motion.ts'

/** Alu et acier (N/mm²). */
const [ALU, STEEL] = [70000, 210000]
const G = 9.81
/** Masse des profilés (kg/m) et inertie du 40 × 80 debout (mm⁴) : ordres de grandeur des versions légères, à prendre sur la fiche de celui que tu achètes. */
export const WEIGHT = { '40x80': 2.4, '40x40': 1.5, '20x40': 0.8, '20x20': 0.5 } as const
const INERTIA = 650000
/** Alu : kg par mm³. */
const DENSITY = 2.7e-6
/** Courant que les pilotes de la carte donnent sans souffler dessus (A) ; part du couple gardée en mouvement. */
export const DRIVER = { amps: 1.2, moving: 0.5 } as const
/** Frottement de quatre chariots à billes et leurs joints (N) : supposé. */
const FRICTION = { beam: 24, head: 8 } as const

export const forces = () => {
  const plates = 2 * 2 * PLATE.half * PLATE.thick * (PLATE.z[1] - PLATE.z[0]) * DENSITY
  // tête : module, deux plaques, chariots, chaîne, tuyau
  const head = MODULE.mass + 0.45 + 4 * 0.054 + 0.4
  const beam = (WEIGHT['40x80'] * BEAM.length) / 1000 + (2 * 0.65 * MGN.length) / 1000 + plates + 3 * MOTOR.mass + 4 * 0.18 + 0.9
  const moving = beam + head
  const pull = (MOTOR.torque * DRIVER.amps) / MOTOR.amps / PULLEY.radius
  const a = MACHINE.acceleration / 1000
  const E = 48 * ALU * INERTIA
  const spanX = SIDE.length - 40
  const spanZ = 2 * SIDE.z
  // lame : son poids et sa part d'une plaque de 15 mm, 650 kg/m³
  const load = ((SLAT.thick * SLAT.height * 7.85e-6 + SLAT.pitch * WOOD.thick * 0.65e-6) * G)
  const slat = (5 * load * SLAT.length ** 4) / (384 * STEEL * ((SLAT.thick * SLAT.height ** 3) / 12))
  const sheet = 2.004 * 1.18 + 2.004 * 0.3
  const lid = sheet * LID.sheet * 2.7 + (BARS.filter((b) => b.group === 'capot').reduce((n, b) => n + b.length, 0) / 1000) * WEIGHT['20x20'] + 0.8
  // capot fermé : ce que ses vérins portent, autour de la charnière
  const foot = [STRUT.foot[1] - LID.hinge, STRUT.foot[0] - LID.top]
  const arm = (STRUT.along * -foot[1]) / Math.hypot(foot[0] - STRUT.along, foot[1])
  const torque = lid * G * 0.62
  return {
    head, beam, moving, pull,
    effortX: (moving * a + FRICTION.beam) / (2 * pull * DRIVER.moving),
    effortZ: (head * a + FRICTION.head) / (pull * DRIVER.moving),
    /** Flexions (mm) : poutre sous la tête et son propre poids, longeron sous la moitié de tout ça, lame sous le bois. */
    sagBeam: (head * G * spanZ ** 3) / E + (5 * ((WEIGHT['40x80'] + 1.3) / 1000) * G * spanZ ** 4) / (8 * E),
    sagSide: ((moving / 2) * G * spanX ** 3) / E,
    sagSlat: slat,
    /** Poutre courbée par l'élan de la tête, dans son sens mince (quatre fois moins raide). */
    sway: (head * a * spanZ ** 3) / (E / 4),
    lid,
    /** Force à la main au bord du capot fermé (kg), vérins compris. */
    lift: (torque - (2 * STRUT.force * arm) / 1000) / 1.18 / G,
    frame: BARS.reduce((n, b) => n + (b.length / 1000) * WEIGHT[b.size], 0) + (2 * 1.45 * HGR.length) / 1000,
  }
}
