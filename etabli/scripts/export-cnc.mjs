// Envoie toutes les découpes en contreplaqué de 3 mm de l'établi au projet CNC : écrit <cnc>/models/etabli.model.json (format `cnc-model`).
// npm run export-cnc:etabli                → fentes des gabarits de 1,2 mm, dans ../cnc
// npm run export-cnc:etabli -- 1.4         → fentes de 1,4 mm : 0.8, 1, 1.2 ou 1.4
// npm run export-cnc:etabli -- 1.4 D:/cnc  → un autre dossier
import { existsSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { SLOT, SLOTS } from '#lib/jigs'

const args = process.argv.slice(2)
const given = args.find((a) => /^\d+([.,]\d+)?$/.test(a))
const slot = given ? Number(given.replace(',', '.')) : SLOT
if (!SLOTS.includes(slot)) {
  console.error(`Fente de ${slot} mm : seulement ${SLOTS.join(', ')}, comme sur la pièce d'essai`)
  process.exit(1)
}
const cnc = resolve(args.find((a) => a !== given) ?? join(fileURLToPath(new URL('..', import.meta.url)), '../../cnc'))
if (!existsSync(join(cnc, 'models'))) {
  console.error(`Pas de dossier models dans ${cnc} : donne le chemin du projet CNC, npm run export-cnc:etabli -- ${slot} <dossier>`)
  process.exit(1)
}
const { cncPanels, FAMILIES } = await import('../src/calc/cnc.ts')
// largeur des lettres : celles de l'appli, pour centrer les textes
const { ARIAL_CAP, ARIAL_GLYPHS } = await import(pathToFileURL(join(cnc, 'src/core/fontArial.ts')).href)
const widthOf = ({ text, high, font }) => {
  if (!font) return ((4.4 * text.length - 1.2) * high) / 5.6
  const lost = [...text].filter((c) => !ARIAL_GLYPHS[c])
  if (lost.length) throw new Error(`« ${text} » : l'appli CNC n'a pas ${lost.join(' ')}`)
  return ([...text].reduce((n, c) => n + ARIAL_GLYPHS[c].a, 0) * high) / ARIAL_CAP + 0.5
}
const r3 = (v) => Math.round(v * 1000) / 1000
const panels = cncPanels(slot).map(({ words, ...p }) => ({
  ...p,
  ...(words.length ? { labels: words.map((w) => ({ text: w.text, x: r3(w.at[0] - widthOf(w) / 2), y: r3(w.at[1] - w.high / 2), h: r3(w.high), ...(w.font ? { font: w.font } : {}) })) } : {}),
}))
const names = FAMILIES.map((f) => f.name)
const model = {
  format: 'cnc-model',
  version: 1,
  id: 'etabli',
  name: 'Établi, contreplaqué de 3 mm',
  description: `Toutes les découpes de 3 mm de l'établi : essais, gabarits de perçage, caisse à copeaux, boîtes du fond et du tiroir, râtelier à serre-joints. Fichier produit par le projet mural (npm run export-cnc:etabli) : ne pas le modifier ici.`,
  colors: Object.fromEntries(FAMILIES.map((f) => [f.name, f.color])),
  actions: [{ key: 'famille', label: 'Montrer', type: 'choice', default: 'tout', options: [{ value: 'tout', label: 'Tout' }, ...FAMILIES.map((f) => ({ value: f.key, label: f.name, hide: names.filter((n) => n !== f.name) }))] }],
  panels,
}
const out = join(cnc, 'models/etabli.model.json')
writeFileSync(out, JSON.stringify(model))
console.log(`${panels.length} pièces de 3 mm → ${out}`)
for (const name of names) console.log(`  ${name} : ${panels.filter((p) => p.category === name).length}`)
