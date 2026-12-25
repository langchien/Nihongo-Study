"use client"

import * as React from "react"
import { HistoryIcon } from "lucide-react"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"

export function RecentSessionsEmpty() {
  return (
    <Empty className="border-border bg-card/40 rounded-2xl border border-dashed py-8">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <HistoryIcon />
        </EmptyMedia>
        <EmptyTitle>Chưa có phiên học nào</EmptyTitle>
        <EmptyDescription>
          Mỗi phiên Flashcard, Luyện tập hay Trắc nghiệm Từ vựng &amp; Kanji sẽ
          được ghi nhận tự động tại đây.
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}
