// Envoie les pièces de bois de la butée au projet de découpe : écrit <cnc>/models/butee.model.json (format `cnc-model`).
// npm run export-cnc:butee            → dans ../cnc
// npm run export-cnc:butee -- D:/cnc  → un autre dossier
import { existsSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cncPanels, GROUPS, sheetCount } from '../src/cut.ts'

const cnc = resolve(process.argv[2] ?? join(fileURLToPath(new URL('..', import.meta.url)), '../../cnc'))
if (!existsSync(join(cnc, 'models'))) {
  console.error(`Pas de dossier models dans ${cnc} : donne le chemin du projet CNC, npm run export-cnc:butee -- <dossier>`)
  process.exit(1)
}
const panels = cncPanels()
const out = join(cnc, 'models/butee.model.json')
writeFileSync(out, JSON.stringify({
  format: 'cnc-model',
  version: 1,
  id: 'butee',
  name: 'Butée automatique, bois de 10 mm',
  description: 'Les pièces de bois de la butée automatique, en contreplaqué de 10 mm. Fichier produit par le projet mural (npm run export-cnc:butee) : ne pas le modifier ici.',
  colors: Object.fromEntries(GROUPS.map((g) => [g.name, g.color])),
  panels,
}))
console.log(`${panels.length} pièces de 10 mm, ${sheetCount()} feuilles au plus → ${out}`)
