"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import { useTTS } from "@/hooks/useTTS"
import { startStudySessionAction, endStudySessionAction } from "@/actions/study"
import {
  parseStudySessionParams,
  resolveStudyExitHref,
} from "@/lib/study/session-params"
import type { MatchCardItem, MatchTile } from "@/types/match"

interface UseMatchGameProps {
  setId?: string
}

export function useMatchGame({ setId }: UseMatchGameProps) {
  const router = useRouter()
  const searchParams = useSearchParams()

  const parsedParams = React.useMemo(
    () => parseStudySessionParams(searchParams, { defaultShuffle: true }),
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
  const pbStorageKey = `nihongo_match_pb_${effectiveSetId ?? parsedParams.targetMode}`

  const { speak } = useTTS()

  const [allCards, setAllCards] = React.useState<MatchCardItem[]>([])
  const [setName, setSetName] = React.useState("")
  const [loading, setLoading] = React.useState(true)
  const [sessionId, setSessionId] = React.useState<string | null>(null)

  // Game state
  const [tiles, setTiles] = React.useState<MatchTile[]>([])
  const [selectedTileId, setSelectedTileId] = React.useState<string | null>(
    null
  )
  const [isCompleted, setIsCompleted] = React.useState(false)
  const [elapsedTimeMs, setElapsedTimeMs] = React.useState(0)
  const [isPlaying, setIsPlaying] = React.useState(false)
  const [penaltyCount, setPenaltyCount] = React.useState(0)
  const [matchedPairsCount, setMatchedPairsCount] = React.useState(0)
  const [totalPairs, setTotalPairs] = React.useState(0)
  const [personalBestSecs, setPersonalBestSecs] = React.useState<number | null>(
    null
  )
  const [isNewRecord, setIsNewRecord] = React.useState(false)

  const timerRef = React.useRef<NodeJS.Timeout | null>(null)
  const startTimeRef = React.useRef<number>(0)
  const penaltyRef = React.useRef<number>(0)
  const sessionIdRef = React.useRef<string | null>(null)

  React.useEffect(() => {
    sessionIdRef.current = sessionId
  }, [sessionId])

  const loadCards = React.useCallback(async () => {
    setLoading(true)
    try {
      const res = await startStudySessionAction({
        studySetId: effectiveSetId || null,
        mode: "Match",
        targetMode: parsedParams.targetMode,
        cardIds:
          parsedParams.cardIds.length > 0 ? parsedParams.cardIds : undefined,
        scopeLabel: parsedParams.scopeLabel,
        shuffle: parsedParams.shuffle,
        reverse: false,
        filterByStatus: parsedParams.status,
        filterByTags: parsedParams.tagId ? [parsedParams.tagId] : [],
      })
      if (res.success && res.data) {
        const cards: MatchCardItem[] = res.data
          .cards as unknown as MatchCardItem[]
        setAllCards(cards)
        setSessionId(res.data.session.id)
        sessionIdRef.current = res.data.session.id

        if (parsedParams.scopeLabel) {
          setSetName(parsedParams.scopeLabel)
        } else if (cards.length > 0 && cards[0].studySet?.name) {
          setSetName(cards[0].studySet.name)
        }

        const storedPB = localStorage.getItem(pbStorageKey)
        if (storedPB) {
          setPersonalBestSecs(parseFloat(storedPB))
        }
      } else {
        toast.error(res.error || "Không tìm thấy dữ liệu ghép đôi.")
        router.push(exitHref)
      }
    } catch (err) {
      console.error("Lỗi tải bộ thẻ match mode:", err)
      toast.error("Lỗi kết nối máy chủ.")
    } finally {
      setLoading(false)
    }
  }, [
    effectiveSetId,
    parsedParams.targetMode,
    parsedParams.cardIds,
    parsedParams.scopeLabel,
    parsedParams.shuffle,
    parsedParams.status,
    parsedParams.tagId,
    pbStorageKey,
    router,
    exitHref,
  ])

  React.useEffect(() => {
    loadCards()
  }, [loadCards])

  const startNewGame = React.useCallback(
    (cardList: MatchCardItem[] = allCards) => {
      if (cardList.length < 2) {
        toast.error("Cần ít nhất 2 thẻ từ vựng để chơi ghép đôi.")
        return
      }

      const shuffled = [...cardList].sort(() => 0.5 - Math.random())
      const gameCards = shuffled.slice(0, Math.min(6, shuffled.length))
      setTotalPairs(gameCards.length)
      setMatchedPairsCount(0)
      setSelectedTileId(null)
      setIsCompleted(false)
      setIsNewRecord(false)
      setPenaltyCount(0)
      penaltyRef.current = 0

      const newTiles: MatchTile[] = []
      gameCards.forEach((c) => {
        newTiles.push({
          tileId: `term_${c.id}`,
          cardId: c.id,
          type: "term",
          text: c.term,
          subText: c.reading,
          isMatched: false,
          isWrong: false,
        })
        newTiles.push({
          tileId: `def_${c.id}`,
          cardId: c.id,
          type: "definition",
          text: c.definition,
          isMatched: false,
          isWrong: false,
        })
      })

      setTiles(newTiles.sort(() => 0.5 - Math.random()))

      startTimeRef.current = Date.now()
      setElapsedTimeMs(0)
      setIsPlaying(true)
    },
    [allCards]
  )

  React.useEffect(() => {
    if (
      allCards.length >= 2 &&
      !isPlaying &&
      !isCompleted &&
      tiles.length === 0
    ) {
      startNewGame(allCards)
    }
  }, [allCards, isPlaying, isCompleted, tiles.length, startNewGame])

  React.useEffect(() => {
    if (!isPlaying) return

    timerRef.current = setInterval(() => {
      const elapsed =
        Date.now() - startTimeRef.current + penaltyRef.current * 1000
      setElapsedTimeMs(elapsed)
    }, 100)

    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [isPlaying])

  const handleGameWin = React.useCallback(async () => {
    setIsPlaying(false)
    if (timerRef.current) clearInterval(timerRef.current)

    const finalTimeMs =
      Date.now() - startTimeRef.current + penaltyRef.current * 1000
    const finalSecs = parseFloat((finalTimeMs / 1000).toFixed(1))
    setElapsedTimeMs(finalTimeMs)

    if (personalBestSecs === null || finalSecs < personalBestSecs) {
      setIsNewRecord(true)
      setPersonalBestSecs(finalSecs)
      localStorage.setItem(pbStorageKey, String(finalSecs))
    }

    setIsCompleted(true)

    const activeSessionId = sessionIdRef.current
    // Đặt lại null để ván chơi tiếp theo ghi nhận thành phiên mới
    sessionIdRef.current = null
    setSessionId(null)

    endStudySessionAction({
      sessionId: activeSessionId || undefined,
      studySetId: effectiveSetId || null,
      mode: "Match",
      scopeLabel: parsedParams.scopeLabel,
      duration: Math.max(1, Math.round(finalSecs)),
      totalCards: totalPairs,
      correctCards: totalPairs,
      incorrectCards: penaltyRef.current,
      score: 100,
    }).catch((err) => console.error("Lỗi gửi kết quả session Match:", err))
  }, [
    personalBestSecs,
    pbStorageKey,
    effectiveSetId,
    parsedParams.scopeLabel,
    totalPairs,
  ])

  const handleTileClick = React.useCallback(
    (clickedTile: MatchTile) => {
      if (clickedTile.isMatched || clickedTile.isWrong || !isPlaying) return

      if (!selectedTileId) {
        setSelectedTileId(clickedTile.tileId)
        if (clickedTile.type === "term") {
          speak(clickedTile.text)
        }
        return
      }

      if (selectedTileId === clickedTile.tileId) {
        setSelectedTileId(null)
        return
      }

      const prevTile = tiles.find((t) => t.tileId === selectedTileId)
      if (!prevTile) {
        setSelectedTileId(null)
        return
      }

      if (
        prevTile.cardId === clickedTile.cardId &&
        prevTile.type !== clickedTile.type
      ) {
        const matchedCard = allCards.find((c) => c.id === clickedTile.cardId)
        if (matchedCard) {
          speak(matchedCard.term)
        }

        setTiles((prev) =>
          prev.map((t) =>
            t.tileId === prevTile.tileId || t.tileId === clickedTile.tileId
              ? { ...t, isMatched: true }
              : t
          )
        )
        setSelectedTileId(null)

        const nextMatchedCount = matchedPairsCount + 1
        setMatchedPairsCount(nextMatchedCount)

        if (nextMatchedCount >= totalPairs) {
          handleGameWin()
        }
      } else {
        penaltyRef.current += 1
        setPenaltyCount((prev) => prev + 1)
        toast.error("Chưa chính xác! (+1 giây)")

        setTiles((prev) =>
          prev.map((t) =>
            t.tileId === prevTile.tileId || t.tileId === clickedTile.tileId
              ? { ...t, isWrong: true }
              : t
          )
        )
        setSelectedTileId(null)

        setTimeout(() => {
          setTiles((prev) =>
            prev.map((t) =>
              t.tileId === prevTile.tileId || t.tileId === clickedTile.tileId
                ? { ...t, isWrong: false }
                : t
            )
          )
        }, 400)
      }
    },
    [
      isPlaying,
      selectedTileId,
      tiles,
      allCards,
      matchedPairsCount,
      totalPairs,
      speak,
      handleGameWin,
    ]
  )

  const secondsFormatted = (elapsedTimeMs / 1000).toFixed(1)

  return {
    effectiveSetId,
    exitHref,
    allCards,
    setName,
    loading,
    tiles,
    selectedTileId,
    isCompleted,
    isPlaying,
    elapsedTimeMs,
    secondsFormatted,
    penaltyCount,
    matchedPairsCount,
    totalPairs,
    personalBestSecs,
    isNewRecord,
    startNewGame,
    handleTileClick,
  }
}
