import { advice, edge, free, type Live, measures, START, status, STEPS, type Tone } from './state.ts'

// L'écran de l'application : deux mesures et leurs boutons, dessinés sur un canevas. Le même pour le vrai téléphone et pour celui de la vue 3D.

export type Zone = { do: 'reglages' | 'serrure' | 'zero' } | { do: 'pas'; step: number } | { do: 'bouge'; axis: 'height' | 'fence'; sign: 1 | -1 }
const TONES: Record<Tone, string> = { ok: '#3ecf73', move: '#ffb52e', bad: '#ff5a4f', off: '#8fa1b3' }
const [DARK, LIGHT, GREY] = ['#10161d', '#ffffff', '#a9b8c6']

/** `settings` : avec le bouton des réglages (fraise montée, adresse) ; pas sur le téléphone de la vue 3D, où il ne servirait à rien. */
export const createScreen = (paper: HTMLCanvasElement, settings = true) => {
  const found = paper.getContext('2d')
  if (!found) throw new Error('canevas 2D indisponible')
  const pen = found
  let live: Live = START
  let zones: { zone: Zone; x: number; y: number; w: number; h: number }[] = []

  const paint = () => {
    // dessiné pour 1024 × 485, puis agrandi ; en longueur, les deux moitiés s'écartent
    const s = Math.min(paper.height / 485, paper.width / 900)
    const [W, H] = [paper.width / s, paper.height / s]
    pen.setTransform(s, 0, 0, s, 0, 0)
    pen.fillStyle = DARK
    pen.fillRect(0, 0, W, H)
    zones = []
    const font = (px: number, weight = 600) => {
      pen.font = `${weight} ${px}px system-ui, Roboto, sans-serif`
    }
    const write = (text: string, x: number, y: number, color: string, align: CanvasTextAlign = 'left', most?: number) => {
      pen.fillStyle = color
      pen.textAlign = align
      pen.fillText(text, x, y, most)
    }
    const button = (zone: Zone | null, text: string, x: number, y: number, w: number, h: number, back: string, ink: string, px: number) => {
      pen.fillStyle = back
      pen.beginPath()
      pen.roundRect(x, y, w, h, 14)
      pen.fill()
      font(px, 700)
      write(text, x + w / 2, y + h / 2 + px * 0.35, ink, 'center', w - 20)
      if (zone) zones.push({ zone, x, y, w, h })
    }

    // en haut : état, pas, réglages
    const { text, tone } = status(live)
    pen.fillStyle = TONES[tone]
    pen.beginPath()
    pen.arc(34, 38, 9, 0, 2 * Math.PI)
    pen.fill()
    font(24, 700)
    write(text, 52, 46, LIGHT, 'left', W / 2 - 110)
    font(20, 600)
    write('Pas', W - 446, 45, GREY, 'right')
    STEPS.forEach((step, i) => {
      const on = step === live.step
      button({ do: 'pas', step }, step.toLocaleString('fr-FR'), W - 434 + i * 88, 10, 80, 56, on ? '#e8eef4' : '#26323e', on ? DARK : LIGHT, 24)
    })
    // dit ce qu'il règle : la fraise montée ; sans carte, son adresse
    if (settings) button({ do: 'reglages' }, live.known ? `Fraise ${live.bit.toLocaleString('fr-FR')}` : 'Adresse', W - 170, 10, 156, 56, '#26323e', LIGHT, 22)

    // deux moitiés : la fraise, la butée
    const half = W / 2
    const open = free(live)
    const extra = [live.probe ? 'touche la plaque de zéro' : live.known && live.stale ? 'fraise changée : refais son zéro' : '', edge(live)]
    measures(live).forEach(({ name, value, note }, i) => {
      const x = i * half + 24
      const color = ['#ffd23f', '#5cc8ff'][i]
      font(26, 700)
      write(name, x, 112, color)
      font(20, 500)
      const square = i === 1 && settings && live.known
      write(note, x + 120, 112, GREY, 'left', half - (square ? 330 : 160))
      if (square) button({ do: 'zero' }, 'Mettre à 0', W - 170, 80, 156, 50, '#26323e', LIGHT, 22)
      const big = Math.min(124, half * 0.27)
      font(big, 700)
      write(value, x, 226, live.known ? LIGHT : '#5d6c7b')
      const after = x + pen.measureText(value).width + 10
      font(28, 600)
      write('mm', after, 226, '#8fa1b3')
      font(20, 600)
      write(extra[i], x, 266, i ? GREY : live.probe ? '#3ecf73' : '#ffb52e', 'left', half - 40)
      const w = (half - 60) / 2
      const axis = i ? 'fence' : 'height'
      for (const [k, label, sign] of i ? ([[0, 'Avancer', -1], [1, 'Reculer', 1]] as const) : ([[0, 'Descendre', -1], [1, 'Monter', 1]] as const)) {
        button(open ? { do: 'bouge', axis, sign } : null, label, x + k * (w + 12), 286, w, 98, open ? color : '#1d2731', open ? DARK : '#5d6c7b', 28)
      }
    })
    pen.fillStyle = '#2c3947'
    pen.fillRect(half - 1, 90, 2, 294)

    // en bas : une seule chose à la fois. L'application ne commande pas la fraise : ce bouton bloque ou débloque les autres
    const y = H - 86
    const bar = (zone: Zone | null, label: string, back: string, ink: string) => button(zone, label, 14, y, W - 28, 72, back, ink, 25)
    if (!live.known) bar(null, advice(live), tone === 'bad' ? '#ff5a4f' : '#ffb52e', DARK)
    else if (live.say) bar(null, live.say, '#ffb52e', DARK)
    else if (live.ready) bar({ do: 'serrure' }, 'Je lance la fraise : bloquer les boutons', '#3ecf73', DARK)
    else bar({ do: 'serrure' }, 'J’ai arrêté la fraise : débloquer les boutons', '#ff5a4f', DARK)
  }
  paint()
  return {
    set: (next: Live) => {
      live = next
      paint()
    },
    resize: (w: number, h: number) => {
      ;[paper.width, paper.height] = [Math.max(1, Math.round(w)), Math.max(1, Math.round(h))]
      paint()
    },
    /** Bouton sous le doigt, en parts de l'écran depuis le coin en haut à gauche. */
    at: (u: number, v: number): Zone | null => {
      const s = Math.min(paper.height / 485, paper.width / 900)
      const [x, y] = [(u * paper.width) / s, (v * paper.height) / s]
      return zones.find((z) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h)?.zone ?? null
    },
  }
}
