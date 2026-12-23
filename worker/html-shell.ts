import { escapeHtml } from './recipe-html'

/**
 * Fills the built SPA shell with a page's own title, head tags and body markup. Plain string
 * replacement, so it runs the same on Workers and Node. The replacers are functions, because a
 * replacement string would treat `$&` and `$1` in recipe text as patterns. A target the shell
 * doesn't contain is left alone.
 */
export function rewriteShell(shell: string, page: { title: string; head: string; body: string }) {
  return shell
    .replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtml(page.title)}</title>`)
    .replace(/<meta\s+name="description"[^>]*>/i, '')
    .replace(/<\/head>/i, () => `${page.head}</head>`)
    .replace(
      /(<div id="root"[^>]*>)[\s\S]*?(<\/div>)/i,
      (_, open, close) => open + page.body + close
    )
}
