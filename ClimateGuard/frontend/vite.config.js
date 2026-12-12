import process from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const proxy = {
  '/api/community': 'http://127.0.0.1:5000',
  '/api/forecast-alerts': 'http://127.0.0.1:5000',
  '/api/places': 'http://127.0.0.1:5000',
  '/api/risk/current': 'http://127.0.0.1:5000',
  '/api/weather/current': 'http://127.0.0.1:5000',
  '/api': process.env.CLIMATEGUARD_GATEWAY || 'http://127.0.0.1:8081',
}

export default defineConfig({
  plugins: [react(), { name: "local-map-config", configureServer(server) {
    server.middlewares.use("/map-config.js", (_req, res) => { res.setHeader("Content-Type", "application/javascript"); res.end(";"); });
  } }],
  server: { proxy },
  preview: { proxy },
})
