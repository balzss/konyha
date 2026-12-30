import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslations } from 'use-intl'
import { HandHeart, Lock, PartyPopper } from 'lucide-react'
import { PageShell } from '@/app/layout/PageShell'
import { SortableGroups } from '@/components/inputs/SortableGroups'
import { SortableList } from '@/components/inputs/SortableList'
import { EmptyState } from '@/components/layout/EmptyState'
import { Loader } from '@/components/layout/Loader'
import { PageLayout } from '@/components/layout/PageLayout'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { TotalTimeDialog } from '@/features/recipes/components/TotalTimeDialog'
import { YieldDialog } from '@/features/recipes/components/YieldDialog'
import { useConfig } from '@/hooks/use-config'
import { useOwnerProfile } from '@/hooks/use-owner-profile'
import { usePageOwner } from '@/hooks/use-page-owner'
import { usePageTitle } from '@/hooks/use-page-title'
import { ApiError } from '@/lib/api'
import { getUserUrl } from '@/lib/urls'
import { CONTRIBUTION_LIMITS, type GroupData } from '@shared/types'
import { CaptchaWidget } from './CaptchaWidget'
import { contributionProblem } from './contribution-form'
import { useSubmitContribution } from './use-contributions'

const PRIVACY_URL = 'https://www.cloudflare.com/privacypolicy/'

/** Which message tells the guest why the send failed. */
function errorKey(
  error: unknown
): 'tooMany' | 'full' | 'tooLarge' | 'captcha' | 'closed' | 'generic' {
  if (!(error instanceof ApiError)) return 'generic'
  if (error.status === 429) return 'tooMany'
  if (error.status === 409) return 'full'
  if (error.status === 413) return 'tooLarge'
  if (error.status === 400) return 'captcha'
  if (error.status === 403 || error.status === 404) return 'closed'
  return 'generic'
}

