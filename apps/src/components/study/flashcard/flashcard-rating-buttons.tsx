"use client"

import * as React from "react"
import {
  AlertTriangle,
  CheckCircle2,
  CornerUpLeft,
  Eye,
  Sparkles,
  XCircle,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import type { SrsGrade } from "@/lib/srs/sm2"
import {
  VOCAB_GRADE_META,
  VOCAB_GRADE_ORDER,
} from "@/lib/study/vocab-flashcard-reducer"
import { cn } from "@/lib/utils"

function GradeIcon({ grade }: { grade: SrsGrade }) {
  switch (grade) {
    case "AGAIN":
      return <XCircle className="size-4" />
    case "HARD":
      return <AlertTriangle className="size-4" />
    case "GOOD":
      return <CheckCircle2 className="size-4" />
    case "EASY":
      return <Sparkles className="size-4" />
  }
}

export interface FlashcardRatingButtonsProps {
  isFlipped: boolean
  isReviewingHistory: boolean
  intervals: Record<SrsGrade, string> | null
  onFlip: () => void
  onGrade: (grade: SrsGrade) => void
  onExitHistory: () => void
}

export function FlashcardRatingButtons({
  isFlipped,
  isReviewingHistory,
  intervals,
  onFlip,
  onGrade,
  onExitHistory,
}: FlashcardRatingButtonsProps) {
  if (isReviewingHistory) {
    return (
      <div className="border-border bg-muted/40 flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5">
        <span className="text-muted-foreground text-xs">
          Đang xem lại thẻ đã chấm. Dùng <Kbd>←</Kbd> / <Kbd>→</Kbd> hoặc{" "}
          <Kbd>Esc</Kbd> để quay về thẻ hiện tại.
        </span>
        <Button
          type="button"
          size="sm"
          onClick={onExitHistory}
          className="gap-1.5 rounded-xl font-semibold"
        >
          <CornerUpLeft className="size-4" />
          <span>Quay về thẻ hiện tại</span>
        </Button>
      </div>
    )
  }

  if (!isFlipped) {
    return (
      <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
        <span className="text-muted-foreground text-xs">
          Lật thẻ để xem đáp án trước khi chấm điểm SM-2 (<Kbd>1</Kbd>–
          <Kbd>4</Kbd>).
        </span>
        <Button
          type="button"
          size="lg"
          onClick={onFlip}
          className="min-h-11 gap-2 rounded-2xl px-6 font-bold shadow-xs sm:min-w-52"
        >
          <Eye className="size-4" />
          <span>Lật thẻ xem đáp án</span>
          <Kbd className="bg-primary-foreground/20 text-primary-foreground">
            Space
          </Kbd>
        </Button>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
      {VOCAB_GRADE_ORDER.map((grade) => {
        const meta = VOCAB_GRADE_META[grade]
        const nextInterval = intervals?.[grade] ?? ""
        return (
          <Button
            key={grade}
            type="button"
            variant="outline"
            onClick={() => onGrade(grade)}
            aria-label={`Chấm ${meta.label} — ôn lại sau ${nextInterval} (Phím ${meta.shortcut})`}
            className={cn(
              "h-auto min-h-16 flex-col items-center justify-center gap-1 rounded-2xl px-3 py-2.5",
              meta.buttonClassName
            )}
          >
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
              <GradeIcon grade={grade} />
              <span>{meta.label}</span>
              <Kbd className="bg-background/70 text-current">
                {meta.shortcut}
              </Kbd>
            </span>
            <span className="text-xs font-normal opacity-85">
              {nextInterval}
            </span>
          </Button>
        )
      })}
    </div>
  )
}
