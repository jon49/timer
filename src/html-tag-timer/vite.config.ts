import { defineConfig } from 'vite'
import { compression } from 'vite-plugin-compression2'

export default defineConfig({
  publicDir: '../../static',
  server: {
    fs: { allow: ['../..'] },
  },
  plugins: [
    compression()
  ]
})
