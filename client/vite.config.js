import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  server: {
    proxy: {
      '/api/v1': 'http://localhost:5000',
      '/uploads': 'http://localhost:5000',
    },
  },
  plugins: [react()],
})
