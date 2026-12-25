import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { ownerQuery } from '@/lib/urls'
import { usePageOwner } from '@/hooks/use-page-owner'
import type { TagWithCount } from '@shared/types'

type UseTagsProps = {
  ids?: string[]
}

const NO_TAGS: TagWithCount[] = []

export const useTags = ({ ids }: UseTagsProps = {}) => {
  const { handle, loading: ownerLoading } = usePageOwner()
  const {
    data,
    isPending: loading,
    error,
  } = useQuery({
    queryKey: ['tags', handle],
    enabled: !ownerLoading,
    queryFn: () => api<TagWithCount[]>(`/api/tags${ownerQuery(handle)}`),
  })

  // Callers pass a fresh array every render, so key the filter on its contents.
  const idKey = ids?.join(',')
  const tags = useMemo(() => {
    const all = data ?? NO_TAGS
    if (idKey === undefined) return all
    const idSet = new Set(idKey.split(','))
    return all.filter((tag) => idSet.has(tag.id))
  }, [data, idKey])

  return { tags, loading, error }
}
