"use client"

import * as React from "react"
import {
  Shuffle,
  Rotate3D,
  Play,
  Pause,
  Keyboard,
  Maximize2,
  Minimize2,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { StudySessionHeader } from "@/components/study/study-session-header"
import { FlashcardHeaderAction } from "./flashcard-header-action"

interface FlashcardHeaderProps {
  setId?: string
  exitHref?: string
  setName?: string
  currentIndex: number
  totalCards: number
  isRequeued?: boolean
  isReviewingHistory?: boolean
  isShuffle: boolean
  onToggleShuffle: () => void
  isReverse: boolean
  onToggleReverse: () => void
  isAutoPlay: boolean
  onToggleAutoPlay: () => void
  onOpenCheatsheet: () => void
  isFullscreen: boolean
  onToggleFullscreen: () => void
}

export function FlashcardHeader({
  setId = "",
  exitHref,
  setName,
  currentIndex,
  totalCards,
  isRequeued = false,
  isReviewingHistory = false,
  isShuffle,
  onToggleShuffle,
  isReverse,
  onToggleReverse,
  isAutoPlay,
  onToggleAutoPlay,
  onOpenCheatsheet,
  isFullscreen,
  onToggleFullscreen,
}: FlashcardHeaderProps) {
  return (
    <div className="flex flex-col gap-2">
      <StudySessionHeader
        setId={setId}
        exitHref={exitHref}
        setName={setName}
        current={currentIndex + 1}
        total={totalCards}
        progressColor="bg-primary"
        rightActions={
          <div className="flex items-center gap-1">
            <FlashcardHeaderAction
              icon={<Shuffle className="size-4" />}
              title="Xáo trộn thứ tự (Phím S)"
              isActive={isShuffle}
              onClick={onToggleShuffle}
            />

            <FlashcardHeaderAction
              icon={<Rotate3D className="size-4" />}
              title="Đổi mặt thẻ (Phím R)"
              isActive={isReverse}
              onClick={onToggleReverse}
            />

            <FlashcardHeaderAction
              icon={
                isAutoPlay ? (
                  <Pause className="size-4" />
                ) : (
                  <Play className="size-4" />
                )
              }
              title="Tự động phát thẻ (Auto-play)"
              isActive={isAutoPlay}
              activeClassName="bg-success-subtle text-success-foreground font-bold"
              onClick={onToggleAutoPlay}
            />

            <FlashcardHeaderAction
              icon={<Keyboard className="size-4" />}
              title="Bảng phím tắt (?)"
              onClick={onOpenCheatsheet}
            />

            <FlashcardHeaderAction
              icon={
                isFullscreen ? (
                  <Minimize2 className="size-4" />
                ) : (
                  <Maximize2 className="size-4" />
                )
              }
              title="Toàn màn hình"
              onClick={onToggleFullscreen}
            />
          </div>
        }
      />

      {(isRequeued || isReviewingHistory) && (
        <div className="flex items-center justify-center gap-2">
          {isReviewingHistory && (
            <Badge variant="outline" className="text-[11px] font-semibold">
              Đang xem lại thẻ đã chấm
            </Badge>
          )}
          {!isReviewingHistory && isRequeued && (
            <Badge
              variant="outline"
              className="border-warning/40 bg-warning-subtle text-warning-foreground text-[11px] font-semibold"
            >
              Lặp lại trong phiên
            </Badge>
          )}
        </div>
      )}
    </div>
  )
}
