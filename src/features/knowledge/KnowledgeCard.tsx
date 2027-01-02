import { Link } from 'react-router-dom'
import { useTranslations } from 'use-intl'
import { Card } from '@/components/ui/card'
import { Highlight } from '@/components/layout/Highlight'
import { normalize, searchWords } from '@/lib/search'
import { bodyPreview } from './knowledge-body'
import type { KnowledgeMatch } from './knowledge-search'

type KnowledgeCardProps = {
  match: KnowledgeMatch
  /** The words to highlight, and the ones that pick which line shows under the title */
  query: string
  /** Set while the list is being reordered: the card shows the handle and doesn't open the entry */
  handle?: React.ReactNode
}

/** One entry in the list: its title and the line that best explains why it is there. */
export function KnowledgeCard({
  match: { entry, keywordMatch },
  query,
  handle,
}: KnowledgeCardProps) {
  const t = useTranslations('KnowledgePage')
  const words = searchWords(query)
  // While searching, a summary that doesn't contain the words gives way to the body line that does
  const showsSummary =
    entry.summary !== '' &&
    (words.length === 0 || words.some((word) => normalize(entry.summary).includes(word)))

  const content = (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="text-lg font-semibold">
        <Highlight text={entry.title} term={query} />
      </span>
      {keywordMatch ? (
        <span className="truncate text-sm text-muted-foreground">
          <Highlight text={t('keywordMatch', { keywords: keywordMatch })} term={query} />
        </span>
      ) : showsSummary ? (
        <span className="line-clamp-2 text-sm text-muted-foreground">
          <Highlight text={entry.summary} term={query} />
        </span>
      ) : (
        <span className="truncate text-sm text-muted-foreground">
          <Highlight text={bodyPreview(entry.body, query)} term={query} />
        </span>
      )}
    </div>
  )

  if (handle) {
    return (
      <Card className="flex items-center gap-2 p-3 sm:p-4">
        {handle}
        {content}
      </Card>
    )
  }

  return (
    <Link to={`/knowledge/${entry.id}`} viewTransition className="block">
      <Card className="p-3 transition-colors hover:bg-muted/40 sm:p-4">{content}</Card>
    </Link>
  )
}
