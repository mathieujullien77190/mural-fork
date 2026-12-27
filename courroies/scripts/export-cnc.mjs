// Envoie la partie bois, et elle seule, au projet de découpe : écrit <cnc>/models/mural.model.json (format `cnc-model`).
// npm run export-cnc                      → ../cnc
// npm run export-cnc -- D:/ailleurs/cnc   → un autre dossier
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(new URL('..', import.meta.url))
const cnc = resolve(process.argv[2] ?? join(here, '../../cnc'))
if (!existsSync(join(cnc, 'models'))) {
  console.error(`Pas de dossier models dans ${cnc} : donne le chemin du projet CNC, npm run export-cnc -- <dossier>`)
  process.exit(1)
}
const panels = JSON.parse(readFileSync(join(here, 'wood/parts.json'), 'utf8')).map(({ group, ...p }) => p)
const model = {
  format: 'cnc-model',
  version: 1,
  id: 'mural',
  name: 'Mural',
  description: 'Robot qui dessine sur un mur (nikivanov/mural, CC BY-NC 4.0) : la partie bois, en couches de contreplaqué de 3 mm. Fichier produit par le projet mural (npm run export-cnc) : ne pas le modifier ici.',
  actions: [{ key: 'capot', label: 'Retirer le capot', default: false, type: 'move', panels: 'Capot', by: [0, 90, 0] }],
  panels,
}
const out = join(cnc, 'models/mural.model.json')
writeFileSync(out, JSON.stringify(model))
console.log(`${panels.length} pièces → ${out}`)
