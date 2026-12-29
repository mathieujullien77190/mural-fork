import { VACUUM } from './calc/layout.ts'
import { box, collect, paint, pipe, rod, sides, type Chunk } from './shapes.ts'

const M = { yellow: paint(0xf5c400, 0.5), black: paint(0x232528, 0.6), steel: paint(0xc3c8cc, 0.25, 0.85), grey: paint(0x5b6065, 0.6) }

/** Aspirateur Kärcher WD 6 P S, d'après les photos de sa fiche. Origine : au sol, au milieu ; devant vers soi. Encombrement de la fiche, le reste estimé. */
export const createVacuum = (): Chunk[] => {
  const { out, add } = collect('Aspirateur')
  const [w, d, h] = [VACUUM.width / 2, VACUUM.depth / 2, VACUUM.height]
  // roulettes, puis embase
  add('roulettes', ...sides.flatMap((k) => [-1, 1].map((n) => rod(M.black, 25, [k * (w - 45) - 11, 25, n * (d - 40)], [k * (w - 45) + 11, 25, n * (d - 40)]))))
  add('embase', box(M.yellow, [-w, 52, -d + 60], [w, 92, d - 60]), box(M.yellow, [-w + 50, 52, -d], [w - 50, 92, d]), rod(M.yellow, 165, [0, 92, 0], [0, 135, 0], 150))
  // cuve en inox, ses joncs, le bouchon de vidange
  add('cuve de 30 L', rod(M.steel, 146, [0, 135, 0], [0, 405, 0], 152), ...[230, 250].map((y) => rod(M.steel, 154, [0, y, 0], [0, y + 5, 0])), rod(M.black, 24, [0, 165, 140], [0, 165, 162]))
  // tête : la prise de l'outil et le bouton devant, le bouton de décolmatage dessus
  add('tête', rod(M.black, 160, [0, 405, 0], [0, 450, 0]), rod(M.yellow, 160, [0, 450, 0], [0, 565, 0], 140), box(M.black, [-105, 490, 100], [105, 560, 158]), rod(M.grey, 24, [-60, 525, 158], [-60, 525, 163]), rod(M.yellow, 24, [60, 525, 158], [60, 525, 172]), box(M.grey, [-30, 565, -90], [30, 576, -45]))
  add('poignée', pipe(M.black, 13, [[-125, 520, 0], [-125, 620, 0], [-80, h - 26, 0], [80, h - 26, 0], [125, 620, 0], [125, 520, 0]]))
  // flexible rangé : de la cuve, autour de la tête
  add('flexible de 3,5 m', pipe(M.grey, 19, [[0, 350, 150], [-40, 352, 186], [-120, 400, 150], [-160, 440, 60], [-160, 470, -60], [-110, 500, -160], [0, 510, -186], [110, 500, -160], [160, 470, -40]]))
  return out
}
