import { cn } from '@/lib/utils'

/** A small dot that flags its parent, e.g. an active filter. The parent must be positioned. */
export function DotBadge({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'absolute h-2 w-2 rounded-full bg-primary ring-2 ring-background animate-in fade-in-0 zoom-in-50 duration-150 motion-reduce:animate-none',
        className
      )}
    />
  )
}
