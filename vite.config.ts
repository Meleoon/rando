import preact from '@preact/preset-vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './', // works on GitHub Pages under /<repo>/
  plugins: [
    preact(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff,woff2,wasm}'], maximumFileSizeToCacheInBytes: 3e6 }, // wasm = barcode reader, ~1 MB
      manifest: {
        name: 'Sac à dos – rando', short_name: 'Rando', lang: 'fr',
        start_url: '.', scope: '.', display: 'standalone', background_color: '#2d2a24', theme_color: '#2d2a24',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
    }),
  ],
})
