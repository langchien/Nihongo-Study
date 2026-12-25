"use client"

import * as React from "react"
import { BookMarked } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import {
  CommandGroup,
  CommandItem,
  CommandShortcut,
} from "@/components/ui/command"
import type { SearchLessonItem } from "@/lib/dal/search"

interface CommandLessonsGroupProps {
  lessons: SearchLessonItem[]
  onSelect: (url: string) => void
}

export function CommandLessonsGroup({
  lessons,
  onSelect,
}: CommandLessonsGroupProps) {
  if (lessons.length === 0) return null

  return (
    <CommandGroup heading={`Bài học Kanji (${lessons.length})`}>
      {lessons.map((lesson) => (
        <CommandItem
          key={lesson.id}
          value={`lesson:${lesson.id}`}
          onSelect={() => onSelect(lesson.href)}
          className="cursor-pointer gap-3 py-2"
        >
          <span className="bg-success/10 text-success flex size-8 shrink-0 items-center justify-center rounded-lg">
            <BookMarked className="size-4" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-center gap-2">
              <Badge
                variant="secondary"
                className="h-4 shrink-0 px-1.5 py-0 font-mono text-[10px] font-semibold"
              >
                {lesson.code}
              </Badge>
              <span className="text-foreground truncate text-xs font-semibold">
                {lesson.title}
              </span>
            </div>
            {lesson.folder && (
              <span className="text-muted-foreground truncate text-[11px]">
                Thư mục: {lesson.folder.name}
              </span>
            )}
          </div>
          <CommandShortcut className="flex shrink-0 items-center gap-1.5 tracking-normal">
            {lesson.jlptLevel && (
              <Badge
                variant="outline"
                className="px-1.5 py-0 text-[10px] font-normal"
              >
                {lesson.jlptLevel}
              </Badge>
            )}
            <span>{lesson.kanjiCount} chữ</span>
          </CommandShortcut>
        </CommandItem>
      ))}
    </CommandGroup>
  )
}
