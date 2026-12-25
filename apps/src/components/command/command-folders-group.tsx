"use client"

import * as React from "react"
import { Folder, FolderTree } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import {
  CommandGroup,
  CommandItem,
  CommandShortcut,
} from "@/components/ui/command"
import type {
  SearchFolderItem,
  SearchLessonFolderItem,
} from "@/lib/dal/search"

interface CommandFoldersGroupProps {
  folders: SearchFolderItem[]
  lessonFolders?: SearchLessonFolderItem[]
  onSelect: (url: string) => void
}

export function CommandFoldersGroup({
  folders,
  lessonFolders = [],
  onSelect,
}: CommandFoldersGroupProps) {
  const totalCount = folders.length + lessonFolders.length
  if (totalCount === 0) return null

  return (
    <CommandGroup heading={`Thư mục (${totalCount})`}>
      {folders.map((folder) => (
        <CommandItem
          key={folder.id}
          value={`folder:${folder.id}`}
          onSelect={() => onSelect(folder.href)}
          className="cursor-pointer gap-3 py-2"
        >
          <span className="bg-info/10 text-info flex size-8 shrink-0 items-center justify-center rounded-lg">
            <Folder className="size-4" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-center gap-1.5">
              <span className="text-foreground truncate text-xs font-semibold">
                {folder.name}
              </span>
              <Badge
                variant="outline"
                className="h-4 shrink-0 px-1.5 py-0 text-[10px] font-normal"
              >
                Từ vựng
              </Badge>
            </div>
            {folder.description && (
              <span className="text-muted-foreground truncate text-[11px]">
                {folder.description}
              </span>
            )}
          </div>
          <CommandShortcut className="shrink-0 tracking-normal">
            {folder._count.studySets} bộ thẻ
          </CommandShortcut>
        </CommandItem>
      ))}

      {lessonFolders.map((lessonFolder) => (
        <CommandItem
          key={lessonFolder.id}
          value={`lesson-folder:${lessonFolder.id}`}
          onSelect={() => onSelect(lessonFolder.href)}
          className="cursor-pointer gap-3 py-2"
        >
          <span className="bg-success/10 text-success flex size-8 shrink-0 items-center justify-center rounded-lg">
            <FolderTree className="size-4" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-center gap-1.5">
              <span className="text-foreground truncate text-xs font-semibold">
                {lessonFolder.name}
              </span>
              <Badge
                variant="outline"
                className="h-4 shrink-0 px-1.5 py-0 text-[10px] font-normal"
              >
                Kanji
              </Badge>
            </div>
            <span className="text-muted-foreground truncate text-[11px]">
              Thư mục bài học Kanji
            </span>
          </div>
          <CommandShortcut className="shrink-0 tracking-normal">
            {lessonFolder.lessonCount} bài
          </CommandShortcut>
        </CommandItem>
      ))}
    </CommandGroup>
  )
}
