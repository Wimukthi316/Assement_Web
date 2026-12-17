import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    proxy: {
      // Only proxy real serverless routes — never source files under api/_lib
      // or anything the bundler might request as a module URL.
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        bypass(req) {
          const url = req.url || ''
          if (url.includes('/_lib/') || url.endsWith('.js') && url.includes('/api/_')) {
            return url
          }
        },
      },
    },
  },
})
