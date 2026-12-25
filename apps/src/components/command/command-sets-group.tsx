"use client"

import * as React from "react"
import { BookOpen } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import {
  CommandGroup,
  CommandItem,
  CommandShortcut,
} from "@/components/ui/command"
import type { SearchStudySetItem } from "@/lib/dal/search"

interface CommandSetsGroupProps {
  sets: SearchStudySetItem[]
  onSelect: (url: string) => void
}

export function CommandSetsGroup({ sets, onSelect }: CommandSetsGroupProps) {
  if (sets.length === 0) return null

  return (
    <CommandGroup heading={`Bộ thẻ Từ vựng (${sets.length})`}>
      {sets.map((set) => (
        <CommandItem
          key={set.id}
          value={`set:${set.id}`}
          onSelect={() => onSelect(set.href)}
          className="cursor-pointer gap-3 py-2"
        >
          <span className="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-lg">
            <BookOpen className="size-4" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-center gap-2">
              <span className="text-foreground truncate text-xs font-semibold">
                {set.name}
              </span>
              {set.folder && (
                <Badge
                  variant="secondary"
                  className="h-4 shrink-0 px-1.5 py-0 text-[10px] font-normal"
                >
                  {set.folder.name}
                </Badge>
              )}
            </div>
            {set.description && (
              <span className="text-muted-foreground truncate text-[11px]">
                {set.description}
              </span>
            )}
          </div>
          <CommandShortcut className="shrink-0 tracking-normal">
            {set.cardCount} thẻ
          </CommandShortcut>
        </CommandItem>
      ))}
    </CommandGroup>
  )
}
