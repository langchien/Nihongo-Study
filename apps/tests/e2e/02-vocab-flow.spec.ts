import { expect, test } from "@playwright/test"
import {
  assertNoRouteErrorView,
  assertNoRuntimeErrors,
  trackRuntimeErrors,
} from "./helpers"

test.describe("E2E 02: Luồng Từ vựng (CRUD Bộ thẻ, Thẻ, Flashcard SM-2 & Undo)", () => {
  test("Tạo bộ thẻ [E2E], thêm 2 thẻ (chỉ 2 tab form), học Flashcard SM-2 + Undo Z rồi dọn sạch", async ({
    page,
  }) => {
    const tracker = trackRuntimeErrors(page)
    const setName = `[E2E] Từ vựng kiểm thử ${Date.now()}`

    // 1. Vào /library và tạo bộ thẻ mới
    await page.goto("/library", { waitUntil: "load" })
    await assertNoRouteErrorView(page)
    await expect(
      page.locator("h1").filter({ hasText: "Thư viện bộ thẻ" })
    ).toBeVisible()

    await page.getByRole("button", { name: "Tạo bộ thẻ", exact: true }).click()
    const setDialog = page.getByRole("dialog")
    await expect(setDialog).toBeVisible()
    await setDialog.locator("#set-name").fill(setName)
    await setDialog
      .locator("#set-desc")
      .fill("Bộ thẻ tự động tạo bởi Playwright E2E")
    await setDialog.getByRole("button", { name: "Tạo bộ thẻ" }).click()
    await expect(setDialog).toBeHidden({ timeout: 10000 })

    // 2. Mở chi tiết bộ thẻ vừa tạo
    const setLink = page.getByRole("link", { name: setName }).first()
    await expect(setLink).toBeVisible({ timeout: 10000 })
    await setLink.click()
    await page.waitForURL(/\/sets\/.+/)
    await assertNoRouteErrorView(page)

    const setUrl = page.url()
    const setId = setUrl.split("/sets/")[1]?.split("?")[0] ?? ""
    expect(setId.length).toBeGreaterThan(0)

    try {
      // 3. Thêm thẻ thứ 1 và xác minh form chỉ còn 2 tab (không còn Tab Hán tự cũ)
      await page.getByRole("button", { name: "Thêm thẻ" }).first().click()
      const cardDialog = page.getByRole("dialog")
      await expect(cardDialog).toBeVisible()
      await expect(
        cardDialog.getByRole("tab", { name: /1\. Cơ bản/i })
      ).toBeVisible()
      await expect(
        cardDialog.getByRole("tab", { name: /2\. Chi tiết & Ảnh/i })
      ).toBeVisible()
      await expect(
        cardDialog.getByRole("tab", { name: /Hán tự/i })
      ).toHaveCount(0)

      await cardDialog.locator("#card-term").fill("海")
      await cardDialog.locator("#card-reading").fill("うみ")
      await cardDialog.locator("#card-definition").fill("Biển")
      await cardDialog.getByRole("button", { name: "Thêm thẻ" }).click()
      await expect(cardDialog).toBeHidden({ timeout: 10000 })

      // 4. Thêm thẻ thứ 2
      await page.getByRole("button", { name: "Thêm thẻ" }).first().click()
      await expect(cardDialog).toBeVisible()
      await cardDialog.locator("#card-term").fill("山")
      await cardDialog.locator("#card-reading").fill("やま")
      await cardDialog.locator("#card-definition").fill("Núi")
      await cardDialog.getByRole("button", { name: "Thêm thẻ" }).click()
      await expect(cardDialog).toBeHidden({ timeout: 10000 })

      await expect(page.getByText("2 thẻ từ vựng")).toBeVisible({
        timeout: 10000,
      })

      // 5. Mở Flashcard SM-2, lật thẻ, chấm Được (phím 3), rồi Hoàn tác (Z)
      await page.goto(`/study/${setId}/flashcard`, { waitUntil: "load" })
      await assertNoRouteErrorView(page)

      const flipPrompt = page
        .getByRole("button", { name: /Lật thẻ|Xem đáp án/i })
        .first()
      await expect(flipPrompt).toBeVisible({ timeout: 10000 })
      await page.keyboard.press("Space")

      const goodBtn = page.getByRole("button", { name: /Được/i }).first()
      await expect(goodBtn).toBeVisible({ timeout: 5000 })
      await page.keyboard.press("3")

      const undoBtn = page.getByRole("button", { name: /Hoàn tác/i }).first()
      await expect(undoBtn).toBeEnabled({ timeout: 10000 })
      await undoBtn.click()

      // Sau khi Undo, vẫn ở chế độ Flashcard không lỗi và nút Undo về disabled khi hết stack
      await expect(undoBtn).toBeDisabled({ timeout: 10000 })
    } finally {
      // 6. Dọn sạch bộ thẻ [E2E] qua giao diện /library
      await page.goto("/library", { waitUntil: "load" })
      const cardContainer = page
        .locator("div.group")
        .filter({ hasText: setName })
        .first()
      await expect(cardContainer).toBeVisible({ timeout: 10000 })
      await cardContainer
        .getByRole("button", { name: "Tùy chọn bộ thẻ" })
        .click()
      const deleteItem = page
        .getByRole("menuitem", { name: /Xoá bộ thẻ/i })
        .first()
      await expect(deleteItem).toBeVisible({ timeout: 5000 })
      await deleteItem.click()
      const confirmDialog = page.getByRole("alertdialog")
      await expect(confirmDialog).toBeVisible({ timeout: 5000 })
      await confirmDialog.getByRole("button", { name: "Xoá bộ thẻ" }).click()
      await expect(confirmDialog).toBeHidden({ timeout: 10000 })
      await expect(page.getByRole("link", { name: setName })).toHaveCount(0, {
        timeout: 10000,
      })
    }

    assertNoRuntimeErrors(tracker, "Luồng Từ vựng E2E")
  })
})
