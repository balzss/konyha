import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslations } from 'use-intl'
import { BookOpen, EllipsisVertical, Pen, Save, Trash2 } from 'lucide-react'
import { PageShell } from '@/app/layout/PageShell'
import { myToast } from '@/components/feedback/toast'
import { IconButton } from '@/components/inputs/IconButton'
import { BackButton } from '@/components/layout/BackButton'
import { CloseButton } from '@/components/layout/CloseButton'
import { EditorOnly } from '@/components/layout/EditorOnly'
import { EmptyState } from '@/components/layout/EmptyState'
import { Loader } from '@/components/layout/Loader'
import { PageLayout } from '@/components/layout/PageLayout'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { usePageTitle } from '@/hooks/use-page-title'
import {
  KNOWLEDGE_BODY_MAX_LENGTH,
  KNOWLEDGE_KEYWORDS_MAX_LENGTH,
  KNOWLEDGE_SUMMARY_MAX_LENGTH,
  KNOWLEDGE_TITLE_MAX_LENGTH,
  type KnowledgeEntry,
} from '@shared/types'
import { KnowledgeBody } from './KnowledgeBody'
import { useKnowledge, useKnowledgeMutations } from './use-knowledge'

type Draft = { title: string; summary: string; keywords: string; body: string }

const EMPTY_DRAFT: Draft = { title: '', summary: '', keywords: '', body: '' }

type EntryFormProps = {
  draft: Draft
  onChange: (draft: Draft) => void
  onSubmit: () => void
}

/** The fields of an entry. Saving and cancelling are in the top bar. */
function EntryForm({ draft, onChange, onSubmit }: EntryFormProps) {
  const t = useTranslations('KnowledgePage')

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit()
      }}
    >
      <div className="grid w-full items-center gap-2">
        <Label htmlFor="knowledge-title">{t('titleLabel')}</Label>
        <Input
          id="knowledge-title"
          value={draft.title}
          maxLength={KNOWLEDGE_TITLE_MAX_LENGTH}
          autoComplete="off"
          autoFocus={draft.title === ''}
          onChange={(e) => onChange({ ...draft, title: e.target.value })}
        />
      </div>
      <div className="grid w-full items-center gap-2">
        <Label htmlFor="knowledge-summary">{t('summaryLabel')}</Label>
        <Textarea
          id="knowledge-summary"
          value={draft.summary}
          maxLength={KNOWLEDGE_SUMMARY_MAX_LENGTH}
          placeholder={t('summaryPlaceholder')}
          className="min-h-20"
          onChange={(e) => onChange({ ...draft, summary: e.target.value })}
        />
      </div>
      <div className="grid w-full items-center gap-2">
        <Label htmlFor="knowledge-body">{t('bodyLabel')}</Label>
        <Textarea
          id="knowledge-body"
          value={draft.body}
          maxLength={KNOWLEDGE_BODY_MAX_LENGTH}
          className="min-h-64"
          onChange={(e) => onChange({ ...draft, body: e.target.value })}
        />
        <p className="text-sm text-muted-foreground">{t('formattingHint')}</p>
      </div>
      <div className="grid w-full items-center gap-2">
        <Label htmlFor="knowledge-keywords">{t('keywordsLabel')}</Label>
        <Input
          id="knowledge-keywords"
          value={draft.keywords}
          maxLength={KNOWLEDGE_KEYWORDS_MAX_LENGTH}
          placeholder={t('keywordsPlaceholder')}
          autoComplete="off"
          onChange={(e) => onChange({ ...draft, keywords: e.target.value })}
        />
      </div>
    </form>
  )
}

