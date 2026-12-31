import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'boardgames · Nor',
        short_name: 'boardgames',
        description: 'Nền tảng trò chơi bạn bè Online/Offline trên điện thoại và máy tính.',
        theme_color: '#0B0B0C',
        background_color: '#E9E7E0',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        icons: [
          {
            src: 'favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff,woff2,json}'],
        navigateFallbackDenylist: [/^\/api\//, /^\/matchmake\//],
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: ({ url }) =>
              url.pathname.startsWith('/api/auth/') ||
              url.pathname === '/api/health' ||
              url.pathname === '/api/online' ||
              url.pathname === '/api/rooms' ||
              url.pathname.startsWith('/api/rooms/'),
            handler: 'NetworkOnly',
          },
          {
            urlPattern: ({ url }) =>
              url.pathname.startsWith('/api/') &&
              !url.pathname.startsWith('/api/auth/') &&
              url.pathname !== '/api/health' &&
              url.pathname !== '/api/online' &&
              url.pathname !== '/api/rooms' &&
              !url.pathname.startsWith('/api/rooms/'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'boardgames-api-cache',
              networkTimeoutSeconds: 3,
            },
          },
        ],
      },
    }),
  ],
  server: {
    port: 3000,
    host: true,
    proxy: {
      '/api': {
        target: 'http://localhost:2567',
        changeOrigin: true,
      },
      '/matchmake': {
        target: 'http://localhost:2567',
        changeOrigin: true,
      },
      '^/[a-zA-Z0-9_-]+/[a-zA-Z0-9_-]+\\?.*sessionId=': {
        target: 'http://localhost:2567',
        ws: true,
        changeOrigin: true,
      },
    },
  },
});
