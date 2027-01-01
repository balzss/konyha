/**
 * Copies text to the clipboard. `navigator.clipboard` only exists on secure origins (https or
 * localhost), so a site served over plain http falls back to selecting a hidden textarea. The
 * textarea goes inside the open dialog, because a modal dialog's focus trap won't let focus
 * move to an element outside it. Rejects when the browser refuses both ways.
 */
export async function copyToClipboard(text: string): Promise<void> {
  if (window.isSecureContext && navigator.clipboard) {
    await navigator.clipboard.writeText(text)
    return
  }

  const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
  const host = previous?.closest('[role="dialog"]') ?? document.body
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none'
  host.appendChild(area)
  try {
    area.select()
    if (!document.execCommand('copy')) throw new Error('Copy was refused')
  } finally {
    area.remove()
    previous?.focus()
  }
}
