import { describe, it, expect } from "vitest"
import { isStudyAnswerCorrect } from "@/lib/study-matcher"

describe("study-matcher (so khớp đáp án thông minh)", () => {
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
      isStudyAnswerCorrect({ userAnswer: "がくせい", card, isReverse: false })
    ).toBe(false)
  })

  it("chấp nhận bỏ tiền tố ~ hoặc ー cho tiếng Nhật", () => {
    const card = {
      term: "～くん",
      reading: "～くん",
      definition: "em (gọi thân mật)",
    }
    expect(
      isStudyAnswerCorrect({ userAnswer: "くん", card, isReverse: false })
    ).toBe(true)
  })

  it("chấp nhận đa nghĩa tiếng Việt và bỏ chú thích ngoặc đơn", () => {
    const card = {
      term: "教師",
      reading: "きょうし",
      definition: "giáo viên, cô giáo (trường học) hoặc thầy giáo",
    }

    expect(
      isStudyAnswerCorrect({ userAnswer: "giáo viên", card, isReverse: true })
    ).toBe(true)
    expect(
      isStudyAnswerCorrect({ userAnswer: "cô giáo", card, isReverse: true })
    ).toBe(true)
    expect(
      isStudyAnswerCorrect({ userAnswer: "thầy giáo", card, isReverse: true })
    ).toBe(true)
    expect(
      isStudyAnswerCorrect({ userAnswer: "bác sĩ", card, isReverse: true })
    ).toBe(false)
  })
})
