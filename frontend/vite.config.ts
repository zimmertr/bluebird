import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { thirdPartyLicenses } from './plugins/thirdPartyLicenses.ts'

// One record shared by the app's build and the worker builds, so the MapLibre
// worker's packages are listed beside the app's (#571).
const licenses = thirdPartyLicenses(__dirname)

export default defineConfig({
  plugins: [react(), licenses.main],
  worker: { plugins: () => [licenses.worker] },
  build: {
    // Five entries, because four of these pages are real URLs rather than app
    // state. Vite builds only what is named here, so an HTML file left out of
    // this list is silently dropped from dist.
    //
    // The output paths are load-bearing. Starlette's StaticFiles(html=True)
    // serves dist/privacy/index.html, dist/terms/index.html and
    // dist/scoring/index.html as the directory indexes for /privacy/, /terms/
    // and /scoring/, and dist/404.html for any path that doesn't resolve, so
    // the build is most of the wiring for all four.
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        privacy: resolve(__dirname, 'privacy/index.html'),
        terms: resolve(__dirname, 'terms/index.html'),
        scoring: resolve(__dirname, 'scoring/index.html'),
        notFound: resolve(__dirname, '404.html'),
      },
    },
  },
  server: {
    proxy: {
      '/api': {
        target: process.env.LAB_API ?? 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
})
