import { describe, it, expect } from "vitest"
import {
  extractAcceptedJapaneseAnswers,
  extractAcceptedVietnameseMeanings,
  isStudyAnswerCorrect,
  normalizeBase,
  normalizeJapanese,
  normalizeVietnamese,
} from "@/lib/study-matcher"

describe("study-matcher (so khớp đáp án thông minh)", () => {
  it("chuẩn hóa cơ bản, tiếng Việt và tiếng Nhật", () => {
    expect(normalizeBase("")).toBe("")
    expect(normalizeBase("  Xin   Chào\u3000Bạn  ")).toBe("xin chào bạn")

    expect(normalizeVietnamese("")).toBe("")
    expect(normalizeVietnamese("  Thầy, cô giáo! (x)  ")).toBe(
      "thầy cô giáo (x)"
    )
    expect(normalizeVietnamese("sân ga số -")).toBe("sân ga số")

    expect(normalizeJapanese("")).toBe("")
    expect(normalizeJapanese("  せん せい（先生）。  ")).toBe("せんせい先生")
  })

  it("tách đúng các biến thể nghĩa tiếng Việt (dấu phẩy, chấm phẩy, gạch chéo, 'hoặc', ngoặc đơn)", () => {
    const meanings = extractAcceptedVietnameseMeanings(
      "giáo viên, cô giáo (trường học); thầy / giảng viên hoặc sư phụ"
    )
    expect(meanings).toContain("giáo viên")
    expect(meanings).toContain("cô giáo")
    expect(meanings).toContain("thầy")
    expect(meanings).toContain("giảng viên")
    expect(meanings).toContain("sư phụ")

    expect(extractAcceptedVietnameseMeanings("")).toEqual([])
    expect(extractAcceptedVietnameseMeanings("sân ga số -")).toContain(
      "sân ga số"
    )
  })

  it("tách đúng biến thể tiếng Nhật (Kanji/Kana trong ngoặc, khoảng trắng, tiền tố ~/-/ー)", () => {
    expect(extractAcceptedJapaneseAnswers("せんせい（先生）", "せんせい")).toEqual(
      expect.arrayContaining(["せんせい先生", "せんせい", "先生"])
    )
    expect(extractAcceptedJapaneseAnswers("～くん ～君", null)).toEqual(
      expect.arrayContaining(["〜くん〜君", "〜くん", "〜君", "くん", "君"])
    )
    expect(extractAcceptedJapaneseAnswers("ーばんせん")).toEqual(
      expect.arrayContaining(["ーばんせん", "ばんせん"])
    )
    expect(extractAcceptedJapaneseAnswers("学生(がくせい)さん")).toEqual(
      expect.arrayContaining(["学生さん", "がくせいさん"])
    )
  })

  it("từ chối chuỗi rỗng, chỉ chứa khoảng trắng hoặc chỉ chứa dấu câu", () => {
    const card = {
      term: "先生",
      reading: "せんせい",
      definition: "giáo viên",
    }
    expect(
      isStudyAnswerCorrect({ userAnswer: "", card, isReverse: false })
    ).toBe(false)
    expect(
      isStudyAnswerCorrect({ userAnswer: "   ", card, isReverse: false })
    ).toBe(false)
    expect(
      isStudyAnswerCorrect({ userAnswer: "。。。", card, isReverse: false })
    ).toBe(false)
    expect(
      isStudyAnswerCorrect({ userAnswer: "   ", card, isReverse: true })
    ).toBe(false)
    expect(
      isStudyAnswerCorrect({ userAnswer: "!!!", card, isReverse: true })
    ).toBe(false)
  })

  it("chấp nhận cả Kanji, Hiragana trong ngoặc và cách đọc reading", () => {
    const card = {
      term: "せんせい（先生）",
      reading: "せんせい",
      definition: "Thầy, cô giáo (xưng hô)",
    }

    expect(
      isStudyAnswerCorrect({ userAnswer: "せんせい", card, isReverse: false })
    ).toBe(true)
    expect(
      isStudyAnswerCorrect({ userAnswer: "先生", card, isReverse: false })
    ).toBe(true)
    expect(
      isStudyAnswerCorrect({
        userAnswer: "  せん せい  ",
        card,
        isReverse: false,
      })
    ).toBe(true)
    expect(
      isStudyAnswerCorrect({ userAnswer: "がくせい", card, isReverse: false })
    ).toBe(false)
    expect(
      isStudyAnswerCorrect({ userAnswer: "先", card, isReverse: false })
    ).toBe(false)
  })

  it("chấp nhận bỏ tiền tố ~, ～ hoặc ー cho tiếng Nhật", () => {
    const card = {
      term: "～くん",
      reading: "～くん",
      definition: "em (gọi thân mật)",
    }
    expect(
      isStudyAnswerCorrect({ userAnswer: "くん", card, isReverse: false })
    ).toBe(true)
    expect(
      isStudyAnswerCorrect({ userAnswer: "~くん", card, isReverse: false })
    ).toBe(true)
  })

  it("chấp nhận đa nghĩa tiếng Việt, chữ hoa/thường, chú thích ngoặc và không khớp chuỗi con sai", () => {
    const card = {
      term: "教師",
      reading: "きょうし",
      definition: "giáo viên, cô giáo (trường học) hoặc thầy giáo",
    }

    expect(
      isStudyAnswerCorrect({ userAnswer: "GIÁO VIÊN", card, isReverse: true })
    ).toBe(true)
    expect(
      isStudyAnswerCorrect({ userAnswer: "cô giáo", card, isReverse: true })
    ).toBe(true)
    expect(
      isStudyAnswerCorrect({ userAnswer: "thầy giáo", card, isReverse: true })
    ).toBe(true)
    expect(
      isStudyAnswerCorrect({ userAnswer: "giáoviên", card, isReverse: true })
    ).toBe(true)
    expect(
      isStudyAnswerCorrect({ userAnswer: "giáo", card, isReverse: true })
    ).toBe(false)
    expect(
      isStudyAnswerCorrect({ userAnswer: "bác sĩ", card, isReverse: true })
    ).toBe(false)
  })

  it("xử lý chú thích ngoặc full-width （...） kèm 'hoặc'", () => {
    const card = {
      term: "彼",
      reading: "かれ",
      definition: "anh ấy hoặc bạn trai（người yêu）",
    }
    expect(
      isStudyAnswerCorrect({ userAnswer: "anh ấy", card, isReverse: true })
    ).toBe(true)
    expect(
      isStudyAnswerCorrect({ userAnswer: "bạn trai", card, isReverse: true })
    ).toBe(true)
  })
})
