import { defineConfig } from 'vite'
import { compression } from 'vite-plugin-compression2'
// @ts-ignore: the compiler is plain JavaScript.
import { tsxContext } from './compiler/vite-plugin.js'

export default defineConfig({
  publicDir: '../../static',
  server: {
    fs: { allow: ['../..'] },
  },
  plugins: [
    tsxContext(),
    compression()
  ]
})
