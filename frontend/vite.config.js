import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Libraries that change far less often than the app's own code. In their own files they stay in the
// browser cache across deploys, so a returning visitor downloads only what actually changed.
const VENDOR_CHUNKS = [
  ['react', /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/],
  ['router', /[\\/]node_modules[\\/](react-router|react-router-dom)[\\/]/],
  ['motion', /[\\/]node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/],
  // One file for the icons the app uses, instead of a request per icon on every page.
  ['icons', /[\\/]node_modules[\\/]lucide-react[\\/]/],
]

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const match = VENDOR_CHUNKS.find(([, pattern]) => pattern.test(id))
          return match ? match[0] : undefined
        },
      },
    },
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5001',
        changeOrigin: true,
        secure: false,
      },
    },
    fs: {
      strict: true,
    },
  },
})
