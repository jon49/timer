import { defineConfig } from 'vite'
import { compression } from 'vite-plugin-compression2'
import compactHtml from './compiler/compact-html.js'

export default defineConfig({
  publicDir: '../../static',
  server: {
    // html-template-tag-stream is linked from ../html-template-tag-async, outside the repo.
    fs: { allow: ['../..', '../../../html-template-tag-async'] },
  },
  plugins: [
    compactHtml(),
    compression()
  ]
})
