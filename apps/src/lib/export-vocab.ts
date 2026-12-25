/**
 * Pure helpers để xuất dữ liệu bộ thẻ từ vựng ra CSV / JSON (dùng chung cho API routes & unit tests).
 */

export interface ExportableCard {
  term: string
  reading: string
  definition: string
  example: string | null
  exampleTranslation: string | null
  imageUrl: string | null
  audioUrl: string | null
  note: string | null
  jlptLevel: string | null
  wordType: string | null
  order: number
  cardTags: Array<{ tag: { name: string } }>
  srsProgress: { status: string } | null
}

export interface ExportableStudySet {
  id: string
  name: string
  description: string | null
  sourceLanguage: string
  targetLanguage: string
  folder: { name: string } | null
  cardCount: number
  cards: ExportableCard[]
}

export interface SerializedVocabCard {
  term: string
  reading: string
  definition: string
  example: string | null
  exampleTranslation: string | null
  imageUrl: string | null
  audioUrl: string | null
  note: string | null
  jlptLevel: string | null
  wordType: string | null
  order: number
  tags: string[]
  srsStatus: string
}

export interface SerializedStudySetPayload {
  id: string
  name: string
  description: string | null
  sourceLanguage: string
  targetLanguage: string
  folderName: string | null
  cardCount: number
  cards: SerializedVocabCard[]
}

export interface ExportSingleStudySetJson {
  app: "NihongoStudy"
  version: "2.0.0"
  exportedAt: string
  studySet: SerializedStudySetPayload
}

/**
 * Tạo header Content-Disposition tuân thủ RFC 5987 / RFC 6266, có ASCII fallback an toàn
 */
export function buildExportContentDisposition(
  title: string,
  ext: "csv" | "json"
): string {
  const sanitizedTitle =
    title.replace(/[\\/:*?"<>|]/g, "_").trim() || "study-set"

  const asciiFallback =
    sanitizedTitle
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .replace(/_+/g, "_")
      .replace(/^_+|_+$/g, "") || "study-set"

  const fallback = `${asciiFallback}.${ext}`
  const encoded = encodeURIComponent(`${sanitizedTitle}.${ext}`)
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`
}

function escapeCsvCell(val?: string | null): string {
  if (!val) return '""'
  return `"${val.replace(/"/g, '""')}"`
}

/**
 * Chuyển danh sách thẻ sang CSV (UTF-8 BOM, CRLF, escape "", 9 cột)
 */
export function serializeStudySetToCsv(
  cards: Array<
    Pick<
      ExportableCard,
      | "term"
      | "reading"
      | "definition"
      | "example"
      | "exampleTranslation"
      | "note"
      | "jlptLevel"
      | "wordType"
      | "cardTags"
    >
  >
): string {
  const headers = [
    "Term",
    "Reading",
    "Definition",
    "Example",
    "ExampleTranslation",
    "Note",
    "JLPTLevel",
    "WordType",
    "Tags",
  ].join(",")

  const rows = cards.map((c) => {
    const tagNames = c.cardTags.map((ct) => ct.tag.name).join("; ")
    return [
      escapeCsvCell(c.term),
      escapeCsvCell(c.reading),
      escapeCsvCell(c.definition),
      escapeCsvCell(c.example),
      escapeCsvCell(c.exampleTranslation),
      escapeCsvCell(c.note),
      escapeCsvCell(c.jlptLevel),
      escapeCsvCell(c.wordType),
      escapeCsvCell(tagNames),
    ].join(",")
  })

  return "\uFEFF" + [headers, ...rows].join("\r\n")
}

/**
 * Chuẩn hóa 1 bộ thẻ để xuất JSON (không chứa 5 cột Kanji cũ)
 */
export function mapStudySetForExport(
  studySet: ExportableStudySet
): SerializedStudySetPayload {
  return {
    id: studySet.id,
    name: studySet.name,
    description: studySet.description,
    sourceLanguage: studySet.sourceLanguage,
    targetLanguage: studySet.targetLanguage,
    folderName: studySet.folder?.name || null,
    cardCount: studySet.cardCount,
    cards: studySet.cards.map((c) => ({
      term: c.term,
      reading: c.reading,
      definition: c.definition,
      example: c.example,
      exampleTranslation: c.exampleTranslation,
      imageUrl: c.imageUrl,
      audioUrl: c.audioUrl,
      note: c.note,
      jlptLevel: c.jlptLevel,
      wordType: c.wordType,
      order: c.order,
      tags: c.cardTags.map((ct) => ct.tag.name),
      srsStatus: c.srsProgress?.status ?? "New",
    })),
  }
}

/**
 * Chuyển 1 bộ thẻ sang payload JSON chuẩn Nihongo Study v2.0.0
 */
export function serializeStudySetToJson(
  studySet: ExportableStudySet
): ExportSingleStudySetJson {
  return {
    app: "NihongoStudy",
    version: "2.0.0",
    exportedAt: new Date().toISOString(),
    studySet: mapStudySetForExport(studySet),
  }
}
