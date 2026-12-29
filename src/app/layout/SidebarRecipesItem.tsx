import { useState } from 'react'
import { useTranslations } from 'use-intl'
import { Link } from 'react-router-dom'
import { BookOpenText, ChevronRight, Pencil, Trash2 } from 'lucide-react'
import {
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarMenuBadge,
  SidebarMenuAction,
  SidebarMenuSub,
  useSidebar,
} from '@/components/ui/sidebar'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { useTags } from '@/features/tags/use-tags'
import { useTagMutations } from '@/features/tags/use-tag-mutations'
import { RenameTagDialog } from '@/features/tags/RenameTagDialog'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { myToast } from '@/components/feedback/toast'
import { usePageOwner } from '@/hooks/use-page-owner'
import { getUserUrl } from '@/lib/urls'
import { getErrorMessage } from '@/lib/utils'
import { SidebarItemRow } from './SidebarItemRow'
import type { Tag } from '@shared/types'

// Every page mounts its own sidebar, so the open state has to outlive the component
let tagsOpenAcrossPages = false

type SidebarRecipesItemProps = {
  href: string
  label: string
  /** Muted text shown at the end of the row, like a count */
  badge: string
  isActive: boolean
  selectedTagIds: string[]
}

/** The recipes entry with the page owner's tags under it, which a signed-in user can rename and delete */
export function SidebarRecipesItem({
  href,
  label,
  badge,
  isActive,
  selectedTagIds,
}: SidebarRecipesItemProps) {
  const t = useTranslations('Navigation')
  const tTag = useTranslations('TagActions')
  const { isMobile, setOpenMobile } = useSidebar()
  const { handle, isOwn } = usePageOwner()
  const { tags } = useTags()
  const hasTags = Object.keys(tags).length > 0
  const { deleteTag } = useTagMutations()
  const { confirmDelete } = useConfirmDialog()
  const [menuOpenForTag, setMenuOpenForTag] = useState<string | null>(null)
  const [renamingTag, setRenamingTag] = useState<Tag | null>(null)
  // Starts collapsed, unless it was left open or a tag filter is active and its tag should be visible
  const [tagsOpen, setTagsOpen] = useState(tagsOpenAcrossPages || selectedTagIds.length > 0)

  const handleTagsOpenChange = (open: boolean) => {
    tagsOpenAcrossPages = open
    setTagsOpen(open)
  }

  const handleDeleteTag = async ({ id, displayName }: Tag) => {
    setMenuOpenForTag(null)
    const confirmed = await confirmDelete({ name: displayName })
    if (!confirmed) return
    deleteTag.mutate(id, {
      onSuccess: () => {
        myToast({ message: tTag('tagDeleted') })
      },
      onError: (e: unknown) => {
        myToast({ message: getErrorMessage(e, 'Error') })
      },
    })
  }

  return (
    <>
      <Collapsible
        asChild
        open={tagsOpen}
        onOpenChange={handleTagsOpenChange}
        className="group/collapsible"
      >
        <SidebarMenuItem>
          <SidebarMenuButton asChild isActive={isActive} className={hasTags ? 'pr-16' : 'pr-10'}>
            <Link to={href} onClick={() => setOpenMobile(false)}>
              <BookOpenText />
              <span className="truncate">{label}</span>
            </Link>
          </SidebarMenuButton>
          <SidebarMenuBadge
            className={`font-mono text-muted-foreground peer-hover/menu-button:text-muted-foreground peer-data-[active=true]/menu-button:text-muted-foreground ${hasTags ? 'right-7' : ''}`}
          >
            {badge}
          </SidebarMenuBadge>
          {hasTags && (
            <CollapsibleTrigger asChild>
              <SidebarMenuAction
                aria-label={t('toggleTags')}
                className="hover:bg-transparent peer-data-[active=true]/menu-button:text-muted-foreground"
              >
                <ChevronRight className="transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
              </SidebarMenuAction>
            </CollapsibleTrigger>
          )}
          {hasTags && (
            <CollapsibleContent>
              <SidebarMenuSub>
                {Object.values(tags).map((tag) => (
                  <SidebarItemRow
                    alwaysShowActionsOnMobile={false}
                    key={tag.id}
                    href={`${getUserUrl(handle)}?tag=${tag.id}`}
                    displayName={tag.displayName}
                    count={tag.recipeCount}
                    isMobile={isMobile}
                    open={menuOpenForTag === tag.id}
                    onOpenChange={(open) => setMenuOpenForTag(open ? tag.id : null)}
                    onNavigate={() => setOpenMobile(false)}
                    isActive={selectedTagIds.includes(tag.id)}
                    actions={
                      !isOwn
                        ? []
                        : [
                            {
                              key: 'rename',
                              opensDialog: true,
                              label: tTag('renameTag'),
                              icon: <Pencil className="h-4 w-4" />,
                              onSelect: () => {
                                setMenuOpenForTag(null)
                                setRenamingTag({ id: tag.id, displayName: tag.displayName })
                              },
                            },
                            {
                              key: 'delete',
                              opensDialog: true,
                              label: tTag('removeTag'),
                              icon: <Trash2 className="h-4 w-4" />,
                              onSelect: () => handleDeleteTag(tag),
                            },
                          ]
                    }
                  />
                ))}
              </SidebarMenuSub>
            </CollapsibleContent>
          )}
        </SidebarMenuItem>
      </Collapsible>
      <RenameTagDialog tag={renamingTag} onClose={() => setRenamingTag(null)} />
    </>
  )
}
