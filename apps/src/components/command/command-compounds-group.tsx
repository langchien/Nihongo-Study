"use client"

import * as React from "react"
import { Languages } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import {
  CommandGroup,
  CommandItem,
  CommandShortcut,
} from "@/components/ui/command"
import type { SearchCompoundItem } from "@/lib/dal/search"

interface CommandCompoundsGroupProps {
  compounds: SearchCompoundItem[]
  onSelect: (url: string) => void
}

export function CommandCompoundsGroup({
  compounds,
  onSelect,
}: CommandCompoundsGroupProps) {
  if (compounds.length === 0) return null

  return (
    <CommandGroup heading={`Từ ghép Kanji (${compounds.length})`}>
      {compounds.map((compound) => (
        <CommandItem
          key={compound.id}
          value={`compound:${compound.id}`}
          onSelect={() => onSelect(compound.href)}
          className="cursor-pointer gap-3 py-2"
        >
          <span className="bg-info/10 text-info flex size-8 shrink-0 items-center justify-center rounded-lg">
            <Languages className="size-4" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-center gap-2">
              <span className="font-japanese text-foreground text-sm font-bold">
                {compound.word}
              </span>
              <Badge
                variant="secondary"
                className="h-4 px-1.5 py-0 text-[10px] font-medium"
              >
                {compound.hanViet}
              </Badge>
            </div>
            <span className="text-muted-foreground truncate text-xs">
              {compound.meaningVi}
            </span>
          </div>
          <CommandShortcut className="shrink-0 tracking-normal">
            Từ ghép
          </CommandShortcut>
        </CommandItem>
      ))}
    </CommandGroup>
  )
}
