"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import type { RowSelectionState } from "@tanstack/react-table"
import {
  BookmarkXIcon,
  BookOpenIcon,
  CheckCircle2Icon,
  ClipboardCheckIcon,
  LanguagesIcon,
  LibraryIcon,
} from "lucide-react"
import { toast } from "sonner"

import {
  deleteMistakesAction,
  updateMistakesStatusAction,
} from "@/actions/mistakes"
import { QuizPlayer } from "@/components/kanji/quiz/player/quiz-player"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useAudioPronounce } from "@/hooks/common/use-audio-pronounce"
import {
  buildQuizEligibilityInput,
  getQuizEligibility,
} from "@/lib/kanji/quiz/generators/eligibility"
import { generateDbQuizQuestions } from "@/lib/kanji/quiz/generators/generate-db-quiz"
import type {
  NormalizedQuizQuestion,
  QuizRadicalCatalogItem,
} from "@/lib/kanji/quiz/types"
import type { ScopedCompoundItem, ScopedKanjiItem } from "@/lib/kanji/scope"
import type {
  KanjiMistakeRow,
  MistakeTab,
  UnifiedMistakesPageData,
  VocabMistakeRow,
} from "@/lib/mistakes/helpers"
import { KanjiMistakesTable } from "./kanji-mistakes-table"
import { VocabMistakesTable } from "./vocab-mistakes-table"

interface MistakesWorkspaceProps {
  initialData: UnifiedMistakesPageData
  initialTab: MistakeTab
  allKanjis: ScopedKanjiItem[]
  allCompounds: ScopedCompoundItem[]
  allRadicals: QuizRadicalCatalogItem[]
}

interface DeleteConfirmationTarget {
  ids: string[]
  labels: string[]
  tab: MistakeTab
}

interface ActiveDrillSession {
  questions: NormalizedQuizQuestion[]
  title: string
  subtitle: string
  targetRows: KanjiMistakeRow[]
  sessionKey: number
}

