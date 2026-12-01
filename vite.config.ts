/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'node:path';

// Même URL qu'avant : https://floslc.github.io/kettlebell/
export default defineConfig({
  base: '/kettlebell/',
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts', // publié sous le même nom qu'avant (sw.js) : l'iPhone bascule tout seul
      registerType: 'autoUpdate',
      injectRegister: false,
      injectManifest: { globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2}'], globIgnores: ['splash/**'], maximumFileSizeToCacheInBytes: 3_000_000 },
      manifest: {
        name: 'Kettlebell', short_name: 'Kettlebell', lang: 'fr',
        start_url: './', scope: './', display: 'standalone', orientation: 'portrait',
        background_color: '#000000', theme_color: '#000000',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
    }),
  ],
  server: { host: true },
  preview: { host: true, port: 4173 },
  test: { environment: 'jsdom', include: ['src/**/*.test.ts'] },
});
