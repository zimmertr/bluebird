import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { thirdPartyLicenses } from './plugins/thirdPartyLicenses.ts'

// One record shared by the app's build and the worker builds, so the MapLibre
// worker's packages are listed beside the app's (#571).
const licenses = thirdPartyLicenses(__dirname)

// The four pages that are documents of their own, beside the app's.
const OTHER_PAGES = ['privacy/index.html', 'terms/index.html', 'scoring/index.html', '404.html'].map((page) =>
  resolve(__dirname, page),
)

interface ModuleGraph {
  getModuleInfo(id: string): { importedIds: readonly string[] } | null
}

// Every module one of those four loads, walked once from their entries down
// their static imports.
let otherPagesLoad: Set<string> | null = null
function loadedByAnotherPage(id: string, graph: ModuleGraph): boolean {
  if (otherPagesLoad === null) {
    otherPagesLoad = new Set()
    const queue = [...OTHER_PAGES]
    for (let next = queue.pop(); next !== undefined; next = queue.pop()) {
      if (otherPagesLoad.has(next)) continue
      otherPagesLoad.add(next)
      queue.push(...(graph.getModuleInfo(next)?.importedIds ?? []))
    }
  }
  return otherPagesLoad.has(id)
}

export default defineConfig({
  // LAB (#1131): the second server keeps a cache of its own.
  cacheDir: process.env.LAB_CACHE ?? 'node_modules/.vite',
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
      output: {
        // The code the app's first screen shares with its lazy chunks is one
        // file. Left alone, Rolldown cuts a chunk for every set of lazy chunks
        // that shares some of it and the first screen fetches every one, each
        // under about 1,400 B of the pod's response headers: 21 scripts and
        // 629,255 B where the group makes 9 and 607,025 B (measured
        // 2026-12-22, record 0486). A module one of the other four pages loads
        // stays in Rolldown's own chunks, and the group takes no dependency
        // with it, because either would hand those pages the app's code.
        codeSplitting: {
          groups: [
            {
              name: (id, graph) => (loadedByAnotherPage(id, graph) ? null : 'shared'),
              debugName: 'shared',
              tags: ['$initial'],
              minShareCount: 2,
              includeDependenciesRecursively: false,
            },
          ],
        },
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
