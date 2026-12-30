import { defineConfig, type Connect } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { appVersion } from './scripts/app-version.ts'
import { appearanceScript, launchStyles } from './scripts/launch.ts'
import { functionRoute } from './scripts/function-routes.ts'

function serveLinks({ middlewares }: { middlewares: Connect.Server }) {
  middlewares.use((req, res, next) => {
    functionRoute(req, res).then((handled) => {
      if (!handled) next()
    }, next)
  })
}

export default defineConfig({
  plugins: [
    svelte(),
    {
      name: 'bmapp-functions',
      configureServer: serveLinks,
      configurePreviewServer: serveLinks,
      // Keep the handoff visible while a listing opens, including offline.
      // Leave the noscript message unobstructed when scripting is disabled.
      transformIndexHtml: {
        order: 'pre',
        handler() {
          return [
            {
              tag: 'meta',
              attrs: { name: 'application-version', content: appVersion },
              injectTo: 'head',
            },
            { tag: 'script', children: appearanceScript, injectTo: 'head' },
            {
              tag: 'style',
              attrs: { media: '(scripting: enabled)' },
              children: launchStyles('app'),
              injectTo: 'head',
            },
          ]
        },
      },
    },
  ],
})
