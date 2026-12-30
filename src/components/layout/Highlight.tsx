import React from 'react'
import { highlightSegments } from '@/lib/highlight'

type HighlightProps = {
  text: string
  term?: string
  /** Shown right after the text, on the same line as its last word */
  after?: React.ReactNode
}

function Marked({ text, term }: { text: string; term: string }) {
  return (
    <>
      {highlightSegments(text, term).map((seg, idx) =>
        seg.match ? (
          <mark key={idx} className="bg-primary/30 text-foreground">
            {seg.text}
          </mark>
        ) : (
          <React.Fragment key={idx}>{seg.text}</React.Fragment>
        )
      )}
    </>
  )
}

export function Highlight({ text, term = '', after }: HighlightProps) {
  if (!after) return <Marked text={text} term={term} />

  // The query is matched word by word, so marking the last word apart from the rest finds the same matches
  const lastWordStart = Math.max(text.search(/\S+\s*$/), 0)
  return (
    <>
      <Marked text={text.slice(0, lastWordStart)} term={term} />
      <span className="whitespace-nowrap">
        <Marked text={text.slice(lastWordStart)} term={term} />
        {after}
      </span>
    </>
  )
}
