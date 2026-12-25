"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { useTTS } from "@/hooks/useTTS"
import { getMistakeCardsAction } from "@/actions/study"
import { buildStudyQueryString } from "@/lib/study/session-params"
import type { JLPTLevel } from "@/generated/prisma/client"
import type { MistakeCard, MistakeReviewMode } from "@/types/mistakes"

interface UseMistakesNotebookProps {
  initialItems: MistakeCard[]
}

export function useMistakesNotebook({
  initialItems,
}: UseMistakesNotebookProps) {
  const router = useRouter()
  const { speak } = useTTS()

  const [items, setItems] = React.useState<MistakeCard[]>(initialItems)
  const [isFilterPending, startFilterTransition] = React.useTransition()

  // Filters & Sorting
  const [selectedSetId, setSelectedSetId] = React.useState<string>("all")
  const [selectedJLPT, setSelectedJLPT] = React.useState<string>("all")
  const [sortBy, setSortBy] = React.useState<string>("incorrectCount")

  // Launch Review Dialog
  const [launchModalOpen, setLaunchModalOpen] = React.useState(false)
  const [chosenMode, setChosenMode] =
    React.useState<MistakeReviewMode>("Flashcard")
  const [isStartingReview, setIsStartingReview] = React.useState(false)

  // Lọc danh sách Error Pool
  const handleFilterChange = React.useCallback(
    (newSetId = selectedSetId, newJLPT = selectedJLPT, newSortBy = sortBy) => {
      setSelectedSetId(newSetId)
      setSelectedJLPT(newJLPT)
      setSortBy(newSortBy)

      startFilterTransition(async () => {
        const res = await getMistakeCardsAction({
          studySetId: newSetId !== "all" ? newSetId : undefined,
          jlpt: newJLPT !== "all" ? (newJLPT as JLPTLevel) : undefined,
          sortBy: newSortBy,
        })

        if (res.success && res.data) {
          setItems(res.data as unknown as MistakeCard[])
        } else {
          toast.error(res.error || "Không thể tải danh sách lỗi sai.")
        }
      })
    },
    [selectedSetId, selectedJLPT, sortBy]
  )

  // Lấy danh sách unique StudySets từ initialItems để làm bộ lọc
  const uniqueSets = React.useMemo(() => {
    const map = new Map<string, string>()
    for (const item of initialItems) {
      if (item.studySet) {
        map.set(item.studySet.id, item.studySet.name)
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }))
  }, [initialItems])

  // Điều hướng tới đúng tập thẻ lỗi sai (theo bộ thẻ hoặc xuyên bộ thẻ)
  const handleStartReviewSession = React.useCallback(async () => {
    if (items.length === 0) {
      toast.info("Không có thẻ nào để ôn tập.")
      setLaunchModalOpen(false)
      return
    }

    setIsStartingReview(true)
    try {
      const modeSlug = chosenMode.toLowerCase()
      const useExplicitIds = selectedJLPT !== "all"
      const qs = buildStudyQueryString({
        targetMode: "mistakes",
        cardIds: useExplicitIds ? items.map((c) => c.id) : undefined,
        scopeLabel:
          selectedJLPT !== "all"
            ? `Lỗi sai từ vựng ${selectedJLPT}`
            : selectedSetId !== "all"
              ? "Lỗi sai trong bộ thẻ"
              : "Sổ tay lỗi sai từ vựng",
      })

      if (selectedSetId !== "all") {
        router.push(`/study/${selectedSetId}/${modeSlug}${qs}`)
      } else {
        router.push(`/study/session/${modeSlug}${qs}`)
      }
    } finally {
      setIsStartingReview(false)
      setLaunchModalOpen(false)
    }
  }, [items, selectedSetId, selectedJLPT, chosenMode, router])

  return {
    items,
    isFilterPending,
    selectedSetId,
    selectedJLPT,
    sortBy,
    uniqueSets,
    launchModalOpen,
    setLaunchModalOpen,
    chosenMode,
    setChosenMode,
    isStartingReview,
    handleFilterChange,
    handleStartReviewSession,
    speak,
  }
}
