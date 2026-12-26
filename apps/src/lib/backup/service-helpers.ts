import type { Prisma } from "@/generated/prisma/client"
import type {
  BackupRestoreMode,
  BackupSource,
  BackupSummary,
} from "@/lib/backup/schema"
import { getDateKeyInTimezone } from "@/lib/srs/streak"

export type BackupOverviewCounts = BackupSummary

export interface BackupRestoreResult {
  source: BackupSource
  formatLabel: string
  mode: BackupRestoreMode
  // Dùng chung
  settingsRestored: boolean
  dailyStatsUpserted: number
  studySessionsCreated: number
  studySessionsSkipped: number
  // Từ vựng
  folders: number
  studySetsCreated: number
  studySetsMerged: number
  cardsCreated: number
  cardsMerged: number
  tags: number
  // Kanji
  lessonFolders: number
  lessons: number
  radicals: number
  topics: number
  kanjis: number
  learnedKanjis: number
  compounds: number
  quizSetsCreated: number
  quizSetsSkipped: number
  quizQuestions: number
  // Hợp nhất
  srsProgressUpserted: number
  srsProgressSkipped: number
  mistakeBankUpserted: number
}

export type QuizOptionPayload = {
  label: string
  isCorrect: boolean
  rationale: string
}

export function normalizeNameKey(name: string): string {
  return name.trim().toLowerCase()
}

export function buildPathKey(segments: readonly string[]): string {
  return segments.map(normalizeNameKey).join("\u0000")
}

export function buildSiblingKey(parentId: string | null, name: string): string {
  return `${parentId ?? "__ROOT__"}\u0000${normalizeNameKey(name)}`
}

export function makeUniqueKey(base: string, used: Set<string>): string {
  let candidate = base
  let suffix = 2
  while (used.has(candidate)) {
    candidate = `${base}#${suffix}`
    suffix += 1
  }
  used.add(candidate)
  return candidate
}

export function buildVocabFolderPathMap(
  folders: ReadonlyArray<{ id: string; name: string; parentId: string | null }>
): Map<string, string[]> {
  const byId = new Map(folders.map((f) => [f.id, f]))
  const pathMap = new Map<string, string[]>()

  for (const folder of folders) {
    const segments: string[] = []
    const visited = new Set<string>()
    let currentId: string | null = folder.id
    while (currentId) {
      if (visited.has(currentId)) break
      const row = byId.get(currentId)
      if (!row) break
      visited.add(currentId)
      segments.push(row.name)
      currentId = row.parentId
    }
    segments.reverse()
    pathMap.set(folder.id, segments)
  }
  return pathMap
}

export function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function parseCustomShortcuts(
  raw: Prisma.JsonValue | null | undefined
): Record<string, string> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null
  }
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === "string") {
      out[k] = v
    }
  }
  return out
}

export function normalizeQuizOptions(
  raw: Prisma.JsonValue
): QuizOptionPayload[] {
  if (!Array.isArray(raw)) return []
  return raw.map((item) => {
    if (item && typeof item === "object" && !Array.isArray(item)) {
      const record = item as Record<string, unknown>
      return {
        label: typeof record.label === "string" ? record.label : "",
        isCorrect: Boolean(record.isCorrect),
        rationale: typeof record.rationale === "string" ? record.rationale : "",
      }
    }
    return { label: "", isCorrect: false, rationale: "" }
  })
}

export function buildQuizSetSignature(
  title: string,
  lessonId: string | null,
  prompts: readonly string[]
): string {
  return JSON.stringify({ title, lessonId, prompts })
}

export function buildCardIdentityKey(
  studySetId: string,
  term: string,
  reading: string,
  definition: string
): string {
  return JSON.stringify([
    studySetId,
    term.trim(),
    reading.trim(),
    definition.trim(),
  ])
}

export function buildStudySessionSignature(params: {
  domain: string
  mode: string
  startedAtIso: string
  studySetId: string | null
  lessonId: string | null
  quizSetId: string | null
  totalCards: number
  correctCards: number
}): string {
  return JSON.stringify([
    params.domain,
    params.mode,
    params.startedAtIso,
    params.studySetId,
    params.lessonId,
    params.quizSetId,
    params.totalCards,
    params.correctCards,
  ])
}

export function parseDateToDateKey(
  raw: string | null | undefined
): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed
  const parsed = new Date(trimmed)
  if (Number.isNaN(parsed.getTime())) return null
  return getDateKeyInTimezone(parsed)
}

/** Xóa sạch toàn bộ 22 bảng theo đúng thứ tự khóa ngoại (bảng con → bảng cha). */
export async function wipeAllTablesTx(tx: Prisma.TransactionClient) {
  await tx.studySession.deleteMany()
  await tx.srsProgress.deleteMany()
  await tx.mistakeBank.deleteMany()
  await tx.cardTag.deleteMany()
  await tx.card.deleteMany()
  await tx.studySet.deleteMany()
  await tx.tag.deleteMany()
  await tx.folder.updateMany({ data: { parentId: null } })
  await tx.folder.deleteMany()
  await tx.quizQuestion.deleteMany()
  await tx.quizSet.deleteMany()
  await tx.compoundKanji.deleteMany()
  await tx.kanjiTopic.deleteMany()
  await tx.kanjiRadical.deleteMany()
  await tx.lessonKanji.deleteMany()
  await tx.compound.deleteMany()
  await tx.kanji.deleteMany()
  await tx.topic.deleteMany()
  await tx.radical.updateMany({ data: { variantOfId: null } })
  await tx.radical.deleteMany()
  await tx.lesson.deleteMany()
  await tx.lessonFolder.updateMany({ data: { parentId: null } })
  await tx.lessonFolder.deleteMany()
  await tx.dailyStats.deleteMany()
  await tx.appSettings.deleteMany()
}
