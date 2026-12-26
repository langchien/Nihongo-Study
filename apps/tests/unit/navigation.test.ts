import { describe, it, expect, vi } from "vitest"
import { isEditableTarget } from "@/lib/keyboard"
import { getPageTitle } from "@/components/site-header"

describe("Global Keyboard Helper (lib/keyboard.ts)", () => {
  it("Nhận diện đúng các phần tử nhập liệu để tránh xung đột phím tắt", () => {
    expect(isEditableTarget(null)).toBe(false)
    expect(
      isEditableTarget({
        tagName: "DIV",
        isContentEditable: false,
      } as unknown as EventTarget)
    ).toBe(false)
    expect(
      isEditableTarget({ tagName: "BUTTON" } as unknown as EventTarget)
    ).toBe(false)
    expect(
      isEditableTarget({ tagName: "INPUT" } as unknown as EventTarget)
    ).toBe(true)
    expect(
      isEditableTarget({ tagName: "TEXTAREA" } as unknown as EventTarget)
    ).toBe(true)
    expect(
      isEditableTarget({ tagName: "SELECT" } as unknown as EventTarget)
    ).toBe(true)
    expect(
      isEditableTarget({
        tagName: "DIV",
        isContentEditable: true,
      } as unknown as EventTarget)
    ).toBe(true)
    expect(
      isEditableTarget({
        tagName: "DIV",
        getAttribute: (name: string) => (name === "role" ? "textbox" : null),
      } as unknown as EventTarget)
    ).toBe(true)
    expect(
      isEditableTarget({
        tagName: "SPAN",
        closest: vi.fn(() => ({})),
      } as unknown as EventTarget)
    ).toBe(true)
  })
})

describe("SiteHeader Route Titles (components/site-header.tsx)", () => {
  it("Ánh xạ đầy đủ tiêu đề & breadcrumb cho cả 2 phân hệ Kanji và Từ vựng", () => {
    expect(getPageTitle("/")).toEqual({ title: "Tổng quan" })
    expect(getPageTitle("/kanji")).toEqual({
      parent: "Kanji Hán Việt",
      title: "Học chữ mới",
    })
    expect(getPageTitle("/kanji/flashcards")).toEqual({
      parent: "Kanji Hán Việt",
      title: "Flashcard SM-2",
    })
    expect(getPageTitle("/kanji/quiz")).toEqual({
      parent: "Kanji Hán Việt",
      title: "Trắc nghiệm Kanji",
    })
    expect(getPageTitle("/library")).toEqual({
      parent: "Từ vựng",
      title: "Thư viện bộ thẻ",
    })
    expect(getPageTitle("/mistakes")).toEqual({
      parent: "Tổng quan",
      title: "Sổ tay lỗi sai",
    })
    expect(getPageTitle("/calendar")).toEqual({
      parent: "Tổng quan",
      title: "Lịch ôn tập SRS",
    })
    expect(getPageTitle("/guide")).toEqual({
      parent: "Hệ thống",
      title: "Hướng dẫn sử dụng",
    })
  })
})
