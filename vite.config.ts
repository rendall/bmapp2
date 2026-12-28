import { defineConfig, type Connect } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { shareRoute } from './scripts/share-route.ts'

function serveLinks({ middlewares }: { middlewares: Connect.Server }) {
  middlewares.use((req, res, next) => {
    shareRoute(req, res).then((handled) => {
      if (!handled) next()
    }, next)
  })
}

export default defineConfig({
  plugins: [
    svelte(),
    { name: 'share-links', configureServer: serveLinks, configurePreviewServer: serveLinks },
  ],
})
