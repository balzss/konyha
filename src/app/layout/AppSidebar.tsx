import { useTranslations } from 'use-intl'
import type { FeatureKey } from '@shared/types'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarHeader,
  SidebarFooter,
  useSidebar,
} from '@/components/ui/sidebar'
import { IconButton } from '@/components/inputs/IconButton'
import { X, Settings, ExternalLink, ArrowLeft, HandHeart } from 'lucide-react'
import { SiGithub } from '@icons-pack/react-simple-icons'
import { useSession } from '@/app/providers/SessionProvider'
import { useFeatures } from '@/hooks/use-features'
import { useOwnerProfile } from '@/hooks/use-owner-profile'
import { usePageOwner } from '@/hooks/use-page-owner'
import { contributeVisibility } from '@/lib/contribute'
import { getContributeUrl, getUserUrl } from '@/lib/urls'
import { ContributionsNavLink } from '@/features/contributions/ContributionsNavLink'
import { featureNav } from './feature-nav'
import { SidebarBuildInfo } from './SidebarBuildInfo'
import { SidebarNavLink } from './SidebarNavLink'
import { SidebarRecipesItem } from './SidebarRecipesItem'

type AppSidebarProps = {
  /** The page this sidebar is on, which highlights its entry. Pages without an entry leave it out. */
  path?: string
}

export function AppSidebar({ path }: AppSidebarProps) {
  const t = useTranslations('Navigation')
  const tTopBar = useTranslations('TopBar')
  const { isMobile, setOpenMobile } = useSidebar()
  const { user, signedIn, authMode } = useSession()
  const { handle, isOwn, showOwner } = usePageOwner()
  const { profile } = useOwnerProfile(isOwn ? null : handle)
  const features = useFeatures()

  // Tags are only filtered on the recipe list
  const [searchParams] = useSearchParams()
  const selectedTagIds = path === '/' ? (searchParams.get('tag')?.split(',') ?? []) : []

  return (
    <Sidebar>
      {isMobile && (
        <SidebarHeader className="p-3">
          <div className="flex justify-between items-center">
            <Link
              className="text-2xl font-bold focus:ring-2 focus:ring-primary focus:outline-none focus:ring-offset-2 focus:ring-offset-background focus:rounded-md"
              to="/"
              onClick={() => setOpenMobile(false)}
            >
              Konyha
            </Link>
            <IconButton
              icon={<X />}
              tooltip={tTopBar('close')}
              onClick={() => setOpenMobile(false)}
            />
          </div>
        </SidebarHeader>
      )}
      <SidebarContent className={isMobile ? '' : 'mt-16'}>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {user && !isOwn && handle && (
                <SidebarNavLink
                  href={getUserUrl(user.handle)}
                  icon={<ArrowLeft />}
                  label={t('backToMyRecipes')}
                  isActive={false}
                />
              )}
              {contributeVisibility({
                handle,
                isOwn,
                loading: false,
                acceptsContributions: profile?.acceptsContributions,
              }) === 'show' && (
                <SidebarNavLink
                  href={getContributeUrl(handle!)}
                  icon={<HandHeart />}
                  label={t('contribute')}
                  isActive={path === '/contribute'}
                />
              )}
              <SidebarRecipesItem
                href={getUserUrl(handle)}
                label={
                  showOwner && profile?.displayName
                    ? t('ownerRecipes', { name: profile.displayName })
                    : t('recipes')
                }
                // Only highlight recipes when on root path without tag filter
                isActive={path === '/' && selectedTagIds.length === 0}
                selectedTagIds={selectedTagIds}
              />
              {/* The ideas, the shopping list and the archive are private to the signed-in user */}
              {signedIn && (
                <>
                  {Object.entries(featureNav).map(([key, { path: featurePath, SidebarEntry }]) =>
                    features[key as FeatureKey] ? (
                      <SidebarEntry key={key} isActive={path === featurePath} />
                    ) : null
                  )}
                  {/* Nobody can sign in to review an inbox when there are no accounts */}
                  {authMode !== 'none' && (
                    <ContributionsNavLink isActive={path === '/contributions'} />
                  )}
                </>
              )}
              <SidebarNavLink
                href="/settings"
                icon={<Settings />}
                label={t('settings')}
                isActive={path === '/settings'}
              />
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild className="text-muted-foreground">
              <a href="https://github.com/balzss/konyha" target="_blank" rel="noopener noreferrer">
                <SiGithub className="h-4 w-4" />
                <span>{t('github')}</span>
                <ExternalLink className="h-3 w-3 ml-auto" />
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <SidebarBuildInfo />
      </SidebarFooter>
    </Sidebar>
  )
}
