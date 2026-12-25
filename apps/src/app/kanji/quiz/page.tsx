import type { Metadata } from "next"

import { QuizClient } from "@/components/kanji/quiz/quiz-client"
import {
  parseQuizSearchParams,
  resolveQuizSearchParams,
  type QuizMistakeParamRow,
} from "@/components/kanji/quiz/resolve-quiz-search-params"
import { loadQuizWorkspaceData } from "@/lib/kanji/quiz/queries"
import { prisma } from "@/lib/prisma"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Trắc nghiệm Kanji",
  description:
    "Luyện trắc nghiệm chữ Hán, từ ghép và Bộ đề Gemini kèm gợi ý và giải thích đáp án.",
}

export default async function KanjiQuizPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { rawSource, rawId, parsedMistakeIds, parsedLessonIds } =
    parseQuizSearchParams(await searchParams)

  const [workspace, rawMistakeRows] = await Promise.all([
    loadQuizWorkspaceData({ onlyLearned: false, includeQuizSets: true }),
    parsedMistakeIds.length > 0
      ? prisma.mistakeBank.findMany({
          where: {
            id: { in: parsedMistakeIds },
            status: "ACTIVE",
            itemType: { in: ["KANJI", "COMPOUND"] },
          },
          select: {
            id: true,
            itemType: true,
            kanjiId: true,
            compoundId: true,
            kanji: { select: { character: true, hanViet: true } },
            compound: { select: { word: true, hanViet: true } },
          },
        })
      : Promise.resolve([]),
  ])

  const mistakeRows: QuizMistakeParamRow[] = rawMistakeRows.flatMap((row) => {
    if (row.itemType !== "KANJI" && row.itemType !== "COMPOUND") {
      return []
    }
    return [
      {
        id: row.id,
        itemType: row.itemType,
        kanjiId: row.kanjiId,
        compoundId: row.compoundId,
        kanji: row.kanji,
        compound: row.compound,
      },
    ]
  })

  const resolved = resolveQuizSearchParams({
    rawSource,
    rawId,
    parsedLessonIds,
    workspace,
    mistakeRows,
  })

  return (
    <QuizClient
      workspace={workspace}
      initialSource={resolved.initialSource}
      initialTargetId={resolved.initialTargetId}
      initialLessonIds={resolved.initialLessonIds}
      initialMistakeSelection={resolved.initialMistakeSelection}
    />
  )
}
