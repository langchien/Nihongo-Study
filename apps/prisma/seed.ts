import "dotenv/config"
import fs from "node:fs"
import path from "node:path"

import type { JLPTLevel, WordType } from "../src/generated/prisma/client"
import { prisma } from "../src/lib/prisma"
import {
  importKanjiLessonPayload,
  type LessonFilePayload,
} from "../scripts/reset-and-import-kanji"

interface RawVocabCard {
  term: string
  reading?: string
  definition: string
  example?: string | null
  exampleTranslation?: string | null
  imageUrl?: string | null
  audioUrl?: string | null
  note?: string | null
  jlptLevel?: string | null
  wordType?: string | null
  order?: number
  tags?: string[]
}

interface RawVocabFile {
  studySet: {
    name: string
    description?: string | null
    sourceLanguage?: string
    targetLanguage?: string
    folderName?: string | null
    cards: RawVocabCard[]
  }
}

const VALID_JLPT: ReadonlySet<string> = new Set(["N5", "N4", "N3", "N2", "N1"])
const VALID_WORD_TYPES: ReadonlySet<string> = new Set([
  "Noun",
  "Verb",
  "IAdjective",
  "NaAdjective",
  "Adverb",
  "Kanji",
  "Grammar",
  "Other",
])

const TAG_COLOR_MAP: Record<string, string> = {
  N5: "#3B82F6",
  N4: "#10B981",
  "Từ vựng": "#8B5CF6",
  "Ngữ pháp": "#F59E0B",
  "Bài 1": "#6366F1",
  "Bài 2": "#84CC16",
}

function extractLessonNumber(fileName: string): number {
  const match = fileName.match(/bài\s*(\d+)/i)
  return match ? parseInt(match[1], 10) : 999
}

async function seedAppSettings() {
  const settings = await prisma.appSettings.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      theme: "system",
      fontSize: "md",
      japaneseFont: "noto",
      dailyCardTarget: 20,
      dailyTimeTarget: 15,
      currentStreak: 0,
      longestStreak: 0,
      autoPlayAudio: true,
      ttsRate: 1.0,
      ttsVoice: "",
      keyboardShortcuts: true,
      requeueHardEnabled: true,
    },
    update: {},
  })
  console.log(
    `✅ [AppSettings] Sẵn sàng cấu hình mặc định (id="${settings.id}").`
  )
}

async function seedSampleVocabSets(limit = 2) {
  const vocabDir = path.resolve(process.cwd(), "../data/vocab-sets")
  if (!fs.existsSync(vocabDir)) {
    console.log(`ℹ️  [Vocab] Không tìm thấy thư mục mẫu ${vocabDir}, bỏ qua.`)
    return
  }

  const jsonFiles = fs
    .readdirSync(vocabDir)
    .filter((file) => file.endsWith(".json"))
    .sort((a, b) => extractLessonNumber(a) - extractLessonNumber(b))
    .slice(0, limit)

  if (jsonFiles.length === 0) return

  // Tạo cây thư mục mẫu Minna no Nihongo (idempotent)
  let rootFolder = await prisma.folder.findFirst({
    where: { name: "Minna no Nihongo (みんなの日本語)", parentId: null },
  })
  if (!rootFolder) {
    rootFolder = await prisma.folder.create({
      data: {
        name: "Minna no Nihongo (みんなの日本語)",
        description: "Giáo trình tiếng Nhật sơ cấp Minna no Nihongo",
        order: 1,
      },
    })
  }

  let n5Folder = await prisma.folder.findFirst({
    where: {
      name: "Minna no Nihongo N5 (Bài 1 - 25)",
      parentId: rootFolder.id,
    },
  })
  if (!n5Folder) {
    n5Folder = await prisma.folder.create({
      data: {
        name: "Minna no Nihongo N5 (Bài 1 - 25)",
        description: "Các bài học từ vựng trình độ N5 căn bản",
        parentId: rootFolder.id,
        order: 1,
      },
    })
  }

  for (const file of jsonFiles) {
    const raw = JSON.parse(
      fs.readFileSync(path.join(vocabDir, file), "utf8")
    ) as RawVocabFile
    const setData = raw.studySet

    const existingSet = await prisma.studySet.findFirst({
      where: { name: setData.name },
      select: { id: true, cardCount: true },
    })

    if (existingSet) {
      console.log(
        `⏭️  [Vocab] Bộ thẻ "${setData.name}" đã tồn tại (${existingSet.cardCount} thẻ), giữ nguyên.`
      )
      continue
    }

    // Upsert tags trước
    const tagNames = new Set<string>()
    for (const c of setData.cards) {
      for (const t of c.tags ?? []) {
        const trimmed = t.trim()
        if (trimmed) tagNames.add(trimmed)
      }
    }

    const tagIdByName = new Map<string, string>()
    for (const tagName of tagNames) {
      const tag = await prisma.tag.upsert({
        where: { name: tagName },
        create: {
          name: tagName,
          color: TAG_COLOR_MAP[tagName] ?? "#3B82F6",
        },
        update: {},
      })
      tagIdByName.set(tagName, tag.id)
    }

    await prisma.$transaction(
      async (tx) => {
        const createdSet = await tx.studySet.create({
          data: {
            name: setData.name,
            description:
              setData.description ?? "Bộ từ vựng mẫu Minna no Nihongo sơ cấp",
            sourceLanguage: setData.sourceLanguage ?? "ja",
            targetLanguage: setData.targetLanguage ?? "vi",
            folderId: n5Folder.id,
            cardCount: setData.cards.length,
          },
        })

        for (let i = 0; i < setData.cards.length; i++) {
          const c = setData.cards[i]
          const jlptLevel: JLPTLevel =
            c.jlptLevel && VALID_JLPT.has(c.jlptLevel)
              ? (c.jlptLevel as JLPTLevel)
              : "N5"
          const wordType: WordType =
            c.wordType && VALID_WORD_TYPES.has(c.wordType)
              ? (c.wordType as WordType)
              : "Other"

          const card = await tx.card.create({
            data: {
              studySetId: createdSet.id,
              term: c.term,
              reading: c.reading?.trim() || c.term,
              definition: c.definition,
              example: c.example?.trim() || null,
              exampleTranslation: c.exampleTranslation?.trim() || null,
              imageUrl: c.imageUrl || null,
              audioUrl: c.audioUrl || null,
              note: c.note || null,
              jlptLevel,
              wordType,
              order: typeof c.order === "number" ? c.order : i,
            },
          })

          // Gán tags
          const uniqueCardTags = new Set(
            (c.tags ?? []).map((t) => t.trim()).filter(Boolean)
          )
          for (const tagName of uniqueCardTags) {
            const tagId = tagIdByName.get(tagName)
            if (tagId) {
              await tx.cardTag.create({
                data: { cardId: card.id, tagId },
              })
            }
          }

          // Khởi tạo tiến độ SRS mặc định (New) trong bảng srs_progress hợp nhất
          await tx.srsProgress.create({
            data: {
              itemType: "CARD",
              cardId: card.id,
              status: "New",
              ease: 2.5,
              intervalDays: 0,
              repetitions: 0,
              lapses: 0,
              dueAt: new Date(),
            },
          })
        }
      },
      { timeout: 30000 }
    )

    console.log(
      `✅ [Vocab] Đã nạp mẫu "${setData.name}" (${setData.cards.length} thẻ).`
    )
  }
}

