"use client"

import * as React from "react"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { CommandInput } from "@/components/ui/command"

interface CommandHeaderProps {
  query: string
  onQueryChange: (val: string) => void
  onClearQuery?: () => void
}

export function CommandHeader({
  query,
  onQueryChange,
  onClearQuery,
}: CommandHeaderProps) {
  return (
    <div className="relative">
      <CommandInput
        autoFocus
        value={query}
        onValueChange={onQueryChange}
        placeholder="Tìm Kanji (Hán Việt không dấu), từ ghép, bài học, bộ thẻ, từ vựng..."
        className={query ? "pr-8" : undefined}
      />
      {query && (
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          tabIndex={-1}
          onMouseDown={(e) => e.preventDefault()}
          onClick={onClearQuery ?? (() => onQueryChange(""))}
          aria-label="Xóa từ khóa tìm kiếm"
          className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer"
        >
          <X className="size-3.5" />
        </Button>
      )}
    </div>
  )
}
