"use client"

import * as React from "react"
import { ArrowLeft, ArrowRight, Undo2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Kbd } from "@/components/ui/kbd"
import type { SrsGrade } from "@/lib/srs/sm2"
import { FlashcardRatingButtons } from "./flashcard-rating-buttons"
import { FlashcardShortcutsCheatsheet } from "./flashcard-shortcuts-cheatsheet"

interface FlashcardActionBarProps {
  isFlipped: boolean
  isReviewingHistory: boolean
  canUndo: boolean
  canGoPrev: boolean
  canGoNext: boolean
  requeueHardEnabled: boolean
  intervals: Record<SrsGrade, string> | null
  onPrevHistory: () => void
  onNextHistory: () => void
  onExitHistory: () => void
  onFlip: () => void
  onGrade: (grade: SrsGrade) => void
  onUndo: () => void
  onToggleRequeueHard: (enabled: boolean) => void
}

export function FlashcardActionBar({
  isFlipped,
  isReviewingHistory,
  canUndo,
  canGoPrev,
  canGoNext,
  requeueHardEnabled,
  intervals,
  onPrevHistory,
  onNextHistory,
  onExitHistory,
  onFlip,
  onGrade,
  onUndo,
  onToggleRequeueHard,
}: FlashcardActionBarProps) {
  const switchId = React.useId()

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      {/* 4 nút SM-2 / nút lật thẻ / thanh thoát lịch sử */}
      <FlashcardRatingButtons
        isFlipped={isFlipped}
        isReviewingHistory={isReviewingHistory}
        intervals={intervals}
        onFlip={onFlip}
        onGrade={onGrade}
        onExitHistory={onExitHistory}
      />

      {/* Điều hướng lịch sử + Undo + công tắc lặp lại thẻ Khó */}
      <div className="border-border/60 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onPrevHistory}
            disabled={!canGoPrev}
            className="h-8 gap-1 rounded-xl text-xs"
            title="Xem lại thẻ đã chấm trước đó (Phím ←)"
          >
            <ArrowLeft className="size-3.5" />
            <span className="hidden sm:inline">Trước</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onNextHistory}
            disabled={!canGoNext}
            className="h-8 gap-1 rounded-xl text-xs"
            title="Tiến tới thẻ tiếp theo trong lịch sử (Phím →)"
          >
            <span className="hidden sm:inline">Sau</span>
            <ArrowRight className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onUndo}
            disabled={!canUndo}
            className="h-8 gap-1.5 rounded-xl text-xs font-semibold"
            title="Hoàn tác lần chấm gần nhất (Phím Z)"
          >
            <Undo2 className="size-3.5" />
            <span>Hoàn tác</span>
            <Kbd>Z</Kbd>
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Switch
            id={switchId}
            size="sm"
            checked={requeueHardEnabled}
            onCheckedChange={onToggleRequeueHard}
          />
          <Label
            htmlFor={switchId}
            className="text-muted-foreground cursor-pointer text-xs font-normal"
          >
            Lặp lại cả thẻ Khó trong phiên
          </Label>
        </div>
      </div>

      {/* Keyboard shortcuts helper cheatsheet */}
      <FlashcardShortcutsCheatsheet />
    </div>
  )
}
