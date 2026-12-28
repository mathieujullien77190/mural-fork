// Fabrique la page que la carte donne au téléphone : `npm run app`. Un seul fichier compressé, `index.html.gz`, à envoyer sur la carte.
// La carte n'a que 192 Ko pour ses fichiers, dont 110 pour la page de FluidNC : ici, React est remplacé par Preact, qui a les mêmes fonctions et pèse dix fois moins.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { build } from 'vite'

const here = (path) => fileURLToPath(new URL(path, import.meta.url))
const out = await build({
  configFile: false, logLevel: 'warn', root: here('..'),
  define: { 'process.env.NODE_ENV': '"production"' },
  resolve: { alias: [{ find: /^react-dom\/client$/, replacement: 'preact/compat/client' }, { find: /^react\/jsx-(dev-)?runtime$/, replacement: 'preact/jsx-runtime' }, { find: /^react(-dom)?$/, replacement: 'preact/compat' }] },
  build: { write: false, target: 'es2022', cssCodeSplit: false, lib: { entry: here('../src/app/main.tsx'), name: 'app', formats: ['iife'] } },
})
const files = [out].flat()[0].output
const code = files.find((o) => o.type === 'chunk').code
const css = files.find((o) => o.fileName.endsWith('.css')).source
const source = readFileSync(here('index.html'), 'utf8').replaceAll('\r\n', '\n')
const tag = /\s*<script type="module"[^>]*><\/script>/
if (!tag.test(source)) throw new Error('index.html : script absent')
const html = source.replace(tag, () => `\n    <script>${code.replaceAll('</script', '<\\/script')}</script>`).replace('</head>', () => `<style>${css}</style></head>`)
const packed = gzipSync(html, { level: 9 })
// même contenu, même fichier, quel que soit l'ordinateur
packed[9] = 255
writeFileSync(here('index.html.gz'), packed)
console.log(`index.html.gz : ${(packed.length / 1024).toFixed(1)} Ko`)
