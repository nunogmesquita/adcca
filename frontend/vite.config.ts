import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import {defineConfig} from 'vite'
import {VitePWA} from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // The coach panel keeps working with no network. Registered from CoachApp, so public visitors
    // download none of this. Lazy chunks are all precached, visited or not, because a coach may
    // first need one at a venue with no signal. API calls are never cached.
    VitePWA({
      injectRegister: false,
      manifest: false,
      scope: '/treinador',
      workbox: {
        globPatterns: ['index.html', 'assets/*.{js,css}', 'images/logo-adcca.png'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: '/index.html',
        // A new release takes over at once; the running page only gets it on its next load, so
        // nothing ever reloads under a coach in the middle of a game.
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        inlineWorkboxRuntime: true,
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts',
              cacheableResponse: {statuses: [0, 200]},
              expiration: {maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365},
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  define: {
    global: "globalThis",
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    typecheck: { tsconfig: './tsconfig.test.json' },
    include: ['src/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/test/**', 'src/**/*.d.ts', 'src/main.tsx'],
    },
  },

})
