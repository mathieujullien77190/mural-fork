// Les projets restent séparés. Un projet utilise ses fichiers, et la bibliothèque par ses entrées `#lib/…` (déclarées dans package.json).
// La bibliothèque n'utilise aucun projet. Seules exceptions : la feuille de style commune et, pour les contrôles, les données de la bibliothèque.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const PROJECTS = ['courroies', 'portique', 'affleureuse', 'scie', 'butee', 'etabli']
/** Seuls liens permis entre deux projets, à la demande de l'utilisateur : l'établi montre la vraie table d'affleureuse et la vraie butée, par leurs entrées `#affleureuse/…` et `#butee/…`. */
const LINKS = { etabli: ['affleureuse', 'butee'] }
const entries = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')).imports
const bad = []
let links = 0
for (const [name, path] of Object.entries(entries)) if (!existsSync(resolve(root, path))) bad.push(`package.json : ${name} → ${path} absent`)
for (const owner of [...PROJECTS, 'lib'])
  for (const f of readdirSync(resolve(root, owner), { recursive: true })) {
    if (!/\.(tsx?|mjs|html|css)$/.test(f)) continue
    const file = resolve(root, owner, f)
    const text = readFileSync(file, 'utf8')
    const say = (path, why) => bad.push(`${relative(root, file)} → ${path} : ${why}`)
    for (const [, path] of text.matchAll(/["'`](#lib[^"'`]*)["'`]/g)) {
      links++
      if (!entries[path] && path !== '#lib/…') say(path, 'entrée non déclarée')
      if (owner === 'lib') say(path, 'chemin relatif attendu dans la bibliothèque')
    }
    for (const [, path, project] of text.matchAll(/["'`](#([a-z]+)\/[^"'`…]*)["'`]/g)) {
      if (project === 'lib') continue
      links++
      if (!entries[path]) say(path, 'entrée non déclarée')
      if (!LINKS[owner]?.includes(project)) say(path, 'fichier d’un autre projet')
    }
    // imports, fichiers lus par `new URL` ou `read`, liens des pages et des styles
    for (const [, path] of text.matchAll(/(?:from |import |@import |import\(|new URL\(|read\(|src=|href=|url\()["'`](\.{1,2}\/[^"'`$]*)/g)) {
      links++
      const target = resolve(dirname(file), path)
      const top = relative(root, target).split(sep)[0]
      if (top === owner || target === resolve(root) || target === resolve(root, 'index.html')) continue
      if (top === '..' && owner === 'courroies') continue // le projet de découpe voisin
      const data = top === 'lib' && owner !== 'lib' && /\.(css|json|glb)$|\/$/.test(path)
      if (!data) say(path, top === 'lib' ? 'passer par une entrée #lib/…' : 'fichier d’un autre projet')
    }
  }
if (bad.length) {
  console.error(`ECHEC projets mélangés :\n${bad.join('\n')}`)
  process.exit(1)
}
console.log(`ok    projets séparés, bibliothèque par ses entrées : ${links} liens contrôlés`)
