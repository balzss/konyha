import { forwardRef } from 'react'
import { Button, type ButtonProps } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type QuietButtonProps = Omit<ButtonProps, 'variant'>

/** A low-key text button for secondary actions, such as adding an item. It has no hover background. */
// Radix triggers (`asChild`) attach a ref to this component to anchor popovers, so it must forward it.
export const QuietButton = forwardRef<HTMLButtonElement, QuietButtonProps>(function QuietButton(
  { className, type = 'button', ...props },
  ref
) {
  return (
    <Button
      ref={ref}
      type={type}
      variant="ghost"
      className={cn(
        'font-normal text-muted-foreground hover:bg-transparent hover:text-foreground',
        className
      )}
      {...props}
    />
  )
})
