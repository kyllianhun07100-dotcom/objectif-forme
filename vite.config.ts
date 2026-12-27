import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { viteSingleFile } from 'vite-plugin-singlefile'

// base './' : le dossier dist fonctionne à la racine d'un domaine comme dans un sous-dossier (GitHub Pages).
export default defineConfig(({ mode }) => {
  const single = mode === 'single'
  return {
    base: './',
    define: { __SINGLE__: JSON.stringify(single) },
    build: { outDir: single ? 'dist-single' : 'dist', chunkSizeWarningLimit: 1500 },
    plugins: [
      react(),
      tailwindcss(),
      single
        ? viteSingleFile()
        : VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['icon.svg', 'apple-touch-icon.png'],
            manifest: {
              name: 'Objectif Forme', short_name: 'Objectif Forme', lang: 'fr',
              description: 'Coach personnel : sport, hydratation, sommeil et progrès.',
              theme_color: '#0d0f11', background_color: '#0d0f11', display: 'standalone',
              orientation: 'portrait', start_url: './', scope: './', categories: ['health', 'fitness'],
              icons: [
                { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
                { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
                { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
              ],
              shortcuts: [
                { name: 'Ajouter de l’eau', url: './#hydratation' },
                { name: 'Séance du jour', url: './#entrainements' },
              ],
            },
            workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], importScripts: ['sw-notify.js'], cleanupOutdatedCaches: true },
          }),
    ],
  }
})
