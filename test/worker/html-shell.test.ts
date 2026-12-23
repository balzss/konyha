import { describe, expect, it } from 'vitest'
import { rewriteShell } from '../../worker/html-shell'
// @ts-expect-error Vite's ?raw import has no type in the worker project
import indexHtml from '../../index.html?raw'

const shell =
  '<!doctype html><html><head><meta name="description" content="Recipe Manager" /><title>Konyha</title></head><body><div id="root"></div></body></html>'

describe('rewriteShell', () => {
  it('sets an escaped title, adds the head and fills the root', () => {
    const html = rewriteShell(shell, {
      title: 'Soup <b> & co',
      head: '<meta x />',
      body: '<main>hi</main>',
    })
    expect(html).toContain('<title>Soup &lt;b&gt; &amp; co</title>')
    expect(html).toContain('<meta x /></head>')
    expect(html).toContain('<div id="root"><main>hi</main></div>')
  })

  it('removes the generic description', () => {
    const html = rewriteShell(shell, { title: 't', head: '', body: '' })
    expect(html).not.toContain('name="description"')
  })

  it('inserts text that looks like a replacement pattern as is', () => {
    const html = rewriteShell(shell, { title: 'a $& b', head: '<i>$1</i>', body: '<p>$`</p>' })
    expect(html).toContain('<title>a $&amp; b</title>')
    expect(html).toContain('<i>$1</i></head>')
    expect(html).toContain('<p>$`</p>')
  })

  it('leaves a shell without the targets unchanged', () => {
    const bare = '<html><body>hello</body></html>'
    expect(rewriteShell(bare, { title: 't', head: 'h', body: 'b' })).toBe(bare)
  })

  it('finds every target in the real index.html', () => {
    const html = rewriteShell(indexHtml, {
      title: 'TITLE',
      head: '<!--HEAD-->',
      body: '<!--BODY-->',
    })
    expect(html).toContain('<title>TITLE</title>')
    expect(html).toContain('<!--HEAD--></head>')
    expect(html).toContain('<div id="root"><!--BODY--></div>')
    expect(html).not.toContain('name="description"')
  })
})
