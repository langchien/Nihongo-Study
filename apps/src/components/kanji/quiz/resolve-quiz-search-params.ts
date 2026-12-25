import type { MistakeScopePreselection } from "@/components/kanji/scope/use-scope-selection"
import type { QuizWorkspaceData } from "@/lib/kanji/scope"

export type QuizSourceMode =
  | "all"
  | "lesson"
  | "lessons"
  | "folder"
  | "radical"
  | "topic"
  | "gemini"
  | "mistakes"

export interface QuizMistakeParamRow {
  id: string
  itemType: "KANJI" | "COMPOUND"
  kanjiId: string | null
  compoundId: string | null
  kanji: { character: string; hanViet: string } | null
  compound: { word: string; hanViet: string } | null
}

export interface ResolvedQuizSearchParams {
  initialSource: QuizSourceMode
  initialTargetId?: string
  initialLessonIds?: string[]
  initialMistakeSelection: MistakeScopePreselection | null
}

const getSingleParam = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value

const splitCsv = (value: string | undefined): string[] =>
  value
    ? value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
    : []

export function parseQuizSearchParams(
  params: Record<string, string | string[] | undefined>
) {
  const rawSource = getSingleParam(params.source)
  const rawId = getSingleParam(params.id)
  const rawIds = getSingleParam(params.ids)
  const parsedMistakeIds =
    rawSource === "mistakes" ? splitCsv(rawIds) : []
  const parsedLessonIds =
    rawSource === "lessons"
      ? Array.from(new Set([...splitCsv(rawId), ...splitCsv(rawIds)]))
      : []

  return { rawSource, rawId, parsedMistakeIds, parsedLessonIds }
}

export function resolveQuizSearchParams({
  rawSource,
  rawId,
  parsedLessonIds = [],
  workspace,
  mistakeRows,
}: {
  rawSource?: string
  rawId?: string
  parsedLessonIds?: string[]
  workspace: QuizWorkspaceData
  mistakeRows: QuizMistakeParamRow[]
}): ResolvedQuizSearchParams {
  if (rawSource === "lesson" && rawId) {
    const matched = workspace.lessons.find(
      (l) => l.id === rawId || l.code === rawId
    )
    if (matched) {
      return {
        initialSource: "lesson",
        initialTargetId: matched.id,
        initialMistakeSelection: null,
      }
    }
  } else if (rawSource === "lessons") {
    const tokens = new Set(
      parsedLessonIds.length > 0 ? parsedLessonIds : splitCsv(rawId)
    )
    const matchedIds =
      tokens.size > 0
        ? workspace.lessons
            .filter((l) => tokens.has(l.id) || tokens.has(l.code))
            .map((l) => l.id)
        : []
    return {
      initialSource: "lessons",
      initialLessonIds: matchedIds.length > 0 ? matchedIds : undefined,
      initialMistakeSelection: null,
    }
  } else if (rawSource === "folder" && rawId) {
    const matched = workspace.lessonFolders.find((f) => f.id === rawId)
    if (matched) {
      return {
        initialSource: "folder",
        initialTargetId: matched.id,
        initialMistakeSelection: null,
      }
    }
  } else if (rawSource === "radical" && rawId) {
    const baseId = workspace.variantToBaseRadicalMap[rawId] ?? rawId
    const matched = workspace.radicals.find((r) => r.id === baseId)
    if (matched) {
      return {
        initialSource: "radical",
        initialTargetId: matched.id,
        initialMistakeSelection: null,
      }
    }
  } else if (rawSource === "topic" && rawId) {
    const matched = workspace.topics.find(
      (t) => t.id === rawId || t.name === rawId
    )
    if (matched) {
      return {
        initialSource: "topic",
        initialTargetId: matched.id,
        initialMistakeSelection: null,
      }
    }
  } else if (rawSource === "gemini") {
    const matched = rawId
      ? workspace.quizSets.find((qs) => qs.id === rawId)
      : undefined
    return {
      initialSource: "gemini",
      initialTargetId: matched?.id,
      initialMistakeSelection: null,
    }
  } else if (rawSource === "mistakes" && mistakeRows.length > 0) {
    return {
      initialSource: "mistakes",
      initialMistakeSelection: {
        mistakeIds: mistakeRows.map((r) => r.id),
        kanjiIds: mistakeRows
          .map((r) => r.kanjiId)
          .filter((id): id is string => Boolean(id)),
        compoundIds: mistakeRows
          .map((r) => r.compoundId)
          .filter((id): id is string => Boolean(id)),
        labels: mistakeRows.map((r) =>
          r.itemType === "KANJI" && r.kanji
            ? `${r.kanji.character} (${r.kanji.hanViet})`
            : r.compound
              ? `${r.compound.word} (${r.compound.hanViet})`
              : r.id
        ),
      },
    }
  }

  return { initialSource: "all", initialMistakeSelection: null }
}
