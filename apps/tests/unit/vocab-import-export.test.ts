import fs from "node:fs"
import path from "node:path"
import { describe, it, expect, vi } from "vitest"
import { ImportJSONSchema } from "@/schemas/import-export"
import { extractJsonSetsFromInput } from "@/lib/import-json-utils"
import {
  buildExportContentDisposition,
  serializeStudySetToCsv,
  serializeStudySetToJson,
  type ExportableStudySet,
} from "@/lib/export-vocab"
import {
  createImportedStudySet,
  type ImportDbClient,
  type ImportTransactionClient,
} from "@/lib/import-utils"

const SAMPLE_VOCAB_FILE = path.resolve(
  __dirname,
  "../../../data/vocab-sets/Thẻ ghi nhớ_ Bài 1 minna _ Quizlet.json"
)

describe("P5-02: Import/Export Bộ Thẻ Từ Vựng", () => {
  describe("ImportJSONSchema", () => {
    it("chấp nhận cả setName lẫn name và chuẩn hóa về setName", () => {
      const withSetName = ImportJSONSchema.safeParse({
        setName: "  Minna Bài 1  ",
        cards: [{ term: "私", reading: "わたし", definition: "Tôi" }],
      })
      expect(withSetName.success).toBe(true)
      if (withSetName.success) {
        expect(withSetName.data.setName).toBe("Minna Bài 1")
      }

      const withName = ImportJSONSchema.safeParse({
        name: "  Minna Bài 2  ",
        cards: [{ term: "これ", definition: "Cái này" }],
      })
      expect(withName.success).toBe(true)
      if (withName.success) {
        expect(withName.data.setName).toBe("Minna Bài 2")
        expect(withName.data.cards[0]?.reading).toBe("")
      }

      const missingBoth = ImportJSONSchema.safeParse({
        cards: [{ term: "私", reading: "わたし", definition: "Tôi" }],
      })
      expect(missingBoth.success).toBe(false)
    })

    it("strip an toàn 5 cột Kanji cũ và chấp nhận reading: null", () => {
      const parsed = ImportJSONSchema.safeParse({
        name: "Bộ cũ NihoMemo",
        cards: [
          {
            term: "学生",
            reading: null,
            definition: "Học sinh",
            radicals: "子",
            strokeCount: 8,
            onReading: "ガク",
            kunReading: "まなぶ",
            compounds: "大学",
            tags: ["N5"],
          },
        ],
      })

      expect(parsed.success).toBe(true)
      if (!parsed.success) return

      const card = parsed.data.cards[0] as Record<string, unknown>
      expect(card.reading).toBe("")
      expect("radicals" in card).toBe(false)
      expect("strokeCount" in card).toBe(false)
      expect("onReading" in card).toBe(false)
      expect("kunReading" in card).toBe(false)
      expect("compounds" in card).toBe(false)
    })
  })

  describe("extractJsonSetsFromInput", () => {
    it("hỗ trợ đủ 5 cấu trúc wrapper", () => {
      const sampleSet = { name: "Set A", cards: [] }

      expect(extractJsonSetsFromInput([sampleSet])).toEqual([sampleSet])
      expect(extractJsonSetsFromInput({ studySet: sampleSet })).toEqual([
        sampleSet,
      ])
      expect(extractJsonSetsFromInput({ studySets: [sampleSet] })).toEqual([
        sampleSet,
      ])
      expect(extractJsonSetsFromInput({ sets: [sampleSet] })).toEqual([
        sampleSet,
      ])
      expect(extractJsonSetsFromInput(sampleSet)).toEqual([sampleSet])
    })

    it("đọc và validate thành công file mẫu thật 45 thẻ", () => {
      const raw = JSON.parse(fs.readFileSync(SAMPLE_VOCAB_FILE, "utf8"))
      const sets = extractJsonSetsFromInput(raw)
      expect(sets).toHaveLength(1)

      const parsed = ImportJSONSchema.safeParse(sets[0])
      expect(parsed.success).toBe(true)
      if (!parsed.success) return

      expect(parsed.data.setName).toBe("Thẻ ghi nhớ: Bài 1 minna | Quizlet")
      expect(parsed.data.cards).toHaveLength(45)
    })
  })

  describe("export-vocab helpers", () => {
    const mockStudySet: ExportableStudySet = {
      id: "set_1",
      name: "Từ vựng Tiếng Nhật / N5: Bài 1",
      description: "Mô tả mẫu",
      sourceLanguage: "ja",
      targetLanguage: "vi",
      folder: { name: "Minna N5" },
      cardCount: 2,
      cards: [
        {
          term: "私",
          reading: "わたし",
          definition: 'Tôi, "bản thân"',
          example: "私は学生です。",
          exampleTranslation: "Tôi là học sinh.",
          imageUrl: null,
          audioUrl: null,
          note: "Đại từ",
          jlptLevel: "N5",
          wordType: "Noun",
          order: 0,
          cardTags: [{ tag: { name: "N5" } }, { tag: { name: "Bài 1" } }],
          srsProgress: { status: "Learning" },
        },
        {
          term: "猫",
          reading: "ねこ",
          definition: "Con mèo",
          example: null,
          exampleTranslation: null,
          imageUrl: null,
          audioUrl: null,
          note: null,
          jlptLevel: "N5",
          wordType: "Noun",
          order: 1,
          cardTags: [],
          srsProgress: null,
        },
      ],
    }

    it("round-trip serializeStudySetToJson -> extractJsonSetsFromInput -> ImportJSONSchema", () => {
      const exported = serializeStudySetToJson(mockStudySet)
      expect(exported.app).toBe("NihongoStudy")
      expect(exported.version).toBe("2.0.0")
      expect(exported.studySet.cards[0]?.srsStatus).toBe("Learning")
      expect(exported.studySet.cards[1]?.srsStatus).toBe("New")
      expect("radicals" in (exported.studySet.cards[0] ?? {})).toBe(false)

      const extracted = extractJsonSetsFromInput(exported)
      expect(extracted).toHaveLength(1)

      const validated = ImportJSONSchema.safeParse(extracted[0])
      expect(validated.success).toBe(true)
      if (validated.success) {
        expect(validated.data.setName).toBe(mockStudySet.name)
        expect(validated.data.cards).toHaveLength(2)
      }
    })

    it("serializeStudySetToCsv bắt đầu bằng BOM, dùng CRLF và escape dấu ngoặc kép", () => {
      const csv = serializeStudySetToCsv(mockStudySet.cards)
      expect(csv.startsWith("\uFEFF")).toBe(true)

      const lines = csv.slice(1).split("\r\n")
      expect(lines).toHaveLength(3)
      expect(lines[0]).toBe(
        "Term,Reading,Definition,Example,ExampleTranslation,Note,JLPTLevel,WordType,Tags"
      )
      expect(lines[1]).toContain('"Tôi, ""bản thân"""')
      expect(lines[1]).toContain('"N5; Bài 1"')
      expect(lines[2]).toContain('""')
    })

    it("buildExportContentDisposition tạo đủ ASCII fallback và filename*=UTF-8''", () => {
      const header = buildExportContentDisposition(
        "Đề thi Tiếng Nhật: Bài 1 / 私?",
        "json"
      )
      expect(header).toMatch(
        /^attachment; filename="[a-zA-Z0-9._-]+\.json"; filename\*=UTF-8''/
      )
      expect(header).toContain(
        `filename*=UTF-8''${encodeURIComponent("Đề thi Tiếng Nhật_ Bài 1 _ 私_.json")}`
      )
    })
  })

  describe("createImportedStudySet (mock $transaction)", () => {
    it("tạo StudySet, Tag không userId, Card không 5 cột Kanji, SrsProgress CARD, CardTag khử trùng", async () => {
      let tagSeq = 0
      const tx: ImportTransactionClient = {
        folder: {
          findUnique: vi.fn(async ({ where }) => ({ id: where.id })),
        },
        studySet: {
          create: vi.fn(async ({ data }) => ({
            id: "set_new",
            name: data.name,
          })),
        },
        tag: {
          upsert: vi.fn(async () => ({ id: `tag_${++tagSeq}` })),
        },
        card: {
          create: vi.fn(async ({ data }) => ({
            id: `card_${data.order}`,
          })),
        },
        srsProgress: {
          create: vi.fn(async () => ({})),
        },
        cardTag: {
          createMany: vi.fn(async () => ({ count: 2 })),
        },
      }

      const db: ImportDbClient = {
        $transaction: vi.fn(async (fn) => fn(tx)),
      }

      const result = await createImportedStudySet(
        {
          setName: "Bộ test",
          folderId: "folder_1",
          globalTags: ["#N5", "N5"],
          cards: [
            {
              term: "水",
              reading: null,
              definition: "Nước",
              tags: ["N5", "#Bài 1", "Bài 1", "   "],
            },
          ],
        },
        db
      )

      expect(result).toEqual({
        setId: "set_new",
        setName: "Bộ test",
        cardCount: 1,
      })

      expect(db.$transaction).toHaveBeenCalledTimes(1)
      expect(tx.folder.findUnique).toHaveBeenCalledWith({
        where: { id: "folder_1" },
        select: { id: true },
      })

      const studySetCreateArg = vi.mocked(tx.studySet.create).mock.calls[0]?.[0]
      expect("userId" in (studySetCreateArg?.data ?? {})).toBe(false)

      // Tag upsert không userId, không name_userId, đã khử trùng
      expect(tx.tag.upsert).toHaveBeenCalledTimes(2)
      const firstTagCall = vi.mocked(tx.tag.upsert).mock.calls[0]?.[0]
      expect(firstTagCall?.where).toEqual({ name: "N5" })
      expect("userId" in (firstTagCall?.create ?? {})).toBe(false)

      // Card không 5 cột Kanji, reading fallback về term
      const cardData = vi.mocked(tx.card.create).mock.calls[0]?.[0]?.data
      expect(cardData?.reading).toBe("水")
      expect("radicals" in (cardData ?? {})).toBe(false)
      expect("strokeCount" in (cardData ?? {})).toBe(false)
      expect("onReading" in (cardData ?? {})).toBe(false)
      expect("kunReading" in (cardData ?? {})).toBe(false)
      expect("compounds" in (cardData ?? {})).toBe(false)

      // SrsProgress chuẩn CARD
      const srsData = vi.mocked(tx.srsProgress.create).mock.calls[0]?.[0]?.data
      expect(srsData?.itemType).toBe("CARD")
      expect(srsData?.cardId).toBe("card_0")
      expect(srsData?.status).toBe("New")
      expect(srsData?.ease).toBe(2.5)
      expect(srsData?.intervalDays).toBe(0)

      // CardTag createMany khử trùng + skipDuplicates
      expect(tx.cardTag.createMany).toHaveBeenCalledWith({
        data: [
          { cardId: "card_0", tagId: "tag_1" },
          { cardId: "card_0", tagId: "tag_2" },
        ],
        skipDuplicates: true,
      })
    })
  })
})
