/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// O site é publicado em https://<usuario>.github.io/PDEQ/ e roda localmente em
// http://localhost:5173/PDEQ/. Para outro endereço, defina PDEQ_BASE (ex.: PDEQ_BASE=/ npm run build).
export default defineConfig({
  base: process.env.PDEQ_BASE ?? '/PDEQ/',
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
