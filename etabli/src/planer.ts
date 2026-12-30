import * as THREE from 'three'
import { PLANER } from './calc/machines.ts'
import { CENTRE_PLUG as PLUG, POWER_STRIP } from './calc/power.ts'
import { cable, plug } from './power.ts'
import { rounded } from '#lib/hardware'
import { box, collect, link, paint, pair, rod, sides, slab, type Chunk } from './shapes.ts'

const M = { cast: paint(0xc3c8cb, 0.45, 0.4), steel: paint(0xb4babf, 0.3, 0.8), green: paint(0x14563a, 0.55), dark: paint(0x1b3b2d, 0.6), black: paint(0x232528), red: paint(0xd02b20, 0.5), yellow: paint(0xeab51e), white: paint(0xf2f3f2) }

/**
 * Metabo DH 330, avec ses rallonges d'origine, tête en haut, d'après les photos de sa fiche. Dessinée dans son repère : x sa largeur, y depuis sa table, z vers l'entrée du bois ;
 * puis tournée d'un quart de tour : entrée à droite de l'établi, sortie à gauche.
 */
export const createPlaner = (folded = false): Chunk[] => {
  const { out, add } = collect('Raboteuse')
  const [half, foot, top] = [PLANER.width / 2, -PLANER.table, PLANER.height - PLANER.table]
  const [pass, high] = [PLANER.pass[0] / 2, PLANER.pass[1]]
  add('socle', ...pair(M.cast, [180, foot + 18, -180], [half - 2, -38, 180]), ...sides.flatMap((k) => pair(M.cast, [200, foot, Math.min(k * 120, k * 185)], [half, foot + 18, Math.max(k * 120, k * 185)])), box(M.cast, [-180, foot + 30, -140], [180, -24, 140]))
  add('table', box(M.steel, [-pass, -24, -PLANER.bed / 2], [pass, 0, PLANER.bed / 2]))
  // ses rallonges d'origine : ouvertes, au ras de sa table ; relevées pour la ranger, dessinées à peu près
  const open = PLANER.open / 2
  if (folded) add('rallonges relevées', ...sides.map((k) => box(M.steel, [-pass, 0, Math.min(k * 166, k * 180)], [pass, open - PLANER.bed / 2, Math.max(k * 166, k * 180)])))
  else add('rallonges', ...sides.flatMap((k) => [box(M.steel, [-pass, -14, Math.min(k * (PLANER.bed / 2 + 1), k * open)], [pass, 0, Math.max(k * (PLANER.bed / 2 + 1), k * open)])]))
  add('montants', ...pair(M.dark, [192, -38, -150], [half - 10, 330, 150]), ...sides.flatMap((k) => pair(M.steel, [172, -20, k * 95 - 8], [188, 340, k * 95 + 8])))
  add('capot', ...pair(M.cast, [188, 330, -158], [half, 392, 158]), box(M.cast, [-188, 345, -118], [188, 398, 118]), ...[-70, 0, 70].map((z) => box(M.steel, [-165, 398, z - 9], [165, 404, z + 9])))
  add('tête de rabotage, en haut', box(M.green, [-166, high + 42, -112], [166, high + 150, 118]), box(M.cast, [-168, high, -120], [168, high + 42, 126]), box(M.black, [20, high + 6, 126], [92, high + 40, 129]), box(M.white, [26, high + 10, 129], [86, high + 36, 130]))
  add('interrupteur', box(M.yellow, [-150, high + 58, 118], [-92, high + 128, 126]), box(M.green, [-138, high + 94, 126], [-104, high + 118, 132]), box(M.red, [-138, high + 66, 126], [-104, high + 92, 134]))
  add('blocage de la tête', box(M.black, [-150, high + 150, -8], [150, high + 162, 8]), box(M.red, [-170, high + 162, 22], [10, high + 170, 42]), rod(M.red, 20, [10, high + 160, 32], [10, high + 174, 32]))
  add('échelle', box(M.white, [198, 20, 150], [232, 210, 151.5]))
  add('repère de hauteur', box(M.red, [180, high - 4, 151.5], [226, high + 6, 156]))
  add('manivelle', rod(M.black, 17, [232, 392, 60], [232, 414, 60]), box(M.black, [222, 402, -20], [242, 414, 60]), rod(M.red, 11, [232, 414, -14], [232, top, -14], 13))
  add('clé de réglage', slab(M.red, link([40, 90], 16, [40, 300], 11), -half + 1, -half + 9))
  add('sortie des copeaux', box(M.black, [-140, high + 50, -168], [150, high + 120, -112]), rod(M.black, 50, [100, high + 86, -150], [100, high + 86, -205]))
  for (const { object } of out) {
    object.rotation.y = Math.PI / 2
    object.position.set(0, 0, PLANER.center)
  }
  // son câble, déjà dans le repère de l'établi : derrière elle, devant son tuyau et au-dessus de lui, à la même prise que la scie
  add('câble', cable(rounded([[-90, 200, -575], [-90, 200, -586], [-90, 160, -586], [-190, 160, -586], [-236, 112, PLUG[2]], [-300, PLUG[1], PLUG[2]], PLUG], 25, 6) as [number, number, number][], 'lead'), ...plug(PLUG[0] - POWER_STRIP.plug.long, PLUG[1], PLUG[2], 1))
  return out
}
