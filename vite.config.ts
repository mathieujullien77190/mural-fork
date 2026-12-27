import { defineConfig } from 'vite'

// chemins relatifs : le site construit marche dans n'importe quel dossier
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 900 } })
