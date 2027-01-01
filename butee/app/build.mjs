// Recopie la page du téléphone dans le programme de la carte. npm run app:butee
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const at = (path) => new URL(path, import.meta.url)
export const header = () => `// Produit par npm run app:butee depuis butee/app/index.html : ne pas le modifier ici.\n#pragma once\nconst char PAGE[] PROGMEM = R"html(${readFileSync(at('./index.html'), 'utf8').replaceAll('\r\n', '\n')})html";\n`
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(at('../firmware/src/page.h'), header())
  console.log('page → butee/firmware/src/page.h')
}
