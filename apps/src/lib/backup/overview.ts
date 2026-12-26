import type { PrismaClient } from "@/generated/prisma/client"
import { prisma } from "@/lib/prisma"
import { APP_SETTINGS_ID } from "@/schemas/settings"
import type { BackupOverviewCounts } from "./service-helpers"

/**
 * Thống kê tổng quan toàn bộ 22 bảng hiện có trong cơ sở dữ liệu.
 */
export async function getBackupOverviewCounts(
  db: PrismaClient = prisma
): Promise<BackupOverviewCounts> {
  const [
    settingsRow,
    dailyStats,
    studySessions,
    folders,
    studySets,
    cards,
    tags,
    lessonFolders,
    lessons,
    radicals,
    topics,
    kanjis,
    learnedKanjis,
    compounds,
    quizSets,
    quizQuestions,
    srsVocab,
    srsKanji,
    mistakeVocab,
    mistakeKanji,
  ] = await Promise.all([
    db.appSettings.findUnique({
      where: { id: APP_SETTINGS_ID },
      select: { id: true },
    }),
    db.dailyStats.count(),
    db.studySession.count(),
    db.folder.count(),
    db.studySet.count(),
    db.card.count(),
    db.tag.count(),
    db.lessonFolder.count(),
    db.lesson.count(),
    db.radical.count(),
    db.topic.count(),
    db.kanji.count(),
    db.kanji.count({ where: { isLearned: true } }),
    db.compound.count(),
    db.quizSet.count(),
    db.quizQuestion.count(),
    db.srsProgress.count({ where: { itemType: "CARD" } }),
    db.srsProgress.count({
      where: { itemType: { in: ["KANJI", "COMPOUND"] } },
    }),
    db.mistakeBank.count({ where: { itemType: "CARD" } }),
    db.mistakeBank.count({
      where: { itemType: { in: ["KANJI", "COMPOUND"] } },
    }),
  ])

  return {
    hasSettings: settingsRow !== null,
    dailyStats,
    studySessions,
    folders,
    studySets,
    cards,
    tags,
    lessonFolders,
    lessons,
    radicals,
    topics,
    kanjis,
    learnedKanjis,
    compounds,
    quizSets,
    quizQuestions,
    srsProgress: srsVocab + srsKanji,
    srsVocab,
    srsKanji,
    mistakeBank: mistakeVocab + mistakeKanji,
    mistakeVocab,
    mistakeKanji,
  }
}
