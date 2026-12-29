import { createContext, useContext, useLayoutEffect, useState, type ComponentProps } from 'react'
import { cn } from '@/lib/utils'
import { useIsMobile } from '@/hooks/use-mobile'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer'

/** A dialog on larger screens and a bottom drawer on phones, with the same parts either way */
const MobileContext = createContext(false)
/** The `open` prop, or undefined when the caller leaves the dialog uncontrolled */
const OpenContext = createContext<boolean | undefined>(undefined)

/** Height of the on-screen keyboard and the visible area above it, tracked from the visual viewport while enabled */
function useKeyboardInset(enabled: boolean) {
  const [inset, setInset] = useState({ keyboard: 0, visibleHeight: window.innerHeight })

  // A layout effect, so a drawer that opens after the viewport changed paints with fresh values
  useLayoutEffect(() => {
    const vv = window.visualViewport
    if (!enabled || !vv) return
    const update = () => {
      const next = {
        keyboard: Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)),
        visibleHeight: vv.height,
      }
      // Viewport scroll events often change neither value, so skip those re-renders
      setInset((prev) =>
        prev.keyboard === next.keyboard && prev.visibleHeight === next.visibleHeight ? prev : next
      )
    }
    update()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
    }
  }, [enabled])

  return inset
}

export function ResponsiveDialog(props: ComponentProps<typeof Dialog>) {
  const isMobile = useIsMobile()
  const Root = isMobile ? Drawer : Dialog
  return (
    <MobileContext.Provider value={isMobile}>
      <OpenContext.Provider value={props.open}>
        <Root
          {...props}
          {...(isMobile && { shouldScaleBackground: false, repositionInputs: false })}
        />
      </OpenContext.Provider>
    </MobileContext.Provider>
  )
}

export function ResponsiveDialogTrigger(props: ComponentProps<typeof DialogTrigger>) {
  const Trigger = useContext(MobileContext) ? DrawerTrigger : DialogTrigger
  return <Trigger {...props} />
}

export function ResponsiveDialogClose(props: ComponentProps<typeof DialogClose>) {
  const Close = useContext(MobileContext) ? DrawerClose : DialogClose
  return <Close {...props} />
}

export function ResponsiveDialogContent({
  className,
  children,
  ...props
}: ComponentProps<typeof DialogContent>) {
  const isMobile = useContext(MobileContext)
  const open = useContext(OpenContext)
  // Only an open drawer listens to the viewport: a list renders one closed share dialog per recipe
  const { keyboard, visibleHeight } = useKeyboardInset(isMobile && open !== false)
  if (isMobile) {
    // The content is portaled, but React clicks still bubble to the trigger's ancestors (e.g. the
    // recipe card's selection handler), so stop them here. Pointer and touch starts must keep
    // bubbling: stopping them hides inside presses from Radix's outside-press check, which then
    // swallows the next outside press.
    return (
      <DrawerContent
        {...props}
        // Sit on top of the keyboard and never grow past the visible area (clear of the status bar)
        style={{
          bottom: keyboard,
          maxHeight: `calc(${visibleHeight}px - env(safe-area-inset-top) - 1rem)`,
          ...props.style,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header and body supply their own padding, so the footer can clear the home indicator */}
        <div
          className="min-h-0 overflow-y-auto"
          style={{ paddingBottom: keyboard ? 0 : 'env(safe-area-inset-bottom)' }}
        >
          {children}
        </div>
      </DrawerContent>
    )
  }
  return (
    <DialogContent
      {...props}
      className={cn('w-11/12 sm:max-w-lg rounded-lg', className)}
      onClick={(e) => e.stopPropagation()}
    >
      {children}
    </DialogContent>
  )
}

export function ResponsiveDialogHeader(props: ComponentProps<typeof DialogHeader>) {
  const Header = useContext(MobileContext) ? DrawerHeader : DialogHeader
  return <Header {...props} />
}

export function ResponsiveDialogTitle(props: ComponentProps<typeof DialogTitle>) {
  const Title = useContext(MobileContext) ? DrawerTitle : DialogTitle
  return <Title {...props} />
}

export function ResponsiveDialogDescription(props: ComponentProps<typeof DialogDescription>) {
  const Description = useContext(MobileContext) ? DrawerDescription : DialogDescription
  return <Description {...props} />
}

/** Body padding: the drawer has none of its own, the dialog already pads its content */
export function ResponsiveDialogBody({ className, ...props }: ComponentProps<'div'>) {
  const isMobile = useContext(MobileContext)
  return <div className={cn(isMobile && 'px-4 pb-4', className)} {...props} />
}
