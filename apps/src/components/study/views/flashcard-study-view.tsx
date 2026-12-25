"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Layers } from "lucide-react"
import { Button } from "@/components/ui/button"
import { StudySummary } from "@/components/study/study-summary"
import { ShortcutsCheatsheetModal } from "@/components/modals/shortcuts-cheatsheet-modal"
import { useFlashcardSession } from "@/hooks/study"
import {
  FlashcardHeader,
  FlashcardViewer,
  FlashcardActionBar,
} from "@/components/study/flashcard"

export interface FlashcardStudyViewProps {
  setId?: string
}

export function FlashcardStudyView({ setId }: FlashcardStudyViewProps) {
  const router = useRouter()

  const {
    effectiveSetId,
    exitHref,
    cards,
    totalCards,
    setName,
    loading,
    currentIndex,
    currentCard,
    isRequeued,
    isReviewingHistory,
    isFlipped,
    isRawFlipped,
    isReverse,
    isShuffle,
    isAutoPlay,
    setIsAutoPlay,
    isFullscreen,
    toggleFullscreen,
    cheatsheetOpen,
    setCheatsheetOpen,
    requeueHardEnabled,
    canUndo,
    canGoPrev,
    canGoNext,
    intervals,
    announcement,
    forgottenCards,
    correctCount,
    incorrectCount,
    totalAnswered,
    isCompleted,
    totalDuration,
    handleFlip,
    handleSpeak,
    handleGrade,
    handleUndo,
    handlePrevHistory,
    handleNextHistory,
    handleExitHistory,
    handleToggleShuffle,
    handleToggleReverse,
    handleToggleRequeueHard,
    handleRestart,
    handleReviewMistakes,
  } = useFlashcardSession({ setId })

  if (loading) {
    return (
      <div className="flex h-96 flex-col items-center justify-center gap-4">
        <div className="border-primary size-10 animate-spin rounded-full border-4 border-t-transparent" />
        <p className="text-muted-foreground text-sm font-medium">
          Đang khởi tạo Flashcard SM-2...
        </p>
      </div>
    )
  }

  if (cards.length === 0) {
    return (
      <div className="border-border bg-card mx-auto max-w-md rounded-3xl border p-8 text-center shadow-md">
        <Layers className="text-muted-foreground mx-auto mb-3 size-12" />
        <h3 className="text-foreground text-lg font-bold">
          Không có thẻ nào để học
        </h3>
        <p className="text-muted-foreground mt-1 mb-6 text-xs">
          Phạm vi hiện tại chưa có thẻ từ vựng nào phù hợp.
        </p>
        <Button onClick={() => router.push(exitHref)}>Quay lại</Button>
      </div>
    )
  }

  if (isCompleted) {
    return (
      <div className="py-8">
        <StudySummary
          setId={effectiveSetId}
          exitHref={exitHref}
          setName={setName}
          mode="Flashcard"
          totalCards={totalAnswered}
          correctCards={correctCount}
          incorrectCards={incorrectCount}
          durationSeconds={totalDuration}
          onRestart={handleRestart}
          onReviewMistakes={handleReviewMistakes}
          hasMistakes={forgottenCards.length > 0}
        />
      </div>
    )
  }

  if (!currentCard) return null

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 pb-12">
      <div
        className="sr-only"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {announcement}
      </div>

      {/* 1. Top Controls Bar */}
      <FlashcardHeader
        setId={effectiveSetId}
        exitHref={exitHref}
        setName={setName}
        currentIndex={currentIndex}
        totalCards={totalCards}
        isRequeued={isRequeued}
        isReviewingHistory={isReviewingHistory}
        isShuffle={isShuffle}
        onToggleShuffle={handleToggleShuffle}
        isReverse={isReverse}
        onToggleReverse={handleToggleReverse}
        isAutoPlay={isAutoPlay}
        onToggleAutoPlay={() => setIsAutoPlay((prev) => !prev)}
        onOpenCheatsheet={() => setCheatsheetOpen(true)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
      />

      {/* 2. 3D Flashcard Viewer */}
      <FlashcardViewer
        card={currentCard}
        isFlipped={isFlipped}
        isReverse={isReverse}
        onFlip={handleFlip}
        onSpeak={handleSpeak}
      />

      {/* 3. SM-2 4-button Rating, History Navigation, Undo & Requeue Hard Toggle */}
      <FlashcardActionBar
        isFlipped={isRawFlipped}
        isReviewingHistory={isReviewingHistory}
        canUndo={canUndo}
        canGoPrev={canGoPrev}
        canGoNext={canGoNext}
        requeueHardEnabled={requeueHardEnabled}
        intervals={intervals}
        onPrevHistory={handlePrevHistory}
        onNextHistory={handleNextHistory}
        onExitHistory={handleExitHistory}
        onFlip={handleFlip}
        onGrade={handleGrade}
        onUndo={handleUndo}
        onToggleRequeueHard={handleToggleRequeueHard}
      />

      {/* 4. Cheatsheet Modal */}
      <ShortcutsCheatsheetModal
        open={cheatsheetOpen}
        onOpenChange={setCheatsheetOpen}
      />
    </div>
  )
}
