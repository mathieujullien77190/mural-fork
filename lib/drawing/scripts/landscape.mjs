// node lib/drawing/scripts/landscape.mjs  →  lib/drawing/drawings/montagne.json
// Paysage d'exemple, calculé : montagnes éclairées par la gauche, lac qui les reflète, sapins. Aucun tirage : toujours le même. Le relief est calculé en quatre encres (noir, bleu, rouge, vert), puis chacune est rendue en hachures.

import { gridTone, hatch } from '../hatch.ts'
import { inOrder, save } from './save.mjs'

const RATIO = 0.7
/** Une couleur par feutre ; angle de ses hachures, pour que deux encres ne tombent pas sur la même ligne. */
const INKS = [['#141416', 0], ['#1c56b8', 17], ['#c8282d', -24], ['#1f8a4c', 38]]

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = (a, b, v) => {
  const k = clamp((v - a) / (b - a))
  return k * k * (3 - 2 * k)
}
const random = (i, j) => {
  let h = Math.imul(i, 374761393) + Math.imul(j, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
const noise = (x, y) => {
  const [i, j] = [Math.floor(x), Math.floor(y)]
  const f = (v) => v * v * v * (v * (v * 6 - 15) + 10)
  const [a, b] = [f(x - i), f(y - j)]
  return (random(i, j) * (1 - a) + random(i + 1, j) * a) * (1 - b) + (random(i, j + 1) * (1 - a) + random(i + 1, j + 1) * a) * b
}
/** Crêtes vives : bruit replié sur lui-même, de plus en plus fin. */
const ridges = (x, y, octaves) => {
  let [sum, size, weight] = [0, 0.5, 1]
  for (let k = 0; k < octaves; k++) {
    const r = (1 - Math.abs(2 * noise(x, y) - 1)) ** 2
    sum += r * size * weight
    weight = clamp(r * 1.6)
    size *= 0.5
    ;[x, y] = [1.62 * x + 1.18 * y + 7.3, -1.18 * x + 1.62 * y + 3.1]
  }
  return sum
}
const PEAKS = [[-0.35, 9.5, 3.5, 1.9], [2.7, 11, 2.7, 2], [-3.9, 10, 2.7, 2.1], [5.6, 10, 2.3, 2], [-6.5, 11, 2.6, 2.2]]
/** Hauteur du terrain ; l'eau est à 0. */
const ground = (x, z, octaves) => {
  let peak = 0
  for (const [px, pz, h, r] of PEAKS) peak = Math.max(peak, h * Math.exp(-((Math.hypot(x - px, (z - pz) * 0.8) / r) ** 1.25)))
  const shore = smooth(5.2, 8, z + 0.5 * Math.sin(x * 1.3))
  return shore * (peak * (0.62 + 0.55 * ridges(x * 0.75, z * 0.75, octaves)) + 0.34 * ridges(x * 0.8 + 9, z * 0.8, octaves)) - 0.06
}

const EYE = 0.85
const HORIZON = 0.405
const sky = (x, y) => {
  const cloud = smooth(0.5, 0.8, 0.65 * noise(x * 3.2 + 4, y * 13) + 0.35 * noise(x * 8, y * 30 + 5))
  const sun = Math.hypot(x - 0.2, y - 0.105)
  if (sun < 0.037) return [0, 0, 0.5, 0]
  // bleu en haut, rougi près du soleil et au ras des montagnes
  const warm = 0.3 * Math.exp(-sun * 8) + 0.1 * smooth(0.18, 0.4, y) * (1 - cloud)
  return [0, clamp(0.3 - 0.5 * y + 0.12 * cloud - 0.35 * Math.exp(-sun * 7)), clamp(warm), 0]
}
/** Encres vues le long d'un rayon parti de l'œil, `up` : pente du rayon. */
const look = (x, up) => {
  const side = (x - 0.5) * 1.25
  let z = 4.8
  let step = 0.05
  for (; z < 15; z += step) {
    const gap = EYE + up * z - ground(side * z, z, 5)
    if (gap < 0) break
    step = clamp(gap * 0.3, 0.012, 0.15)
  }
  if (z >= 15) return sky(x, HORIZON - up / 1.25)
  for (let k = 0; k < 6; k++) {
    step /= 2
    z += EYE + up * z < ground(side * z, z, 5) ? -step : step
  }
  const px = side * z
  const e = 0.018
  const h = ground(px, z, 7)
  const [dx, dz] = [(ground(px + e, z, 7) - h) / e, (ground(px, z + e, 7) - h) / e]
  const n = Math.hypot(dx, dz, 1)
  let light = clamp((0.78 * dx + 0.5 + 0.3 * dz) / n)
  // ombre portée : on remonte vers le soleil, à gauche
  let shade = 1
  for (let t = 0.06; t < 2.6; t *= 1.35) shade = Math.min(shade, clamp(0.5 + (6 * (h + t * 0.62 - ground(px - t * 0.75, z - t * 0.2, 4))) / t))
  light *= 0.25 + 0.75 * shade
  const snow = smooth(0.95, 1.5, h + 0.5 * noise(px * 5, z * 5) - 0.18 * Math.hypot(dx, dz))
  const rock = 0.94 - 0.62 * light
  const white = 0.62 - 0.85 * light
  const haze = smooth(6, 14, z) * 0.3
  // roche : noire à l'ombre, rouge au soleil ; neige : ombres bleues ; lointain bleuté
  const sunny = smooth(0.3, 0.7, light) * (1 - snow)
  const stone = rock * (1 - snow) * (1 - haze)
  return [clamp(stone * (1 - 0.6 * sunny)), clamp(Math.max(0, white) * snow * (1 - haze) + 0.35 * haze), clamp(0.5 * sunny * (1 - haze)), 0]
}

/** Mélange de deux listes d'encres. */
const mix = (a, b, k) => a.map((v, i) => v * (1 - k) + b[i] * k)

/** Sapin de pied (x, y), de hauteur h : noirceur, ou -1 à côté. */
const fir = (x, y, [fx, fy, h], seed) => {
  const k = (fy - y) / h // 0 au pied, 1 à la cime
  if (k < 0 || k > 1) return -1
  const u = (x - fx) / h
  if (Math.abs(u) < 0.012 + 0.012 * (1 - k)) return 0.97
  if (k < 0.07) return -1
  const rows = 13
  const tier = (1 - k) * rows
  const part = tier - Math.floor(tier)
  const reach = (0.02 + 0.2 * (1 - k) ** 0.85) * (0.42 + 0.58 * part) * (0.78 + 0.44 * random(Math.floor(tier) + seed * 31, u < 0 ? 1 : 2))
  if (Math.abs(u) > reach) return -1
  return 0.98 - 0.3 * smooth(0, 0.8, -u / reach) * part // côté soleil un peu plus clair
}
const FIRS = [[0.045, 0.69, 0.5], [0.135, 0.7, 0.36], [0.2, 0.705, 0.22], [-0.01, 0.7, 0.4], [0.955, 0.69, 0.43], [0.875, 0.705, 0.29], [1.01, 0.7, 0.35], [0.81, 0.71, 0.17]]

const scene = (x, y) => {
  for (let i = 0; i < FIRS.length; i++) {
    const t = fir(x, y, FIRS[i], i)
    // l'ombre, à droite, est doublée de noir
    if (t >= 0) return [0.45 * smooth(0.7, 0.98, t) * (x > FIRS[i][0] ? 1 : 0.35), 0, 0, 0.85 * t]
  }
  // berge du premier plan
  const bank = 0.665 - 0.075 * Math.abs(2 * x - 1) ** 2.2 + 0.012 * noise(x * 22, 3) + 0.006 * noise(x * 90, 8)
  if (y > bank) return [0.3 * noise(x * 40, y * 90), 0, 0, clamp(0.55 + 0.3 * noise(x * 60, y * 130))]
  const up = (HORIZON - y) * 1.25
  const far = -EYE / up // distance de l'eau sous ce point
  if (up >= 0 || far > 7.6 || ground((x - 0.5) * 1.25 * far, far, 5) > 0) return look(x, up)
  // eau : le paysage retourné, brouillé par les rides
  const depth = (y - HORIZON) / (0.67 - HORIZON)
  const ripple = noise(x * 16, 60 / (depth + 0.12)) - 0.5
  const mirror = look(x + ripple * 0.012 * depth, Math.max(0.002, -up - EYE * 0.17 + ripple * 0.06 * depth))
  const glint = smooth(0.7, 0.85, noise(x * 9 + 40, 95 / (depth + 0.15)))
  const water = mix(mirror, [0, 0.5, 0, 0], 0.35)
  return water.map((v, i) => clamp(v + (i === 1 ? 0.06 + 0.16 * depth : 0) - 0.4 * glint))
}

const [w, h] = [900, 900 * RATIO]
const grids = INKS.map(() => new Float32Array(w * h))
for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) scene((i + 0.5) / w, (j + 0.5) / w).forEach((v, k) => (grids[k][j * w + i] = clamp(v) ** 1.25))

// ---- contours : crêtes sur le ciel, soleil, sapins ----
const hidden = (x, y) => FIRS.some((f, i) => fir(x, y, f, i) >= 0)
const isSky = (x, y) => {
  const up = (HORIZON - y) * 1.25
  const side = (x - 0.5) * 1.25
  for (let z = 4.8; z < 15; z += 0.02) if (EYE + up * z < ground(side * z, z, 5)) return false
  return true
}
const outline = []
let ridge = []
for (let i = 0; i <= 700; i++) {
  const x = i / 700
  let [a, b] = [0.1, HORIZON]
  for (let k = 0; k < 11; k++) {
    const m = (a + b) / 2
    if (isSky(x, m)) a = m
    else b = m
  }
  if (hidden(x, a)) {
    if (ridge.length > 2) outline.push(ridge)
    ridge = []
  } else ridge.push([x, a])
}
if (ridge.length > 2) outline.push(ridge)
const sun = Array.from({ length: 61 }, (_, i) => [0.2 + 0.037 * Math.cos((i / 60) * 2 * Math.PI), 0.105 + 0.037 * Math.sin((i / 60) * 2 * Math.PI)])
const lines = [outline, [], [sun], []]

save('montagne', RATIO, INKS.map(([color, turn], k) => ({ color, strokes: inOrder([...lines[k], ...hatch(gridTone(grids[k], w, h), RATIO, 1 / 360, turn)]) })))
