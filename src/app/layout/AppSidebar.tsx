import { useTranslations } from 'use-intl'
import { isReady, type FeatureKey } from '@shared/types'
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
import { X, Settings, BookOpenText, ExternalLink, ArrowLeft } from 'lucide-react'
import { SiGithub } from '@icons-pack/react-simple-icons'
import { useSession } from '@/app/providers/SessionProvider'
import { useFeatures } from '@/hooks/use-features'
import { useRecipes } from '@/features/recipes/hooks/use-recipes'
import { useOwnerProfile } from '@/hooks/use-owner-profile'
import { usePageOwner } from '@/hooks/use-page-owner'
import { getUserUrl } from '@/lib/urls'
import { AdminNavLink } from '@/features/admin/AdminNavLink'
import { featureNav } from './feature-nav'
import { SidebarBuildInfo } from './SidebarBuildInfo'
import { SidebarNavLink } from './SidebarNavLink'
import { SidebarTagList } from './SidebarTagList'

type AppSidebarProps = {
  /** The page this sidebar is on, which highlights its entry. Pages without an entry leave it out. */
  path?: string
}

export function AppSidebar({ path }: AppSidebarProps) {
  const t = useTranslations('Navigation')
  const tTopBar = useTranslations('TopBar')
  const { isMobile, setOpenMobile } = useSidebar()
  const { user, signedIn, isAdmin } = useSession()
  const { handle, isOwn } = usePageOwner()
  const { profile } = useOwnerProfile(handle)
  const { recipes } = useRecipes({ archived: false })
  const features = useFeatures()
  const readyCount = recipes.filter((recipe) => isReady(recipe.status)).length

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
              {!isOwn && profile && (
                <li className="px-2 pb-1 pt-2 text-sm font-bold">
                  {profile.displayName || profile.handle}
                </li>
              )}
              <SidebarNavLink
                href={getUserUrl(handle)}
                icon={<BookOpenText />}
                label={t('recipes')}
                badge={`${readyCount}/${recipes.length}`}
                // Only highlight recipes when on root path without tag filter
                isActive={path === '/' && selectedTagIds.length === 0}
              />
              <SidebarTagList selectedTagIds={selectedTagIds} />
              {/* The ideas, the shopping list and the archive are private to the signed-in user */}
              {signedIn && (
                <>
                  {Object.entries(featureNav).map(([key, { path: featurePath, SidebarEntry }]) =>
                    features[key as FeatureKey] ? (
                      <SidebarEntry key={key} isActive={path === featurePath} />
                    ) : null
                  )}
                </>
              )}
              <SidebarNavLink
                href="/settings"
                icon={<Settings />}
                label={t('settings')}
                isActive={path === '/settings'}
              />
              {isAdmin && <AdminNavLink isActive={path === '/admin/users'} />}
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
