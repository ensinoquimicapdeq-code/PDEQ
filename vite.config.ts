/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// O site é publicado no Netlify, na raiz do domínio, e roda localmente em http://localhost:5173/.
// Para publicar numa subpasta (ex.: GitHub Pages em /PDEQ/), defina PDEQ_BASE=/PDEQ/ no build.
export default defineConfig({
  base: process.env.PDEQ_BASE ?? '/',
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
