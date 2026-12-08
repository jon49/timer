import { defineConfig } from 'vite'
import { compression } from 'vite-plugin-compression2'
import compileHtml from './compiler/compile.js'

export default defineConfig({
  publicDir: '../../static',
  server: {
    fs: { allow: ['../..'] },
  },
  plugins: [
    compileHtml(),
    compression()
  ]
})
