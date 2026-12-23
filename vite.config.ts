import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Chemins relatifs : le site vit sous /Exploration-monde/ sur GitHub Pages.
export default defineConfig({ base: './', plugins: [react()], build: { chunkSizeWarningLimit: 1200 } })
