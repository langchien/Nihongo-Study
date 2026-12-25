import { prisma } from "@/lib/prisma"
import { getCardsForStudySession } from "@/lib/dal/study"
import {
  parseStudySessionParams,
  resolveStudyExitHref,
} from "@/lib/study/session-params"
import { StudyModeClient } from "@/app/(dashboard)/study/[setId]/study-mode-client"

interface CrossSetStudyPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function toUrlSearchParams(
  raw: Record<string, string | string[] | undefined>
): URLSearchParams {
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === "string") sp.set(k, v)
    else if (Array.isArray(v) && v[0]) sp.set(k, v[0])
  }
  return sp
}

export default async function CrossSetStudySessionPage({
  searchParams,
}: CrossSetStudyPageProps) {
  const rawSearch = await searchParams
  const parsed = parseStudySessionParams(toUrlSearchParams(rawSearch))

  const [tags, matchedCards, activeTag] = await Promise.all([
    prisma.tag.findMany({
      select: { id: true, name: true, color: true },
      orderBy: { name: "asc" },
    }),
    getCardsForStudySession({
      studySetId: parsed.setId || null,
      mode: "Flashcard",
      targetMode: parsed.targetMode,
      cardIds: parsed.cardIds.length > 0 ? parsed.cardIds : undefined,
      filterByStatus: parsed.status,
      filterByTags: parsed.tagId ? [parsed.tagId] : [],
      shuffle: false,
    }),
    parsed.tagId
      ? prisma.tag.findUnique({
          where: { id: parsed.tagId },
          select: { id: true, name: true },
        })
      : Promise.resolve(null),
  ])

  const resolvedTitle =
    parsed.scopeLabel ||
    (activeTag ? `Ôn tập nhãn "${activeTag.name}"` : null) ||
    (parsed.targetMode === "due"
      ? "Ôn tập thẻ đến hạn SRS"
      : parsed.targetMode === "mistakes"
        ? "Ôn tập sổ tay lỗi sai từ vựng"
        : "Phiên ôn tập từ vựng tùy chỉnh")

  const resolvedDescription =
    parsed.targetMode === "due"
      ? "Tổng hợp toàn bộ thẻ mới và thẻ đã đến hạn ôn tập SM-2 xuyên suốt các bộ thẻ."
      : parsed.targetMode === "mistakes"
        ? "Tập trung luyện lại các thẻ đang nằm trong Sổ tay lỗi sai (trạng thái ACTIVE)."
        : activeTag
          ? `Chọn chế độ học cho tất cả thẻ từ vựng được gắn nhãn "${activeTag.name}".`
          : "Chọn 1 trong 6 chế độ học để bắt đầu ôn tập đúng tập thẻ bạn đã chọn."

  const backHref = resolveStudyExitHref({
    setId: parsed.setId,
    targetMode: parsed.targetMode,
    tagId: parsed.tagId,
  })
  const backLabel =
    parsed.targetMode === "due"
      ? "Về lịch ôn tập"
      : parsed.targetMode === "mistakes"
        ? "Về sổ lỗi sai"
        : parsed.tagId
          ? "Về trang nhãn"
          : "Về thư viện"

  return (
    <StudyModeClient
      isCrossSet
      backHref={backHref}
      backLabel={backLabel}
      setDetail={{
        id: "session",
        name: resolvedTitle,
        description: resolvedDescription,
        cardCount: matchedCards.length,
        progress: {
          mastered: 0,
          learning: 0,
          new: matchedCards.length,
          percentage: 0,
        },
      }}
      tags={tags}
      targetMode={parsed.targetMode}
      cardIds={parsed.cardIds}
      initialTagId={parsed.tagId}
      initialStatus={parsed.status}
      scopeLabel={resolvedTitle}
      filteredCardCount={matchedCards.length}
    />
  )
}
