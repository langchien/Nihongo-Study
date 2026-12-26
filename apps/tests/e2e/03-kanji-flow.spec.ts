import { expect, test } from "@playwright/test"
import {
  applyThemeBeforeLoad,
  assertNoRouteErrorView,
  assertNoRuntimeErrors,
  trackRuntimeErrors,
} from "./helpers"

test.describe("E2E 03: Luồng Kanji Hán Việt (Import N5-01 -> /kanji -> /kanji/print -> Flashcards -> Quiz)", () => {
  test("Nạp JSON mẫu N5-01 (idempotent), hiển thị /kanji & nét viết KanjiVG", async ({
    page,
  }) => {
    const tracker = trackRuntimeErrors(page)

    // 1. Vào /import-export -> Tab Bài học Kanji AI
    await page.goto("/import-export?tab=kanji-lesson", {
      waitUntil: "load",
    })
    await assertNoRouteErrorView(page)

    await page.getByRole("button", { name: /Nạp JSON mẫu N5-01/i }).click()
    await page.getByRole("button", { name: /Kiểm tra & Xem trước/i }).click()
    await expect(
      page.getByRole("button", { name: /Xác nhận Import/i }).first()
    ).toBeEnabled({ timeout: 15000 })

    await page
      .getByRole("button", { name: /Xác nhận Import/i })
      .first()
      .click()
    await expect(page.getByText(/Import thành công bài/i).first()).toBeVisible({
      timeout: 20000,
    })

    // 2. Mở /kanji và kiểm tra 3 tab + nét viết KanjiVG
    await page.goto("/kanji", { waitUntil: "load" })
    await assertNoRouteErrorView(page)

    await expect(page.getByRole("tab", { name: /Bài học/i })).toBeVisible()
    await expect(page.getByRole("tab", { name: /Bộ thủ/i })).toBeVisible()
    await expect(page.getByRole("tab", { name: /Chủ đề/i })).toBeVisible()

    // Kiểm tra có ít nhất 1 SVG KanjiVG render nét viết
    await expect(
      page.locator('svg[aria-label^="Thứ tự nét viết chữ"]').first()
    ).toBeVisible({ timeout: 10000 })

    // Mở hộp thoại Quản lý thư mục rồi đóng sạch
    const manageBtn = page.getByRole("button", { name: "Quản lý thư mục" })
    await expect(manageBtn).toBeVisible()
    await manageBtn.click()
    const dialog = page.getByRole("dialog")
    await expect(dialog).toBeVisible()
    await dialog.getByRole("button", { name: "Đóng" }).click()
    await expect(dialog).toBeHidden()

    assertNoRuntimeErrors(tracker, "Import N5-01 & /kanji")
  })

  test("/kanji/print ép nền trắng mực đen ở Dark Mode, ẩn Sidebar/FAB & ẩn print:hidden khi in", async ({
    page,
  }) => {
    const tracker = trackRuntimeErrors(page)
    await applyThemeBeforeLoad(page, "dark")

    const res = await page.goto("/kanji/print", { waitUntil: "load" })
    expect(res?.status() ?? 999).toBeLessThan(400)
    await assertNoRouteErrorView(page)

    await expect(page.locator("html")).toHaveClass(/\bdark\b/)

    // Không render Sidebar hay nút tra từ điển nổi trên trang in
    await expect(page.locator('[data-slot="sidebar"]')).toHaveCount(0)
    await expect(
      page.getByRole("button", { name: /Tra từ điển Nhật/i })
    ).toHaveCount(0)

    const printScope = page.locator(".print-sheet-scope")
    if ((await printScope.count()) > 0) {
      const rgb = await printScope.first().evaluate((el) => {
        const raw = window.getComputedStyle(el).backgroundColor
        const canvas = document.createElement("canvas")
        canvas.width = 1
        canvas.height = 1
        const ctx = canvas.getContext("2d")
        if (!ctx) return raw
        ctx.fillStyle = raw
        ctx.fillRect(0, 0, 1, 1)
        const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
        return `rgb(${r}, ${g}, ${b})`
      })
      expect(rgb).toBe("rgb(255, 255, 255)")
    }

    await page.emulateMedia({ media: "print" })
    const hiddenControls = page.locator('[class*="print:hidden"]')
    const count = await hiddenControls.count()
    for (let i = 0; i < count; i++) {
      await expect(hiddenControls.nth(i)).not.toBeVisible()
    }

    assertNoRuntimeErrors(tracker, "/kanji/print")
  })

  test("/kanji/flashcards hiển thị 2 chế độ & 3 bộ lọc loại thẻ (và tự ẩn FAB)", async ({
    page,
  }) => {
    const tracker = trackRuntimeErrors(page)
    await page.goto("/kanji/flashcards", { waitUntil: "load" })
    await assertNoRouteErrorView(page)

    // Không render FAB tra từ điển trên màn hình ôn tập Kanji
    await expect(
      page.getByRole("button", { name: /Tra từ điển Nhật/i })
    ).toHaveCount(0)

    const isEmpty =
      (await page
        .getByText("Chưa có chữ Hán nào được đánh dấu Đã học")
        .count()) > 0
    if (!isEmpty) {
      await expect(page.getByText(/Đến hạn \(SRS\)/i).first()).toBeVisible()
      await expect(page.getByText(/Tất cả \(Ôn tự do\)/i).first()).toBeVisible()
      await expect(page.getByText(/Chỉ chữ Hán/i).first()).toBeVisible()
      await expect(page.getByText(/Chỉ từ ghép/i).first()).toBeVisible()
    }

    assertNoRuntimeErrors(tracker, "/kanji/flashcards")
  })

  test("/kanji/quiz hiển thị ScopePicker, công tắc Chỉ chữ đã học và chạy được 1 câu hỏi", async ({
    page,
  }) => {
    const tracker = trackRuntimeErrors(page)
    await page.goto("/kanji/quiz", { waitUntil: "load" })
    await assertNoRouteErrorView(page)

    await expect(page.getByText("Cấu hình phiên Trắc nghiệm")).toBeVisible()
    await expect(
      page.getByRole("switch", { name: "Chỉ chữ đã học" })
    ).toBeVisible()

    // Bắt đầu làm bài trên kho hiện có (tối thiểu >= 4 chữ sau khi nạp N5-01)
    const startBtn = page.getByRole("button", { name: /Bắt đầu làm bài/i })
    await expect(startBtn).toBeEnabled()
    await startBtn.click()

    await expect(page.getByText(/Câu 1/i).first()).toBeVisible({
      timeout: 10000,
    })

    assertNoRuntimeErrors(tracker, "/kanji/quiz")
  })
})
