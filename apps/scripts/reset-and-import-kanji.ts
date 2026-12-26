import "dotenv/config"
import { readdir, readFile } from "node:fs/promises"
import path from "node:path"
import { z } from "zod"

import { prisma } from "../src/lib/prisma"

const JLPT_LEVELS = ["N5", "N4", "N3", "N2", "N1"] as const
const JLPT_ORDER: Record<string, number> = {
  N5: 1000,
  N4: 2000,
  N3: 3000,
  N2: 4000,
  N1: 5000,
}

const radicalSchema = z.object({
  symbol: z.string().trim().min(1),
  name_vi: z.string().trim().min(1),
  meaning_vi: z.string().trim().min(1),
  is_primary: z.boolean(),
  variant_of: z.string().trim().nullable().optional(),
})

const compoundSchema = z.object({
  word: z.string().trim().min(1),
  han_viet: z.string().trim().min(1),
  meaning_vi: z.string().trim().min(1),
  note: z.string().trim().nullable().optional(),
})

const kanjiSchema = z.object({
  character: z.string().trim().min(1),
  han_viet: z.string().trim().min(1),
  meaning_vi: z.string().trim().min(1),
  mnemonic: z.string().trim().min(1),
  radicals: z.array(radicalSchema).min(1),
  topics: z.array(z.string().trim().min(1)).optional().default([]),
  similar_kanjis: z.array(z.string().trim().min(1)).optional().default([]),
  compounds: z.array(compoundSchema).optional().default([]),
})

const lessonFileSchema = z.object({
  lesson: z.object({
    code: z.string().trim().min(1),
    title: z.string().trim().min(1),
    jlpt_level: z.enum(JLPT_LEVELS).nullable().optional(),
  }),
  kanjis: z.array(kanjiSchema).min(1),
})

export type LessonFilePayload = z.infer<typeof lessonFileSchema>

function computeOrderIndex(code: string, jlptLevel?: string | null): number {
  const numMatch = code.match(/(\d+)\s*$/)
  const lessonNum = numMatch ? parseInt(numMatch[1], 10) : 999
  const levelBase = jlptLevel ? (JLPT_ORDER[jlptLevel] ?? 9000) : 9000
  return levelBase + lessonNum
}

