import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // In development, forward API calls to the FastAPI backend so the
    // browser sees a single origin (no CORS setup needed).
    proxy: {
      '/api': 'http://127.0.0.1:8000',
    },
  },
})