/** One entry: read it, edit it in place, or write a new one at /knowledge/new. */
export default function KnowledgeEntryPage() {
  const t = useTranslations('KnowledgePage')
  const navigate = useNavigate()
  const { id } = useParams()
  const isNew = id === undefined
  const { entries, loading } = useKnowledge()
  const { createEntry, updateEntry, deleteEntry } = useKnowledgeMutations()
  const { confirmDelete } = useConfirmDialog()
  // The text being edited, or null while the entry is only being read
  const [draft, setDraft] = useState<Draft | null>(isNew ? EMPTY_DRAFT : null)
  const [titleEl, setTitleEl] = useState<HTMLHeadingElement | null>(null)
  const [titleOffscreen, setTitleOffscreen] = useState(false)

  const entry: KnowledgeEntry | undefined = entries.find((e) => e.id === id)
  usePageTitle(isNew ? t('untitled') : entry?.title)

  // Show the top bar title only once the main title has scrolled under the top bar (h-14 = 56px)
  useEffect(() => {
    if (!titleEl) return
    const observer = new IntersectionObserver(
      ([observed]) => setTitleOffscreen(!observed.isIntersecting),
      { rootMargin: '-56px 0px 0px 0px' }
    )
    observer.observe(titleEl)
    return () => observer.disconnect()
  }, [titleEl])

  const goToList = () => navigate('/knowledge')
  const failed = (message: string) => ({ onError: () => myToast({ message }) })
  const saving = createEntry.isPending || updateEntry.isPending
  // A saved entry needs a change to save. The server trims title, summary and keywords, so compare them trimmed.
  const changed =
    isNew ||
    (draft !== null &&
      entry !== undefined &&
      (draft.title.trim() !== entry.title ||
        draft.summary.trim() !== entry.summary ||
        draft.keywords.trim() !== entry.keywords ||
        draft.body !== entry.body))
  const canSave = draft !== null && draft.title.trim() !== '' && changed && !saving

  const handleSave = () => {
    if (!draft || !canSave) return
    if (isNew) {
      createEntry.mutate(draft, {
        onSuccess: (created) => navigate(`/knowledge/${created.id}`, { replace: true }),
        ...failed(t('saveFailed')),
      })
    } else if (entry) {
      updateEntry.mutate(
        { id: entry.id, ...draft },
        { onSuccess: () => setDraft(null), ...failed(t('saveFailed')) }
      )
    }
  }

  const startEditing = () => {
    if (entry)
      setDraft({
        title: entry.title,
        summary: entry.summary,
        keywords: entry.keywords,
        body: entry.body,
      })
  }

  const handleDelete = async () => {
    if (!entry || !(await confirmDelete({ name: entry.title }))) return
    deleteEntry.mutate(entry.id, {
      onSuccess: () => navigate('/knowledge', { replace: true }),
      ...failed(t('deleteFailed')),
    })
  }

  let content
  if (draft) {
    content = <EntryForm draft={draft} onChange={setDraft} onSubmit={handleSave} />
  } else if (loading) {
    content = <Loader />
  } else if (!entry) {
    content = (
      <EmptyState
        icon={BookOpen}
        title={t('notFoundTitle')}
        description={t('notFoundDescription')}
      />
    )
  } else {
    content = (
      <div className="flex flex-col gap-3">
        <h1 ref={setTitleEl} className="text-3xl font-bold md:text-4xl">
          {entry.title}
        </h1>
        {entry.summary && <p className="text-muted-foreground">{entry.summary}</p>}
        <KnowledgeBody body={entry.body} />
        {entry.keywords && (
          <p className="mt-6 text-sm italic text-muted-foreground">
            {t('keywordsLabel')}: {entry.keywords}
          </p>
        )}
      </div>
    )
  }

  let topBarContent
  if (draft) {
    topBarContent = (
      <div className="flex items-center gap-2">
        <CloseButton onClick={isNew ? goToList : () => setDraft(null)} />
        <span className="mr-auto font-bold">{isNew ? t('untitled') : t('edit')}</span>
        <Button
          type="button"
          size="sm"
          variant={canSave ? 'default' : 'ghost'}
          aria-label={t('save')}
          disabled={!canSave}
          onClick={handleSave}
        >
          <Save className="h-4 w-4" />
          <span className="hidden sm:inline">{t('save')}</span>
        </Button>
      </div>
    )
  } else {
    topBarContent = (
      <div className="flex w-full items-center">
        <BackButton onClick={goToList} />
        <span
          className={`mr-auto truncate font-bold transition-opacity duration-150 ${titleOffscreen ? 'opacity-100' : 'opacity-0'}`}
          aria-hidden={!titleOffscreen}
        >
          {entry?.title}
        </span>
        {entry && (
          <div className="flex items-center gap-2">
            <IconButton icon={<Pen />} tooltip={t('edit')} onClick={startEditing} />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <IconButton icon={<EllipsisVertical />} tooltip={t('moreOptions')} />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={handleDelete}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  {t('delete')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>
    )
  }

  return (
    <EditorOnly>
      <PageShell hideSidebarToggleMobile sidebarPath="/knowledge" topBarContent={topBarContent}>
        <PageLayout className="gap-3">{content}</PageLayout>
      </PageShell>
    </EditorOnly>
  )
}