export async function importKanjiLessonPayload(payload: LessonFilePayload) {
  return prisma.$transaction(
    async (tx) => {
      const { lesson: lessonInput, kanjis } = payload
      const existingLesson = await tx.lesson.findUnique({
        where: { code: lessonInput.code },
        select: { id: true },
      })

      const orderIndex = computeOrderIndex(
        lessonInput.code,
        lessonInput.jlpt_level
      )

      const lesson = await tx.lesson.upsert({
        where: { code: lessonInput.code },
        create: {
          code: lessonInput.code,
          title: lessonInput.title,
          jlptLevel: lessonInput.jlpt_level ?? null,
          orderIndex,
        },
        update: {
          title: lessonInput.title,
          jlptLevel: lessonInput.jlpt_level ?? null,
          orderIndex,
        },
      })

      // 1. Upsert base radicals first, then variant radicals
      const radicalIdBySymbol = new Map<string, string>()
      const allRadicals = kanjis.flatMap((k) => k.radicals)

      for (const rad of allRadicals) {
        if (!rad.variant_of) {
          const row = await tx.radical.upsert({
            where: { symbol: rad.symbol },
            create: {
              symbol: rad.symbol,
              nameVi: rad.name_vi,
              meaningVi: rad.meaning_vi,
            },
            update: {
              nameVi: rad.name_vi,
              meaningVi: rad.meaning_vi,
            },
          })
          radicalIdBySymbol.set(row.symbol, row.id)
        }
      }

      for (const rad of allRadicals) {
        if (rad.variant_of) {
          let baseId = radicalIdBySymbol.get(rad.variant_of)
          if (!baseId) {
            const baseRow = await tx.radical.upsert({
              where: { symbol: rad.variant_of },
              create: {
                symbol: rad.variant_of,
                nameVi: rad.name_vi,
                meaningVi: rad.meaning_vi,
              },
              update: {},
            })
            baseId = baseRow.id
            radicalIdBySymbol.set(baseRow.symbol, baseRow.id)
          }

          const row = await tx.radical.upsert({
            where: { symbol: rad.symbol },
            create: {
              symbol: rad.symbol,
              nameVi: rad.name_vi,
              meaningVi: rad.meaning_vi,
              variantOfId: baseId,
            },
            update: {
              nameVi: rad.name_vi,
              meaningVi: rad.meaning_vi,
              variantOfId: baseId,
            },
          })
          radicalIdBySymbol.set(row.symbol, row.id)
        }
      }

      // 2. Upsert Kanjis (preserving isLearned), LessonKanji, KanjiRadical, KanjiTopic
      let kanjisCreated = 0
      let kanjisUpdated = 0
      const kanjiIdByChar = new Map<string, string>()

      for (let idx = 0; idx < kanjis.length; idx++) {
        const k = kanjis[idx]
        const existing = await tx.kanji.findUnique({
          where: { character: k.character },
          select: { id: true },
        })

        const kanjiRow = await tx.kanji.upsert({
          where: { character: k.character },
          create: {
            character: k.character,
            hanViet: k.han_viet.toUpperCase(),
            meaningVi: k.meaning_vi,
            mnemonic: k.mnemonic,
            jlptLevel: lessonInput.jlpt_level ?? null,
            similarKanjis: k.similar_kanjis,
          },
          update: {
            hanViet: k.han_viet.toUpperCase(),
            meaningVi: k.meaning_vi,
            mnemonic: k.mnemonic,
            jlptLevel: lessonInput.jlpt_level ?? null,
            similarKanjis: k.similar_kanjis,
            // BẤT BIẾN: không bao giờ ghi đè isLearned khi re-import
          },
        })

        if (existing) kanjisUpdated++
        else kanjisCreated++
        kanjiIdByChar.set(kanjiRow.character, kanjiRow.id)

        await tx.lessonKanji.upsert({
          where: {
            lessonId_kanjiId: { lessonId: lesson.id, kanjiId: kanjiRow.id },
          },
          create: {
            lessonId: lesson.id,
            kanjiId: kanjiRow.id,
            orderIndex: idx,
          },
          update: { orderIndex: idx },
        })

        // Replace radicals for this kanji cleanly
        await tx.kanjiRadical.deleteMany({ where: { kanjiId: kanjiRow.id } })
        const seenRadIds = new Set<string>()
        for (const rad of k.radicals) {
          const radId = radicalIdBySymbol.get(rad.symbol)
          if (!radId || seenRadIds.has(radId)) continue
          seenRadIds.add(radId)
          await tx.kanjiRadical.create({
            data: {
              kanjiId: kanjiRow.id,
              radicalId: radId,
              isPrimary: rad.is_primary,
            },
          })
        }

        // Upsert topics & links
        for (const topicName of k.topics) {
          const topic = await tx.topic.upsert({
            where: { name: topicName },
            create: { name: topicName },
            update: {},
          })
          await tx.kanjiTopic.upsert({
            where: {
              kanjiId_topicId: { kanjiId: kanjiRow.id, topicId: topic.id },
            },
            create: { kanjiId: kanjiRow.id, topicId: topic.id },
            update: {},
          })
        }
      }

      // 3. Upsert Compounds & link to all existing Kanjis in DB
      const allKanjisInDb = await tx.kanji.findMany({
        select: { id: true, character: true },
      })
      for (const row of allKanjisInDb) {
        kanjiIdByChar.set(row.character, row.id)
      }

      let compoundsCreated = 0
      let compoundsUpdated = 0
      const seenWords = new Set<string>()

      for (const k of kanjis) {
        for (const comp of k.compounds) {
          if (seenWords.has(comp.word)) continue
          seenWords.add(comp.word)

          const existingComp = await tx.compound.findUnique({
            where: { word: comp.word },
            select: { id: true },
          })

          const compRow = await tx.compound.upsert({
            where: { word: comp.word },
            create: {
              word: comp.word,
              hanViet: comp.han_viet,
              meaningVi: comp.meaning_vi,
              note: comp.note ?? null,
            },
            update: {
              hanViet: comp.han_viet,
              meaningVi: comp.meaning_vi,
              note: comp.note ?? null,
            },
          })

          if (existingComp) compoundsUpdated++
          else compoundsCreated++

          const chars = Array.from(comp.word)
          for (let pos = 0; pos < chars.length; pos++) {
            const kId = kanjiIdByChar.get(chars[pos])
            if (!kId) continue
            await tx.compoundKanji.upsert({
              where: {
                compoundId_kanjiId_position: {
                  compoundId: compRow.id,
                  kanjiId: kId,
                  position: pos,
                },
              },
              create: {
                compoundId: compRow.id,
                kanjiId: kId,
                position: pos,
              },
              update: {},
            })
          }
        }
      }

      return {
        lessonCode: lesson.code,
        lessonStatus: existingLesson ? "CẬP NHẬT" : "MỚI",
        kanjisCreated,
        kanjisUpdated,
        compoundsCreated,
        compoundsUpdated,
      }
    },
    { timeout: 30000 }
  )
}

function parseArgs(argv: string[]) {
  let dir = ""
  let reset = false
  let dryRun = false
  let help = false

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === "--help" || arg === "-h") {
      help = true
    } else if (arg === "--reset") {
      reset = true
    } else if (arg === "--dry-run") {
      dryRun = true
    } else if (arg === "--dir" || arg === "-d") {
      dir = argv[i + 1] ?? ""
      i++
    } else if (!arg.startsWith("-") && !dir) {
      dir = arg
    }
  }

  return { dir, reset, dryRun, help }
}

