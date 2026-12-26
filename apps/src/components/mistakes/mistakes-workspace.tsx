"use client"

import Link from "next/link"
import {
  BookmarkXIcon,
  BookOpenIcon,
  CheckCircle2Icon,
  ClipboardCheckIcon,
  LanguagesIcon,
  LibraryIcon,
} from "lucide-react"

import { QuizPlayer } from "@/components/kanji/quiz/player/quiz-player"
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { QuizRadicalCatalogItem } from "@/lib/kanji/quiz/types"
import type { ScopedCompoundItem, ScopedKanjiItem } from "@/lib/kanji/scope"
import type {
  MistakeTab,
  UnifiedMistakesPageData,
} from "@/lib/mistakes/helpers"
import { KanjiMistakesTable } from "./kanji-mistakes-table"
import { MistakesDeleteDialog } from "./mistakes-delete-dialog"
import { useMistakesWorkspace } from "./use-mistakes-workspace"
import { VocabMistakesTable } from "./vocab-mistakes-table"

interface MistakesWorkspaceProps {
  initialData: UnifiedMistakesPageData
  initialTab: MistakeTab
  allKanjis: ScopedKanjiItem[]
  allCompounds: ScopedCompoundItem[]
  allRadicals: QuizRadicalCatalogItem[]
}

export function MistakesWorkspace({
  initialData,
  initialTab,
  allKanjis,
  allCompounds,
  allRadicals,
}: MistakesWorkspaceProps) {
  const ws = useMistakesWorkspace({
    initialData,
    initialTab,
    allKanjis,
    allCompounds,
    allRadicals,
  })

  if (ws.drillSession) {
    return (
      <QuizPlayer
        key={ws.drillSession.sessionKey}
        questions={ws.drillSession.questions}
        title={ws.drillSession.title}
        subtitle={ws.drillSession.subtitle}
        sessionMode="KanjiQuiz"
        onRestartNewQuiz={() =>
          ws.handleStartKanjiDrill(ws.drillSession!.targetRows)
        }
        restartNewQuizLabel="Luyện lại các mục này"
        onExit={ws.handleExitDrill}
        exitLabel="Quay lại Sổ tay lỗi sai"
      />
    )
  }

  return (
    <div className="flex flex-col gap-6 pb-12">
      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <BookmarkXIcon className="text-destructive size-5" />
              <CardTitle className="text-xl">Sổ tay lỗi sai</CardTitle>
              <Badge variant="destructive">
                {ws.summary.totalActive} mục đang cần ôn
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
              Kanji &amp; Từ ghép: {ws.summary.kanjiActive}
            </Badge>
            <Badge variant="outline" className="gap-1.5 px-2.5 py-1">
              <LibraryIcon className="size-3.5" />
              Từ vựng: {ws.summary.vocabActive}
            </Badge>
            <Badge variant="success" className="gap-1.5 px-2.5 py-1">
              <CheckCircle2Icon className="size-3.5" />
              Đã nắm chắc: {ws.summary.totalMastered}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-6">
          <Tabs
            value={ws.activeTab}
            onValueChange={ws.handleTabChange}
            className="w-full gap-5"
          >
            <TabsList className="h-10 w-full sm:w-fit">
              <TabsTrigger value="kanji" className="gap-2 px-3">
                <LanguagesIcon className="size-4" />
                <span>Kanji &amp; Từ ghép</span>
                <Badge
                  variant={
                    ws.summary.kanjiActive > 0 ? "destructive" : "secondary"
                  }
                  className="ml-0.5"
                >
                  {ws.summary.kanjiActive}
                </Badge>
              </TabsTrigger>
              <TabsTrigger value="vocab" className="gap-2 px-3">
                <LibraryIcon className="size-4" />
                <span>Từ vựng</span>
                <Badge
                  variant={
                    ws.summary.vocabActive > 0 ? "destructive" : "secondary"
                  }
                  className="ml-0.5"
                >
                  {ws.summary.vocabActive}
                </Badge>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="kanji">
              {ws.kanjiItems.length === 0 ? (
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
                  items={ws.kanjiItems}
                  rowSelection={ws.kanjiRowSelection}
                  onRowSelectionChange={ws.setKanjiRowSelection}
                  pendingIds={ws.pendingIds}
                  isBulkPending={ws.isBulkPending}
                  allKanjisCount={allKanjis.length}
                  allCompoundsCount={allCompounds.length}
                  onStartDrill={ws.handleStartKanjiDrill}
                  onToggleStatusSingle={ws.handleToggleKanjiSingle}
                  onBulkUpdateStatus={(ids, nextStatus) =>
                    void ws.handleBulkUpdateStatus("kanji", ids, nextStatus)
                  }
                  onRequestDelete={ws.handleRequestDeleteKanji}
                />
              )}
            </TabsContent>

            <TabsContent value="vocab">
              {ws.vocabItems.length === 0 ? (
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
                  items={ws.vocabItems}
                  studySets={ws.vocabStudySets}
                  rowSelection={ws.vocabRowSelection}
                  onRowSelectionChange={ws.setVocabRowSelection}
                  pendingIds={ws.pendingIds}
                  isBulkPending={ws.isBulkPending}
                  speakingText={ws.currentText}
                  isSpeaking={ws.isPlaying}
                  onSpeak={ws.handleSpeakVocab}
                  onToggleStatusSingle={ws.handleToggleVocabSingle}
                  onBulkUpdateStatus={(ids, nextStatus) =>
                    void ws.handleBulkUpdateStatus("vocab", ids, nextStatus)
                  }
                  onRequestDelete={ws.handleRequestDeleteVocab}
                />
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <MistakesDeleteDialog
        target={ws.deleteTarget}
        isPending={ws.isBulkPending}
        onClose={() => ws.setDeleteTarget(null)}
        onConfirm={() => void ws.handleConfirmDelete()}
      />
    </div>
  )
}
