import { useEffect, useState } from 'react'
import { getLastExport } from '@/lib/last-export'

/** What the client build knows about the safety of the data in this browser. */
export function useStorageSafety() {
  const [lastExport, setLastExport] = useState(getLastExport)
  // Null until the browser answers, and for browsers that can't say
  const [persisted, setPersisted] = useState<boolean | null>(null)

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted, () => setPersisted(null))
  }, [])

  return { lastExport, persisted, refresh: () => setLastExport(getLastExport()) }
}
