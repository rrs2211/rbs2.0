import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// Built into the website repo and served at https://rbshah.co.in/taxtalk/app/
// by the site's Cloudflare worker (worker/taxtalk.js). Run `npm run build` here,
// then commit the ../../taxtalk/app folder and ../../worker/taxtalk-api.js.
const BASE = '/taxtalk/app/'

export default defineConfig({
  base: BASE,
  build: { outDir: '../../taxtalk/app', emptyOutDir: true },
  // Shown (small, muted) in the app header and on the crash screen so we can
  // tell exactly which build a user is running — PWA caching can keep old
  // bundles alive on phones after a deploy.
  define: { __APP_VERSION__: JSON.stringify('v31.5') },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'TaxTalk — RB Shah & Associates',
        short_name: 'TaxTalk',
        description: 'File your ITR with RB Shah & Associates',
        theme_color: '#1a56e8',
        background_color: '#f8fafc',
        display: 'standalone',
        orientation: 'portrait',
        id: BASE,
        start_url: BASE,
        scope: BASE,
        icons: [
          { src: BASE + 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
          { src: BASE + 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
        categories: ['finance', 'productivity'],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
        navigateFallback: BASE + 'index.html',
        navigateFallbackDenylist: [/^\/taxtalk\/api\//, /\.html$/],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: { maxEntries: 10, maxAgeSeconds: 31536000 },
            },
          },
        ],
      },
    }),
  ],
})
