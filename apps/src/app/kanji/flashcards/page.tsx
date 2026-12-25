import type { Metadata } from "next"

import { FlashcardsClient } from "@/components/kanji/flashcards/flashcards-client"
import { getFlashcardStats } from "@/lib/kanji/flashcards/queries"
import { loadQuizWorkspaceData } from "@/lib/kanji/quiz/queries"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Flashcard Kanji",
  description:
    "Lật thẻ chữ Hán và từ ghép đã học theo lịch lặp lại ngắt quãng (SRS), chấm 4 mức Quên/Khó/Được/Dễ và dùng đầy đủ phím tắt.",
}

export default async function KanjiFlashcardsPage() {
  const [stats, workspace] = await Promise.all([
    getFlashcardStats(),
    loadQuizWorkspaceData({
      onlyLearned: true,
      includeQuizSets: false,
    }),
  ])

  return <FlashcardsClient stats={stats} workspace={workspace} />
}
