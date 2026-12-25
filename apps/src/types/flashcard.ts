import type { SrsState } from "@/lib/srs/sm2"

export interface FlashcardItem {
  id: string
  studySetId: string
  term: string
  reading: string
  definition: string
  example?: string | null
  exampleTranslation?: string | null
  imageUrl?: string | null
  audioUrl?: string | null
  note?: string | null
  jlptLevel?: string | null
  wordType?: string | null
  tags?: Array<{ id: string; name: string; color: string }>
  studySet?: {
    id: string
    name: string
  } | null
  srs?: SrsState | null
  srsData?: {
    status: string
    easeFactor: number
    interval: number
    repetitions: number
  }
}
