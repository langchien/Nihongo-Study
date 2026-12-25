import type { Metadata } from "next"

import { MistakesWorkspace } from "@/components/mistakes/mistakes-workspace"
import { getUnifiedMistakesPageData } from "@/lib/dal/mistakes"
import { loadQuizWorkspaceData } from "@/lib/kanji/quiz/queries"
import type { MistakeTab } from "@/lib/mistakes/helpers"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Sổ tay lỗi sai",
  description:
    "Quản lý, lọc và luyện tập khắc phục lỗi sai cho cả Kanji Hán Việt, Từ ghép và Từ vựng.",
}

interface MistakesPageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}

function getSingleParam(
  value: string | string[] | undefined
): string | undefined {
  return typeof value === "string" ? value.trim().toLowerCase() : undefined
}

export default async function MistakesPage({
  searchParams,
}: MistakesPageProps) {
  const [data, quizWorkspace, resolvedParams] = await Promise.all([
    getUnifiedMistakesPageData(),
    loadQuizWorkspaceData({ onlyLearned: false, includeQuizSets: false }),
    searchParams ??
      Promise.resolve<Record<string, string | string[] | undefined>>({}),
  ])

  const rawTab = getSingleParam(resolvedParams.tab)
  let initialTab: MistakeTab = "kanji"
  if (rawTab === "vocab") {
    initialTab = "vocab"
  } else if (rawTab === "kanji") {
    initialTab = "kanji"
  } else if (data.counts.kanjiActive === 0 && data.counts.vocabActive > 0) {
    initialTab = "vocab"
  }

  return (
    <MistakesWorkspace
      initialData={data}
      initialTab={initialTab}
      allKanjis={quizWorkspace.kanjis}
      allCompounds={quizWorkspace.compounds}
      allRadicals={quizWorkspace.allRadicals}
    />
  )
}
