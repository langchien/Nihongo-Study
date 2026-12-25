"use client"

import * as React from "react"
import { SearchX } from "lucide-react"

interface CommandEmptyStateProps {
  query: string
}

export function CommandEmptyState({ query }: CommandEmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-1.5 px-4 py-10 text-center">
      <SearchX className="text-muted-foreground/70 size-6" />
      <p className="text-foreground text-sm font-medium">
        Không tìm thấy kết quả cho &ldquo;{query}&rdquo;
      </p>
      <p className="text-muted-foreground max-w-sm text-xs">
        Thử tìm theo chữ Hán, âm Hán Việt không dấu (VD: dien, thuy), mã bài
        học (N5-01), bộ thẻ hoặc từ vựng.
      </p>
    </div>
  )
}
