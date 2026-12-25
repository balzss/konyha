import { Hono } from 'hono'
import { api, serveRecipe } from './api'
import { assetUrl, type Env } from './env'
import { getConfig } from './db/config'
import { getRecipe } from './db/recipes'
import { getUserById } from './db/users'
import { getUser } from './auth'
import { rewriteShell } from './html-shell'
import { renderCard } from './og'
import { recipeToHtml, recipeToJsonLd, escapeHtml } from './recipe-html'
import { formatTotalTime } from '../shared/time'
import { MESSAGES } from './messages'

const app = new Hono<{ Bindings: Env }>()

const recipeOwner = (env: Env, ownerId: string | null) =>
  ownerId ? getUserById(env.DB, ownerId) : Promise.resolve(null)

app.route('/api', api)

// Cloudflare Access protects /auth/*. A request only gets here after the visitor
// signed in, so the redirect lands them back in the app as an editor.
app.get('/auth/login', (c) => {
  const next = c.req.query('next') ?? '/settings'
  const safe = next.startsWith('/') && !next.startsWith('//') ? next : '/settings'
  return c.redirect(safe, 302)
})

// Chat apps read the link preview from the HTML they get, without running the app, so the
// recipe page needs its title and description in the served markup. Only public recipes get
// them: anything else keeps the generic tags, and the app loads it for its owner.
// The share card image. The ?v= query only exists to bust chat apps' preview caches.
app.get('/r/:id/og.png', async (c) => {
  const recipe = await getRecipe(c.env.DB, c.req.param('id'), null)
  if (!recipe) return c.notFound()
  const { language } = await getConfig(c.env.DB, await recipeOwner(c.env, recipe.ownerId))
  const timeLabels = (language === 'hu' ? MESSAGES.hu : MESSAGES.en).Time
  const png = await renderCard(c.env, recipe, timeLabels)
  return new Response(png, {
    headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' },
  })
})

app.get('/r/:id', async (c) => {
  // /r/<id>.txt, .md and .json return the recipe behind the page, so the share link can switch format.
  const param = c.req.param('id')
  if (/\.(md|txt|json)$/.test(param))
    return serveRecipe(c.env, param, await getUser(c.env, c.req.raw))

  const page = await c.env.ASSETS.fetch(assetUrl('/'))
  const recipe = await getRecipe(c.env.DB, c.req.param('id'), null)
  if (!recipe) return page

  // The owner's language is stored with their profile, so crawlers get it too.
  const { language } = await getConfig(c.env.DB, await recipeOwner(c.env, recipe.ownerId))
  const messages = language === 'hu' ? MESSAGES.hu : MESSAGES.en
  const template = messages.RecipeView.shareTitle
  const title = template.replace('{title}', () => recipe.title)
  const tags = [
    ['og:type', 'article'],
    ['og:title', title],
    ['og:url', c.req.url],
    [
      'og:image',
      new URL(`/r/${recipe.id}/og.png?v=${encodeURIComponent(recipe.updatedAt)}`, c.req.url).href,
    ],
    ['og:image:width', '1200'],
    ['og:image:height', '630'],
    ['twitter:card', 'summary_large_image'],
  ]
  const pageUrl = new URL(`/r/${recipe.id}`, c.req.url).href
  const alternates = [
    ['text/plain', '.txt'],
    ['text/markdown', '.md'],
    ['application/json', '.json'],
  ]
  // The markup in #root is for visitors that don't run scripts. Hide it as soon as scripts run,
  // so it doesn't flash before React mounts.
  const head =
    '<style>.js #root>main{display:none}</style>' +
    '<script>document.documentElement.classList.add("js")</script>' +
    tags.map(([k, v]) => `<meta property="${k}" content="${escapeHtml(v)}" />`).join('') +
    alternates
      .map(([type, ext]) => `<link rel="alternate" type="${type}" href="${pageUrl}${ext}" />`)
      .join('') +
    `<script type="application/ld+json">${recipeToJsonLd(recipe, pageUrl)}</script>`
  const body = recipeToHtml(
    recipe,
    messages.RecipeView,
    formatTotalTime(recipe.totalTime, messages.Time)
  )
  // The body changes, so the size and validator of the stored shell no longer apply.
  const headers = new Headers(page.headers)
  headers.delete('Content-Length')
  headers.delete('ETag')
  return new Response(rewriteShell(await page.text(), { title, head, body }), { headers })
})

app.notFound((c) => c.json({ message: 'Not found' }, 404))

export default app
