// Envoie les pièces de bois, et elles seules, au projet de découpe : écrit <cnc>/models/affleureuse.model.json (format `cnc-model`).
// npm run export-cnc:affleureuse                → contreplaqué de 10 mm, dans ../cnc
// npm run export-cnc:affleureuse -- 9.7         → contreplaqué mesuré à 9,7 mm : fentes, tenons et places suivent
// npm run export-cnc:affleureuse -- 9.7 D:/cnc  → un autre dossier
import { existsSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const args = process.argv.slice(2)
const given = args.find((a) => /^\d+([.,]\d+)?$/.test(a))
const thickness = given ? Number(given.replace(',', '.')) : 10
if (!(thickness >= 9.5 && thickness <= 10.3)) {
  console.error(`Épaisseur ${thickness} mm : seulement de 9,5 à 10,3, les vis et les pièces achetées sont prévues pour du 10`)
  process.exit(1)
}
const cnc = resolve(args.find((a) => a !== given) ?? join(fileURLToPath(new URL('..', import.meta.url)), '../../cnc'))
if (!existsSync(join(cnc, 'models'))) {
  console.error(`Pas de dossier models dans ${cnc} : donne le chemin du projet CNC, npm run export-cnc:affleureuse -- ${thickness} <dossier>`)
  process.exit(1)
}
// avant de lire les cotes : toutes en sortent
globalThis.plywood = thickness
const { cncPanels, GROUPS } = await import('../src/calc/cut.ts')
const text = String(thickness).replace('.', ',')
const panels = cncPanels()
const model = {
  format: 'cnc-model',
  version: 1,
  id: 'affleureuse',
  name: `Table d’affleureuse, bois de ${text} mm`,
  description: `Les pièces de bois de la table d’affleureuse, pour du contreplaqué de ${text} mm. Fichier produit par le projet mural (npm run export-cnc:affleureuse -- ${thickness}) : ne pas le modifier ici.`,
  colors: Object.fromEntries(GROUPS.map((g) => [g.name, g.color])),
  panels,
}
const out = join(cnc, 'models/affleureuse.model.json')
writeFileSync(out, JSON.stringify(model))
console.log(`${panels.length} pièces de ${text} mm → ${out}`)
if (thickness < 10) console.log('Bois plus mince : deux rondelles au lieu d’une sous les vis des patins, sinon elles touchent le fond. Une rondelle sous chaque contact de blocage.')
if (thickness > 10) console.log('Bois plus épais : pour débloquer la butée, desserre les molettes d’un demi-tour de plus.')
