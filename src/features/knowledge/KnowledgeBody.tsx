import { LinkifiedText } from '@/components/layout/LinkifiedText'
import { parseBody } from './knowledge-body'

/** An entry body as headings, lists and paragraphs. Built as React elements, never as HTML. */
export function KnowledgeBody({ body }: { body: string }) {
  return (
    <div className="flex flex-col gap-3">
      {parseBody(body).map((block, index) => {
        if (block.type === 'heading') {
          return block.level === 1 ? (
            <h2 key={index} className="mt-3 text-xl font-semibold">
              <LinkifiedText text={block.text} />
            </h2>
          ) : (
            <h3 key={index} className="mt-1 text-lg font-semibold">
              <LinkifiedText text={block.text} />
            </h3>
          )
        }
        if (block.type === 'list') {
          const List = block.ordered ? 'ol' : 'ul'
          return (
            <List
              key={index}
              className={`flex flex-col gap-1 pl-6 ${block.ordered ? 'list-decimal' : 'list-disc'}`}
            >
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex}>
                  <LinkifiedText text={item} />
                </li>
              ))}
            </List>
          )
        }
        return (
          <p key={index} className="whitespace-pre-line">
            <LinkifiedText text={block.text} />
          </p>
        )
      })}
    </div>
  )
}
