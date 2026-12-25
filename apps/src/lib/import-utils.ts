import { prisma } from "@/lib/prisma"
import type { JLPTLevel, WordType } from "@/generated/prisma/client"

export { extractJsonSetsFromInput } from "@/lib/import-json-utils"

export interface CardToInsert {
  term: string
  reading?: string | null
  definition: string
  example?: string | null
  exampleTranslation?: string | null
  imageUrl?: string | null
  audioUrl?: string | null
  note?: string | null
  jlptLevel?: JLPTLevel | null
  wordType?: WordType | null
  tags?: string[]
}

export interface ImportTransactionClient {
  folder: {
    findUnique(args: {
      where: { id: string }
      select: { id: true }
    }): Promise<{ id: string } | null>
  }
  studySet: {
    create(args: {
      data: {
        name: string
        description: string | null
        sourceLanguage: string
        targetLanguage: string
        folderId: string | null
        cardCount: number
      }
    }): Promise<{ id: string; name: string }>
  }
  tag: {
    upsert(args: {
      where: { name: string }
      update: Record<string, never>
      create: { name: string; color: string }
    }): Promise<{ id: string }>
  }
  card: {
    create(args: {
      data: {
        studySetId: string
        term: string
        reading: string
        definition: string
        example: string | null
        exampleTranslation: string | null
        imageUrl: string | null
        audioUrl: string | null
        note: string | null
        jlptLevel: JLPTLevel | null
        wordType: WordType | null
        order: number
      }
    }): Promise<{ id: string }>
  }
  srsProgress: {
    create(args: {
      data: {
        itemType: "CARD"
        cardId: string
        status: "New"
        ease: number
        intervalDays: number
        repetitions: number
        lapses: number
        correctCount: number
        incorrectCount: number
        dueAt: Date
      }
    }): Promise<unknown>
  }
  cardTag: {
    createMany(args: {
      data: Array<{ cardId: string; tagId: string }>
      skipDuplicates: true
    }): Promise<unknown>
  }
}

export interface ImportDbClient {
  $transaction<T>(
    fn: (tx: ImportTransactionClient) => Promise<T>,
    options?: { timeout?: number }
  ): Promise<T>
}

const DEFAULT_TAG_COLORS = [
  "#3B82F6", // blue
  "#10B981", // green
  "#F59E0B", // amber
  "#EF4444", // red
  "#8B5CF6", // purple
  "#EC4899", // pink
  "#06B6D4", // cyan
] as const

function getRandomTagColor(): string {
  const idx = Math.floor(Math.random() * DEFAULT_TAG_COLORS.length)
  return DEFAULT_TAG_COLORS[idx] ?? "#3B82F6"
}

function normalizeTagName(raw: string): string {
  return raw.trim().replace(/^#/, "")
}

/**
 * Lưu bộ thẻ và các thẻ vào cơ sở dữ liệu trong một transaction cùng với SrsProgress và Tags
 */
export async function createImportedStudySet(
  params: {
    setName: string
    description?: string | null
    sourceLanguage?: string
    targetLanguage?: string
    folderId?: string | null
    globalTags?: string[]
    cards: CardToInsert[]
  },
  db: ImportDbClient = prisma
): Promise<{
  setId: string
  setName: string
  cardCount: number
}> {
  const {
    setName,
    description,
    sourceLanguage = "ja",
    targetLanguage = "vi",
    folderId,
    globalTags = [],
    cards,
  } = params

  if (cards.length === 0) {
    throw new Error("Không có thẻ nào hợp lệ để import.")
  }

  return db.$transaction(
    async (tx) => {
      // 1. Kiểm tra folderId nếu có
      if (folderId) {
        const folder = await tx.folder.findUnique({
          where: { id: folderId },
          select: { id: true },
        })
        if (!folder) {
          throw new Error("Thư mục đã chọn không tồn tại.")
        }
      }

      // 2. Tạo StudySet (không userId — single-user)
      const studySet = await tx.studySet.create({
        data: {
          name: setName.trim(),
          description: description?.trim() || null,
          sourceLanguage,
          targetLanguage,
          folderId: folderId || null,
          cardCount: cards.length,
        },
      })

      // 3. Chuẩn bị danh sách tags (khử trùng lặp) để upsert
      const normalizedGlobalTags = Array.from(
        new Set(globalTags.map(normalizeTagName).filter(Boolean))
      )
      const allTagNames = new Set<string>(normalizedGlobalTags)

      cards.forEach((card) => {
        card.tags?.forEach((t) => {
          const cleaned = normalizeTagName(t)
          if (cleaned) allTagNames.add(cleaned)
        })
      })

      const tagMap = new Map<string, string>() // tagName -> tagId
      for (const tagName of Array.from(allTagNames)) {
        const tag = await tx.tag.upsert({
          where: { name: tagName },
          update: {},
          create: {
            name: tagName,
            color: getRandomTagColor(),
          },
        })
        tagMap.set(tagName, tag.id)
      }

      // 4. Tạo từng Card, SrsProgress và CardTag (createMany + skipDuplicates)
      const now = new Date()
      for (let idx = 0; idx < cards.length; idx++) {
        const cardData = cards[idx]
        const createdCard = await tx.card.create({
          data: {
            studySetId: studySet.id,
            term: cardData.term.trim(),
            reading: (cardData.reading || cardData.term).trim(),
            definition: cardData.definition.trim(),
            example: cardData.example?.trim() || null,
            exampleTranslation: cardData.exampleTranslation?.trim() || null,
            imageUrl: cardData.imageUrl || null,
            audioUrl: cardData.audioUrl || null,
            note: cardData.note?.trim() || null,
            jlptLevel: cardData.jlptLevel || null,
            wordType: cardData.wordType || null,
            order: idx,
          },
        })

        // Tạo bản ghi SrsProgress ban đầu
        await tx.srsProgress.create({
          data: {
            itemType: "CARD",
            cardId: createdCard.id,
            status: "New",
            ease: 2.5,
            intervalDays: 0,
            repetitions: 0,
            lapses: 0,
            correctCount: 0,
            incorrectCount: 0,
            dueAt: now,
          },
        })

        // Gán tags đã khử trùng lặp
        const cardTagIds = new Set<string>()
        for (const tagName of normalizedGlobalTags) {
          const tagId = tagMap.get(tagName)
          if (tagId) cardTagIds.add(tagId)
        }
        for (const rawTag of cardData.tags ?? []) {
          const cleaned = normalizeTagName(rawTag)
          if (!cleaned) continue
          const tagId = tagMap.get(cleaned)
          if (tagId) cardTagIds.add(tagId)
        }

        if (cardTagIds.size > 0) {
          await tx.cardTag.createMany({
            data: Array.from(cardTagIds, (tagId) => ({
              cardId: createdCard.id,
              tagId,
            })),
            skipDuplicates: true,
          })
        }
      }

      return {
        setId: studySet.id,
        setName: studySet.name,
        cardCount: cards.length,
      }
    },
    { timeout: 30000 }
  )
}
