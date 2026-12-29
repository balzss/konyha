import { useNavigate } from 'react-router-dom'
import { useTranslations } from 'use-intl'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { Inbox } from 'lucide-react'
import { PageShell } from '@/app/layout/PageShell'
import { myToast } from '@/components/feedback/toast'
import { EditorOnly } from '@/components/layout/EditorOnly'
import { EmptyState } from '@/components/layout/EmptyState'
import { Loader } from '@/components/layout/Loader'
import { PageLayout } from '@/components/layout/PageLayout'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { usePageTitle } from '@/hooks/use-page-title'
import { getRecipeEditUrl } from '@/lib/urls'
import type { Contribution, RecipeStatus } from '@shared/types'
import { ContributionCard } from './ContributionCard'
import {
  useContributions,
  usePublishContribution,
  useRejectContribution,
} from './use-contributions'

/** The submissions guests sent to the signed-in user. Nothing here is public until it's published. */
export default function ContributionsPage() {
  const t = useTranslations('Contributions')
  const tConfirm = useTranslations('ConfirmDialog')
  usePageTitle(t('title'))
  const navigate = useNavigate()
  const { confirm } = useConfirmDialog()
  const { contributions, loading } = useContributions()
  const publish = usePublishContribution()
  const reject = useRejectContribution()
  const busy = publish.isPending || reject.isPending

  const handlePublish = (contribution: Contribution, status: RecipeStatus) =>
    publish.mutate(
      { id: contribution.id, status },
      {
        onSuccess: () => myToast({ message: t('published', { title: contribution.title }) }),
        onError: () => myToast({ message: t('publishFailed') }),
      }
    )

  // The recipe starts as a draft, then the normal editor opens for the changes before it goes live
  const handleOpenInEditor = (contribution: Contribution) =>
    publish.mutate(
      { id: contribution.id, status: 'development' },
      {
        onSuccess: (recipe) => navigate(getRecipeEditUrl(recipe.id), { viewTransition: true }),
        onError: () => myToast({ message: t('publishFailed') }),
      }
    )

  const handleReject = async (contribution: Contribution) => {
    const confirmed = await confirm({
      title: t('rejectTitle', { title: contribution.title }),
      description: t('rejectDescription', { name: contribution.guestName }),
      confirmText: t('reject'),
      cancelText: tConfirm('cancelButton'),
      destructive: true,
    })
    if (!confirmed) return
    reject.mutate(contribution.id, { onError: () => myToast({ message: t('rejectFailed') }) })
  }

  return (
    <EditorOnly>
      <PageShell
        sidebarPath="/contributions"
        topBarContent={
          <span className="mr-4 font-bold">
            {t('title')}
            {contributions.length > 0 && ` (${contributions.length})`}
          </span>
        }
      >
        <PageLayout className="gap-3">
          {loading ? (
            <Loader />
          ) : contributions.length === 0 ? (
            <EmptyState icon={Inbox} title={t('emptyTitle')} description={t('emptyDescription')} />
          ) : (
            <MotionConfig reducedMotion="user">
              <div className="grid grid-cols-1 gap-3">
                <AnimatePresence initial={false}>
                  {contributions.map((contribution) => (
                    <motion.div
                      key={contribution.id}
                      layout="position"
                      initial={{ opacity: 0, y: 12, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      transition={{ duration: 0.2, ease: 'easeOut' }}
                    >
                      <ContributionCard
                        contribution={contribution}
                        busy={busy}
                        onPublish={() =>
                          handlePublish(
                            contribution,
                            contribution.keepPrivate ? 'ready_private' : 'ready_public'
                          )
                        }
                        onOpenInEditor={() => handleOpenInEditor(contribution)}
                        onReject={() => handleReject(contribution)}
                      />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </MotionConfig>
          )}
        </PageLayout>
      </PageShell>
    </EditorOnly>
  )
}
