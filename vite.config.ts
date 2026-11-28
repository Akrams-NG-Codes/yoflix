import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [react(), VitePWA({
    registerType: 'autoUpdate',
    manifest: { name: 'YOFLIX', short_name: 'YOFLIX', description: 'Entertainment Without Boundaries.', theme_color: '#09090d', background_color: '#09090d', display: 'standalone', icons: [{ src: '/favicon.svg', sizes: '192x192', type: 'image/svg+xml' }] },
  })],
})
