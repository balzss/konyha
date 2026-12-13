import * as React from "react"

import { cn } from "@/lib/utils"

// TODO: Remove this workaround once Chrome Android fixes the password manager popup issue.
// Chrome on Android shows a password manager bar above the keyboard even for non-password
// fields. type="search" doesn't trigger it, so we switch text-like inputs to search on
// Android Chrome below 768px and strip the search styling (here and in src/globals.css).
// To remove: delete `detectAndroidChrome`, `shouldApplyWorkaround`, `effectiveType` and the search
// classes below, use `type={type}`, and delete the search block in src/globals.css.
// To test on Android Chrome: no popup, input works, looks the same.
function detectAndroidChrome() {
  // Only apply workaround on mobile Android Chrome to minimize a11y impact
  const userAgent = navigator.userAgent
  const isAndroid = /Android/i.test(userAgent)
  const isChrome = /Chrome/i.test(userAgent) && !/Edg/i.test(userAgent)
  const isMobile = window.innerWidth < 768 // tablet and below

  return isAndroid && isChrome && isMobile
}

const workaroundInputModes: Record<string, React.HTMLAttributes<HTMLInputElement>['inputMode']> = {
  number: 'decimal',
  tel: 'tel',
  url: 'url',
  email: 'email',
}

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    // Decided during the first render so the input never changes type after it has mounted
    const [isAndroidChrome] = React.useState(detectAndroidChrome)
    
    // Workaround: Use type="search" on Android Chrome to prevent password manager popup
    // Only apply to text-like inputs that would trigger the issue
    const shouldApplyWorkaround = isAndroidChrome && 
      (type === 'text' || type === 'number' || type === 'tel' || type === 'url' || type === 'email' || !type)
    
    const effectiveType = shouldApplyWorkaround ? 'search' : type
    
    return (
      <input
        type={effectiveType}
        // type="search" has no keyboard of its own, so keep the one the original type would have shown
        inputMode={shouldApplyWorkaround ? workaroundInputModes[type ?? 'text'] : undefined}
        // type="search" turns the return key into a search icon, so ask for a plain one
        enterKeyHint={shouldApplyWorkaround ? 'enter' : undefined}
        className={cn(
          "flex h-9 w-full rounded-md border border-input bg-background px-3 py-2 text-base ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
          // Remove search input styling when using workaround
          shouldApplyWorkaround && "[&::-webkit-search-decoration]:appearance-none [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-results-button]:appearance-none [&::-webkit-search-results-decoration]:appearance-none",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input }