export function MistakesWorkspace({
  initialData,
  initialTab,
  allKanjis,
  allCompounds,
  allRadicals,
}: MistakesWorkspaceProps) {
  const router = useRouter()
  const { speak, isPlaying, currentText } = useAudioPronounce()

  const [activeTab, setActiveTab] = React.useState<MistakeTab>(initialTab)
  const [prevInitialData, setPrevInitialData] = React.useState(initialData)
  const [statusOverrides, setStatusOverrides] = React.useState<
    Record<string, "ACTIVE" | "MASTERED">
  >({})
  const [deletedIds, setDeletedIds] = React.useState<Set<string>>(
    () => new Set()
  )
  const [kanjiRowSelection, setKanjiRowSelection] =
    React.useState<RowSelectionState>({})
  const [vocabRowSelection, setVocabRowSelection] =
    React.useState<RowSelectionState>({})
  const [pendingIds, setPendingIds] = React.useState<Set<string>>(
    () => new Set()
  )
  const [isBulkPending, setIsBulkPending] = React.useState(false)
  const [deleteTarget, setDeleteTarget] =
    React.useState<DeleteConfirmationTarget | null>(null)
  const [drillSession, setDrillSession] =
    React.useState<ActiveDrillSession | null>(null)

  if (initialData !== prevInitialData) {
    setPrevInitialData(initialData)
    setStatusOverrides({})
    setDeletedIds(new Set())
  }

  React.useEffect(() => {
    setActiveTab(initialTab)
  }, [initialTab])

  const handleTabChange = (nextValue: unknown) => {
    if (nextValue !== "kanji" && nextValue !== "vocab") return
    setActiveTab(nextValue)
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href)
      url.searchParams.set("tab", nextValue)
      window.history.replaceState(null, "", url.pathname + url.search)
    }
  }

  const kanjiItems = React.useMemo(
    () =>
      initialData.kanjiItems
        .filter((item) => !deletedIds.has(item.id))
        .map((item) => ({
          ...item,
          status: statusOverrides[item.id] ?? item.status,
        })),
    [initialData.kanjiItems, deletedIds, statusOverrides]
  )

  const vocabItems = React.useMemo(
    () =>
      initialData.vocabItems
        .filter((item) => !deletedIds.has(item.id))
        .map((item) => ({
          ...item,
          status: statusOverrides[item.id] ?? item.status,
        })),
    [initialData.vocabItems, deletedIds, statusOverrides]
  )

  const vocabStudySets = React.useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; activeCount: number; totalCount: number }
    >()
    for (const item of vocabItems) {
      const existing = map.get(item.studySetId)
      if (existing) {
        existing.totalCount += 1
        if (item.status === "ACTIVE") existing.activeCount += 1
      } else {
        map.set(item.studySetId, {
          id: item.studySetId,
          name: item.studySetName,
          activeCount: item.status === "ACTIVE" ? 1 : 0,
          totalCount: 1,
        })
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name, "vi")
    )
  }, [vocabItems])

  const summary = React.useMemo(() => {
    let kanjiActive = 0
    let kanjiMastered = 0
    for (const item of kanjiItems) {
      if (item.status === "ACTIVE") kanjiActive += 1
      else kanjiMastered += 1
    }

    let vocabActive = 0
    let vocabMastered = 0
    for (const item of vocabItems) {
      if (item.status === "ACTIVE") vocabActive += 1
      else vocabMastered += 1
    }

    return {
      kanjiActive,
      kanjiMastered,
      vocabActive,
      vocabMastered,
      totalActive: kanjiActive + vocabActive,
      totalMastered: kanjiMastered + vocabMastered,
    }
  }, [kanjiItems, vocabItems])

  const clearSelectionIds = React.useCallback(
    (tab: MistakeTab, ids: readonly string[]) => {
      const idSet = new Set(ids)
      const updater = (prev: RowSelectionState) => {
        let changed = false
        const next: RowSelectionState = {}
        for (const [key, val] of Object.entries(prev)) {
          if (idSet.has(key)) {
            changed = true
          } else if (val) {
            next[key] = true
          }
        }
        return changed ? next : prev
      }

      if (tab === "kanji") setKanjiRowSelection(updater)
      else setVocabRowSelection(updater)
    },
    []
  )

  const handleToggleStatusSingle = React.useCallback(
    async (
      tab: MistakeTab,
      item: { id: string; status: "ACTIVE" | "MASTERED" }
    ) => {
      const nextStatus = item.status === "ACTIVE" ? "MASTERED" : "ACTIVE"
      setPendingIds((prev) => new Set(prev).add(item.id))
      try {
        const result = await updateMistakesStatusAction({
          ids: [item.id],
          status: nextStatus,
        })
        if (!result.ok) {
          toast.error(result.error)
          return
        }
        setStatusOverrides((prev) => ({ ...prev, [item.id]: nextStatus }))
        clearSelectionIds(tab, [item.id])
        toast.success(
          nextStatus === "MASTERED"
            ? "Đã đánh dấu nắm chắc."
            : "Đã khôi phục về danh sách cần ôn."
        )
        router.refresh()
      } catch {
        toast.error("Không thể cập nhật trạng thái mục lỗi sai.")
      } finally {
        setPendingIds((prev) => {
          const next = new Set(prev)
          next.delete(item.id)
          return next
        })
      }
    },
    [clearSelectionIds, router]
  )

  const handleBulkUpdateStatus = React.useCallback(
    async (
      tab: MistakeTab,
      ids: string[],
      nextStatus: "ACTIVE" | "MASTERED"
    ) => {
      if (ids.length === 0) return
      setIsBulkPending(true)
      try {
        const result = await updateMistakesStatusAction({
          ids,
          status: nextStatus,
        })
        if (!result.ok) {
          toast.error(result.error)
          return
        }
        setStatusOverrides((prev) => {
          const next = { ...prev }
          for (const id of ids) next[id] = nextStatus
          return next
        })
        clearSelectionIds(tab, ids)
        toast.success(
          nextStatus === "MASTERED"
            ? `Đã đánh dấu nắm chắc ${result.data.count} mục.`
            : `Đã khôi phục ${result.data.count} mục về cần ôn.`
        )
        router.refresh()
      } catch {
        toast.error("Không thể cập nhật hàng loạt trạng thái lỗi sai.")
      } finally {
        setIsBulkPending(false)
      }
    },
    [clearSelectionIds, router]
  )

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleteTarget.ids.length === 0) return
    const { ids, tab } = deleteTarget
    setIsBulkPending(true)
    try {
      const result = await deleteMistakesAction(ids)
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      setDeletedIds((prev) => {
        const next = new Set(prev)
        for (const id of ids) next.add(id)
        return next
      })
      clearSelectionIds(tab, ids)
      setDeleteTarget(null)
      toast.success(`Đã xóa ${result.data.count} bản ghi khỏi Sổ tay lỗi sai.`)
      router.refresh()
    } catch {
      toast.error("Không thể xóa bản ghi lỗi sai.")
    } finally {
      setIsBulkPending(false)
    }
  }

  const handleStartKanjiDrill = React.useCallback(
    (targetRows: KanjiMistakeRow[]) => {
      if (targetRows.length === 0) {
        toast.info("Chưa có mục Kanji hoặc Từ ghép nào để luyện tập.")
        return
      }

      const selectedKanjiIds = new Set(
        targetRows
          .map((row) => row.kanjiId)
          .filter((id): id is string => Boolean(id))
      )
      const selectedCompoundIds = new Set(
        targetRows
          .map((row) => row.compoundId)
          .filter((id): id is string => Boolean(id))
      )

      const targetKanjis = allKanjis.filter((k) => selectedKanjiIds.has(k.id))
      const targetCompounds = allCompounds.filter((c) =>
        selectedCompoundIds.has(c.id)
      )

      const eligibility = getQuizEligibility(
        buildQuizEligibilityInput({
          scopeKanjis: targetKanjis,
          scopeCompounds: targetCompounds,
          allKanjis,
          allCompounds,
          allRadicals,
          isMistakeDrill: true,
        })
      )

      if (eligibility.availableTypes.length === 0) {
        toast.error(
          "Chưa đủ dữ liệu nền (tối thiểu 4 chữ Hán hoặc 4 từ ghép trong kho) để tạo phương án nhiễu."
        )
        return
      }

      const questions = generateDbQuizQuestions({
        targetKanjis,
        targetCompounds,
        distractorKanjis: allKanjis,
        distractorCompounds: allCompounds,
        allRadicals,
        enabledTypes: eligibility.availableTypes,
        count: Math.max(
          targetKanjis.length * 3 + targetCompounds.length * 2,
          10
        ),
      })

      if (questions.length === 0) {
        toast.error("Không thể tạo câu hỏi luyện tập cho các mục đã chọn.")
        return
      }

      setDrillSession({
        questions,
        title: "Luyện tập khắc phục Sổ tay lỗi sai",
        subtitle: `Tập trung vào ${targetRows.length} mục Kanji & Từ ghép (${questions.length} câu hỏi)`,
        targetRows,
        sessionKey: Date.now(),
      })
    },
    [allKanjis, allCompounds, allRadicals]
  )

  const handleSpeakVocab = React.useCallback(
    (text: string) => {
      speak(text)
    },
    [speak]
  )

  const handleToggleKanjiSingle = React.useCallback(
    (row: KanjiMistakeRow) => {
      void handleToggleStatusSingle("kanji", row)
    },
    [handleToggleStatusSingle]
  )

  const handleToggleVocabSingle = React.useCallback(
    (row: VocabMistakeRow) => {
      void handleToggleStatusSingle("vocab", row)
    },
    [handleToggleStatusSingle]
  )

  const handleRequestDeleteKanji = React.useCallback(
    (rows: KanjiMistakeRow[]) => {
      setDeleteTarget({
        ids: rows.map((row) => row.id),
        labels: rows.map((row) => `${row.displaySurface} (${row.hanViet})`),
        tab: "kanji",
      })
    },
    []
  )

  const handleRequestDeleteVocab = React.useCallback(
    (rows: VocabMistakeRow[]) => {
      setDeleteTarget({
        ids: rows.map((row) => row.id),
        labels: rows.map((row) => row.term),
        tab: "vocab",
      })
    },
    []
  )

  if (drillSession) {
    return (
      <QuizPlayer
        key={drillSession.sessionKey}
        questions={drillSession.questions}
        title={drillSession.title}
        subtitle={drillSession.subtitle}
        sessionMode="KanjiQuiz"
        onRestartNewQuiz={() => handleStartKanjiDrill(drillSession.targetRows)}
        restartNewQuizLabel="Luyện lại các mục này"
        onExit={() => {
          setDrillSession(null)
          router.refresh()
        }}
        exitLabel="Quay lại Sổ tay lỗi sai"
      />
    )
  }

  return (
    <div className="flex flex-col gap-6 pb-12">
      {/* Header tổng quan Sổ tay lỗi sai */}
      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <BookmarkXIcon className="text-destructive size-5" />
              <CardTitle className="text-xl">Sổ tay lỗi sai</CardTitle>
              <Badge variant="destructive">
                {summary.totalActive} mục đang cần ôn
              </Badge>
            </div>
            <CardDescription>
              Hợp nhất toàn bộ lỗi sai từ Kanji Hán Việt, Từ ghép và Thẻ từ vựng
              để lọc, đánh dấu nắm chắc và luyện tập khắc phục ngay tại chỗ.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="gap-1.5 px-2.5 py-1">
              <LanguagesIcon className="size-3.5" />
              Kanji &amp; Từ ghép: {summary.kanjiActive}
            </Badge>
            <Badge variant="outline" className="gap-1.5 px-2.5 py-1">
              <LibraryIcon className="size-3.5" />
              Từ vựng: {summary.vocabActive}
            </Badge>
            <Badge variant="success" className="gap-1.5 px-2.5 py-1">
              <CheckCircle2Icon className="size-3.5" />
              Đã nắm chắc: {summary.totalMastered}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-6">
          <Tabs
            value={activeTab}
            onValueChange={handleTabChange}
            className="w-full gap-5"
          >
            <TabsList className="h-10 w-full sm:w-fit">
              <TabsTrigger value="kanji" className="gap-2 px-3">
                <LanguagesIcon className="size-4" />
                <span>Kanji &amp; Từ ghép</span>
                <Badge
                  variant={summary.kanjiActive > 0 ? "destructive" : "secondary"}
                  className="ml-0.5"
                >
                  {summary.kanjiActive}
                </Badge>
              </TabsTrigger>
              <TabsTrigger value="vocab" className="gap-2 px-3">
                <LibraryIcon className="size-4" />
                <span>Từ vựng</span>
                <Badge
                  variant={summary.vocabActive > 0 ? "destructive" : "secondary"}
                  className="ml-0.5"
                >
                  {summary.vocabActive}
                </Badge>
              </TabsTrigger>
            </TabsList>

            {/* Tab 1: Kanji & Từ ghép (KANJI, COMPOUND — tuyệt đối không lộ Kana) */}
            <TabsContent value="kanji">
              {kanjiItems.length === 0 ? (
                <Empty className="border">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <BookmarkXIcon />
                    </EmptyMedia>
                    <EmptyTitle>
                      Sổ lỗi sai Kanji &amp; Từ ghép đang trống
                    </EmptyTitle>
                    <EmptyDescription>
                      Khi bạn trả lời sai trong Trắc nghiệm Kanji hoặc bấm Quên
                      ở Flashcard Kanji, chữ Hán và từ ghép sẽ tự động xuất hiện
                      tại đây.
                    </EmptyDescription>
                  </EmptyHeader>
                  <EmptyContent>
                    <div className="flex flex-wrap justify-center gap-2">
                      <Button
                        render={<Link href="/kanji/quiz" />}
                        nativeButton={false}
                      >
                        <ClipboardCheckIcon data-icon="inline-start" />
                        Mở Trắc nghiệm Kanji
                      </Button>
                      <Button
                        variant="outline"
                        render={<Link href="/kanji/flashcards" />}
                        nativeButton={false}
                      >
                        <BookOpenIcon data-icon="inline-start" />
                        Mở Flashcard Kanji
                      </Button>
                    </div>
                  </EmptyContent>
                </Empty>
              ) : (
                <KanjiMistakesTable
                  items={kanjiItems}
                  rowSelection={kanjiRowSelection}
                  onRowSelectionChange={setKanjiRowSelection}
                  pendingIds={pendingIds}
                  isBulkPending={isBulkPending}
                  allKanjisCount={allKanjis.length}
                  allCompoundsCount={allCompounds.length}
                  onStartDrill={handleStartKanjiDrill}
                  onToggleStatusSingle={handleToggleKanjiSingle}
                  onBulkUpdateStatus={(ids, nextStatus) =>
                    void handleBulkUpdateStatus("kanji", ids, nextStatus)
                  }
                  onRequestDelete={handleRequestDeleteKanji}
                />
              )}
            </TabsContent>

            {/* Tab 2: Từ vựng (CARD) */}
            <TabsContent value="vocab">
              {vocabItems.length === 0 ? (
                <Empty className="border">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <BookmarkXIcon />
                    </EmptyMedia>
                    <EmptyTitle>Sổ lỗi sai Từ vựng đang trống</EmptyTitle>
                    <EmptyDescription>
                      Khi bạn chọn Quên trong Flashcard hoặc trả lời sai ở các
                      chế độ Học / Viết / Nghe Từ vựng, thẻ sẽ tự động được ghi
                      vào đây để ôn lại.
                    </EmptyDescription>
                  </EmptyHeader>
                  <EmptyContent>
                    <Button
                      render={<Link href="/library" />}
                      nativeButton={false}
                    >
                      <LibraryIcon data-icon="inline-start" />
                      Đi tới Thư viện bộ thẻ
                    </Button>
                  </EmptyContent>
                </Empty>
              ) : (
                <VocabMistakesTable
                  items={vocabItems}
                  studySets={vocabStudySets}
                  rowSelection={vocabRowSelection}
                  onRowSelectionChange={setVocabRowSelection}
                  pendingIds={pendingIds}
                  isBulkPending={isBulkPending}
                  speakingText={currentText}
                  isSpeaking={isPlaying}
                  onSpeak={handleSpeakVocab}
                  onToggleStatusSingle={handleToggleVocabSingle}
                  onBulkUpdateStatus={(ids, nextStatus) =>
                    void handleBulkUpdateStatus("vocab", ids, nextStatus)
                  }
                  onRequestDelete={handleRequestDeleteVocab}
                />
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Hộp thoại xác nhận xóa bản ghi lỗi sai */}
      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !isBulkPending) {
            setDeleteTarget(null)
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa bản ghi khỏi Sổ tay lỗi sai?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget && deleteTarget.ids.length === 1
                ? `Bạn sắp xóa bản ghi lỗi sai của "${deleteTarget.labels[0]}". Thao tác này chỉ xóa thống kê lỗi sai và không làm mất chữ Hán, từ ghép hay thẻ từ vựng gốc.`
                : `Bạn sắp xóa ${deleteTarget?.ids.length ?? 0} bản ghi khỏi Sổ tay lỗi sai. Thao tác này không làm mất dữ liệu chữ Hán, từ ghép hay thẻ từ vựng gốc.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isBulkPending}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isBulkPending}
              onClick={() => void handleConfirmDelete()}
            >
              {isBulkPending && <Spinner data-icon="inline-start" />}
              Xác nhận xóa
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
