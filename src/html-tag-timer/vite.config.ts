import { defineConfig } from 'vite'
import { compression } from 'vite-plugin-compression2'
import compactHtml from './compiler/compact-html.js'

export default defineConfig({
  publicDir: '../../static',
  server: {
    fs: { allow: ['../..'] },
  },
  plugins: [
    compactHtml(),
    compression()
  ]
})
