import { expect, test } from "@playwright/test"
import {
  assertNoRouteErrorView,
  assertNoRuntimeErrors,
  trackRuntimeErrors,
} from "./helpers"

test.describe("E2E 01: Health, Dashboard /, Theme shortcut (D) & Settings cục bộ", () => {
  test("GET /api/health trả 200 OK và database connected", async ({
    request,
  }) => {
    const res = await request.get("/api/health")
    expect(res.status()).toBe(200)
    const json = (await res.json()) as Record<string, unknown>
    expect(json.status).toBe("ok")
    expect(json.database).toBe("connected")
  })

  test("/dashboard tự động redirect về / và hiển thị đủ KPI, Streak, biểu đồ", async ({
    page,
  }) => {
    const tracker = trackRuntimeErrors(page)

    const res = await page.goto("/dashboard", { waitUntil: "load" })
    expect(res?.status() ?? 999).toBeLessThan(400)
    await expect(page).toHaveURL(/\/$/)
    await assertNoRouteErrorView(page)

    // Banner chào mừng + 4 KPI chính
    await expect(page.locator("h1").first()).toBeVisible()
    await expect(page.getByText("Hôm nay", { exact: true })).toBeVisible()
    await expect(page.getByText("Cần ôn SRS hôm nay")).toBeVisible()
    await expect(page.getByText("Tiến độ kho Kanji")).toBeVisible()
    await expect(page.getByText("Sổ lỗi sai đang mở")).toBeVisible()

    // Khu vực biểu đồ & mục tiêu ngày
    await expect(
      page.locator('section[aria-label="Chào mừng và mục tiêu ngày"]')
    ).toBeVisible()
    await expect(
      page.getByRole("button", { name: /Chỉnh mục tiêu/i }).first()
    ).toBeVisible()

    // Kiểm tra phím tắt D chuyển Dark <-> Light
    const html = page.locator("html")
    const hadDarkBefore = await html.evaluate((el) =>
      el.classList.contains("dark")
    )
    await page.keyboard.press("d")
    await expect
      .poll(() => html.evaluate((el) => el.classList.contains("dark")))
      .toBe(!hadDarkBefore)

    // Đổi ngược lại để giữ nguyên trạng thái ban đầu
    await page.keyboard.press("d")
    await expect
      .poll(() => html.evaluate((el) => el.classList.contains("dark")))
      .toBe(hadDarkBefore)

    assertNoRuntimeErrors(tracker, "Dashboard /")
  })

  test("Phím D không đổi theme khi đang focus ô nhập liệu ở /library", async ({
    page,
  }) => {
    const tracker = trackRuntimeErrors(page)
    await page.goto("/library", { waitUntil: "load" })
    await assertNoRouteErrorView(page)

    const searchInput = page.getByLabel("Tìm kiếm bộ thẻ")
    await expect(searchInput).toBeVisible()

    const html = page.locator("html")
    const hadDarkBefore = await html.evaluate((el) =>
      el.classList.contains("dark")
    )
    await searchInput.click()
    await page.keyboard.type("d")
    await expect(searchInput).toHaveValue("d")
    expect(await html.evaluate((el) => el.classList.contains("dark"))).toBe(
      hadDarkBefore
    )

    assertNoRuntimeErrors(tracker, "Phím D trong ô input")
  })

  test("/settings có đúng 4 tab cục bộ và preview data-font-size / data-jp-font tức thì", async ({
    page,
  }) => {
    const tracker = trackRuntimeErrors(page)
    await page.goto("/settings", { waitUntil: "load" })
    await assertNoRouteErrorView(page)

    // Đủ 4 tab cục bộ, KHÔNG có tab Hồ sơ / Đổi mật khẩu
    await expect(page.getByRole("tab", { name: /Giao diện/i })).toBeVisible()
    await expect(
      page.getByRole("tab", { name: /Học tập & TTS/i })
    ).toBeVisible()
    await expect(page.getByRole("tab", { name: /Phím tắt/i })).toBeVisible()
    await expect(page.getByRole("tab", { name: /Dữ liệu/i })).toBeVisible()
    await expect(page.getByRole("tab", { name: /Hồ sơ/i })).toHaveCount(0)
    await expect(page.getByRole("tab", { name: /Mật khẩu/i })).toHaveCount(0)

    const html = page.locator("html")
    const originalFontSize = (await html.getAttribute("data-font-size")) ?? "md"
    const originalJpFont = (await html.getAttribute("data-jp-font")) ?? "noto"

    // Đổi preview cỡ chữ -> lg
    await page.locator("#fontSize").click()
    await page.getByRole("option", { name: /Lớn & Rõ nét/i }).click()
    await expect(html).toHaveAttribute("data-font-size", "lg")

    // Đổi preview font tiếng Nhật -> maru
    await page.locator("#japaneseFont").click()
    await page.getByRole("option", { name: /Maru/i }).click()
    await expect(html).toHaveAttribute("data-jp-font", "maru")

    // Hoàn tác preview để không thay đổi cấu hình người dùng đang lưu
    await page.getByRole("button", { name: /Hoàn tác/i }).click()
    await expect(html).toHaveAttribute("data-font-size", originalFontSize)
    await expect(html).toHaveAttribute("data-jp-font", originalJpFont)

    // Chuyển qua các tab còn lại đảm bảo render không lỗi
    await page.getByRole("tab", { name: /Học tập & TTS/i }).click()
    await expect(
      page.getByText(/Lặp lại thẻ Khó|Phát âm TTS/i).first()
    ).toBeVisible()
    await page.getByRole("tab", { name: /Phím tắt/i }).click()
    await page.getByRole("tab", { name: /Dữ liệu/i }).click()
    await expect(page.getByText(/Khôi phục mặc định/i).first()).toBeVisible()

    assertNoRuntimeErrors(tracker, "/settings")
  })
})
