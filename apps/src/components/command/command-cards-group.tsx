"use client"

import * as React from "react"
import { Sparkles } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import {
  CommandGroup,
  CommandItem,
  CommandShortcut,
} from "@/components/ui/command"
import type { SearchCardItem } from "@/lib/dal/search"

interface CommandCardsGroupProps {
  cards: SearchCardItem[]
  onSelect: (url: string) => void
}

export function CommandCardsGroup({ cards, onSelect }: CommandCardsGroupProps) {
  if (cards.length === 0) return null

  return (
    <CommandGroup heading={`Thẻ Từ vựng (${cards.length})`}>
      {cards.map((card) => (
        <CommandItem
          key={card.id}
          value={`card:${card.id}`}
          onSelect={() => onSelect(card.href)}
          className="cursor-pointer gap-3 py-2"
        >
          <span className="bg-warning/15 text-warning flex size-8 shrink-0 items-center justify-center rounded-lg">
            <Sparkles className="size-4" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-center gap-1.5">
              <span className="font-japanese text-foreground text-sm font-bold">
                {card.term}
              </span>
              {card.reading && (
                <span className="text-muted-foreground truncate text-xs">
                  【{card.reading}】
                </span>
              )}
              {card.jlptLevel && (
                <Badge
                  variant="secondary"
                  className="h-4 shrink-0 px-1.5 py-0 text-[10px] font-medium"
                >
                  {card.jlptLevel}
                </Badge>
              )}
            </div>
            <span className="text-foreground/85 truncate text-xs">
              {card.definition}
            </span>
            {card.example && (
              <span className="text-muted-foreground truncate text-[11px]">
                VD: {card.example}
              </span>
            )}
          </div>
          <CommandShortcut className="max-w-36 shrink-0 tracking-normal">
            <Badge
              variant="secondary"
              className="bg-primary/10 text-primary max-w-full truncate rounded-full px-2 py-0.5 text-[10px] font-medium"
            >
              {card.studySetName}
            </Badge>
          </CommandShortcut>
        </CommandItem>
      ))}
    </CommandGroup>
  )
}
