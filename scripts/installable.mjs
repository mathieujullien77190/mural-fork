// Site qui s'installe comme une application : manifeste et icônes (public/), et service worker (scripts/sw.js), sur toutes les pages construites.
import { readFileSync } from 'node:fs'

const register = (up) => `if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('${up}sw.js').catch(() => undefined)
  const tell = async () => (await navigator.serviceWorker.ready).active?.postMessage([location.href, ...performance.getEntriesByType('resource').map((r) => r.name)])
  addEventListener('load', () => setTimeout(tell, 3000))
}`

/** @returns {import('vite').Plugin} */
export const installable = () => ({
  name: 'installable',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: (html, { path }) => {
      if (path.includes('/app/')) return html // l'application du téléphone est servie par la carte, sans ces fichiers
      const up = '../'.repeat(path.split('/').length - 2) || './'
      return {
        html,
        tags: [
          { tag: 'link', attrs: { rel: 'manifest', href: `${up}manifest.webmanifest` } },
          { tag: 'link', attrs: { rel: 'icon', href: `${up}icon.svg` } },
          { tag: 'link', attrs: { rel: 'apple-touch-icon', href: `${up}icon-192.png` } },
          { tag: 'meta', attrs: { name: 'theme-color', content: '#e9e6e0' } },
          { tag: 'script', attrs: { type: 'module' }, children: register(up), injectTo: 'body' },
        ],
      }
    },
  },
  generateBundle(_, bundle) {
    const files = Object.keys(bundle).filter((f) => f.startsWith('assets/')).sort()
    const source = readFileSync(new URL('./sw.js', import.meta.url), 'utf8').replace('__FILES__', JSON.stringify(files))
    this.emitFile({ type: 'asset', fileName: 'sw.js', source })
  },
})
