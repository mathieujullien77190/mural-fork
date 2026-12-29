import { defineConfig } from 'vite'

const page = (path: string) => new URL(path, import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')

// une page par projet, chacune avec son propre code ; chemins relatifs : le site construit marche dans n'importe quel dossier
export default defineConfig({
  base: './',
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: { input: { accueil: page('./index.html'), courroies: page('./courroies/index.html'), portique: page('./portique/index.html'), affleureuse: page('./affleureuse/index.html'), 'affleureuse-app': page('./affleureuse/app/index.html'), scie: page('./scie/index.html'), laser: page('./laser/index.html'), etabli: page('./etabli/index.html') } },
  },
})
