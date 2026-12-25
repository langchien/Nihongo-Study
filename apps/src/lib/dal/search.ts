import { prisma } from "@/lib/prisma"

/**
 * Chuẩn hóa chuỗi tiếng Việt để tìm kiếm không phân biệt dấu và chữ hoa/thường.
 * Chuyển NFD, loại bỏ dấu thanh/mũ, chuyển đ/Đ -> d.
 */
export function normalizeVietnamese(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .trim()
}

export interface SearchKanjiItem {
  id: string
  character: string
  hanViet: string
  meaningVi: string
  jlptLevel: string | null
  isLearned: boolean
  lesson: { id: string; code: string; title: string } | null
  href: string
}

export interface SearchCompoundItem {
  id: string
  word: string
  hanViet: string
  meaningVi: string
  primaryKanjiId: string | null
  href: string
}

export interface SearchLessonItem {
  id: string
  code: string
  title: string
  jlptLevel: string | null
  kanjiCount: number
  folder: { id: string; name: string } | null
  href: string
}

export interface SearchStudySetItem {
  id: string
  name: string
  description: string | null
  cardCount: number
  updatedAt: Date
  folder: { id: string; name: string } | null
  href: string
}

export interface SearchCardItem {
  id: string
  term: string
  reading: string
  definition: string
  example: string | null
  studySetId: string
  studySetName: string
  jlptLevel: string | null
  wordType: string | null
  tags: Array<{ id: string; name: string; color: string }>
  href: string
}

export interface SearchFolderItem {
  id: string
  name: string
  description: string | null
  _count: { studySets: number; children: number }
  href: string
}

export interface SearchLessonFolderItem {
  id: string
  name: string
  lessonCount: number
  childCount: number
  href: string
}

export interface SearchTagItem {
  id: string
  name: string
  color: string
  cardCount: number
  href: string
}

export interface SearchResultGroups {
  kanjis: SearchKanjiItem[]
  compounds: SearchCompoundItem[]
  lessons: SearchLessonItem[]
  sets: SearchStudySetItem[]
  cards: SearchCardItem[]
  folders: SearchFolderItem[]
  lessonFolders: SearchLessonFolderItem[]
  tags: SearchTagItem[]
}

export interface SearchResults {
  query: string
  results: SearchResultGroups
  total: number
}

const EMPTY_GROUPS: SearchResultGroups = {
  kanjis: [],
  compounds: [],
  lessons: [],
  sets: [],
  cards: [],
  folders: [],
  lessonFolders: [],
  tags: [],
}

function buildKanjiHref(kanjiId: string, lessonId?: string | null): string {
  if (lessonId) {
    return `/kanji?tab=lesson&group=${encodeURIComponent(lessonId)}&kanji=${encodeURIComponent(kanjiId)}`
  }
  return `/kanji?kanji=${encodeURIComponent(kanjiId)}`
}

function buildLessonHref(lessonId: string): string {
  return `/kanji?tab=lesson&group=${encodeURIComponent(lessonId)}`
}

function scoreKanjiMatch(
  item: { character: string; hanViet: string; meaningVi: string },
  rawLower: string,
  normQuery: string
): number {
  const charLower = item.character.toLowerCase()
  const hanVietNorm = normalizeVietnamese(item.hanViet)
  const meaningNorm = normalizeVietnamese(item.meaningVi)

  if (charLower === rawLower) return 5
  if (normQuery && hanVietNorm === normQuery) return 4
  if (charLower.includes(rawLower)) return 3
  if (normQuery && hanVietNorm.startsWith(normQuery)) return 3
  if (normQuery && hanVietNorm.includes(normQuery)) return 2
  if (normQuery && meaningNorm.includes(normQuery)) return 1
  return 0
}

function scoreCompoundMatch(
  item: { word: string; hanViet: string; meaningVi: string },
  rawLower: string,
  normQuery: string
): number {
  const wordLower = item.word.toLowerCase()
  const hanVietNorm = normalizeVietnamese(item.hanViet)
  const meaningNorm = normalizeVietnamese(item.meaningVi)

  if (wordLower === rawLower) return 5
  if (normQuery && hanVietNorm === normQuery) return 4
  if (wordLower.includes(rawLower)) return 3
  if (normQuery && hanVietNorm.startsWith(normQuery)) return 3
  if (normQuery && hanVietNorm.includes(normQuery)) return 2
  if (normQuery && meaningNorm.includes(normQuery)) return 1
  return 0
}

function matchesNormalized(
  value: string | null | undefined,
  rawLower: string,
  normQuery: string
): boolean {
  if (!value) return false
  if (value.toLowerCase().includes(rawLower)) return true
  if (!normQuery) return false
  return normalizeVietnamese(value).includes(normQuery)
}

/**
 * Tìm kiếm toàn cục Single-user xuyên suốt 2 mảng Kanji Hán Việt và Từ vựng.
 * Truy vấn song song 6 nhóm dữ liệu:
 * 1) Kanji (hỗ trợ bỏ dấu tiếng Việt, không lộ Kana)
 * 2) Từ ghép Kanji (hỗ trợ bỏ dấu tiếng Việt, không lộ Kana)
 * 3) Bài học Kanji
 * 4) Bộ thẻ Từ vựng
 * 5) Thẻ Từ vựng
 * 6) Thư mục (Từ vựng & Kanji) & Nhãn phân loại
 */
