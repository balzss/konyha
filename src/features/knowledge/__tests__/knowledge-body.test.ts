import { describe, expect, it } from 'vitest'
import { bodyPreview, parseBody, parseInline } from '../knowledge-body'

describe('parseBody', () => {
  it('reads headings of two sizes', () => {
    expect(parseBody('# Big\n## Small')).toEqual([
      { type: 'heading', level: 1, text: 'Big' },
      { type: 'heading', level: 2, text: 'Small' },
    ])
  })

  it('groups bullet lines of both markers into one list', () => {
    expect(parseBody('- one\n* two')).toEqual([
      { type: 'list', ordered: false, items: ['one', 'two'] },
    ])
  })

  it('groups numbered lines into an ordered list', () => {
    expect(parseBody('1. first\n2. second')).toEqual([
      { type: 'list', ordered: true, items: ['first', 'second'] },
    ])
  })

  it('starts a new list when the kind changes or a blank line comes between', () => {
    expect(parseBody('- a\n1. b\n\n1. c')).toHaveLength(3)
  })

  it('separates paragraphs on blank lines and keeps line breaks inside one', () => {
    expect(parseBody('one\ntwo\n\nthree')).toEqual([
      { type: 'paragraph', text: 'one\ntwo' },
      { type: 'paragraph', text: 'three' },
    ])
  })

  it('ends a paragraph where a heading or list starts', () => {
    expect(parseBody('text\n# Title\nmore\n- item').map((b) => b.type)).toEqual([
      'paragraph',
      'heading',
      'paragraph',
      'list',
    ])
  })

  it('needs a space after the marker', () => {
    expect(parseBody('#nope\n-nope\n1.nope')).toEqual([
      { type: 'paragraph', text: '#nope\n-nope\n1.nope' },
    ])
  })

  it('keeps markup as text', () => {
    expect(parseBody('<b>bold</b> <script>x</script>')).toEqual([
      { type: 'paragraph', text: '<b>bold</b> <script>x</script>' },
    ])
  })

  it('handles Windows line endings and an empty body', () => {
    expect(parseBody('# A\r\ntext')).toHaveLength(2)
    expect(parseBody('')).toEqual([])
  })
})

describe('bodyPreview', () => {
  it('is the first line with text, without its marker', () => {
    expect(bodyPreview('\n\n## Waxy potatoes\nmore')).toBe('Waxy potatoes')
    expect(bodyPreview('- first item')).toBe('first item')
    expect(bodyPreview('1. step')).toBe('step')
  })

  it('is the first line containing a query word, ignoring case and accents', () => {
    expect(bodyPreview('first\n- Viaszos krumpli\nlast', 'VIASZOS')).toBe('Viaszos krumpli')
    expect(bodyPreview('first\nÉlesztő', 'elesztő')).toBe('Élesztő')
  })

  it('falls back to the first line when no line matches', () => {
    expect(bodyPreview('first\nsecond', 'nothing')).toBe('first')
  })

  it('drops bold and italic markers', () => {
    expect(bodyPreview('Use **cold** water and *rest* it')).toBe('Use cold water and rest it')
  })

  it('is empty for an empty body', () => {
    expect(bodyPreview('  \n ')).toBe('')
  })
})

describe('parseInline', () => {
  it('splits bold, italic and plain text', () => {
    expect(parseInline('a **b** c *d* e')).toEqual([
      { type: 'text', text: 'a ' },
      { type: 'bold', text: 'b' },
      { type: 'text', text: ' c ' },
      { type: 'italic', text: 'd' },
      { type: 'text', text: ' e' },
    ])
  })

  it('handles several words inside one pair', () => {
    expect(parseInline('**two words**')).toEqual([{ type: 'bold', text: 'two words' }])
  })

  it('leaves unmatched or spaced asterisks as text', () => {
    expect(parseInline('2 * 3 * 4')).toEqual([{ type: 'text', text: '2 * 3 * 4' }])
    expect(parseInline('**open')).toEqual([{ type: 'text', text: '**open' }])
    expect(parseInline('** spaced **')).toEqual([{ type: 'text', text: '** spaced **' }])
  })

  it('keeps markup as text', () => {
    expect(parseInline('**<b>x</b>**')).toEqual([{ type: 'bold', text: '<b>x</b>' }])
  })

  it('is empty for an empty line', () => {
    expect(parseInline('')).toEqual([])
  })
})
