"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import { useTTS } from "@/hooks/useTTS"
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts"
import { useOptionalAppSettings } from "@/components/providers/app-settings-provider"
import { recordSrsReviewAction, undoSrsReviewAction } from "@/actions/srs"
import { startStudySessionAction, endStudySessionAction } from "@/actions/study"
import { previewIntervals, type SrsGrade } from "@/lib/srs/sm2"
import type { SrsReviewSnapshot } from "@/lib/srs/service"
import {
  parseStudySessionParams,
  resolveStudyExitHref,
} from "@/lib/study/session-params"
import {
  createInitialVocabFlashcardState,
  deriveVocabForgottenCards,
  deriveVocabGradeCounts,
  vocabFlashcardReducer,
  type VocabFlashcardQueueAction,
  type VocabFlashcardQueueState,
} from "@/lib/study/vocab-flashcard-reducer"
import type { FlashcardItem } from "@/types/flashcard"

const DETERMINISTIC_PREVIEW_DATE = new Date(0)

interface UseFlashcardSessionProps {
  setId?: string
}

export function useFlashcardSession({ setId }: UseFlashcardSessionProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const settings = useOptionalAppSettings()

  const parsedParams = React.useMemo(
    () => parseStudySessionParams(searchParams),
    [searchParams]
  )
  const effectiveSetId = setId ?? parsedParams.setId ?? undefined
  const exitHref = React.useMemo(
    () =>
      resolveStudyExitHref({
        setId: effectiveSetId,
        targetMode: parsedParams.targetMode,
        tagId: parsedParams.tagId,
      }),
    [effectiveSetId, parsedParams.targetMode, parsedParams.tagId]
  )

  const { speak } = useTTS()

  const [queueState, dispatchRaw] = React.useReducer(
    vocabFlashcardReducer,
    undefined,
    () =>
      createInitialVocabFlashcardState([], {
        requeueAgain: true,
        requeueHardEnabled: settings.requeueHardEnabled,
      })
  )

  const [setName, setSetName] = React.useState("")
  const [sessionId, setSessionId] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [cheatsheetOpen, setCheatsheetOpen] = React.useState(false)
  const [isReverse, setIsReverse] = React.useState(parsedParams.reverse)
  const [isShuffle, setIsShuffle] = React.useState(parsedParams.shuffle)
  const [isAutoPlay, setIsAutoPlay] = React.useState(false)
  const [isFullscreen, setIsFullscreen] = React.useState(false)
  const [totalDuration, setTotalDuration] = React.useState(0)

  const stateRef = React.useRef<VocabFlashcardQueueState>(queueState)
  const mutationChainRef = React.useRef<Promise<void>>(Promise.resolve())
  const serverSnapshotsRef = React.useRef<Map<number, SrsReviewSnapshot>>(
    new Map()
  )
  const startTimeRef = React.useRef<number>(0)
  const cardStartTimeRef = React.useRef<number>(0)
  const sessionIdRef = React.useRef<string | null>(null)
  const endedSessionRef = React.useRef<boolean>(false)
  const initialCardCountRef = React.useRef<number>(0)

  React.useEffect(() => {
    stateRef.current = queueState
  }, [queueState])

  React.useEffect(() => {
    sessionIdRef.current = sessionId
  }, [sessionId])

  const dispatchSync = React.useCallback(
    (action: VocabFlashcardQueueAction) => {
      const next = vocabFlashcardReducer(stateRef.current, action)
      stateRef.current = next
      dispatchRaw(action)
      return next
    },
    []
  )

  const enqueueMutation = React.useCallback((task: () => Promise<void>) => {
    mutationChainRef.current = mutationChainRef.current
      .then(task)
      .catch(() => undefined)
  }, [])

  // Đồng bộ công tắc requeueHardEnabled theo AppSettings khi mới vào
  React.useEffect(() => {
    dispatchSync({
      type: "SET_REQUEUE_HARD",
      enabled: settings.requeueHardEnabled,
    })
  }, [settings.requeueHardEnabled, dispatchSync])

  // Tải danh sách thẻ và bắt đầu session
  const initSession = React.useCallback(
    async (shuffleMode = isShuffle) => {
      setLoading(true)
      setIsAutoPlay(false)
      endedSessionRef.current = false
      serverSnapshotsRef.current.clear()
      startTimeRef.current = Date.now()
      cardStartTimeRef.current = Date.now()

      try {
        const res = await startStudySessionAction({
          studySetId: effectiveSetId || null,
          mode: "Flashcard",
          targetMode: parsedParams.targetMode,
          cardIds:
            parsedParams.cardIds.length > 0 ? parsedParams.cardIds : undefined,
          scopeLabel: parsedParams.scopeLabel,
          shuffle: shuffleMode,
          reverse: parsedParams.reverse,
          filterByStatus: parsedParams.status,
          filterByTags: parsedParams.tagId ? [parsedParams.tagId] : [],
        })

        if (res.success && res.data) {
          const loadedCards = res.data.cards as unknown as FlashcardItem[]
          initialCardCountRef.current = loadedCards.length
          setSessionId(res.data.session.id)
          sessionIdRef.current = res.data.session.id

          if (parsedParams.scopeLabel) {
            setSetName(parsedParams.scopeLabel)
          } else if (loadedCards.length > 0 && loadedCards[0].studySet?.name) {
            setSetName(loadedCards[0].studySet.name)
          }

          dispatchSync({
            type: "RESET_DECK",
            cards: loadedCards,
            requeueHardEnabled: settings.requeueHardEnabled,
          })
        } else {
          toast.error(res.error || "Không thể tải danh sách thẻ học.")
          router.push(exitHref)
        }
      } catch (err) {
        console.error("Error starting flashcard session:", err)
        toast.error("Lỗi kết nối máy chủ.")
      } finally {
        setLoading(false)
        cardStartTimeRef.current = Date.now()
      }
    },
    [
      effectiveSetId,
      parsedParams.targetMode,
      parsedParams.cardIds,
      parsedParams.scopeLabel,
      parsedParams.reverse,
      parsedParams.status,
      parsedParams.tagId,
      isShuffle,
      settings.requeueHardEnabled,
      dispatchSync,
      router,
      exitHref,
    ]
  )

  const didInitRef = React.useRef(false)
  React.useEffect(() => {
    if (!didInitRef.current) {
      didInitRef.current = true
      initSession(parsedParams.shuffle)
    }
  }, [initSession, parsedParams.shuffle])

  const isReviewingHistory =
    queueState.historyViewIndex !== null && !queueState.isFinished
  const historyEntry =
    isReviewingHistory &&
    queueState.historyViewIndex !== null &&
    queueState.historyViewIndex < queueState.history.length
      ? queueState.history[queueState.historyViewIndex]
      : null
  const activeSlot = !queueState.isFinished
    ? queueState.queue[queueState.currentIndex]
    : undefined
  const displayedCard = historyEntry
    ? historyEntry.cardBefore
    : activeSlot?.card
  const displayedFlipped = isReviewingHistory
    ? queueState.isHistoryFlipped
    : queueState.isFlipped
  const canUndo = queueState.history.length > 0
  const canGoPrev =
    !queueState.isFinished &&
    queueState.history.length > 0 &&
    (queueState.historyViewIndex === null || queueState.historyViewIndex > 0)
  const canGoNext =
    !queueState.isFinished && queueState.historyViewIndex !== null

  const forgottenCards = React.useMemo(
    () => deriveVocabForgottenCards(queueState.history),
    [queueState.history]
  )
  const gradeCounts = React.useMemo(
    () => deriveVocabGradeCounts(queueState.history),
    [queueState.history]
  )
  const intervals = React.useMemo(
    () =>
      displayedCard
        ? previewIntervals(
            displayedCard.srs ?? null,
            DETERMINISTIC_PREVIEW_DATE
          )
        : null,
    [displayedCard]
  )

  const correctCount = gradeCounts.HARD + gradeCounts.GOOD + gradeCounts.EASY
  const incorrectCount = gradeCounts.AGAIN

  // Lưu StudySession cuối phiên (đẩy sau mọi mutation chấm/undo đang chờ)
  React.useEffect(() => {
    if (!queueState.isFinished || endedSessionRef.current) return
    endedSessionRef.current = true
    setIsAutoPlay(false)

    const totalSecs = Math.max(
      1,
      Math.round((Date.now() - startTimeRef.current) / 1000)
    )
    setTotalDuration(totalSecs)

    const totalAnswered = queueState.history.length
    const finalCorrect = correctCount
    const finalIncorrect = incorrectCount
    const score =
      totalAnswered > 0 ? Math.round((finalCorrect / totalAnswered) * 100) : 0

    enqueueMutation(async () => {
      try {
        await endStudySessionAction({
          sessionId: sessionIdRef.current || undefined,
          studySetId: effectiveSetId || null,
          mode: "Flashcard",
          scopeLabel: parsedParams.scopeLabel,
          duration: totalSecs,
          totalCards:
            initialCardCountRef.current > 0
              ? initialCardCountRef.current
              : totalAnswered,
          correctCards: finalCorrect,
          incorrectCards: finalIncorrect,
          score,
        })
      } catch (err) {
        console.error("Error ending flashcard session:", err)
      }
    })
  }, [
    queueState.isFinished,
    queueState.history.length,
    correctCount,
    incorrectCount,
    effectiveSetId,
    parsedParams.scopeLabel,
    enqueueMutation,
  ])

  const handleFlip = React.useCallback(() => {
    setIsAutoPlay(false)
    dispatchSync({ type: "FLIP" })
  }, [dispatchSync])

  const handleSpeak = React.useCallback(() => {
    if (displayedCard) {
      speak(displayedCard.term)
    }
  }, [displayedCard, speak])

  const handleGrade = React.useCallback(
    (grade: SrsGrade) => {
      setIsAutoPlay(false)
      const prev = stateRef.current
      const timeSpentSeconds = Math.max(
        1,
        Math.round((Date.now() - cardStartTimeRef.current) / 1000)
      )
      const next = dispatchSync({
        type: "GRADE",
        grade,
        now: new Date(),
        timeSpentSeconds,
      })

      if (next === prev || next.history.length <= prev.history.length) return
      cardStartTimeRef.current = Date.now()

      const entry = next.history[next.history.length - 1]
      enqueueMutation(async () => {
        try {
          const result = await recordSrsReviewAction({
            itemType: "CARD",
            itemId: entry.cardBefore.id,
            grade,
            timeSpentSeconds: entry.timeSpentSeconds,
          })
          if (!result.ok) {
            toast.error(result.error || "Không thể lưu kết quả chấm thẻ.")
            return
          }
          serverSnapshotsRef.current.set(entry.historyId, result.data.snapshot)
        } catch {
          toast.error("Không thể kết nối máy chủ để lưu kết quả chấm thẻ.")
        }
      })
    },
    [dispatchSync, enqueueMutation]
  )

  const handleUndo = React.useCallback(() => {
    setIsAutoPlay(false)
    const prev = stateRef.current
    if (prev.history.length === 0) return

    const lastEntry = prev.history[prev.history.length - 1]
    const next = dispatchSync({ type: "UNDO" })
    if (next === prev) return

    endedSessionRef.current = false
    cardStartTimeRef.current = Date.now()

    toast.message(`Đã hoàn tác thẻ "${lastEntry.cardBefore.term}"`, {
      id: "vocab-flashcard-undo",
      duration: 1800,
    })

    enqueueMutation(async () => {
      const snapshot = serverSnapshotsRef.current.get(lastEntry.historyId)
      serverSnapshotsRef.current.delete(lastEntry.historyId)
      if (!snapshot) return
      try {
        const result = await undoSrsReviewAction(snapshot)
        if (!result.ok) {
          toast.error(
            result.error || "Không thể hoàn tác trạng thái SRS trên máy chủ."
          )
        }
      } catch {
        toast.error("Không thể kết nối máy chủ để hoàn tác lần chấm.")
      }
    })
  }, [dispatchSync, enqueueMutation])

  const handlePrevHistory = React.useCallback(() => {
    setIsAutoPlay(false)
    dispatchSync({ type: "PREV_HISTORY" })
  }, [dispatchSync])

  const handleNextHistory = React.useCallback(() => {
    setIsAutoPlay(false)
    dispatchSync({ type: "NEXT_HISTORY" })
  }, [dispatchSync])

  const handleExitHistory = React.useCallback(() => {
    dispatchSync({ type: "EXIT_HISTORY" })
  }, [dispatchSync])

  const handleToggleShuffle = React.useCallback(() => {
    setIsShuffle((prev) => {
      const next = !prev
      initSession(next)
      return next
    })
  }, [initSession])

  const handleToggleReverse = React.useCallback(() => {
    setIsReverse((prev) => !prev)
  }, [])

  const handleToggleRequeueHard = React.useCallback(
    (enabled: boolean) => {
      dispatchSync({ type: "SET_REQUEUE_HARD", enabled })
    },
    [dispatchSync]
  )

  const handleReviewMistakes = React.useCallback(() => {
    endedSessionRef.current = false
    startTimeRef.current = Date.now()
    cardStartTimeRef.current = Date.now()
    dispatchSync({ type: "RETRY_FORGOTTEN" })
  }, [dispatchSync])

  // Tự động phát âm khi chuyển sang thẻ mới nếu AppSettings.autoPlayAudio đang bật
  React.useEffect(() => {
    if (
      loading ||
      queueState.isFinished ||
      isReviewingHistory ||
      isAutoPlay ||
      isReverse ||
      !settings.autoPlayAudio ||
      !activeSlot?.card
    ) {
      return
    }
    const timer = setTimeout(() => {
      speak(activeSlot.card.term)
    }, 180)
    return () => clearTimeout(timer)
  }, [
    loading,
    queueState.isFinished,
    queueState.currentIndex,
    isReviewingHistory,
    isAutoPlay,
    isReverse,
    settings.autoPlayAudio,
    activeSlot?.card,
    speak,
  ])

  // Auto-play logic (chế độ lướt thẻ tự động)
  React.useEffect(() => {
    if (
      !isAutoPlay ||
      queueState.isFinished ||
      isReviewingHistory ||
      !activeSlot?.card
    ) {
      return
    }

    speak(activeSlot.card.term)

    const flipTimer = setTimeout(() => {
      if (!stateRef.current.isFlipped) {
        dispatchSync({ type: "FLIP" })
      }
    }, 2500)

    const nextTimer = setTimeout(() => {
      setIsAutoPlay(false)
    }, 5500)

    return () => {
      clearTimeout(flipTimer)
      clearTimeout(nextTimer)
    }
  }, [
    isAutoPlay,
    queueState.currentIndex,
    queueState.isFinished,
    isReviewingHistory,
    activeSlot?.card,
    speak,
    dispatchSync,
  ])

  // Keyboard shortcuts: Space lật, 1-4 chấm SM-2 khi đã lật, Z undo, ←/→ xem lịch sử, Esc thoát lịch sử
  useKeyboardShortcuts(
    {
      onFlip: handleFlip,
      onPrev: canGoPrev ? handlePrevHistory : undefined,
      onNext: canGoNext ? handleNextHistory : undefined,
      onAnswerAgain:
        queueState.isFlipped && !isReviewingHistory
          ? () => handleGrade("AGAIN")
          : undefined,
      onAnswerHard:
        queueState.isFlipped && !isReviewingHistory
          ? () => handleGrade("HARD")
          : undefined,
      onAnswerGood:
        queueState.isFlipped && !isReviewingHistory
          ? () => handleGrade("GOOD")
          : undefined,
      onAnswerEasy:
        queueState.isFlipped && !isReviewingHistory
          ? () => handleGrade("EASY")
          : undefined,
      onUndo: canUndo ? handleUndo : undefined,
      onEscape: isReviewingHistory ? handleExitHistory : undefined,
      onShuffle: handleToggleShuffle,
      onReverse: handleToggleReverse,
      onSpeak: handleSpeak,
      onOpenCheatsheet: () => setCheatsheetOpen(true),
    },
    { enabled: !queueState.isFinished && !loading && !cheatsheetOpen }
  )

  const toggleFullscreen = React.useCallback(() => {
    if (typeof document !== "undefined") {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {})
        setIsFullscreen(true)
      } else {
        document.exitFullscreen().catch(() => {})
        setIsFullscreen(false)
      }
    }
  }, [])

  return {
    effectiveSetId,
    exitHref,
    cards: queueState.queue,
    totalCards: queueState.queue.length,
    setName,
    sessionId,
    loading,
    currentIndex: Math.min(
      queueState.currentIndex,
      Math.max(0, queueState.queue.length - 1)
    ),
    currentCard: displayedCard,
    isRequeued: Boolean(activeSlot?.isRequeued),
    isReviewingHistory,
    isFlipped: displayedFlipped,
    isRawFlipped: queueState.isFlipped,
    isReverse,
    isShuffle,
    isAutoPlay,
    setIsAutoPlay,
    isFullscreen,
    toggleFullscreen,
    cheatsheetOpen,
    setCheatsheetOpen,
    requeueHardEnabled: queueState.requeueHardEnabled,
    canUndo,
    canGoPrev,
    canGoNext,
    intervals,
    announcement: queueState.announcement,
    gradeCounts,
    forgottenCards,
    correctCount,
    incorrectCount,
    totalAnswered: queueState.history.length,
    isCompleted: queueState.isFinished,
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
    handleRestart: () => initSession(isShuffle),
    handleReviewMistakes,
  }
}
