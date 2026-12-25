"use client"

import * as React from "react"
import { Tag } from "lucide-react"
import {
  CommandGroup,
  CommandItem,
  CommandShortcut,
} from "@/components/ui/command"
import type { SearchTagItem } from "@/lib/dal/search"

interface CommandTagsGroupProps {
  tags: SearchTagItem[]
  onSelect: (url: string) => void
}

export function CommandTagsGroup({ tags, onSelect }: CommandTagsGroupProps) {
  if (tags.length === 0) return null

  return (
    <CommandGroup heading={`Nhãn phân loại (${tags.length})`}>
      {tags.map((tag) => (
        <CommandItem
          key={tag.id}
          value={`tag:${tag.id}`}
          onSelect={() => onSelect(tag.href)}
          className="cursor-pointer gap-3 py-2"
        >
          <span className="bg-muted flex size-8 shrink-0 items-center justify-center rounded-lg">
            <Tag className="size-4" style={{ color: tag.color }} />
          </span>
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: tag.color }}
            />
            <span className="text-foreground truncate text-xs font-semibold">
              {tag.name}
            </span>
          </div>
          <CommandShortcut className="shrink-0 tracking-normal">
            {tag.cardCount} thẻ
          </CommandShortcut>
        </CommandItem>
      ))}
    </CommandGroup>
  )
}
