import { expect, test } from "@playwright/test"
import {
  assertNoRouteErrorView,
  assertNoRuntimeErrors,
  trackRuntimeErrors,
} from "./helpers"

test.describe("E2E 04: Phân hệ hợp nhất (/mistakes, /calendar, /stats, /guide, ⌘K, Alt+J & Backup v3)", () => {
  test("/mistakes có đủ 2 tab Kanji & Từ ghép / Từ vựng", async ({ page }) => {
    const tracker = trackRuntimeErrors(page)
    await page.goto("/mistakes", { waitUntil: "load" })
    await assertNoRouteErrorView(page)

    await expect(page.getByText("Sổ tay lỗi sai").first()).toBeVisible()
    const kanjiTab = page.getByRole("tab", { name: /Kanji & Từ ghép/i })
    const vocabTab = page.getByRole("tab", { name: /Từ vựng/i })
    await expect(kanjiTab).toBeVisible()
    await expect(vocabTab).toBeVisible()

    await vocabTab.click()
    await expect(page).toHaveURL(/tab=vocab/)
    assertNoRuntimeErrors(tracker, "/mistakes")
  })

  test("/calendar hiển thị 3 bộ lọc mảng và 2 nút ôn tập đến hạn", async ({
    page,
  }) => {
    const tracker = trackRuntimeErrors(page)
    await page.goto("/calendar", { waitUntil: "load" })
    await assertNoRouteErrorView(page)

    await expect(
      page.locator("h1").filter({ hasText: "Lịch ôn tập SRS" })
    ).toBeVisible()
    await expect(
      page.getByRole("tab", { name: /Tất cả/i }).first()
    ).toBeVisible()
    await expect(
      page.getByRole("tab", { name: /Từ vựng/i }).first()
    ).toBeVisible()
    await expect(
      page.getByRole("tab", { name: /Kanji/i }).first()
    ).toBeVisible()
    await expect(
      page.getByText(/Ôn \d+ thẻ Từ vựng đến hạn/i).first()
    ).toBeVisible()
    await expect(
      page.getByText(/Ôn \d+ thẻ Kanji đến hạn/i).first()
    ).toBeVisible()

    assertNoRuntimeErrors(tracker, "/calendar")
  })

  test("/stats có đủ 3 tab và GET /api/stats/export trả JSON hợp lệ", async ({
    page,
    request,
  }) => {
    const tracker = trackRuntimeErrors(page)
    await page.goto("/stats", { waitUntil: "load" })
    await assertNoRouteErrorView(page)

    await expect(
      page.getByRole("tab", { name: /Tổng quan 365 ngày/i })
    ).toBeVisible()
    await expect(
      page.getByRole("tab", { name: /Phân tích chi tiết/i })
    ).toBeVisible()
    await expect(
      page.getByRole("tab", { name: /Lịch sử phiên học/i })
    ).toBeVisible()

    await page.getByRole("tab", { name: /Phân tích chi tiết/i }).click()
    await page.getByRole("tab", { name: /Lịch sử phiên học/i }).click()

    const exportRes = await request.get("/api/stats/export")
    expect(exportRes.status()).toBe(200)
    expect(exportRes.headers()["content-type"] ?? "").toContain(
      "application/json"
    )
    const exportJson = (await exportRes.json()) as Record<string, unknown>
    expect(exportJson).toBeTruthy()

    assertNoRuntimeErrors(tracker, "/stats")
  })

  test("/guide render tĩnh sạch sẽ không lỗi runtime", async ({ page }) => {
    const tracker = trackRuntimeErrors(page)
    const res = await page.goto("/guide", { waitUntil: "load" })
    expect(res?.status() ?? 999).toBeLessThan(400)
    await assertNoRouteErrorView(page)
    await expect(
      page.getByText("Hướng dẫn sử dụng Nihongo Study")
    ).toBeVisible()
    assertNoRuntimeErrors(tracker, "/guide")
  })

  test("Command Palette (Ctrl+K) tìm kiếm toàn cục & điều hướng bằng bàn phím", async ({
    page,
  }) => {
    const tracker = trackRuntimeErrors(page)
    await page.goto("/", { waitUntil: "load" })
    await assertNoRouteErrorView(page)

    await page.keyboard.press("Control+k")
    const dialog = page.getByRole("dialog")
    await expect(dialog).toBeVisible()

    const input = dialog.locator("input").first()
    await input.fill("Kanji")
    await page.waitForTimeout(300)
    await page.keyboard.press("ArrowDown")
    await page.keyboard.press("Escape")
    await expect(dialog).toBeHidden()

    assertNoRuntimeErrors(tracker, "Command Palette Ctrl+K")
  })

  test("Tra từ điển nổi (Alt+J) và GET /api/japanese-lookup hoạt động chuẩn", async ({
    page,
    request,
  }) => {
    const tracker = trackRuntimeErrors(page)

    const apiRes = await request.get(
      "/api/japanese-lookup?q=" + encodeURIComponent("海")
    )
    expect(apiRes.status()).toBe(200)
    const body = (await apiRes.json()) as Record<string, unknown>
    expect(body).toBeTruthy()

    await page.goto("/", { waitUntil: "load" })
    await expect(
      page.getByRole("button", { name: /Dịch Kanji sang tiếng Nhật/i })
    ).toBeVisible({ timeout: 10000 })
    await page.keyboard.press("Alt+j")
    await expect(page.getByText("Dịch Kanji → Tiếng Nhật")).toBeVisible({
      timeout: 5000,
    })
    await page.keyboard.press("Escape")

    assertNoRuntimeErrors(tracker, "Tra từ điển Alt+J")
  })

  test("/import-export có đủ 6 tabs (không có Anki), xuất Backup v3 & preview hợp lệ", async ({
    page,
    request,
  }) => {
    test.setTimeout(60000)
    const tracker = trackRuntimeErrors(page)

    // 1. Kiểm tra API export backup v3
    const exportRes = await request.get("/api/export/backup")
    expect(exportRes.status()).toBe(200)
    const headers = exportRes.headers()
    expect(headers["content-type"] ?? "").toContain("application/json")
    const backupText = await exportRes.text()
    const backupJson = JSON.parse(backupText) as Record<string, unknown>
    expect(backupJson.format).toBe("nihongo-unified-backup")
    expect(backupJson.schemaVersion).toBe(3)
    expect(Array.isArray(backupJson.studySets)).toBe(true)
    expect(Array.isArray(backupJson.lessons)).toBe(true)
    expect(Array.isArray(backupJson.srsProgress)).toBe(true)
    expect(Array.isArray(backupJson.mistakeBank)).toBe(true)

    // 2. Kiểm tra đủ 6 tabs và KHÔNG còn tab Anki (.apkg)
    await page.goto("/import-export", { waitUntil: "load" })
    await assertNoRouteErrorView(page)

    await expect(
      page.getByRole("tab", { name: /Bài học Kanji AI/i })
    ).toBeVisible()
    await expect(
      page.getByRole("tab", { name: /Bộ đề Quiz Gemini/i })
    ).toBeVisible()
    await expect(page.getByRole("tab", { name: /CSV \/ TSV/i })).toBeVisible()
    await expect(page.getByRole("tab", { name: /Văn bản thô/i })).toBeVisible()
    await expect(page.getByRole("tab", { name: /JSON Từ vựng/i })).toBeVisible()
    const backupTab = page.getByRole("tab", { name: /Sao lưu & Khôi phục/i })
    await expect(backupTab).toBeVisible()
    await expect(page.getByRole("tab", { name: /Anki/i })).toHaveCount(0)

    // 3. Chuyển sang tab Sao lưu & Khôi phục -> Upload chính file v3 vừa xuất -> Xác nhận preview
    await backupTab.click()
    await expect(
      page.getByRole("button", { name: /Tải xuống bản sao lưu v3/i })
    ).toBeVisible()

    await page.locator("#backup-file-input").setInputFiles({
      name: "test-backup-v3.json",
      mimeType: "application/json",
      buffer: Buffer.from(backupText, "utf8"),
    })

    await expect(page.getByText("Xem trước bản sao lưu hợp lệ")).toBeVisible({
      timeout: 30000,
    })
    await expect(page.getByText(/v3/i).first()).toBeVisible()

    assertNoRuntimeErrors(tracker, "/import-export & Backup v3 preview")
  })
})