async function seedSampleKanjiLesson() {
  const samplePath = path.resolve(
    process.cwd(),
    "../data/kanji-lessons/kanji_look_and_learn_32_lessons/N5-01.json"
  )
  if (!fs.existsSync(samplePath)) {
    console.log(`ℹ️  [Kanji] Không tìm thấy file mẫu ${samplePath}, bỏ qua.`)
    return
  }

  const payload = JSON.parse(
    fs.readFileSync(samplePath, "utf8")
  ) as LessonFilePayload
  const result = await importKanjiLessonPayload(payload)

  // Gán vào thư mục JLPT N5 nếu bài chưa thuộc thư mục nào
  let n5LessonFolder = await prisma.lessonFolder.findFirst({
    where: { name: "JLPT N5", parentId: null },
  })
  if (!n5LessonFolder) {
    n5LessonFolder = await prisma.lessonFolder.create({
      data: { name: "JLPT N5", orderIndex: 0 },
    })
  }

  await prisma.lesson.updateMany({
    where: { code: result.lessonCode, folderId: null },
    data: { folderId: n5LessonFolder.id },
  })

  console.log(
    `✅ [Kanji] Đã nạp mẫu ${result.lessonCode} (${result.lessonStatus}) — Kanji: +${result.kanjisCreated}/~${result.kanjisUpdated}, Từ ghép: +${result.compoundsCreated}/~${result.compoundsUpdated}.`
  )
}

async function main() {
  console.log(
    "🌱 [Seed] Bắt đầu khởi tạo dữ liệu Nihongo Study (Single-user)..."
  )

  // 1. Luôn đảm bảo bản ghi singleton AppSettings tồn tại
  await seedAppSettings()

  // 2. Tùy chọn bỏ qua nạp dữ liệu mẫu khi đặt SEED_MINIMAL=1
  if (process.env.SEED_MINIMAL === "1") {
    console.log("ℹ️  [Seed] SEED_MINIMAL=1 — chỉ tạo AppSettings mặc định.")
    return
  }

  // 3. Nạp mẫu 2 bài Minna no Nihongo (Từ vựng)
  await seedSampleVocabSets(2)

  // 4. Nạp mẫu bài Kanji N5-01
  await seedSampleKanjiLesson()

  console.log("✨ [Seed] Hoàn tất khởi tạo dữ liệu mẫu idempotent!")
}

main()
  .catch((error) => {
    console.error("❌ [Seed] Lỗi khi chạy seed:", error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
