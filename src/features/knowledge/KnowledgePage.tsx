import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslations } from 'use-intl'
import { BookOpen, FilePlus, Search, SearchX, TriangleAlert } from 'lucide-react'
import { PageShell } from '@/app/layout/PageShell'
import { EditorOnly } from '@/components/layout/EditorOnly'
import { Highlight } from '@/components/layout/Highlight'
import { EmptyState } from '@/components/layout/EmptyState'
import { Loader } from '@/components/layout/Loader'
import { PageLayout } from '@/components/layout/PageLayout'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { TextInput } from '@/components/inputs/TextInput'
import { usePageTitle } from '@/hooks/use-page-title'
import { bodyPreview } from './knowledge-body'
import { searchEntries } from './knowledge-search'
import { normalize, searchWords } from '@/lib/search'
import { useKnowledge } from './use-knowledge'

export default function KnowledgePage() {
  const t = useTranslations('KnowledgePage')
  usePageTitle(t('title'))
  const { entries, loading, error } = useKnowledge()
  const [query, setQuery] = useState('')
  const results = searchEntries(entries, query)
  const words = searchWords(query)
  // While searching, a summary that doesn't contain the words gives way to the body line that does
  const showsSummary = (summary: string) =>
    summary !== '' &&
    (words.length === 0 || words.some((word) => normalize(summary).includes(word)))

  return (
    <EditorOnly>
      <PageShell
        sidebarPath="/knowledge"
        topBarContent={
          <div className="flex w-full items-center gap-2">
            <div className="relative ml-1 flex min-w-0 max-w-2xl flex-1 items-center">
              <TextInput
                placeholder={t('searchPlaceholder')}
                aria-label={t('searchLabel')}
                clearable
                icon={Search}
                value={query}
                onValueChange={(_e, value) => setQuery(value)}
                type="search"
              />
            </div>
            <span className="mr-auto" />
            <Button asChild variant="secondary" className="shrink-0 font-bold">
              <Link to="/knowledge/new" viewTransition aria-label={t('newEntry')}>
                <FilePlus />
                <span className="hidden sm:inline">{t('newEntry')}</span>
              </Link>
            </Button>
          </div>
        }
      >
        <PageLayout className="gap-3">
          {error && entries.length === 0 ? (
            <EmptyState
              icon={TriangleAlert}
              title={t('loadFailedTitle')}
              description={t('loadFailedDescription')}
            />
          ) : loading ? (
            <Loader />
          ) : entries.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title={t('emptyTitle')}
              description={t('emptyDescription')}
            />
          ) : results.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title={t('noResultsTitle')}
              description={t('noResultsDescription')}
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {results.map(({ entry, keywordMatch }) => (
                <li key={entry.id}>
                  <Link to={`/knowledge/${entry.id}`} viewTransition className="block">
                    <Card className="flex flex-col gap-1 p-3 transition-colors hover:bg-muted/40 sm:p-4">
                      <span className="text-lg font-semibold">
                        <Highlight text={entry.title} term={query} />
                      </span>
                      {keywordMatch ? (
                        <span className="truncate text-sm text-muted-foreground">
                          <Highlight
                            text={t('keywordMatch', { keywords: keywordMatch })}
                            term={query}
                          />
                        </span>
                      ) : showsSummary(entry.summary) ? (
                        <span className="line-clamp-2 text-sm text-muted-foreground">
                          <Highlight text={entry.summary} term={query} />
                        </span>
                      ) : (
                        <span className="truncate text-sm text-muted-foreground">
                          <Highlight text={bodyPreview(entry.body, query)} term={query} />
                        </span>
                      )}
                    </Card>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </PageLayout>
      </PageShell>
    </EditorOnly>
  )
}
