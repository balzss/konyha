import { useEffect, type ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { TopBar } from '@/components/layout/TopBar'
import { PageOwnerContext } from '@/hooks/use-page-owner'
import { rememberOwner } from '@/lib/remembered-owner'
import { AppSidebar } from './AppSidebar'

type PageShellProps = {
  /** Content of the top bar, next to the sidebar toggle and the logo. */
  topBarContent?: ReactNode
  hideSidebarToggleMobile?: boolean
  /** Path the sidebar uses to highlight the current item. */
  sidebarPath?: string
  /** Handle of the page's owner, for pages that don't have it in the URL */
  owner?: string
  mainClassName?: string
  children: ReactNode
}

/** The frame every page shares: top bar, sidebar and the main area under the top bar. */
export function PageShell({
  topBarContent,
  hideSidebarToggleMobile,
  sidebarPath,
  owner,
  mainClassName = 'w-full min-w-0 mt-16 mx-auto',
  children,
}: PageShellProps) {
  // Pages that have no owner of their own, like Settings, show the one a visitor viewed last
  const { handle: urlHandle } = useParams()
  const pageOwner = urlHandle ?? owner
  useEffect(() => {
    if (pageOwner) rememberOwner(pageOwner)
  }, [pageOwner])

  return (
    <PageOwnerContext.Provider value={owner}>
      <div className="flex w-full">
        <TopBar
          hideSidebarToggleMobile={hideSidebarToggleMobile}
          customTopbarContent={topBarContent}
        />
        <AppSidebar path={sidebarPath} />
        <main className={mainClassName}>{children}</main>
      </div>
    </PageOwnerContext.Provider>
  )
}
