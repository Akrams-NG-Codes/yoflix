import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ['VITE_', 'NEXT_PUBLIC_YOFLIX_', 'YOFLIX_SUPABASE_'])
  const supabaseUrl = env.VITE_SUPABASE_URL || env.NEXT_PUBLIC_YOFLIX_SUPABASE_URL || env.YOFLIX_SUPABASE_URL
  const supabaseAnonKey = env.VITE_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_YOFLIX_SUPABASE_ANON_KEY || env.YOFLIX_SUPABASE_ANON_KEY
  const define: Record<string, string> = {}

  if (supabaseUrl) define['import.meta.env.VITE_SUPABASE_URL'] = JSON.stringify(supabaseUrl)
  if (supabaseAnonKey) define['import.meta.env.VITE_SUPABASE_ANON_KEY'] = JSON.stringify(supabaseAnonKey)

  return {
    define,
    plugins: [react(), VitePWA({
      registerType: 'autoUpdate',
      manifest: { name: 'YOFLIX', short_name: 'YOFLIX', description: 'Entertainment Without Boundaries.', theme_color: '#09090d', background_color: '#09090d', display: 'standalone', icons: [{ src: '/favicon.svg', sizes: '192x192', type: 'image/svg+xml' }] },
    })],
  }
})