export async function globalSearch(
  query: string,
  limit: number = 6
): Promise<SearchResults> {
  const q = query.trim()
  const take = Math.min(20, Math.max(1, Math.floor(limit)))

  if (!q) {
    return {
      query: "",
      results: { ...EMPTY_GROUPS },
      total: 0,
    }
  }

  const rawLower = q.toLowerCase()
  const normQuery = normalizeVietnamese(q)

  // Giai đoạn 1: Truy vấn song song 6 nhóm dữ liệu cốt lõi
  const [
    allKanjis,
    allCompounds,
    allLessons,
    allStudySets,
    matchedCards,
    allFolders,
    allLessonFolders,
    allTags,
  ] = await Promise.all([
    // 1. Kanji (chỉ lấy cột scalar nhẹ để lọc bỏ dấu tiếng Việt & xếp hạng)
    prisma.kanji.findMany({
      select: {
        id: true,
        character: true,
        hanViet: true,
        meaningVi: true,
        jlptLevel: true,
        isLearned: true,
      },
    }),

    // 2. Từ ghép Kanji (chỉ lấy cột scalar nhẹ để lọc bỏ dấu tiếng Việt & xếp hạng)
    prisma.compound.findMany({
      select: {
        id: true,
        word: true,
        hanViet: true,
        meaningVi: true,
      },
    }),

    // 3. Bài học Kanji
    prisma.lesson.findMany({
      orderBy: [{ orderIndex: "asc" }, { code: "asc" }],
      select: {
        id: true,
        code: true,
        title: true,
        jlptLevel: true,
        folder: { select: { id: true, name: true } },
        _count: { select: { kanjis: true } },
      },
    }),

    // 4. Bộ thẻ Từ vựng
    prisma.studySet.findMany({
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        name: true,
        description: true,
        cardCount: true,
        updatedAt: true,
        folder: { select: { id: true, name: true } },
      },
    }),

    // 5. Thẻ Từ vựng (lọc trực tiếp tại DB với contains insensitive)
    prisma.card.findMany({
      where: {
        OR: [
          { term: { contains: q, mode: "insensitive" } },
          { reading: { contains: q, mode: "insensitive" } },
          { definition: { contains: q, mode: "insensitive" } },
          { example: { contains: q, mode: "insensitive" } },
          { exampleTranslation: { contains: q, mode: "insensitive" } },
          { note: { contains: q, mode: "insensitive" } },
        ],
      },
      take,
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        term: true,
        reading: true,
        definition: true,
        example: true,
        studySetId: true,
        jlptLevel: true,
        wordType: true,
        studySet: {
          select: { id: true, name: true },
        },
        cardTags: {
          select: {
            tag: {
              select: { id: true, name: true, color: true },
            },
          },
        },
      },
    }),

    // 6a. Thư mục Từ vựng
    prisma.folder.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        description: true,
        _count: {
          select: { studySets: true, children: true },
        },
      },
    }),

    // 6b. Thư mục Bài học Kanji
    prisma.lessonFolder.findMany({
      orderBy: [{ orderIndex: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        _count: {
          select: { lessons: true, children: true },
        },
        lessons: {
          take: 1,
          orderBy: [{ orderIndex: "asc" }, { code: "asc" }],
          select: { id: true },
        },
      },
    }),

    // 6c. Nhãn phân loại Từ vựng
    prisma.tag.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        color: true,
        _count: {
          select: { cardTags: true },
        },
      },
    }),
  ])

  // Lọc & xếp hạng Kanji
  const topKanjis = allKanjis
    .map((item) => ({
      item,
      score: scoreKanjiMatch(item, rawLower, normQuery),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      return a.item.hanViet.localeCompare(b.item.hanViet, "vi")
    })
    .slice(0, take)
    .map((entry) => entry.item)

  // Lọc & xếp hạng Từ ghép Kanji
  const topCompounds = allCompounds
    .map((item) => ({
      item,
      score: scoreCompoundMatch(item, rawLower, normQuery),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      return a.item.word.localeCompare(b.item.word, "ja")
    })
    .slice(0, take)
    .map((entry) => entry.item)

  // Giai đoạn 2: Bổ sung liên kết bài học / chữ Hán đích CHỈ cho top kết quả Kanji & Compound
  const [kanjiLessons, compoundLinks] = await Promise.all([
    topKanjis.length > 0
      ? prisma.lessonKanji.findMany({
          where: { kanjiId: { in: topKanjis.map((k) => k.id) } },
          orderBy: { lesson: { orderIndex: "asc" } },
          select: {
            kanjiId: true,
            lesson: { select: { id: true, code: true, title: true } },
          },
        })
      : Promise.resolve([]),
    topCompounds.length > 0
      ? prisma.compoundKanji.findMany({
          where: { compoundId: { in: topCompounds.map((c) => c.id) } },
          orderBy: { position: "asc" },
          select: {
            compoundId: true,
            kanjiId: true,
            kanji: {
              select: {
                lessons: {
                  take: 1,
                  orderBy: { lesson: { orderIndex: "asc" } },
                  select: { lessonId: true },
                },
              },
            },
          },
        })
      : Promise.resolve([]),
  ])

  const firstLessonByKanjiId = new Map<
    string,
    { id: string; code: string; title: string }
  >()
  for (const link of kanjiLessons) {
    if (!firstLessonByKanjiId.has(link.kanjiId)) {
      firstLessonByKanjiId.set(link.kanjiId, link.lesson)
    }
  }

  const primaryTargetByCompoundId = new Map<
    string,
    { kanjiId: string; lessonId: string | null }
  >()
  for (const link of compoundLinks) {
    if (!primaryTargetByCompoundId.has(link.compoundId)) {
      primaryTargetByCompoundId.set(link.compoundId, {
        kanjiId: link.kanjiId,
        lessonId: link.kanji.lessons[0]?.lessonId ?? null,
      })
    }
  }

  const kanjis: SearchKanjiItem[] = topKanjis.map((k) => {
    const lesson = firstLessonByKanjiId.get(k.id) ?? null
    return {
      id: k.id,
      character: k.character,
      hanViet: k.hanViet,
      meaningVi: k.meaningVi,
      jlptLevel: k.jlptLevel,
      isLearned: k.isLearned,
      lesson,
      href: buildKanjiHref(k.id, lesson?.id),
    }
  })

  const compounds: SearchCompoundItem[] = topCompounds.map((c) => {
    const target = primaryTargetByCompoundId.get(c.id)
    return {
      id: c.id,
      word: c.word,
      hanViet: c.hanViet,
      meaningVi: c.meaningVi,
      primaryKanjiId: target?.kanjiId ?? null,
      href: target
        ? buildKanjiHref(target.kanjiId, target.lessonId)
        : "/kanji",
    }
  })

  const lessons: SearchLessonItem[] = allLessons
    .filter(
      (lesson) =>
        matchesNormalized(lesson.code, rawLower, normQuery) ||
        matchesNormalized(lesson.title, rawLower, normQuery) ||
        matchesNormalized(lesson.jlptLevel, rawLower, normQuery)
    )
    .slice(0, take)
    .map((lesson) => ({
      id: lesson.id,
      code: lesson.code,
      title: lesson.title,
      jlptLevel: lesson.jlptLevel,
      kanjiCount: lesson._count.kanjis,
      folder: lesson.folder,
      href: buildLessonHref(lesson.id),
    }))

  const sets: SearchStudySetItem[] = allStudySets
    .filter(
      (set) =>
        matchesNormalized(set.name, rawLower, normQuery) ||
        matchesNormalized(set.description, rawLower, normQuery)
    )
    .slice(0, take)
    .map((set) => ({
      id: set.id,
      name: set.name,
      description: set.description,
      cardCount: set.cardCount,
      updatedAt: set.updatedAt,
      folder: set.folder,
      href: `/sets/${set.id}`,
    }))

  const cards: SearchCardItem[] = matchedCards.map((c) => ({
    id: c.id,
    term: c.term,
    reading: c.reading,
    definition: c.definition,
    example: c.example,
    studySetId: c.studySetId,
    studySetName: c.studySet.name,
    jlptLevel: c.jlptLevel,
    wordType: c.wordType,
    tags: c.cardTags.map((ct) => ct.tag),
    href: `/sets/${c.studySetId}`,
  }))

  const folders: SearchFolderItem[] = allFolders
    .filter(
      (f) =>
        matchesNormalized(f.name, rawLower, normQuery) ||
        matchesNormalized(f.description, rawLower, normQuery)
    )
    .slice(0, take)
    .map((f) => ({
      id: f.id,
      name: f.name,
      description: f.description,
      _count: f._count,
      href: `/library?folderId=${encodeURIComponent(f.id)}`,
    }))

  const lessonFolders: SearchLessonFolderItem[] = allLessonFolders
    .filter((lf) => matchesNormalized(lf.name, rawLower, normQuery))
    .slice(0, take)
    .map((lf) => ({
      id: lf.id,
      name: lf.name,
      lessonCount: lf._count.lessons,
      childCount: lf._count.children,
      href: lf.lessons[0]?.id ? buildLessonHref(lf.lessons[0].id) : "/kanji",
    }))

  const tags: SearchTagItem[] = allTags
    .filter((t) => matchesNormalized(t.name, rawLower, normQuery))
    .slice(0, take)
    .map((t) => ({
      id: t.id,
      name: t.name,
      color: t.color,
      cardCount: t._count.cardTags,
      href: `/tags/${t.id}`,
    }))

  const total =
    kanjis.length +
    compounds.length +
    lessons.length +
    sets.length +
    cards.length +
    folders.length +
    lessonFolders.length +
    tags.length

  return {
    query: q,
    results: {
      kanjis,
      compounds,
      lessons,
      sets,
      cards,
      folders,
      lessonFolders,
      tags,
    },
    total,
  }
}
