import { along, CONTACT, contactEnd, MOTOR_PLUG, motorEnd, COILS, PAIR, SOCKETS, type End, type Vec } from '#lib/hardware'
import { BELT, BOX, boxAt, MOTOR_Y, motorX, outOf, railOf, socketX, SWITCH_AT, type Side } from './fence.ts'
import { PANEL, PLAY, RAIL_X, TALL, type Layout } from './layout.ts'

export interface Cable {
  /** Même nom que dans `docs/guide.md`. */
  from: string
  /** Prise de la carte. */
  socket: string
  r: number
  way: Vec[]
  ends: End[]
  /** Rail qui porte le premier bout, et nombre de points du trajet qui montent avec lui. */
  rides?: { side: Side; count: number }
}

/** Câbles du kit moteur, du rail à la carte. Aucun ne bouge quand le guide avance. */
export const cables = (l: Layout): Cable[] => {
  const [bx, by, bz] = boxAt(l)
  const [x1, xm] = [RAIL_X.to(l), motorX(l)]
  const post = l.right - 74 // face gauche des poteaux de droite
  // `front` : juste devant la boîte de la carte, au ras des poteaux
  const [front, rear] = [l.posts[2].to[2] - 3.5, l.end - 7]
  // ---- côté carte : devant les composants, depuis le dessous de la boîte ----
  const [pin, plug, grip, slot] = [11.2, 7.25, 26, 17].map((n) => bz + BOX.board + n)
  const OUT: Vec = [0, 0, 1]
  const boardMotor = (name: 'X' | 'Y1'): End => {
    const { y, step, [name]: x0 } = SOCKETS.motors
    const [x, up] = [bx + socketX(name), by - y]
    return { matters: COILS, pins: [0, 1, 2, 3].map((i): Vec => [bx + x0 + i * step, up, pin]), out: OUT, grip: [x, up, grip], plug: { at: [x, up, plug], size: [10, 4, 8.5] } }
  }
  const boardContact = (name: 'X' | 'Y'): End => {
    const [x, s, g] = [bx + SOCKETS.contacts[name], by - SOCKETS.contacts.signal, by - SOCKETS.contacts.ground]
    return { matters: PAIR, pins: [[x, s, pin], [x, g, pin]], out: OUT, grip: [x, g, grip], plug: { at: [x, g, plug], size: [4, 7.4, 8.5] } }
  }
  const rise = ({ grip: [x, y, z] }: End, from: number): Vec[] => [[x, from, slot], [x, by - 50, slot], [x, by - 38, z], [x, y, z]]
  // ---- côté rail ----
  const railMotor = (side: Side): End => {
    const face: Vec = [xm - MOTOR_PLUG.face, MOTOR_Y - MOTOR_PLUG.down, railOf(l, side) + outOf(side) * BELT.off]
    return motorEnd(face, [-1, 0, 0], [0, 0, -1], [5, 4, 13.6])
  }
  const railContact = (side: Side): End => {
    const out: Vec = [0, 0, outOf(side)]
    const centre: Vec = [x1 - CONTACT.plug, SWITCH_AT.y, railOf(l, side) + outOf(side) * SWITCH_AT.off]
    return contactEnd(along(centre, out, CONTACT.edge), out, [0, 1, 0], [4.6, 8.4, 5])
  }
  // `up` : juste sous la poutre basse de devant
  const [low, side, up] = [by - 60, post - 61, by - BOX.up - TALL / 2 - 4.5]

  // dessus des poutres de niveau : les câbles de devant passent juste au-dessus
  const over = -PANEL - TALL - PLAY
  const frontMotor = (): Cable => {
    const [a, b] = [railMotor('devant'), boardMotor('X')]
    const [x, y, z] = a.grip
    return { from: 'Moteur de devant', socket: 'X-Motor', r: 2.5, ends: [a, b], rides: { side: 'devant', count: 1 }, way: [[x, y, z], [x - 6, over + 9, z], [post - 71, over + 9, front], [post - 71, low - 18, front], [b.grip[0], low - 18, front], ...rise(b, low - 18)] }
  }
  const frontContact = (): Cable => {
    const [a, b] = [railContact('devant'), boardContact('X')]
    const [x, y, z] = a.grip
    return { from: 'Contact de devant', socket: 'fin de course X', r: 1.4, ends: [a, b], rides: { side: 'devant', count: 2 }, way: [[x, y, z], [x1 + 10, y, z + 6], [x1 + 10, over + 2, z + 6], [post - 64, over + 2, front], [post - 64, low - 25, front], ...rise(b, low - 25)] }
  }
  // ceux de derrière longent la poutre haute de côté, puis la poutre de niveau de droite, et passent sous la poutre basse de devant
  const rearMotor = (): Cable => {
    const [a, b] = [railMotor('derrière'), boardMotor('Y1')]
    const [x, y, z] = a.grip
    return {
      from: 'Moteur de derrière', socket: 'Y1', r: 2.5, ends: [a, b], rides: { side: 'derrière', count: 1 },
      way: [[x, y, z], [x, y - 25, rear], [x, -229, rear], [side, -229, rear], [side, -229, -380], [side, -165, -380], [side, -165, 200], [side, up, 200], [post - 71, up, 230], [post - 71, up, bz + 14], [post - 71, low - 39, bz + 14], ...rise(b, low - 39)],
    }
  }
  const rearContact = (): Cable => {
    const [a, b] = [railContact('derrière'), boardContact('Y')]
    const [x, y, z] = a.grip
    return {
      from: 'Contact de derrière', socket: 'fin de course Y', r: 1.4, ends: [a, b], rides: { side: 'derrière', count: 2 },
      way: [[x, y, z], [x1 + 10, y, z - 6], [x1 + 10, -121, z - 6], [x1 + 10, -121, rear - 12], [side, -121, rear - 12], [side, -234, rear - 12], [side, -234, -375], [side, -170, -375], [side, -170, 194], [side, up - 5.5, 194], [post - 64, up - 5.5, 230], [post - 64, up - 5.5, bz + 14], [post - 64, low - 46, bz + 14], ...rise(b, low - 46)],
    }
  }
  const power = (): Cable => {
    const { x, z, top, length } = jackAt(l)
    const floor = l.floor + 3
    return { from: 'Câble 20 V', socket: 'POWER', r: 2.2, ends: [], way: [[x, top - length, z], [x, floor, z], [x, floor, front + 15], [l.right + 60, floor, front + 15]] }
  }
  return [frontMotor(), rearMotor(), frontContact(), rearContact(), power()]
}
/** Fiche ronde de l'alimentation : axe, et bout d'où sort le câble. */
export const jackAt = (l: Layout) => {
  const [bx, by, bz] = boxAt(l)
  return { x: bx + SOCKETS.power[0], z: bz + BOX.board + 6.7, top: by - SOCKETS.power[1], length: 30, radius: 4.2 }
}