function printUsage() {
  console.log(`
Sử dụng:
  pnpm exec tsx scripts/reset-and-import-kanji.ts --dir <thu-muc-json> [--reset] [--dry-run]

Tùy chọn:
  --dir, -d   Đường dẫn tới thư mục chứa các file .json bài học Kanji
  --reset     Xóa sạch dữ liệu phân hệ Kanji (giữ nguyên dữ liệu Từ vựng & _prisma_migrations)
  --dry-run   Chỉ kiểm tra & validate tất cả file JSON, không ghi vào DB
  --help, -h  Hiển thị hướng dẫn này
`)
}

async function main() {
  const { dir, reset, dryRun, help } = parseArgs(process.argv.slice(2))

  if (help || !dir) {
    printUsage()
    process.exit(help ? 0 : 1)
  }

  const targetDir = path.resolve(process.cwd(), dir)
  const entries = await readdir(targetDir, { withFileTypes: true })
  const jsonFiles = entries
    .filter(
      (entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".json")
    )
    .map((entry) => entry.name)
    .sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" })
    )

  if (jsonFiles.length === 0) {
    console.error(`Không tìm thấy file .json nào trong: ${targetDir}`)
    process.exit(1)
  }

  console.log(`Tìm thấy ${jsonFiles.length} file JSON trong: ${targetDir}`)

  try {
    const validated: Array<{ fileName: string; data: LessonFilePayload }> = []
    let hasError = false

    for (const fileName of jsonFiles) {
      const filePath = path.join(targetDir, fileName)
      const rawJson = await readFile(filePath, "utf8")
      const parsed = lessonFileSchema.safeParse(JSON.parse(rawJson))

      if (!parsed.success) {
        hasError = true
        console.error(`\n[LỖI VALIDATE] ${fileName}:`)
        for (const issue of parsed.error.issues) {
          console.error(
            `  - ${issue.path.join(".") || "<root>"}: ${issue.message}`
          )
        }
        continue
      }

      validated.push({ fileName, data: parsed.data })
    }

    if (hasError) {
      console.error(
        "\nCó file JSON không hợp lệ. Đã hủy thao tác (DB chưa bị thay đổi)."
      )
      process.exit(1)
    }

    console.log(`Validate thành công ${validated.length} file JSON.`)

    if (dryRun) {
      console.log("Chế độ --dry-run: kết thúc mà không thay đổi DB.")
      return
    }

    if (reset) {
      console.log(
        "Đang xóa sạch dữ liệu phân hệ Kanji (giữ nguyên dữ liệu Từ vựng)..."
      )
      await prisma.$executeRawUnsafe(`
        DELETE FROM srs_progress WHERE item_type IN ('KANJI', 'COMPOUND');
      `)
      await prisma.$executeRawUnsafe(`
        DELETE FROM mistake_bank WHERE item_type IN ('KANJI', 'COMPOUND');
      `)
      await prisma.$executeRawUnsafe(`
        TRUNCATE TABLE
          lesson_folders,
          lessons,
          kanjis,
          compounds,
          radicals,
          topics,
          quiz_sets,
          quiz_questions
        RESTART IDENTITY CASCADE;
      `)
      console.log("Đã xóa sạch dữ liệu phân hệ Kanji.")
    }

    let totalKanjisCreated = 0
    let totalKanjisUpdated = 0
    let totalCompoundsCreated = 0
    let totalCompoundsUpdated = 0

    for (let i = 0; i < validated.length; i++) {
      const { fileName, data } = validated[i]
      const result = await importKanjiLessonPayload(data)
      totalKanjisCreated += result.kanjisCreated
      totalKanjisUpdated += result.kanjisUpdated
      totalCompoundsCreated += result.compoundsCreated
      totalCompoundsUpdated += result.compoundsUpdated

      console.log(
        `[${i + 1}/${validated.length}] ${fileName} -> ${result.lessonCode} (${result.lessonStatus}) | Kanji: +${result.kanjisCreated}/~${result.kanjisUpdated} | Từ ghép: +${result.compoundsCreated}/~${result.compoundsUpdated}`
      )
    }

    console.log("\n=== HOÀN TẤT IMPORT KANJI ===")
    console.log(`Tổng số bài: ${validated.length}`)
    console.log(
      `Kanji: +${totalKanjisCreated} mới, ${totalKanjisUpdated} cập nhật`
    )
    console.log(
      `Từ ghép: +${totalCompoundsCreated} mới, ${totalCompoundsUpdated} cập nhật`
    )
  } finally {
    await prisma.$disconnect()
  }
}

// Chỉ chạy CLI khi gọi trực tiếp
if (
  process.argv[1] &&
  path.resolve(process.argv[1]).endsWith("reset-and-import-kanji.ts")
) {
  main().catch((err) => {
    console.error("Lỗi khi chạy script:", err)
    process.exit(1)
  })
}
