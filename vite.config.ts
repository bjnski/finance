import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { VitePWA } from 'vite-plugin-pwa';
import tailwindcss from '@tailwindcss/vite';
import { readColorTokens } from './src/theme/readTokens';

// The browser chrome and splash screen take the page colour from the theme.
const THEME_COLOR = readColorTokens().canvas;

export default defineConfig({
  // Served from the root of its own domain (Vercel).
  base: '/',
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'theme-color',
      transformIndexHtml: (html) => html.replaceAll('%THEME_COLOR%', THEME_COLOR),
    },
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Personal Finance',
        short_name: 'Finance',
        description: 'Track your monthly income, savings, and expenses.',
        theme_color: THEME_COLOR,
        background_color: THEME_COLOR,
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,ico,woff2}'],
        // pdf.js is only needed for bank-statement import, which needs a connection anyway.
        globIgnores: ['**/pdf-*.js', '**/pdf.worker*'],
        // Firebase's sign-in pages are served from this site (/__/auth/*, see
        // vercel.json); they must reach the network, not get the app's page.
        navigateFallbackDenylist: [/^\/__\//],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        // Vendor code changes far less often than the app: separate chunks
        // stay cached across deploys.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('/firebase/') || id.includes('/@firebase/')) return 'firebase';
          if (id.includes('/recharts/') || id.includes('/d3-') || id.includes('/victory-vendor/')) return 'charts';
          if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/scheduler/')) return 'react';
          return undefined;
        },
      },
    },
  },
  // The statement reader is loaded only when a PDF is picked. Bundling it up
  // front keeps the dev server from re-bundling (and reloading) mid-import.
  optimizeDeps: {
    include: ['pdfjs-dist/legacy/build/pdf.mjs'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
