"use client"

import * as React from "react"
import Link from "next/link"
import { ChevronLeft, Filter } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import {
  StudyModeHeader,
  StudyModeOptionsToolbar,
  StudyModeGrid,
  type SetDetailOverview,
  type StudyModeTagItem,
} from "@/components/study/mode-selection"
import { useStudyModeSelection } from "@/hooks/study"
import type {
  VocabStatusFilter,
  VocabTargetMode,
} from "@/lib/study/session-params"

interface StudyModeClientProps {
  setDetail: SetDetailOverview
  tags: StudyModeTagItem[]
  isCrossSet?: boolean
  backHref?: string
  backLabel?: string
  targetMode?: VocabTargetMode
  cardIds?: string[]
  initialTagId?: string | null
  initialStatus?: VocabStatusFilter
  scopeLabel?: string | null
  filteredCardCount?: number
}

export function StudyModeClient({
  setDetail,
  tags,
  isCrossSet = false,
  backHref,
  backLabel = "Quay lại",
  targetMode = "all",
  cardIds,
  initialTagId = null,
  initialStatus = "All",
  scopeLabel = null,
  filteredCardCount,
}: StudyModeClientProps) {
  const {
    isShuffle,
    setIsShuffle,
    isReverse,
    setIsReverse,
    selectedStatus,
    setSelectedStatus,
    selectedTagId,
    setSelectedTagId,
    studyModes,
  } = useStudyModeSelection(isCrossSet ? undefined : setDetail.id, {
    basePath: isCrossSet ? "/study/session" : `/study/${setDetail.id}`,
    targetMode,
    cardIds,
    initialTagId,
    initialStatus,
    scopeLabel,
  })

  const hasTargetBanner =
    targetMode !== "all" ||
    (cardIds && cardIds.length > 0) ||
    Boolean(scopeLabel)

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 pb-20">
      {isCrossSet ? (
        <div className="flex flex-col gap-4">
          {backHref && (
            <Link
              href={backHref}
              className="text-muted-foreground hover:text-foreground flex items-center gap-1.5 text-xs font-semibold transition-colors"
            >
              <ChevronLeft className="size-4" />
              <span>{backLabel}</span>
            </Link>
          )}
          <div className="border-border from-card via-card to-muted/20 rounded-3xl border bg-gradient-to-br p-6 shadow-xs sm:p-8">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="bg-primary/10 text-primary text-xs font-bold">
                  {filteredCardCount ?? setDetail.cardCount} thẻ mục tiêu
                </Badge>
                <Badge variant="outline" className="text-xs font-medium">
                  Ôn tập xuyên bộ thẻ
                </Badge>
              </div>
              <h1 className="text-foreground text-2xl font-black tracking-tight sm:text-3xl">
                {setDetail.name}
              </h1>
              {setDetail.description && (
                <p className="text-muted-foreground max-w-2xl text-xs leading-relaxed">
                  {setDetail.description}
                </p>
              )}
            </div>
          </div>
        </div>
      ) : (
        <StudyModeHeader setDetail={setDetail} />
      )}

      {!isCrossSet && hasTargetBanner && (
        <div className="border-primary/30 bg-primary/5 flex flex-wrap items-center gap-2 rounded-2xl border px-4 py-3 text-xs">
          <Filter className="text-primary size-4 shrink-0" />
          <span className="text-foreground font-semibold">
            Đang học theo tập thẻ mục tiêu:
          </span>
          <Badge variant="secondary" className="font-semibold">
            {scopeLabel ||
              (targetMode === "due"
                ? "Thẻ đến hạn SRS"
                : targetMode === "mistakes"
                  ? "Thẻ hay làm sai"
                  : `${cardIds?.length ?? 0} thẻ chọn lọc`)}
          </Badge>
          {typeof filteredCardCount === "number" && (
            <span className="text-muted-foreground">
              ({filteredCardCount} thẻ khớp)
            </span>
          )}
        </div>
      )}

      <StudyModeOptionsToolbar
        isReverse={isReverse}
        setIsReverse={setIsReverse}
        isShuffle={isShuffle}
        setIsShuffle={setIsShuffle}
        selectedStatus={selectedStatus}
        setSelectedStatus={setSelectedStatus}
        selectedTagId={selectedTagId}
        setSelectedTagId={setSelectedTagId}
        tags={tags}
      />

      <StudyModeGrid modes={studyModes} />
    </div>
  )
}
