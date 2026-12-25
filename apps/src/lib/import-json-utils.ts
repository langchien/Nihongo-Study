/**
 * Pure helper dùng chung cho cả Client Hook và Server Action khi đọc JSON import bộ thẻ từ vựng.
 * KHÔNG import Prisma hoặc module server-only tại đây.
 *
 * Hỗ trợ đủ 5 cấu trúc wrapper:
 * 1. Array<set>                      → rawInput
 * 2. { studySet: object }            → [rawInput.studySet] (output /api/export/set/[id] & data/vocab-sets/*.json)
 * 3. { studySets: array }            → rawInput.studySets  (output /api/export/all)
 * 4. { sets: array }                 → rawInput.sets
 * 5. Single set object { setName / name, cards } → [rawInput]
 */
export function extractJsonSetsFromInput(rawInput: unknown): unknown[] {
  if (Array.isArray(rawInput)) {
    return rawInput
  }

  if (typeof rawInput === "object" && rawInput !== null) {
    const obj = rawInput as Record<string, unknown>

    if (
      "studySet" in obj &&
      typeof obj.studySet === "object" &&
      obj.studySet !== null &&
      !Array.isArray(obj.studySet)
    ) {
      return [obj.studySet]
    }

    if ("studySets" in obj && Array.isArray(obj.studySets)) {
      return obj.studySets
    }

    if ("sets" in obj && Array.isArray(obj.sets)) {
      return obj.sets
    }
  }

  return [rawInput]
}
