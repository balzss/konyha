import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useTranslations } from 'use-intl'
import { Menu } from 'lucide-react'
import { useSidebar } from '@/components/ui/sidebar'
import { IconButton } from '@/components/inputs/IconButton'

type TopBarProps = {
  customTopbarContent?: React.ReactNode
  hideSidebarToggleMobile?: boolean
}

/**
 * When the keyboard opens, iOS Safari and Android Chrome pan or shrink only the visual viewport
 * and leave the layout viewport alone, which scrolls fixed elements out of view. Shift the element by the pan offset to keep it on screen.
 */
function usePinToVisualViewport<T extends HTMLElement>() {
  const ref = useRef<T>(null)

  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const update = () => {
      if (ref.current) ref.current.style.transform = `translateY(${vv.offsetTop}px)`
    }
    update()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
    }
  }, [])

  return ref
}

export function TopBar({
  customTopbarContent = <></>,
  hideSidebarToggleMobile = false,
}: TopBarProps) {
  const t = useTranslations('TopBar')
  const { toggleSidebar } = useSidebar()
  const navRef = usePinToVisualViewport<HTMLElement>()
  return (
    <nav
      ref={navRef}
      className="fixed top-0 right-0 z-50 flex h-14 w-full items-center gap-2 overflow-hidden border-0 border-b bg-background p-3"
    >
      <IconButton
        className={hideSidebarToggleMobile ? 'hidden sm:flex' : ''}
        icon={<Menu />}
        tooltip={t('toggleSidebar')}
        iconSize="normal"
        onClick={toggleSidebar}
      />

      <Link
        className="hidden w-48 mr-1 items-center text-2xl font-bold focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-background sm:flex focus:rounded-md"
        to="/"
      >
        Konyha
      </Link>

      <div className="flex-1 items-center">{customTopbarContent}</div>
    </nav>
  )
}
