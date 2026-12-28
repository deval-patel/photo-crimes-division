import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const rawBase = (process.env.GH_PAGES_BASE || '/').trim() || '/';
const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

export default defineConfig({
  base,
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png', 'evidence/*.webp', 'models/**/*'],
      manifest: {
        name: 'Photo Crimes Division — Ali Fagfri',
        short_name: 'Photo Crimes',
        description:
          'The People vs. Ali Fagfri: 12-case Pixel 9 Pro XL photography rehabilitation program with on-device Forensics Lab.',
        theme_color: '#131210',
        background_color: '#131210',
        display: 'standalone',
        orientation: 'portrait',
        start_url: base,
        scope: base,
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 16 * 1024 * 1024,
        globPatterns: ['**/*.{js,css,html,ico,png,webp,svg,woff2,wasm,task,tflite}'],
        globIgnores: [
          '**/vision_wasm_nosimd_internal.*',
          '**/vision_wasm_module_internal.*',
        ],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  server: {
    port: 5173,
    host: '127.0.0.1',
  },
  preview: {
    port: 4173,
    host: '127.0.0.1',
  },
});
