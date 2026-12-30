/// <reference types="vitest/config" />
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** pdf.js loads its picture decoders by fixed file names, so copy them into the build unrenamed. */
function pdfjsWasm(): Plugin {
  const dir = fileURLToPath(new URL('./node_modules/pdfjs-dist/wasm/', import.meta.url))
  return {
    name: 'pdfjs-wasm',
    apply: 'build',
    generateBundle() {
      for (const name of readdirSync(dir))
        this.emitFile({ type: 'asset', fileName: `pdfjs-wasm/${name}`, source: readFileSync(dir + name) })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  // '/' normally; '/<repository>/' when published on GitHub Pages (set by the Pages workflow).
  base: process.env.VITE_BASE || '/',
  plugins: [react(), tailwindcss(), pdfjsWasm()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
  },
  build: {
    sourcemap: false,
    rolldownOptions: {
      output: {
        // Separate long-lived vendor chunks so application releases don't
        // invalidate cached framework code.
        codeSplitting: {
          groups: [
            {
              name: 'react',
              test: /node_modules[\\/](react|react-dom|scheduler|react-router)[\\/]/,
              priority: 30,
            },
            { name: 'supabase', test: /node_modules[\\/]@supabase[\\/]/, priority: 20 },
            // File readers for the MCQ upload: loaded only when a file is chosen, never with the app.
            { name: 'reader-pdf', test: /node_modules[\\/]pdfjs-dist[\\/]/, priority: 25 },
            {
              name: 'reader-office',
              test: /node_modules[\\/](mammoth|read-excel-file|jszip|pako|lop|bluebird|underscore|xmlbuilder|dingbat-to-unicode|option|path-is-absolute|argparse|base64-js|immediate|lie|readable-stream|safe-buffer|setimmediate|core-util-is|inherits|isarray|string_decoder|util-deprecate|fflate|@xmldom)[\\/]/,
              priority: 25,
            },
            { name: 'vendor', test: /node_modules[\\/]/, priority: 10 },
          ],
        },
      },
    },
  },
  preview: {
    port: 4173,
    strictPort: true,
  },
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
    env: {
      // Synthetic values so the Supabase client can be constructed in unit tests.
      // Unit tests never contact a real Supabase project.
      VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
      VITE_SUPABASE_ANON_KEY: 'unit-test-anon-key',
    },
  },
})
