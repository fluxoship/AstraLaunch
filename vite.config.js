import fs from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Standalone static pages: public/<name>/index.html is served at /<name> in production by
// Cloudflare Pages. This does the same in `vite dev` and `vite preview`, so those pages are
// not swallowed by the single-page-app fallback.
function publicSubfolderPages() {
  const rewrite = (req, _res, next) => {
    const url = (req.url || '').split('?')[0]
    const name = url.replace(/^\/+|\/+$/g, '')
    if (name && !name.includes('.') && !name.includes('/')) {
      if (fs.existsSync(path.resolve('public', name, 'index.html'))) req.url = `/${name}/index.html`
    }
    next()
  }
  return {
    name: 'public-subfolder-pages',
    configureServer: (server) => server.middlewares.use(rewrite),
    configurePreviewServer: (server) => server.middlewares.use(rewrite),
  }
}

export default defineConfig({
  plugins: [react(), publicSubfolderPages()],
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks: {
          firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'],
          three: ['three'],
        },
      },
    },
  },
})
