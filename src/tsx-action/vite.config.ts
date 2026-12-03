import { defineConfig } from 'vite'
import { compression } from 'vite-plugin-compression2'
// @ts-ignore: the compiler is plain JavaScript.
import { tsxAction } from './compiler/vite-plugin.js'

export default defineConfig({
  publicDir: '../../static',
  server: {
    fs: { allow: ['../..'] },
  },
  plugins: [
    tsxAction(),
    compression()
  ]
})
