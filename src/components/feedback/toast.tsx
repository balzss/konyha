import { toast } from 'sonner'
import { Button } from '@/components/ui/button'

type MyToastProps = {
  message: string
  /** How long the toast stays, in milliseconds. */
  duration?: number
  /** Showing a toast with the same id replaces the earlier one instead of stacking. */
  id?: string
  action?: {
    label: string
    onClick: React.MouseEventHandler<HTMLButtonElement>
  }
}

export function myToast({ message, action, duration, id }: MyToastProps) {
  return toast(
    <div className="flex justify-between w-full items-center font-bold">
      {message}
      {action && (
        <Button variant="ghost" onClick={action.onClick}>
          {action.label}
        </Button>
      )}
    </div>,
    { duration, id }
  )
}
