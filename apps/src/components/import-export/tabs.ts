export const IMPORT_EXPORT_TABS = [
  "kanji-lesson",
  "kanji-quiz",
  "vocab-csv",
  "vocab-text",
  "vocab-json",
  "backup",
] as const

export type ImportExportTab = (typeof IMPORT_EXPORT_TABS)[number]