/** The form a visitor uses to send a recipe to one user. The user reviews it before it goes live. */
export default function ContributePage() {
  const t = useTranslations('Contribute')
  const tForm = useTranslations('FormView')
  const { handle: paramHandle } = useParams()
  const handle = paramHandle ?? ''
  const { isOwn, loading: sessionLoading } = usePageOwner()
  const { profile, loading: profileLoading } = useOwnerProfile(handle)
  const { data: config } = useConfig()
  const submit = useSubmitContribution(handle)
  const siteKey = config?.captchaSiteKey

  const name = profile?.displayName || handle
  usePageTitle(t('title'))

  const [guestName, setGuestName] = useState('')
  const [title, setTitle] = useState('')
  const [ingredients, setIngredients] = useState<GroupData[]>([])
  const [instructions, setInstructions] = useState<string[]>([])
  const [notes, setNotes] = useState<string[]>([])
  const [totalTime, setTotalTime] = useState('')
  const [yieldText, setYieldText] = useState('')
  const [keepPrivate, setKeepPrivate] = useState(false)
  const [website, setWebsite] = useState('')
  const [token, setToken] = useState<string | null>(null)
  const [resetKey, setResetKey] = useState(0)

  const problem = contributionProblem(guestName, { title, ingredients })
  const waitingForCaptcha = Boolean(siteKey) && !token

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (problem) return
    submit.mutate(
      {
        guestName,
        title,
        ingredients,
        instructions,
        notes,
        totalTime: totalTime || null,
        yield: yieldText || null,
        keepPrivate,
        website,
        captchaToken: token ?? undefined,
      },
      {
        // A token works once, so a failed send needs a fresh challenge
        onError: () => {
          setToken(null)
          setResetKey((key) => key + 1)
        },
      }
    )
  }

  if (profileLoading || sessionLoading) {
    return (
      <PageShell owner={handle}>
        <PageLayout>
          <Loader />
        </PageLayout>
      </PageShell>
    )
  }

  if (!profile?.acceptsContributions || isOwn) {
    return (
      <PageShell owner={handle}>
        <PageLayout>
          <EmptyState
            icon={Lock}
            title={t('closedTitle')}
            description={t('closedDescription')}
            action={
              <Button asChild variant="outline">
                <Link to={getUserUrl(handle)}>{t('back')}</Link>
              </Button>
            }
          />
        </PageLayout>
      </PageShell>
    )
  }

  if (submit.isSuccess) {
    return (
      <PageShell owner={handle}>
        <PageLayout>
          <EmptyState
            icon={PartyPopper}
            title={t('thanksTitle')}
            description={t('thanksDescription', { name })}
            action={
              <Button asChild variant="outline">
                <Link to={getUserUrl(handle)}>{t('back')}</Link>
              </Button>
            }
          />
        </PageLayout>
      </PageShell>
    )
  }

  const fieldClass = 'grid w-full items-center gap-2'

  return (
    <PageShell owner={handle} sidebarPath="/contribute">
      <PageLayout title={t('title')} variant="list" className="pb-8">
        <form onSubmit={handleSubmit} className="flex flex-col gap-6 text-left">
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <HandHeart className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>{t('description', { name })}</span>
          </p>

          <div className={fieldClass}>
            <Label htmlFor="contribute-name">{t('yourName')}</Label>
            <Input
              id="contribute-name"
              autoComplete="name"
              maxLength={CONTRIBUTION_LIMITS.nameLength}
              value={guestName}
              onChange={(event) => setGuestName(event.target.value)}
              required
            />
          </div>

          <div className={fieldClass}>
            <Label htmlFor="contribute-title">{tForm('recipeTitle')}</Label>
            <Input
              id="contribute-title"
              maxLength={CONTRIBUTION_LIMITS.titleLength}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
            />
          </div>

          <SortableGroups
            data={ingredients}
            onDataChange={setIngredients}
            defaultLabel={tForm('ingredients')}
          />

          <SortableList
            label={tForm('instructions')}
            addItemLabel={tForm(
              instructions.length === 0 ? 'addFirstInstruction' : 'addInstruction'
            )}
            items={instructions}
            onItemsChange={setInstructions}
            multiLine
          />

          <div className="mb-3 flex gap-2">
            <YieldDialog yieldValue={yieldText} onYieldValueChange={setYieldText} />
            <TotalTimeDialog totalTimeValue={totalTime} onTotalTimeValueChange={setTotalTime} />
          </div>

          <SortableList
            label={notes.length > 0 ? tForm('notes') : undefined}
            addItemLabel={tForm('addNote')}
            flushWhenEmpty
            items={notes}
            onItemsChange={setNotes}
            multiLine
          />

          <div className="flex items-start justify-between gap-3">
            <div className={fieldClass}>
              <Label htmlFor="contribute-private">{t('keepPrivate')}</Label>
              <p id="contribute-private-hint" className="text-sm text-muted-foreground">
                {t('keepPrivateHint', { name })}
              </p>
            </div>
            <Switch
              id="contribute-private"
              aria-describedby="contribute-private-hint"
              className="mt-1"
              checked={keepPrivate}
              onCheckedChange={setKeepPrivate}
            />
          </div>

          {/* A trap for bots. People never see this field, so only a bot fills it in. */}
          <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label>
              Website
              <input
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(event) => setWebsite(event.target.value)}
              />
            </label>
          </div>

          {siteKey && <CaptchaWidget siteKey={siteKey} onToken={setToken} resetKey={resetKey} />}

          <div className="flex flex-col gap-2 text-sm text-muted-foreground">
            <p>{t('nameNotice')}</p>
            <p>{t('reviewNotice', { name })}</p>
            {siteKey && (
              <p>
                {t('captchaNotice')}{' '}
                <a
                  href={PRIVACY_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2"
                >
                  {t('captchaPrivacy')}
                </a>
              </p>
            )}
          </div>

          {problem && (guestName || title || ingredients.length > 0) && (
            <p className="text-sm text-muted-foreground">{t(`problem_${problem}`)}</p>
          )}
          {submit.isError && (
            <p className="text-sm text-destructive" role="alert">
              {t(`error_${errorKey(submit.error)}`)}
            </p>
          )}
          <Button
            type="submit"
            disabled={submit.isPending || problem !== null || waitingForCaptcha}
          >
            {t('send')}
          </Button>
        </form>
      </PageLayout>
    </PageShell>
  )
}
