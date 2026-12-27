// Les projets restent séparés : un fichier n'utilise que son propre dossier, `commun/` ou un paquet npm. `commun/` n'utilise aucun projet.
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const PROJECTS = ['courroies', 'portique']
const bad = []
let links = 0
for (const owner of [...PROJECTS, 'commun'])
  for (const f of readdirSync(resolve(root, owner), { recursive: true })) {
    if (!/\.(ts|mjs|html|css)$/.test(f)) continue
    const file = resolve(root, owner, f)
    // imports, fichiers lus par `new URL` ou `read`, liens des pages et des styles
    for (const [, path] of readFileSync(file, 'utf8').matchAll(/(?:from |import |import\(|new URL\(|read\(|src=|href=|url\()["'`](\.{1,2}\/[^"'`$]*)/g)) {
      if (path === '../' || resolve(dirname(file), path) === resolve(root, 'index.html')) continue // l'accueil
      links++
      const top = relative(root, resolve(dirname(file), path)).split(sep)[0]
      const outside = top === '..' && owner === 'courroies' // le projet de découpe voisin
      if (top !== owner && !(top === 'commun' && owner !== 'commun') && !outside) bad.push(`${relative(root, file)} → ${path}`)
    }
  }
if (bad.length) {
  console.error(`ECHEC projets mélangés :\n${bad.join('\n')}`)
  process.exit(1)
}
console.log(`ok    projets séparés : ${links} liens contrôlés`)
