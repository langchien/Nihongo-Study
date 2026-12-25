"use client"

import * as React from "react"
import { CheckCircle2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import {
  CommandGroup,
  CommandItem,
  CommandShortcut,
} from "@/components/ui/command"
import type { SearchKanjiItem } from "@/lib/dal/search"

interface CommandKanjiGroupProps {
  kanjis: SearchKanjiItem[]
  onSelect: (url: string) => void
}

export function CommandKanjiGroup({
  kanjis,
  onSelect,
}: CommandKanjiGroupProps) {
  if (kanjis.length === 0) return null

  return (
    <CommandGroup heading={`Chữ Hán · Kanji (${kanjis.length})`}>
      {kanjis.map((kanji) => (
        <CommandItem
          key={kanji.id}
          value={`kanji:${kanji.id}`}
          onSelect={() => onSelect(kanji.href)}
          className="cursor-pointer gap-3 py-2"
        >
          <span className="font-japanese bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-lg text-base font-bold">
            {kanji.character}
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-center gap-1.5">
              <span className="text-foreground text-xs font-semibold tracking-wide uppercase">
                {kanji.hanViet}
              </span>
              {kanji.isLearned && (
                <CheckCircle2
                  className="text-success size-3.5 shrink-0"
                  aria-label="Đã học"
                />
              )}
              {kanji.jlptLevel && (
                <Badge
                  variant="secondary"
                  className="h-4 px-1.5 py-0 text-[10px] font-medium"
                >
                  {kanji.jlptLevel}
                </Badge>
              )}
            </div>
            <span className="text-muted-foreground truncate text-xs">
              {kanji.meaningVi}
            </span>
          </div>
          <CommandShortcut className="flex shrink-0 items-center gap-1 tracking-normal">
            {kanji.lesson ? (
              <Badge
                variant="outline"
                className="px-1.5 py-0 text-[10px] font-normal"
              >
                {kanji.lesson.code}
              </Badge>
            ) : (
              <span>Kanji</span>
            )}
          </CommandShortcut>
        </CommandItem>
      ))}
    </CommandGroup>
  )
}
