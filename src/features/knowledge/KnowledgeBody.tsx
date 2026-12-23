import { LinkifiedText } from '@/components/layout/LinkifiedText'
import { parseBody, parseInline, withArrows, type ListBlock } from './knowledge-body'

/** A line of text with its bold and italic parts and web addresses */
function Inline({ text }: { text: string }) {
  return (
    <>
      {parseInline(text).map((segment, index) => {
        const content = <LinkifiedText text={withArrows(segment.text)} />
        if (segment.type === 'bold') return <strong key={index}>{content}</strong>
        if (segment.type === 'italic') return <em key={index}>{content}</em>
        return <span key={index}>{content}</span>
      })}
    </>
  )
}

/** A list and the lists nested under its items */
function List({ block }: { block: ListBlock }) {
  const Tag = block.ordered ? 'ol' : 'ul'
  return (
    <Tag className={`flex flex-col gap-1 pl-6 ${block.ordered ? 'list-decimal' : 'list-disc'}`}>
      {block.items.map((item, index) => (
        <li key={index}>
          <Inline text={item.text} />
          {item.children.map((child, childIndex) => (
            <div key={childIndex} className="mt-1">
              <List block={child} />
            </div>
          ))}
        </li>
      ))}
    </Tag>
  )
}

/** An entry body as headings, lists and paragraphs. Built as React elements, never as HTML. */
export function KnowledgeBody({ body }: { body: string }) {
  return (
    <div className="flex flex-col gap-3">
      {parseBody(body).map((block, index) => {
        if (block.type === 'heading') {
          return block.level === 1 ? (
            <h2 key={index} className="mt-3 text-xl font-semibold text-foreground/70">
              <Inline text={block.text} />
            </h2>
          ) : (
            <h3 key={index} className="mt-1 text-lg font-semibold text-foreground/70">
              <Inline text={block.text} />
            </h3>
          )
        }
        if (block.type === 'list') return <List key={index} block={block} />
        return (
          <p key={index} className="whitespace-pre-line">
            <Inline text={block.text} />
          </p>
        )
      })}
    </div>
  )
}
