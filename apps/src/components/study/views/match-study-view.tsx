"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useMatchGame } from "@/hooks/study"
import {
  MatchHeader,
  MatchGrid,
  MatchResultCard,
} from "@/components/study/match"

export interface MatchStudyViewProps {
  setId?: string
}

export function MatchStudyView({ setId }: MatchStudyViewProps) {
  const router = useRouter()

  const {
    effectiveSetId,
    exitHref,
    allCards,
    setName,
    loading,
    tiles,
    selectedTileId,
    isCompleted,
    secondsFormatted,
    penaltyCount,
    matchedPairsCount,
    totalPairs,
    personalBestSecs,
    isNewRecord,
    startNewGame,
    handleTileClick,
  } = useMatchGame({ setId })

  if (loading) {
    return (
      <div className="flex h-96 flex-col items-center justify-center gap-4">
        <div className="border-primary size-10 animate-spin rounded-full border-4 border-t-transparent" />
        <p className="text-muted-foreground text-sm font-medium">
          Đang khởi tạo trò chơi Ghép đôi (Match)...
        </p>
      </div>
    )
  }

  if (allCards.length < 2) {
    return (
      <div className="border-border bg-card mx-auto max-w-md rounded-3xl border p-8 text-center shadow-md">
        <Sparkles className="text-muted-foreground mx-auto mb-3 size-12" />
        <h3 className="text-foreground text-lg font-bold">
          Chưa đủ thẻ để chơi
        </h3>
        <p className="text-muted-foreground mt-1 mb-6 text-xs">
          Trò chơi Ghép đôi yêu cầu ít nhất 2 thẻ từ vựng.
        </p>
        <Button onClick={() => router.push(exitHref)}>Quay lại</Button>
      </div>
    )
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 pb-20">
      <MatchHeader
        setId={effectiveSetId}
        exitHref={exitHref}
        setName={setName}
        secondsFormatted={secondsFormatted}
        totalPairs={totalPairs}
        matchedPairsCount={matchedPairsCount}
        onRestart={() => startNewGame(allCards)}
      />

      {!isCompleted ? (
        <MatchGrid
          tiles={tiles}
          selectedTileId={selectedTileId}
          onTileClick={handleTileClick}
        />
      ) : (
        <MatchResultCard
          setId={effectiveSetId}
          exitHref={exitHref}
          secondsFormatted={secondsFormatted}
          totalPairs={totalPairs}
          penaltyCount={penaltyCount}
          personalBestSecs={personalBestSecs}
          isNewRecord={isNewRecord}
          onRestart={() => startNewGame(allCards)}
        />
      )}
    </div>
  )
}
