import { describe, expect, it } from "vitest"

import {
  buildFolderPathMap,
  buildLessonFolderTree,
  canMoveFolder,
  flattenFolderOptions,
  getAncestorFolderIds,
  getDescendantLessonIds,
  getFolderCheckboxState,
  getFolderDepth,
  getSubtreeHeight,
  type LessonFolderRecord,
  MAX_LESSON_FOLDER_DEPTH,
  normalizeFolderPath,
  resolveUniqueSiblingName,
} from "@/lib/kanji/lesson-folders/tree"

interface MockLesson {
  id: string
  folderId: string | null
  order: number
  kanjiIds: string[]
  learnedIds: string[]
}

const fourLevelFolders: LessonFolderRecord[] = [
  { id: "f1", name: "N5", parentId: null, orderIndex: 0 },
  { id: "f2", name: "Học kỳ 1", parentId: "f1", orderIndex: 0 },
  { id: "f3", name: "Tuần 1", parentId: "f2", orderIndex: 0 },
  { id: "f4", name: "Buổi sáng", parentId: "f3", orderIndex: 0 },
  { id: "f5", name: "N4", parentId: null, orderIndex: 1 },
]

describe("kanji lesson folders tree", () => {
  it("builds 4-level hierarchy, sorts siblings, handles orphan folderId, and deduplicates kanji progress", () => {
    const folders: LessonFolderRecord[] = [
      { id: "n4", name: "N4", parentId: null, orderIndex: 1 },
      { id: "n5", name: "N5", parentId: null, orderIndex: 0 },
      { id: "b", name: "Bê", parentId: "n5", orderIndex: 0 },
      { id: "a", name: "An", parentId: "n5", orderIndex: 0 },
      { id: "l3", name: "Tuần 1", parentId: "a", orderIndex: 0 },
      { id: "l4", name: "Sáng", parentId: "l3", orderIndex: 0 },
    ]

    const lessons: MockLesson[] = [
      {
        id: "ls-l4",
        folderId: "l4",
        order: 1,
        kanjiIds: ["k1", "k2"],
        learnedIds: ["k1"],
      },
      {
        id: "ls-a",
        folderId: "a",
        order: 2,
        kanjiIds: ["k2", "k3", "k4"],
        learnedIds: ["k2", "k3", "outside-kanji"],
      },
      {
        id: "ls-b",
        folderId: "b",
        order: 1,
        kanjiIds: ["k1", "k5"],
        learnedIds: ["k1", "k5"],
      },
      {
        id: "ls-root",
        folderId: null,
        order: 2,
        kanjiIds: ["k6"],
        learnedIds: [],
      },
      {
        id: "ls-orphan",
        folderId: "missing-folder",
        order: 1,
        kanjiIds: ["k7"],
        learnedIds: ["k7"],
      },
    ]

    const tree = buildLessonFolderTree(folders, lessons, {
      getFolderId: (lesson) => lesson.folderId,
      getLessonId: (lesson) => lesson.id,
      getKanjiIds: (lesson) => lesson.kanjiIds,
      getLearnedKanjiIds: (lesson) => lesson.learnedIds,
      compareLessons: (x, y) => x.order - y.order,
    })

    expect(tree.roots.map((r) => r.id)).toEqual(["n5", "n4"])
    expect(tree.rootLessons.map((l) => l.id)).toEqual(["ls-orphan", "ls-root"])

    const n5 = tree.folderById.get("n5")
    expect(n5).toBeDefined()
    expect(n5?.depth).toBe(1)
    expect(n5?.children.map((c) => c.id)).toEqual(["a", "b"])
    expect(n5?.totalKanjiCount).toBe(5)
    expect(n5?.learnedKanjiCount).toBe(4)
    expect(n5?.percentage).toBe(80)
    expect(n5?.descendantLessonIds).toEqual(["ls-a", "ls-l4", "ls-b"])

    const l4 = tree.folderById.get("l4")
    expect(l4).toBeDefined()
    expect(l4?.depth).toBe(4)
    expect(l4?.pathNames).toEqual(["N5", "An", "Tuần 1", "Sáng"])
    expect(tree.pathLabelByFolderId.get("l4")).toBe("N5 / An / Tuần 1 / Sáng")

    const n4 = tree.folderById.get("n4")
    expect(n4).toBeDefined()
    expect(n4?.totalKanjiCount).toBe(0)
    expect(n4?.learnedKanjiCount).toBe(0)
    expect(n4?.percentage).toBe(0)
  })

  it("handles null, hierarchy, missing, and cycle protection in getFolderDepth & getAncestorFolderIds", () => {
    const map = new Map(fourLevelFolders.map((f) => [f.id, f]))

    expect(getFolderDepth(null, map)).toBe(0)
    expect(getFolderDepth("missing", map)).toBe(0)
    expect(getFolderDepth("f1", map)).toBe(1)
    expect(getFolderDepth("f4", map)).toBe(4)

    expect(getAncestorFolderIds(null, map)).toEqual([])
    expect(getAncestorFolderIds("f1", map)).toEqual([])
    expect(getAncestorFolderIds("f4", map)).toEqual(["f1", "f2", "f3"])

    const cycleFolders: LessonFolderRecord[] = [
      { id: "c1", name: "C1", parentId: "c2", orderIndex: 0 },
      { id: "c2", name: "C2", parentId: "c1", orderIndex: 0 },
    ]
    const cycleMap = new Map(cycleFolders.map((f) => [f.id, f]))
    expect(getFolderDepth("c1", cycleMap)).toBe(2)
    expect(getAncestorFolderIds("c1", cycleMap)).toEqual(["c2"])
  })

  it("measures subtree height accurately", () => {
    const childrenByParentId = new Map<string, LessonFolderRecord[]>([
      ["f1", [fourLevelFolders[1]!]],
      ["f2", [fourLevelFolders[2]!]],
      ["f3", [fourLevelFolders[3]!]],
    ])

    expect(getSubtreeHeight("f4", childrenByParentId)).toBe(1)
    expect(getSubtreeHeight("f3", childrenByParentId)).toBe(2)
    expect(getSubtreeHeight("f2", childrenByParentId)).toBe(3)
    expect(getSubtreeHeight("f1", childrenByParentId)).toBe(4)
  })

  it("validates canMoveFolder constraints (missing, self, cycle, depth)", () => {
    expect(canMoveFolder("missing", null, fourLevelFolders).allowed).toBe(false)
    expect(canMoveFolder("f1", "missing", fourLevelFolders).allowed).toBe(false)
    expect(canMoveFolder("f1", "f1", fourLevelFolders).allowed).toBe(false)
    expect(canMoveFolder("f1", "f3", fourLevelFolders).allowed).toBe(false)

    expect(MAX_LESSON_FOLDER_DEPTH).toBe(4)
    expect(canMoveFolder("f2", "f5", fourLevelFolders)).toEqual({
      allowed: true,
    })

    const tooDeep = canMoveFolder("f1", "f5", fourLevelFolders)
    expect(tooDeep.allowed).toBe(false)
    expect(tooDeep.reason).toBeTruthy()

    expect(canMoveFolder("f4", null, fourLevelFolders)).toEqual({
      allowed: true,
    })
    expect(canMoveFolder("f5", "f4", fourLevelFolders).allowed).toBe(false)
    expect(canMoveFolder("f5", "f3", fourLevelFolders)).toEqual({
      allowed: true,
    })
  })

  it("returns pre-order DFS options with pathLabel", () => {
    const tree = buildLessonFolderTree(fourLevelFolders, [], {
      getFolderId: () => null,
      getLessonId: () => "",
      getKanjiIds: () => [],
    })

    const flat = flattenFolderOptions(tree.roots)
    expect(
      flat.map((item) => ({
        id: item.id,
        depth: item.depth,
        pathLabel: item.pathLabel,
      }))
    ).toEqual([
      { id: "f1", depth: 1, pathLabel: "N5" },
      { id: "f2", depth: 2, pathLabel: "N5 / Học kỳ 1" },
      { id: "f3", depth: 3, pathLabel: "N5 / Học kỳ 1 / Tuần 1" },
      { id: "f4", depth: 4, pathLabel: "N5 / Học kỳ 1 / Tuần 1 / Buổi sáng" },
      { id: "f5", depth: 1, pathLabel: "N4" },
    ])
  })

  it("computes checkbox states and descendant lesson ids", () => {
    const lessons: MockLesson[] = [
      { id: "l1", folderId: "f1", order: 0, kanjiIds: ["k1"], learnedIds: [] },
      { id: "l2", folderId: "f3", order: 1, kanjiIds: ["k2"], learnedIds: [] },
    ]
    const tree = buildLessonFolderTree(fourLevelFolders, lessons, {
      getFolderId: (l) => l.folderId,
      getLessonId: (l) => l.id,
      getKanjiIds: (l) => l.kanjiIds,
    })

    const f1 = tree.folderById.get("f1")!
    const f5 = tree.folderById.get("f5")!

    expect(getFolderCheckboxState(f5, new Set(["l1"]))).toBe("unchecked")
    expect(getFolderCheckboxState(f1, new Set())).toBe("unchecked")
    expect(getFolderCheckboxState(f1, new Set(["l1"]))).toBe("indeterminate")
    expect(getFolderCheckboxState(f1, new Set(["l1", "l2"]))).toBe("checked")
    expect(getFolderCheckboxState(f1, ["l2"])).toBe("indeterminate")

    expect(getDescendantLessonIds("f1", tree.folderById)).toEqual(["l1", "l2"])
    expect(getDescendantLessonIds("missing", tree.folderById)).toEqual([])
  })

  it("resolves unique sibling names case-insensitively after trim", () => {
    expect(resolveUniqueSiblingName("N5", ["N4", "N3"])).toBe("N5")
    expect(resolveUniqueSiblingName("  Bài 1 ", ["bài 1"])).toBe("Bài 1 (2)")
    expect(
      resolveUniqueSiblingName("Bài 1", ["bài 1", "BÀI 1 (2)", "Bài 1 (3)"])
    ).toBe("Bài 1 (4)")
  })

  it("normalizes folder paths for undefined, null, string, array, errors, and depth limit", () => {
    expect(normalizeFolderPath(undefined)).toEqual({
      ok: true,
      hasValue: false,
      path: null,
      warnings: [],
    })
    expect(normalizeFolderPath(null)).toEqual({
      ok: true,
      hasValue: true,
      path: null,
      warnings: [],
    })
    expect(normalizeFolderPath("   ")).toEqual({
      ok: true,
      hasValue: true,
      path: null,
      warnings: [],
    })

    const fromStr = normalizeFolderPath(" N5 / Học kỳ 1 / Tuần 1 ")
    expect(fromStr.ok).toBe(true)
    if (fromStr.ok) {
      expect(fromStr.hasValue).toBe(true)
      expect(fromStr.path).toEqual(["N5", "Học kỳ 1", "Tuần 1"])
      expect(fromStr.warnings).toHaveLength(1)
    }

    expect(normalizeFolderPath("N5//Tuần 1").ok).toBe(false)
    expect(normalizeFolderPath([])).toEqual({
      ok: true,
      hasValue: true,
      path: null,
      warnings: [],
    })
    expect(normalizeFolderPath([" N5 ", "Học kỳ 1"])).toEqual({
      ok: true,
      hasValue: true,
      path: ["N5", "Học kỳ 1"],
      warnings: [],
    })
    expect(normalizeFolderPath(["N5", "   "]).ok).toBe(false)
    expect(normalizeFolderPath(["A", "B", "C", "D", "E"]).ok).toBe(false)
    expect(normalizeFolderPath(["A", "B", "C", "D"]).ok).toBe(true)
    expect(normalizeFolderPath("A/B/C/D/E").ok).toBe(false)
    expect(normalizeFolderPath(123).ok).toBe(false)
  })

  it("maps each folder id to its path names from root", () => {
    const pathMap = buildFolderPathMap(fourLevelFolders)
    expect(pathMap.get("f1")).toEqual(["N5"])
    expect(pathMap.get("f2")).toEqual(["N5", "Học kỳ 1"])
    expect(pathMap.get("f3")).toEqual(["N5", "Học kỳ 1", "Tuần 1"])
    expect(pathMap.get("f4")).toEqual([
      "N5",
      "Học kỳ 1",
      "Tuần 1",
      "Buổi sáng",
    ])
    expect(pathMap.get("f5")).toEqual(["N4"])
  })
})
